import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const appConfig = readFileSync('android/PayVox/app-merged/src/th/coffeesukjai/slipverify/AppConfig.java', 'utf8');
const notifyConfig = readFileSync('android/PayVox/ktb-notify/src/th/coffeesukjai/ktbnotify/AppConfig.java', 'utf8');
const currentApiUrl = 'https://script.google.com/macros/s/AKfycbzLBw5tDH3WJ9EnOsGfchQXjODxp_d5s-cKiHrAW1R0WXK3O16xhXPno3I0j8o5fiDu/exec';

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
