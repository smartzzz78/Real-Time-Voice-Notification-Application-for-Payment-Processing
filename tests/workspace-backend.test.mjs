import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync('backend/Code.gs', 'utf8');
const auth = readFileSync('backend/Auth.gs', 'utf8');
const workspaceAuth = readFileSync('backend/WorkspaceAuth.gs', 'utf8');
const sheets = readFileSync('backend/Sheets.gs', 'utf8');
const drive = readFileSync('backend/Drive.gs', 'utf8');
const notify = readFileSync('backend/Notify.gs', 'utf8');
const indexPage = readFileSync('docs/index.html', 'utf8');
const appScript = readFileSync('docs/js/app.js', 'utf8');
const manifest = JSON.parse(readFileSync('backend/appsscript.json', 'utf8'));

function apiRuntime() {
  const calls = [];
  const context = {
    ScriptApp: { AuthMode: { FULL: 'FULL' }, requireAllScopes() {} },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(content) { return { getContent: () => content, setMimeType() { return this; } }; }
    },
    GET_ACTIONS: { ping: true, bootstrap: true, session: true, list: true, summary: true, listProducts: true, getFileData: true },
    POST_ACTIONS: { openWorkspace: true, create: true, upload: true, notify: true, resetSummary: true, saveProduct: true, deleteProduct: true },
    requireWorkspaceSession_(token) {
      if (token !== 'valid-session') throw Object.assign(new Error('SESSION_REQUIRED'), { code: 'SESSION_REQUIRED' });
      return 'digest-a';
    },
    withWorkspace_(digest, callback) {
      calls.push(['workspace', digest]);
      return callback();
    },
    openWorkspace_(id, pin) { calls.push(['open', id, pin]); return { sessionToken: 'new-session' }; },
    dispatchAction_(name, payload) { calls.push(['dispatch', name, payload]); return { action: name }; },
    console
  };
  vm.runInNewContext(code, context);
  context.dispatchAction_ = function (name, payload) {
    calls.push(['dispatch', name, payload]);
    return { action: name };
  };
  return { context, calls };
}

function bodyOf(source, name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`function ${nextName}(`, start + 1);
  assert.notEqual(start, -1, `${name} should exist`);
  assert.notEqual(end, -1, `${nextName} should follow ${name}`);
  return source.slice(start, end);
}

function listRecordsRuntime(rows) {
  const reads = [];
  const sheet = {
    getLastRow: () => rows.length + 1,
    getRange(startRow, startColumn, rowCount, columnCount) {
      reads.push([startRow, rowCount]);
      return {
        getValues: () => rows.slice(startRow - 2, startRow - 2 + rowCount)
          .map((row) => row.slice(startColumn - 1, startColumn - 1 + columnCount))
      };
    }
  };
  const context = {
    console,
    Date,
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
    getWorkspaceResource_: () => ({ workspaceDigest: 'test-workspace' }),
    workspaceDigest_: (value) => `hash-${value || 'default'}`
  };
  vm.runInNewContext(sheets, context);
  context.getSheet_ = () => sheet;
  return { context, reads };
}

function summaryRuntime(rows) {
  const reads = [];
  const cacheEntries = new Map();
  const properties = new Map();
  let now = 1000;
  let workspaceDigest = 'workspace-a';
  let dateKey = '2026-12-21';
  const propertyStore = {
    getProperty: (key) => properties.get(key) || null,
    setProperty: (key, value) => { properties.set(key, String(value)); },
    deleteProperty: (key) => properties.delete(key),
    getKeys: () => [...properties.keys()]
  };
  const sheet = {
    getLastRow: () => rows.length + 1,
    appendRow(row) { rows.push(row); },
    getRange(startRow, startColumn, rowCount, columnCount) {
      reads.push([startRow, rowCount]);
      return {
        getValues: () => rows.slice(startRow - 2, startRow - 2 + rowCount)
          .map((row) => row.slice(startColumn - 1, startColumn - 1 + columnCount))
      };
    }
  };
  const cache = {
    get(key) {
      const entry = cacheEntries.get(key);
      if (!entry || entry.expires <= now) {
        cacheEntries.delete(key);
        return null;
      }
      return entry.value;
    },
    put(key, value, ttl) {
      cacheEntries.set(key, { value: String(value), expires: now + ttl * 1000 });
    },
    remove(key) { cacheEntries.delete(key); }
  };
  const context = {
    console,
    Date,
    CacheService: { getScriptCache: () => cache },
    PropertiesService: { getScriptProperties: () => propertyStore },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock() {} })
    },
    Session: { getScriptTimeZone: () => 'Asia/Bangkok' },
    Utilities: {
      formatDate(_date, _timezone, format) { return format === 'yyyy-MM-dd' ? dateKey : '00:00'; },
      parseDate() { return new Date(`${dateKey}T00:00:00.000Z`); }
    }
  };
  vm.runInNewContext(sheets, context);
  context.getSheet_ = () => sheet;
  context.getWorkspaceResource_ = () => ({ workspaceDigest });
  context.workspaceDigest_ = (value) => `hash-${value || 'default'}`;
  return {
    context,
    reads,
    cacheEntries,
    setWorkspace(digest) { workspaceDigest = digest; },
    setDate(value) { dateKey = value; },
    advanceTime(ms) { now += ms; }
  };
}

function resetRuntime() {
  const properties = new Map();
  let workspaceDigest = 'digest-a';
  let lockAvailable = true;
  const propertyStore = {
    getProperty: (key) => properties.get(key) || null,
    setProperty: (key, value) => { properties.set(key, String(value)); },
    deleteProperty: (key) => properties.delete(key),
    getKeys: () => [...properties.keys()]
  };
  const context = {
    PropertiesService: { getScriptProperties: () => propertyStore },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
    Session: { getScriptTimeZone: () => 'Asia/Bangkok' },
    Utilities: { formatDate: () => '2026-12-21' },
    LockService: {
      getScriptLock: () => ({
        tryLock(timeout) { assert.equal(timeout, 10000); return lockAvailable; },
        releaseLock() {}
      })
    }
  };
  vm.runInNewContext(sheets, context);
  context.getWorkspaceResource_ = () => ({ workspaceDigest });
  context.workspaceDigest_ = (value) => `hash-${value || 'default'}`;
  context.summarizeRecords_ = (account) => ({ account, resetAt: context.getTotalResetAt_(account) });
  return {
    context,
    properties,
    setWorkspace(digest) { workspaceDigest = digest; },
    setLockAvailable(value) { lockAvailable = value; }
  };
}

test('client bridge permits workspace opening but guards every data action', () => {
  const bridge = bodyOf(code, 'clientRequest', 'dispatchAction_');
  assert.match(bridge, /name\s*===\s*['"]openWorkspace['"]/);
  assert.match(bridge, /requireWorkspaceSession_\s*\(\s*sessionToken\s*\)/);
  assert.match(bridge, /withWorkspace_\s*\(\s*workspaceDigest/);
  assert.match(bridge, /dispatchAction_/);
  assert.match(code, /case 'getFileData'/);
});

test('client bridge runtime rejects protected reads without a session and scopes valid requests', () => {
  const runtime = apiRuntime();
  const denied = runtime.context.clientRequest('list', {}, { limit: 1 }, '');
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'SESSION_REQUIRED');
  assert.equal(runtime.calls.length, 0);

  const allowed = runtime.context.clientRequest('list', {}, { limit: 1 }, 'valid-session');
  assert.equal(allowed.ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(runtime.calls)), [
    ['workspace', 'digest-a'],
    ['dispatch', 'list', {}]
  ]);
});

test('direct Apps Script entrypoint allows workspace login and enrolled device notifications anonymously', () => {
  const runtime = apiRuntime();
  function request(method, action, extras = {}) {
    const result = runtime.context.handleRequest_({
      parameter: Object.assign({ action }, extras.parameter || {}),
      postData: method === 'POST' ? { contents: JSON.stringify({ action, payload: extras.payload || {}, sessionToken: extras.sessionToken || '' }) } : null
    }, method);
    return JSON.parse(result.getContent());
  }
  const denied = request('GET', 'list');
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'SESSION_REQUIRED');
  const opened = request('POST', 'openWorkspace', { payload: { workspaceId: '0812345678', pin: '87654321' } });
  assert.equal(opened.ok, true);
  assert.equal(runtime.calls.some((call) => call[0] === 'open'), true);
  const notified = request('POST', 'notify', {
    payload: {
      deviceId: 'device-a',
      timestamp: Date.now(),
      nonce: 'nonce-a',
      signature: 'signature-a'
    }
  });
  assert.equal(notified.ok, true);
  assert.equal(runtime.calls.some((call) => call[0] === 'dispatch' && call[1] === 'notify'), true);
});

test('notify enrollment and replay protections are present in the backend contract', () => {
  assert.match(code, /createNotifyEnrollment/);
  assert.match(code, /enrollNotifyDevice/);
  assert.match(notify, /timestamp/);
  assert.match(notify, /nonce/);
  assert.match(notify, /HMAC|computeHmacSha256Signature/);
  assert.match(notify, /replay|nonce/i);
  assert.doesNotMatch(notify, /payload\.token/);
});

test('owner provisioning is private and is not routed through the browser bridge', () => {
  assert.match(workspaceAuth, /function provisionWorkspace_\(/);
  assert.match(workspaceAuth, /function provisionWorkspace_[\s\S]*?createWorkspaceMetadata_/);
  assert.doesNotMatch(code, /case ['"]provisionWorkspace/);
});

test('direct API rejects protected actions without a workspace session', () => {
  const handler = bodyOf(code, 'handleRequest_', 'jsonResponse_');
  assert.match(handler, /action\s*===\s*['"]notify['"]/);
  assert.match(handler, /requireWorkspaceSession_/);
  assert.match(handler, /withWorkspace_/);
  assert.doesNotMatch(handler, /requireAuthenticatedUser_/);
});

test('all spreadsheet and reset data resolve under the active workspace', () => {
  assert.match(auth, /function getUserResource_\(\)\s*\{\s*return getWorkspaceResource_\(\);/);
  assert.match(sheets, /PropertiesService\.getScriptProperties\(\)/);
  assert.match(sheets, /workspaceDigest/);
  assert.doesNotMatch(sheets, /getUserProperties/);
});

test('transaction feed scans newest batches only and preserves row IDs and order', () => {
  const rows = Array.from({ length: 1000 }, (_, index) => [
    `other-${index + 2}`, '', '', '', 1, '', '', '', '2026-12-01T00:00:00.000Z', '0999999999'
  ]);
  rows[10] = ['older', '', '', '', 2, '', '', '', '2026-12-01T00:00:00.000Z', '0812345678'];
  rows[998] = ['latest-1000', '', '', '', 3, '', '', '', '2026-12-02T00:00:00.000Z', '0812345678'];
  rows[999] = ['', 'ref-new', 'Buyer', 'Bank', 4, 'note', '', '', '2026-12-03T00:00:00.000Z', '0812345678'];
  const runtime = listRecordsRuntime(rows);

  const records = runtime.context.listRecords_('2', '081-234-5678');

  assert.deepEqual(JSON.parse(JSON.stringify(records.map((record) => record.id))), [
    'manual-1001-ref-new|Buyer|Bank|4|note|2026-12-03T00:00:00.000Z',
    'latest-1000'
  ]);
  assert.deepEqual(runtime.reads, [[502, 500]]);
});

test('transaction feed returns no results for an empty sheet without a zero-row range', () => {
  const runtime = listRecordsRuntime([]);
  assert.deepEqual(JSON.parse(JSON.stringify(runtime.context.listRecords_('100', ''))), []);
  assert.deepEqual(runtime.reads, []);
});

test('transaction feed exhausts older batches when account matches are below the limit', () => {
  const rows = Array.from({ length: 1001 }, (_, index) => [
    `other-${index}`, '', '', '', 1, '', '', '', '2026-12-01T00:00:00.000Z', '0999999999'
  ]);
  rows[0] = ['old-match', '', '', '', 2, '', '', '', '2026-12-01T00:00:00.000Z', '0812345678'];
  rows[1000] = ['new-match', '', '', '', 3, '', '', '', '2026-12-02T00:00:00.000Z', '0812345678'];
  const runtime = listRecordsRuntime(rows);

  const records = runtime.context.listRecords_('10', '0812345678');

  assert.deepEqual(JSON.parse(JSON.stringify(records.map((record) => record.id))), ['new-match', 'old-match']);
  assert.deepEqual(runtime.reads, [[503, 500], [3, 500], [2, 1]]);
});

test('summary includes matching transactions beyond the first feed batch', () => {
  const rows = Array.from({ length: 1001 }, (_, index) => [
    `row-${index + 2}`, '', '', '', 1, '', '', '', '2026-12-01T00:00:00.000Z', '0812345678'
  ]);
  const runtime = listRecordsRuntime(rows);
  runtime.context.Session = { getScriptTimeZone: () => 'UTC' };
  runtime.context.Utilities = {
    formatDate: (date, timezone, format) => format === 'yyyy-MM-dd' ? '2026-12-17' : '00:00',
    parseDate: () => new Date('2026-12-17T00:00:00.000Z')
  };
  runtime.context.getTotalResetAt_ = () => null;

  const summary = runtime.context.summarizeRecords_('0812345678');

  assert.equal(summary.totalCount, 1001);
  assert.equal(summary.totalAmount, 1001);
  assert.deepEqual(runtime.reads, [[2, 1001]]);
});

test('summary cache reuses the same workspace account result for 30 seconds', () => {
  const runtime = summaryRuntime([
    ['row-2', '', '', '', 1, '', '', '', '2026-12-21T10:00:00.000Z', '0812345678']
  ]);
  const first = runtime.context.summarizeRecords_('0812345678');
  const second = runtime.context.summarizeRecords_('0812345678');
  runtime.advanceTime(29_999);
  const third = runtime.context.summarizeRecords_('0812345678');
  runtime.advanceTime(1);
  const fourth = runtime.context.summarizeRecords_('0812345678');

  assert.equal(first.totalAmount, 1);
  assert.equal(second.totalAmount, 1);
  assert.equal(third.totalAmount, 1);
  assert.equal(fourth.totalAmount, 1);
  assert.deepEqual(runtime.reads, [[2, 1], [2, 1]]);
  assert.equal([...runtime.cacheEntries.values()][0].expires > 0, true);
});

test('summary cache separates workspaces accounts and Bangkok dates', () => {
  const runtime = summaryRuntime([
    ['row-2', '', '', '', 1, '', '', '', '2026-12-21T10:00:00.000Z', '0812345678']
  ]);
  runtime.context.summarizeRecords_('0812345678');
  runtime.context.summarizeRecords_('0812345678');
  runtime.setWorkspace('workspace-b');
  runtime.context.summarizeRecords_('0812345678');
  runtime.setWorkspace('workspace-a');
  runtime.context.summarizeRecords_('0899999999');
  runtime.setDate('2026-12-22');
  runtime.context.summarizeRecords_('0812345678');

  assert.deepEqual(runtime.reads, [[2, 1], [2, 1], [2, 1], [2, 1]]);
  assert.equal([...runtime.cacheEntries.keys()].some((key) => key.includes('hash-0812345678')), true);
});

test('record writes and reset actions invalidate the affected account summary', () => {
  const runtime = summaryRuntime([
    ['row-2', '', '', '', 1, '', '', '', '2026-12-21T10:00:00.000Z', '0812345678']
  ]);
  runtime.context.summarizeRecords_('0812345678');
  runtime.context.summarizeRecords_('0812345678');
  assert.equal(runtime.reads.length, 1);

  runtime.context.createRecord_({ amount: 2, account: '0812345678' });
  const afterWrite = runtime.context.summarizeRecords_('0812345678');
  assert.equal(afterWrite.totalAmount, 3);
  assert.equal(runtime.reads.length, 2);

  const afterReset = runtime.context.resetSummary_({}, '0812345678');
  assert.equal(afterReset.resetActive, true);
  assert.equal(runtime.reads.length, 3);

  const afterUndo = runtime.context.resetSummary_({ undo: true }, '0812345678');
  assert.equal(afterUndo.resetActive, false);
  assert.equal(runtime.reads.length, 4);
});

test('reset summary caps distinct reset keys at 20 per workspace', () => {
  const runtime = resetRuntime();
  runtime.setWorkspace('digest-b');
  for (let i = 0; i < 25; i += 1) {
    runtime.properties.set(`TOTAL_RESET_AT_digest-b_account-${i}`, '2026-12-18T00:00:00.000Z');
  }
  runtime.setWorkspace('digest-a');

  for (let i = 0; i < 20; i += 1) {
    runtime.context.resetSummary_({}, `account-${i}`);
  }
  assert.throws(() => runtime.context.resetSummary_({}, 'account-over-limit'), /RESET_LIMIT/);

  assert.equal(runtime.properties.size, 45);
  assert.equal(runtime.properties.has('TOTAL_RESET_AT_digest-a_account-over-limit'), false);
});

test('reset summary permits updating and undoing existing reset keys at capacity', () => {
  const runtime = resetRuntime();
  for (let i = 0; i < 20; i += 1) {
    runtime.properties.set(`TOTAL_RESET_AT_digest-a_ACCOUNT${i}`, '2026-12-18T00:00:00.000Z');
  }

  runtime.context.resetSummary_({}, 'account0');
  assert.notEqual(runtime.properties.get('TOTAL_RESET_AT_digest-a_ACCOUNT0'), '2026-12-18T00:00:00.000Z');

  runtime.context.resetSummary_({ undo: true }, 'account0');
  assert.equal(runtime.properties.has('TOTAL_RESET_AT_digest-a_ACCOUNT0'), false);
  assert.equal(runtime.properties.size, 19);
});

test('reset summary does not write when the script lock is unavailable', () => {
  const runtime = resetRuntime();
  runtime.properties.set('TOTAL_RESET_AT_digest-a_existing', '2026-12-18T00:00:00.000Z');
  runtime.setLockAvailable(false);

  assert.throws(() => runtime.context.resetSummary_({}, 'new-account'), /RESET_BUSY/);
  assert.equal(runtime.properties.size, 1);
  assert.equal(runtime.properties.has('TOTAL_RESET_AT_digest-a_new-account'), false);
});

test('Android notify uses a device signature and is assigned to its configured workspace', () => {
  assert.match(notify, /payload\.signature/);
  assert.match(notify, /device\.workspaceDigest/);
  assert.match(notify, /workspaceDigest_\s*\(/);
  assert.match(notify, /withWorkspace_\s*\(/);
});

test('notification account configuration helper is private to the Apps Script editor', () => {
  assert.match(notify, /function setNotifyAccount_\(/);
  assert.doesNotMatch(notify, /function setNotifyAccount\(/);
});

test('slip verification flow does not claim an unverified payment succeeded', () => {
  const flow = bodyOf(indexPage, 'startSlipVerificationFlow', 'simulateUploadSlip');
  assert.match(flow, /ยังไม่พร้อมใช้งาน/);
  assert.doesNotMatch(flow, /NDID|ธปท|ตรวจสอบสลิปสำเร็จ|เงินเข้า 150 บาท|openSlipModal/);
  assert.match(indexPage, /ยังไม่มีระบบสแกนหรือยืนยันการชำระเงินจริง/);
  assert.doesNotMatch(indexPage, /ตรวจสอบตรงกับฐานข้อมูล BOT|Digital Signature ถูกต้อง|Mini QR Code ผ่านการตรวจสอบ/);
  assert.doesNotMatch(indexPage, /function refreshSlipFeed\s*\(/);
  assert.match(appScript, /window\.refreshSlipFeed\s*=\s*function[\s\S]*?refresh\(\)/);
});

test('workspace files are private and returned only after workspace lookup', () => {
  assert.doesNotMatch(drive, /setSharing\s*\(\s*DriveApp\.Access\.ANYONE_WITH_LINK/);
  assert.match(drive, /function getFileData_\s*\(/);
  assert.match(drive, /getDriveFolder_\s*\(/);
  assert.match(drive, /base64/);
  assert.doesNotMatch(drive, /downloadUrl|ANYONE_WITH_LINK/);
  assert.match(drive, /MAX_SLIP_BYTES/);
});

test('uploads use an allowlist and validate image bytes before creating Drive files', () => {
  assert.match(drive, /image\/png/);
  assert.match(drive, /image\/jpeg/);
  assert.match(drive, /image\/webp/);
  assert.match(drive, /magic|signature|PNG|RIFF/i);
  assert.match(drive, /filename.*slice|sanitize|normalize/i);
  assert.doesNotMatch(drive, /mimeType\.indexOf\(['"]image\/['"]\)/);
});

test('record input has server-side size and amount limits and upload rollback', () => {
  assert.match(sheets, /MAX_RECORD|MAX_FIELD|MAX_AMOUNT/);
  assert.match(sheets, /customer/);
  assert.match(sheets, /note/);
  assert.match(code, /createWithUpload/);
  assert.match(sheets, /deleteFile|removeFile|rollback/i);
});

test('web app executes as owner and accepts anonymous visitors', () => {
  assert.equal(manifest.webapp.executeAs, 'USER_DEPLOYING');
  assert.equal(manifest.webapp.access, 'ANYONE_ANONYMOUS');
  assert.equal(manifest.oauthScopes.includes('https://www.googleapis.com/auth/userinfo.email'), false);
});
