var ALLOWED_HOSTED_PAGES = {
  login: 'login.html',
  index: 'index.html',
  qr: 'qr.html',
  'money-in': 'money-in.html'
};

var HOSTED_FRONTEND_BASE = 'https://smartzzz78.github.io/Real-Time-Voice-Notification-Application-for-Payment-Processing/';
var HOSTED_FRONTEND_VERSION = 'v1';

function getHostedPage_(page) {
  var name = String(page || 'index');
  if (!ALLOWED_HOSTED_PAGES[name]) {
    return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><title>ไม่พบหน้า</title><h1>ไม่พบหน้า</h1>')
      .setTitle('PayVox');
  }

  var cache = CacheService.getScriptCache();
  var key = 'payvox-hosted-' + HOSTED_FRONTEND_VERSION + '-' + name;
  var html = cache.get(key);
  if (!html) {
    var source = HOSTED_FRONTEND_BASE + ALLOWED_HOSTED_PAGES[name];
    html = UrlFetchApp.fetch(source, { muteHttpExceptions: true }).getContentText();
    if (!html || html.indexOf('<html') < 0) {
      throw new Error('ไม่สามารถโหลดหน้า PayVox ได้');
    }
    html = rewriteHostedHtml_(html, name, HOSTED_FRONTEND_BASE);
    cache.put(key, html, 300);
  }

  return HtmlService.createHtmlOutput(html)
    .setTitle('PayVox')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function rewriteHostedHtml_(html, page, assetBase) {
  var base = assetBase.replace(/\/+$/, '/') ;
  var output = String(html)
    .replace(/href=["'](?:index\.html)([^"']*)["']/gi, 'href="?page=index$1"')
    .replace(/href=["'](?:qr\.html)([^"']*)["']/gi, 'href="?page=qr$1"')
    .replace(/href=["'](?:money-in\.html)([^"']*)["']/gi, 'href="?page=money-in$1"')
    .replace(/(\b(?:src|href)=["'])((?!https?:|\/\/|#|data:|mailto:|javascript:|\?page=)[^"']+)/gi,
      '$1' + base + '$2')
    .replace(/(content=["'])(icons\/[^"']+)/gi, '$1' + base + '$2');

  var marker = '<script>window.PAYVOX_APPS_SCRIPT_HOSTED=true;</script>';
  return output.indexOf('</head>') >= 0
    ? output.replace('</head>', marker + '</head>')
    : marker + output;
}
