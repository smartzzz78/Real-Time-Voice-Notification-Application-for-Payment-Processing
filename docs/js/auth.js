/**
 * PayVox Google session gate.
 * Session state stays in memory; no OAuth token is persisted in browser storage.
 */
(function () {
  'use strict';

  var state = { status: 'loading', session: null, error: null };
  var generation = 0;
  var listeners = [];

  function mountAuthGate() {
    var existing = document.getElementById('pv-auth-gate');
    if (existing) return existing;

    var navSlot = document.querySelector('[data-pv-chrome="nav"]');
    if (!navSlot || !navSlot.parentNode) return null;

    var gate = document.createElement('section');
    gate.id = 'pv-auth-gate';
    gate.className = 'pv-auth-gate';
    gate.setAttribute('role', 'region');
    gate.setAttribute('aria-labelledby', 'pv-auth-gate-title');

    var card = document.createElement('div');
    card.className = 'pv-auth-gate-card';

    var eyebrow = document.createElement('p');
    eyebrow.className = 'pv-auth-gate-eyebrow';
    eyebrow.textContent = 'ยินดีต้อนรับสู่ PayVox';

    var heading = document.createElement('h1');
    heading.id = 'pv-auth-gate-title';
    heading.className = 'pv-auth-gate-title';
    heading.textContent = 'เข้าสู่ระบบเพื่อใช้งาน';

    var message = document.createElement('p');
    message.id = 'pv-auth-gate-message';
    message.className = 'pv-auth-gate-message';
    message.setAttribute('aria-live', 'polite');
    message.textContent = 'ข้อมูลในหน้านี้จะแสดงหลังจากเข้าสู่ระบบด้วย Google';

    var signIn = document.createElement('button');
    signIn.className = 'pv-auth-gate-signin';
    signIn.type = 'button';
    signIn.setAttribute('aria-label', 'เข้าสู่ระบบด้วยบัญชี Google');
    signIn.textContent = 'เข้าสู่ระบบด้วย Google';
    signIn.addEventListener('click', function () {
      window.PayVoxAuth.signIn();
    });

    var retry = document.createElement('button');
    retry.id = 'pv-auth-gate-retry';
    retry.className = 'pv-auth-gate-retry';
    retry.type = 'button';
    retry.textContent = 'ลองตรวจสอบอีกครั้ง';
    retry.hidden = true;
    retry.addEventListener('click', function () {
      window.PayVoxAuth.bootstrap().catch(function () {});
    });

    card.appendChild(eyebrow);
    card.appendChild(heading);
    card.appendChild(message);
    card.appendChild(signIn);
    card.appendChild(retry);
    gate.appendChild(card);
    navSlot.parentNode.insertBefore(gate, navSlot);
    return gate;
  }

  function setStatus(next) {
    state = next;
    document.documentElement.classList.toggle('pv-auth-pending', next.status === 'loading');
    document.documentElement.classList.toggle('pv-authenticated', next.status === 'authenticated');
    document.documentElement.classList.toggle('pv-auth-required', next.status === 'unauthenticated' || next.status === 'error');

    var gateMessage = document.getElementById('pv-auth-gate-message');
    var gateRetry = document.getElementById('pv-auth-gate-retry');
    if (gateMessage) {
      if (next.status === 'error') {
        gateMessage.textContent = 'เชื่อมต่อบริการไม่ได้ โปรดลองตรวจสอบอีกครั้ง';
      } else if (next.status === 'loading') {
        gateMessage.textContent = 'กำลังตรวจสอบบัญชี Google';
      } else {
        gateMessage.textContent = 'ข้อมูลในหน้านี้จะแสดงหลังจากเข้าสู่ระบบด้วย Google';
      }
    }
    if (gateRetry) gateRetry.hidden = next.status !== 'error';

    var el = document.getElementById('pv-auth-status');
    if (el) {
      if (next.status === 'authenticated') {
        el.innerHTML = '<span class="pv-auth-email">' + escapeHtml(next.session.email) + '</span>' +
          '<button type="button" class="pv-auth-action" onclick="PayVoxAuth.signOut()">ออกจากระบบ</button>';
      } else if (next.status === 'loading') {
        el.innerHTML = '<span>กำลังตรวจสอบ Google account…</span>';
      } else {
        el.innerHTML = '<span>ต้องเข้าสู่ระบบก่อนใช้งาน</span>' +
          '<button type="button" class="pv-auth-action" onclick="PayVoxAuth.signIn()">เข้าสู่ระบบด้วย Google</button>';
      }
    }
    listeners.slice().forEach(function (listener) { listener(state); });
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function bootstrapRequest() {
    var requestGeneration = ++generation;
    setStatus({ status: 'loading', session: null, error: null });
    return window.Api.rawRequest('bootstrap').then(function (session) {
      if (requestGeneration !== generation) return null;
      setStatus({ status: 'authenticated', session: session, error: null });
      return session;
    }).catch(function (error) {
      if (requestGeneration !== generation) return null;
      var failure = error || new Error('ไม่สามารถตรวจสอบบัญชีได้');
      if (!failure.code) failure.code = 'API_ERROR';
      setStatus({
        status: failure.code === 'AUTH_REQUIRED' ? 'unauthenticated' : 'error',
        session: null,
        error: failure
      });
      throw failure;
    });
  }

  mountAuthGate();
  var ready = bootstrapRequest();

  window.PayVoxAuth = {
    ready: ready,
    bootstrap: function bootstrap() {
      ready = bootstrapRequest();
      window.PayVoxAuth.ready = ready;
      return ready;
    },
    require: function require() {
      if (!window.PayVoxAuth.isAuthenticated() && state.status !== 'loading') {
        var authError = new Error('AUTH_REQUIRED: กรุณาเข้าสู่ระบบด้วย Google ก่อนใช้งาน PayVox');
        authError.code = 'AUTH_REQUIRED';
        return Promise.reject(authError);
      }
      return ready.then(function () { return true; });
    },
    isAuthenticated: function isAuthenticated() {
      return state.status === 'authenticated';
    },
    signIn: function signIn() {
      var url = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
      if (url) {
        // Hosted HtmlService pages still open the web-app authorization route
        // in a new tab; focus then retries the in-memory bridge session.
        if (window.PAYVOX_APPS_SCRIPT_HOSTED === true) {
          window.open(url + '?action=bootstrap', '_blank', 'noopener');
          return;
        }
        window.open(url + '?action=bootstrap', '_blank', 'noopener');
      }
    },
    signOut: function signOut() {
      generation += 1;
      state = { status: 'unauthenticated', session: null, error: null };
      setStatus(state);
    },
    onChange: function onChange(listener) {
      if (typeof listener === 'function') listeners.push(listener);
      return function () {
        listeners = listeners.filter(function (item) { return item !== listener; });
      };
    }
  };

  window.addEventListener('focus', function () {
    if (!window.PayVoxAuth.isAuthenticated()) {
      window.PayVoxAuth.bootstrap().catch(function () {});
    }
  });
})();
