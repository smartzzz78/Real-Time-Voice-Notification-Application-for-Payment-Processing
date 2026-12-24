import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const pages = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html', 'docs/login.html']
  .map((path) => readFileSync(path, 'utf8'));
const api = readFileSync('docs/js/api.js', 'utf8');
const workspace = readFileSync('docs/js/workspace.js', 'utf8');
const chrome = readFileSync('docs/js/chrome.js', 'utf8');
const app = readFileSync('docs/js/app.js', 'utf8');
const styles = readFileSync('docs/css/payvox.css', 'utf8');

test('all app pages load the shared workspace module and no Google auth module', () => {
  for (const html of pages) assert.match(html, /js\/workspace\.js\?v=3/);
  assert.doesNotMatch(pages.join('\n'), /js\/auth\.js|PayVoxAuth/);
});

test('login form accepts PromptPay identifier and numeric PIN', () => {
  const login = pages[3];
  assert.match(login, /name="workspaceId"/);
  assert.match(login, /name="pin"/);
  assert.match(login, /pattern="\[0-9\]\{8,32\}"/);
  assert.match(login, /PayVoxWorkspace\.open/);
  assert.match(login, /pattern="\[0-9 \(\)\\-\]\{10,24\}"/);
});

test('Apps Script login and app navigation stay on the web app URL', () => {
  assert.match(pages[3], /window\.location\.replace\(hostedPageUrl\('index'\)\)/);
  assert.match(pages[3], /window\.PayVoxWorkspace\.pageUrl\(page\)/);
  assert.match(workspace, /function hostedPageUrl\(page, query\)/);
  assert.match(workspace, /apiUrl \+ '\?page=' \+ encodeURIComponent\(page\)/);
  assert.match(workspace, /location\.replace\(hostedPageUrl\('login'\)\)/);
  assert.match(chrome, /window\.PayVoxWorkspace\.pageUrl\(page, query\)/);
  assert.doesNotMatch(workspace, /location\.(?:href|replace)\s*=\s*['"]\?page=/);
});

test('chrome mounts only after config and workspace navigation helpers are available', () => {
  for (const html of pages.slice(0, 3)) {
    const workspaceLoad = html.indexOf('js/workspace.js?v=3');
    const chromeMount = html.indexOf('PayVoxChrome.mount');
    assert.ok(workspaceLoad >= 0 && chromeMount > workspaceLoad);
  }
});

test('workspace page URLs resolve to the configured Apps Script endpoint', () => {
  const location = { search: '?page=login', replace() {} };
  const session = new Map();
  const window = {
    PAYVOX_APPS_SCRIPT_HOSTED: true,
    APP_CONFIG: { API_URL: 'https://script.google.com/macros/s/test/exec' },
    location
  };
  const context = {
    window, location, URLSearchParams,
    sessionStorage: {
      getItem: (key) => session.get(key) || null,
      setItem: (key, value) => session.set(key, value),
      removeItem: (key) => session.delete(key)
    },
    document: { documentElement: { classList: { add() {}, remove() {} } } }
  };
  vm.runInNewContext(workspace, context);
  assert.equal(window.PayVoxWorkspace.pageUrl('index'),
    'https://script.google.com/macros/s/test/exec?page=index');
  assert.equal(window.PayVoxWorkspace.pageUrl('qr', '?v=8'),
    'https://script.google.com/macros/s/test/exec?page=qr&v=8');
});

test('hosted QR route is recognized inside the HtmlService sandbox frame', () => {
  const redirects = [];
  const location = { search: '', pathname: '/userCodeAppPanel', replace: (url) => redirects.push(url) };
  const session = new Map();
  const window = {
    PAYVOX_APPS_SCRIPT_HOSTED: true,
    PAYVOX_HOSTED_PAGE: 'qr',
    APP_CONFIG: { API_URL: 'https://script.google.com/macros/s/test/exec' },
    location
  };
  const context = {
    window, location, URLSearchParams,
    sessionStorage: {
      getItem: (key) => session.get(key) || null,
      setItem: (key, value) => session.set(key, value),
      removeItem: (key) => session.delete(key)
    },
    document: { documentElement: { classList: { add() {}, remove() {} } } }
  };
  vm.runInNewContext(workspace, context);
  assert.deepEqual(redirects, [
    'https://script.google.com/macros/s/test/exec?page=login'
  ]);
});

test('login layout is compact on desktop and mobile without clipping content', () => {
  assert.match(pages[3], /css\/payvox\.css\?v=18/);
  assert.match(styles, /\.pv-login-layout\s*\{[^}]*width:\s*min\(100%,\s*960px\)/s);
  assert.match(styles, /\.pv-login-intro\s*\{[^}]*min-height:\s*440px/s);
  assert.match(styles, /\.pv-login-intro\s*\{[^}]*display:\s*flex/s);
  assert.match(styles, /@media \(max-width: 768px\)\s*\{[^]*?\.pv-login-card\s*\{\s*padding:\s*20px/s);
  assert.doesNotMatch(styles, /\.pv-login-main\s*\{[^}]*height:\s*100vh/s);
});

test('login status and footer links remain readable at 14px', () => {
  assert.match(styles, /\.pv-login-status\s*\{[^}]*font-size:\s*14px/s);
  assert.match(styles, /\.pv-login-links a\s*\{[^}]*font-size:\s*14px/s);
});

test('login intro omits the three benefit bullets', () => {
  assert.doesNotMatch(pages[3], /ดูรายการและยอดรวมเงินเข้า|รับการแจ้งเตือนด้วยเสียง|ใช้พื้นที่ข้อมูลร่วมกันหลายอุปกรณ์|ไม่ใช้ Google login หรือ SMS/);
});

test('workspace session is stored only for the browser session and handoff is hosted', () => {
  assert.match(workspace, /sessionStorage\.setItem\(TOKEN_KEY/);
  assert.match(workspace, /sessionStorage\.removeItem\(TOKEN_KEY/);
  assert.match(workspace, /location\.replace\(apiUrl \+ '\?page='/);
  assert.match(workspace, /page !== 'login' && !getToken\(\)/);
  assert.doesNotMatch(workspace, /localStorage.*TOKEN_KEY/s);
});

test('API passes the opaque session token through the hosted bridge and guards protected calls', () => {
  assert.match(api, /runner\.clientRequest\(action, payload \|\| \{\}, params \|\| \{\},/);
  assert.match(api, /PayVoxWorkspace\.getToken\(\)/);
  assert.match(api, /isAuthenticated\(\)/);
  assert.match(api, /SESSION_EXPIRED/);
});

test('protected pages wait for an authenticated workspace before reading data', () => {
  assert.match(app, /PayVoxWorkspace\.require\(\)/);
  assert.match(pages[1], /PayVoxWorkspace\.require\(\)\.then/);
  assert.match(pages[2], /PayVoxWorkspace\.require\(\)\.then/);
});

test('workspace ID becomes the default account filter on each device', () => {
  assert.match(workspace, /PayVoxAccount\.set\(result\.workspaceId\)/);
  assert.match(workspace, /PayVoxAccount\.set\(window\.PayVoxWorkspace\.workspaceId\(\)\)/);
});

test('slips are read through the authenticated private-file action', () => {
  assert.match(pages[0], /getFileData/);
  assert.match(pages[2], /createWithUpload/);
  assert.match(pages[2], /filePayload/);
  assert.match(readFileSync('backend/Drive.gs', 'utf8'), /function getFileData_/);
});

test('money entry keeps optional fields behind progressive disclosure', () => {
  assert.match(pages[2], /<details[^>]*id="optional-money-fields"/);
  assert.match(pages[2], /ข้อมูลเพิ่มเติม/);
  assert.match(pages[2], /id="in-customer"/);
  assert.match(pages[2], /id="in-bank"/);
  assert.match(pages[2], /id="in-ref"/);
  assert.match(pages[2], /id="in-note"/);
});

test('dashboard empty feed has a direct money entry action and modal semantics', () => {
  assert.match(app, /ยังไม่มีรายการแรก/);
  assert.match(app, /href="money-in\.html"/);
  assert.match(readFileSync('docs/index.html', 'utf8'), /role="dialog"/);
  assert.match(readFileSync('docs/index.html', 'utf8'), /aria-modal="true"/);
  assert.match(readFileSync('docs/index.html', 'utf8'), /aria-label="ปิดหน้าต่าง"/);
  assert.match(styles, /:focus-visible/);
});

test('session checking cannot leave the dashboard permanently invisible', () => {
  assert.doesNotMatch(styles, /\.pv-workspace-checking main\s*\{\s*visibility:\s*hidden\s*;/);
});
