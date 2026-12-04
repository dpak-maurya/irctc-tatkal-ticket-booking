// README screenshots from the built extension, with demo data.
//
//   npm run build && npm run screenshots
//
// Copies dist/ to a temporary folder, gives the pages a stand-in chrome.storage
// holding demo settings and two demo booking runs, serves it on 127.0.0.1 and
// takes the pictures with headless Chrome. Writes docs/screenshots/*.png.
// The people, bookings and login in the pictures are made up.
// Set CHROME_PATH if Chrome isn't in the usual macOS place.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFile } = require('child_process');
const { promisify } = require('util');

// Not execFileSync: it would block this process, and with it the server below
// that Chrome is loading the pages from.
const run = promisify(execFile);

const repo = path.resolve(__dirname, '..');
const dist = path.join(repo, 'dist');
const out = path.join(repo, 'docs', 'screenshots');
const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

if (!fs.existsSync(path.join(dist, 'options.html'))) {
  console.error('dist/ has no build. Run `npm run build` first.');
  process.exit(1);
}

// --- Demo data -----------------------------------------------------------------
const IST_MS = 330 * 60 * 1000;
const istDay = (offsetDays) => new Date(Date.now() + IST_MS + offsetDays * 86400000).toISOString().slice(0, 10);
const ddmmyyyy = (ymd) => ymd.split('-').reverse().join('/');
const cellDate = (ymd) => new Date(`${ymd}T00:00:00+05:30`).toLocaleDateString('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short',
}).replace(/^(\w+) /, '$1, ');

const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'), 'utf8'));
const version = manifest.version_name || manifest.version;

const journeyDate = istDay(7);
const settings = {
  automationStatus: true,
  username: 'demo.traveller',
  password: 'demo-password',
  scheduleDate: istDay(6),
  targetTime: '10:00:00',
  searchSecondsBefore: 30,
  refreshTime: 5000,
  trainNumber: '12951',
  from: 'MMCT',
  to: 'NDLS',
  quotaType: 'TATKAL',
  isOpeningDayBooking: false,
  accommodationClass: '3A',
  dateString: journeyDate,
  paymentType: 'Wallets',
  paymentMethod: 'E-Wallet',
  paymentProvider: 'IRCTC eWallet',
  autoPay: true,
  mobileNumber: '9876543210',
  autoUpgradation: false,
  confirmberths: true,
  travelInsuranceOpted: 'yes',
  preferredLanguage: 'English',
  loginMinutesBefore: 2,
  passengerNames: [],
  masterData: false,
  passengerList: [
    { id: 1, name: 'Asha Verma', age: '34', gender: 'F', preference: 'LB', foodChoice: 'V', isSelected: true },
    { id: 2, name: 'Rohan Verma', age: '36', gender: 'M', preference: 'UB', foodChoice: 'N', isSelected: true },
  ],
  infantList: [],
  showInfant: false,
  autoSolveCaptcha: false,
  autoSubmitCaptcha: false,
  autoProcessPopup: true,
};

function demoRun({ id, daysAgo, train, from, to, quota, cls, outcome, statuses, seats }) {
  const runDay = istDay(-daysAgo);
  const opening = Date.parse(`${runDay}T10:00:00+05:30`);
  const t = (seconds) => opening + Math.round(seconds * 1000);
  const ticket = `Ticket booked: ${statuses.join(', ')}.`;
  const steps = [
    [-120, 'login', 'Signing in.'],
    [-112, 'login', 'Logged in.'],
    [-108, 'search', 'Search form filled.'],
    [-30, 'search', 'Search clicked 30.0 s before booking opens.'],
    [-29.3, 'trainList', 'Train list loaded.'],
    [-27.8, 'trainList', 'Waiting 28.3 s on the train list for booking to open.'],
    [0.62, 'trainList', 'First seat check sent 620 ms after booking opened.'],
    [5.9, 'trainList', "Seat check: HTTP 200 in 5.3 s (IRCTC's server 5.2 s, Akamai 0.1 s)."],
    [5.95, 'trainList', 'IRCTC replied 5.3 s after the seat check.'],
    [5.96, 'trainList', `Seat check: ${cellDate(istDay(-daysAgo + 1))} ${seats} | data age: fresh`],
    [6.6, 'bookNow', 'Book Now clicked.'],
    [8.9, 'passenger', 'Passenger page loaded.'],
    [9.9, 'passenger', 'Continue clicked. IRCTC holds it until its minimum time after Book Now.'],
    [66.8, 'passenger', "Continue: HTTP 200 in 11.8 s (IRCTC's server 11.7 s, Akamai 0.1 s)."],
    [67, 'review', 'Review page loaded 60.4 s after Book Now.'],
    [67.6, 'review', 'Continue clicked.'],
    [84.6, 'review', "Review Continue: HTTP 200 in 16.9 s (IRCTC's server 16.5 s, Akamai 0.1 s)."],
    [84.7, 'payment', 'Payment page loaded.'],
    [84.9, 'payment', 'Payment method selected: E-Wallet.'],
    [85.1, 'payment', 'Payment provider selected: IRCTC eWallet.'],
    [85.1, 'payment', 'Pay & Book clicked.'],
    [86.5, 'payment', 'eWallet CONFIRM clicked.'],
    [97, 'confirmation', 'Booking result shown.'],
    [98, 'confirmation', ticket],
  ].map(([seconds, stage, message]) => ({ t: t(seconds), stage, level: 'info', message }));
  return {
    id,
    startedAt: t(-120),
    endedAt: t(98),
    version: `${version} · demo`,
    plan: {
      trainNumber: train, from, to, journeyDate: ddmmyyyy(istDay(-daysAgo + 1)), quota, accommodationClass: cls,
      openingAt: opening, searchSecondsBefore: 30, refreshTime: 5000, passengers: 2, infants: 0,
      masterData: false, paymentMethod: 'E-Wallet', paymentProvider: 'IRCTC eWallet', autoPay: true,
    },
    stage: 'confirmation',
    outcome,
    reason: '',
    statuses,
    marks: {
      loggedIn: t(-112), searchClicked: t(-30), trainList: t(-29.3), firstCheck: t(0.62), bookNow: t(6.6),
      passengerPage: t(8.9), passengerContinue: t(9.9), reviewPage: t(67), reviewContinue: t(67.6),
      paymentPage: t(84.7), payClicked: t(85.1), confirmation: t(97),
    },
    steps,
  };
}

const store = {
  tatkalTicketBookingFormData: settings,
  bookingRuns: [
    demoRun({ id: 'run-demo-1', daysAgo: 1, train: '12951', from: 'MMCT', to: 'NDLS', quota: 'TATKAL', cls: '3A',
      outcome: 'confirmed', statuses: ['CNF/B4/23/LOWER', 'CNF/B4/24/UPPER'], seats: 'AVAILABLE-0041' }),
    demoRun({ id: 'run-demo-2', daysAgo: 9, train: '12627', from: 'SBC', to: 'NDLS', quota: 'TATKAL', cls: 'SL',
      outcome: 'waitlisted', statuses: ['TQWL/12'], seats: 'AVAILABLE-0006' }),
  ],
  selectedTab: 0,
};

// A stand-in for the chrome.* calls the pages make.
const fakeChrome = `
(() => {
  const store = ${JSON.stringify(store)};
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const get = (keys, callback) => {
    const wanted = keys == null ? Object.keys(store) : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
    const result = {};
    for (const key of wanted) if (key in store) result[key] = copy(store[key]);
    if (callback) { setTimeout(() => callback(result), 0); return undefined; }
    return Promise.resolve(result);
  };
  const set = (items, callback) => {
    Object.assign(store, copy(items));
    if (callback) { setTimeout(callback, 0); return undefined; }
    return Promise.resolve();
  };
  const noopEvent = { addListener() {}, removeListener() {} };
  window.chrome = {
    runtime: {
      lastError: undefined, id: 'demo',
      getManifest: () => (${JSON.stringify({ version: manifest.version, version_name: manifest.version_name })}),
      getURL: (file) => file, sendMessage() {}, openOptionsPage() {}, onMessage: noopEvent,
    },
    storage: { local: { get, set }, onChanged: noopEvent },
    tabs: { query: (query, callback) => (callback ? callback([]) : Promise.resolve([])), create() {}, update() {} },
    alarms: { create() {}, clear: () => Promise.resolve(true), onAlarm: noopEvent },
  };
})();`;


// --- Pages -----------------------------------------------------------------------
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ttb-shots-'));
fs.cpSync(dist, work, { recursive: true });
fs.writeFileSync(path.join(work, 'demo-chrome.js'), fakeChrome);
const withScripts = (page, extra = []) => fs.readFileSync(path.join(dist, page), 'utf8')
  .replace('<script defer="defer"', `${['demo-chrome.js', ...extra].map((src) => `<script src="${src}"></script>`).join('')}<script defer="defer"`);
fs.writeFileSync(path.join(work, 'shot-settings.html'), withScripts('options.html'));
// The drawer opens the newest run by itself.
fs.writeFileSync(path.join(work, 'shot-history.html'), withScripts('options.html'));
fs.writeFileSync(path.join(work, 'shot-guide.html'), withScripts('how-to-use.html'));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer((request, response) => {
  const file = path.join(work, decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (!file.startsWith(work) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    response.writeHead(404); response.end(); return;
  }
  response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(response);
});

server.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  fs.mkdirSync(out, { recursive: true });
  const shots = [
    { name: 'settings', url: `${base}/shot-settings.html`, size: '1280,800' },
    { name: 'booking-history', url: `${base}/shot-history.html#history`, size: '1280,800' },
    { name: 'guide', url: `${base}/shot-guide.html`, size: '1280,800' },
  ];
  try {
    for (const shot of shots) {
      const file = path.join(out, `${shot.name}.png`);
      await run(chromePath, [
        '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${path.join(work, 'profile')}`, `--window-size=${shot.size}`,
        '--force-device-scale-factor=1.25', '--virtual-time-budget=8000', `--screenshot=${file}`, shot.url,
      ], { timeout: 90000 });
      console.log(`wrote ${path.relative(repo, file)}`);
    }
  } catch (error) {
    console.error('Screenshot failed:', error.message);
    process.exitCode = 1;
  } finally {
    server.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
});
