// IRCTC + Akamai simulator for the Tatkal content script.
//
//   node scripts/simulate-booking.js            fixed scenarios + 200 random runs
//   node scripts/simulate-booking.js "11:00"    scenarios whose name contains the text
//   node scripts/simulate-booking.js random 500 random runs only
//   node scripts/simulate-booking.js seed 47    one random run, with its requests and log
//
// Runs the real content script (chrome-extension/src/scripts) in jsdom on a fake
// clock, so a 45 s hold or a 10 minute block takes milliseconds:
//  - IRCTC: train list, seat checks, date fare, Book Now, passenger Continue with
//    the hold from IRCTC's timeWait() (clicks during it only show an error),
//    review Continue, payment, IRCTC eWallet confirmation and the ticket page.
//  - Replies: scripted or random delays; "Unable to perform this transaction"
//    (HTTP 503, message only), "High Load" (200 + message, sometimes re-drawing
//    the class boxes), OK.
//  - Akamai: a rate rule (10 minute penalty box once this connection sends more
//    than 6 requests in 5 s or 30 in 60 s) and a session rule (a small chance of
//    a block that grows with the session's activity). Blocked requests get 511
//    and the "Client IP" message.
//  - You: scripted real ("trusted") clicks: taking over, hammering Continue.
// Checks, per run: nothing sent while blocked, no double requests, no clicks
// during the hold, the script's own request budget, and each scenario's result.
// Needs jsdom and @sinonjs/fake-timers (installed with the React app's tooling).
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const which = process.argv[2] || 'all';
const randomRuns = Number(process.argv[3] || 200);
const { JSDOM } = require(path.join(repo, 'node_modules/jsdom'));
const FakeTimers = require(path.join(repo, 'node_modules/@sinonjs/fake-timers'));

const SRC = path.join(repo, 'chrome-extension/src/scripts');
const OPENING = Date.parse('2026-11-23T11:00:00+05:30');
const HOLD_MS = 45000;
const PENALTY_MS = 10 * 60 * 1000;
const BURST = { count: 6, ms: 5000 };
const WINDOW = { count: 30, ms: 60000 };
const BUDGET = { per5s: 4, per60s: 20 }; // what the script itself may send

// ES modules → plain scripts whose exports become window globals.
function moduleAsGlobals(file) {
  let src = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/^import[^\n]*\n/gm, '');
  const names = [...src.matchAll(/^export\s+(?:async\s+)?(?:function\s+(\w+)|(?:const|let)\s+(\w+))/gm)].map((m) => m[1] || m[2]);
  src = src.replace(/^export\s+/gm, '');
  return `(() => {\n${src}\n${names.map((n) => `window.${n} = ${n};`).join('\n')}\n})();\n`;
}
const USER_SCRIPT = fs.readFileSync(path.join(SRC, 'user-script.js'), 'utf8')
  .replace(/^import[^\n]*\n/gm, '')
  .replace(/\nexecuteFunctions\(\);\s*$/, '\n');
const MODULES = ['extensionStatus.js', 'bookingLog.js', 'irctcResponses.js'].map(moduleAsGlobals).join('\n');

const SETTINGS = {
  automationStatus: true, username: 'u', password: 'p', targetTime: '11:00:00', searchSecondsBefore: 30,
  passengerList: [{ name: 'X', isSelected: true }], infantList: [], masterData: false, trainNumber: '12904',
  from: 'SRE', to: 'BRC', quotaType: 'TATKAL', isOpeningDayBooking: false, accommodationClass: 'SL',
  dateString: '2026-11-25', refreshTime: 5000, autoPay: true, autoProcessPopup: false, confirmberths: false,
  paymentMethod: 'E-Wallet', paymentProvider: 'IRCTC eWallet', preferredLanguage: 'English',
};

const TOASTS = {
  unable: 'Error!Unable to perform this transaction. Please try again.',
  highload: 'Error! We are experiencing High Load - Please retry',
  blocked: 'Error! Unable to Process Request !! 0.c56d3f17.1795411976.1538701a Client IP: 2409:40e3:0:0:0:0:0:1',
  hold: 'Error!Please wait, your previous request is in progress.',
};
const TICKET = (status) => `<div>PNR No. 2456789013</div><table>
  <tr><td>Booking Status</td><td>${status}</td></tr><tr><td>Current Status</td><td>${status}</td></tr></table>`;

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeWindow(url, body, store) {
  const dom = new JSDOM(`<!doctype html><body>${body}<div class="my-loading"></div></body>`,
    { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.Element.prototype.scrollIntoView = () => {};
  w.scrollTo = () => {}; w.scrollBy = () => {};
  // jsdom has no innerText; leaf texts on their own lines is close enough.
  Object.defineProperty(w.HTMLElement.prototype, 'innerText', {
    get() { return [...this.querySelectorAll('*')].filter((el) => !el.children.length).map((el) => el.textContent).join('\n'); },
  });
  w.__messages = [];
  w.__userEvents = new WeakSet();
  const stubs = `
    const Logger = { enable() {}, disable() {}, info() {}, warn() {}, error() {} };
    const extractTextFromImage = async () => '';
    const __store = ${JSON.stringify(store)};
    const chrome = {
      storage: { local: {
        get(key, cb) { const out = {}; for (const k of [].concat(key)) if (k in __store) out[k] = JSON.parse(JSON.stringify(__store[k])); cb(out); },
        set(obj, cb) { Object.assign(__store, JSON.parse(JSON.stringify(obj))); if (cb) cb(); },
      } },
      runtime: { lastError: undefined, getManifest: () => ({ version: '6.4.0' }),
        sendMessage(message, cb) { window.__messages.push({ at: Date.now(), ...message }); if (cb) cb(); } },
    };
    window.__store = __store;`;
  const overrides = `
    AVAILABILITY_ERROR = 'p-toast .ui-toast-detail'; // jsdom 16 has no :has()
    isElementVisible = (el) => !!el && el.isConnected && (el.matches('div.my-loading') ? el.getAttribute('data-visible') === '1' : true);
    isUserClick = (event) => window.__userEvents.has(event);
    login = async () => {}; waitForAppLoginToDisappear = async () => {}; callSearchTrainComponent = async () => {};
    dismissLanguagePopup = async () => {};
    addCustomPassengerList = async () => {}; addMasterPassengerList = async () => {}; addMobileNumber = async () => {};
    selectPreferences = async () => {}; selectPaymentType = async () => {};
    selectPaymentMethod = async () => {}; selectPaymentProvider = async () => {};
    window.__go = () => executeFunctions();`;
  return { dom, w, stubs, overrides };
}

async function runScenario(sc) {
  const { w, stubs, overrides } = makeWindow('https://www.irctc.co.in/nget/train-search',
    '<app-header></app-header><app-jp-input><button type="submit" class="search_btn">Search</button></app-jp-input>',
    { tatkalTicketBookingFormData: { ...SETTINGS, ...(sc.settings || {}) } });
  const doc = w.document;
  const clock = FakeTimers.withGlobal(w).install({ now: OPENING - 40000, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });

  const S = {
    requests: [], blocks: [], blockedUntil: 0, bookingInitAt: 0, reReq: true, paymentAt: 0, bookNowAt: 0, resultAt: 0,
    overlaps: 0, pending: {}, attempts: {}, sessionRequests: 0, scriptClicksDuringHold: 0,
  };
  const now = () => w.Date.now();
  const rel = (t) => `${((t - OPENING) / 1000).toFixed(1)}s`;
  const loader = () => doc.querySelector('.my-loading');
  let loaderCount = 0;
  const loaderOn = () => { loaderCount++; loader().setAttribute('data-visible', '1'); };
  const loaderOff = () => { loaderCount = Math.max(0, loaderCount - 1); if (!loaderCount) loader().removeAttribute('data-visible'); };
  const toast = (text) => {
    const el = doc.createElement('p-toast');
    el.innerHTML = `<div class="ui-toast-message ui-toast-message-error"><div class="ui-toast-detail">${text}</div></div>`;
    doc.body.appendChild(el);
    w.setTimeout(() => el.remove(), 4000);
  };
  const ourCard = () => [...doc.querySelectorAll('app-train-avl-enq')].find((c) => /12904/.test(c.textContent));
  const contains = (el) => doc.contains(el);

  function rateExceeded(t) {
    const inLast = (ms) => S.requests.filter((r) => r.t > t - ms).length;
    return inLast(BURST.ms) > BURST.count || inLast(WINDOW.ms) > WINDOW.count;
  }
  // One request to IRCTC through Akamai. decide(n) → { outcome, latency, rerender }.
  function send(kind, by, decide, onDone) {
    const t = now();
    const wasBlocked = t < S.blockedUntil;
    if (S.pending[kind] && by === 'script') S.overlaps++;

    S.requests.push({ t, kind, by, blocked: wasBlocked, overlap: !!S.pending[kind] });
    S.sessionRequests++;
    if (!wasBlocked && rateExceeded(t)) { S.blockedUntil = t + PENALTY_MS; S.blocks.push({ t, why: 'rate' }); }
    if (!wasBlocked && t >= S.blockedUntil && sc.sessionRisk && sc.rand() < sc.sessionRisk * S.sessionRequests) {
      S.blockedUntil = t + PENALTY_MS; S.blocks.push({ t, why: 'session' });
    }
    const blockedNow = t < S.blockedUntil;
    const n = (S.attempts[kind] = (S.attempts[kind] || 0) + 1);
    const { outcome, latency, rerender } = blockedNow ? { outcome: 'blocked', latency: 60 } : decide(n);
    S.pending[kind] = (S.pending[kind] || 0) + 1;
    const request = S.requests[S.requests.length - 1];
    loaderOn();
    w.setTimeout(() => {
      S.pending[kind] -= 1;
      request.answeredAt = now();
      loaderOff();
      const status = { ok: 200, highload: 200, unable: 503, blocked: 511 }[outcome];
      w.recordResponse({ step: kind === 'Fare' ? 'Seat check' : kind, status, startedAt: t, endedAt: now(),
        edgeMs: outcome === 'blocked' ? 20 : 30, originMs: outcome === 'blocked' ? undefined : Math.max(1, latency - 30) });
      if (outcome !== 'ok') toast(TOASTS[outcome]);
      onDone(outcome, rerender);
    }, latency);
  }

  const classBoxes = (error) => ['Sleeper (SL)', 'AC 3 Tier (3A)'].map((name) =>
    `<div class="link ng-star-inserted pre-avl"><div><strong>${name}</strong></div><div>${error ? `<span>${error}</span>` : ''}Refresh</div></div>`).join('');
  function renderTrainList() {
    doc.querySelector('app-jp-input').remove();
    const list = doc.createElement('app-train-list');
    list.innerHTML = ['MAHANAGARI EXP (22178)', 'GOLDEN TEMPLE M (12904)'].map((train) => `<app-train-avl-enq>
      <div class="train-heading"><strong>${train}</strong></div>
      <div class="cls">${classBoxes('')}</div><div class="avl"></div>
      <button class="btnDefault train_Search disable-book">Book Now</button></app-train-avl-enq>`).join('');
    doc.body.insertBefore(list, loader());
  }
  function renderSeats(card, seats) {
    card.querySelector('.cls').innerHTML = `<p-tabmenu><ul>
      <li role="tab" aria-selected="true" aria-expanded="true"><a><div>Sleeper (SL)</div></a></li>
      <li role="tab" aria-selected="false" aria-expanded="false"><a><div>AC 3 Tier (3A)</div></a></li></ul></p-tabmenu>`;
    card.querySelector('.avl').innerHTML = `<div class="link ng-star-inserted pre-avl"><div><strong>Wed, 25 Nov</strong></div><div class="AVAILABLE"><strong>${seats}</strong></div></div>`
      + '<div class="link ng-star-inserted pre-avl"><div><strong>Thu, 26 Nov</strong></div><div class="AVAILABLE"><strong>AVAILABLE-0100</strong></div></div>'
      + '<span>Updated 0 Minutes and 18 Seconds ago</span>';
    card.querySelector('button.train_Search').classList.add('disable-book');
  }
  function goTo(tag, html = '') {
    for (const old of doc.querySelectorAll('app-train-list, app-passenger-input, app-review-booking, app-payment-options, app-ewallet-confirm')) old.remove();
    const page = doc.createElement(tag);
    page.innerHTML = html;
    doc.body.insertBefore(page, loader());
  }
  const continueButton = '<button class="btnDefault train_Search">Continue</button>';
  function showResult(outcome) {
    if (outcome === 'ok') goTo('app-booking-confirmation', TICKET(sc.ticketStatus || 'CNF/B2/34/LOWER'));
    else goTo('app-booking-failed', '<div>Your booking could not be completed. The amount will be refunded.</div>');
    S.resultAt = now();
  }

  doc.addEventListener('click', (event) => {
    const by = w.__userEvents.has(event) ? 'user' : 'script';
    const target = event.target;
    if (target.closest('app-jp-input .search_btn')) { w.setTimeout(renderTrainList, 700); return; }
    const card = target.closest('app-train-avl-enq');
    if (card) {
      if (card !== ourCard()) return;
      const button = target.closest('button.train_Search');
      if (button) {
        if (button.classList.contains('disable-book')) return;
        send('Book Now', by, sc.bookNow, (outcome) => {
          if (outcome !== 'ok') return;
          S.bookingInitAt = now();
          S.bookNowAt = S.bookNowAt || now();
          goTo('app-passenger-input', continueButton);
        });
        return;
      }
      const cell = target.closest('.pre-avl, p-tabmenu li');
      if (!cell) return;
      const heading = (cell.querySelector('strong')?.textContent || cell.textContent).trim();
      if (/^[A-Za-z]{3}, \d/.test(heading)) {
        send('Fare', by, sc.fare, (outcome) => {
          if (outcome === 'ok' && contains(card)) card.querySelector('button.train_Search').classList.remove('disable-book');
        });
      } else {
        send('Seat check', by, sc.seat, (outcome, rerender) => {
          if (!contains(card)) return;
          if (outcome === 'ok') renderSeats(card, sc.seats || 'AVAILABLE-0072');
          else if (outcome === 'highload' && rerender) { card.querySelector('.cls').innerHTML = classBoxes('We are experiencing High Load'); card.querySelector('.avl').innerHTML = ''; }
        });
      }
      return;
    }
    if (target.closest('app-passenger-input button.train_Search')) {
      // IRCTC's timeWait(): the first click waits out the hold, then sends by
      // itself; clicks during the hold only show an error.
      if (!S.reReq) { if (by === 'script') S.scriptClicksDuringHold++; toast(TOASTS.hold); return; }
      S.reReq = false;
      loaderOn();
      const wait = Math.max(0, S.bookingInitAt + HOLD_MS - now());
      w.setTimeout(() => {
        loaderOff();
        S.reReq = true;
        send('Continue', by, sc.cont, (outcome) => { if (outcome === 'ok') goTo('app-review-booking', continueButton); });
      }, wait);
      return;
    }
    if (target.closest('app-review-booking button.train_Search')) {
      send('Review Continue', by, sc.review, (outcome) => {
        if (outcome === 'ok') { goTo('app-payment-options', '<button class="btn-primary ng-star-inserted">Pay &amp; Book </button>'); S.paymentAt = now(); }
      });
      return;
    }
    if (target.closest('app-payment-options button.btn-primary')) {
      // IRCTC eWallet: a confirmation page inside IRCTC, then the ticket page,
      // all without leaving IRCTC's page.
      loaderOn();
      w.setTimeout(() => {
        loaderOff();
        if (sc.noEwalletPage) { w.setTimeout(() => showResult('ok'), 70000); return; }
        goTo('app-ewallet-confirm', '<button class="mob-bot-btn search_btn">CONFIRM</button>');
      }, 1200);
      return;
    }
    if (target.closest('app-ewallet-confirm button')) {
      loaderOn();
      w.setTimeout(() => { loaderOff(); showResult(sc.ewalletFails ? 'failed' : 'ok'); }, 4000);
    }
  }, true);

  w.__userClick = (el) => {
    if (!el) return false;
    const event = new w.MouseEvent('click', { bubbles: true, cancelable: true });
    w.__userEvents.add(event);
    el.dispatchEvent(event);
    return true;
  };

  w.eval(stubs + MODULES + USER_SCRIPT + overrides);
  let finished = false;
  w.__go().then(() => { finished = true; }, (e) => { finished = true; S.crash = e.message; });
  const endAt = OPENING + (sc.maxMs || 15 * 60 * 1000);
  const userActions = [...(sc.user || [])].sort((a, b) => a.at - b.at);
  // Stop early once nothing more can happen: the run is over, or the script has
  // handed over (you / blocked) with no clicks of yours left and IRCTC idle.
  const lastControl = () => w.__messages.filter((m) => m.type === 'runControl').map((m) => m.state).pop();
  let ticks = 0;
  let idle = 0;
  while (now() < endAt && !(S.resultAt && now() > S.resultAt + 5000)) {
    while (userActions.length && now() >= OPENING + userActions[0].at) {
      userActions.shift().run({ doc, click: w.__userClick, card: ourCard(), S, now });
    }
    await clock.tickAsync(100);
    if (++ticks > 300000) { S.crash = 'simulation step limit'; break; }
    const quiet = !userActions.length && ['you', 'blocked', 'done'].includes(lastControl()) && !loaderCount;
    idle = quiet ? idle + 1 : 0;
    if (idle > 600) break;
  }

  const run = (w.__store.bookingRuns || [])[0] || { steps: [] };
  const scriptReq = S.requests.filter((r) => r.by === 'script');
  const maxIn = (ms) => Math.max(0, ...scriptReq.map((r) => scriptReq.filter((q) => q.t >= r.t && q.t < r.t + ms).length));
  const result = {
    name: sc.name,
    payment: S.paymentAt ? rel(S.paymentAt) : null,
    bookNow: S.bookNowAt ? rel(S.bookNowAt) : null,
    outcome: run.outcome,
    statuses: run.statuses || [],
    scriptRequests: scriptReq.length,
    fareRequests: scriptReq.filter((r) => r.kind === 'Fare').length,
    userRequests: S.requests.length - scriptReq.length,
    scriptRequestsWhileBlocked: scriptReq.filter((r) => r.blocked).length,
    scriptMaxPer5s: maxIn(5000),
    scriptMaxPer60s: maxIn(60000),
    overlaps: S.overlaps,
    scriptClicksDuringHold: S.scriptClicksDuringHold,
    blocks: S.blocks.map((b) => `${b.why}@${rel(b.t)}`),
    badge: w.__messages.filter((m) => m.type === 'runControl').map((m) => m.state),
    notifications: w.__messages.filter((m) => m.type === 'runNotify').map((m) => `${m.title}: ${m.message}`),
    crash: S.crash || null,
    timeline: S.requests.map((q) => `${rel(q.t)} ${q.by} ${q.kind}${q.answeredAt ? ` →${rel(q.answeredAt)}` : ''}${q.overlap ? ' OVERLAP' : ''}`),
    scriptStillWaiting: !finished,
    log: run.steps.filter((s) => s.level !== 'info' || /took over|picks up|Book Now clicked|You clicked|Continue clicked|answering again|eWallet|Pay & Book|result|Ticket booked/.test(s.message))
      .map((s) => `${rel(s.t)} ${s.level.toUpperCase()} ${s.message}`),
    store: w.__store,
  };
  clock.uninstall();
  w.close();
  return result;
}

// After a bank or UPI gateway, IRCTC loads /nget/booking-confirm afresh: the
// content script starts again and must pick the run up from storage.
async function runGatewayReturn(store, status) {
  const { w, stubs, overrides } = makeWindow('https://www.irctc.co.in/nget/booking-confirm',
    `<app-booking-confirmation>${TICKET(status)}</app-booking-confirmation>`, store);
  const clock = FakeTimers.withGlobal(w).install({ now: OPENING + 200000, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  w.eval(stubs + MODULES + USER_SCRIPT + overrides);
  w.__go();
  await clock.tickAsync(5000);
  const run = (w.__store.bookingRuns || [])[0] || {};
  const notes = w.__messages.filter((m) => m.type === 'runNotify').map((m) => `${m.title}: ${m.message}`);
  clock.uninstall();
  w.close();
  return { outcome: run.outcome, statuses: run.statuses, notifications: notes, runs: (w.__store.bookingRuns || []).length };
}

// --- Scenarios ----------------------------------------------------------------
const fixed = (...answers) => (n) => answers[Math.min(n, answers.length) - 1];
const ok = (latency) => ({ outcome: 'ok', latency });
const unable = (latency = 200) => ({ outcome: 'unable', latency });
const highload = (latency = 1500, rerender = false) => ({ outcome: 'highload', latency, rerender });
const blocked = (latency = 50) => ({ outcome: 'blocked', latency });
const booked = (r) => r.outcome === 'confirmed' && r.notifications.some((n) => /^Ticket booked: confirmed: CNF/.test(n));

const SCENARIOS = [
  {
    name: '10:00 replay: AC, everything answers (slowly), eWallet result recorded',
    seat: fixed(ok(6500)), fare: fixed(ok(300)), bookNow: fixed(ok(2500)), cont: fixed(ok(42000)), review: fixed(ok(59000)),
    expect: (r) => booked(r) && r.scriptRequests === 5 && r.notifications.length === 1,
  },
  {
    name: '11:00 replay: Unable → High Load → seats, then Book Now and Continue fail once',
    seat: fixed(unable(200), highload(1500, true), highload(2500), unable(300), ok(4000)),
    fare: fixed(highload(800), ok(400)), bookNow: fixed(unable(300), ok(2000)),
    cont: fixed(highload(3000), ok(20000)), review: fixed(ok(30000)),
    expect: (r) => booked(r) && !r.blocks.length,
  },
  {
    name: 'Akamai blocks the 2nd seat check; you book by hand after 11 min; script picks up',
    seat: fixed(unable(200), blocked(), ok(1500)), fare: fixed(ok(300)), bookNow: fixed(ok(2000)), cont: fixed(ok(10000)), review: fixed(ok(5000)),
    user: [
      { at: 11 * 60000, run: ({ click, card }) => click(card.querySelector('.pre-avl')) },
      { at: 11 * 60000 + 3000, run: ({ click, card }) => click(card.querySelector('.avl .pre-avl')) },
      { at: 11 * 60000 + 5000, run: ({ click, card }) => click(card.querySelector('button.train_Search')) },
    ],
    maxMs: 20 * 60000,
    expect: (r) => booked(r) && r.badge.includes('blocked') && r.notifications.some((n) => /blocked/i.test(n)),
  },
  {
    name: 'You take over after the first failure (click the class yourself)',
    seat: fixed(unable(200), ok(1500)), fare: fixed(ok(300)), bookNow: fixed(ok(2000)), cont: fixed(ok(10000)), review: fixed(ok(5000)),
    user: [
      { at: 1900, run: ({ click, card }) => click(card.querySelector('.pre-avl')) },
      { at: 5000, run: ({ click, card }) => click(card.querySelector('.avl .pre-avl')) },
      { at: 6000, run: ({ click, card }) => click(card.querySelector('button.train_Search')) },
    ],
    expect: (r) => booked(r) && r.scriptRequests === 3 && r.badge.join() === 'running,you,running,done',
  },
  {
    name: 'IRCTC keeps failing every seat check',
    seat: (n) => (n % 2 ? unable(300) : highload(2000)), fare: fixed(ok(300)), bookNow: fixed(ok(2000)), cont: fixed(ok(1000)), review: fixed(ok(1000)),
    maxMs: 5 * 60000,
    expect: (r) => !r.payment && r.scriptRequests === 9 && r.notifications.some((n) => /kept failing/.test(n)) && r.badge.at(-1) === 'you',
  },
  {
    name: 'You hammer Continue during High Load → Akamai rate block; script adds nothing',
    seat: fixed(ok(1000)), fare: fixed(ok(300)), bookNow: fixed(ok(1500)), cont: () => highload(600), review: fixed(ok(1000)),
    user: Array.from({ length: 8 }, (_, i) => ({ at: 50000 + i * 500, run: ({ click, doc }) => click(doc.querySelector('app-passenger-input button.train_Search')) })),
    maxMs: 4 * 60000,
    expect: (r) => r.blocks.length && r.notifications.length === 1,
  },
  {
    name: 'Seats show REGRET/WL only: no fare clicks, checks at the refresh pace',
    seats: 'REGRET/WL', seat: () => ok(800), fare: fixed(ok(300)), bookNow: fixed(ok(2000)), cont: fixed(ok(1000)), review: fixed(ok(1000)),
    maxMs: 60000,
    expect: (r) => !r.payment && r.fareRequests === 0 && r.scriptMaxPer5s <= 3 && r.scriptMaxPer60s <= BUDGET.per60s,
  },
  {
    name: 'eWallet page never opens: script stops waiting after 60 s, still records the ticket',
    seat: fixed(ok(1000)), fare: fixed(ok(300)), bookNow: fixed(ok(1500)), cont: fixed(ok(5000)), review: fixed(ok(5000)),
    noEwalletPage: true, ticketStatus: 'TQWL/15',
    expect: (r) => r.outcome === 'waitlisted' && r.log.some((l) => /didn't open within 60 s/.test(l)) && r.notifications.some((n) => /waitlisted: TQWL\/15/.test(n)),
  },
  {
    name: 'eWallet payment, IRCTC says the booking failed',
    seat: fixed(ok(1000)), fare: fixed(ok(300)), bookNow: fixed(ok(1500)), cont: fixed(ok(5000)), review: fixed(ok(5000)),
    ewalletFails: true,
    expect: (r) => r.outcome === 'failed-after-payment' && r.notifications.some((n) => /Paid, but the booking failed/.test(n)),
  },
];

function randomScenario(seed) {
  const rand = mulberry32(seed);
  const pick = () => {
    const x = rand();
    const latency = x < 0.7 ? 200 + rand() * 2800 : x < 0.9 ? 8000 + rand() * 2000 : 20000 + rand() * 20000;
    const y = rand();
    if (y < 0.22) return unable(150 + rand() * 300);
    if (y < 0.45) return highload(latency, rand() < 0.5);
    if (y < 0.47) return blocked();
    return ok(latency);
  };
  const user = [];
  if (rand() < 0.3) {
    const at = 1000 + rand() * 30000;
    user.push({ at, run: ({ click, card }) => card && click(card.querySelector('.pre-avl')) });
    user.push({ at: at + 4000, run: ({ click, card }) => card && click(card.querySelector('.avl .pre-avl')) });
    user.push({ at: at + 6000, run: ({ click, card }) => card && click(card.querySelector('button.train_Search:not(.disable-book)')) });
  }
  if (rand() < 0.2) {
    for (let i = 0; i < 6; i++) user.push({ at: 60000 + i * 400, run: ({ click, doc }) => click(doc.querySelector('app-passenger-input button.train_Search')) });
  }
  return {
    name: `random #${seed}`, rand, sessionRisk: 0.002,
    seat: pick, fare: pick, bookNow: pick, cont: pick, review: pick, user, maxMs: 12 * 60000,
    expect: (r) => !r.crash,
  };
}

// Checks every run must pass, whatever the scenario.
function invariants(r) {
  const broken = [];
  if (r.crash) broken.push(`crash: ${r.crash}`);
  if (r.scriptRequestsWhileBlocked) broken.push('sent while blocked');
  if (r.overlaps) broken.push('double request');
  if (r.scriptClicksDuringHold) broken.push('clicked during the hold');
  if (r.scriptMaxPer5s > BUDGET.per5s) broken.push(`${r.scriptMaxPer5s} requests in 5 s`);
  if (r.scriptMaxPer60s > BUDGET.per60s) broken.push(`${r.scriptMaxPer60s} requests in 60 s`);
  if (r.payment && !r.outcome) broken.push('no run');
  return broken;
}

(async () => {
  let failed = 0;
  const list = which === 'random' || which === 'seed' ? [] : which === 'all' ? SCENARIOS : SCENARIOS.filter((s) => s.name.toLowerCase().includes(which.toLowerCase()));
  for (const sc of list) {
    sc.rand = sc.rand || mulberry32(1);
    const r = await runScenario(sc);
    const broken = invariants(r);
    const pass = sc.expect(r) && !broken.length;
    if (!pass) failed++;
    console.log(`\n${pass ? 'PASS' : 'FAIL'}  ${r.name}${broken.length ? `  [${broken.join('; ')}]` : ''}`);
    console.log('   ', JSON.stringify({ ...r, name: undefined, log: undefined, store: undefined, timeline: undefined }));
    for (const line of r.log) console.log('     ', line);
  }

  if (which === 'all' || which.toLowerCase().includes('gateway')) {
    // UPI / bank: run to the payment page with UPI, then come back on booking-confirm.
    const upi = await runScenario({ name: 'UPI run', settings: { paymentMethod: 'BHIM/ UPI/ USSD', autoPay: false }, rand: mulberry32(2),
      seat: fixed(ok(1000)), fare: fixed(ok(300)), bookNow: fixed(ok(1500)), cont: fixed(ok(5000)), review: fixed(ok(5000)), maxMs: 120000 });
    const back = await runGatewayReturn(upi.store, 'RAC/S4/33');
    const pass = upi.outcome === 'reached-payment' && back.outcome === 'rac' && back.runs === 1 && back.notifications.some((n) => /RAC/.test(n));
    if (!pass) failed++;
    console.log(`\n${pass ? 'PASS' : 'FAIL'}  UPI gateway: result read when IRCTC reloads booking-confirm`);
    console.log('   ', JSON.stringify({ beforeGateway: upi.outcome, ...back }));
  }

  if (which === 'seed') {
    // One random run, e.g. to look at a failure: node scripts/simulate-booking.js seed 47
    const sc = randomScenario(randomRuns);
    const r = await runScenario(sc);
    const broken = invariants(r);
    if (broken.length || !sc.expect(r)) failed++;
    console.log(`${broken.length ? 'FAIL' : 'PASS'}  ${r.name}${broken.length ? `  [${broken.join('; ')}]` : ''}`);
    console.log('   requests:', r.timeline.join(' | '));
    for (const line of r.log) console.log('     ', line);
  }

  if (which === 'all' || which === 'random') {
    const totals = { runs: 0, failed: 0, booked: 0, gaveUp: 0, blocked: 0, tookOver: 0, maxPer5s: 0, maxPer60s: 0 };
    const worst = [];
    for (let seed = 1; seed <= randomRuns; seed++) {
      const sc = randomScenario(seed);
      const r = await runScenario(sc);
      const broken = invariants(r);
      totals.runs++;
      if (['confirmed', 'rac', 'waitlisted', 'booked'].includes(r.outcome)) totals.booked++;
      if (r.notifications.some((n) => /kept failing/.test(n))) totals.gaveUp++;
      if (r.blocks.length) totals.blocked++;
      if (r.badge.includes('you')) totals.tookOver++;
      totals.maxPer5s = Math.max(totals.maxPer5s, r.scriptMaxPer5s);
      totals.maxPer60s = Math.max(totals.maxPer60s, r.scriptMaxPer60s);
      if (broken.length || !sc.expect(r)) { totals.failed++; failed++; if (worst.length < 3) worst.push({ r, broken }); }
    }
    console.log(`\nRANDOM  ${JSON.stringify(totals)}`);
    for (const { r, broken } of worst) {
      console.log(`  FAIL ${r.name}: ${broken.join('; ')}`);
      console.log('     requests:', r.timeline.join(' | '));
      for (const line of r.log.slice(-15)) console.log('     ', line);
    }
  }
  console.log(failed ? `\n${failed} failed` : '\nAll passed');
  process.exit(failed ? 1 : 0);
})();
