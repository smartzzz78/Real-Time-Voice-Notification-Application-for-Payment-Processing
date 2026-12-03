# PayVox Calm Modern UI Redesign — Design

## Intent

ปรับ UI ของ PayVox ทุกหน้าให้ดูทันสมัย สบายตา และเป็นระบบเดียวกัน
เหมาะกับการใช้งานซ้ำบ่อยบนมือถือ โดยไม่เปลี่ยนฟังก์ชันหรือ flow เดิม

## Scope

- หน้าหลักตรวจสลิปและดูรายการ
- หน้า QR ชำระเงิน
- หน้าเพิ่มเงินเข้า
- หน้า 404
- shared header, bottom navigation, footer
- ปุ่ม, การ์ด, ฟอร์ม, badge, modal, toast และ loading state
- responsive layout สำหรับมือถือและ desktop

## Chosen Approach

ใช้แนวทาง **Calm Modern**:

- รักษา blue identity เดิม แต่ลดความแข็งของสีด้วย surface ฟ้าอ่อนและ neutral ที่โปร่ง
- ลดเงาหนักและเส้นขอบที่ซ้ำซ้อน ใช้ border บาง + shadow นุ่มเป็นลำดับชั้น
- เพิ่ม visual hierarchy ด้วย typography, spacing และ section heading ที่ชัดเจน
- ใช้ radius และ spacing scale เดียวกันทั้งระบบ
- ใช้ interaction subtle lift ที่มีอยู่ต่อ และเคารพ reduced-motion
- ให้ primary action เด่นเพียงจุดเดียวต่อ section

## Visual Direction

- พื้นหลัง: cool off-white / pale blue
- Surface: white และ blue-tinted surface สำหรับแยกชั้นข้อมูล
- Primary: `#245bb0`
- Secondary: `#2f6a9f`
- Cards: radius กลาง, border บาง, shadow เบา
- Header/nav: โปร่ง เบา และไม่แย่งความสนใจจากเนื้อหา
- Form: input สูงพอสำหรับ touch, focus ring ชัด, label อ่านง่าย

## Non-goals

- ไม่เปลี่ยน API, backend, localStorage หรือระบบเสียง
- ไม่เปลี่ยนโครงสร้างข้อมูลหรือ business logic
- ไม่เพิ่ม dependency หรือใช้ JavaScript เพื่อ styling
- ไม่ใช้ gradient หนัก, glass blur เต็มหน้า หรือ animation ต่อเนื่อง

## Accessibility and Safety

- คง pinch zoom และ keyboard focus
- รักษา WCAG AA contrast
- touch target อย่างน้อยประมาณ 44px
- รองรับ `prefers-reduced-motion`
- ไม่มี horizontal overflow ที่ 390px
- เพิ่ม regression tests สำหรับ shared tokens และ layout invariants

## Acceptance Criteria

- ทุกหน้ามี visual language เดียวกัน
- หน้าหลักอ่านลำดับข้อมูลและ action ได้เร็วขึ้น
- หน้า QR และเพิ่มเงินเข้าใช้งานบนมือถือได้สบาย
- 404 ไม่ดูเป็นหน้าหลุดจากระบบ
- `npm test` ผ่าน
- browser smoke test ทุกหน้าผ่านที่ 390px และ desktop
- ไม่พบ console error หรือ asset 4xx จากการเปลี่ยนแปลง
