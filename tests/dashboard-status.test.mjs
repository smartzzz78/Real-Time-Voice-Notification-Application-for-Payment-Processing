import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync('docs/js/app.js', 'utf8');

function createElement() {
  let value = '';
  return {
    innerHTML: '',
    classList: { add() {}, remove() {} },
    querySelectorAll() { return []; },
    set textContent(next) { value = String(next); },
    get textContent() { return value; },
    set innerText(next) { value = String(next); },
    get innerText() { return value; }
  };
}

async function boot(request) {
  const elements = new Map([
    ['todayPassedCount', createElement()],
    ['todayTotalAmount', createElement()],
    ['todayTotalSub', createElement()],
    ['dashboardConnectionState', createElement()],
    ['dashboardLastSync', createElement()],
    ['dashboardConnectionIndicator', createElement()],
    ['totalUndoBtn', createElement()],
    ['slipFeedList', createElement()]
  ]);
  elements.get('todayPassedCount').textContent = '—';
  elements.get('todayTotalAmount').textContent = '฿—';
  elements.get('todayTotalSub').textContent = 'รอข้อมูลจากระบบ';
  elements.get('dashboardConnectionState').textContent = 'กำลังโหลด';
  elements.get('dashboardLastSync').textContent = 'ยังไม่มีข้อมูลที่โหลดสำเร็จ';
  const document = {
    hidden: false,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, createElement());
      return elements.get(id);
    },
    addEventListener() {}
  };
  const window = {
    Api: { request },
    PayVoxWorkspace: {
      require: () => Promise.resolve(),
      onChange() {}
    },
    addEventListener() {}
  };
  const context = {
    window,
    document,
    console: { warn() {} },
    PayVoxIcon: () => '',
    setInterval: () => 1,
    clearInterval() {},
    setTimeout() {},
    Promise,
    Date,
    Intl,
    Number,
    isFinite
  };
  vm.runInNewContext(app, context);
  await new Promise((resolve) => setImmediate(resolve));
  return { elements, window };
}

test('dashboard keeps values unavailable on initial API failure', async () => {
  const { elements } = await boot(() => Promise.reject(new Error('offline')));
  assert.equal(elements.get('todayPassedCount').textContent, '—');
  assert.equal(elements.get('todayTotalAmount').textContent, '฿—');
  assert.match(elements.get('dashboardConnectionState').textContent, /โหลดข้อมูลไม่สำเร็จ/);
  assert.equal(elements.get('dashboardLastSync').textContent, 'ยังไม่มีข้อมูลที่โหลดสำเร็จ');
});

test('dashboard reports connected and shows real values after successful refresh', async () => {
  const now = new Date().toISOString();
  const { elements } = await boot((action) => action === 'list'
    ? Promise.resolve([{ amount: 150, createdAt: now, id: 'payment-1' }])
    : Promise.resolve({ todayTotal: 150, todayCount: 1 }));
  assert.equal(elements.get('todayPassedCount').textContent, '1');
  assert.equal(elements.get('todayTotalAmount').textContent, '฿150.00');
  assert.equal(elements.get('dashboardConnectionState').textContent, 'เชื่อมต่อแล้ว');
  assert.match(elements.get('dashboardLastSync').textContent, /^อัปเดตล่าสุด/);
});

test('dashboard preserves the last successful values and time when refresh partially fails', async () => {
  let refreshCount = 0;
  const now = new Date().toISOString();
  const { elements, window } = await boot((action) => {
    if (action === 'list') {
      refreshCount++;
      return refreshCount === 1
        ? Promise.resolve([{ amount: 50, createdAt: now, id: 'payment-1' }])
        : Promise.reject(new Error('offline'));
    }
    return refreshCount === 1
      ? Promise.resolve({ todayTotal: 150, todayCount: 1 })
      : Promise.reject(new Error('offline'));
  });
  const previousAmount = elements.get('todayTotalAmount').textContent;
  const previousCount = elements.get('todayPassedCount').textContent;
  const previousSync = elements.get('dashboardLastSync').textContent;

  window.refreshSlipFeed();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(elements.get('todayTotalAmount').textContent, previousAmount);
  assert.equal(elements.get('todayPassedCount').textContent, previousCount);
  assert.equal(elements.get('dashboardLastSync').textContent, previousSync);
  assert.equal(elements.get('dashboardConnectionState').textContent, 'โหลดข้อมูลบางส่วนไม่สำเร็จ');
});
