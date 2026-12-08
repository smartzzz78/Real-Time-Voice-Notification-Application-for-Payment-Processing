import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pages = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html', 'docs/login.html']
  .map((path) => readFileSync(path, 'utf8'));
const api = readFileSync('docs/js/api.js', 'utf8');
const workspace = readFileSync('docs/js/workspace.js', 'utf8');
const app = readFileSync('docs/js/app.js', 'utf8');

test('all app pages load the shared workspace module and no Google auth module', () => {
  for (const html of pages) assert.match(html, /js\/workspace\.js\?v=1/);
  assert.doesNotMatch(pages.join('\n'), /js\/auth\.js|PayVoxAuth/);
});

test('login form accepts PromptPay identifier and numeric PIN', () => {
  const login = pages[3];
  assert.match(login, /name="workspaceId"/);
  assert.match(login, /name="pin"/);
  assert.match(login, /pattern="\[0-9\]\{8,32\}"/);
  assert.match(login, /PayVoxWorkspace\.open/);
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
  assert.match(pages[2], /payload\.fileUrl = uploaded\.id/);
  assert.match(readFileSync('backend/Drive.gs', 'utf8'), /function getFileData_/);
});
