import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const index = readFileSync('docs/index.html', 'utf8');
const qr = readFileSync('docs/qr.html', 'utf8');
const money = readFileSync('docs/money-in.html', 'utf8');
const login = readFileSync('docs/login.html', 'utf8');
const sharedCss = readFileSync('docs/css/payvox.css', 'utf8');
const sw = readFileSync('docs/sw.js', 'utf8');
const manifest = readFileSync('docs/manifest.webmanifest', 'utf8');
const manifestJson = JSON.parse(manifest);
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

test('slip modal ignores stale file responses', () => {
  assert.match(index, /slipRequestGeneration/);
  assert.match(index, /requestGeneration === slipRequestGeneration/);
  assert.match(index, /currentSlipFileId/);
});

test('unavailable slip scanning controls are visibly disabled', () => {
  assert.match(index, /id="scannerQuickScanBtn"[^>]*disabled/);
  assert.match(index, /id="scannerCameraBtn"[^>]*disabled/);
  assert.match(index, /id="scannerImageInput"[^>]*disabled/);
  assert.match(index, /สแกนสลิปยังไม่พร้อมใช้งาน/);
});

test('Android enrollment shows copy, countdown, and success states', () => {
  assert.match(index, /copyNotifyEnrollmentCode/);
  assert.match(index, /notifyEnrollmentCountdown/);
  assert.match(index, /notifyEnrollmentStatus/);
  assert.match(index, /navigator\.clipboard/);
  assert.match(index, /expiresAt/);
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

test('RTPVA branding is used in browser pages and install metadata', () => {
  const chrome = readFileSync('docs/js/chrome.js', 'utf8');
  assert.match(index, /<title>RTPVA —/);
  assert.match(qr, /<title>RTPVA —/);
  assert.match(money, /<title>RTPVA —/);
  assert.match(login, /<title>เข้าสู่ระบบ \| RTPVA/);
  assert.match(login, /aria-label="RTPVA หน้าหลัก"/);
  assert.match(notFound, /<title>ไม่พบหน้านี้ — RTPVA/);
  assert.match(notFound, /name="description" content="ไม่พบหน้าที่คุณต้องการใน RTPVA"/);
  assert.match(qr, /navigator\.share\(\{ files: \[file\], title: 'QR ชำระเงิน RTPVA' \}\)/);
  assert.match(chrome, /<span class="pv-brand-title">RTPVA<\/span>/);
  assert.doesNotMatch(chrome, /<span class="pv-brand-title">PayVox<\/span>/);
  assert.equal(manifestJson.name, 'RTPVA — Real-Time Payment Voice Alerts');
  assert.equal(manifestJson.short_name, 'RTPVA');
});

test('login explains the supported PromptPay identifier formats', () => {
  assert.match(login, /เบอร์โทร 10 หลัก หรือเลขบัตรประชาชน 13 หลัก/);
  assert.match(login, /workspace-id-hint/);
});

test('login copy describes signing into an existing workspace without repeating the hero', () => {
  assert.match(login, /<h2 id="login-title">เข้าสู่ระบบ<\/h2>/);
  assert.match(login, /ใช้หมายเลขพร้อมเพย์และ PIN ชุดเดิม เพื่อดูข้อมูลพื้นที่ของคุณบนอุปกรณ์ต่าง ๆ/);
  assert.match(login, /<button[^>]*>เข้าสู่พื้นที่ข้อมูล<\/button>/);
  assert.doesNotMatch(login, /เปิดพื้นที่ RTPVA|<p class="pv-login-eyebrow">ยินดีต้อนรับ<\/p>/);
});

test('QR product administration is tucked into a closed details panel', () => {
  const adminPanel = qr.match(/<details\b[^>]*>([\s\S]*?)<\/details>/);
  assert.ok(adminPanel, 'product administration should use a disclosure panel');
  assert.match(adminPanel[0], /<summary[^>]*>จัดการสินค้า<\/summary>/);
  assert.match(adminPanel[0], /id="new-name"/);
  assert.match(adminPanel[0], /id="new-price"/);
  assert.match(adminPanel[0], /id="btn-add"/);
  assert.match(adminPanel[0], /id="product-admin-list"/);
  assert.doesNotMatch(adminPanel[0], /\bopen(?:\s|=|>)/);
  assert.ok(qr.indexOf('id="product-list"') < qr.indexOf('<details'));
});

test('dashboard shows real loading and sync states and labels the fraud example as a demo', () => {
  assert.match(index, /id="todayPassedCount">—<\/span>/);
  assert.match(index, /id="todayTotalAmount">฿—<\/span>/);
  assert.match(index, /id="dashboardConnectionState"[^>]*>กำลังโหลด<\/span>/);
  assert.match(index, /id="dashboardLastSync">ยังไม่มีข้อมูลที่โหลดสำเร็จ<\/span>/);
  assert.doesNotMatch(index, />Active</);
  assert.match(index, /ตัวอย่างจำลอง/);
  assert.doesNotMatch(index, /ระบบ AI จะตรวจสอบ|ย้อนหลังข้ามสาขา/);
});

test('slip references use the authenticated in-app viewer, not dynamic links', () => {
  const app = readFileSync('docs/js/app.js', 'utf8');
  const slipLink = app.match(/var slipLink = r\.fileUrl[\s\S]*?;\r?\n/)[0];
  assert.match(slipLink, /<button[^>]*onclick="openRecordModal\('\s*\+\s*i\s*\+\s*'\)/);
  assert.doesNotMatch(slipLink, /href=/i);
  assert.doesNotMatch(slipLink, /escapeHtml\(r\.fileUrl\)/);
});

test('slip references reach the authenticated file loader without navigating', async () => {
  const app = readFileSync('docs/js/app.js', 'utf8');
  const modalPage = index;
  const openRecord = app.match(/window\.openRecordModal = function \(i\) \{[\s\S]*?\n  \};/)[0];
  const modalStart = modalPage.indexOf("var currentSlipObjectUrl = '';");
  const modalEnd = modalPage.indexOf('function closeSlipModal()', modalStart);
  const modalCode = modalPage.slice(modalStart, modalEnd);

  async function loadFileFor(fileId) {
    const requests = [];
    const classes = { add() {}, remove() {} };
    const elements = {
      modalRefCode: { innerText: '' },
      modalAmount: { innerText: '' },
      modalCustomerName: { innerText: '' },
      modalBankName: { innerText: '' },
      modalTimestamp: { innerText: '' },
      modalAccountFrom: { innerText: '' },
      slipEvidenceModal: { classList: classes },
      'modal-slip-image': { hidden: false, set src(value) { this.imageSrc = value; } }
    };
    const image = elements['modal-slip-image'];
    const runtime = {
      window: {
        Api: {
          request(action, payload, params) {
            requests.push({ action, payload, params });
            return Promise.resolve({ base64: '', mimeType: 'image/png' });
          }
        },
        open() { throw new Error('unexpected navigation'); }
      },
      document: { getElementById: (id) => elements[id] },
      URL: { createObjectURL: () => 'blob:private-slip', revokeObjectURL() {} },
      Blob,
      Uint8Array,
      atob: () => '',
      getAudioContext() {},
      playTone() {},
      latestRecords: [{
        fileUrl: fileId,
        ref: 'ref-1',
        amount: 12,
        customer: 'Buyer',
        bank: 'Bank',
        createdAt: '2026-12-17T00:00:00.000Z',
        account: '0812345678'
      }],
      fmtDateTime: () => 'today'
    };
    vm.createContext(runtime);
    vm.runInContext(modalCode + '\n' + openRecord, runtime);
    runtime.window.openRecordModal(0);
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(image.hidden, false);
    return requests;
  }

  const maliciousRequests = await loadFileFor('javascript:alert(document.domain)');
  assert.deepEqual(maliciousRequests.map(({ action, params }) => [action, params.fileId]), [
    ['getFileData', 'javascript:alert(document.domain)']
  ]);
  const validRequests = await loadFileFor('drive-file-id-123');
  assert.deepEqual(validRequests.map(({ action, params }) => [action, params.fileId]), [
    ['getFileData', 'drive-file-id-123']
  ]);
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
    assert.match(html, /js\/chrome\.js\?v=6/);
    assert.match(html, /IBM\+Plex\+Sans\+Thai/);
  }
  assert.match(login, /css\/payvox\.css\?v=18/);
  assert.match(notFound, /css\/payvox\.css\?v=18/);
  assert.match(index, /js\/theme\.js\?v=7/);
  assert.match(money, /js\/theme\.js\?v=7/);
  assert.match(index, /js\/app\.js\?v=12/);
  assert.match(sw, /payvox-v1\.2\.26-rtpva-ux/);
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
