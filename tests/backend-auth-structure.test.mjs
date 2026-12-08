import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const code = readFileSync('backend/Code.gs', 'utf8');
const auth = existsSync('backend/Auth.gs') ? readFileSync('backend/Auth.gs', 'utf8') : '';
const sheets = readFileSync('backend/Sheets.gs', 'utf8');
const drive = readFileSync('backend/Drive.gs', 'utf8');
const manifest = readFileSync('backend/appsscript.json', 'utf8');

test('Apps Script authenticates workspace actions with a PIN session', () => {
  assert.match(code, /requireWorkspaceSession_\s*\(/);
  assert.match(code, /openWorkspace_\s*\(/);
  assert.match(auth, /getWorkspaceResource_\s*\(\)/);
  assert.doesNotMatch(auth, /Session\.getActiveUser|getUserProperties/);
});

test('new workspace resources are resolved through registry metadata', () => {
  assert.match(readFileSync('backend/WorkspaceAuth.gs', 'utf8'), /SpreadsheetApp\.create\(/);
  assert.match(readFileSync('backend/WorkspaceAuth.gs', 'utf8'), /setProperty\(/);
  assert.match(auth, /getUserResource_\s*\(/);
});

test('sheet and drive helpers resolve the active workspace resource', () => {
  assert.match(sheets, /getUserResource_\s*\(\)/);
  assert.match(drive, /getUserResource_\s*\(\)/);
  assert.match(manifest, /ANYONE_ANONYMOUS/);
});

test('web app runs as owner without Google email scope', () => {
  assert.match(manifest, /"executeAs"\s*:\s*"USER_DEPLOYING"/);
  assert.match(manifest, /"access"\s*:\s*"ANYONE_ANONYMOUS"/);
  assert.doesNotMatch(manifest, /userinfo\.email/);
});

test('existing Google-user properties are never accessed or modified', () => {
  assert.doesNotMatch(auth + sheets + code, /getUserProperties|PAYVOX_USER_SPREADSHEET_ID|PAYVOX_USER_FOLDER_ID/);
});
