import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const entry = readFileSync('backend/Code.gs', 'utf8');
const hosted = readFileSync('backend/HostedFrontend.gs', 'utf8');
const login = readFileSync('docs/login.html', 'utf8');

test('Apps Script serves the PromptPay and PIN page by default', () => {
  assert.match(hosted, /login:\s*['"]login\.html['"]/);
  assert.match(entry, /params\.page\s*\|\|\s*['"]login['"]/);
});

test('login offers new workspace creation and shared-device access without Google', () => {
  assert.match(login, /name="workspaceId"/);
  assert.match(login, /name="pin"/);
  assert.match(login, /first use|คนแรกที่ลงทะเบียน/i);
  assert.match(login, /PayVoxWorkspace\.open/);
  assert.doesNotMatch(login, /PayVoxAuth|google-sign-in|เข้าสู่ระบบด้วย Google/i);
});

test('login fields are accessible and omit the removed PIN disclaimer', () => {
  assert.match(login, /aria-labelledby/);
  assert.match(login, /<main[^>]*tabindex=["']-1["']/);
  assert.match(login, /autocomplete="current-password"/);
  assert.doesNotMatch(login, /ผู้ที่รู้ทั้งหมายเลขและ PIN/);
});
