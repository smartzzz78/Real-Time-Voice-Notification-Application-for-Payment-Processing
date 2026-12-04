import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => existsSync(path) ? readFileSync(path, 'utf8') : '';
const readme = read('README.md');
const security = read('SECURITY.md');
const runbook = read('docs/superpowers/runbooks/google-login-deployment.md');

test('deployment docs require USER_ACCESSING and Google-account access', () => {
  assert.match(runbook, /USER_ACCESSING/);
  assert.match(runbook, /Google account/i);
  assert.match(runbook, /ANYONE/);
});

test('deployment docs describe per-user sheet creation and no legacy migration', () => {
  assert.match(runbook, /Spreadsheet.*ส่วนตัว|personal.*Spreadsheet/i);
  assert.match(runbook, /UserProperties/);
  assert.match(runbook, /ไม่ย้ายข้อมูล|no automatic migration/i);
});

test('deployment docs require two-account isolation verification', () => {
  assert.match(runbook, /บัญชี A/);
  assert.match(runbook, /บัญชี B/);
  assert.match(runbook, /ไม่เห็น|ไม่สามารถเห็น|cannot see/i);
});

test('security docs distinguish account grouping from authentication', () => {
  assert.match(readme, /ไม่ใช่.*สิทธิ์|ไม่ใช่.*authentication/i);
  assert.match(security, /localStorage/);
  assert.match(security, /Google account/i);
  assert.match(security, /notify/i);
});
