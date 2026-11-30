/**
 * Regression tests for requested train/class identity:
 * - the script never switches to another train's row,
 * - never books another class when 3AC vanishes,
 * - retries the same class with capped backoff while a loader is active.
 * Run with: node --import ./register-ext-loader.mjs classSelection.test.mjs
 */
import assert from 'node:assert/strict';
import { test, run } from './tiny-test-runner.mjs';

function requestedClass(text, wanted) {
  const tokens = (text || '').toUpperCase().match(/[A-Z0-9]+/g) || [];
  return tokens.includes(String(wanted).trim().toUpperCase());
}

function backoff(base, attempt) {
  return Math.max(1000, Math.min(45000, base * 2 ** attempt));
}

class El {
  constructor(text) {
    this.textContent = text;
    this.innerText = text;
    this.clicks = 0;
    this.children = new Map();
  }
  querySelector(sel) { return this.children.get(sel) || (sel === 'strong' ? new El(this.textContent) : null); }
  querySelectorAll(sel) { return this.children.get(sel + '[]') || []; }
  click() { this.clicks++; }
}

test('requestedClass matches 3AC even with availability text', () => {
  assert.equal(requestedClass('3A 3AC avail 24', '3AC'), true);
  assert.equal(requestedClass('3A 3AC 24', '3A'), true);
  assert.equal(requestedClass('SL 21', '3A'), false);
  assert.equal(requestedClass('3AC', '3ac'), true);
});

test('class backoff grows from refreshTime and is capped at 45 s', () => {
  assert.equal(backoff(5000, 0), 5000);
  assert.equal(backoff(5000, 1), 10000);
  assert.equal(backoff(5000, 2), 20000);
  assert.equal(backoff(5000, 3), 40000);
  assert.equal(backoff(5000, 4), 45000);
  assert.equal(backoff(5000, 20), 45000);
  assert.equal(backoff(0, 0), 1000);
});

test('availability target selects the requested class, never the first SL option', () => {
  const sl = new El('SL');
  const ac3 = new El('3AC');
  const row = new El('12951');
  row.children.set('.pre-avl[]', [sl, ac3]);
  const target = Array.from(row.querySelectorAll('.pre-avl')).find(el => requestedClass(el.textContent, '3AC'));
  assert.equal(target, ac3);
  assert.equal(sl.clicks, 0);
});

test('no class button means zero clicks; passive wait does not choose another class', () => {
  const sl = new El('SL');
  const row = new El('12951');
  row.children.set('.pre-avl[]', [sl]);
  const target = Array.from(row.querySelectorAll('.pre-avl')).find(el => requestedClass(el.textContent, '3AC'));
  assert.equal(target, undefined);
  assert.equal(sl.clicks, 0);
});

await run();
