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

test('login accepts only owner-provisioned workspaces without Google sign-in', () => {
  assert.match(login, /name="workspaceId"/);
  assert.match(login, /name="pin"/);
  assert.match(login, /เจ้าของระบบตั้งค่าไว้/);
  assert.match(login, /ติดต่อเจ้าของระบบให้ตั้งค่าก่อน/);
  assert.match(login, /PayVoxWorkspace\.open/);
  assert.doesNotMatch(login, /PayVoxAuth|google-sign-in|เข้าสู่ระบบด้วย Google/i);
});

test('login fields are accessible and omit the removed PIN disclaimer', () => {
  assert.match(login, /aria-labelledby/);
  assert.match(login, /<main[^>]*tabindex=["']-1["']/);
  assert.match(login, /autocomplete="current-password"/);
  assert.doesNotMatch(login, /ผู้ที่รู้ทั้งหมายเลขและ PIN/);
});
