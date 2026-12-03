# PayVox Subtle Lift Interaction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** เพิ่ม interaction แบบเด้งนุ่มสำหรับปุ่ม/การ์ดที่ผู้ใช้ชี้หรือแตะ

**Architecture:** ใช้ CSS shared interaction ใน `docs/css/payvox.css` และ regression guards ใน static Node tests ไม่มี JavaScript เพิ่ม

**Tech Stack:** CSS, HTML, Node.js `node:test`, browser smoke test

**Spec:** `docs/superpowers/specs/2026-12-03-payvox-subtle-lift-design.md`

## Global Constraints

- ไม่แตะ API, localStorage, ระบบเสียง, APK หรือ backend
- ต้องรองรับเมาส์และ touch
- ต้องเคารพ `prefers-reduced-motion: reduce`
- ต้องไม่มี horizontal overflow ที่ 390px

## Review Focus

- ปุ่ม primary/secondary/danger ต้องมี hover และ active feedback
- icon button ต้องไม่ขยายจนชนขอบหน้าจอ
- การ์ดที่ไม่ interactive ต้องไม่เด้งโดยไม่จำเป็น
- reduced-motion ต้องลบ transition/transform animation
- interaction ต้องไม่เปลี่ยน layout flow

---

### Task 1: Add Interaction Regression Guards

**Files:**
- Modify: `tests/ui-tokens.test.mjs`

- [ ] เพิ่ม assertions ว่า shared CSS มี `.pv-btn:hover`, `.pv-btn:active` และ `.pv-icon-btn:hover`
- [ ] เพิ่ม assertions ว่ามี `@media (prefers-reduced-motion: reduce)` และปิด transition/transform
- [ ] รัน test เฉพาะไฟล์และยืนยันว่า fail ก่อนแก้ CSS

### Task 2: Implement Subtle Lift

**Files:**
- Modify: `docs/css/payvox.css`

- [ ] เพิ่ม hover lift สำหรับ `.pv-btn`, `.pv-icon-btn` ด้วย `translateY(-2px) scale(1.02)`
- [ ] เพิ่ม active press state ด้วย `translateY(0) scale(.98)`
- [ ] เพิ่ม shared transition และ reduced-motion override
- [ ] รัน `npm test` ให้ผ่าน

### Task 3: Browser Verification

- [ ] ตรวจ computed style ของปุ่มบน desktop hover และ active state
- [ ] ตรวจ `prefers-reduced-motion` style override
- [ ] ตรวจ 390px ทั้ง 3 หน้า ไม่มี overflow, console error หรือ broken asset
- [ ] Commit การเปลี่ยนแปลง
