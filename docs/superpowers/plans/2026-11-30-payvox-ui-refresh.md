# PayVox Calm UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ปรับ 3 หน้าเว็บ PayVox ให้เรียบ สบายตา จัดลำดับใหม่ และใช้ระบบภาพร่วมกันโดยไม่แตะ APK หรือ backend

**Architecture:** ใช้ `docs/css/payvox.css` และ `docs/js/theme.js` เป็นแหล่ง token เดียว เพิ่ม `docs/js/icons.js` สำหรับไอคอน Phosphor แบบ inline SVG และ `docs/js/chrome.js` สำหรับ header, nav, footer ร่วม แล้วจัดลำดับ section ใน HTML ด้วย id ที่ทดสอบได้

**Tech Stack:** static HTML, Tailwind CDN, Node built-in test runner (`node:test`), Phosphor SVG paths แบบ self-host, GitHub Pages

**Spec:** `docs/superpowers/specs/2026-11-30-payvox-ui-refresh-design.md`

## Global Constraints

- พื้นหลังเรียบ สีขาวฟ้าอ่อน ไม่ใช้ gradient ในพื้นหลัง
- Header แสดงแค่ชื่อ PayVox แบบตัวอักษร ไม่มีภาพโลโก้ใน 3 หน้า (คง favicon และ PWA icon สำหรับติดตั้ง)
- จัดลำดับใหม่: หน้าหลักเป็น ยอดวันนี้ → บัญชี → สแกนสลิป → รายการล่าสุด → แถบเสียง → การ์ดเตือนฟร็อด; หน้า QR เป็น ตั้งค่า → สินค้า → QR; หน้าเพิ่มเงินเข้าเป็น คำอธิบายสั้น → ฟอร์ม → ปุ่ม
- ใช้ `payvox.css` และ `theme.js` เป็นแหล่งความจริงเดียวของ token
- ฟอนต์เดียว Poppins, spacing/radius ตาม scale, text style แบบมีชื่อ, ไอคอน Phosphor แบบ inline SVG, motion curve เดียวกัน, state ครบ, ตรวจ 390px
- ไม่ rebuild APK, ไม่แก้ Apps Script/Google Sheet, ไม่เปลี่ยนตรรกะ PromptPay หรือเสียงพูด
- ไม่เพิ่มหน้า settings, ไม่กลับไปใช้ theme มืด, ไม่ออกแบบโลโก้ใหม่
- คีย์บัญชีใน `localStorage` คงเดิม ห้ามใส่เลข PromptPay หรือชื่อผู้รับจริงลง source
- Deploy ผ่าน Pages ต้อง bump query string ของ CSS/JS และชื่อ cache ใน `sw.js`
- B11 ของ landing-page-design ไม่ใช้ที่นี่ เพราะ 3 หน้าเป็น app screen ไม่ใช่ landing page

## Review Focus

- ฟอนต์ Poppins ไม่มี glyph ภาษาไทย ต้องตกกลับไป system font โดยยังอ่านได้: ทดสอบด้วย browser QA ใน Task 6 step 3
- `localStorage` ยังไม่มี PromptPay ต้องแสดง `บัญชีหลัก` โดยไม่โชว์ค่าลับ: ทดสอบด้วย browser QA ใน Task 6 step 4
- การ์ดฟีดถูกสร้างโดย `app.js` ต้องไม่เหลือ Material Symbols และต้องมี skeleton/empty state: ทดสอบ static ใน Task 1 step 1 และ browser QA ใน Task 6 step 5
- หน้าจอ 390px ต้องไม่มี horizontal overflow และปุ่มหลักต้องอยู่ในหน้าแรก: ทดสอบด้วย browser QA ใน Task 6 step 6
- PWA ต้องไม่พึ่ง font/ไอคอนจาก CDN ขณะออฟไลน์: ทดสอบ static ใน Task 1 step 1 และ browser offline QA ใน Task 6 step 7

---

### Task 1: Test harness และ static guards

**Files:**
- Create: `tests/ui-tokens.test.mjs`
- Create: `tests/ui-icons.test.mjs`
- Create: `tests/ui-structure.test.mjs`
- Create: `tests/ui-copy.test.mjs`
- Modify: `package.json:6-14`

**Interfaces:**
- Consumes: ไฟล์ปัจจุบันใน `docs/`
- Produces: `npm test` รัน `node --test tests/*.test.mjs`; ชุดทดสอบอ่านไฟล์และ failure จนกว่า Task 2 ถึง 5 จะเสร็จ

- [ ] **Step 1: Write the failing tests**

Create `tests/ui-tokens.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('docs/css/payvox.css', 'utf8');
const theme = readFileSync('docs/js/theme.js', 'utf8');

test('shared tokens ใช้ surface อ่อนและ primary ใหม่', () => {
  assert.match(css, /--pv-surface:\s*#f8fbff/);
  assert.match(css, /--pv-on-surface:\s*#132a52/);
  assert.match(css, /--pv-primary:\s*#2f6fd0/);
  assert.match(theme, /surface:\s*"#f8fbff"/);
  assert.match(theme, /primary:\s*"#2f6fd0"/);
});

test('ไม่มี gradient ใน token files', () => {
  assert.doesNotMatch(css, /gradient/i);
  assert.doesNotMatch(theme, /gradient/i);
});

test('ฟอนต์เดียวคือ Poppins', () => {
  assert.match(css, /'Poppins'/);
  assert.doesNotMatch(css, /Plus Jakarta Sans|Space Grotesk/);
  assert.doesNotMatch(theme, /Plus Jakarta Sans|Space Grotesk/);
});

test('motion ใช้ curve เดียว', () => {
  assert.match(css, /--pv-ease-out:\s*cubic-bezier\(0\.22,1,0\.36,1\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.pv-skeleton/);
});

test('spacing และ radius อยู่ใน scale', () => {
  for (const v of ['2px', '4px', '8px', '12px', '16px', '24px', '32px', '40px', '48px', '64px', '80px', '96px']) {
    assert.match(theme, new RegExp(`"${v.slice(0, -2)}rem"|${v}`));
  }
  for (const key of ['sm', 'DEFAULT', 'md', 'lg', 'xl', '2xl', '3xl', 'full']) {
    assert.match(theme, new RegExp(`"${key}"`));
  }
  assert.doesNotMatch(theme, /2\.25rem/);
});
```

Create `tests/ui-icons.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const pages = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html', 'docs/js/app.js'];
const names = [
  'speaker-high', 'shield-check', 'seal-check', 'copy', 'shield', 'bank',
  'qr-code', 'lightning', 'camera', 'image-square', 'crosshair', 'warning',
  'lock-key-open', 'bell-ringing', 'wallet', 'arrow-counter-clockwise',
  'arrow-u-up-left', 'plus-circle', 'arrows-clockwise', 'x', 'check', 'lock',
  'check-circle', 'floppy-disk', 'caret-right', 'money', 'eye'
];

const source = pages.map((p) => readFileSync(p, 'utf8')).join('\n');

test('ไม่เหลือ Material Symbols หรือลิงก์ฟอนต์ Material', () => {
  assert.doesNotMatch(source, /material-symbols-outlined/);
  assert.doesNotMatch(source, /fonts\/material-symbols\.css/);
});

test('helper มีไอคอน Phosphor ครบตามที่หน้าใช้', () => {
  const code = readFileSync('docs/js/icons.js', 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  assert.equal(typeof sandbox.window.PayVoxIcon, 'function');
  for (const name of names) {
    const svg = sandbox.window.PayVoxIcon(name, 'text-sm');
    assert.match(svg, /^<svg /);
    assert.match(svg, /viewBox="0 0 256 256"/);
    assert.match(svg, /class="pv-icon text-sm"/);
    assert.match(svg, /<path d="[^"]+"/);
    assert.match(svg, /aria-hidden="true"/);
  }
  assert.equal(sandbox.window.PayVoxIcon('ไม่มีไอคอนนี้'), '');
});

test('ไม่มี arbitrary font size ใน HTML/JS', () => {
  assert.doesNotMatch(source, /text-\[\d+px\]/);
});
```

Create `tests/ui-structure.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const index = readFileSync('docs/index.html', 'utf8');
const qr = readFileSync('docs/qr.html', 'utf8');
const money = readFileSync('docs/money-in.html', 'utf8');
const sw = readFileSync('docs/sw.js', 'utf8');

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
});

test('nav ระบุหน้าปัจจุบันถูกต้อง', () => {
  assert.match(index, /aria-current="page"[^>]*data-pv-nav="slip"/);
  assert.match(qr, /aria-current="page"[^>]*data-pv-nav="qr"/);
  assert.doesNotMatch(money, /aria-current="page"/);
});

test('version และ cache ใหม่', () => {
  for (const html of [index, qr, money]) {
    assert.match(html, /css\/payvox\.css\?v=8/);
    assert.match(html, /js\/icons\.js\?v=1/);
    assert.match(html, /js\/chrome\.js\?v=1/);
  }
  assert.match(index, /js\/theme\.js\?v=5/);
  assert.match(money, /js\/theme\.js\?v=5/);
  assert.match(sw, /payvox-v1\.2\.17-calm/);
});

test('มี meta, 404 และลิงก์กฎหมาย', () => {
  for (const html of [index, qr, money]) {
    assert.match(html, /name="description"/);
    assert.match(html, /property="og:image"/);
    assert.match(html, /SECURITY\.md/);
  }
  assert.ok(existsSync('docs/404.html'));
});
```

Create `tests/ui-copy.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html', 'docs/js/app.js'];
const sources = files.map((f) => readFileSync(f, 'utf8'));

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

test('ไม่มีข้อความอ้างตัวเลข 100% ที่ไม่มีแหล่งที่มา', () => {
  for (const source of sources) assert.doesNotMatch(visibleText(source), /100%/);
});

test('ไม่มี hyphens ในข้อความที่ผู้ใช้เห็น', () => {
  for (const source of sources) assert.doesNotMatch(visibleText(source), /\s-\s/);
});

test('มี skeleton สำหรับสถานะโหลด', () => {
  assert.match(readFileSync('docs/js/app.js', 'utf8'), /pv-skeleton/);
  assert.match(readFileSync('docs/qr.html', 'utf8'), /pv-skeleton/);
});
```

Modify `package.json` scripts by adding:

```json
"test": "node --test tests/*.test.mjs",
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL เพราะยังไม่มี `docs/js/icons.js`, `docs/js/chrome.js`, `docs/404.html`, id ใหม่, token ใหม่

- [ ] **Step 3: Commit failing tests**

```bash
git add package.json tests
git commit -m "test: add UI refresh static guards"
```

---

### Task 2: Shared tokens และ base CSS

**Files:**
- Modify: `docs/css/payvox.css:1-258`
- Modify: `docs/js/theme.js:1-106`

**Interfaces:**
- Consumes: ไม่มี
- Produces: CSS variables `--pv-*`, class `.pv-icon`, `.pv-skeleton`, named text styles, `@media (prefers-reduced-motion: reduce)`, Tailwind theme colors/fonts ที่ทดสอบใน Task 1

- [ ] **Step 1: Replace `:root` tokens ใน `docs/css/payvox.css`**

ใช้ค่าต่อไปนี้ทุกตัว ห้ามเดาค่าเพิ่ม:

```css
:root {
  --pv-primary: #2f6fd0;
  --pv-primary-hover: #245bb0;
  --pv-primary-container: #e6f0ff;
  --pv-primary-container-hover: #d9e8ff;
  --pv-primary-fixed: #a9d0ff;
  --pv-on-primary: #ffffff;
  --pv-on-primary-container: #132a52;
  --pv-secondary: #3f7fbf;
  --pv-secondary-container: #e8f2ff;
  --pv-secondary-container-hover: #d9eaff;
  --pv-secondary-fixed: #e8f2ff;
  --pv-on-secondary-fixed: #132a52;
  --pv-error: #b23a52;
  --pv-error-hover: #922f44;
  --pv-error-container: #ffe8ee;
  --pv-on-error: #ffffff;
  --pv-surface: #f8fbff;
  --pv-surface-low: #eef4ff;
  --pv-surface-container: #e3edff;
  --pv-surface-high: #d7e6ff;
  --pv-surface-lowest: #ffffff;
  --pv-on-surface: #132a52;
  --pv-on-surface-variant: #4d658c;
  --pv-outline: #a8bcd9;
  --pv-outline-variant: #d9e6fb;
  --pv-inverse-surface: #132a52;
  --pv-inverse-on-surface: #f8fbff;
  --pv-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --pv-duration-color: 300ms;
  --pv-duration-move: 500ms;
}
```

- [ ] **Step 2: เปลี่ยน font stack และลบ gradient ใน CSS**

`body, .pv-body` ต้องใช้ `font-family: 'Poppins', system-ui, sans-serif;` โดย system-ui เป็น fallback สำหรับ glyph ไทยเท่านั้น ลบ `Space Grotesk` ออกจาก `.pv-total` แล้วใช้ Poppins เปลี่ยน `.pv-header` background เป็น `var(--pv-surface-lowest)` พร้อม `border-bottom: 1px solid var(--pv-outline-variant)` เปลี่ยน `.pv-btn-primary` background เป็น `var(--pv-primary)` แบบเรียบ

- [ ] **Step 3: เพิ่ม named text styles, icon, skeleton, state, motion**

เพิ่ม class เหล่านี้ใน `payvox.css` โดยใช้ Tailwind scale เท่านั้น: `.pv-heading-6` = 20/28 semibold, `.pv-title-3` = 16/24 medium, `.pv-body-3` = 16/24 regular, `.pv-body-6` = 14/20 regular, `.pv-button-md` = 16/24 semibold, `.pv-caption-2` = 12/16 regular เพิ่ม `text-wrap: balance` สำหรับ heading และ `text-wrap: pretty` สำหรับ body

เพิ่ม `.pv-icon { width: 1em; height: 1em; display: inline-block; flex: none; vertical-align: middle; }` เพื่อให้ class ขนาดแบบ `text-sm` ควบคุมไอคอนได้

เพิ่ม `.pv-skeleton { background: var(--pv-surface-container); border-radius: 8px; animation: pv-skeleton-pulse var(--pv-duration-color) var(--pv-ease-out) infinite alternate; }` และ `@keyframes pv-skeleton-pulse { from { opacity: .5 } to { opacity: 1 } }`

เพิ่ม `:focus-visible { outline: 2px solid var(--pv-primary); outline-offset: 2px; }` และ `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; } }`

เพิ่ม state ที่ยังไม่มี: `.pv-btn:hover` เปลี่ยน background ด้วย `--pv-duration-color`, `.pv-btn:active { transform: scale(.98); }`, `.pv-error` สำหรับข้อความ error แบบ inline (ไม่ใช้ `window.alert()`), `.pv-empty` ต้องมีข้อความแนะนำให้ทำต่อ ไม่ใช่พื้นที่ว่าง

เปลี่ยน transition ทั้งหมดในไฟล์จาก `.15s`, `.2s`, `ease-in-out` เป็น `var(--pv-duration-color) var(--pv-ease-out)` หรือ `var(--pv-duration-move) var(--pv-ease-out)` ตามประเภท

- [ ] **Step 4: อัปเดต `docs/js/theme.js`**

`colors` ต้อง mirror ค่า `--pv-*` ข้างบนทุกตัว ใช้ชื่อเดิม เช่น `surface`, `primary`, `primary-container`, `inverse-surface`, `outline-variant` เพื่อไม่ให้ class เดิมใน HTML หาย

`fontFamily` ทุก key ต้องเป็น `['Poppins', 'system-ui', 'sans-serif']` หรือ `['Poppins']` ห้ามมี `Space Grotesk` หรือ `Plus Jakarta Sans`

`borderRadius` ต้องมีครบ `sm: 2px`, `DEFAULT: 4px`, `md: 6px`, `lg: 8px`, `xl: 12px`, `2xl: 16px`, `3xl: 24px`, `full: 9999px` (`DEFAULT` เขียนเป็น `"DEFAULT"`)

`spacing` ต้องใช้เฉพาะค่า 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96px หรือเขียนเป็น rem ที่ตรงกัน ต้องลบ `space-xl: 2.25rem` ออก

`fontSize` ทุก key ต้องเป็น Tailwind step: `label-sm` 12/16, `body-md` 16/24, `label-md` 14/20, `label-lg` 16/24, `title-md` 20/28, `title-lg` 20/28, `headline-md` 24/32, `headline-lg-mobile` 24/32, `display-xl-mobile` 36/40, `headline-lg` 30/36, `display-xl` 48/1

- [ ] **Step 5: Run token tests**

Run: `node --test tests/ui-tokens.test.mjs`
Expected: PASS 5 tests

- [ ] **Step 6: Commit**

```bash
git add docs/css/payvox.css docs/js/theme.js
git commit -m "feat: soften shared PayVox design tokens"
```

---

### Task 3: Shared Phosphor icon helper

**Files:**
- Create: `docs/js/icons.js`
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/js/app.js`

**Interfaces:**
- Consumes: `window` จาก browser, CSS `.pv-icon` จาก Task 2
- Produces: `window.PayVoxIcon(name, className) -> string` ที่ return `<svg ...>` หรือ `''` ถ้า name ไม่รู้จัก; ทุกหน้าโหลด `js/icons.js?v=1` ก่อน `chrome.js` และ `app.js`

- [ ] **Step 1: Write helper skeleton**

Create `docs/js/icons.js` with this exact signature:

```js
window.PayVoxIcon = function PayVoxIcon(name, className) {
  var path = ICON_PATHS[name];
  if (!path) return '';
  return '<svg class="pv-icon ' + (className || '') + '" viewBox="0 0 256 256" ' +
    'fill="currentColor" aria-hidden="true" focusable="false"><path d="' + path + '"/></svg>';
};
```

`ICON_PATHS` ต้องเป็น object ที่ key คือ 27 ชื่อใน `tests/ui-icons.test.mjs` และ value คือ string `d` ของ Phosphor regular icon จาก `https://unpkg.com/@phosphor-icons/core@2.1.1/assets/regular/<name>.svg` (ดึง path มาฝังไว้ในไฟล์ อย่าโหลดตอน runtime)

- [ ] **Step 2: Replace Material Symbols ใน HTML**

แทนที่ `<span class="material-symbols-outlined ...">ชื่อเก่า</span>` ด้วย `PayVoxIcon('ชื่อใหม่', 'text-sm')` ตาม map นี้:

```text
volume_up=speaker-high, security=shield-check, verified=seal-check,
content_copy=copy, shield=shield, account_balance=bank,
qr_code_scanner=qr-code, bolt=lightning, photo_camera=camera,
add_photo_alternate=image-square, center_focus_strong=crosshair,
warning=warning, lock_reset=lock-key-open, notification_important=bell-ringing,
account_balance_wallet=wallet, restart_alt=arrow-counter-clockwise,
undo=arrow-u-up-left, add_circle=plus-circle, sync=arrows-clockwise,
close=x, check=check, lock=lock, qr_code_2=qr-code,
check_circle=check-circle, save=floppy-disk, chevron_right=caret-right,
payments=money, visibility=eye
```

Use Tailwind size classes แทนความถี่เดิม: `text-[10px]` → `text-xs`, `text-[14px]` → `text-sm`, `text-[16px]` → `text-base`, `text-[18px]` → `text-lg`, `text-[20px]` → `text-xl`, `text-[22px]`/`text-[26px]`/`text-[28px]` → `text-2xl`, `text-[36px]` → `text-3xl`

ลบ `<link ... fonts/material-symbols.css?v=2 ...>` ออกจาก 3 หน้า แล้วเพิ่ม `<script src="js/icons.js?v=1"></script>` ก่อนสคริปต์อื่น

- [ ] **Step 3: Replace dynamic icons ใน `docs/js/app.js`**

แทนที่ 7 จุดต่อไปนี้ด้วย helper:
- `chevron_right` → `PayVoxIcon('caret-right', 'text-xs')`
- `payments` → `PayVoxIcon('money', 'text-2xl')`
- `check` ในป้ายวงกลม → `PayVoxIcon('check', 'text-xs')`
- `verified` ที่มี `FILL 1` → `PayVoxIcon('seal-check', 'text-sm')`
- `volume_up` → `PayVoxIcon('speaker-high', 'text-sm')`
- `visibility` → `PayVoxIcon('eye', 'text-sm')`
- `restart_alt` ใน `setResetLabel` → `PayVoxIcon('arrow-counter-clockwise', 'text-xs')`

- [ ] **Step 4: Run icon tests**

Run: `node --test tests/ui-icons.test.mjs`
Expected: PASS 3 tests

- [ ] **Step 5: Commit**

```bash
git add docs/js/icons.js docs/index.html docs/qr.html docs/money-in.html docs/js/app.js
git commit -m "feat: replace Material Symbols with self-hosted Phosphor icons"
```

---

### Task 4: Shared header, nav และ footer

**Files:**
- Create: `docs/js/chrome.js`
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`

**Interfaces:**
- Consumes: `window.PayVoxIcon` จาก Task 3
- Produces: `window.PayVoxChrome.mount({ title, active, showSound })`; เขียน markup ลง element ที่มี `data-pv-chrome="header|nav|footer"`; `active` เป็น `'slip'`, `'qr'` หรือ `null`

- [ ] **Step 1: Write `docs/js/chrome.js`**

ใช้ signature นี้:

```js
window.PayVoxChrome = {
  mount: function mount(options) { /* render header, nav, footer */ }
};
```

Header ต้องเป็น `<header class="pv-header pt-safe">` มี `<span class="pv-brand-title">PayVox</span>`, ป้ายออนไลน์, และ sound button เฉพาะเมื่อ `showSound !== false` ห้ามมี `<img>` ใด ๆ ใน header

Nav ต้องมี 2 ลิงก์ `index.html` (`data-pv-nav="slip"`) และ `qr.html?v=8` (`data-pv-nav="qr"`) ใช้ไอคอน `shield-check` และ `qr-code` จาก helper ลิงก์ที่ตรงกับ `options.active` ต้องมี `aria-current="page"` และ `class` ที่มี `active`

Footer ต้องมีลิงก์ไป `https://github.com/smartzzz78/Real-Time-Voice-Notification-Application-for-Payment-Processing/blob/main/SECURITY.md` และ `.../blob/main/README.md` โดยไม่เปิด tab ใหม่

- [ ] **Step 2: เปลี่ยนโครงสร้าง HTML ทั้ง 3 หน้า**

แทน header เดิมด้วย `<div data-pv-chrome="header"></div>` แทน nav เดิมด้วย `<div data-pv-chrome="nav"></div>` เพิ่ม `<div data-pv-chrome="footer"></div>` ก่อน nav

เพิ่ม `<a class="pv-skip" href="#main">ข้ามไปเนื้อหาหลัก</a>` เป็น element แรกใน `<body>` และเพิ่ม `id="main"` ให้ `<main>`

เพิ่มที่<head>:
- `meta name="description"` เป็นข้อความจริงสั้น ๆ ของแต่ละหน้า
- `meta property="og:image"` ชี้ `icons/icon-512.png`
- link Google Fonts สำหรับ Poppins weights 400,500,600,700 แทน Plus Jakarta Sans และ Space Grotesk
- `css/payvox.css?v=8`, `js/icons.js?v=1`, `js/chrome.js?v=1`, `js/theme.js?v=5` ตามหน้าที่ใช้ Tailwind

เรียก `PayVoxChrome.mount({ title: '...', active: '...', showSound: true })` หลังโหลด `chrome.js` โดยใช้ title เดิมของแต่ละหน้า (`Slip Verify`, `QR ชำระเงิน`, `บันทึกเงินเข้า`)

- [ ] **Step 3: Run structure tests**

Run: `node --test tests/ui-structure.test.mjs`
Expected: FAIL เฉพาะส่วนลำดับ section, version sw.js และ 404 ที่ยังไม่เสร็จ; ส่วน header/nav/footer/meta ต้อง PASS

- [ ] **Step 4: Commit**

```bash
git add docs/js/chrome.js docs/index.html docs/qr.html docs/money-in.html
git commit -m "feat: add shared PayVox header, nav and footer"
```

---

### Task 5: จัดลำดับ section และปรับข้อความ

**Files:**
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/js/app.js`

**Interfaces:**
- Consumes: `PayVoxIcon` และ `PayVoxChrome` จาก Task 3 ถึง 4
- Produces: section id ตามที่ `tests/ui-structure.test.mjs` ตรวจ, skeleton placeholder, ข้อความที่ไม่มี `100%` และไม่มี hyphen คั่นคำ

- [ ] **Step 1: จัดลำดับ `docs/index.html`**

เพิ่ม id และเรียงลำดับ section ภายใน `<main id="main">` เป็น:
1. `id="today-summary"` ใช้การ์ดยอดรวมวันนี้แบบพื้นเรียบ (เดิมอยู่หลังการ์ดฟร็อด) ใส่ปุ่มรีเซ็ท/คืนค่าไว้ในนี้
2. `id="account-card"` การ์ดบัญชี/PromptPay เดิม
3. `id="slip-scanner"` การ์ดสแกนสลิป เดิม
4. `id="transaction-feed"` หัวข้อรายการเงินเข้าล่าสุด พร้อม `id="slipFeedList"` และ skeleton เริ่มต้น
5. `id="voice-banner"` แถบเสียงประกาศยอด เดิม
6. `id="fraud-alert"` การ์ดเตือนสลิปซ้ำ เดิม

ย้าย grid 3 metric เดิม (`ผ่านวันนี้`, `สลิปวนซ้ำ`, `ระบบตรวจจับ`) เข้าไปใน `today-summary` ด้านบนยอดรวม และลบ `bg-gradient-to-br from-[#00187c]...` ออกทั้งหมด

- [ ] **Step 2: จัดลำดับ `docs/qr.html`**

เรียงเป็น `id="qr-setup"` (ฟอร์ม PromptPay และชื่อผู้รับ) → `id="qr-products"` (รายการสินค้า รวมฟอร์มเพิ่มสินค้าไว้ในการ์ดเดียวกัน) → `id="qr-preview"` (QR และปุ่มดู/บันทึก)

 placeholder ของ `product-list` ต้องเป็น skeleton 3 แถวที่มี class `pv-skeleton`

- [ ] **Step 3: จัดลำดับ `docs/money-in.html`**

เพิ่ม `id="money-intro"` ให้ section คำอธิบายสั้น, `id="money-form"` ให้ `<form id="money-in-form">`, `id="money-actions"` ให้ action-bar ด้านล่างฟอร์ม ลบข้อความซ้ำที่ยาวเกินจริงออกให้เหลือ 2 ประโยค

- [ ] **Step 4: แก้ข้อความใน `docs/index.html` และ `docs/js/app.js`**

แทนที่ข้อความเหล่านี้ด้วยข้อความจริงที่ไม่มี `100%`:
- `BOT & NDID Gateway เชื่อมต่อสด` → `ตรวจสอบการเชื่อมต่อ gateway`
- `กันสลิปปลอม 100%` → `ตรวจสลิปซ้ำ`
- `บล็อกสลิปตัดต่อ` → `แจ้งสลิปต้องสงสัย`
- `ป้องกันการสูญเสียรายได้ 100%` → `แจ้งเตือนสลิปที่ใช้ซ้ำ`

ใน `app.js` เปลี่ยน placeholder โหลดฟีดจากข้อความธรรมดาเป็น skeleton 3 แถวที่มี class `pv-skeleton`

- [ ] **Step 5: Run structure และ copy tests**

Run: `node --test tests/ui-structure.test.mjs tests/ui-copy.test.mjs`
Expected: FAIL เฉพาะ version `sw.js` และ `404.html` ซึ่งจะแก้ใน Task 6; ที่เหลือ PASS

- [ ] **Step 6: Commit**

```bash
git add docs/index.html docs/qr.html docs/money-in.html docs/js/app.js
git commit -m "feat: reorder PayVox screens and soften copy"
```

---

### Task 6: Cache bust, 404 และ QA ก่อน deploy

**Files:**
- Modify: `docs/sw.js`
- Create: `docs/404.html`
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`

**Interfaces:**
- Consumes: ทุก task ก่อนหน้า
- Produces: live site บน GitHub Pages ที่ผ่าน static tests และ browser QA 390px

- [ ] **Step 1: Bump cache และเพิ่ม 404**

ใน `docs/sw.js` เปลี่ยน `CACHE_NAME` เป็น `payvox-v1.2.17-calm`

สร้าง `docs/404.html` โดยใช้ `css/payvox.css?v=8`, `js/icons.js?v=1`, `js/chrome.js?v=1` มีข้อความ `ไม่พบหน้าที่คุณต้องการ` และลิงก์กลับ `index.html` ไม่มีภาพโลโก้ใน header

ตรวจว่า 3 หน้ามี `css/payvox.css?v=8`, `js/icons.js?v=1`, `js/chrome.js?v=1` และหน้า Tailwind มี `js/theme.js?v=5` ครบ

- [ ] **Step 2: Run full tests**

Run: `npm test`
Expected: PASS ทุก test

- [ ] **Step 3: Browser QA font และ header**

Run: `npm run serve` ใน background แล้วเปิด `http://localhost:3000/index.html` ด้วย browser tool

Evaluate:
- `getComputedStyle(document.body).fontFamily` ต้องเริ่มด้วย `"Poppins"`
- `document.querySelectorAll('header img').length === 0`
- `getComputedStyle(document.querySelector('.pv-header')).backgroundImage === 'none'`
- ภาษาไทยแสดงอ่านได้ ไม่ใช่กล่องสี่เหลี่ยม

- [ ] **Step 4: Browser QA account label**

Evaluate บน `index.html` หลังล้าง `localStorage`:
- `document.getElementById('accountCurrent').textContent === 'บัญชีหลัก'`
- `document.body.innerText` ไม่มีเลข PromptPay จริง

- [ ] **Step 5: Browser QA feed state**

Evaluate:
- ก่อนโหลดเสร็จ `document.querySelectorAll('#slipFeedList .pv-skeleton').length === 3`
- เมื่อไม่มีรายการ ต้องมี empty state ที่อ่านได้ ไม่ใช่พื้นที่ว่าง
- `document.querySelectorAll('.material-symbols-outlined').length === 0` หลังฟีด.render

- [ ] **Step 6: Browser QA 390px**

Set viewport 390x844 บน 3 หน้า แล้ว evaluate:
- `document.documentElement.scrollWidth <= window.innerWidth`
- ปุ่มหลักของหน้านั้นอยู่ใน first screen (rectangle.top < 844)
- nav มีลิงก์ปัจจุบันถูกต้องตาม Task 4
- ไม่มี console error หรือ request 404

- [ ] **Step 7: Browser offline QA**

ปิด network ใน browser แล้ว hard reload `qr.html`:
- header, nav, footer และไอคอนยังแสดง
- ไม่มี request ไปยัง CDN สำหรับไอคอน
- เปิด `index.html` ออนไลน์อีกครั้งด้วย ignoreCache ต้องโหลด `?v=8` และ `?v=5`

- [ ] **Step 8: Deploy และ verify live**

```bash
git add docs/sw.js docs/404.html docs/index.html docs/qr.html docs/money-in.html
git commit -m "chore: bump PayVox UI cache and add 404"
git push
```

รอ `deploy-pages.yml` สำเร็จ แล้วเปิด 3 URL จริงด้วย ignoreCache ทำ QA ซ้ำตาม step 3 ถึง 6

- [ ] **Step 9: Record result**

รายงาน commit hash, deploy run status, และผล QA 3 หน้าเป็นภาษาไทย ไม่ใส่เลข PromptPay หรือชื่อผู้รับจริง
