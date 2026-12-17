import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readme = readFileSync('README.md', 'utf8');
const runbook = readFileSync('docs/superpowers/runbooks/promptpay-pin-deployment.md', 'utf8');
const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));

test('documentation identifies Apps Script hosted frontend as production entry point', () => {
  assert.match(readme, /production.*Google Apps Script|Google Apps Script.*production/i);
  assert.match(readme, /GitHub Pages.*fallback|fallback.*GitHub Pages/i);
  assert.match(runbook, /hosted/i);
  assert.match(runbook, /google\.script\.run/);
});

test('hosted frontend documentation preserves PIN authentication and no-PWA constraints', () => {
  assert.match(readme, /PIN/);
  assert.match(runbook, /USER_DEPLOYING/);
  assert.match(runbook, /ANYONE_ANONYMOUS/);
  assert.match(runbook, /Service Worker|service worker/i);
  assert.match(runbook, /second browser\/device/);
});

test('public README has accurate sign-in guidance and stays concise', () => {
  assert.match(readme, /^# RTPVA/m);
  assert.match(readme, /Real-Time Payment Voice Alerts/);
  assert.match(readme, /หมายเลขพร้อมเพย์.*PIN/);
  assert.doesNotMatch(readme, /login ด้วย Google|เข้าสู่ระบบด้วย Google|login ด้วยบัญชี Google/i);
  assert.match(readme, /GitHub Pages.*fallback|fallback.*GitHub Pages/i);
  assert.match(readme, /docs\/superpowers\/runbooks\/promptpay-pin-deployment\.md/);
  assert.doesNotMatch(readme, /C:\\Users\\|Rate limit|CacheService|LockService/);
});

test('package metadata and new Apps Script projects use RTPVA branding', () => {
  assert.match(packageJson.description, /^RTPVA\b/);
  assert.match(packageJson.scripts['gas:create'], /--title "RTPVA"/);
});
