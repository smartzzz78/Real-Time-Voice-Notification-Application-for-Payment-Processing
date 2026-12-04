(function () {
  'use strict';

  function getApiUrl() {
    var url = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
    if (!url || url.indexOf('PASTE_') === 0) {
      throw new Error('ยังไม่ได้ตั้งค่า API_URL ใน docs/js/config.js');
    }
    return url;
  }

  function isHosted() {
    return window.PAYVOX_APPS_SCRIPT_HOSTED === true &&
      window.google && window.google.script && window.google.script.run;
  }

  function bridgeRequest(action, payload, params) {
    return new Promise(function (resolve, reject) {
      var runner = window.google.script.run
        .withSuccessHandler(function (json) {
          if (!json || !json.ok) {
            var error = new Error((json && json.error) || 'เกิดข้อผิดพลาดไม่ทราบสาเหตุ');
            error.code = (json && json.code) || 'API_ERROR';
            reject(error);
            return;
          }
          resolve(json.data);
        })
        .withFailureHandler(function (error) {
          var failure = new Error(error && error.message ? error.message : String(error));
          failure.code = 'API_ERROR';
          reject(failure);
        });
      runner.clientRequest(action, payload || {}, params || {});
    });
  }

  async function rawRequest(action, payload, params) {
    if (isHosted()) return bridgeRequest(action, payload, params);

    var url = getApiUrl();
    var res;

    // query string สำหรับ action แบบ GET (เช่น account = รหัสบัญชี/PromptPay)
    var query = '';
    if (params) {
      Object.keys(params).forEach(function (key) {
        var value = params[key];
        if (value === undefined || value === null || value === '') return;
        query += '&' + encodeURIComponent(key) + '=' + encodeURIComponent(value);
      });
    }

    if (payload) {
      // ใช้ text/plain เพื่อเลี่ยง CORS preflight (Apps Script ไม่รองรับ OPTIONS)
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        credentials: 'include',
        body: JSON.stringify({ action: action, payload: payload })
      });
    } else {
      res = await fetch(url + '?action=' + encodeURIComponent(action) + query, {
        credentials: 'include'
      });
    }

    if (!res.ok) {
      throw new Error('HTTP ' + res.status + ' ' + res.statusText);
    }

    var json = await res.json();
    if (!json.ok) {
      var error = new Error(json.error || 'เกิดข้อผิดพลาดไม่ทราบสาเหตุ');
      error.code = json.code || (String(json.error || '').indexOf('AUTH_REQUIRED') === 0 ? 'AUTH_REQUIRED' : 'API_ERROR');
      throw error;
    }
    return json.data;
  }

  async function request(action, payload, params) {
    if (action !== 'bootstrap' && window.PayVoxAuth && window.PayVoxAuth.ready) {
      if (!window.PayVoxAuth.isAuthenticated()) {
        var authError = new Error('AUTH_REQUIRED: กรุณาเข้าสู่ระบบด้วย Google ก่อนใช้งาน PayVox');
        authError.code = 'AUTH_REQUIRED';
        throw authError;
      }
      await window.PayVoxAuth.ready;
      if (!window.PayVoxAuth.isAuthenticated()) {
        var sessionError = new Error('AUTH_REQUIRED: กรุณาเข้าสู่ระบบด้วย Google ก่อนใช้งาน PayVox');
        sessionError.code = 'AUTH_REQUIRED';
        throw sessionError;
      }
    }
    return rawRequest(action, payload, params);
  }

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result);
        resolve(result.split(',')[1] || '');
      };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(file);
    });
  }

  window.Api = { request: request, rawRequest: rawRequest, fileToBase64: fileToBase64 };
})();
