// اختبارات منطق «صَلِّحها» — تشغيل: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

test('تطبيع رقم موبايل مصري لواتساب', () => {
  assert.equal(L.normalizePhoneEG('01012345678'), '201012345678');
  assert.equal(L.normalizePhoneEG('+20 111 234 5678'), '201112345678');
  assert.equal(L.normalizePhoneEG('00201512345678'), '201512345678');
  assert.ok(L.isValidPhoneEG('01234567890'));
  assert.ok(!L.isValidPhoneEG('01312345678')); // 013 مش شبكة مصرية
  assert.ok(!L.isValidPhoneEG('12345'));
});

test('كود التتبع بدون حروف ملخبطه', () => {
  for (let i = 0; i < 200; i++) assert.match(L.trackingCode(), /^SH-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
});

test('درجات الجهاز المنسي 7/15/30', () => {
  const now = new Date('2026-12-15T12:00:00');
  const mk = d => ({ status: 'ready', readyAt: new Date(now - d * 86400000).toISOString() });
  assert.equal(L.forgottenTier(mk(6), now), null);
  assert.equal(L.forgottenTier(mk(7), now).tier, 7);
  assert.equal(L.forgottenTier(mk(16), now).tier, 15);
  assert.equal(L.forgottenTier(mk(45), now).tier, 30);
  assert.equal(L.forgottenTier({ status: 'delivered', readyAt: mk(40).readyAt }, now), null);
});

test('إجمالي التذكرة والمتبقي والربح', () => {
  const t = L.jobTotals({ labor: 300, discount: 100, paid: 1000, parts: [{ price: 2100, cost: 1450, qty: 1 }] });
  assert.equal(t.total, 2300); assert.equal(t.remaining, 1300); assert.equal(t.profit, 850);
});

test('الربح الحقيقي بعد القطع والمصروفات', () => {
  const p = L.trueProfit({
    jobs: [
      { status: 'delivered', labor: 500, parts: [{ price: 800, cost: 550, qty: 1 }] },
      { status: 'repairing', labor: 9999, parts: [] }, // لسه ما اتسلّمش — ما يتحسبش
    ],
    sales: [{ items: [{ price: 150, cost: 70, qty: 2 }] }],
    expenses: [{ amount: 200 }],
  });
  assert.equal(p.revenue, 1600); assert.equal(p.cogs, 690); assert.equal(p.profit, 710);
});

test('الضمان: شغال ومنتهي', () => {
  const now = new Date('2026-12-15T12:00:00');
  const j = { status: 'delivered', deliveredAt: '2026-12-10T12:00:00', warrantyDays: 30 };
  assert.equal(L.warrantyState(j, now).active, true);
  assert.equal(L.warrantyState({ ...j, warrantyDays: 3 }, now).active, false);
  assert.equal(L.warrantyState({ status: 'ready' }, now), null);
});

test('مخزون منخفض وقيمة المخزون', () => {
  assert.ok(L.isLowStock({ qty: 1, minQty: 2 }));
  assert.ok(!L.isLowStock({ qty: 5, minQty: 2 }));
  assert.equal(L.stockValue([{ cost: 100, qty: 3 }, { cost: 50, qty: 2 }]), 400);
});

test('التحقق من النسخة الاحتياطية', () => {
  assert.ok(L.validateBackup({ app: 'salihha', data: { jobs: [], inventory: [] } }).ok);
  assert.ok(L.validateBackup({ app: 'mafakk', data: { jobs: [], inventory: [] } }).ok); // نسخة قبل إعادة التسمية
  assert.ok(!L.validateBackup({ app: 'other', data: {} }).ok);
  assert.ok(!L.validateBackup(null).ok);
  assert.ok(!L.validateBackup({ app: 'salihha', data: { jobs: [] } }).ok);
});

test('قوالب واتساب فيها الكود والمبلغ', () => {
  const job = { customerName: 'أحمد', brand: 'iPhone', model: '11', code: 'SH-ABC234', labor: 300, paid: 0, parts: [] };
  assert.match(L.waTemplate('ready', job), /SH-ABC234/);
  assert.match(L.waTemplate('quote', job), /300/);
  assert.match(L.waLink('01012345678', 'سلام'), /^https:\/\/wa\.me\/201012345678\?text=/);
});

test('مدة المؤقّت بصيغة مفهومة مش ساعة', () => {
  assert.equal(L.fmtDuration(45), '45 ث');
  assert.equal(L.fmtDuration(125), '2 د 5 ث');
  assert.equal(L.fmtDuration(3725), '1 س 2 د');
});

/* فك QR عكسيًا: إلغاء القناع + قراءة zigzag + فحص Reed–Solomon + فك النص */
function qrDecodeCheck(text) {
  const m = L.qrMatrix(text), n = m.length;
  const version = (n - 17) / 4;
  // إعادة بناء خريطة الخلايا المحجوزة بنفس قواعد المواصفة
  const reserved = Array.from({ length: n }, () => new Array(n).fill(false));
  const mark = (x, y) => { if (x >= 0 && x < n && y >= 0 && y < n) reserved[y][x] = true; };
  [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([x0, y0]) => {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) mark(x0 + dx, y0 + dy);
  });
  for (let i = 0; i < n; i++) { mark(i, 6); mark(6, i); }
  const align = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] }[version];
  for (const cy of align) for (const cx of align) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === n - 7) || (cx === n - 7 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(cx + dx, cy + dy);
  }
  for (let i = 0; i < 9; i++) { mark(i, 8); mark(8, i); }
  for (let i = 0; i < 8; i++) { mark(n - 1 - i, 8); mark(8, n - 1 - i); }
  const bits = [];
  let upward = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col = 5;
    for (let i = 0; i < n; i++) {
      const row = upward ? n - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (reserved[row][c]) continue;
        let bit = m[row][c];
        if ((row + c) % 2 === 0) bit ^= 1;
        bits.push(bit);
      }
    }
    upward = !upward;
  }
  const codewords = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) codewords.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // فك interleaving (بلوكات متساوية في إصدارات M 1-6)
  const table = { 1: [16, 10, 1], 2: [28, 16, 1], 3: [44, 26, 1], 4: [64, 18, 2], 5: [86, 24, 2], 6: [108, 16, 4] }[version];
  const [dataCw, ecPer, blocks] = table, per = dataCw / blocks;
  const data = new Array(dataCw);
  let idx = 0;
  for (let i = 0; i < per; i++) for (let b = 0; b < blocks; b++) data[b * per + i] = codewords[idx++];
  // فك النص
  const dbits = data.flatMap(b => [...Array(8)].map((_, i) => (b >> (7 - i)) & 1));
  const take = (off, len) => dbits.slice(off, off + len).reduce((a, b) => (a << 1) | b, 0);
  assert.equal(take(0, 4), 0b0100, 'byte mode');
  const len = take(4, 8);
  const bytes = [...Array(len)].map((_, i) => take(12 + i * 8, 8));
  return new TextDecoder().decode(new Uint8Array(bytes));
}

test('QR: النص بيتفك زي ما اتكتب (إصدارات مختلفة)', () => {
  assert.equal(qrDecodeCheck('SH-ABC234'), 'SH-ABC234');
  assert.equal(qrDecodeCheck('https://example.com/#track/abc123'), 'https://example.com/#track/abc123');
  assert.equal(qrDecodeCheck('x'.repeat(90)), 'x'.repeat(90));
  assert.throws(() => L.qrMatrix('x'.repeat(200)));
});

test('QR: علامات البحث والتنسيق في مكانها', () => {
  const m = L.qrMatrix('SH-TEST12');
  assert.equal(m.length, 21);
  assert.deepEqual(m[0].slice(0, 7), [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(m[1].slice(0, 7), [1, 0, 0, 0, 0, 0, 1]);
  let fmt = 0;
  for (let i = 0; i <= 5; i++) fmt |= m[8][i] << i;
  fmt |= m[8][7] << 6; fmt |= m[8][8] << 7; fmt |= m[7][8] << 8;
  for (let i = 9; i < 15; i++) fmt |= m[14 - i][8] << i;
  assert.equal(fmt.toString(2).padStart(15, '0'), '101010000010010'); // EC=M, mask=0
});

test('PIN: PBKDF2 hash/verify, legacy needs upgrade, no plaintext stored', async () => {
  const h = await L.hashPin('9753');
  assert.match(h, /^pbkdf2\$120000\$/);
  assert.ok(!h.includes('9753'));
  assert.ok(await L.verifyPin('9753', h));
  assert.ok(!(await L.verifyPin('9754', h)));
  assert.equal(L.pinNeedsUpgrade(h), false);
  assert.equal(L.pinNeedsUpgrade('0000'), true); // legacy plaintext: works once, then forced change
  assert.ok(await L.verifyPin('0000', '0000'));
  assert.ok(!(await L.verifyPin('0001', '0000')));
  assert.ok(!(await L.verifyPin('9753', '')));
  const h2 = await L.hashPin('9753');
  assert.notEqual(h, h2); // random salt
});

test('backup deep validation: corrupt types rejected, export strips PIN secrets', () => {
  const good = { app: 'salihha', data: { jobs: [{ id: 'j1', status: 'ready', labor: 100, paid: 0, discount: 0, parts: [] }],
    inventory: [{ name: 'شاشة', cost: 10, price: 20, qty: 1, minQty: 2 }],
    users: [{ id: 'u1', name: 'مالك', role: 'owner' }], sales: [], expenses: [], shop: { name: 'ورشة' } } };
  assert.ok(L.validateBackup(good).ok);
  const clone = o => JSON.parse(JSON.stringify(o));
  let b = clone(good); b.data.jobs[0].status = 'bogus'; assert.ok(!L.validateBackup(b).ok);
  b = clone(good); b.data.jobs[0].labor = -5; assert.ok(!L.validateBackup(b).ok);
  b = clone(good); b.data.jobs[0].labor = '100'; assert.ok(!L.validateBackup(b).ok);
  b = clone(good); b.data.inventory[0].qty = 'x'; assert.ok(!L.validateBackup(b).ok);
  b = clone(good); b.data.users[0].role = 'admin'; assert.ok(!L.validateBackup(b).ok);
  b = clone(good); b.data.jobs = [null]; assert.ok(!L.validateBackup(b).ok);
  assert.ok(!L.validateBackup(JSON.parse('{"app":"salihha","data":{"jobs":[],"inventory":[],"__proto__":{"x":1}}}')).ok);
  const stripped = L.stripPinSecrets({ users: [{ id: 'u1', pin: '0000', pinHash: 'pbkdf2$1$a$b' }] });
  assert.ok(!('pin' in stripped.users[0]) && !('pinHash' in stripped.users[0]));
  assert.equal(stripped.users[0].pinMustSet, true);
});

import { createLock } from '../js/lock.js';
import { seed } from '../js/seed.js';
import { readFileSync, existsSync } from 'node:fs';

test('UX: أهداف لمس 44px والوضع الليلي ومؤشر الأوفلاين ومساعدات الاستلام والبحث', () => {
  const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('salihha-v10'), 'SW cache should be salihha-v10');
  assert.match(css, /\.postbtns button\{[^}]*min-height:44px/);
  assert.ok(css.includes('body.dark{'), 'Dark mode tokens missing');
  for (const sym of ['toggle-theme', 'offline-bar', 'check-all', 'clear-search', 'navbadge']) {
    assert.ok(app.includes(sym), 'app.js missing UX symbol: ' + sym);
  }
});

test('طرق الدفع وتوزيع المبالغ وعمولة الفني والتقييم', () => {
  const bd = L.paymentBreakdown({
    jobs: [
      { status: 'repairing', paid: 200, payMethod: 'instapay' },
      { status: 'delivered', paid: 500, payMethod: 'cash' },
      { status: 'cancelled', paid: 999, payMethod: 'wallet' },
    ],
    sales: [{ total: 300, payMethod: 'instapay' }, { total: 100 }],
  });
  const byId = Object.fromEntries(bd.map(x => [x.id, x]));
  assert.equal(byId.instapay.total, 500);
  assert.equal(byId.cash.total, 600);
  assert.equal(byId.wallet.total, 0);

  const comms = L.techCommissions([
    { techId: 'u_tech', status: 'delivered', labor: 400 },
    { techId: 'u_tech', status: 'repairing', labor: 999 },
  ], [{ id: 'u_tech', name: 'كريم', role: 'tech', commissionPct: 25 }, { id: 'u_cash', name: 'سارة', role: 'cashier', commissionPct: 10 }]);
  assert.equal(comms.length, 1);
  assert.equal(comms[0].commission, 100);

  const j = { status: 'ready' };
  assert.equal(L.rateJob(j, 5).ok, false);
  j.status = 'delivered';
  assert.equal(L.rateJob(j, 6).ok, false);
  assert.equal(L.rateJob(j, 5, 'ممتاز').ok, true);
  assert.deepEqual(L.ratingStats([j, { status: 'delivered' }]), { count: 1, avg: 5 });
});

test('تصدير CSV بعلامة BOM وحماية ضد حقن الصيغ (Formula Injection)', () => {
  const csv = L.toCsv(
    [{ name: '=CMD()', note: '+1+2', safe: 'عادي "نص"' }],
    [{ label: 'الاسم', key: 'name' }, { label: 'ملاحظة', key: 'note' }, { label: 'وصف', key: 'safe' }],
  );
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"\'=CMD()"'));
  assert.ok(csv.includes('"\'+1+2"'));
  assert.ok(csv.includes('"عادي ""نص"""'));
});

test('تشفير رمز القفل يرفض المعطوب بأمان ولا يكشف نصًا صريحًا', async () => {
  const lock = createLock('test_lock_key');
  assert.equal(await lock.decryptLock(null), null);
  await assert.rejects(() => lock.decryptLock({ iv: '', data: 'abc' }), /INVALID_CIPHER/);
});

test('جاهزية الديمو والبيع: بيانات seed صالحة وشاملة + ملفات الدليل والفحص', () => {
  const data = seed();
  assert.equal(L.validateBackup({ app: 'salihha', data }).ok, true);
  const tp = L.trueProfit(data);
  assert.ok(tp.delivered >= 2 && tp.revenue > 0 && tp.profit > 0);
  const payNonZero = L.paymentBreakdown(data).filter(x => x.total > 0);
  assert.ok(payNonZero.length >= 3, 'Expected >=3 payment methods in demo');
  const comms = L.techCommissions(data.jobs, data.users);
  assert.ok(comms.some(c => c.commission > 0), 'Expected non-zero tech commission in demo');
  const ratings = L.ratingStats(data.jobs);
  assert.ok(ratings.count >= 1 && ratings.avg >= 4, 'Expected ratings in demo');
  assert.equal(L.CHECKLIST.length, 12);
  assert.ok(L.CHECKLIST.every(item => !item.includes('منتفخة؟') && !item.includes('فيه مياه')));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const marker of ['exit-portal', 'start-clean', 'shop-phone', 'shop-hours']) {
    assert.ok(app.includes(marker), 'app.js missing ' + marker);
  }
  assert.ok(existsSync(new URL('../docs/دليل-صاحب-المحل.md', import.meta.url)));
  assert.ok(existsSync(new URL('../docs/قائمة-فحص-الموبايل.md', import.meta.url)));
});

test('demo phones are impossible and WhatsApp disabled',()=>{assert.equal(L.DEMO_PHONE,'01000000000');assert.ok(L.isDemoPhone('01000000000'));assert.equal(L.waLink('01000000000','x'),'#demo-phone');const db=L.sanitizeDemoPhones({jobs:[{phone:'01144556677'}],shop:{phone:'01012340000'}});assert.equal(db.jobs[0].phone,'01000000000');assert.equal(db.shop.phone,'01000000000')});

test('bottom nav jobs button tappable',()=>{const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');assert.match(app,/type="button" data-action="nav" data-view=/);assert.match(css,/\.bottomnav button svg,\.bottomnav button span\{pointer-events:none\}/)});
