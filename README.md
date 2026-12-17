# RTPVA

RTPVA (Real-Time Payment Voice Alerts) ช่วยติดตามเงินเข้า ตรวจดูสลิป และสร้าง QR PromptPay สำหรับร้านค้า
หน้า production ทำงานบน Google Apps Script HtmlService โดยใช้ Google Sheets
เก็บรายการ และ Google Drive เก็บไฟล์สลิป ส่วน GitHub Pages เป็นหน้า fallback

## ฟีเจอร์

- **ตรวจสลิปและเงินเข้า:** ดูรายการล่าสุดและรับเสียงแจ้งยอดเงินเข้าจากอุปกรณ์
- **QR PromptPay:** เลือกสินค้า คำนวณยอด และสร้าง QR สำหรับรับชำระ
- **เพิ่มเงินเข้า:** บันทึกรายการและแนบรูปสลิป
- **แยกบัญชี:** ใช้รหัสบัญชี/PromptPay แยกรายการระหว่างบัญชีได้

## การเข้าใช้งาน

- เข้าด้วยหมายเลขพร้อมเพย์และ PIN ที่เจ้าของระบบตั้งค่าไว้ ไม่ต้องใช้บัญชี Google
- ใช้หมายเลขและ PIN คู่เดิมบนอุปกรณ์อื่นเพื่อเปิด workspace เดียวกัน
- หมายเลขพร้อมเพย์เป็นเพียงตัวระบุ ไม่ใช่การยืนยันความเป็นเจ้าของเบอร์
  ผู้ที่รู้ทั้งหมายเลขและ PIN จะเข้าถึง workspace ได้ โปรดเก็บ PIN เป็นความลับ
- ไม่มี SMS OTP หรือระบบกู้ PIN ด้วยตนเอง
- คำขอข้อมูลต้องมี session และไฟล์สลิปใหม่ถูกเก็บเป็น private

## ลิงก์

| รายการ | ลิงก์ |
|---|---|
| Production — เข้าสู่ระบบ RTPVA | [เปิด RTPVA](https://script.google.com/macros/s/AKfycbzLBw5tDH3WJ9EnOsGfchQXjODxp_d5s-cKiHrAW1R0WXK3O16xhXPno3I0j8o5fiDu/exec?page=login) |
| GitHub Pages — fallback | [เปิดหน้า fallback](https://smartzzz78.github.io/Real-Time-Voice-Notification-Application-for-Payment-Processing/) |
| Source code | [GitHub repository](https://github.com/smartzzz78/Real-Time-Voice-Notification-Application-for-Payment-Processing) |

## สำหรับผู้ดูแล

คู่มือ provisioning, deployment และการตรวจสอบความปลอดภัยอยู่ใน
[คู่มือ deployment](docs/superpowers/runbooks/promptpay-pin-deployment.md)

รันทดสอบโปรเจกต์ด้วย `npm test` และเปิดหน้าเว็บในเครื่องด้วย `npm run serve`
