import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const index = readFileSync('docs/index.html', 'utf8');
const qr = readFileSync('docs/qr.html', 'utf8');
const money = readFileSync('docs/money-in.html', 'utf8');
const login = readFileSync('docs/login.html', 'utf8');
const sharedCss = readFileSync('docs/css/payvox.css', 'utf8');
const sw = readFileSync('docs/sw.js', 'utf8');
const manifest = readFileSync('docs/manifest.webmanifest', 'utf8');
const notFound = readFileSync('docs/404.html', 'utf8');

function ordered(html, ids) {
  return ids.map((id) => html.indexOf(`id="${id}"`));
}
function isAscending(values) {
  return values.every((v, i) => v >= 0 && (i === 0 || v > values[i - 1]));
}

test('ลำดับ section ของหน้าหลักถูกต้อง', () => {
  assert.ok(isAscending(ordered(index, [
    'today-summary', 'account-card', 'slip-scanner',
    'transaction-feed', 'voice-banner', 'fraud-alert'
  ])));
});

test('ลำดับ section ของหน้า QR ถูกต้อง', () => {
  assert.ok(isAscending(ordered(qr, ['qr-setup', 'qr-products', 'qr-preview'])));
  assert.match(qr, /js\/promptpay\.js\?v=1/);
});

test('ลำดับ section ของหน้าเพิ่มเงินเข้าถูกต้อง', () => {
  assert.ok(isAscending(ordered(money, ['money-intro', 'money-form', 'money-actions'])));
});

test('header ไม่มีภาพและทุกหน้าใช้ chrome ร่วม', () => {
  for (const html of [index, qr, money]) {
    assert.match(html, /data-pv-chrome="header"/);
    assert.match(html, /data-pv-chrome="nav"/);
    assert.match(html, /data-pv-chrome="footer"/);
    assert.match(html, /id="main"/);
    assert.match(html, /class="pv-skip"/);
    assert.doesNotMatch(html, /<header[\s\S]*?<img/);
  }
  assert.doesNotMatch(readFileSync('docs/js/chrome.js', 'utf8'), /<img/);
});

test('header groups sound and workspace controls on the right', () => {
  const chrome = readFileSync('docs/js/chrome.js', 'utf8');
  assert.match(chrome, /pv-header-actions[\s\S]*?soundButton[\s\S]*?pv-auth-status/);
  assert.match(chrome, /aria-label="ทดสอบเสียงเตือน"/);
  assert.match(chrome, /pv-brand[\s\S]*?pv-header-actions/);
  assert.match(chrome, /pv-auth-status[\s\S]*?ออกจากพื้นที่ข้อมูล/);
  assert.match(sharedCss, /\.pv-header-actions\s*\{[^}]*display:\s*flex/s);
  assert.match(sharedCss, /@media\s*\(max-width:\s*640px\)[\s\S]*?\.pv-header-actions/);
});

test('header controls can shrink without pushing buttons off narrow screens', () => {
  assert.match(sharedCss, /\.pv-header-actions\s*\{[^}]*min-width:\s*0[^}]*flex:\s*1\s+1\s+auto/s);
  assert.match(sharedCss, /\.pv-auth-status\s*\{[^}]*min-width:\s*0/s);
  assert.match(sharedCss, /\.pv-auth-status\s*>\s*span\s*\{[^}]*text-overflow:\s*ellipsis[^}]*white-space:\s*nowrap/s);
  assert.match(sharedCss, /\.pv-auth-action\s*\{[^}]*min-height:\s*44px/s);
});

test('nav ระบุหน้าปัจจุบันถูกต้อง', () => {
  const chrome = readFileSync('docs/js/chrome.js', 'utf8');
  // chrome.js render nav ร่วม — ลิงก์ active ต้องมาก่อน data-pv-nav และมากับ class active ในเทมเพลตเดียวกัน
  assert.match(chrome, /aria-current="page"[^>]*data-pv-nav="slip"/);
  assert.match(chrome, /aria-current="page"[^>]*data-pv-nav="qr"/);
  assert.match(chrome, /aria-current="page"[^>]*class="[^"]*\bactive\b|class="[^"]*\bactive\b[^>]*aria-current="page"/);
  assert.doesNotMatch(money, /aria-current="page"/);
});

test('version และ cache ใหม่', () => {
  for (const html of [index, qr, money]) {
    assert.match(html, /css\/payvox\.css\?v=18/);
    assert.match(html, /js\/icons\.js\?v=1/);
    assert.match(html, /js\/chrome\.js\?v=5/);
    assert.match(html, /IBM\+Plex\+Sans\+Thai/);
  }
  assert.match(login, /css\/payvox\.css\?v=18/);
  assert.match(notFound, /css\/payvox\.css\?v=18/);
  assert.match(index, /js\/theme\.js\?v=7/);
  assert.match(money, /js\/theme\.js\?v=7/);
  assert.match(index, /js\/app\.js\?v=11/);
  assert.match(sw, /payvox-v1\.2\.24-promptpay-pin/);
  assert.match(manifest, /"theme_color":\s*"#245bb0"/);
  assert.match(notFound, /theme-color" content="#245bb0"/);
});

test('ทุกหน้าใช้ขนาด viewport แบบ responsive โดยไม่บังคับความกว้างหรือความสูง', () => {
  for (const source of [login, index, qr, money, sharedCss]) {
    assert.doesNotMatch(source, /width\s*:\s*100vw\b/i);
    assert.doesNotMatch(source, /min-height\s*:\s*max\(\s*884px\s*,\s*100dvh\s*\)/i);
  }
  for (const page of [login, index, qr, money]) {
    assert.doesNotMatch(page, /<body\b[^>]*\bmin-h-screen\b/i);
  }
  assert.match(sharedCss, /html,\s*body\s*\{[^}]*min-height\s*:\s*100dvh/s);
  const voiceBanner = index.slice(index.indexOf('id="voiceFeedbackBanner"'), index.indexOf('id="audioWaveBars"'));
  assert.match(voiceBanner, /class="flex items-center gap-3 min-w-0 flex-1"/);
});

test('viewport ยังอนุญาตให้ผู้ใช้ซูมบนมือถือ', () => {
  for (const html of [index, qr, money]) {
    assert.doesNotMatch(html, /user-scalable\s*=\s*no/i);
    assert.doesNotMatch(html, /maximum-scale\s*=\s*(?:[0-4](?:\.\d+)?|5(?:\.0)?)(?:["'\s;]|$)/i);
  }
});

test('มี meta, 404 และลิงก์กฎหมาย', () => {
  for (const html of [index, qr, money]) {
    assert.match(html, /name="description"/);
    assert.match(html, /property="og:image"/);
    assert.match(html, /rel="icon"[^>]+icons\/icon-192\.png/);
    assert.match(html, /class="[^"]*\bpv-calm-modern\b/);
  }
  assert.match(notFound, /class="[^"]*\bpv-calm-modern\b/);
  assert.match(notFound, /class="pv-skip"[^>]+href="#main"/);
  assert.match(index, /class="[^"]*\bpv-touch-target\b[^"]*"[^>]+id="totalResetBtn"/);
  assert.match(index, /id="btnEditAccount"[^>]+class="[^"]*\bpv-touch-target\b/);
  // ลิงก์กฎหมายอยู่ใน footer ที่ chrome.js render
  const chrome = readFileSync('docs/js/chrome.js', 'utf8');
  assert.match(chrome, /https:\/\/github\.com\/[^"'\s]*SECURITY\.md/);
  assert.ok(existsSync('docs/404.html'));
});
