/**
 * action=notify — รับแจ้งเงินเข้าอัตโนมัติจากแอป Android "KTB → เงินเข้า"
 *
 * แอปจะอ่าน notification ของ Krungthai NEXT แล้วส่งยอดเงินเข้ามาที่นี่
 * ความปลอดภัย:
 *   - อุปกรณ์ต้องถูกผูกกับ workspace ด้วย enrollment code แบบใช้ครั้งเดียว
 *   - ทุก request ต้องมี HMAC ของ secret เฉพาะอุปกรณ์, timestamp และ nonce
 *   - จำกัดไม่เกิน 30 ครั้ง/นาที กันการยิงรัว
 *   - กันแจ้งซ้ำด้วย ref (เก็บใน CacheService 6 ชั่วโมง)
 *   - รองรับ dryRun สำหรับปุ่ม "ทดสอบเชื่อมต่อ" (ไม่บันทึกข้อมูล)
 */

var NOTIFY_ACCOUNT_PROP = 'NOTIFY_ACCOUNT';
var NOTIFY_MAX_PER_MINUTE = 30;
var NOTIFY_DEDUPE_SECONDS = 21600; // 6 ชั่วโมง
var NOTIFY_ENROLL_SECONDS = 600;
var NOTIFY_TIMESTAMP_WINDOW_MS = 5 * 60 * 1000;
var NOTIFY_DEVICE_PREFIX = 'PV_NOTIFY_DEVICE_';
var NOTIFY_ENROLL_PREFIX = 'PV_NOTIFY_ENROLL_';

/**
 * บัญชีของรายการที่แอป Android ส่งมา (APK เดิมไม่ได้ส่ง account)
 * ตั้งครั้งเดียวจาก Apps Script editor: setNotifyAccount_('0812345678')
 * ถ้าไม่ตั้ง = "บัญชีหลัก" (ค่าว่าง) และยังเห็นรายการเก่าทั้งหมด
 */
function getNotifyAccount_() {
  return normalizeAccountKey_(
    PropertiesService.getScriptProperties().getProperty(NOTIFY_ACCOUNT_PROP) || ''
  );
}

function createNotifyEnrollment_() {
  if (!ACTIVE_WORKSPACE_DIGEST_) {
    throw workspaceError_('SESSION_REQUIRED', 'ต้องเข้าสู่ระบบก่อนผูกอุปกรณ์');
  }
  var code = Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
  var expiresAt = Date.now() + NOTIFY_ENROLL_SECONDS * 1000;
  CacheService.getScriptCache().put(
    NOTIFY_ENROLL_PREFIX + workspaceDigest_(code),
    JSON.stringify({ workspaceDigest: ACTIVE_WORKSPACE_DIGEST_, expiresAt: expiresAt }),
    NOTIFY_ENROLL_SECONDS
  );
  return { code: code, expiresAt: new Date(expiresAt).toISOString() };
}

function enrollNotifyDevice_(payload) {
  payload = payload || {};
  var code = String(payload.code || '').trim().toUpperCase();
  var deviceId = String(payload.deviceId || '').trim();
  var secret = String(payload.secret || '').trim();
  if (!/^[A-Z0-9]{12}$/.test(code)) throw new Error('รหัสผูกอุปกรณ์ไม่ถูกต้อง');
  if (!/^[a-f0-9]{32,128}$/i.test(deviceId)) throw new Error('รหัสอุปกรณ์ไม่ถูกต้อง');
  if (!/^[a-f0-9]{64}$/i.test(secret)) throw new Error('ข้อมูลอุปกรณ์ไม่ถูกต้อง');

  var enrollKey = NOTIFY_ENROLL_PREFIX + workspaceDigest_(code);
  var enrollment = CacheService.getScriptCache().get(enrollKey);
  if (!enrollment) throw new Error('รหัสผูกอุปกรณ์หมดอายุหรือใช้ไปแล้ว');
  enrollment = JSON.parse(enrollment);
  CacheService.getScriptCache().remove(enrollKey);

  var props = PropertiesService.getScriptProperties();
  var deviceKey = NOTIFY_DEVICE_PREFIX + workspaceDigest_(deviceId);
  props.setProperty(deviceKey, JSON.stringify({
    workspaceDigest: enrollment.workspaceDigest,
    secret: secret,
    active: true,
    createdAt: new Date().toISOString()
  }));
  return { deviceId: deviceId, enrolled: true };
}

function readNotifyDevice_(deviceId) {
  var raw = PropertiesService.getScriptProperties()
    .getProperty(NOTIFY_DEVICE_PREFIX + workspaceDigest_(deviceId));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

function notifyCanonical_(payload, amount, timestamp, nonce) {
  return [
    String(payload.deviceId || '').trim(),
    String(timestamp),
    String(nonce),
    amount.toFixed(2),
    String(payload.ref || '').trim().slice(0, 80),
    payload.dryRun ? '1' : '0'
  ].join('\n');
}

function notifyRecord_(payload) {
  payload = payload || {};

  var amount = Number(payload.amount);
  if (!isFinite(amount) || amount <= 0) {
    throw new Error('ยอดเงินไม่ถูกต้อง');
  }
  amount = Math.round(amount * 100) / 100;

  var deviceId = String(payload.deviceId || '').trim();
  var timestamp = Number(payload.timestamp);
  var nonce = String(payload.nonce || '').trim();
  var device = readNotifyDevice_(deviceId);
  if (!device || device.active !== true || !device.secret) {
    throw new Error('ไม่พบอุปกรณ์ที่ผูกไว้');
  }
  if (!isFinite(timestamp) || Math.abs(Date.now() - timestamp) > NOTIFY_TIMESTAMP_WINDOW_MS) {
    throw new Error('คำขอแจ้งเตือนหมดอายุ');
  }
  if (!/^[a-f0-9]{32,128}$/i.test(nonce)) {
    throw new Error('nonce ไม่ถูกต้อง');
  }
  var expectedSignature = bytesToHex_(Utilities.computeHmacSha256Signature(
    notifyCanonical_(payload, amount, timestamp, nonce),
    device.secret,
    Utilities.Charset.UTF_8
  ));
  if (!constantTimeEquals_(expectedSignature, String(payload.signature || ''))) {
    throw new Error('ลายเซ็นอุปกรณ์ไม่ถูกต้อง');
  }
  var replayKey = 'notify-nonce-' + workspaceDigest_(deviceId) + '-' + nonce;
  var cache = CacheService.getScriptCache();
  if (cache.get(replayKey)) throw new Error('คำขอแจ้งเตือนซ้ำ');
  cache.put(replayKey, '1', NOTIFY_TIMESTAMP_WINDOW_MS / 1000);

  // ปุ่มทดสอบในแอป: ตรวจลายเซ็นอย่างเดียว ไม่เขียนข้อมูล
  if (payload.dryRun) {
    return { dryRun: true, ok: true, amount: amount };
  }

  var notifyId = getNotifyAccount_();
  if (!notifyId) throw new Error('ยังไม่ได้กำหนดพื้นที่ PromptPay สำหรับ Android');
  var normalizedWorkspaceId = normalizeWorkspaceId_(notifyId);
  var digest = workspaceDigest_(normalizedWorkspaceId);
  if (device.workspaceDigest !== digest) {
    throw new Error('อุปกรณ์นี้ไม่ได้ผูกกับพื้นที่ Android ปัจจุบัน');
  }
  if (!readWorkspaceMetadata_(digest)) throw new Error('ยังไม่ได้ลงทะเบียนพื้นที่ PromptPay สำหรับ Android');

  return withWorkspace_(digest, function () {
  var ref = String(payload.ref || '').trim().slice(0, 80);
  var accountKey = normalizedWorkspaceId;
  var lock = LockService.getScriptLock();

  // กัน notification เดียวกันเข้าพร้อมกัน 2 request:
  // cache อย่างเดียวไม่ atomic — ทั้งสอง request อาจเช็กว่า "ยังไม่มี" พร้อมกันได้
  if (!lock.tryLock(10000)) {
    throw new Error('ระบบกำลังบันทึกรายการอื่น กรุณาลองใหม่');
  }

  try {
    var minuteKey = 'notify-rate-' + workspaceDigest_(deviceId) + '-' + Math.floor(Date.now() / 60000);
    var used = Number(cache.get(minuteKey) || 0);
    if (used >= NOTIFY_MAX_PER_MINUTE) {
      throw new Error('มีรายการเข้ามาถี่เกินไป กรุณารอสักครู่');
    }
    cache.put(minuteKey, String(used + 1), 120);

    var dupKey = ref ? 'notify-ref-' + accountKey + '|' + ref : '';
    if (dupKey && cache.get(dupKey)) {
      return { duplicate: true, record: null };
    }

    var record = createRecord_({
      ref: ref,
      customer: String(payload.customer || '').trim(),
      bank: String(payload.bank || 'กรุงไทย (KTB NEXT)').trim(),
      amount: amount,
      note: String(payload.note || 'เงินเข้าอัตโนมัติจาก KTB NEXT').slice(0, 200),
      account: accountKey
    });

    // สำคัญ: ทำเครื่องหมายว่าซ้ำ "หลัง" appendRow สำเร็จเท่านั้น
    // ถ้า Sheets ล้มเหลว request ถัดไปต้องลองบันทึกได้ ไม่ใช่ถูกทิ้งนาน 6 ชั่วโมง
    if (dupKey) cache.put(dupKey, '1', NOTIFY_DEDUPE_SECONDS);

    return { duplicate: false, record: record };
  } finally {
    lock.releaseLock();
  }
  });
}

/**
 * กำหนดบัญชีที่รับรายการแจ้งเตือนอัตโนมัติ (รันจาก Apps Script editor ครั้งเดียว)
 * ใช้เลข PromptPay เดียวกับที่กรอกในหน้าเว็บ เช่น setNotifyAccount_('0812345678')
 * เรียก setNotifyAccount_('') เพื่อกลับไปใช้ "บัญชีหลัก"
 */
function setNotifyAccount_(account) {
  var key = normalizeAccountKey_(account);
  PropertiesService.getScriptProperties().setProperty(NOTIFY_ACCOUNT_PROP, key);
  return { ok: true, account: key };
}
