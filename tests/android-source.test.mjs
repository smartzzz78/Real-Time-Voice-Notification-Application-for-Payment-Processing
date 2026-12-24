import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const appConfig = readFileSync('android/PayVox/app-merged/src/th/coffeesukjai/slipverify/AppConfig.java', 'utf8');
const notifyConfig = readFileSync('android/PayVox/ktb-notify/src/th/coffeesukjai/ktbnotify/AppConfig.java', 'utf8');
const currentApiUrl = 'https://script.google.com/macros/s/AKfycby0LN5rdpWODefXP_uSa45mNfiBQlmiEb2FbC3C0atnhL8EvE1EpzD2oknZGKFbqQUu/exec';

test('Android notification clients use the current Apps Script deployment', () => {
  assert.match(appConfig, new RegExp(currentApiUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(notifyConfig, new RegExp(currentApiUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(appConfig, /AKfycbxvcU7CAxGGqlEU5mZxl_OIrbDIPqM7fv8Jen--ijrApeZWOlbRZrkBhAsyDm-xja7O/);
  assert.doesNotMatch(notifyConfig, /AKfycbxvcU7CAxGGqlEU5mZxl_OIrbDIPqM7fv8Jen--ijrApeZWOlbRZrkBhAsyDm-xja7O/);
});

test('Android source keeps the production package and minimum Android version', () => {
  const manifest = readFileSync('android/PayVox/app-merged/AndroidManifest.xml', 'utf8');
  assert.match(manifest, /package="th\.coffeesukjai\.slipverify"/);
  assert.match(manifest, /android:minSdkVersion="24"/);
  assert.match(manifest, /android:versionCode="9"/);
  assert.match(manifest, /android:versionName="1\.2\.4"/);
});

test('public Android sources do not embed a shared notify token', () => {
  const apiClient = readFileSync(
    'android/PayVox/app-merged/src/th/coffeesukjai/slipverify/ApiClient.java',
    'utf8'
  );
  const buildScript = readFileSync('android/PayVox/app-merged/build.ps1', 'utf8');
  const ktbBuildScript = readFileSync('android/PayVox/ktb-notify/build.ps1', 'utf8');
  assert.doesNotMatch(appConfig, /NOTIFY_TOKEN|PAYVOX_NOTIFY_TOKEN|TOKEN\s*=/);
  assert.doesNotMatch(notifyConfig, /NOTIFY_TOKEN|PAYVOX_NOTIFY_TOKEN|TOKEN\s*=/);
  assert.doesNotMatch(apiClient, /AppConfig\.TOKEN/);
  assert.doesNotMatch(buildScript, /PAYVOX_NOTIFY_TOKEN|__PAYVOX_NOTIFY_TOKEN__/);
  assert.match(ktbBuildScript, /\$env:PAYVOX_KEYSTORE/);
  assert.match(apiClient, /deviceId/);
  assert.match(apiClient, /signature/);
});
