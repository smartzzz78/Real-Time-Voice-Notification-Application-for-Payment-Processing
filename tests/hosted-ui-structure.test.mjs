import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const api = readFileSync('docs/js/api.js', 'utf8');
const auth = readFileSync('docs/js/auth.js', 'utf8');
const chrome = readFileSync('docs/js/chrome.js', 'utf8');
const index = readFileSync('docs/index.html', 'utf8');

test('API selects google.script.run only for Apps Script hosted pages', () => {
  assert.match(api, /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(api, /google\.script\.run/);
  assert.match(api, /withSuccessHandler/);
  assert.match(api, /withFailureHandler/);
  assert.match(api, /clientRequest/);
  assert.match(api, /fetch\(/);
});

test('auth bootstrap uses the shared request adapter and keeps sign-in available', () => {
  assert.match(auth, /rawRequest\(['"]bootstrap/);
  assert.match(auth, /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(auth, /PayVoxAuth\.bootstrap\(\)\.catch/);
  assert.doesNotMatch(auth, /localStorage|sessionStorage/);
});

test('runtime navigation uses Apps Script page routes while preserving GitHub links', () => {
  assert.match(chrome, /pageUrl|PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(chrome, /pageUrl\('index'\)/);
  assert.match(chrome, /pageUrl\('qr', '\?v=8'\)/);
  assert.match(chrome, /page === 'index' \? 'index\.html'/);
  assert.match(chrome, /'\?v=8'/);
});

test('hosted pages do not register a service worker', () => {
  assert.match(index, /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(index, /serviceWorker\.register/);
  assert.match(index, /!window\.PAYVOX_APPS_SCRIPT_HOSTED/);
});
