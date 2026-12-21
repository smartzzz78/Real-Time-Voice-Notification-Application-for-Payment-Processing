import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const authSource = existsSync('backend/WorkspaceAuth.gs')
  ? readFileSync('backend/WorkspaceAuth.gs', 'utf8')
  : '';

function createRuntime() {
  const properties = new Map();
  const cacheEntries = new Map();
  const spreadsheets = new Map();
  const folders = new Map();
  let now = 1000;
  let uuid = 0;
  let spreadsheetId = 0;
  let folderId = 0;

  const scriptProperties = {
    getProperty: (key) => properties.get(key) || null,
    setProperty: (key, value) => { properties.set(key, String(value)); return scriptProperties; },
    deleteProperty: (key) => properties.delete(key)
  };
  const scriptCache = {
    get(key) {
      const entry = cacheEntries.get(key);
      if (!entry) return null;
      if (entry.expires <= now) {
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
    Date: { now: () => now },
    PropertiesService: { getScriptProperties: () => scriptProperties },
    CacheService: { getScriptCache: () => scriptCache },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        releaseLock: () => {}
      })
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest(_algorithm, value) {
        return [...createHash('sha256').update(String(value)).digest()];
      },
      computeHmacSha256Signature(value, key) {
        return [...createHmac('sha256', String(key)).update(String(value)).digest()];
      },
      base64Encode(bytes) { return Buffer.from(bytes).toString('base64'); },
      getUuid() {
        uuid += 1;
        const suffix = String(uuid).padStart(12, '0');
        return `00000000-0000-4000-8000-${suffix}`;
      }
    },
    SpreadsheetApp: {
      create(name) {
        spreadsheetId += 1;
        const id = `sheet-${spreadsheetId}`;
        const spreadsheet = {
          id,
          name,
          getId: () => id,
          getUrl: () => `https://sheet.test/${id}`
        };
        spreadsheets.set(id, spreadsheet);
        return spreadsheet;
      },
      openById(id) { return spreadsheets.get(id) || null; }
    },
    DriveApp: {
      createFolder(name) {
        folderId += 1;
        const id = `folder-${folderId}`;
        const folder = { id, name, getId: () => id };
        folders.set(id, folder);
        return folder;
      },
      getFolderById(id) { return folders.get(id) || null; }
    },
    console
  };

  vm.runInNewContext(authSource, context, { filename: 'backend/WorkspaceAuth.gs' });
  return {
    context,
    properties,
    cacheEntries,
    spreadsheets,
    folders,
    advanceTime(ms) { now += ms; }
  };
}

test('normalizes PromptPay identifiers and rejects unsupported values', () => {
  const runtime = createRuntime();
  assert.equal(typeof runtime.context.normalizeWorkspaceId_, 'function');
  assert.equal(runtime.context.normalizeWorkspaceId_('081-234-5678'), '0812345678');
  assert.equal(runtime.context.normalizeWorkspaceId_('1234-5678-9012-345'), '123456789012345');
  assert.throws(() => runtime.context.normalizeWorkspaceId_('abc0812345678'), /PROMPTPAY_INVALID/);
  assert.throws(() => runtime.context.normalizeWorkspaceId_('123456789'), /PROMPTPAY_INVALID/);
});

test('an unprovisioned PromptPay identifier cannot claim a workspace', () => {
  const runtime = createRuntime();
  assert.throws(
    () => runtime.context.openWorkspace_('081-234-5678', '87654321'),
    /LOGIN_INVALID/
  );
  assert.equal(runtime.spreadsheets.size, 0);
  assert.equal(runtime.folders.size, 0);
});

test('unknown workspaces and incorrect PINs expose the same login failure', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();

  let unknownError;
  let wrongPinError;
  assert.throws(
    () => runtime.context.openWorkspace_('0912345678', '11111111'),
    (error) => { unknownError = error; return true; }
  );
  assert.throws(
    () => runtime.context.openWorkspace_('0812345678', '11111111'),
    (error) => { wrongPinError = error; return true; }
  );
  assert.equal(unknownError.code, wrongPinError.code);
  assert.equal(unknownError.message, wrongPinError.message);
});

test('repeated attempts for an unknown workspace are throttled', () => {
  const runtime = createRuntime();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.throws(() => runtime.context.openWorkspace_('0912345678', '11111111'), /LOGIN_INVALID/);
  }
  assert.throws(() => runtime.context.openWorkspace_('0912345678', '11111111'), /LOGIN_THROTTLED/);
});

test('owner provisioning creates one workspace and the normalized pair reopens it', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '081-234-5678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '11111111');
  assert.throws(
    () => runtime.context.provisionWorkspace_(),
    /WORKSPACE_EXISTS/
  );
  assert.equal(runtime.properties.has('PV_PROVISION_WORKSPACE_ID'), false);
  assert.equal(runtime.properties.has('PV_PROVISION_WORKSPACE_PIN'), false);
  const first = runtime.context.openWorkspace_('081-234-5678', '87654321');
  const second = runtime.context.openWorkspace_('0812345678', '87654321');

  assert.equal(first.authenticated, true);
  assert.equal(first.workspaceId, '0812345678');
  assert.equal(first.workspaceLabel, 'PromptPay ••••5678');
  assert.notEqual(first.sessionToken, second.sessionToken);
  assert.equal(runtime.spreadsheets.size, 1);
  assert.equal(runtime.folders.size, 1);
});

test('wrong PIN is rejected and repeated guesses are throttled', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();
  runtime.context.openWorkspace_('0812345678', '87654321');

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.throws(() => runtime.context.openWorkspace_('0812345678', '11111111'), /LOGIN_INVALID/);
  }
  assert.throws(() => runtime.context.openWorkspace_('0812345678', '11111111'), /LOGIN_THROTTLED/);
});

test('correct PIN bypasses an active workspace cooldown and clears failures', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.throws(() => runtime.context.openWorkspace_('0812345678', '11111111'), /LOGIN_INVALID/);
  }
  assert.throws(() => runtime.context.openWorkspace_('0812345678', '11111111'), /LOGIN_THROTTLED/);

  const opened = runtime.context.openWorkspace_('0812345678', '87654321');

  assert.equal(opened.authenticated, true);
  assert.throws(() => runtime.context.openWorkspace_('0812345678', '11111111'), /LOGIN_INVALID/);
});

test('incorrect PIN cooldown escalates to but never exceeds five minutes', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();
  const fail = () => runtime.context.openWorkspace_('0812345678', '11111111');
  const triggerCooldown = () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.throws(fail, /LOGIN_INVALID/);
    }
    assert.throws(fail, /LOGIN_THROTTLED/);
  };

  triggerCooldown();
  runtime.advanceTime(59_999);
  assert.throws(fail, /LOGIN_THROTTLED/);
  runtime.advanceTime(1);
  assert.throws(fail, /LOGIN_INVALID/);
  for (let attempt = 0; attempt < 4; attempt += 1) assert.throws(fail, /LOGIN_INVALID/);
  assert.throws(fail, /LOGIN_THROTTLED/);
  runtime.advanceTime(119_999);
  assert.throws(fail, /LOGIN_THROTTLED/);
  runtime.advanceTime(1);
  assert.throws(fail, /LOGIN_INVALID/);
  for (let attempt = 0; attempt < 4; attempt += 1) assert.throws(fail, /LOGIN_INVALID/);
  assert.throws(fail, /LOGIN_THROTTLED/);
  runtime.advanceTime(299_999);
  assert.throws(fail, /LOGIN_THROTTLED/);
  runtime.advanceTime(1);
  assert.throws(fail, /LOGIN_INVALID/);
  for (let attempt = 0; attempt < 4; attempt += 1) assert.throws(fail, /LOGIN_INVALID/);
  assert.throws(fail, /LOGIN_THROTTLED/);

  runtime.advanceTime(900_000);
  triggerCooldown();
  runtime.advanceTime(59_999);
  assert.throws(fail, /LOGIN_THROTTLED/);
});

test('PIN is never stored in workspace registry properties', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();
  runtime.context.openWorkspace_('0812345678', '87654321');
  const stored = [...runtime.properties.values()].join('\n');
  assert.equal(stored.includes('87654321'), false);
});

test('session token selects only its workspace and expires after six hours', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0912345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '12345678');
  runtime.context.provisionWorkspace_();
  const a = runtime.context.openWorkspace_('0812345678', '87654321');
  const b = runtime.context.openWorkspace_('0912345678', '12345678');
  const digestA = runtime.context.requireWorkspaceSession_(a.sessionToken);
  const digestB = runtime.context.requireWorkspaceSession_(b.sessionToken);
  assert.notEqual(digestA, digestB);
  assert.notEqual(runtime.context.getWorkspaceResource_().spreadsheetId, '');

  runtime.advanceTime(21_600_000);
  assert.throws(() => runtime.context.requireWorkspaceSession_(a.sessionToken), /SESSION_EXPIRED/);
});

test('workspace IDs are one-way hashed in registry property names', () => {
  const runtime = createRuntime();
  runtime.properties.set('PV_PROVISION_WORKSPACE_ID', '0812345678');
  runtime.properties.set('PV_PROVISION_WORKSPACE_PIN', '87654321');
  runtime.context.provisionWorkspace_();
  runtime.context.openWorkspace_('0812345678', '87654321');
  assert.ok([...runtime.properties.keys()].every((key) => !key.includes('0812345678')));
});
