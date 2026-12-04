# PayVox Google Login + Personal Sheet — Design

## Intent

ให้ผู้ใช้ login ด้วย Google ก่อนใช้งาน PayVox และให้ระบบสร้าง Google Sheet
ส่วนตัวของผู้ใช้อัตโนมัติ เพื่อไม่ให้ข้อมูลของผู้ใช้แต่ละคนปะปนกัน

## Current State

- GitHub Pages เป็น frontend แบบ static
- Apps Script Web App เป็น API เดียว
- ปัจจุบัน backend ใช้ Spreadsheet เดียว
- การแยกข้อมูลใช้ `account`/PromptPay ที่ส่งจาก client และเก็บใน localStorage
- วิธีปัจจุบันไม่ใช่ authentication และผู้ใช้สามารถปลอมค่า account ได้

## Chosen Approach

ใช้ Apps Script Web App ที่กำหนดให้ **execute as user accessing the web app**
และบังคับให้ผู้ใช้ login/authorize Google ก่อนเรียก API

เมื่อ request แรกผ่านการยืนยันตัวตน:

1. อ่านอีเมลจาก `Session.getActiveUser().getEmail()`
2. อ่าน Spreadsheet ID จาก `PropertiesService.getUserProperties()`
3. ถ้ายังไม่มี ให้สร้าง Spreadsheet ส่วนตัวใน Google Drive ของผู้ใช้
4. สร้าง header, sheet สินค้า และโฟลเดอร์อัปโหลดของผู้ใช้
5. เก็บ Spreadsheet ID และ folder ID ใน UserProperties
6. ทุก action ใช้ resource ที่ผูกกับ user context นี้เท่านั้น

ไม่ใช้ email หรือ Spreadsheet ID จาก client เป็นตัวตัดสินสิทธิ์

## User Flow

```text
เปิด PayVox
  → เห็นหน้า Login ด้วย Google
  → กดอนุญาตสิทธิ์
  → backend ตรวจ Session user
  → สร้าง/เปิด Sheet ส่วนตัว
  → เข้าใช้งานหน้าหลัก, QR และเพิ่มเงินเข้า
```

หาก session หมดอายุหรือ backend ระบุตัวตนไม่ได้ ให้หยุดการโหลดข้อมูลและแสดง
ปุ่ม login ใหม่ โดยไม่ fallback ไปใช้ shared sheet หรือ anonymous mode

## Data Isolation

- ใช้ `UserProperties` เป็น registry ต่อผู้ใช้ ไม่ใช้ localStorage เป็น security boundary
- ทุก action ที่อ่าน/เขียนข้อมูลต้อง resolve resource จาก authenticated user context
- `account`/PromptPay อาจคงไว้เป็นฟิลด์จัดกลุ่มภายใน Sheet แต่ไม่ใช่สิทธิ์การเข้าถึง
- upload ต้องเขียนเฉพาะ Drive folder ของ user ปัจจุบัน
- ผู้ใช้ใหม่ได้ Sheet ใหม่ของตัวเองโดยไม่เห็นข้อมูล legacy/shared sheet อัตโนมัติ

## Frontend Changes

- เพิ่มสถานะ `authenticated`, `loading`, `unauthenticated`, `error`
- เพิ่ม login screen และ user status/sign-out control
- API client ต้องรองรับ auth failure และไม่ส่ง account เพื่อขอสิทธิ์
- ซ่อนหน้าข้อมูล/ปุ่มธุรกรรมจนกว่า session จะพร้อม
- ไม่เก็บ access token หรือ refresh token ใน localStorage

## Backend Changes

- เพิ่ม action สำหรับ `session`/`bootstrap` และ `logout` ตามความสามารถของ Apps Script
- เพิ่ม helper สำหรับ resolve/create per-user resources
- เพิ่ม authorization guard ก่อนทุก action ที่อ่านหรือเขียนข้อมูล
- แยก config ของ legacy shared sheet ออกจาก per-user resource path
- อัปเดต deployment instructions และ manifest scopes

## Migration and Compatibility

- ไม่ย้ายข้อมูล legacy เข้า Sheet ส่วนตัวโดยอัตโนมัติ เพราะเสี่ยงนำข้อมูลไปผิดเจ้าของ
- เพิ่มคำอธิบายว่า account เดิมไม่ใช่ login และข้อมูลเดิมจะไม่ถูกเปิดให้ผู้ใช้ใหม่
- การ migrate ข้อมูลเดิมเป็นงานแยกที่ต้องยืนยันเจ้าของข้อมูลก่อน

## Non-goals

- ไม่สร้างระบบ username/password
- ไม่ใช้ Google service account ร่วมเป็นเจ้าของข้อมูลทุกคน
- ไม่ให้ผู้ใช้เลือก Sheet ของผู้อื่น
- ไม่เก็บ OAuth token ใน frontend
- ไม่เปลี่ยนระบบเสียงหรือ APK

## Security and Acceptance Criteria

- anonymous request ไม่สามารถอ่านหรือเขียนข้อมูลได้
- ผู้ใช้ A ไม่เห็นข้อมูลหรือไฟล์ของผู้ใช้ B
- ผู้ใช้เดิมกลับมาแล้วได้ Sheet เดิม ไม่สร้างซ้ำ
- ผู้ใช้ใหม่ได้ Sheet และ Drive folder ของตัวเองอัตโนมัติ
- session หมดอายุแสดง login ใหม่อย่างชัดเจน
- API ไม่เชื่อถือ account/Spreadsheet ID จาก client
- ทดสอบด้วยบัญชี Google อย่างน้อย 2 บัญชีจริง
- `npm test` และ backend tests ผ่าน
