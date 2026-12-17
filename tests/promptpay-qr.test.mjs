import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync('docs/js/promptpay.js', 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context, { filename: 'docs/js/promptpay.js' });

function parseTlv(payload) {
  const result = [];
  for (let i = 0; i < payload.length;) {
    const tag = payload.slice(i, i + 2);
    const length = Number(payload.slice(i + 2, i + 4));
    result.push([tag, payload.slice(i + 4, i + 4 + length)]);
    i += 4 + length;
  }
  return result;
}

function crc16(value) {
  let crc = 0xffff;
  for (const char of value) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

test('phone PromptPay payload uses mobile subtag 01 and international 0066 format', () => {
  const { payload } = context.window.PromptPayQr.createPayload('081-234-5678', 12.5);
  const fields = parseTlv(payload);
  const merchant = parseTlv(fields.find(([tag]) => tag === '29')[1]);

  assert.deepEqual(merchant, [
    ['00', 'A000000677010111'],
    ['01', '0066812345678']
  ]);
  assert.equal(payload.slice(-4), crc16(payload.slice(0, -4)));
});

test('national ID PromptPay payload uses subtag 02', () => {
  const { payload } = context.window.PromptPayQr.createPayload('1234567890123', 99);
  const merchant = parseTlv(parseTlv(payload).find(([tag]) => tag === '29')[1]);
  assert.deepEqual(merchant, [
    ['00', 'A000000677010111'],
    ['02', '1234567890123']
  ]);
});
