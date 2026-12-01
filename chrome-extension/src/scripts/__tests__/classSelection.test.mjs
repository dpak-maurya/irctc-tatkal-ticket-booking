import assert from 'node:assert/strict';
import { test, run } from './tiny-test-runner.mjs';

function classTokens(value) {
  const t = String(value || '').toUpperCase().match(/[A-Z0-9]+/g) || [];
  const out = new Set(t);
  if (t.includes('3A') || t.includes('3AC')) { out.add('3A'); out.add('3AC'); }
  if (t.includes('2A') || t.includes('2AC')) { out.add('2A'); out.add('2AC'); }
  if (t.includes('SL')) out.add('SLEEPER');
  return out;
}
function requestedClass(text, wanted) {
  const wantedSet = classTokens(wanted), tokens = classTokens(text);
  for (const w of wantedSet) if (tokens.has(w)) return true;
  return false;
}
function backoff(base, attempt) { return Math.max(1000, Math.min(45000, base * 2 ** attempt)); }

class El {
  constructor(text, strongText) {
    this.textContent = text;
    this.clicks = 0;
    this.children = new Map();
    if (strongText !== undefined) this.children.set('strong', new El(strongText));
  }
  querySelector(sel) { return this.children.get(sel) || null; }
  querySelectorAll(sel) {
    if (sel === '.pre-avl' || sel === '.pre-avl[]') return this.children.get('.pre-avl[]') || [];
    return [];
  }
  click() { this.clicks++; }
}

test('3A/3AC settings match the real IRCTC tab and availability label', () => {
  for (const wanted of ['3A','3AC']) {
    assert.equal(requestedClass('AC 3 Tier (3A)', wanted), true, 'tab');
    assert.equal(requestedClass('3A', wanted), true, 'availability strong');
    assert.equal(requestedClass('3AC 24', wanted), true);
    assert.equal(requestedClass('Sleeper (SL)', wanted), false);
    assert.equal(requestedClass('AC 2 Tier (2A)', wanted), false);
  }
});

test('availability target is the 3A row, never first SL row', () => {
  const sl = new El('SL', 'SL');
  const ac3 = new El('3A', '3A');
  const row = new El('14888');
  row.children.set('.pre-avl[]', [sl, ac3]);
  const target = Array.from(row.querySelectorAll('.pre-avl')).find(el => requestedClass(el.querySelector('strong')?.textContent || '', '3A'));
  assert.equal(target, ac3); assert.equal(sl.clicks, 0);
});

test('no matching class means zero clicks', () => {
  const sl = new El('SL', 'SL');
  const row = new El('14888');
  row.children.set('.pre-avl[]', [sl]);
  assert.equal(Array.from(row.querySelectorAll('.pre-avl')).find(el => requestedClass(el.querySelector('strong')?.textContent || '', '3A')), undefined);
  assert.equal(sl.clicks, 0);
});

test('backoff from refreshTime is capped at 45s', () => {
  assert.equal(backoff(5000,0),5000); assert.equal(backoff(5000,1),10000);
  assert.equal(backoff(5000,3),40000); assert.equal(backoff(5000,4),45000);
  assert.equal(backoff(0,0),1000);
});

await run();