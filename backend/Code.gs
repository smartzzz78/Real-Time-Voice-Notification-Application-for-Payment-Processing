/**
 * Entry point ของ Web App — แอปอ่านเสียงยอดเงินเข้า (Money In Voice)
 *
 * ฐานข้อมูล: Google Sheet ที่ผูกกับสคริปต์นี้อยู่แล้ว (ไม่สร้างใหม่)
 *            header จะถูกสร้างให้อัตโนมัติในชีตแรกของไฟล์
 * ไฟล์แนบ:   Google Drive (โฟลเดอร์ "App Uploads")
 *
 * รองรับ action:
 *   GET  ?action=ping                              -> ตรวจสอบระบบ + ข้อมูลชีต
 *   GET  ?action=list[&limit=100][&account=...]    -> รายการเงินเข้าล่าสุดของบัญชีนั้น
 *   GET  ?action=summary[&account=...]             -> ยอดรวมวันนี้ + ยอดรวมทั้งหมดของบัญชีนั้น
 *   POST { action: 'resetSummary', payload: { account } } -> เริ่มนับยอดวันนี้ใหม่ (undo:true = คืนค่า)
 *   POST { action: 'create', payload: {...} }      -> บันทึกรายการเงินเข้า (payload.account = รหัสบัญชี)
 *   POST { action: 'upload', payload: {...} }      -> อัปโหลดรูปสลิปขึ้น Drive
 *   POST { action: 'notify', payload: {...} }       -> รับแจ้งเงินเข้าจาก Android (มีอุปกรณ์ผูกไว้)
 *   POST { action: 'enrollNotifyDevice', payload: {...} } -> ผูกอุปกรณ์ Android ครั้งแรก
 *   GET  ?action=listProducts                       -> รายการสินค้าและราคา
 *   POST { action: 'saveProduct', payload: {...} }  -> เพิ่ม/แก้สินค้า
 *   POST { action: 'deleteProduct', payload:{} }    -> ลบสินค้า
 */

var GET_ACTIONS = { ping: true, bootstrap: true, session: true, list: true, summary: true, listProducts: true, getFileData: true };
var POST_ACTIONS = {
  openWorkspace: true, create: true, upload: true, notify: true, enrollNotifyDevice: true,
  createNotifyEnrollment: true, createWithUpload: true, resetSummary: true,
  saveProduct: true, deleteProduct: true
};

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (!params.action) {
    return getHostedPage_(params.page || 'login');
  }
  return handleRequest_(e, 'GET');
}

function doPost(e) {
  return handleRequest_(e, 'POST');
}

function handleRequest_(e, method) {
  // Prompt for any newly added project scopes before the API error wrapper
  // turns a missing authorization into a JSON API_ERROR response.
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var body = {};

    if (method === 'POST' && e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }

    var action = String(body.action || params.action || '');
    var payload = body.payload || body;
    var data;
    // Reject method/action mismatches before any public exception is dispatched.
    if (method === 'GET' && !GET_ACTIONS[action]) {
      throw new Error('Action นี้ต้องใช้ POST: ' + action);
    }
    if (method === 'POST' && !POST_ACTIONS[action]) {
      throw new Error('Action นี้ใช้ GET ได้อย่างเดียว: ' + action);
    }
    if (action === 'notify' || action === 'enrollNotifyDevice') {
      data = dispatchAction_(action, payload, params);
      return jsonResponse_({ ok: true, data: data });
    }
    if (action === 'openWorkspace') {
      if (method !== 'POST') throw new Error('openWorkspace ต้องใช้ POST');
      return jsonResponse_({ ok: true, data: openWorkspace_(payload.workspaceId, payload.pin) });
    }
    var workspaceDigest = requireWorkspaceSession_(body.sessionToken || params.sessionToken);

    data = withWorkspace_(workspaceDigest, function () {
      return dispatchAction_(action, payload, params);
    });

    return jsonResponse_({ ok: true, data: data });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      code: err.code || (String(err.message || '').indexOf('AUTH_REQUIRED:') === 0 ? 'AUTH_REQUIRED' : 'API_ERROR'),
      error: err.message || String(err)
    });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * ตรวจสอบระบบ — เรียกครั้งแรกเพื่อให้ header ถูกสร้างในชีตทันที
 */
function ping_() {
  var sheet = getSheet_();
  var config = getConfig_();
  var folder = getDriveFolder_();

  return {
    ok: true,
    time: new Date().toISOString(),
    spreadsheetId: config.spreadsheetId,
    spreadsheetUrl: config.spreadsheetUrl,
    sheetName: sheet.getName(),
    headers: getHeaders_(),
    rowCount: Math.max(sheet.getLastRow() - 1, 0),
    driveFolderId: folder.getId()
  };
}

/**
 * แสดงค่าที่ตั้งไว้ใน Script Properties (รันได้จาก editor เพื่อตรวจสอบ)
 */
function showConfig() {
  var result = ping_();
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * ตั้งค่าฐานข้อมูลเอง (สำหรับรันจาก Apps Script editor)
 * - ใช้สเปรดชีตที่ผูกกับสคริปต์อยู่แล้ว / หรือตาม SPREADSHEET_ID ใน Script Properties
 * - สร้าง header ในชีตทันที
 * - หาโฟลเดอร์ Drive "App Uploads" ถ้าไม่มีค่อยสร้าง
 */
function setupDatabase() {
  var result = ping_();
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function getConfig_() {
  var resource = getUserResource_();
  return {
    spreadsheet: resource.spreadsheet,
    spreadsheetId: resource.spreadsheetId,
    spreadsheetUrl: resource.spreadsheetUrl,
    sheetName: resource.sheetName
  };
}

function clientRequest(action, payload, params, sessionToken) {
  // google.script.run otherwise catches the missing-scope exception below
  // and the user never gets Apps Script's authorization prompt.
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  try {
    var name = String(action || '');
    var query = params || {};
    if (!GET_ACTIONS[name] && !POST_ACTIONS[name]) {
      throw new Error('Unknown action: "' + name + '"');
    }
    if (name === 'openWorkspace') {
      return { ok: true, data: openWorkspace_((payload || {}).workspaceId, (payload || {}).pin) };
    }
    if (name === 'notify') {
      return { ok: true, data: dispatchAction_(name, payload || {}, query) };
    }
    var workspaceDigest = requireWorkspaceSession_(sessionToken);
    return {
      ok: true,
      data: withWorkspace_(workspaceDigest, function () {
        return dispatchAction_(name, payload || {}, query);
      })
    };
  } catch (err) {
    return {
      ok: false,
      code: err.code || (String(err.message || '').indexOf('AUTH_REQUIRED:') === 0 ? 'AUTH_REQUIRED' : 'API_ERROR'),
      error: err.message || String(err)
    };
  }
}

function dispatchAction_(action, payload, params) {
  switch (action) {
    case 'bootstrap':
    case 'session':
      return bootstrapSession_();
    case 'ping':
      return ping_();
    case 'list':
      return listRecords_(params.limit, params.account);
    case 'summary':
      return summarizeRecords_(params.account);
    case 'resetSummary':
      return resetSummary_(payload, payload.account);
    case 'create':
      return createRecord_(payload);
    case 'notify':
      return notifyRecord_(payload);
    case 'enrollNotifyDevice':
      return enrollNotifyDevice_(payload);
    case 'createNotifyEnrollment':
      return createNotifyEnrollment_();
    case 'createWithUpload':
      return createRecordWithUpload_(payload.record, payload.file);
    case 'upload':
      return uploadFile_(payload);
    case 'getFileData':
      return getFileData_(params.fileId);
    case 'listProducts':
      return listProducts_();
    case 'saveProduct':
      return saveProduct_(payload);
    case 'deleteProduct':
      return deleteProduct_(payload);
    default:
      throw new Error('Unknown action: "' + action + '"');
  }
}
