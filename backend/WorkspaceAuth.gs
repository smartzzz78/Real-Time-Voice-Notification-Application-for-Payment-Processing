/**
 * Workspace access using a PromptPay identifier and a private PIN.
 * The identifier is not proof of ownership; the PIN is the credential.
 */
var WORKSPACE_REGISTRY_PREFIX = 'PV_WORKSPACE_';
var WORKSPACE_PIN_SECRET_PROP = 'PV_PIN_HMAC_SECRET';
var WORKSPACE_SESSION_PREFIX = 'PV_SESSION_';
var WORKSPACE_FAILURE_PREFIX = 'PV_LOGIN_FAILURE_';
var WORKSPACE_SESSION_TTL_SECONDS = 21600;
var WORKSPACE_FAILURE_TTL_SECONDS = 900;
var WORKSPACE_FAILURE_LIMIT = 5;
var WORKSPACE_COOLDOWN_SECONDS = [60, 120, 300];
var ACTIVE_WORKSPACE_DIGEST_ = '';

function normalizeWorkspaceId_(value) {
  var raw = String(value == null ? '' : value).trim().replace(/[\s\-–—_]/g, '');
  if (!/^\d{10,15}$/.test(raw)) {
    throw workspaceError_('PROMPTPAY_INVALID', 'กรุณากรอกหมายเลขพร้อมเพย์ 10 ถึง 15 หลัก');
  }
  return raw;
}

function workspaceDigest_(workspaceId) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    workspaceId,
    Utilities.Charset.UTF_8
  );
  return bytesToHex_(bytes);
}

function workspacePropertyKey_(digest) {
  return WORKSPACE_REGISTRY_PREFIX + digest;
}

function readWorkspaceMetadata_(digest) {
  var raw = PropertiesService.getScriptProperties().getProperty(workspacePropertyKey_(digest));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw workspaceError_('WORKSPACE_UNAVAILABLE', 'พื้นที่ข้อมูลนี้ใช้งานไม่ได้');
  }
}

function getPinHmacSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty(WORKSPACE_PIN_SECRET_PROP);
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty(WORKSPACE_PIN_SECRET_PROP, secret);
  }
  return secret;
}

function pinVerifier_(pin, salt) {
  return bytesToHex_(Utilities.computeHmacSha256Signature(
    salt + ':' + pin,
    getPinHmacSecret_(),
    Utilities.Charset.UTF_8
  ));
}

function bytesToHex_(bytes) {
  return bytes.map(function (value) {
    var byte = (Number(value) + 256) % 256;
    return (byte < 16 ? '0' : '') + byte.toString(16);
  }).join('');
}

function constantTimeEquals_(left, right) {
  var a = String(left || '');
  var b = String(right || '');
  var different = a.length ^ b.length;
  var length = Math.max(a.length, b.length);
  for (var i = 0; i < length; i += 1) {
    different |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return different === 0;
}

function validateWorkspacePin_(pin) {
  var value = String(pin == null ? '' : pin);
  if (!/^\d{8,32}$/.test(value)) {
    throw workspaceError_('PIN_INVALID', 'PIN ต้องเป็นตัวเลข 8 ถึง 32 หลัก');
  }
  return value;
}

function workspaceError_(code, message) {
  var error = new Error(code + ': ' + message);
  error.code = code;
  return error;
}

function workspaceFailureKey_(digest) {
  return WORKSPACE_FAILURE_PREFIX + digest;
}

function readWorkspaceFailureState_(cache, key) {
  var raw = cache.get(key);
  if (!raw) return { failures: 0, cooldownLevel: 0, blockedUntil: 0 };
  try {
    var state = JSON.parse(raw);
    if (state && typeof state === 'object') {
      return {
        failures: Math.max(0, Number(state.failures) || 0),
        cooldownLevel: Math.max(0, Number(state.cooldownLevel) || 0),
        blockedUntil: Math.max(0, Number(state.blockedUntil) || 0)
      };
    }
  } catch (err) {}
  // Migrate a counter stored by the previous implementation.
  return { failures: Math.max(0, Number(raw) || 0), cooldownLevel: 0, blockedUntil: 0 };
}

function writeWorkspaceFailureState_(cache, key, state) {
  cache.put(key, JSON.stringify(state), WORKSPACE_FAILURE_TTL_SECONDS);
}

function createWorkspaceMetadata_(digest, pin) {
  var suffix = digest.slice(0, 10);
  var spreadsheet = SpreadsheetApp.create('PayVox Workspace ' + suffix);
  var folder = DriveApp.createFolder('PayVox Uploads ' + suffix);
  var salt = Utilities.getUuid() + Utilities.getUuid();
  var metadata = {
    spreadsheetId: spreadsheet.getId(),
    folderId: folder.getId(),
    pinSalt: salt,
    pinVerifier: pinVerifier_(pin, salt)
  };
  PropertiesService.getScriptProperties()
    .setProperty(workspacePropertyKey_(digest), JSON.stringify(metadata));
  return metadata;
}

/**
 * Provision a workspace from the Apps Script editor only.
 * The trailing underscore keeps this administrative function unavailable to
 * google.script.run callers; never expose it through clientRequest_.
 */
function provisionWorkspace_() {
  var props = PropertiesService.getScriptProperties();
  // Run from the Apps Script editor after setting these temporary properties.
  // Read and delete them immediately; never pass them through a public bridge.
  workspaceId = props.getProperty('PV_PROVISION_WORKSPACE_ID');
  pin = props.getProperty('PV_PROVISION_WORKSPACE_PIN');
  props.deleteProperty('PV_PROVISION_WORKSPACE_ID');
  props.deleteProperty('PV_PROVISION_WORKSPACE_PIN');
  if (!workspaceId || !pin) {
    throw workspaceError_('PROVISIONING_INPUT_REQUIRED', 'กรุณาตั้งค่า Script Properties สำหรับการตั้งค่าพื้นที่ก่อน');
  }
  var normalizedId = normalizeWorkspaceId_(workspaceId);
  var normalizedPin = validateWorkspacePin_(pin);
  var digest = workspaceDigest_(normalizedId);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw workspaceError_('WORKSPACE_BUSY', 'ระบบกำลังทำงาน กรุณาลองใหม่');
  }
  try {
    if (readWorkspaceMetadata_(digest)) {
      throw workspaceError_('WORKSPACE_EXISTS', 'พื้นที่นี้ถูกตั้งค่าแล้ว');
    }
    createWorkspaceMetadata_(digest, normalizedPin);
    return {
      created: true,
      workspaceLabel: 'PromptPay ••••' + normalizedId.slice(-4)
    };
  } finally {
    lock.releaseLock();
  }
}

function createWorkspaceSession_(digest, workspaceId) {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put(
    WORKSPACE_SESSION_PREFIX + token,
    digest,
    WORKSPACE_SESSION_TTL_SECONDS
  );
  return {
    authenticated: true,
    workspaceId: workspaceId,
    workspaceLabel: 'PromptPay ••••' + workspaceId.slice(-4),
    sessionToken: token
  };
}

function openWorkspace_(workspaceId, pin) {
  var normalizedId = normalizeWorkspaceId_(workspaceId);
  var normalizedPin = validateWorkspacePin_(pin);
  var digest = workspaceDigest_(normalizedId);
  var cache = CacheService.getScriptCache();
  var failureKey = workspaceFailureKey_(digest);
  var lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    throw workspaceError_('WORKSPACE_BUSY', 'ระบบกำลังทำงาน กรุณาลองใหม่');
  }

  try {
    var state = readWorkspaceFailureState_(cache, failureKey);
    var metadata = readWorkspaceMetadata_(digest);
    if (metadata) {
      var candidate = pinVerifier_(normalizedPin, metadata.pinSalt);
      if (constantTimeEquals_(candidate, metadata.pinVerifier)) {
        cache.remove(failureKey);
        return createWorkspaceSession_(digest, normalizedId);
      }
    }

    var now = Date.now();
    if (state.blockedUntil > now) {
      throw workspaceError_('LOGIN_THROTTLED', 'ลองเข้าสู่ระบบหลายครั้ง กรุณารอสักครู่แล้วลองใหม่');
    }
    if (state.blockedUntil) {
      state.failures = 0;
      state.blockedUntil = 0;
    }

    if (state.failures >= WORKSPACE_FAILURE_LIMIT) {
      var cooldownIndex = Math.min(state.cooldownLevel, WORKSPACE_COOLDOWN_SECONDS.length - 1);
      state.blockedUntil = now + WORKSPACE_COOLDOWN_SECONDS[cooldownIndex] * 1000;
      state.cooldownLevel = Math.min(cooldownIndex + 1, WORKSPACE_COOLDOWN_SECONDS.length - 1);
      writeWorkspaceFailureState_(cache, failureKey, state);
      throw workspaceError_('LOGIN_THROTTLED', 'ลองเข้าสู่ระบบหลายครั้ง กรุณารอสักครู่แล้วลองใหม่');
    }

    state.failures += 1;
    writeWorkspaceFailureState_(cache, failureKey, state);
    throw workspaceError_('LOGIN_INVALID', 'หมายเลขพร้อมเพย์หรือ PIN ไม่ถูกต้อง');
  } finally {
    lock.releaseLock();
  }
}

function requireWorkspaceSession_(token) {
  var value = String(token == null ? '' : token);
  if (!/^[a-f0-9]{64}$/i.test(value)) {
    throw workspaceError_('SESSION_REQUIRED', 'กรุณาเปิดพื้นที่ข้อมูลด้วยหมายเลขพร้อมเพย์และ PIN');
  }
  var digest = CacheService.getScriptCache().get(WORKSPACE_SESSION_PREFIX + value);
  if (!digest || !readWorkspaceMetadata_(digest)) {
    throw workspaceError_('SESSION_EXPIRED', 'เซสชันหมดอายุ กรุณากรอกหมายเลขพร้อมเพย์และ PIN อีกครั้ง');
  }
  ACTIVE_WORKSPACE_DIGEST_ = digest;
  return digest;
}

function withWorkspace_(digest, callback) {
  if (!digest || !readWorkspaceMetadata_(digest)) {
    throw workspaceError_('WORKSPACE_UNAVAILABLE', 'ไม่พบพื้นที่ข้อมูลนี้');
  }
  var previousDigest = ACTIVE_WORKSPACE_DIGEST_;
  ACTIVE_WORKSPACE_DIGEST_ = digest;
  try {
    return callback();
  } finally {
    ACTIVE_WORKSPACE_DIGEST_ = previousDigest;
  }
}

function getWorkspaceResource_() {
  if (!ACTIVE_WORKSPACE_DIGEST_) {
    throw workspaceError_('SESSION_REQUIRED', 'ไม่พบพื้นที่ข้อมูลที่ยืนยันสิทธิ์แล้ว');
  }
  var metadata = readWorkspaceMetadata_(ACTIVE_WORKSPACE_DIGEST_);
  var spreadsheet = SpreadsheetApp.openById(metadata.spreadsheetId);
  var folder = DriveApp.getFolderById(metadata.folderId);
  if (!spreadsheet || !folder) {
    throw workspaceError_('WORKSPACE_UNAVAILABLE', 'พื้นที่ข้อมูลนี้ใช้งานไม่ได้');
  }
  return {
    workspaceDigest: ACTIVE_WORKSPACE_DIGEST_,
    spreadsheet: spreadsheet,
    spreadsheetId: metadata.spreadsheetId,
    spreadsheetUrl: spreadsheet.getUrl(),
    sheetName: '',
    folder: folder
  };
}
