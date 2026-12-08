import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const code = readFileSync('backend/Code.gs', 'utf8');
const auth = existsSync('backend/Auth.gs') ? readFileSync('backend/Auth.gs', 'utf8') : '';
const sheets = readFileSync('backend/Sheets.gs', 'utf8');
const drive = readFileSync('backend/Drive.gs', 'utf8');
const manifest = readFileSync('backend/appsscript.json', 'utf8');

test('Apps Script requires the signed-in Google user before dispatching actions', () => {
  assert.match(code, /requireAuthenticatedUser_\s*\(/);
  assert.match(code, /bootstrapSession_\s*\(/);
  assert.match(auth, /Session\.getActiveUser\(\)\.getEmail\(\)/);
  assert.match(auth, /AUTH_REQUIRED/);
});

test('per-user resources are persisted in UserProperties and reused', () => {
  assert.match(auth, /getUserProperties\(\)/);
  assert.match(auth, /SpreadsheetApp\.create\(/);
  assert.match(auth, /setProperty\(/);
  assert.match(auth, /getUserResource_\s*\(/);
});

test('sheet and drive helpers resolve the authenticated user resource', () => {
  assert.match(sheets, /getUserResource_\s*\(\)/);
  assert.match(drive, /getUserResource_\s*\(\)/);
  assert.doesNotMatch(code, /access:\s*"ANYONE_ANONYMOUS"/);
});

test('web app requires Google account access instead of anonymous access', () => {
  assert.match(manifest, /"executeAs"\s*:\s*"USER_ACCESSING"/);
  assert.match(manifest, /"access"\s*:\s*"ANYONE"/);
  assert.match(manifest, /https:\/\/www\.googleapis\.com\/auth\/userinfo\.email/);
});

test('authentication runs before parsing or action validation', () => {
  const authIndex = code.indexOf('requireAuthenticatedUser_();');
  const parseIndex = code.indexOf('JSON.parse');
  const validationIndex = code.indexOf("if (method === 'GET'");
  assert.ok(authIndex >= 0);
  assert.ok(authIndex < parseIndex);
  assert.ok(authIndex < validationIndex);
});
