# PayVox UI refresh design — 2026-11-30

## Intent
ผู้ใช้ต้องการจัดลำดับเนื้อหาใหม่ ทำให้ UI สบายตาขึ้น สีไม่เข้มหรือจัดจ้านเกินไป และไม่แสดงภาพโลโก้แอปในหน้าเว็บถ้าไม่จำเป็น ทุกหน้าต้องยังใช้ระบบภาพร่วมกัน และต้องไม่กระทบ APK, Apps Script หรือข้อมูลลับ

## Goals
- พื้นหลังเรียบ สีขาวฟ้าอ่อน ไม่ใช้ gradient ในพื้นหลัง
- จัดลำดับใหม่: หน้าหลักเป็น ยอดวันนี้ → บัญชี → สแกนสลิป → รายการล่าสุด → แถบเสียง → การ์ดเตือนฟร็อด; หน้า QR เป็น ตั้งค่า → สินค้า → QR; หน้าเพิ่มเงินเข้าเป็น คำอธิบายสั้น → ฟอร์ม → ปุ่ม
- Header แสดงแค่ชื่อ PayVox แบบตัวอักษร ไม่มีภาพโลโก้ใน 3 หน้า (คง favicon และ PWA icon สำหรับติดตั้ง)
- ใช้ `payvox.css` และ `theme.js` เป็นแหล่งความจริงเดียวของ token
- ใช้ระบบภาพของ ai-design-skills: ฟอนต์เดียว Poppins, spacing/radius ตาม scale, text style แบบมีชื่อ, ไอคอน Phosphor แบบ inline SVG, motion curve เดียวกัน, state ครบ, ตรวจ 390px

## Non-goals
- ไม่ rebuild APK, ไม่แก้ Apps Script/Google Sheet, ไม่เปลี่ยนตรรกะ PromptPay หรือเสียงพูด
- ไม่เพิ่มหน้า settings, ไม่กลับไปใช้ theme มืด, ไม่ออกแบบโลโก้ใหม่

## Anti-goals
- บล็อกสีนาวีเข้ม, gradient พื้นหลัง, การเขียนสีซ้ำแยกตามหน้า, ภาพโลโก้ใน header

## Constraints
- `index.html` และ `money-in.html` ใช้ Tailwind CDN คู่ `theme.js`; `qr.html` ใช้แค่ `payvox.css` ต้องทั้งคู่ยังทำงานได้
- ตอนนี้ใช้ Material Symbols แบบ local subset; จะแทนที่ด้วย inline SVG ทรง Phosphor ที่โหลดจากไฟล์ร่วม เพื่อไม่ให้หน้า QR ต้องพึ่ง CDN เพิ่ม
- คีย์บัญชีใน `localStorage` คงเดิม ห้ามใส่เลข PromptPay หรือชื่อผู้รับจริงลง source
- Deploy ผ่าน Pages ต้อง bump query string ของ CSS/JS และชื่อ cache ใน `sw.js`

## Approaches
- **A (เลือกแล้ว):** ปรับให้เรียบ สบายตา จัดลำดับใหม่ และใช้ระบบภาพของ skill ร่วมกันทั้ง 3 หน้า  ข้อ traded off คือต้องแก้ HTML/CSS หลายจุด แต่ได้ความสม่ำเสมอและตรงคำขอ
- **B โทนกลางอุ่น:** สงบแต่ห่างจากสีแบรนด์เดิม ตัดออก
- **C ปรับผิวอย่างเดียว:** เร็วสุดแต่ไม่ตอบคำขอจัดลำดับใหม่ ตัดออก

## How (การตัดสินใจของ builder)
- คงชื่อ class เดิมใน HTML ไว้ให้มากที่สุด แล้วเปลี่ยนค่าที่ `theme.js` / `payvox.css` แทน เพื่อลดความเสี่ยง
- แทน `<span class="material-symbols-outlined">ชื่อไอคอน</span>` ด้วย helper หรือ inline `<svg>` แบบ Phosphor แล้วถอดลิงก์ฟอนต์ Material ออก
- Header: `pv-header` พื้น `#ffffff` มีขอบล่างบางๆ ชื่อ PayVox แบบตัวอักษร ป้ายออนไลน์โทนฟ้าอ่อน
- พื้นที่สแกน: เปลี่ยนจาก inverse มืดเป็นพื้นอ่อนมีเส้นขอบสีฟ้า ยังอ่านข้อความชัด
- การ์ดยอดรวม: พื้นเรียบ ไม่ gradient ตัวเลขสีเข้มบนพื้นฟ้าอ่อน
- Motion: `cubic-bezier(0.22,1,0.36,1)` 300ms สำหรับสี/ความโปร่งใส, 500ms สำหรับตำแหน่ง, มี `prefers-reduced-motion`
- Bump เป็น `payvox.css?v=8`, `theme.js?v=5`, `sw.js` cache `payvox-v1.2.17-calm`

## What's left to builder
- แก้ shared files ก่อน ตามด้วยแต่ละหน้า แล้วตรวจ 390px ไม่มี horizontal overflow, nav ปัจจุบันและ state hover/active/focus/empty/error ครบ
- commit/push, รอ Pages deploy, hard reload ตรวจ 3 หน้าจริงว่าไม่มี console error หรือ 404
