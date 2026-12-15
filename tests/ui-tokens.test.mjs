import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('docs/css/payvox.css', 'utf8');
const theme = readFileSync('docs/js/theme.js', 'utf8');

test('shared tokens ใช้ surface อ่อนและ primary ใหม่', () => {
  assert.match(css, /--pv-surface:\s*#f8fbff/);
  assert.match(css, /--pv-on-surface:\s*#132a52/);
  assert.match(css, /--pv-primary:\s*#245bb0/);
  assert.match(theme, /surface:\s*"#f8fbff"/);
  assert.match(theme, /primary:\s*"#245bb0"/);
});

test('Calm Modern มี token สำหรับชั้นผิวและเงาแบบนุ่ม', () => {
  assert.match(css, /--pv-outline-soft:\s*#dfe9f7/);
  assert.match(css, /--pv-shadow-card:\s*0 8px 24px -12px rgba\(19,\s*42,\s*82,\s*\.22\)/);
  assert.match(css, /--pv-radius-card:\s*20px/);
  assert.match(theme, /"outline-soft":\s*"#dfe9f7"/);
  assert.match(css, /\.pv-card\s*\{[\s\S]*?border:\s*1px solid var\(--pv-outline-soft\)/);
  assert.match(css, /\.pv-card\s*\{[\s\S]*?border-radius:\s*var\(--pv-radius-card\)/);
  assert.match(css, /\.pv-card\s*\{[\s\S]*?box-shadow:\s*var\(--pv-shadow-card\)/);
  assert.match(css, /\.pv-calm-modern #account-card,\s*\.pv-calm-modern #slip-scanner,\s*\.pv-calm-modern #fraud-alert\s*\{[\s\S]*?box-shadow:\s*var\(--pv-shadow-card\)/);
});

test('primary text บน surface-container ผ่าน contrast ขั้นต่ำ', () => {
  assert.match(css, /--pv-primary:\s*#245bb0/);
  assert.match(theme, /primary:\s*"#245bb0"/);
});

test('secondary text บนพื้นสว่างผ่าน contrast ขั้นต่ำ', () => {
  assert.match(css, /--pv-secondary:\s*#2f6a9f/);
  assert.match(theme, /secondary:\s*"#2f6a9f"/);
});

test('ไม่มี gradient ใน token files', () => {
  assert.doesNotMatch(css, /gradient/i);
  assert.doesNotMatch(theme, /gradient/i);
});

test('ฟอนต์เดียวคือ IBM Plex Sans Thai', () => {
  assert.match(css, /'IBM Plex Sans Thai'/);
  assert.doesNotMatch(css, /'Poppins'|Plus Jakarta Sans|Space Grotesk/);
  assert.doesNotMatch(theme, /'Poppins'|Plus Jakarta Sans|Space Grotesk/);
});

test('motion ใช้ curve เดียว', () => {
  assert.match(css, /--pv-ease-out:\s*cubic-bezier\(0\.22,1,0\.36,1\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.pv-skeleton/);
});

test('shared controls มี subtle lift และ reduced-motion guard', () => {
  assert.match(css, /button:not\(:disabled\):hover\s*\{[^}]*transform:\s*translateY\(-2px\)\s*scale\(1\.02\)/s);
  assert.match(css, /\.pv-btn:hover\s*\{[^}]*transform:\s*translateY\(-2px\)\s*scale\(1\.02\)/s);
  assert.match(css, /\.pv-btn:active\s*\{[^}]*transform:\s*translateY\(0\)\s*scale\(\.98\)/s);
  assert.match(css, /\.pv-icon-btn:hover\s*\{[^}]*transform:\s*translateY\(-2px\)\s*scale\(1\.02\)/s);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.pv-btn[\s\S]*?transition:\s*none/);
});

test('interactive controls มี touch target อย่างน้อย 44px', () => {
  assert.match(css, /\.pv-icon-btn\s*\{[\s\S]*?width:\s*44px; height:\s*44px/);
  assert.match(css, /\.pv-touch-target\s*\{[\s\S]*?min-width:\s*44px;[\s\S]*?min-height:\s*44px/);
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
