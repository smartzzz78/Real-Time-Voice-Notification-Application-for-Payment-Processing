# PayVox Accessibility Fixes — Short Design

## Intent

แก้บัคจากการตรวจเว็บจริงที่ทำให้ผู้ใช้ซูมหน้าจอบนมือถือไม่ได้ และข้อความบางจุดมี contrast ต่ำกว่ามาตรฐาน WCAG AA

## Scope

- ลบ `maximum-scale=1.0` และ `user-scalable=no` จาก viewport ของหน้า PayVox ทั้ง 3 หน้า
- ปรับสีข้อความ primary ใน shared token ให้ผ่าน contrast อย่างน้อย 4.5:1 บนพื้น `surface-container`
- เพิ่ม static regression tests ป้องกันการนำค่าปิดการซูมกลับมา และตรวจสี token

## Non-goals

- ไม่เปลี่ยน layout, API, backend, APK, localStorage หรือระบบเสียง
- ไม่เพิ่ม dependency หรือ accessibility library

## Chosen Approach

แก้ที่ HTML meta และ shared CSS token โดยตรง แทนการแก้ด้วย JavaScript หรือเพิ่มไลบรารี เพราะเป็น root cause และกระทบน้อยที่สุด

## Acceptance Criteria

- `npm test` ผ่านทั้งหมด
- Lighthouse ไม่รายงาน `meta-viewport` failure
- สีข้อความ primary บนพื้น surface-container มี contrast >= 4.5:1
- เว็บจริงทั้ง 3 หน้าใช้งานได้และยังไม่เกิด horizontal overflow ที่ 390px
