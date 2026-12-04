import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const pages = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html']
  .map((path) => readFileSync(path, 'utf8'));
const api = readFileSync('docs/js/api.js', 'utf8');
const auth = existsSync('docs/js/auth.js') ? readFileSync('docs/js/auth.js', 'utf8') : '';
const chrome = readFileSync('docs/js/chrome.js', 'utf8');
const app = readFileSync('docs/js/app.js', 'utf8');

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
