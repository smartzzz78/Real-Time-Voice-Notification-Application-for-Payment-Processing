import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const runbook = readFileSync('docs/superpowers/runbooks/promptpay-pin-deployment.md', 'utf8');

test('deployment docs require owner execution and anonymous PIN authentication', () => {
  assert.match(runbook, /USER_DEPLOYING/);
  assert.match(runbook, /ANYONE_ANONYMOUS/);
  assert.match(runbook, /six-hour workspace session/);
});

test('deployment docs describe blank workspaces and preserve existing data', () => {
  assert.match(runbook, /new blank Spreadsheet/);
  assert.match(runbook, /provisionWorkspace_/);
  assert.match(runbook, /PV_PROVISION_WORKSPACE_ID/);
  assert.match(runbook, /removes both temporary properties/);
  assert.match(runbook, /Unprovisioned identifiers are rejected/);
  assert.match(runbook, /does not import or edit\s+any existing Google-user data/);
  assert.match(runbook, /There is no SMS ownership verification/);
});

test('deployment docs require multi-device and cross-workspace isolation checks', () => {
  assert.match(runbook, /second browser\/device/);
  assert.match(runbook, /another workspace must be rejected/);
  assert.match(runbook, /existing Google-user spreadsheets/);
});

test('private slips and Android token exception are documented', () => {
  assert.match(runbook, /remain private/);
  assert.match(runbook, /NOTIFY_TOKEN/);
  assert.match(runbook, /NOTIFY_ACCOUNT/);
});
