/**
 * What IRCTC answered, for the run's decisions and its log.
 *
 * Requests: Chrome's Resource Timing reports each IRCTC call's HTTP status and,
 * from Akamai's Server-Timing header, how long it spent at Akamai ("edge") and
 * waiting for IRCTC's own server ("origin"). IRCTC's page turns 502/503/504
 * into "Unable to perform this transaction" and 510/511 into Akamai's block
 * page ("Unable to Process Request ... Client IP").
 *
 * Messages: IRCTC's pop-up messages, fed in by the page watcher.
 *
 * Block: once Akamai refuses the connection the script sends nothing more. It
 * lifts when IRCTC answers a request normally again (the user's, later on).
 */
import { logStep, currentStage } from './bookingLog';
import { setControl, notify } from './extensionStatus';

// IRCTC's API calls, named by the step they belong to (paths from IRCTC's code).
const STEPS = [
  { step: 'Seat check', match: /\/avlFarenquiry\// },
  { step: 'Book Now', match: /\/boardingStationEnq\b/ },
  { step: 'Continue', match: /\/allLapAvlFareEnq\// },
  { step: 'Review Continue', match: /\/addonServices\b/ },
];

const BLOCK_STATUSES = [510, 511];
const BLOCK_TEXT = /client ip|unable to process request/i;
// Worth asking again: the server was busy or failed, not a rule about the booking.
const RETRYABLE_TEXT = /high load|unable to perform|try again|retry|temporar|busy|timed? ?out|unavailable|technical/i;
const KEEP = 60;

const responses = [];
const messages = [];
let blockedAt = 0;

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const istTime = (ms) => new Date(ms + 330 * 60 * 1000).toISOString().slice(11, 19);

export const isServerFailure = (status) => status === 0 || (status >= 500 && !BLOCK_STATUSES.includes(status));
export const isRetryableMessage = (text) => RETRYABLE_TEXT.test(text) && !BLOCK_TEXT.test(text);

export function isBlocked() {
  return blockedAt > 0;
}

export function markBlocked(detail) {
  if (blockedAt) return;
  blockedAt = Date.now();
  logStep(currentStage(), 'error',
    `IRCTC's security (Akamai) blocked this connection at ${istTime(blockedAt)} IST: ${detail}. ` +
    'The script has stopped sending anything. These blocks usually last about 10 minutes.');
  setControl('blocked');
  notify('IRCTC blocked this connection',
    `At ${istTime(blockedAt)} IST. The script has stopped sending requests; Akamai's blocks usually last about 10 minutes.`);
}

function liftBlock(step) {
  if (!blockedAt) return;
  logStep(currentStage(), 'info', `IRCTC is answering again (${step}, ${seconds(Date.now() - blockedAt)} after the block).`);
  blockedAt = 0;
  setControl('you');
}

// One IRCTC reply. Called by the observer below; tests call it directly.
export function recordResponse({ step, status, startedAt, endedAt, edgeMs, originMs }) {
  const response = { step, status, startedAt, endedAt };
  responses.push(response);
  if (responses.length > KEEP) responses.shift();

  const took = seconds(endedAt - startedAt);
  const where = originMs != null ? ` (IRCTC's server ${seconds(originMs)}, Akamai ${seconds(edgeMs || 0)})`
    : edgeMs != null ? ` (answered by Akamai in ${seconds(edgeMs)}; IRCTC's server not reached)` : '';
  const code = status ? `HTTP ${status}` : 'no response';
  const blocked = BLOCK_STATUSES.includes(status);
  const level = blocked ? 'error' : isServerFailure(status) ? 'warn' : 'info';
  logStep(currentStage(), level, `${step}: ${code} in ${took}${where}.`);

  if (blocked) markBlocked(`${step} got HTTP ${status}`);
  // Only a request sent after the block shows Akamai lets this connection
  // through again; a late reply to an earlier one doesn't.
  else if (status >= 200 && status < 300 && blockedAt && startedAt > blockedAt) liftBlock(step);
}

// Every IRCTC API reply, as it arrives. Content scripts share the page's
// performance timeline, so this sees IRCTC's own requests without touching them.
export function watchIrctcResponses() {
  if (typeof PerformanceObserver === 'undefined') return;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!/xmlhttprequest|fetch/.test(entry.initiatorType)) continue;
        const known = STEPS.find(({ match }) => match.test(new URL(entry.name).pathname));
        if (!known) continue;
        const timing = Object.fromEntries((entry.serverTiming || []).map((metric) => [metric.name, metric.duration]));
        recordResponse({
          step: known.step,
          status: typeof entry.responseStatus === 'number' ? entry.responseStatus : 200,
          startedAt: performance.timeOrigin + entry.startTime,
          endedAt: performance.timeOrigin + entry.responseEnd,
          edgeMs: timing.edge,
          originMs: timing.origin,
        });
      }
    }).observe({ type: 'resource', buffered: false });
  } catch {
    // Older browser without Resource Timing details: messages still work.
  }
}

// An IRCTC pop-up message, each time one appears.
export function recordMessage(text) {
  messages.push({ text, at: Date.now() });
  if (messages.length > KEEP) messages.shift();
  if (BLOCK_TEXT.test(text)) markBlocked(`"${text.slice(0, 160)}"`);
}

// Why a step failed since `since`, if IRCTC said so: its pop-up message or a
// server failure on that step's request. '' when nothing failed.
export function failureSince(step, since) {
  const message = messages.find((seen) => seen.at >= since && isRetryableMessage(seen.text));
  if (message) return message.text;
  const response = responses.find((seen) => seen.step === step && seen.endedAt >= since && isServerFailure(seen.status));
  return response ? `${step} got ${response.status ? `HTTP ${response.status}` : 'no response'}` : '';
}

// IRCTC's latest message since `since` that is not worth retrying (a rule, e.g.
// "Date outside Tatkal ARP"), or ''.
export function refusalSince(since) {
  const message = [...messages].reverse().find((seen) => seen.at >= since && !isRetryableMessage(seen.text) && !BLOCK_TEXT.test(seen.text) && /error/i.test(seen.text));
  return message ? message.text : '';
}
