# PayVox Accessibility Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** แก้ปัญหาซูมบนมือถือและ contrast ต่ำ โดยไม่กระทบ behavior ของ PayVox

**Architecture:** แก้ meta viewport ใน HTML ของ 3 หน้า และปรับ shared CSS token สำหรับสี primary ที่ใช้กับข้อความบน surface-container เพิ่ม static regression guards ในชุด Node tests

**Tech Stack:** Static HTML, shared CSS, Node.js `node:test`, Lighthouse browser audit

**Spec:** `docs/superpowers/specs/2026-12-03-payvox-accessibility-fixes-design.md`

## Global Constraints

- ไม่แตะ APK, backend, API, localStorage, หรือระบบเสียง
- ไม่เพิ่ม dependency
- คง calm UI และไม่ให้เกิด horizontal overflow ที่ 390px
- ต้องผ่าน `npm test`

## Review Focus

- Viewport ทุกหน้าต้องอนุญาต pinch zoom
- สีข้อความ primary บนพื้น surface-container ต้องมี contrast อย่างน้อย 4.5:1
- หน้าเดิมต้องไม่เกิด asset error หรือ console error
- Layout มือถือ 390px ต้องไม่ล้นแนวนอน

---

### Task 1: Add Accessibility Regression Guards

**Files:**
- Modify: `tests/ui-structure.test.mjs`
- Modify: `tests/ui-tokens.test.mjs`

- [ ] เพิ่ม assertion ว่า `index`, `qr`, และ `money` ไม่มี `user-scalable=no` หรือ `maximum-scale` ต่ำกว่า 5
- [ ] เพิ่ม assertion ตรวจค่า primary token ใหม่ให้ผ่าน contrast กับ `#e3edff`
- [ ] รัน `npm test` และยืนยันว่า test ใหม่ fail ก่อน implementation

### Task 2: Fix Viewport and Shared Contrast

**Files:**
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/css/payvox.css`

- [ ] ลบ `maximum-scale=1.0` และ `user-scalable=no` จาก viewport ทั้ง 3 หน้า
- [ ] ปรับ `--pv-primary` และค่าที่ mirror ใน theme ให้ข้อความบน `surface-container` ผ่าน 4.5:1 โดยคงปุ่ม primary ให้อ่านได้
- [ ] รัน `npm test` ให้ผ่าน

### Task 3: Live Verification

- [ ] รัน Lighthouse หน้า index และตรวจว่า `meta-viewport` failure หาย
- [ ] ตรวจ contrast element `เปลี่ยน` และ `ล่าสุด`
- [ ] ตรวจ smoke test หน้า index, QR, money-in ที่ 390px: ไม่มี overflow, console error หรือ broken asset
- [ ] ตรวจ `git diff` ให้ไม่มีการแตะ APK/backend/logic เสียง

