# Secure Notify and Input Hardening Design

## Intent

แก้ประเด็น blocking/important จาก code review โดยเฉพาะการไม่ฝัง shared
`NOTIFY_TOKEN` ใน APK สาธารณะ พร้อมทำให้ upload, record input และ slip modal
ปลอดภัยและคาดเดาพฤติกรรมได้มากขึ้น

## Goals

- ให้ APK สาธารณะส่ง notification ได้โดยไม่มี credential ร่วมที่ถอดจาก APK ได้
- ผูก Android แต่ละเครื่องกับ workspace ด้วยขั้นตอน enrollment ครั้งเดียว
- ปฏิเสธ request ที่หมดอายุ, replay หรือมาจากอุปกรณ์ที่ยกเลิกแล้ว
- จำกัดชนิดไฟล์และขนาดข้อมูลที่ backend ไม่ใช่เพียงฝั่ง browser
- ทำ upload และ create record ให้ rollback ไฟล์เมื่อการบันทึกล้มเหลว
- ป้องกัน response ของ slip ที่เก่ากว่า modal ปัจจุบัน

## Non-goals

- ไม่เปลี่ยนโครงสร้าง workspace/PIN ที่มีอยู่
- ไม่เปลี่ยน deployment URL หรือ schema รายการเงินเข้าโดยไม่จำเป็น
- ไม่รับประกันความปลอดภัยจากเครื่อง Android ที่ถูก root/hook ระหว่าง runtime

## Constraints

- ใช้ Apps Script และ Android Java ที่มีอยู่ ไม่เพิ่ม relay server
- Public APK ต้องไม่มี `NOTIFY_TOKEN` หรือ shared secret ที่ใช้ร่วมกัน
- ต้องรักษา package name และ signing key เดิมเพื่ออัปเกรด APK ได้
- ต้องมี regression tests ก่อนแก้ production code

## Approaches

1. **Per-device HMAC enrollment (เลือกใช้)**
   Android สร้าง random secret ต่อเครื่องและเก็บแบบเข้ารหัสด้วย Android Keystore
   ผู้ใช้สร้าง enrollment code จาก workspace แล้วกรอกใน Android ครั้งแรก
   Apps Script เก็บ hash/secret ของอุปกรณ์ และตรวจ HMAC, timestamp และ nonce
   ทุก request ข้อดีคือใช้ primitive ที่ Apps Script รองรับและไม่ต้องฝัง secret
   ใน APK
2. **Asymmetric key signatures**
   Android เก็บ private key ใน Keystore และส่ง public keyให้ backend ข้อเสียคือ
   Apps Script runtime ไม่มี verification primitive ที่ตรงไปตรงมาในโค้ดปัจจุบัน
   จึงเพิ่มความซับซ้อนและ dependency โดยไม่จำเป็น
3. **Private release หรือ relay server**
   ลดการเปิดเผย token แต่ไม่ตอบโจทย์ Public APK หรือเพิ่ม infrastructure ใหม่

## Design

### Device enrollment

- เพิ่ม protected web action `createNotifyEnrollment` ซึ่งต้องใช้ workspace
  session และคืน code แบบใช้ครั้งเดียว อายุ 10 นาที
- เพิ่ม anonymous action `enrollNotifyDevice` รับ enrollment code, `deviceId`
  และ random device secret ผ่าน HTTPS
- Backend hash enrollment code และ device ID ใน property names/records และ
  ผูก device กับ workspace ที่สร้าง code
- Android สร้าง secretด้วย `SecureRandom`, เก็บ secret ใน
  `EncryptedSharedPreferences`/Android Keystore abstraction และไม่ log secret
- การเปิดใช้/ยกเลิกอุปกรณ์เก็บใน Script Properties; enrollment code ใช้ได้ครั้งเดียว

### Authenticated notify

- `notify` รับ `deviceId`, `timestamp`, `nonce`, `signature` และข้อมูลรายการ
- signature คือ HMAC-SHA256 ของ canonical string ที่ประกอบด้วย device ID,
  timestamp, nonce, amount, ref และ dry-run flag
- Backend ตรวจอายุ timestamp ในหน้าต่าง 5 นาที, กัน nonce ซ้ำด้วย CacheService,
  ตรวจ signature แบบ constant-time และตรวจว่า device active อยู่ใน workspace
- ลบ `NOTIFY_TOKEN` จาก source/build path และให้ APK ไม่ส่ง token อีก
- rate limit แยกตาม device/workspace ไม่ใช้ counter global เดียว

### Upload and record transaction

- เพิ่ม backend action `createWithUpload` ที่รับ record และ file ใน request เดียว
- ตรวจ filename, MIME allowlist (`image/png`, `image/jpeg`, `image/webp`),
  byte signature และขนาดก่อนสร้าง Drive file
- หาก `createRecord_` ล้มเหลวหลังสร้างไฟล์ ให้ลบไฟล์นั้นทันที
- เพิ่ม server-side limits: amount, customer, bank, ref, note, filename และ
  file URL; ห้ามพึ่ง HTML input limits
- หน้า `money-in.html` ใช้ action ใหม่แทน upload แล้ว create แยกกัน

### Slip modal

- เพิ่ม request generation/token ต่อการเปิด modal
- response ของ `getFileData` จะอัปเดตภาพได้เฉพาะเมื่อยังเป็น request ของ modal
  ปัจจุบัน และ modal ยังเปิดอยู่

## Verification

- เพิ่ม tests สำหรับ enrollment, invalid signature, expired/replayed nonce,
  revoked device และ rate-limit isolation
- เพิ่ม tests สำหรับ MIME/magic bytes, field limits และ rollback on create failure
- เพิ่ม test สำหรับ stale slip response
- รัน `npm test` ทั้งชุดและ build/sign APK โดยตรวจว่าไม่มี `NOTIFY_TOKEN` ใน APK
