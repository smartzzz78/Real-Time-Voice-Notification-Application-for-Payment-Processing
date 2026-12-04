/**
 * การยืนยันตัวตนและ resource ส่วนตัวของผู้ใช้
 *
 * Web App ต้อง deploy เป็น USER_ACCESSING และ ANYONE เพื่อให้ Google
 * เป็นผู้ยืนยันตัวตนก่อน Apps Script ทำงาน
 */

var USER_SPREADSHEET_PROP = 'PAYVOX_USER_SPREADSHEET_ID';
var USER_FOLDER_PROP = 'PAYVOX_USER_FOLDER_ID';
var USER_FOLDER_NAME = 'PayVox Uploads';

function requireAuthenticatedUser_() {
  var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  if (!email) {
    var error = new Error('AUTH_REQUIRED: กรุณาเข้าสู่ระบบด้วย Google ก่อนใช้งาน PayVox');
    error.code = 'AUTH_REQUIRED';
    throw error;
  }

  return {
    email: email,
    userKey: Utilities.base64EncodeWebSafe(email).replace(/=+$/, '')
  };
}

function getUserResource_() {
  var user = requireAuthenticatedUser_();
  var props = PropertiesService.getUserProperties();
  var spreadsheetId = props.getProperty(USER_SPREADSHEET_PROP) || '';
  var folderId = props.getProperty(USER_FOLDER_PROP) || '';
  var spreadsheet = null;
  var folder = null;

  if (spreadsheetId) {
    try {
      spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    } catch (err) {
      spreadsheet = null;
    }
  }

  if (!spreadsheet) {
    spreadsheet = SpreadsheetApp.create('PayVox - ' + user.email);
    props.setProperty(USER_SPREADSHEET_PROP, spreadsheet.getId());
  }

  if (folderId) {
    try {
      folder = DriveApp.getFolderById(folderId);
    } catch (err2) {
      folder = null;
    }
  }

  if (!folder) {
    folder = DriveApp.createFolder(USER_FOLDER_NAME);
    props.setProperty(USER_FOLDER_PROP, folder.getId());
  }

  return {
    email: user.email,
    userKey: user.userKey,
    spreadsheet: spreadsheet,
    spreadsheetId: spreadsheet.getId(),
    spreadsheetUrl: spreadsheet.getUrl(),
    sheetName: '',
    folder: folder
  };
}

function bootstrapSession_() {
  var resource = getUserResource_();
  getSheet_();
  ensureProductsSheet_();
  return {
    authenticated: true,
    email: resource.email,
    spreadsheetId: resource.spreadsheetId,
    spreadsheetUrl: resource.spreadsheetUrl
  };
}
