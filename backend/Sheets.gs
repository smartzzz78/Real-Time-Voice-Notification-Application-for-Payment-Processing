/**
 * จัดการฐานข้อมูลด้วย Google Sheets (รายการเงินเข้า)
 *
 * ใช้ชีตที่ผู้กับสคริปต์อยู่แล้ว — ไม่สร้างสเปรดชีต/ชีตใหม่
 * ถ้ายังไม่มี header จะเขียนให้อัตโนมัติในแถวแรกของชีต
 */

var HEADERS = ['id', 'ref', 'customer', 'bank', 'amount', 'note', 'fileName', 'fileUrl', 'createdAt', 'account'];
var PRODUCT_HEADERS = ['id', 'name', 'price', 'active'];
var PRODUCTS_SHEET = 'สินค้า';
var MAX_RECORD_AMOUNT = 100000000;
var MAX_RECORD_TEXT_LENGTHS = {
  customer: 120,
  bank: 120,
  ref: 80,
  note: 200,
  fileName: 180,
  fileUrl: 200
};
var MAX_PRODUCT_NAME_LENGTH = 120;

function getHeaders_() {
  return HEADERS.slice();
}

/**
 * รหัสบัญชี/PromptPay ใช้แยกรายการของแต่ละบัญชี
 * ทำให้พิมพ์ "081-234-5678" เครื่องหนึ่งกับ "0812345678" อีกเครื่องเห็นรายการชุดเดียวกัน
 * ค่าว่าง = "บัญชีหลัก" (รายการเก่าก่อนมีฟีเจอร์นี้)
 */
function normalizeAccountKey_(value) {
  return String(value == null ? '' : value)
    .trim()
    .replace(/[\s\-–—_]/g, '')
    .toUpperCase()
    .slice(0, 40);
}

function getSpreadsheet_() {
  return getUserResource_().spreadsheet;
}

/**
 * เอาชีตที่จะใช้เก็บข้อมูล:
 * 1) ชื่อจาก Script Properties SHEET_NAME ถ้าตั้งไว้
 * 2) ไม่งั้นใช้ชีตแรกของสเปรดชีตที่ผูกกับสคริปต์
 */
function getSheet_() {
  var resource = getUserResource_();
  var ss = resource.spreadsheet;
  var sheet = null;

  if (resource.sheetName) {
    sheet = ss.getSheetByName(resource.sheetName);
    if (!sheet) {
      // ถ้าระบุชื่อไว้แต่ไม่มีชีตนั้น ให้กลับไปใช้ชีตแรก ไม่สร้างชีตใหม่
      sheet = null;
    }
  }

  if (!sheet) {
    sheet = ss.getSheets()[0];
  }

  ensureHeaders_(sheet);
  return sheet;
}

/**
 * สร้าง header database ในชีตที่ส่งให้ (ถ้ายังไม่มี)
 * เขียนเฉพาะเมื่อแถวแรกว่างเท่านั้น เพื่อไม่ทับข้อมูลเดิม
 */
function ensureHeaders_(sheet) {
  if (String(sheet.getRange(1, 1).getValue()).trim() === '') {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return;
  }

  // ย้าย schema: เติม header คolumn ใหม่ (account) โดยไม่ทับข้อมูลเดิม
  // เขียนเฉพาะคอลัมน์ที่ว่างทั้งคอลัมน์เท่านั้น
  var checkRows = Math.min(sheet.getLastRow(), 20);
  for (var c = 1; c <= HEADERS.length; c++) {
    if (String(sheet.getRange(1, c).getValue()).trim() !== '') continue;
    var col = sheet.getRange(1, c, Math.max(checkRows, 1), 1).getValues();
    var hasData = false;
    for (var r = 0; r < col.length; r++) {
      if (String(col[r][0]).trim() !== '') { hasData = true; break; }
    }
    if (hasData) continue;
    sheet.getRange(1, c).setValue(HEADERS[c - 1]);
    sheet.getRange(1, c).setFontWeight('bold');
  }
}

function listRecords_(limitParam, accountParam) {
  var limit = parseInt(limitParam, 10);
  var accountKey = normalizeAccountKey_(accountParam);
  if (!limit || limit < 1 || limit > 500) {
    limit = 100;
  }

  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var records = [];
  var endRow = lastRow;

  // อ่านจากท้ายชีตเป็นชุด เพื่อหยุดทันทีที่ได้รายการล่าสุดครบตาม limit
  while (endRow >= 2 && records.length < limit) {
    var startRow = Math.max(2, endRow - 499);
    var values = sheet.getRange(startRow, 1, endRow - startRow + 1, HEADERS.length).getValues();

    for (var i = values.length - 1; i >= 0 && records.length < limit; i -= 1) {
      var row = values[i];

      // แยกรายการตามบัญชี/PromptPay — รหัสตรงกัน (คนละเครื่องได้) จึงเห็นชุดเดียวกัน
      if (normalizeAccountKey_(row[9]) !== accountKey) continue;

      var id = String(row[0]).trim();

      // รองรับแถวที่พิมพ์เพิ่มเองใน Sheet (ไม่ได้ใส่ id):
      // - แถวว่างทั้งแถว = ข้าม
      // - มีข้อมูลแต่ไม่มี id = สร้าง id สังเคราะห์จากค่าในแถว เพื่อให้ประกาศเสียงได้
      if (!id) {
        var hasData = false;
        for (var c = 1; c < HEADERS.length; c += 1) {
          if (String(row[c]).trim() !== '') { hasData = true; break; }
        }
        if (!hasData) continue;
        // ใช้เลขแถวจริง แม้อ่านข้อมูลเป็น batch เพื่อไม่ให้แถวเหมือนกันมี id ซ้ำ
        id = 'manual-' + (startRow + i) + '-' + [row[1], row[2], row[3], row[4], row[5], row[8]].join('|');
      }

      // แปลงยอดเงินแบบทนทาน: 1500 / "1,500" / "฿1,500.00" ทำงานได้ทั้งหมด
      var amountNum = Number(String(row[4]).replace(/[,\s฿]/g, ''));
      if (!isFinite(amountNum)) amountNum = 0;

      records.push({
        id: id,
        ref: String(row[1] || ''),
        customer: String(row[2] || ''),
        bank: String(row[3] || ''),
        amount: amountNum,
        note: String(row[5] || ''),
        fileName: String(row[6] || ''),
        fileUrl: String(row[7] || ''),
        createdAt: row[8] instanceof Date ? row[8].toISOString() : String(row[8] || ''),
        account: normalizeAccountKey_(row[9])
      });
    }

    endRow = startRow - 1;
  }

  // อ่านจากแถวล่างขึ้นมาแล้ว จึงเรียงใหม่สุดก่อนอยู่แล้ว
  return records;
}

/* ---------- รีเซ็ทยอดรวมวันนี้ (เก็บเวลาไว้ใน Script Properties) ---------- */

var TOTAL_RESET_AT_PROP = 'TOTAL_RESET_AT';
var MAX_RESET_KEYS_PER_WORKSPACE = 20;
var SUMMARY_CACHE_TTL_SECONDS = 30;

/**
 * เวลาที่ผู้ใช้กด "รีเซ็ท" ครั้งล่าสุด (หรือ null ถ้าไม่เคย/เพิ่งคืนค่า)
 * หมายเหตุ: ยอดรวมยังรีเซ็ทเองทุกเที่ยงคืนตามเวลาไทยอยู่แล้ว
 * ค่านี้ใช้เมื่อต้องการรีเซ็ทกลางวัน (เช่น เริ่มรอบใหม่หลังปิดร้าน)
 */
function resetAtPropName_(accountKey) {
  var key = normalizeAccountKey_(accountKey);
  var resource = getWorkspaceResource_();
  return TOTAL_RESET_AT_PROP + '_' + resource.workspaceDigest + '_' + (key || 'default');
}

function getTotalResetAt_(accountKey) {
  var raw = PropertiesService.getScriptProperties().getProperty(resetAtPropName_(accountKey));
  if (!raw) return null;
  var d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

function resetSummaryError_(code, message) {
  var error = new Error(code + ': ' + message);
  error.code = code;
  return error;
}

/**
 * action=resetSummary
 *   {}            -> เริ่มนับยอดรวมวันนี้ใหม่ตั้งแต่ "ตอนนี้"
 *   { undo: true } -> ล้างการรีเซ็ท กลับไปนับยอดทั้งวันตามเดิม
 * คืนค่าสรุปชุดเดียวกับ action=summary เพื่อให้หน้าเว็บอัปเดตได้ทันที
 */
function resetSummary_(payload, accountParam) {
  payload = payload || {};
  var props = PropertiesService.getScriptProperties();
  var propName = resetAtPropName_(accountParam);
  var undo = payload.undo === true || String(payload.undo) === 'true';
  var resource = getWorkspaceResource_();
  var keyPrefix = TOTAL_RESET_AT_PROP + '_' + resource.workspaceDigest + '_';
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw resetSummaryError_('RESET_BUSY', 'ระบบกำลังรีเซ็ทยอด กรุณาลองใหม่');
  }

  try {
    var keys = props.getKeys();
    var exists = keys.indexOf(propName) >= 0;
    if (!undo && !exists) {
      var workspaceKeyCount = keys.filter(function (key) {
        return key.indexOf(keyPrefix) === 0;
      }).length;
      if (workspaceKeyCount >= MAX_RESET_KEYS_PER_WORKSPACE) {
        throw resetSummaryError_('RESET_LIMIT', 'บัญชีนี้มีรายการรีเซ็ตครบจำนวนสูงสุดแล้ว กรุณาคืนค่ารายการเดิมก่อน');
      }
    }

    if (undo) {
      props.deleteProperty(propName);
    } else {
      props.setProperty(propName, new Date().toISOString());
    }
  } finally {
    lock.releaseLock();
  }

  invalidateSummaryCache_(accountParam);
  return summarizeRecords_(accountParam);
}

function summaryCacheKey_(workspaceDigest, accountKey, date) {
  return 'PV_SUMMARY_' + workspaceDigest + '_' + workspaceDigest_(accountKey || 'default') + '_' + date;
}

function invalidateSummaryCache_(accountKey) {
  var resource = getWorkspaceResource_();
  var normalizedAccount = normalizeAccountKey_(accountKey);
  var date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  CacheService.getScriptCache().remove(summaryCacheKey_(resource.workspaceDigest, normalizedAccount, date));
}

/**
 * สรุปยอดเงิน: ยอดรวมของวันนี้ + ยอดรวมทั้งหมด (คำนวณฝั่งเซิร์ฟเวอร์)
 * ใช้กับ action=summary เพื่อให้ยอดรวมถูกต้องแม้หน้าเว็บดึงมาแสดงแค่บางรายการ
 *
 * ยอด "วันนี้" = รายการของวันนี้ (เวลาไทย) ที่เกิดหลังเวลาตัดต้น
 * โดยเวลาตัดต้น = max(เที่ยงคืนของวันนี้, เวลาที่กดรีเซ็ท)
 * => รีเซ็ทเองทุกเที่ยงคืน และกดรีเซ็ทกลางวันได้ด้วย
 */
function summarizeRecords_(accountParam) {
  var accountKey = normalizeAccountKey_(accountParam);
  var tz = Session.getScriptTimeZone();
  var now = new Date();

  var todayParts = Utilities.formatDate(now, tz, 'yyyy-MM-dd').split('-');
  var resource = getWorkspaceResource_();
  var cache = CacheService.getScriptCache();
  var cacheKey = summaryCacheKey_(resource.workspaceDigest, accountKey, todayParts.join('-'));
  var cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (err) {
      cache.remove(cacheKey);
    }
  }

  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  // ใช้ parseDate เพื่อให้ "เที่ยงคืนวันนี้" ถูกต้องตามเขตเวลาของสคริปต์เสมอ
  // (new Date(y,m,d) อาจถูกตีความเป็น UTC ถ้า runtime ไม่ได้ใช้เขตเวลาเดียวกัน)
  var todayStart = Utilities.parseDate(
    todayParts.join('-') + ' 00:00:00', tz, 'yyyy-MM-dd HH:mm:ss'
  );

  var resetAt = getTotalResetAt_(accountKey);
  // ถ้ารีเซ็ทไว้เมื่อวาน/ก่อนหน้า ถือว่าเที่ยงคืนของวันนี้ตัดยอดไปแล้ว
  var resetActive = !!(resetAt && resetAt.getTime() > todayStart.getTime());
  var cutoff = resetActive ? resetAt : todayStart;

  var summary = {
    date: todayParts.join('-'),
    todayCount: 0,
    todayTotal: 0,
    totalCount: 0,
    totalAmount: 0,
    resetAt: resetActive ? resetAt.toISOString() : '',
    resetAtLocal: resetActive ? Utilities.formatDate(resetAt, tz, 'HH:mm') : '',
    resetActive: resetActive,
    todayFrom: cutoff.toISOString()
  };

  if (lastRow < 2) {
    cache.put(cacheKey, JSON.stringify(summary), SUMMARY_CACHE_TTL_SECONDS);
    return summary;
  }

  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (normalizeAccountKey_(row[9]) !== accountKey) continue;

    var amount = Number(String(row[4]).replace(/[,\s฿]/g, ''));
    if (!isFinite(amount)) amount = 0;

    // ข้ามแถวว่าง (ชีตอาจมีแถวที่จัดรูปแบบไว้แต่ไม่มีข้อมูล)
    var hasData = false;
    for (var c = 0; c < HEADERS.length; c++) {
      if (String(row[c]).trim() !== '') { hasData = true; break; }
    }
    if (!hasData) continue;

    summary.totalCount += 1;
    summary.totalAmount += amount;

    var created = row[8];
    var createdDate = created instanceof Date ? created : (created ? new Date(created) : null);
    if (!createdDate || isNaN(createdDate.getTime())) continue;

    var sameDay = Utilities.formatDate(createdDate, tz, 'yyyy-MM-dd') === summary.date;
    if (sameDay && createdDate.getTime() >= cutoff.getTime()) {
      summary.todayCount += 1;
      summary.todayTotal += amount;
    }
  }

  summary.todayTotal = Math.round(summary.todayTotal * 100) / 100;
  summary.totalAmount = Math.round(summary.totalAmount * 100) / 100;
  cache.put(cacheKey, JSON.stringify(summary), SUMMARY_CACHE_TTL_SECONDS);
  return summary;
}

function createRecord_(payload) {
  payload = payload || {};

  var amount = Number(payload.amount);
  validateAmount_(amount);
  var customer = validateRecordText_('customer', payload.customer, MAX_RECORD_TEXT_LENGTHS.customer);
  var accountKey = normalizeAccountKey_(payload.account);
  var record = {
    id: String(Date.now()),
    ref: validateRecordText_('ref', payload.ref, MAX_RECORD_TEXT_LENGTHS.ref),
    customer: customer,
    bank: validateRecordText_('bank', payload.bank, MAX_RECORD_TEXT_LENGTHS.bank),
    amount: amount,
    note: validateRecordText_('note', payload.note, MAX_RECORD_TEXT_LENGTHS.note),
    fileName: validateRecordText_('fileName', payload.fileName, MAX_RECORD_TEXT_LENGTHS.fileName),
    fileUrl: validateRecordText_('fileUrl', payload.fileUrl, MAX_RECORD_TEXT_LENGTHS.fileUrl),
    createdAt: new Date(),
    account: accountKey
  };

  // dryRun ให้หน้าเว็บ/QA ทดสอบการแปลงรหัสบัญชีโดยไม่เขียนลงชีต
  if (payload.dryRun === true || String(payload.dryRun) === 'true') {
    record.createdAt = record.createdAt.toISOString();
    return record;
  }

  var sheet = getSheet_();
  sheet.appendRow([
    record.id,
    record.ref,
    record.customer,
    record.bank,
    record.amount,
    record.note,
    record.fileName,
    record.fileUrl,
    record.createdAt,
    record.account
  ]);

  invalidateSummaryCache_(accountKey);
  record.createdAt = record.createdAt.toISOString();
  return record;
}

function validateAmount_(amount) {
  if (!isFinite(amount) || amount <= 0 || amount > MAX_RECORD_AMOUNT ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
    throw new Error('ยอดเงินต้องมากกว่า 0 ไม่เกิน 100 ล้านบาท และมีทศนิยมไม่เกิน 2 ตำแหน่ง');
  }
}

function validateRecordText_(field, value, maxLength) {
  var text = String(value || '').trim();
  if (text.length > maxLength) {
    throw new Error(field + ' ยาวเกินกำหนด (' + maxLength + ' ตัวอักษร)');
  }
  return text;
}

function createRecordWithUpload_(recordPayload, filePayload) {
  var uploaded = null;
  try {
    var record = recordPayload || {};
    if (filePayload && filePayload.base64) {
      uploaded = uploadFile_(filePayload);
      record.fileName = uploaded.name;
      record.fileUrl = uploaded.id;
    }
    return createRecord_(record);
  } catch (err) {
    if (uploaded && uploaded.id) {
      try { deleteFile_(uploaded.id); } catch (cleanupError) {}
    }
    throw err;
  }
}

/* ---------- สินค้า สำหรับคำนวณยอดและสร้าง QR PromptPay ---------- */

function ensureProductsSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(PRODUCTS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(PRODUCTS_SHEET);
  }
  if (String(sheet.getRange(1, 1).getValue()).trim() === '') {
    sheet.getRange(1, 1, 1, PRODUCT_HEADERS.length).setValues([PRODUCT_HEADERS]);
    sheet.getRange(1, 1, 1, PRODUCT_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function listProducts_() {
  var sheet = ensureProductsSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, PRODUCT_HEADERS.length).getValues();
  var products = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var name = String(row[1] || '').trim();
    if (!name) continue;
    var activeRaw = String(row[3] === '' || row[3] == null ? 'true' : row[3]).trim().toLowerCase();
    if (activeRaw === 'false' || activeRaw === '0' || activeRaw === 'no' || activeRaw === 'inactive') {
      continue; // สินค้าปิดขาย: ไม่โชว์ในหน้า QR
    }
    var price = Number(String(row[2]).replace(/[,\s฿]/g, ''));
    if (!isFinite(price) || price < 0) price = 0;
    products.push({
      id: String(row[0] || ''),
      name: name,
      price: Math.round(price * 100) / 100,
      active: true
    });
  }
  return products;
}

function saveProduct_(payload) {
  payload = payload || {};
  var name = String(payload.name || '').trim();
  var price = Number(payload.price);
  if (!name) throw new Error('กรุณาระบุชื่อสินค้า');
  if (name.length > MAX_PRODUCT_NAME_LENGTH) {
    throw new Error('ชื่อสินค้ายาวเกินกำหนด');
  }
  if (!isFinite(price) || price <= 0) throw new Error('กรุณาระบุราคาสินค้า (มากกว่า 0)');

  var sheet = ensureProductsSheet_();
  var id = String(payload.id || '').trim();
  if (id) {
    var ids = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 0), 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === id) {
        sheet.getRange(i + 2, 2, 1, 3).setValues([[name, price, 'true']]);
        return { id: id, name: name, price: price, active: true };
      }
    }
  }

  id = String(Date.now());
  sheet.appendRow([id, name, price, 'true']);
  return { id: id, name: name, price: price, active: true };
}

function deleteProduct_(payload) {
  payload = payload || {};
  var id = String(payload.id || '');
  if (!id) throw new Error('ไม่พบรหัสสินค้า');
  var sheet = ensureProductsSheet_();
  var ids = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 0), 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) {
      sheet.deleteRow(i + 2);
      return { ok: true };
    }
  }
  throw new Error('ไม่พบสินค้าที่ต้องการลบ');
}
