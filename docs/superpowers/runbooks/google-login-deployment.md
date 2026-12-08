# Google Login + Personal Sheet Deployment Runbook

## Required Apps Script deployment settings

ใน Apps Script ให้แก้ deployment เดิมเป็น:

- **Execute the app as:** `User accessing the web app` (`USER_ACCESSING`)
- **Who has access:** `Anyone` (`ANYONE`) ซึ่งหมายถึงผู้ใช้ที่มี Google account
- อนุญาต scopes สำหรับ Google Sheets, Google Drive, external requests และ
  `userinfo.email` เมื่อระบบถามสิทธิ์ เพื่อให้ `Session.getActiveUser()` อ่าน
  อีเมลที่ใช้แยกข้อมูลได้

ห้ามใช้ `USER_DEPLOYING` หรือ `ANYONE_ANONYMOUS` กับ deployment นี้ เพราะ
จะทำให้ backend ไม่สามารถผูก resource กับผู้ใช้ปัจจุบันได้

## สิ่งที่เกิดขึ้นเมื่อ login ครั้งแรก

1. ผู้ใช้เปิด PayVox แล้วกด **เข้าสู่ระบบด้วย Google**
2. Apps Script ตรวจ `Session.getActiveUser()`
3. `UserProperties` จะเก็บ Spreadsheet ID และ Drive folder ID ของผู้ใช้นั้น
4. ระบบสร้าง personal Spreadsheet และโฟลเดอร์ `PayVox Uploads` ถ้ายังไม่มี
5. การเข้าใช้งานครั้งต่อไปจะเปิด resource เดิม ไม่สร้างซ้ำ

`account`/PromptPay ยังคงเป็นเพียงตัวกรองรายการภายใน Spreadsheet ไม่ใช่
authentication และไม่สามารถเลือก Spreadsheet ของผู้ใช้อื่นได้

## Deploy

```powershell
cd backend
clasp push
clasp deploy --description "google-login-personal-sheet"
```

เปิด **Apps Script Web App URL** เป็น production entry point:

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec
```

หน้าแรกของ URL นี้คือหน้า login ของ PayVox โดยใช้ Google Sign-in เท่านั้น
เมื่อยืนยันบัญชีสำเร็จ ระบบจะพาไปยังหน้าหลัก

หน้าหลักใช้ `?page=index` โดยอัตโนมัติ และรองรับ `?page=qr` กับ
`?page=money-in` หน้า hosted เรียก `clientRequest` ผ่าน
`google.script.run` แทน `fetch` จึงไม่ติด CORS

GitHub Pages ยังคงใช้เป็น fallback/preview และเรียก API แบบ `fetch` ตามเดิม
แต่ไม่ควรใช้เป็น production entry point ของ login flow

ใน Apps Script hosted mode ไม่ลงทะเบียน Service Worker เพราะหน้าอยู่ใน
HtmlService sandbox; PWA/service worker ให้ใช้เฉพาะ GitHub Pages fallback

ถ้า deployment URL เปลี่ยน ให้อัปเดต `docs/js/config.js` และ
`HOSTED_FRONTEND_BASE`/เอกสารที่เกี่ยวข้อง แล้ว deploy ใหม่

## Acceptance test: บัญชี A และบัญชี B

1. เปิดเว็บไซต์ใน browser profile ของ **บัญชี A** และ sign in
2. ตรวจว่าได้ Spreadsheet และ Drive folder ส่วนตัว และจด resource IDs
3. สร้างรายการเงินเข้า/สินค้า/ไฟล์สลิปจากบัญชี A
4. เปิดเว็บไซต์ใน private window หรือ browser profile ของ **บัญชี B**
5. sign in ด้วยบัญชี B และตรวจว่าได้ resource IDs คนละชุด
6. ยืนยันว่าบัญชี B **ไม่เห็น** records, products หรือไฟล์ของบัญชี A
7. สร้างข้อมูลของบัญชี B แล้วกลับไปตรวจว่าบัญชี A ไม่เห็นข้อมูลของ B
8. เปิดเว็บไซต์แบบยังไม่ sign in และยืนยันว่าเห็นเฉพาะหน้าสำหรับ login

## Legacy Android notify

`notify` ยังต้องใช้ notification token แต่ deployment ใหม่ต้องมี Google
session ด้วย เพราะ token ไม่ใช่ตัวแทนเจ้าของข้อมูล การใช้ APK เดิมกับ
deployment นี้จึงต้องเพิ่ม Google sign-in หรือจัดทำ endpoint แยกที่มี
resource ownership ชัดเจนก่อน production; ห้ามลด auth guard กลับเป็น anonymous

## Data migration

ผู้ใช้ใหม่จะไม่เห็นข้อมูลจาก shared/legacy Spreadsheet และระบบจะไม่ย้ายข้อมูล
เดิมอัตโนมัติ การ migrate ต้องยืนยันเจ้าของข้อมูลและทำเป็นงานแยก
