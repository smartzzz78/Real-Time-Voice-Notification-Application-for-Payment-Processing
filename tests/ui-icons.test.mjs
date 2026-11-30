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
