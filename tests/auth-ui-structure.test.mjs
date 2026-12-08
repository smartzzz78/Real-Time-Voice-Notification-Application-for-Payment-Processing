import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const pages = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html']
  .map((path) => readFileSync(path, 'utf8'));
const api = readFileSync('docs/js/api.js', 'utf8');
const auth = existsSync('docs/js/auth.js') ? readFileSync('docs/js/auth.js', 'utf8') : '';
const styles = readFileSync('docs/css/payvox.css', 'utf8');
const chrome = readFileSync('docs/js/chrome.js', 'utf8');
const app = readFileSync('docs/js/app.js', 'utf8');
const qr = readFileSync('docs/qr.html', 'utf8');
const money = readFileSync('docs/money-in.html', 'utf8');

test('all protected pages load the shared auth module', () => {
  for (const html of pages) {
    assert.match(html, /js\/auth\.js\?v=2/);
  }
});

test('auth module bootstraps an in-memory session and exposes sign-in state', () => {
  assert.match(auth, /window\.PayVoxAuth/);
  assert.match(auth, /bootstrap\s*:/);
  assert.match(auth, /signIn\s*:\s*function/);
  assert.match(auth, /addEventListener\(['"]focus['"]/);
  assert.match(auth, /AUTH_REQUIRED/);
  assert.doesNotMatch(auth, /localStorage/);
});

test('sign-in hands GitHub Pages to hosted UI and retries through hosted bridge', () => {
  const signIn = auth.match(/signIn: function signIn\(\) \{([\s\S]*?)signOut: function signOut/);
  assert.ok(signIn, 'signIn implementation should be present');
  assert.match(signIn[1], /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(signIn[1], /PayVoxAuth\.bootstrap\(\)\.catch/);
  assert.match(signIn[1], /window\.location\.href\s*=\s*url\s*\+\s*['"]\?page=index['"]/);
  assert.doesNotMatch(signIn[1], /window\.open|action=bootstrap/);
});

test('all pages request the updated auth flow and service worker cache', () => {
  for (const page of ['docs/index.html', 'docs/qr.html', 'docs/money-in.html', 'docs/login.html']) {
    const html = readFileSync(page, 'utf8');
    assert.match(html, /js\/auth\.js\?v=2/);
  }
  const serviceWorker = readFileSync('docs/sw.js', 'utf8');
  assert.match(serviceWorker, /payvox-v1\.2\.23-calm-touch/);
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

test('protected pages show an accessible sign-in gate instead of blank content', () => {
  assert.match(auth, /pv-auth-gate/);
  assert.match(auth, /createElement/);
  assert.match(auth, /insertBefore/);
  assert.match(auth, /PayVoxAuth\.signIn/);
  assert.match(auth, /PayVoxAuth\.bootstrap/);
  assert.match(styles, /html\.pv-auth-required\s+\.pv-auth-gate/);
  assert.match(styles, /html\.pv-auth-required main\s*\{\s*visibility:\s*hidden;/);
  assert.match(auth, /aria-live/);
});

test('auth-required state shows only the full-screen gate card', () => {
  assert.match(styles, /\.pv-auth-gate\s*\{[^}]*inset:\s*0;/s);
  assert.match(styles, /html\.pv-auth-required body > \[data-pv-chrome="header"\][\s\S]*?display:\s*none;/);
  assert.match(styles, /html\.pv-auth-required body > \[data-pv-chrome="footer"\][\s\S]*?display:\s*none;/);
  assert.match(styles, /html\.pv-auth-required body > \[data-pv-chrome="nav"\][\s\S]*?display:\s*none;/);
});
