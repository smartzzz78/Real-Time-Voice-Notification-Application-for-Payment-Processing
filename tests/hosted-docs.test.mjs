import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readme = readFileSync('README.md', 'utf8');
const runbook = readFileSync('docs/superpowers/runbooks/google-login-deployment.md', 'utf8');

test('documentation identifies Apps Script hosted frontend as production entry point', () => {
  assert.match(readme, /Apps Script.*frontend|frontend.*Apps Script/i);
  assert.match(readme, /hosted.*Apps Script|Apps Script.*hosted|google\.script\.run/i);
  assert.match(runbook, /hosted/i);
  assert.match(runbook, /google\.script\.run/);
  assert.match(runbook, /GitHub Pages.*fallback|fallback.*GitHub Pages/i);
});

test('hosted frontend documentation preserves authentication and no-PWA constraints', () => {
  assert.match(runbook, /USER_ACCESSING/);
  assert.match(runbook, /ANYONE/);
  assert.match(runbook, /Service Worker|service worker/i);
  assert.match(runbook, /A และบัญชี B|บัญชี A และบัญชี B/);
});
