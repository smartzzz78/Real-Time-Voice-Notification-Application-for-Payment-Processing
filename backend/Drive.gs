/**
 * จัดการไฟล์บน Google Drive (รูปสลิปเงินเข้า)
 *
 * ใช้โฟลเดอร์ "App Uploads" ที่มีอยู่แล้วถ้าเจอ ถ้าไม่มีค่อยสร้างใหม่
 */

var DRIVE_FOLDER_NAME = 'App Uploads';
var MAX_SLIP_BYTES = 8 * 1024 * 1024;
var ALLOWED_SLIP_MIME_TYPES = {
  'image/png': true,
  'image/jpeg': true,
  'image/webp': true
};
var MAX_FILENAME_LENGTH = 180;

function getDriveFolder_() {
  return getUserResource_().folder;
}

function uploadFile_(payload) {
  payload = payload || {};

  if (!payload.base64) {
    throw new Error('ไม่พบข้อมูลไฟล์ (base64)');
  }

  var filename = sanitizeUploadFilename_(payload.filename);
  var mimeType = String(payload.mimeType || 'application/octet-stream');
  if (!ALLOWED_SLIP_MIME_TYPES[mimeType]) {
    throw new Error('รองรับเฉพาะไฟล์ PNG, JPEG หรือ WebP');
  }
  var encoded = String(payload.base64);
  if (encoded.length > Math.ceil(MAX_SLIP_BYTES * 4 / 3) + 4) {
    throw new Error('ข้อมูลไฟล์มีขนาดใหญ่เกินไป');
  }
  var bytes = Utilities.base64Decode(encoded);
  if (bytes.length > MAX_SLIP_BYTES) {
    throw new Error('ไฟล์สลิปต้องมีขนาดไม่เกิน 8 MB');
  }
  if (!hasAllowedImageSignature_(bytes, mimeType)) {
    throw new Error('ชนิดไฟล์ไม่ตรงกับข้อมูลรูปภาพ');
  }
  var blob = Utilities.newBlob(bytes, mimeType, filename);

  var folder = getDriveFolder_();
  var file = folder.createFile(blob);

  return {
    id: file.getId(),
    name: file.getName()
  };
}

function sanitizeUploadFilename_(value) {
  var name = String(value || 'upload.bin')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim()
    .slice(0, MAX_FILENAME_LENGTH);
  return name || 'upload.bin';
}

function byteAt_(bytes, index) {
  return (Number(bytes[index]) + 256) % 256;
}

function hasAllowedImageSignature_(bytes, mimeType) {
  if (mimeType === 'image/png') {
    return bytes.length >= 8 &&
      byteAt_(bytes, 0) === 0x89 && byteAt_(bytes, 1) === 0x50 &&
      byteAt_(bytes, 2) === 0x4e && byteAt_(bytes, 3) === 0x47 &&
      byteAt_(bytes, 4) === 0x0d && byteAt_(bytes, 5) === 0x0a &&
      byteAt_(bytes, 6) === 0x1a && byteAt_(bytes, 7) === 0x0a;
  }
  if (mimeType === 'image/jpeg') {
    return bytes.length >= 3 &&
      byteAt_(bytes, 0) === 0xff && byteAt_(bytes, 1) === 0xd8 &&
      byteAt_(bytes, 2) === 0xff;
  }
  return mimeType === 'image/webp' && bytes.length >= 12 &&
    byteAt_(bytes, 0) === 0x52 && byteAt_(bytes, 1) === 0x49 &&
    byteAt_(bytes, 2) === 0x46 && byteAt_(bytes, 3) === 0x46 &&
    byteAt_(bytes, 8) === 0x57 && byteAt_(bytes, 9) === 0x45 &&
    byteAt_(bytes, 10) === 0x42 && byteAt_(bytes, 11) === 0x50;
}

function deleteFile_(fileId) {
  var id = String(fileId || '').trim();
  if (!id) return;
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
  file.setTrashed(true);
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
