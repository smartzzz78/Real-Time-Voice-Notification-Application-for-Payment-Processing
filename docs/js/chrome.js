/**
 * chrome.js — ตัวสร้าง header, nav และfooter ร่วมของ PayVox
 *
 * ใช้คู่กับ js/icons.js?v=1 (ต้องโหลดก่อนไฟล์นี้) และ css/payvox.css?v=16
 * ทุกหน้าเรียก PayVoxChrome.mount({ title, active, showSound }) หลังมี
 * element ที่มี data-pv-chrome="header|nav|footer" ใน DOM แล้ว
 */
(function () {
  'use strict';

  var SECURITY_URL = 'https://github.com/smartzzz78/Real-Time-Voice-Notification-Application-for-Payment-Processing/blob/main/SECURITY.md';
  var README_URL = 'https://github.com/smartzzz78/Real-Time-Voice-Notification-Application-for-Payment-Processing/blob/main/README.md';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pageUrl(page, query) {
    if (window.PAYVOX_APPS_SCRIPT_HOSTED === true) {
      return window.PayVoxWorkspace.pageUrl(page, query);
    }
    return page === 'index' ? 'index.html' : page + '.html' + (query || '');
  }

  function renderHeader(options) {
    var soundButton = options.showSound === false ? '' :
      '<button aria-label="ทดสอบเสียงเตือน" class="pv-icon-btn" onclick="triggerTestChime()" type="button">' +
        window.PayVoxIcon('speaker-high', 'text-xl') +
      '</button>';

    return '<header class="pv-header pt-safe"><div class="pv-header-inner">' +
      '<div class="pv-brand"><div class="pv-brand-text"><div class="pv-brand-row">' +
        '<span class="pv-brand-title">PayVox</span>' +
        '<span class="pv-online"><span class="pv-dot"></span>ออนไลน์</span>' +
      '</div><span class="pv-brand-sub">' + escapeHtml(options.title) + '</span></div></div>' +
        '<div class="pv-header-actions">' + soundButton +
        '<div aria-live="polite" class="pv-auth-status" id="pv-auth-status">' +
          '<span>พื้นที่ข้อมูลปลอดภัย</span>' +
          '<button type="button" class="pv-auth-action" aria-label="ออกจากพื้นที่ข้อมูล" ' +
            'onclick="PayVoxWorkspace.signOut();window.top.location.href=PayVoxWorkspace.pageUrl(\'login\')">ออก</button>' +
        '</div></div>' +
      '</div></header>';
  }

  function renderNav(active) {
    var slipLink = active === 'slip'
      ? '<a aria-current="page" class="pv-nav-item active" data-pv-nav="slip" target="_top" href="' + pageUrl('index') + '">' +
          window.PayVoxIcon('shield-check', 'text-xl') + '<span>ตรวจสลิป &amp; เงินเข้า</span></a>'
      : '<a class="pv-nav-item" data-pv-nav="slip" target="_top" href="' + pageUrl('index') + '">' +
          window.PayVoxIcon('shield-check', 'text-xl') + '<span>ตรวจสลิป &amp; เงินเข้า</span></a>';

    var qrLink = active === 'qr'
      ? '<a aria-current="page" class="pv-nav-item active" data-pv-nav="qr" target="_top" href="' + pageUrl('qr', '?v=8') + '">' +
          window.PayVoxIcon('qr-code', 'text-xl') + '<span>QR</span></a>'
      : '<a class="pv-nav-item" data-pv-nav="qr" target="_top" href="' + pageUrl('qr', '?v=8') + '">' +
          window.PayVoxIcon('qr-code', 'text-xl') + '<span>QR</span></a>';

    return '<nav class="pv-nav pb-safe"><div class="pv-nav-grid">' + slipLink + qrLink + '</div></nav>';
  }

  function renderFooter() {
    return '<footer class="pv-footer" style="display:flex;justify-content:center;gap:16px;flex-wrap:wrap;' +
      'padding:12px 16px calc(76px + env(safe-area-inset-bottom, 0px));background:var(--pv-surface-lowest);' +
      'border-top:1px solid var(--pv-outline-variant);color:var(--pv-on-surface-variant);font-size:12px">' +
      '<a href="' + SECURITY_URL + '" style="color:var(--pv-primary);text-decoration:none">นโยบายความปลอดภัย</a>' +
      '<a href="' + README_URL + '" style="color:var(--pv-primary);text-decoration:none">เอกสารโปรเจกต์</a>' +
    '</footer>';
  }

  function renderSlot(name, html) {
    var slots = document.querySelectorAll('[data-pv-chrome="' + name + '"]');
    for (var i = 0; i < slots.length; i += 1) {
      slots[i].innerHTML = html;
    }
  }

  window.PayVoxChrome = {
    mount: function mount(options) {
      var settings = options || {};
      renderSlot('header', renderHeader(settings));
      renderSlot('nav', renderNav(settings.active));
      renderSlot('footer', renderFooter());
    }
  };
})();
