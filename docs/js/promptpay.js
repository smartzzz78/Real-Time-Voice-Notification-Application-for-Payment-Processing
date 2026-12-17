(function (root) {
  'use strict';

  function crc16(str) {
    var crc = 0xFFFF;
    for (var i = 0; i < str.length; i += 1) {
      crc ^= str.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j += 1) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
      }
    }
    return ('0000' + crc.toString(16).toUpperCase()).slice(-4);
  }

  function tlv(tag, value) {
    return tag + ('00' + value.length).slice(-2) + value;
  }

  function createPayload(id, amount) {
    var normalized = String(id || '').replace(/\D/g, '');
    if (!(normalized.length === 10 || normalized.length === 13)) {
      return {
        error: 'เลข PromptPay ต้องเป็นเบอร์โทร 10 หลัก หรือเลขบัตรประชาชน 13 หลัก (ตอนนี้ ' +
          normalized.length + ' หลัก)'
      };
    }

    var mobile = normalized.length === 10;
    var promptpayId = mobile ? '0066' + normalized.slice(1) : normalized;
    var merchant = tlv('00', 'A000000677010111') +
      tlv(mobile ? '01' : '02', promptpayId);
    var amountStr = Number(amount).toFixed(2);
    var body = tlv('00', '01') + tlv('01', '12') + tlv('29', merchant) +
      tlv('53', '764') + tlv('54', amountStr) + tlv('58', 'TH') + '6304';
    return { payload: body + crc16(body) };
  }

  root.PromptPayQr = { createPayload: createPayload };
})(typeof window !== 'undefined' ? window : globalThis);
