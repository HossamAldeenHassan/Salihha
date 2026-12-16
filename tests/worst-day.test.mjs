// اختبارات «أسوأ يوم» — SPEC.md: تكرار، مخزون سالب، حجم كبير، تسليم ذرّي
// تشغيل: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

/* ---------- duplicate ticket / intake double-submit ---------- */

test('worst-day: double-submit لنفس مسودة الاستلام = تذكرة واحدة', () => {
  const jobs = [];
  const job = { id: 'job_1', requestId: 'req_1', code: 'SH-AAAAAA' };
  assert.equal(L.addJobOnce(jobs, job).added, true);
  // نفس الطلب تاني (دوسة مزدوجة / إعادة محاولة بعد تعليق) بمعرّف وكود مختلفين حتى
  const retry = L.addJobOnce(jobs, { id: 'job_2', requestId: 'req_1', code: 'SH-BBBBBB' });
  assert.equal(retry.added, false);
  assert.equal(retry.job.code, 'SH-AAAAAA'); // بيرجع للتذكرة الأصلية
  assert.equal(jobs.length, 1);
  // وكود مكرر من طلب مختلف برضه ما يدخلش
  assert.equal(L.addJobOnce(jobs, { id: 'job_3', requestId: 'req_9', code: 'SH-AAAAAA' }).added, false);
  assert.equal(jobs.length, 1);
});

test('worst-day: كود التتبع ما بيتصادمش مع كود موجود', () => {
  // مولّد عنيد: بيطلع نفس الكود مرتين وبعدين كود جديد
  const seq = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  let i = 0;
  const seed = () => seq[Math.min(i++, seq.length - 1)];
  const first = L.trackingCode(() => 0);
  const code = L.uniqueTrackingCode([first], seed);
  assert.notEqual(code, first);
  // 5000 كود متتالي بدون أي تكرار
  const codes = [];
  for (let n = 0; n < 5000; n++) codes.push(L.uniqueTrackingCode(codes));
  assert.equal(new Set(codes).size, 5000);
});

test('worst-day: دوسة مزدوجة على مطالبة الضمان ما تفتحش مطالبتين', () => {
  const jobs = [{ id: 'c1', warrantyOf: 'j1', status: 'repairing' }];
  assert.equal(L.findOpenWarrantyClaim(jobs, 'j1').id, 'c1');
  jobs[0].status = 'delivered'; // المطالبة خلصت — مسموح واحدة جديدة
  assert.equal(L.findOpenWarrantyClaim(jobs, 'j1'), null);
  assert.equal(L.findOpenWarrantyClaim(jobs, 'j-other'), null);
});

/* ---------- concurrent stock deduction / negative inventory ---------- */

test('worst-day: سطور مكررة في السلة ما توصّلش المخزون للسالب', () => {
  const inv = [{ id: 'a', qty: 5 }, { id: 'b', qty: 2 }];
  // 3+3 على مخزون 5: كل سطر لوحده يعدّي، المجموع لأ — وما يتخصمش حاجة خالص
  const r = L.deductStock(inv, [{ itemId: 'a', qty: 3 }, { itemId: 'a', qty: 3 }, { itemId: 'b', qty: 1 }]);
  assert.equal(r.ok, false);
  assert.deepEqual(inv.map(i => i.qty), [5, 2]); // all-or-nothing: حتى الصنف المتاح ما اتخصمش
});

test('worst-day: خصمان متتاليان على آخر قطعة — واحد بس ينجح', () => {
  const inv = [{ id: 'screen', qty: 1 }];
  assert.equal(L.deductStock(inv, [{ itemId: 'screen', qty: 1 }]).ok, true);  // تذكرة/بيع أول
  assert.equal(L.deductStock(inv, [{ itemId: 'screen', qty: 1 }]).ok, false); // التاني يترفض
  assert.equal(inv[0].qty, 0); // عمرها ما تبقى -1
  // كميات تالفة مرفوضة بدون خصم
  for (const qty of [0, -1, NaN, 'x']) assert.equal(L.deductStock(inv, [{ itemId: 'screen', qty }]).ok, false);
  assert.equal(L.deductStock(inv, [{ itemId: 'ghost', qty: 1 }]).ok, false);
  assert.equal(inv[0].qty, 0);
});

test('worst-day: حذف تذكرة غير مسلّمة بيرجّع قطعها للمخزون', () => {
  const inv = [{ id: 'a', qty: 1 }];
  const restored = L.restoreJobParts(inv, { parts: [{ itemId: 'a', qty: 2 }, { itemId: 'gone', qty: 1 }] });
  assert.equal(restored, 2);
  assert.equal(inv[0].qty, 3);
});

test('worst-day: كمية صفر أو سالبة في قطعة ما تتحسبش فلوس', () => {
  assert.equal(L.jobTotals({ labor: 0, parts: [{ price: 100, cost: 60, qty: 0 }] }).total, 0);
  const neg = L.jobTotals({ labor: 0, parts: [{ price: 100, cost: 60, qty: -2 }] });
  assert.equal(neg.total, 0); assert.equal(neg.profit, 0); // مش ربح وهمي 120
});

/* ---------- large ticket / customer data ---------- */

test('worst-day: 20 ألف تذكرة — حسابات دقيقة وبحث ونسخة احتياطية سليمة', () => {
  const jobs = Array.from({ length: 20000 }, (_, i) => ({
    id: 'job_' + i, code: 'SH-' + String(i).padStart(6, '0'),
    customerName: 'عميل ' + i, phone: '010' + String(10000000 + i),
    status: i % 2 ? 'delivered' : 'repairing',
    labor: 100, discount: 0, paid: 600,
    parts: [{ itemId: 'inv0', price: 500, cost: 300, qty: 1 }],
    history: [{ at: '2026-12-01T00:00:00.000Z', text: 'تم الاستلام' }],
  }));
  const p = L.trueProfit({ jobs, sales: [], expenses: [{ amount: 5000 }] });
  assert.equal(p.delivered, 10000);
  assert.equal(p.revenue, 10000 * 600);
  assert.equal(p.profit, 10000 * 300 - 5000);
  // بحث خطي زي التطبيق (اسم/تليفون/كود) بيلاقي آخر عميل
  const q = 'عميل 19999';
  assert.equal(jobs.filter(j => [j.customerName, j.phone, j.code].join(' ').includes(q)).length, 1);
  // النسخة الاحتياطية الكبيرة بتتفحص وتعدّي، وحجمها معروف (حد localStorage في SPEC)
  const backup = { app: 'salihha', data: { jobs, inventory: [{ id: 'inv0', qty: 3, cost: 300, price: 500 }] } };
  assert.ok(L.validateBackup(backup).ok);
  const bytes = JSON.stringify(backup).length;
  assert.ok(bytes > 1_000_000 && bytes < 20_000_000, `backup bytes=${bytes}`);
});

test('worst-day: نسخة احتياطية تالفة/مكررة/سالبة بتترفض قبل الاستيراد', () => {
  const base = jobs => ({ app: 'salihha', data: { jobs, inventory: [] } });
  assert.ok(!L.validateBackup(base([null])).ok);
  assert.ok(!L.validateBackup(base([{ id: 'a', code: 'SH-AAAAAA' }, { id: 'a', code: 'SH-BBBBBB' }])).ok);
  assert.ok(!L.validateBackup(base([{ id: 'a', code: 'SH-AAAAAA' }, { id: 'b', code: 'SH-AAAAAA' }])).ok);
  assert.ok(!L.validateBackup(base([{ id: 'a', code: 'SH-AAAAAA', status: 'flying' }])).ok);
  assert.ok(!L.validateBackup(base([{ id: 'a', code: 'SH-AAAAAA', paid: -50 }])).ok);
  assert.ok(!L.validateBackup({ app: 'salihha', data: { jobs: [], inventory: [{ id: 'x', qty: -1 }] } }).ok);
  assert.ok(L.validateBackup(base([{ id: 'a', code: 'SH-AAAAAA', status: 'ready', parts: [] }])).ok);
});

test('worst-day: التصدير ما بيطلعش PIN المستخدمين', () => {
  const db = { users: [{ id: 'u1', name: 'مالك', pin: '1234' }], jobs: [] };
  const out = L.stripCredentials(db);
  assert.equal(out.users[0].pin, undefined);
  assert.equal(db.users[0].pin, '1234'); // الأصل ما اتلمسش
});

/* ---------- delivery atomicity: lock erased + status + balance ---------- */

test('worst-day: التسليم وحدة واحدة — حالة وقفل ورصيد ومؤقّت', () => {
  const job = {
    status: 'ready', lockCipher: { iv: 'x', data: 'y' }, labor: 300, discount: 0, paid: 100,
    parts: [{ price: 500, cost: 300, qty: 1 }], timerSec: 60, timerStartedAt: 1_000_000,
    history: [],
  };
  const now = new Date(1_000_000 + 90_000);
  const r = L.deliverJob(job, now);
  assert.equal(r.delivered, true);
  assert.equal(job.status, 'delivered');
  assert.equal(job.deliveredAt, now.toISOString());
  assert.equal(job.lockCipher, null);            // القفل اتمسح في نفس التعديل
  assert.equal(r.remaining, 700);                // الرصيد المتبقي مسجل زي ما هو، مش متصفّر
  assert.equal(job.paid, 100);
  assert.equal(job.timerSec, 150); assert.equal(job.timerStartedAt, null);
  assert.ok(job.history.some(h => h.text.includes('اتمسح رمز قفل')));
  // اللي هيتخزن (save واحدة) ما فيهوش أي أثر لرمز القفل
  assert.ok(!JSON.stringify(job).includes('"lockCipher":{"'));
});

test('worst-day: إعادة التسليم no-op — الضمان ما بيتمدّش والقفل ما بيرجعش', () => {
  const job = { status: 'ready', lockCipher: { iv: 'x', data: 'y' }, labor: 100, paid: 100, parts: [], history: [] };
  L.deliverJob(job, new Date('2026-12-01T10:00:00.000Z'));
  const again = L.deliverJob(job, new Date('2026-12-10T10:00:00.000Z'));
  assert.equal(again.delivered, false);
  assert.equal(job.deliveredAt, '2026-12-01T10:00:00.000Z'); // تاريخ أول تسليم ثابت
  assert.equal(job.lockCipher, null);
  assert.equal(job.history.filter(h => h.text.includes('اتمسح رمز قفل')).length, 1);
});

test('worst-day: رفض النسخة الاحتياطية لو فيها طريقة دفع أو تقييم أو عمولة فاسدة', () => {
  const mk = patch => ({ app: 'salihha', data: { jobs: [{ id: 'j1', status: 'delivered', ...patch }], inventory: [] } });
  assert.equal(L.validateBackup(mk({ payMethod: 'bitcoin' })).ok, false);
  assert.equal(L.validateBackup(mk({ rating: { stars: 9, comment: '' } })).ok, false);
  assert.equal(L.validateBackup(mk({ internalNotes: 'x'.repeat(2500) })).ok, false);
  assert.equal(L.validateBackup({ app: 'salihha', data: { jobs: [], inventory: [], users: [{ id: 'u1', name: 'فني', role: 'tech', commissionPct: 150 }] } }).ok, false);
  assert.equal(L.validateBackup(mk({ payMethod: 'instapay', rating: { stars: 5, comment: 'تمام' }, internalNotes: 'ملاحظة فنية' })).ok, true);
});
