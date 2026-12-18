import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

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

test('hosted frontend cache version is invalidated for the routed navigation fix', () => {
  assert.match(hosted, /HOSTED_FRONTEND_VERSION\s*=\s*['"]v10['"]/);
});

test('hosted frontend adds a mobile viewport meta tag through HtmlService', () => {
  const metaTags = [];
  const titles = [];
  const output = {
    setTitle(title) { titles.push(title); return this; },
    addMetaTag(name, content) {
      metaTags.push({ name, content });
      return this;
    },
    setXFrameOptionsMode() { return this; }
  };
  const context = {
    CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
    UrlFetchApp: { fetch: () => ({ getContentText: () => '<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>' }) },
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/test/exec' }) },
    HtmlService: {
      createHtmlOutput: () => output,
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' }
    }
  };
  vm.runInNewContext(hosted, context);

  context.getHostedPage_('login');

  assert.deepEqual(metaTags, [{
    name: 'viewport',
    content: 'width=device-width, initial-scale=1, viewport-fit=cover'
  }]);
  assert.deepEqual(titles, ['RTPVA']);
});

test('rewritten page links use the Apps Script web app URL, not the sandbox frame URL', () => {
  assert.match(hosted, /rewriteHostedHtml_\(html, name, HOSTED_FRONTEND_BASE, ScriptApp\.getService\(\)\.getUrl\(\)\)/);
  const context = {};
  vm.runInNewContext(hosted, context);
  const rewritten = context.rewriteHostedHtml_(
    '<a href="index.html">Home</a><a href="qr.html?v=8">QR</a>',
    'index',
    'https://example.github.io/payvox/',
    'https://script.google.com/macros/s/deployment/exec'
  );
  assert.match(rewritten, /href="https:\/\/script\.google\.com\/macros\/s\/deployment\/exec\?page=index"/);
  assert.match(rewritten, /href="https:\/\/script\.google\.com\/macros\/s\/deployment\/exec\?page=qr&v=8"/);
  assert.match(rewritten, /PAYVOX_HOSTED_PAGE\s*=\s*["']index["']/);
  const rewrittenQr = context.rewriteHostedHtml_(
    '<html><head></head><body></body></html>',
    'qr',
    'https://example.github.io/payvox/',
    'https://script.google.com/macros/s/deployment/exec'
  );
  assert.match(rewrittenQr, /PAYVOX_HOSTED_PAGE\s*=\s*["']qr["']/);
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
