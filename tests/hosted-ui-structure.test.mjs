import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const api = readFileSync('docs/js/api.js', 'utf8');
const workspace = readFileSync('docs/js/workspace.js', 'utf8');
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

test('workspace module supports session handoff without persisting credentials', () => {
  assert.match(workspace, /sessionStorage/);
  assert.match(workspace, /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(workspace, /location\.replace/);
  assert.doesNotMatch(workspace, /localStorage.*TOKEN_KEY/s);
});

test('runtime navigation uses Apps Script page routes while preserving GitHub links', () => {
  assert.match(chrome, /pageUrl|PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(chrome, /pageUrl\('index'\)/);
  assert.match(chrome, /pageUrl\('qr', '\?v=8'\)/);
  assert.match(chrome, /target="_top"[^>]*data-pv-nav="qr"|data-pv-nav="qr"[^>]*target="_top"/);
  assert.match(chrome, /target="_top"[^>]*data-pv-nav="slip"|data-pv-nav="slip"[^>]*target="_top"/);
  assert.match(chrome, /page === 'index' \? 'index\.html'/);
  assert.match(chrome, /'\?v=8'/);
});

test('sign out navigates the top-level Apps Script page to login', () => {
  assert.match(chrome, /PayVoxWorkspace\.signOut\(\)/);
  assert.match(chrome, /window\.top\.location\.href=PayVoxWorkspace\.pageUrl/);
});

test('hosted pages do not register a service worker', () => {
  assert.match(index, /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(index, /serviceWorker\.register/);
  assert.match(index, /!window\.PAYVOX_APPS_SCRIPT_HOSTED/);
});
