import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const entry = readFileSync('backend/Code.gs', 'utf8');
const hosted = readFileSync('backend/HostedFrontend.gs', 'utf8');
const styles = readFileSync('docs/css/payvox.css', 'utf8');

test('login page is an allowed Apps Script hosted page', () => {
  assert.match(hosted, /login:\s*['"]login\.html['"]/);
});

test('Apps Script web app opens the login page by default and preserves explicit routes', () => {
  assert.match(entry, /params\.page\s*\|\|\s*['"]login['"]/);
  assert.match(hosted, /index:\s*['"]index\.html['"]/);
  assert.match(hosted, /qr:\s*['"]qr\.html['"]/);
  assert.match(hosted, /['"]money-in['"]:\s*['"]money-in\.html['"]/);
});

test('dedicated login page uses Google auth and redirects after successful bootstrap', () => {
  assert.ok(existsSync('docs/login.html'));
  const page = readFileSync('docs/login.html', 'utf8');
  assert.match(page, /PayVoxAuth\.signIn/);
  assert.match(page, /PayVoxAuth\.ready/);
  assert.match(page, /เชื่อมต่อบริการไม่ได้/);
  assert.match(page, /page=index/);
  assert.doesNotMatch(page, /OTP|password|passcode/i);
  assert.match(page, /payvox\.css\?v=13/);
  assert.match(styles, /\.pv-login-card/);
});

test('login page exposes retry and accessible Google action', () => {
  const page = existsSync('docs/login.html') ? readFileSync('docs/login.html', 'utf8') : '';
  assert.match(page, /aria-label|aria-labelledby/);
  assert.match(page, /<main[^>]*tabindex=["']-1["']/);
  assert.match(page, /ลองอีกครั้ง|เข้าสู่ระบบด้วย Google/);
  assert.match(page, /type=["']button["']/);
});

test('global auth gate does not hide the dedicated login page main content', () => {
  assert.match(styles, /html\.pv-auth-(?:pending|required) body\.pv-login-page main/);
});

test('login page uses a balanced desktop layout that stacks on small screens', () => {
  const page = readFileSync('docs/login.html', 'utf8');
  assert.match(page, /class="pv-login-layout"/);
  assert.match(page, /class="pv-login-intro"/);
  assert.match(styles, /\.pv-login-layout\s*\{[^}]*grid-template-columns/s);
  assert.match(styles, /@media \(max-width: 768px\)/);
});
