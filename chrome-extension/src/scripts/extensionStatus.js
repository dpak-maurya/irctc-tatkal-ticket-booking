/**
 * Run status for the extension itself: the toolbar badge and system
 * notifications, both drawn by the service worker (sw.js). Nothing here touches
 * IRCTC's page.
 *
 * Badge states: running (the script is working), you (you have control),
 * blocked (IRCTC's security refused this connection), done (badge cleared).
 */

function send(message) {
  try {
    // The callback swallows "no receiver" after the extension was reloaded.
    chrome.runtime.sendMessage(message, () => void chrome.runtime.lastError);
  } catch {
    // Extension context gone (reloaded mid-run): nothing to tell.
  }
}

let control = '';

export function setControl(state) {
  if (state === control) return;
  control = state;
  send({ type: 'runControl', state });
}

export function getControl() {
  return control;
}

export function notify(title, message) {
  send({ type: 'runNotify', title, message: String(message || '').slice(0, 250) });
}
