import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../tools/spaceweb-analytics/analytics.js', import.meta.url), 'utf8');
const counterId = '123456789';

function fixture(storedChoice) {
  const appended = [], calls = [];
  const element = () => ({
    hidden: true, listeners: {}, focus() {},
    addEventListener(type, listener) { this.listeners[type] = listener; },
    remove() {},
  });
  const panel = element(), settings = element(), accept = element(), decline = element();
  const fields = {
    '[data-analytics-status]': element(), '[data-analytics-accept]': accept,
    '[data-analytics-decline]': decline, '[data-analytics-close]': element(),
  };
  panel.querySelector = selector => fields[selector];
  const window = { ZSKI_ANALYTICS: { enabled: true, counterId }, addEventListener() {} };
  const document = {
    querySelector: selector => selector === '[data-analytics-choice]' ? panel : settings,
    addEventListener() {}, referrer: '', createElement: element,
    head: { append: node => appended.push(node) },
  };
  const localStorage = {
    getItem: () => storedChoice == null ? null : JSON.stringify({
      allowed: storedChoice, expires: Date.now() + 60000,
    }),
    setItem() {},
  };
  vm.runInNewContext(source, {
    window, document, localStorage, location: { pathname: '/contacts.html' },
    setTimeout: () => 1, clearTimeout() {}, URL,
  });
  return { window, panel, appended, calls, accept, decline,
    finish() {
      window.ym = (...args) => calls.push(args);
      appended.at(-1).onload();
    },
  };
}

test('no vendor request before consent or after refusing', () => {
  const f = fixture();
  assert.equal(f.panel.hidden, false);
  assert.equal(f.appended.length, 0);
  f.decline.listeners.click();
  assert.equal(f.appended.length, 0);
  assert.equal(fixture(false).appended.length, 0);
});

test('accept loads the script; revocation stops the counter', () => {
  const f = fixture();
  f.accept.listeners.click();
  assert.equal(f.appended.length, 1);
  assert.equal(f.appended[0].src, 'https://mc.yandex.ru/metrika/tag.js');
  f.finish();
  assert.deepEqual(f.calls.map(call => call[1]), ['init', 'hit']);
  assert.equal(f.calls[0][2].webvisor, false);
  f.decline.listeners.click();
  assert.equal(f.calls.at(-1)[1], 'destruct');
});

test('revocation during load prevents init and hit', () => {
  const f = fixture();
  f.accept.listeners.click();
  f.decline.listeners.click();
  f.finish();
  assert.deepEqual(f.calls, []);
});
