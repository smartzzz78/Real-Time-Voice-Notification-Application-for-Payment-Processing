/**
 * จัดการไฟล์บน Google Drive (รูปสลิปเงินเข้า)
 *
 * ใช้โฟลเดอร์ "App Uploads" ที่มีอยู่แล้วถ้าเจอ ถ้าไม่มีค่อยสร้างใหม่
 */

var DRIVE_FOLDER_NAME = 'App Uploads';
var MAX_SLIP_BYTES = 8 * 1024 * 1024;

function getDriveFolder_() {
  return getUserResource_().folder;
}

function uploadFile_(payload) {
  payload = payload || {};

  if (!payload.base64) {
    throw new Error('ไม่พบข้อมูลไฟล์ (base64)');
  }

  var filename = String(payload.filename || 'upload.bin');
  var mimeType = String(payload.mimeType || 'application/octet-stream');
  var bytes = Utilities.base64Decode(payload.base64);
  if (bytes.length > MAX_SLIP_BYTES) {
    throw new Error('ไฟล์สลิปต้องมีขนาดไม่เกิน 8 MB');
  }
  if (mimeType.indexOf('image/') !== 0) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ');
  }
  var blob = Utilities.newBlob(bytes, mimeType, filename);

  var folder = getDriveFolder_();
  var file = folder.createFile(blob);

  return {
    id: file.getId(),
    name: file.getName()
  };
}

function getFileData_(fileId) {
  var id = String(fileId || '').trim();
  if (!id) throw new Error('ไม่พบรหัสไฟล์');
  var file = DriveApp.getFileById(id);
  var folderId = getDriveFolder_().getId();
  var parents = file.getParents();
  var belongsToWorkspace = false;
  while (parents.hasNext()) {
    if (parents.next().getId() === folderId) {
      belongsToWorkspace = true;
      break;
    }
  }
  if (!belongsToWorkspace) throw new Error('ไม่พบไฟล์ในพื้นที่ข้อมูลนี้');
  var bytes = file.getBlob().getBytes();
  if (bytes.length > MAX_SLIP_BYTES) throw new Error('ไฟล์สลิปมีขนาดใหญ่เกินกว่าจะเปิดได้');
  return {
    id: id,
    name: file.getName(),
    mimeType: file.getMimeType(),
    base64: Utilities.base64Encode(bytes)
  };
}
