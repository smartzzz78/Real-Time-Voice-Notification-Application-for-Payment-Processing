# PayVox Subtle Lift Interaction — Short Design

## Intent

ทำให้ปุ่มและการ์ดที่กดได้รู้สึกตอบสนองเมื่อผู้ใช้เอาเมาส์ชี้หรือแตะด้วยนิ้ว โดยยังคงความเรียบสบายตาของ PayVox

## Chosen Approach

ใช้ CSS shared interaction ใน `docs/css/payvox.css`:

- `:hover` ยกองค์ประกอบขึ้นเล็กน้อยและขยายเพียงเล็กน้อยสำหรับเมาส์
- `:active` ลดกลับเล็กน้อยเพื่อให้การแตะบนมือถือรู้สึกมีแรงกด
- ใช้ transition เดียวกับ token เดิม
- ปิด transform animation สำหรับ `prefers-reduced-motion: reduce`

ไม่ใช้ JavaScript ripple หรือ spring หลายจังหวะ เพราะเพิ่มความซับซ้อนและอาจรบกวน flow บนมือถือ

## Scope

- shared `.pv-btn`, `.pv-icon-btn`, `.pv-card` และ interactive card/link ที่มีอยู่
- ไม่เปลี่ยน navigation, API, localStorage, ระบบเสียง หรือข้อมูลธุรกรรม
- ไม่ใช้ animation ต่อเนื่องที่ทำให้หน้ากระพริบ

## Acceptance Criteria

- hover/active มี subtle lift ที่สังเกตได้แต่ไม่เด้งแรง
- ปุ่มยังคงกดได้และไม่มี horizontal overflow ที่ 390px
- reduced-motion ไม่ใช้ transform transition
- `npm test` และ browser smoke test ผ่าน
