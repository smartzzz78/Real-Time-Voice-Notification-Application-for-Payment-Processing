import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const code = readFileSync('backend/Code.gs', 'utf8');
const hosted = existsSync('backend/HostedFrontend.gs')
  ? readFileSync('backend/HostedFrontend.gs', 'utf8')
  : '';

test('Apps Script exposes hosted page routing without replacing API actions', () => {
  assert.match(code, /doGet\s*\(/);
  assert.match(code, /getHostedPage_\s*\(/);
  assert.match(hosted, /HtmlService\.createHtmlOutput/);
  assert.match(hosted, /page/);
  assert.match(hosted, /index/);
  assert.match(hosted, /money-in/);
});

test('hosted frontend uses a fixed source and safe HTML rewriting', () => {
  assert.match(hosted, /script\.google\.com|github\.io/);
  assert.match(hosted, /rewriteHostedHtml_\s*\(/);
  assert.match(hosted, /PAYVOX_APPS_SCRIPT_HOSTED/);
  assert.match(hosted, /CacheService/);
});

test('Apps Script exposes a session-protected workspace client bridge', () => {
  assert.match(code, /clientRequest\s*\(/);
  assert.match(code, /requireWorkspaceSession_\s*\(/);
  assert.match(code, /name === 'openWorkspace'/);
  assert.match(code, /jsonResponse_\s*\(/);
});

test('missing user scopes trigger Apps Script consent before API errors are caught', () => {
  const clientRequest = code.match(/function clientRequest\([^]*?\n\}/)?.[0] || '';
  const handleRequest = code.match(/function handleRequest_\([^]*?\n\}/)?.[0] || '';
  assert.match(clientRequest, /ScriptApp\.requireAllScopes\(ScriptApp\.AuthMode\.FULL\)/);
  assert.ok(clientRequest.indexOf('requireAllScopes') < clientRequest.indexOf('try {'));
  assert.match(handleRequest, /ScriptApp\.requireAllScopes\(ScriptApp\.AuthMode\.FULL\)/);
  assert.ok(handleRequest.indexOf('requireAllScopes') < handleRequest.indexOf('try {'));
});

test('hosted routes reject unknown pages rather than dispatching API actions', () => {
  assert.match(hosted, /ALLOWED_HOSTED_PAGES|allowed.*page/i);
  assert.match(hosted, /404|ไม่พบหน้า|invalid/i);
  assert.match(code, /action.*page|page.*action|params\.action/);
});
