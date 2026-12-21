import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = ['docs/index.html', 'docs/qr.html', 'docs/money-in.html', 'docs/js/app.js', 'docs/404.html'];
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

test('ข้อความ toast ไม่มี 100% หรือชื่อลูกค้าตัวอย่าง', () => {
  const index = readFileSync('docs/index.html', 'utf8');
  assert.doesNotMatch(index, /showToast\([^\n]*100%/);
  assert.doesNotMatch(index, /showToast\([^\n]*คุณกิตติศักดิ์/);
});

test('manual refresh button does not imply a bank connection', () => {
  const index = visibleText(readFileSync('docs/index.html', 'utf8'));
  assert.match(index, /รีเฟรชรายการ/);
  assert.doesNotMatch(index, /ซิงก์ธนาคาร/);
});

test('มี skeleton สำหรับสถานะโหลด', () => {
  assert.match(readFileSync('docs/js/app.js', 'utf8'), /pv-skeleton/);
  assert.match(readFileSync('docs/qr.html', 'utf8'), /pv-skeleton/);
});
