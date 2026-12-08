import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const pages = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html']
  .map((path) => readFileSync(path, 'utf8'));
const api = readFileSync('docs/js/api.js', 'utf8');
const auth = existsSync('docs/js/auth.js') ? readFileSync('docs/js/auth.js', 'utf8') : '';
const chrome = readFileSync('docs/js/chrome.js', 'utf8');
const app = readFileSync('docs/js/app.js', 'utf8');
const qr = readFileSync('docs/qr.html', 'utf8');
const money = readFileSync('docs/money-in.html', 'utf8');

test('all protected pages load the shared auth module', () => {
  for (const html of pages) {
    assert.match(html, /js\/auth\.js\?v=1/);
  }
});

test('auth module bootstraps an in-memory session and exposes sign-in state', () => {
  assert.match(auth, /window\.PayVoxAuth/);
  assert.match(auth, /bootstrap\s*:/);
  assert.match(auth, /signIn\s*:\s*function/);
  assert.match(auth, /window\.open/);
  assert.match(auth, /addEventListener\(['"]focus['"]/);
  assert.match(auth, /AUTH_REQUIRED/);
  assert.doesNotMatch(auth, /localStorage/);
});

test('API sends browser credentials and normalizes auth failures', () => {
  assert.match(api, /credentials\s*:\s*['"]include['"]/);
  assert.match(api, /AUTH_REQUIRED/);
  assert.match(api, /PayVoxAuth\.ready/);
});

test('shared chrome includes an accessible Google sign-in status area', () => {
  assert.match(chrome, /pv-auth-status/);
  assert.match(chrome, /เข้าสู่ระบบด้วย Google/);
  assert.match(auth, /ออกจากระบบ/);
});

test('main page waits for authenticated session before polling data', () => {
  assert.match(app, /PayVoxAuth\.require\(\)/);
});

test('QR and money-in initializers require authentication directly', () => {
  assert.match(qr, /PayVoxAuth\.require\(\)\.then/);
  assert.match(money, /PayVoxAuth\.require\(\)\.then/);
});

test('sign-out stops polling and invalidates protected API calls', () => {
  assert.match(auth, /generation/);
  assert.match(auth, /require: function require\(\) \{[\s\S]*if \(!window\.PayVoxAuth\.isAuthenticated\(\)/);
  assert.match(api, /isAuthenticated\(\)/);
  assert.match(app, /clearInterval/);
});

test('stale auth bootstrap responses cannot overwrite a newer session result', () => {
  assert.match(auth, /requestGeneration\s*=\s*\+\+generation/);
  assert.match(auth, /requestGeneration\s*!==\s*generation/);
});

test('non-auth bootstrap failures remain distinguishable from sign-in-required', () => {
  assert.match(auth, /status:\s*failure\.code\s*===\s*['"]AUTH_REQUIRED['"]/);
  assert.match(auth, /:\s*['"]error['"]/);
});
