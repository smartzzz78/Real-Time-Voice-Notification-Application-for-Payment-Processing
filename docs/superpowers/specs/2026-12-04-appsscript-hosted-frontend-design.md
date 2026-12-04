# Apps Script Hosted Frontend — Design

## Intent

ทำให้ Google login ใช้งานจริงจากหน้าเว็บ โดยแก้ CORS ที่เกิดจากการให้
GitHub Pages เรียก Apps Script Web App ข้าม origin

## Chosen Approach

ให้ Apps Script Web App เป็นผู้เสิร์ฟ frontend ด้วย `HtmlService` โดยใช้
หน้าเดิมจาก GitHub Pages เป็นแหล่งเนื้อหา แล้ว rewrite asset URLs และ page
links ให้โหลดได้จาก Apps Script origin เดียวกับ API หน้า hosted ใช้
`google.script.run` เป็น API bridge แทน browser `fetch` เพื่อหลีกเลี่ยง
redirect/CORS ของ Apps Script Web App

```text
เปิด Apps Script Web App
  → doGet ไม่มี action
  → server fetch หน้า PayVox จาก GitHub Pages
  → rewrite links/assets เป็น absolute หรือ Apps Script page route
  → HtmlService แสดงหน้า PayVox
  → Api.request เรียก google.script.run → server bridge
  → Google session bootstrap ทำงานโดยไม่ติด CORS
```

เส้นทางที่รองรับ:

- `/exec?page=index` หรือ `/exec` → หน้าหลัก
- `/exec?page=qr` → QR
- `/exec?page=money-in` → เพิ่มเงินเข้า
- `/exec?action=...` → API JSON เดิม

## Goals

- ผู้ใช้กด login และ bootstrap session ได้จริง
- API read/write จากหน้า Apps Script ไม่ติด CORS
- คง UI, เสียง, QR และ flow เดิม
- GitHub Pages เดิมยังเปิดได้เป็น fallback/preview แต่จะไม่เป็น production
- ไม่เก็บ Google token ใน browser storage
- `Api.request` บน hosted page ใช้ `google.script.run.clientRequest`
- `Api.request` บน GitHub Pages ยังคงใช้ `fetch` เป็น fallback

## Non-goals

- ไม่สร้าง OAuth token service ใหม่
- ไม่เปลี่ยน ownership model ของ Spreadsheet/Drive
- ไม่เปิด anonymous API
- ไม่ย้ายข้อมูล legacy อัตโนมัติ

## Implementation Details

- เพิ่ม `getHostedPage_(page)` ใน backend สำหรับเลือกหน้าและ validate ค่า page
- เพิ่ม `fetchFrontendPage_()` พร้อม server-side fetch จาก configured frontend URL
- เพิ่ม public `clientRequest(action, payload, params)` สำหรับ
  `google.script.run`; ต้องใช้ auth guard และคืน `{ ok, data, code, error }`
- `docs/js/api.js` ตรวจ `window.google.script.run` และ
  `window.PAYVOX_APPS_SCRIPT_HOSTED` ก่อนเลือก bridge
- rewrite:
  - relative `js/`, `css/`, `icons/`, `manifest` เป็น GitHub Pages absolute URLs
  - `href="money-in.html"` / `href="qr.html"` เป็น Apps Script `?page=...`
  - API config เป็น Apps Script Web App URL ปัจจุบัน
- `doGet` ต้องตรวจ `action` ก่อน route หน้า เพื่อคง JSON API behavior
- ใช้ `HtmlService.createHtmlOutput()` และตั้ง title
- cache frontend HTML ฝั่ง Apps Script ด้วย `CacheService` ระยะสั้น เพื่อลด
  latency แต่ให้ invalidate ได้ด้วย query/version
- hosted mode ไม่ลงทะเบียน Service Worker เพราะ HtmlService sandbox ไม่ใช่
  PWA top-level origin
- เพิ่ม route tests สำหรับหน้า, invalid page และ API action separation

## Security

- page route ไม่เปลี่ยน auth boundary; API ทุก action ยังเรียก
  `requireAuthenticatedUser_()`
- ไม่รับ Spreadsheet ID/email จาก query เพื่อเลือก resource
- frontend source URL เป็นค่าคงที่ใน Script Properties หรือ constant ที่
  ไม่รับจากผู้ใช้
- HtmlService output ต้องไม่เปิด user-provided HTML injection

## Resolved Builder Questions

- **API origin:** hosted mode ไม่พึ่ง browser origin หรือ redirect แต่ใช้
  `google.script.run` ใน Apps Script context โดยตรง
- **Same-origin guarantee:** API bridge ไม่ส่ง cross-origin fetch จาก iframe
- **Login:** เปิด Apps Script Web App top-level เพื่อให้ Google authorization
  ทำงาน แล้วกลับมาเรียก bridge โดยไม่เก็บ token
- **Sandbox/PWA:** ถือว่า hosted page เป็น HtmlService iframe และปิด service
  worker ใน mode นี้
- **Production URL:** hosted route ใช้ request web-app URL และ `page` query
  เฉพาะ routing; bridge ไม่ส่ง `page` เป็น API action parameter

## Rollout

1. Deploy Apps Script hosted frontend เป็น version ใหม่
2. เปิด `/exec` และ sign in ด้วย Google
3. ตรวจ A/B isolation และ create/upload flows
4. เปลี่ยน README/live link ให้ใช้ Apps Script URL
5. คง GitHub Pages ไว้จนกว่าการตรวจ production จะผ่าน

## Acceptance Criteria

- เปิด Apps Script URL แล้วเห็น login UI ไม่ใช่ JSON/CORS error
- หลัง authorize แล้วเห็น email/session state
- ผู้ใช้ A/B ได้ resource คนละชุด
- QR และ money-in route ใช้งานจาก Apps Script origin
- anonymous เห็น login และอ่าน/เขียนข้อมูลไม่ได้
- `npm test` ผ่าน
