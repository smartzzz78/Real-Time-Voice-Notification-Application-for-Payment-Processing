/**
  * app.js — ตัวเชื่อมหน้า index.html (ตรวจสลิป) เข้ากับฐานข้อมูล Google Sheets
 *
 * หน้าที่:
 *  1. ดึงรายการเงินเข้าจาก Apps Script API มาแสดงในฟีด
 *  2. Poll ทุก 8 วินาที + ซิงก์ทันทีเมื่อกลับเข้าหน้า/เน็ตกลับมา
 *     ถ้ามีรายการใหม่ = เสียงกริ่ง + อ่านออกเสียงยอดเงิน
 *     (พูดแค่ "เงินเข้า 150 บาท" — ไม่พูดชื่อลูกค้า แต่บนจอโชว์ชื่อด้วย)
 *     ถ้าตัวอ่านใน APK ประกาศไปแล้ว (AndroidVoice.wasAnnounced) = ไม่พูดซ้ำ
 *  3. ปุ่ม "ซิงก์ธนาคาร" เป็นทางสำรอง (ไม่ต้องกดก็ซิงก์เอง)
 *
 * ใช้ร่วมกับฟังก์ชันเสียงของหน้า (playHarmonicDingDong, speakThai, showToast,
 * openSlipModal) ที่ประกาศเป็น global ไว้ใน index.html
 */
(function () {
  'use strict';

  var POLL_MS = 8000;           // ดึงข้อมูลใหม่ทุก 8 วินาที (ให้ประกาศไวเมื่อมีเงินเข้าอัตโนมัติ)
  var pollTimer = null;
  var authActive = false;
  var initialized = false;      // โหลดครั้งแรกยังไม่ประกาศเสียง
  var latestRecords = [];      // เก็บรายการล่าสุดไว้ใช้กับปุ่มในการ์ด

  /* ---------- รหัสบัญชี/PromptPay (แยกรายการตามบัญชี) ---------- */

  function currentAccount() {
    return window.PayVoxAccount ? window.PayVoxAccount.get() : '';
  }

  function accountParams() {
    var account = currentAccount();
    return account ? { account: account } : null;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var BANGKOK_TZ = 'Asia/Bangkok';

  function fmtTime(iso) {
    if (!iso) return '--:--:--';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '--:--:--';
    return d.toLocaleTimeString('th-TH', { hour12: false, timeZone: BANGKOK_TZ });
  }

  function fmtDateTime(iso) {
    if (!iso) return 'ไม่ระบุเวลา';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return 'ไม่ระบุเวลา';
    var time = d.toLocaleTimeString('th-TH', { hour12: false, timeZone: BANGKOK_TZ }) + ' น.';
    if (isToday(iso)) return 'วันนี้, ' + time;
    return d.toLocaleDateString('th-TH', {
      day: '2-digit', month: '2-digit', year: 'numeric', timeZone: BANGKOK_TZ
    }) + ', ' + time;
  }

  // เทียบวันตาม Asia/Bangkok ให้ตรงกับฝั่ง Apps Script เสมอ
  function bangkokDateKey(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: BANGKOK_TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(d);
  }

  function isToday(iso) {
    if (!iso) return false;
    var key = bangkokDateKey(iso);
    return !!key && key === bangkokDateKey();
  }

  /* ---------- การ์ดในฟีด ---------- */

  function cardHtml(r, i) {
    var amount = Number(r.amount) || 0;
    var meta = escapeHtml(fmtDateTime(r.createdAt)) +
      (r.ref ? ' &middot; Ref: ' + escapeHtml(r.ref) : '');
    var slipLink = r.fileUrl
      ? '<button type="button" class="font-label-sm text-label-sm text-secondary font-bold flex items-center gap-0.5 hover:underline" onclick="openRecordModal(' +
        i + ')"><span>ดูไฟล์สลิป</span>' +
        PayVoxIcon('caret-right', 'text-xs') + '</button>'
      : '<span class="font-label-sm text-label-sm text-on-surface-variant font-medium">บันทึกแล้ว</span>';

    return (
      '<article class="flex flex-col p-space-md rounded-2xl bg-surface-container-lowest shadow-md gap-3 relative border border-surface-container-high/60">' +
        '<div class="flex items-start justify-between">' +
          '<div class="flex items-center gap-3">' +
            '<div class="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center text-primary shadow-sm relative">' +
              PayVoxIcon('money', 'text-2xl') +
              '<span class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-primary-container flex items-center justify-center text-on-primary">' +
                PayVoxIcon('check', 'text-xs') +
              '</span>' +
            '</div>' +
            '<div class="flex flex-col min-w-0">' +
              '<div class="flex items-center gap-1.5">' +
                '<span class="font-title-md text-title-md text-on-surface font-bold truncate">' +
                  escapeHtml(r.customer || 'ลูกค้า') + '</span>' +
                (r.bank ? '<span class="px-1.5 py-0.5 rounded bg-surface-container font-label-sm text-label-sm text-on-surface-variant">' + escapeHtml(r.bank) + '</span>' : '') +
              '</div>' +
              '<span class="font-label-sm text-label-sm text-on-surface-variant">' + meta + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-col items-end">' +
            '<span class="font-headline-md text-headline-md font-bold text-primary leading-tight">+&#3647;' + amount.toFixed(2) + '</span>' +
            '<span class="font-label-sm text-label-sm text-primary font-semibold">เงินเข้า</span>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low">' +
          '<div class="flex items-center gap-2">' +
            PayVoxIcon('seal-check', 'text-primary text-sm') +
            '<span class="font-label-sm text-label-sm text-primary font-bold">บันทึกใน Google Sheets แล้ว</span>' +
          '</div>' +
          slipLink +
        '</div>' +
        '<div class="grid grid-cols-2 gap-space-xs pt-1">' +
          '<button class="h-10 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-98" onclick="announceRecord(' + i + ')">' +
            PayVoxIcon('speaker-high', 'text-sm text-secondary') +
            '<span>ฟังเสียงยอด</span>' +
          '</button>' +
          '<button class="h-10 rounded-xl bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-label-md text-label-md font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform" onclick="openRecordModal(' + i + ')">' +
            PayVoxIcon('eye', 'text-sm') +
            '<span>' + (r.fileUrl ? 'ดูหลักฐานสลิป' : 'ดูรายละเอียด') + '</span>' +
          '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function renderFeed(records) {
    var listEl = document.getElementById('slipFeedList');
    if (!listEl) return;

    if (!records || records.length === 0) {
      listEl.innerHTML =
        '<div class="flex flex-col items-center gap-3 py-6 text-center">' +
        '<p class="font-body-md text-body-md text-on-surface-variant leading-relaxed">' +
        'ยังไม่มีรายการแรก เริ่มด้วยการเพิ่มเงินเข้า</p>' +
        '<a class="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold shadow-sm focus-visible:ring-2 focus-visible:ring-primary" href="money-in.html">' +
        PayVoxIcon('plus-circle', 'text-lg') + '<span>เพิ่มเงินเข้า</span></a></div>';
      return;
    }

    listEl.innerHTML = records.map(cardHtml).join('');
  }

  /* ---------- ยอดเงินรวมวันนี้ ---------- */

  var lastSummary = null;
  var lastDashboardSyncAt = '';
  // เพิ่มทุกครั้งที่กด รีเซ็ท/คืนค่า — กัน response จาก poll ที่ยิงค้างไว้
  // มาทับยอดใหม่ (poll ทุก 8 วินาที อาจค้างตอนกดปุ่มพอดี)
  var summaryEpoch = 0;

  function formatMoney(value) {
    var n = Number(value) || 0;
    return n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function renderTodayTotal(summary) {
    var amountEl = document.getElementById('todayTotalAmount');
    var subEl = document.getElementById('todayTotalSub');
    var undoBtn = document.getElementById('totalUndoBtn');
    var countEl = document.getElementById('todayPassedCount');
    if (!amountEl || !summary) return;

    var total = Number(summary.todayTotal) || 0;
    var count = Number(summary.todayCount) || 0;
    if (countEl) countEl.innerText = String(count);
    // เวลาที่เริ่มนับใหม่ (มีเฉพาะเมื่อเพิ่งกดรีเซ็ทกลางวัน)
    var since = summary.resetActive && summary.resetAtLocal ? summary.resetAtLocal : '';

    amountEl.innerText = '฿' + formatMoney(total);
    if (subEl) {
      var countText = count > 0 ? count + ' รายการวันนี้' : 'ยังไม่มีรายการวันนี้';
      subEl.innerText = since
        ? countText + ' • นับตั้งแต่ ' + since + ' น.'
        : countText;
    }

    if (undoBtn) {
      if (since) undoBtn.classList.remove('hidden');
      else undoBtn.classList.add('hidden');
    }
  }

  function setDashboardSyncStatus(hasErrors) {
    var connectionEl = document.getElementById('dashboardConnectionState');
    var lastSyncEl = document.getElementById('dashboardLastSync');
    var indicatorEl = document.getElementById('dashboardConnectionIndicator');
    if (hasErrors) {
      if (connectionEl) {
        connectionEl.innerText = lastDashboardSyncAt
          ? 'โหลดข้อมูลบางส่วนไม่สำเร็จ'
          : 'โหลดข้อมูลไม่สำเร็จ';
      }
      if (indicatorEl) {
        indicatorEl.classList.remove('bg-primary-fixed', 'bg-secondary-fixed');
        indicatorEl.classList.add('bg-error');
      }
      if (lastSyncEl && !lastDashboardSyncAt) {
        lastSyncEl.innerText = 'ยังไม่มีข้อมูลที่โหลดสำเร็จ';
      }
      return;
    }

    lastDashboardSyncAt = new Date().toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: BANGKOK_TZ
    });
    if (connectionEl) connectionEl.innerText = 'เชื่อมต่อแล้ว';
    if (lastSyncEl) lastSyncEl.innerText = 'อัปเดตล่าสุด ' + lastDashboardSyncAt;
    if (indicatorEl) {
      indicatorEl.classList.remove('bg-error', 'bg-secondary-fixed');
      indicatorEl.classList.add('bg-primary-fixed');
    }
  }

  /* ---------- เสียงอ่านยอดเงินเข้า ---------- */

  // ข้อความที่ "พูด" — เอาแค่ยอดเงินเข้า ไม่พูดชื่อลูกค้า
  function announceText(rec) {
    return 'เงินเข้า ' + formatBaht(rec.amount) + ' บาท';
  }

  // ข้อความที่แสดงบนจอ — มีชื่อลูกค้าเพื่อให้เจ้าของร้านตรวจสอบได้
  function announceDisplayText(rec) {
    var text = announceText(rec);
    if (rec.customer) text += ' จาก ' + rec.customer;
    return text;
  }

  function formatBaht(value) {
    var n = Number(value) || 0;
    // 150.00 -> "150", 150.25 -> "150.25"
    return String(Math.round(n * 100) / 100);
  }

  function speakRecord(rec) {
    // ถ้าตัวอ่านในแอป (APK) ประกาศเสียงไปแล้วตอน notification เด้ง
    // → ไม่พูดซ้ำ แค่แสดงบนจอ
    if (alreadyAnnouncedByApp(rec)) {
      showAnnouncementOnScreen(rec);
      return;
    }

    var text = announceText(rec);
    if (typeof playHarmonicDingDong === 'function') playHarmonicDingDong();
    setTimeout(function () {
      if (typeof speakThai === 'function') {
        speakThai(text); // เสียงจากเครื่อง (Web Speech API)
      }
    }, 300);

    showAnnouncementOnScreen(rec);
  }

  // ถามสะพาน AndroidVoice ว่า ref นี้ถูกประกาศเสียงไปแล้วหรือยัง
  function alreadyAnnouncedByApp(rec) {
    var ref = rec && rec.ref ? String(rec.ref) : '';
    var bridge = window.AndroidVoice;
    if (!ref || !bridge || typeof bridge.wasAnnounced !== 'function') return false;
    try {
      return !!bridge.wasAnnounced(ref);
    } catch (e) {
      return false;
    }
  }

  function showAnnouncementOnScreen(rec) {
    var displayText = announceDisplayText(rec);
    var title = document.getElementById('voiceBannerTitle');
    var status = document.getElementById('voiceStatusText');
    if (title) title.innerText = 'ประกาศยอดเงินเข้าล่าสุด';
    if (status) status.innerText = '"' + displayText + '"';

    if (typeof showToast === 'function') {
      showToast('เงินเข้าใหม่', displayText, false);
    }
  }

  // ประกาศหลายรายการต่อกันโดยไม่ซ้อนเสียงกัน
  function announceNewRecords(records) {
    var sorted = records.slice().sort(function (a, b) {
      var ta = Date.parse(a.createdAt) || Number(a.id) || 0;
      var tb = Date.parse(b.createdAt) || Number(b.id) || 0;
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
    sorted.forEach(function (rec, idx) {
      setTimeout(function () { speakRecord(rec); }, idx * 4500);
    });
  }

  /* ---------- ปุ่มในการ์ด (เรียกจาก onclick) ---------- */

  window.announceRecord = function (i) {
    var rec = latestRecords[i];
    if (rec) speakRecord(rec);
  };

  window.openRecordModal = function (i) {
    var rec = latestRecords[i];
    if (!rec) return;
    var amount = Number(rec.amount) || 0;

    // รายการจาก notification KTB ไม่มีรูปสลิปและไม่ได้ผ่านการตรวจ Mini QR
    // ห้ามเปิด modal ที่อ้างว่าเป็น "หลักฐานสลิปทางการ"
    if (!rec.fileUrl) {
      if (typeof showToast === 'function') {
        var detail = 'เงินเข้า ' + formatBaht(amount) + ' บาท';
        if (rec.bank) detail += ' • ' + rec.bank;
        if (rec.ref) detail += ' • Ref: ' + rec.ref;
        showToast('รายละเอียดเงินเข้า', detail, false);
      }
      return;
    }

    if (typeof openSlipModal !== 'function') return;
    openSlipModal(
      String(rec.ref || rec.id || ''),
      amount.toFixed(2),
      String(rec.customer || 'ลูกค้า'),
      String(rec.bank || 'ธนาคาร -'),
      fmtDateTime(rec.createdAt),
      rec.account || 'ไม่ระบุบัญชีต้นทาง',
      String(rec.fileUrl || '')
    );
  };

  /* ---------- วงจรดึงข้อมูล ---------- */

  var knownIds = {};
  var inFlight = false;
  var listEpoch = 0;          // กัน response ของบัญชีเก่ามาทับหลังเปลี่ยนบัญชี
  var refreshAgain = false;   // ถ้าเปลี่ยนบัญชีตอน poll ค้างอยู่ ให้ดึงใหม่รอบถัดไป

  function applyRecords(records, epoch) {
    if (epoch !== listEpoch) return;
    latestRecords = records || [];
    var fresh = [];
    (records || []).forEach(function (r) {
      if (r && r.id && !knownIds[r.id]) {
        knownIds[r.id] = true;
        fresh.push(r);
      }
    });

    renderFeed(latestRecords);

    if (initialized && fresh.length > 0) {
      announceNewRecords(fresh);
    }
    initialized = true;
  }

  function refresh() {
    if (inFlight) {
      refreshAgain = true;
      return Promise.resolve();
    }
    inFlight = true;
    var errors = [];

    var epochAtListStart = listEpoch;
    var listRequest = window.Api.request('list', null, accountParams()).then(function (records) {
      applyRecords(records, epochAtListStart);
    }).catch(function (err) {
      errors.push({ action: 'list', error: err });
      console.warn('ดึงข้อมูลจาก Apps Script ไม่สำเร็จ:', err && err.message ? err.message : err);
      var title = document.getElementById('voiceBannerTitle');
      if (title && !initialized) {
        title.innerText = 'เชื่อมต่อฐานข้อมูลไม่สำเร็จ';
        var status = document.getElementById('voiceStatusText');
        if (status) status.innerText = '"' + (err && err.message ? err.message : 'ตรวจสอบการเชื่อมต่อ API') + '"';
      }
      // ห้ามตั้ง initialized=true ตรงนี้:
      // ถ้าเปิดแอปตอนออฟไลน์ แล้ว request ครั้งแรกพัง การเชื่อมต่อครั้งถัดไป
      // จะมองรายการเก่าทั้งหมดเป็น "รายการใหม่" และประกาศย้อนหลังหลายรายการ
    });

    var epochAtStart = summaryEpoch;
    var summaryRequest = window.Api.request('summary', null, accountParams()).then(function (summary) {
      // ถ้ามีการรีเซ็ท/คืนค่าระหว่างรอ ให้ข้าม response เก่านี้ไป
      if (epochAtStart !== summaryEpoch) return summary;
      lastSummary = summary;
      renderTodayTotal(summary);
      return summary;
    }).catch(function (err) {
      if (epochAtStart !== summaryEpoch) return null;
      errors.push({ action: 'summary', error: err });
      console.warn('ดึงยอดรวมวันนี้ไม่สำเร็จ:', err && err.message ? err.message : err);
      return null;
    });

    return Promise.all([listRequest, summaryRequest]).then(function (result) {
      inFlight = false;
      if (epochAtStart === summaryEpoch) {
        setDashboardSyncStatus(errors.length > 0);
      }
      if (refreshAgain) {
        refreshAgain = false;
        return refresh();
      }
      return { result: result, errors: errors };
    }, function (err) {
      inFlight = false;
      throw err;
    });
  }

  /* ---------- เปลี่ยนบัญชี/PromptPay ของเครื่องนี้ ---------- */

  window.changePayVoxAccount = function (value) {
    var next = window.PayVoxAccount ? window.PayVoxAccount.set(value) : '';

    // ล้างสถานะของบัญชีเก่าก่อน — ไม่ให้รายการเก่ามาประกาศเสียงทับบัญชีใหม่
    listEpoch += 1;
    summaryEpoch += 1;
    knownIds = {};
    latestRecords = [];
    initialized = false;
    lastSummary = null;
    lastDashboardSyncAt = '';

    var listEl = document.getElementById('slipFeedList');
    if (listEl) {
      var sk = '<div class="pv-skeleton" style="height:80px"></div>';
      listEl.innerHTML = sk + sk + sk;
    }
    var totalEl = document.getElementById('todayTotalAmount');
    if (totalEl) totalEl.textContent = '฿—';
    var subEl = document.getElementById('todayTotalSub');
    if (subEl) subEl.textContent = 'รอข้อมูลจากระบบ';
    var countEl = document.getElementById('todayPassedCount');
    if (countEl) countEl.textContent = '—';
    var connectionEl = document.getElementById('dashboardConnectionState');
    if (connectionEl) connectionEl.textContent = 'กำลังโหลด';
    var lastSyncEl = document.getElementById('dashboardLastSync');
    if (lastSyncEl) lastSyncEl.textContent = 'ยังไม่มีข้อมูลที่โหลดสำเร็จ';
    var indicatorEl = document.getElementById('dashboardConnectionIndicator');
    if (indicatorEl) {
      indicatorEl.classList.remove('bg-primary-fixed', 'bg-error');
      indicatorEl.classList.add('bg-secondary-fixed');
    }

    refresh();
    return next;
  };

  /* ---------- ปุ่ม "ซิงก์ธนาคาร" ให้ดึงข้อมูลจริง ---------- */

  window.refreshSlipFeed = function () {
    if (typeof getAudioContext === 'function') getAudioContext();
    if (typeof playTone === 'function') playTone(700, 0.1, 'sine', 0.2);

    var icon = document.getElementById('syncIcon');
    if (icon) icon.classList.add('animate-spin');

    refresh().then(function (outcome) {
      if (icon) icon.classList.remove('animate-spin');
      if (outcome && outcome.errors && outcome.errors.length > 0) {
        var first = outcome.errors[0].error;
        if (typeof showToast === 'function') {
          showToast('ซิงก์ไม่สำเร็จ',
            first && first.message ? first.message : 'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', true);
        }
        return;
      }
      if (typeof playHarmonicDingDong === 'function') playHarmonicDingDong();
      if (typeof showToast === 'function') {
        showToast('ซิงก์สำเร็จ', 'ดึงรายการเงินเข้าล่าสุดจาก Google Sheets แล้ว', false);
      }
    }).catch(function (err) {
      if (icon) icon.classList.remove('animate-spin');
      if (typeof showToast === 'function') {
        showToast('ซิงก์ไม่สำเร็จ',
          err && err.message ? err.message : 'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', true);
      }
    });
  };

  /* ---------- รีเซ็ทยอดเงินรวมวันนี้ ---------- */

  var resetConfirmUntil = 0;   // ต้องกด 2 ครั้งใน 4 วินาที (กันกดพลาด)
  var resetBusy = false;

  function setResetLabel(text) {
    var btn = document.getElementById('totalResetBtn');
    if (!btn) return;
    btn.innerHTML = PayVoxIcon('arrow-counter-clockwise', 'text-xs') + '<span>' + text + '</span>';
  }

  window.resetTodayTotal = function () {
    if (resetBusy) return;

    var now = Date.now();
    if (now > resetConfirmUntil) {
      // กดครั้งแรก: ขอคอนเฟิร์ม (ไม่ใช้ confirm() เพราะ WebView ไม่รองรับ)
      resetConfirmUntil = now + 4000;
      setResetLabel('กดอีกครั้ง');
      setTimeout(function () {
        if (Date.now() >= resetConfirmUntil) setResetLabel('รีเซ็ท');
      }, 4300);
      return;
    }

    resetConfirmUntil = 0;
    resetBusy = true;
    summaryEpoch += 1;
    var epoch = summaryEpoch;
    setResetLabel('กำลังรีเซ็ท…');

    window.Api.request('resetSummary', { account: currentAccount() }).then(function (summary) {
      if (epoch !== summaryEpoch) return;
      lastSummary = summary;
      renderTodayTotal(summary);
      if (typeof showToast === 'function') {
        showToast('รีเซ็ทยอดรวมแล้ว',
          'เริ่มนับใหม่ตั้งแต่ ' + (summary.resetAtLocal || '') + ' น. (รายการเก่ายังอยู่ในรายการด้านล่าง)', false);
      }
    }).catch(function (err) {
      if (epoch !== summaryEpoch) return;
      if (typeof showToast === 'function') {
        showToast('รีเซ็ทไม่สำเร็จ', err && err.message ? err.message : 'ลองใหม่อีกครั้ง', true);
      }
      if (lastSummary) renderTodayTotal(lastSummary);
    }).then(function () {
      resetBusy = false;
      setResetLabel('รีเซ็ท');
    });
  };

  window.undoTodayTotal = function () {
    if (resetBusy) return;
    resetBusy = true;
    summaryEpoch += 1;
    var epoch = summaryEpoch;

    window.Api.request('resetSummary', { undo: true, account: currentAccount() }).then(function (summary) {
      if (epoch !== summaryEpoch) return;
      lastSummary = summary;
      renderTodayTotal(summary);
      if (typeof showToast === 'function') {
        showToast('คืนยอดรวมแล้ว', 'กลับไปนับยอดทั้งวันตามเดิม', false);
      }
    }).catch(function (err) {
      if (epoch !== summaryEpoch) return;
      if (typeof showToast === 'function') {
        showToast('คืนค่าไม่สำเร็จ', err && err.message ? err.message : 'ลองใหม่อีกครั้ง', true);
      }
    }).then(function () {
      resetBusy = false;
    });
  };

  /* ---------- เริ่มทำงาน (สคริปต์อยู่ท้าย body จึง DOM พร้อมแล้ว) ---------- */

  window.PayVoxWorkspace.require().then(function () {
    authActive = true;
    refresh();
    pollTimer = setInterval(refresh, POLL_MS);
  }).catch(function () {
    // workspace.js redirects unauthenticated visitors to the PIN entry page.
  });

  window.PayVoxWorkspace.onChange(function (next) {
    if (next.status === 'authenticated') {
      authActive = true;
      return;
    }
    authActive = false;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  });

  // ซิงก์อัตโนมัติเมื่อกลับเข้าหน้า / เน็ตกลับมา / สลับแอปกลับมา (ไม่ต้องกดปุ่ม)
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && authActive) refresh();
  });
  window.addEventListener('online', function () { if (authActive) refresh(); });
  window.addEventListener('focus', function () { if (authActive) refresh(); });
  window.addEventListener('pageshow', function (e) {
    if (e && e.persisted && authActive) refresh();
  });
})();
