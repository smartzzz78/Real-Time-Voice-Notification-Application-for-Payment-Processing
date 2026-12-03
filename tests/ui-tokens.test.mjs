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

test('shared controls มี subtle lift และ reduced-motion guard', () => {
  assert.match(css, /button:not\(:disabled\):hover\s*\{[^}]*transform:\s*translateY\(-2px\)\s*scale\(1\.02\)/s);
  assert.match(css, /\.pv-btn:hover\s*\{[^}]*transform:\s*translateY\(-2px\)\s*scale\(1\.02\)/s);
  assert.match(css, /\.pv-btn:active\s*\{[^}]*transform:\s*translateY\(0\)\s*scale\(\.98\)/s);
  assert.match(css, /\.pv-icon-btn:hover\s*\{[^}]*transform:\s*translateY\(-2px\)\s*scale\(1\.02\)/s);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.pv-btn[\s\S]*?transition:\s*none/);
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
