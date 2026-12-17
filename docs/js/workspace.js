(function () {
  'use strict';
  var TOKEN_KEY = 'payvoxWorkspaceSession';
  var ID_KEY = 'payvoxWorkspaceId';
  var hosted = window.PAYVOX_APPS_SCRIPT_HOSTED === true;
  var params = new URLSearchParams(window.location.search);
  var page = window.PAYVOX_HOSTED_PAGE || params.get('page') || (/qr\.html$/.test(location.pathname) ? 'qr' :
    /money-in\.html$/.test(location.pathname) ? 'money-in' :
      /index\.html$/.test(location.pathname) ? 'index' : 'login');
  if (hosted && page !== 'login') document.documentElement.classList.add('pv-workspace-checking');

  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function isAuthenticated() { return hosted && !!getToken(); }
  function hostedPageUrl(page, query) {
    var apiUrl = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
    var suffix = query ? '&' + String(query).replace(/^[?&]/, '') : '';
    return apiUrl + '?page=' + encodeURIComponent(page) + suffix;
  }
  function redirectToLogin() {
    if (!hosted || page !== 'login') location.replace(hostedPageUrl('login'));
  }
  function signOut() {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(ID_KEY);
    } catch (e) {}
  }
  function open(workspaceId, pin) {
    return window.Api.rawRequest('openWorkspace', { workspaceId: workspaceId, pin: pin }).then(function (result) {
      sessionStorage.setItem(TOKEN_KEY, result.sessionToken);
      sessionStorage.setItem(ID_KEY, result.workspaceId);
      if (window.PayVoxAccount) window.PayVoxAccount.set(result.workspaceId);
      return result;
    });
  }

  if (!hosted) {
    var apiUrl = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
    if (apiUrl && apiUrl.indexOf('PASTE_') !== 0) {
      location.replace(apiUrl + '?page=' + encodeURIComponent(page));
    }
  } else if (page !== 'login' && !getToken()) {
    location.replace(hostedPageUrl('login'));
  }

  window.PayVoxWorkspace = {
    open: open,
    getToken: getToken,
    isAuthenticated: isAuthenticated,
    signOut: signOut,
    redirectToLogin: redirectToLogin,
    pageUrl: hostedPageUrl,
    workspaceId: function () {
      try { return sessionStorage.getItem(ID_KEY) || ''; } catch (e) { return ''; }
    },
    require: function () {
      if (!isAuthenticated()) {
        redirectToLogin();
        return Promise.reject(new Error('SESSION_REQUIRED'));
      }
      return window.Api.rawRequest('session').then(function () {
        document.documentElement.classList.remove('pv-workspace-checking');
        if (window.PayVoxAccount && window.PayVoxWorkspace.workspaceId()) {
          window.PayVoxAccount.set(window.PayVoxWorkspace.workspaceId());
        }
        return true;
      }).catch(function (error) {
        signOut();
        redirectToLogin();
        throw error;
      });
    },
    onChange: function (callback) {
      if (typeof callback === 'function') callback({ status: isAuthenticated() ? 'authenticated' : 'unauthenticated' });
      return function () {};
    }
  };
})();
