# PayVox Calm Modern UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ปรับ UI ของ PayVox ทุกหน้าให้ทันสมัย สบายตา และเป็น visual system เดียวกัน โดยคงฟังก์ชันเดิม

**Architecture:** ใช้ shared CSS tokens/components เป็นแหล่งกำหนด visual language หลัก แล้วปรับ class/layout เฉพาะหน้าที่จำเป็น ไม่เพิ่ม JavaScript หรือ dependency ใหม่

**Tech Stack:** HTML, shared CSS, Tailwind utility classesเดิม, Node.js `node:test`, browser smoke test

**Spec:** `docs/superpowers/specs/2026-12-03-payvox-calm-modern-redesign-design.md`

## Global Constraints

- ไม่เปลี่ยน API, backend, localStorage หรือระบบเสียง
- ไม่เพิ่ม dependency หรือใช้ JavaScript เพื่อ styling
- คง pinch zoom และ keyboard focus
- รักษา WCAG AA contrast
- touch target อย่างน้อยประมาณ 44px
- รองรับ `prefers-reduced-motion`
- ไม่มี horizontal overflow ที่ 390px

## Review Focus

- ทุกหน้าต้องใช้ token สี/spacing/radius เดียวกัน ไม่เกิดสีเฉพาะหน้าหลุดระบบ
- primary action ต้องเด่นโดยไม่ทำให้ secondary action หายหรือกดไม่ได้
- fixed header และ bottom navigation ต้องไม่บังเนื้อหาบนมือถือ
- input, modal, toast และ loading state ต้องยังอ่านง่ายและมี focus state
- hover/lift ต้องไม่ทำให้ layout กระโดดหรือเกิด overflow

---

### Task 1: Add Calm Modern Regression Guards

**Files:**
- Modify: `tests/ui-tokens.test.mjs`
- Modify: `tests/ui-structure.test.mjs`

- [ ] เพิ่ม assertions สำหรับ surface, border, shadow, radius และ spacing token ชุดใหม่
- [ ] เพิ่ม assertions ว่าทั้ง 3 หน้าและ 404 ใช้ shared stylesheet/cache version เดียวกัน
- [ ] เพิ่ม assertions ว่า shared header/nav มี class และ focus/interaction hooks ที่คาดไว้
- [ ] รัน `npm test` และยืนยันว่า guard ใหม่ fail ก่อนแก้ production CSS/HTML

### Task 2: Refresh Shared Visual System

**Files:**
- Modify: `docs/css/payvox.css`
- Modify: `docs/js/theme.js`

- [ ] ปรับ shared color tokens ให้เป็น cool off-white, pale blue และ surface layers ที่สบายตา โดยคง primary `#245bb0` และ secondary `#2f6a9f`
- [ ] ลดความหนักของ border/shadow และจัด radius/spacing ให้สอดคล้องทั้งระบบ
- [ ] ปรับ shared card, button, input, modal, toast, header และ bottom navigation
- [ ] คง subtle lift และเพิ่ม reduced-motion override ให้ครบ
- [ ] รัน targeted tests ให้ผ่าน

### Task 3: Harmonize Page Layouts

**Files:**
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/404.html`

- [ ] ปรับ hierarchy ของ heading, summary และ primary action ตาม Calm Modern
- [ ] ปรับ spacing และ responsive container โดยไม่เปลี่ยน id, event handler หรือ business flow
- [ ] ทำให้ card/form/empty state ของแต่ละหน้ามีรูปแบบเดียวกัน
- [ ] ตรวจลิงก์ favicon, manifest, viewport และ asset cache-buster
- [ ] รัน `npm test`

### Task 4: Browser Verification and Release Preparation

- [ ] เปิดทุกหน้าใน browser และตรวจ desktop computed styles, focus state และ interaction
- [ ] ตรวจทุกหน้าที่ความกว้าง 390px ไม่มี overflow, console error หรือ asset 4xx
- [ ] รัน Lighthouse accessibility/best practices/SEO
- [ ] รัน `git diff --check` และ `npm test`
- [ ] อัปเดต Service Worker cache name หาก shared CSS เปลี่ยน และ commit งานด้วยข้อความ `feat: refresh PayVox calm modern UI`

