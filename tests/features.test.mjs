// 1.2.0: قوالب أعطال/سعر موديل/«مش متسعّر»، فحص ضمان وارتجاع،
// «محتاج تدخّل دلوقتي»، تكرار رقم تحويل، نسخ أمان دوّارة
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { seed } from '../js/seed.js';

const job = (o = {}) => ({ id: 'j1', code: 'SH-TEST1', customerName: 'عميل تجريبي', phone: '01000000000',
  brand: 'iPhone', model: '11', issue: 'شاشة مكسورة', status: 'received', quoteState: 'none',
  checklist: {}, postChecklist: {}, parts: [], labor: 0, discount: 0, paid: 0, payments: [],
  history: [], warrantyDays: 30, createdAt: '2026-12-20T10:00:00.000Z', ...o });
const tpl = (o = {}) => ({ id: 'tpl1', name: 'تغيير شاشة', price: null, warrantyDays: 90,
  warrantyText: 'بشرط عدم الكسر', modelPrices: [
    { match: 'iPhone 11', price: 2400 }, { match: 'iPhone 11 Pro', price: 3200 },
    { match: 'Samsung A52', price: 1800 }, { match: 'iPhone 12', price: null }], ...o });

test('template: الأدق للموديل يطبق، والأعم يشمل الأخص، والأخص ما ينطبقش على الأعم', () => {
  assert.equal(L.resolveTemplatePrice(tpl(), 'iPhone', '11').amount, 2400);
  assert.equal(L.resolveTemplatePrice(tpl(), 'iPhone', '11 Pro').amount, 3200); // الأدق
  assert.equal(L.resolveTemplatePrice(tpl(), 'iPhone', '11 Pro Max').amount, 3200); // عيلة 11 Pro
  const onlyPro = tpl({ modelPrices: [{ match: 'iPhone 11 Pro', price: 3200 }] });
  assert.equal(L.resolveTemplatePrice(onlyPro, 'iPhone', '11').priced, false); // سعر Pro مش للأساسي
  assert.equal(L.resolveTemplatePrice(tpl(), 'Samsung', 'A52').amount, 1800);
  assert.equal(L.resolveTemplatePrice(tpl(), 'samsung', 'a52').amount, 1800); // حالة الحروف مش فارقة
});

test('template: سعر ناقص يتعلّم «مش متسعّر» ولا يتخمّن، والصفر سعر حقيقي', () => {
  const r = L.resolveTemplatePrice(tpl(), 'iPhone', '12'); // سطر موديل من غير سعر
  assert.equal(r.priced, false); assert.equal(r.amount, null); assert.equal(r.label, 'مش متسعّر');
  assert.equal(L.resolveTemplatePrice(tpl(), 'Xiaomi', 'Note 11').priced, false); // لا موديل ولا أساسي
  const base = L.resolveTemplatePrice(tpl({ price: 700 }), 'Xiaomi', 'Note 11');
  assert.deepEqual([base.priced, base.amount, base.source], [true, 700, 'base']);
  const free = L.resolveTemplatePrice(tpl({ price: 0, modelPrices: [] }), 'iPhone', '11');
  assert.deepEqual([free.priced, free.amount], [true, 0]);
});

test('template: التحقق وparse سطور الموديلات', () => {
  assert.equal(L.validateFaultTemplate({ name: 'x' }).ok, false);
  assert.equal(L.validateFaultTemplate({ name: 'شاشة', price: -5 }).ok, false);
  assert.equal(L.validateFaultTemplate({ name: 'شاشة', price: '', warrantyDays: 90 }).value.price, null);
  const p = L.parseModelPrices('iPhone 11 = 2400\nSamsung A52 =\nسوكيت: 400');
  assert.equal(p.ok, true);
  assert.deepEqual(p.value, [{ match: 'iPhone 11', price: 2400 },
    { match: 'Samsung A52', price: null }, { match: 'سوكيت', price: 400 }]);
});

test('template: التطبيق يحفظ السعر المتفق والضمان من غير ما يلمس إجمالي التذكرة', () => {
  const j = job({ labor: 300, parts: [{ name: 'شاشة', cost: 1450, price: 2100, qty: 1 }] });
  const q = L.applyTemplate(j, tpl());
  assert.equal(q.amount, 2400); assert.equal(j.faultType, 'تغيير شاشة'); assert.equal(j.warrantyDays, 90);
  assert.equal(L.jobTotals(j).total, 2400); // قطع + مصنعية زي ما هي، مفيش حساب مزدوج
  const j2 = job({ model: '12' });
  assert.equal(L.applyTemplate(j2, tpl()).priced, false);
  assert.equal(L.jobTotals(j2).total, 0);
});

test('warranty: فحص برقم إيصال/IMEI/موبايل واستلام مربوط بأولوية ومن غير تكلفة', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const orig = job({ status: 'delivered', deliveredAt: '2026-12-10T10:00:00Z', warrantyDays: 90,
    imei: '356982104451209', faultType: 'تغيير شاشة', labor: 300, paid: 2400,
    diagnosis: { note: 'شاشة مكسورة — تغيير كاملة', by: 'فني', at: '2026-12-09T10:00:00Z' } });
  for (const q of ['SH-TEST1', 'sh-test', '356982104451209', '01000000000', '+201000000000']) {
    const hits = L.warrantyLookup([orig], q, now);
    assert.equal(hits.length, 1, q); assert.equal(hits[0].warranty.active, true, q);
  }
  assert.equal(L.warrantyLookup([orig], 'SH-XXXXXX', now).length, 0);
  assert.equal(L.warrantyLookup([job()], 'SH-TEST1', now).length, 0); // لسه ما اتسلّمش
  const claim = L.makeWarrantyClaim(orig, { code: 'SH-CLM001', token: 't', by: 'فني', now });
  assert.equal(claim.warrantyOf, orig.id); assert.equal(claim.priority, 'urgent');
  assert.equal(claim.priceQuote.amount, 0); assert.equal(L.jobTotals(claim).total, 0);
  assert.equal(claim.faultType, 'تغيير شاشة'); assert.equal(claim.lockCipher ?? null, null);
  assert.equal(L.warrantyLookup([orig, claim], 'SH-TEST1', now)[0].openClaim.code, 'SH-CLM001');
});

test('warranty: نسبة الارتجاع والربح لكل نوع عطل من غير تخفيف بالمطالبات', () => {
  const mk = (id, faultType, o = {}) => job({ id, code: 'SH-' + id, faultType, status: 'delivered',
    deliveredAt: '2026-12-01T10:00:00Z', labor: 200, ...o });
  const jobs = [mk('a', 'تغيير شاشة'), mk('b', 'تغيير شاشة'), mk('c', 'تغيير شاشة'), mk('d', 'تغيير شاشة'),
    mk('e', 'سوكيت شحن'), job({ id: 'w1', code: 'SH-w1', warrantyOf: 'a', faultType: 'تغيير شاشة',
      status: 'delivered', deliveredAt: '2026-12-20T10:00:00Z' })];
  const rows = L.faultStats(jobs);
  const screen = rows.find(r => r.faultType === 'تغيير شاشة');
  assert.deepEqual([screen.delivered, screen.claims, screen.rate], [4, 1, 25]);
  assert.equal(rows.find(r => r.faultType === 'سوكيت شحن').rate, 0);
});

test('needs-action: مجموعات من غير تكرار + دخل متوقع', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const jobs = [
    job({ id: 'ready4', status: 'ready', readyAt: '2026-12-19T10:00:00Z', labor: 500 }),       // جاهز 4 أيام
    job({ id: 'ready1', status: 'ready', readyAt: '2026-12-22T10:00:00Z', labor: 300 }),       // جاهز امبارح: مش تدخّل
    job({ id: 'debtor', status: 'delivered', deliveredAt: '2026-12-20T10:00:00Z', labor: 400, paid: 300 }),
    job({ id: 'late', status: 'waiting_parts', promisedAt: '2026-12-21', labor: 250 }),        // متأخر + قطع: مجموعة واحدة
    job({ id: 'approval', status: 'waiting_approval', labor: 700 }),
    job({ id: 'parts', status: 'waiting_parts', labor: 100 }),
    job({ id: 'open', status: 'repairing', labor: 900 }),
  ];
  const na = L.needsAction(jobs, now);
  assert.deepEqual(na.readyStale.map(j => j.id), ['ready4']);
  assert.deepEqual(na.debtors.map(j => j.id), ['debtor']);
  assert.deepEqual(na.late.map(j => j.id), ['late']);
  assert.deepEqual(na.waitingApproval.map(j => j.id), ['approval']);
  assert.deepEqual(na.waitingParts.map(j => j.id), ['parts']);
  assert.equal(na.count, 5);
  assert.equal(na.expected.readyRemaining, 800);
  assert.equal(na.expected.debtorRemaining, 100);
  assert.equal(na.expected.collectableNow, 900);
  assert.equal(na.expected.openRemaining, 500 + 300 + 250 + 700 + 100 + 900);
});

test('transfer: تكرار رقم العملية يتلقط عبر التذاكر والمبيعات مهما اختلفت الصياغة', () => {
  const j = job();
  L.recordPayment(j, { amount: 500, method: 'instapay', requestId: 'r1', transferRef: 'IP-123 456' });
  assert.equal(j.payments[0].transferRef, 'IP-123 456');
  const db = { jobs: [j], sales: [{ id: 's1', requestId: 'sale1', total: 210, payMethod: 'wallet', transferRef: 'wl-9999' }] };
  assert.equal(L.findDuplicateTransfer(db, 'ip123456').length, 1);
  assert.equal(L.findDuplicateTransfer(db, 'IP 123-456')[0].code, 'SH-TEST1');
  assert.equal(L.findDuplicateTransfer(db, 'WL9999')[0].kind, 'sale');
  assert.equal(L.findDuplicateTransfer(db, 'IP123456', { excludeRequestId: 'r1' }).length, 0); // نفس الطلب مش تكرار
  assert.equal(L.findDuplicateTransfer(db, 'NEW-7777').length, 0);
  assert.equal(L.findDuplicateTransfer(db, '12').length, 0); // قصير جدًا ما يعملش تنبيه كاذب
});

test('backup: نسخ دوّارة آخر 3 من غير PIN، والنسخة الاحتياطية تقبل القوالب وترفض التالف', () => {
  const db = seed();
  db.users[0].pinHash = 'pbkdf2$secret';
  let list = [];
  for (let i = 0; i < 5; i++) list = L.rotateSnapshots(list, L.makeSnapshot(db, 'نسخة ' + i,
    new Date(`2026-12-2${i}T10:00:00Z`)));
  assert.equal(list.length, 3);
  assert.equal(list[0].label, 'نسخة 4');
  assert.equal(JSON.stringify(list).includes('pbkdf2$secret'), false);
  assert.ok(db.faultTemplates.length >= 3);
  assert.equal(L.validateBackup({ app: 'salihha', data: L.stripCredentials(db) }).ok, true);
  const bad = structuredClone(L.stripCredentials(db));
  bad.faultTemplates = [{ name: 'شاشة', price: -1 }];
  assert.equal(L.validateBackup({ app: 'salihha', data: bad }).ok, false);
  const badRef = structuredClone(L.stripCredentials(db));
  badRef.jobs[0].payments = [{ amount: 100, requestId: 'x', method: 'instapay', transferRef: 'x'.repeat(61) }];
  assert.equal(L.validateBackup({ app: 'salihha', data: badRef }).ok, false);
});

test('seed: قوالب ومدين ومتأخر جاهزين للعرض وأرقام تجريبية مستحيلة بس', () => {
  const db = seed();
  assert.ok(db.faultTemplates.some(t => t.price == null
    && !(t.modelPrices || []).some(e => e.price != null))); // مثال «مش متسعّر»
  const na = L.needsAction(db.jobs);
  assert.ok(na.debtors.length >= 1); assert.ok(na.late.length >= 1); assert.ok(na.readyStale.length >= 1);
  for (const j of db.jobs) assert.equal(j.phone, '01000000000');
});

test('1.3.0 درجات قطعة: اختيار العميل يتسجل بسعره وضمانه، وبلا سعر = مش متسعّرة', () => {
  const parsed = L.parseGrades('أصلي = 3200 = 180\nمجدّد = 2400 =\nتجاري = = 30');
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.value[1], { name: 'مجدّد', price: 2400, warrantyDays: null });
  assert.equal(parsed.value[2].price, null);
  const v = L.validateFaultTemplate({ name: 'تغيير شاشة', price: 2000, warrantyDays: 90, grades: parsed.value });
  assert.equal(v.ok, true);
  assert.equal(L.validateFaultTemplate({ name: 'شاشة', grades: [{ name: 'أصلي', price: 1 }, { name: 'أصلي', price: 2 }] }).ok, false);
  const tpl = { id: 'tpl_g', ...v.value };
  const j = { brand: 'iPhone', model: '11', history: [] };
  const q = L.applyTemplate(j, tpl, new Date(), { grade: 'أصلي' });
  assert.equal(q.grade, 'أصلي'); assert.equal(q.amount, 3200); assert.equal(q.source, 'grade');
  assert.equal(j.warrantyDays, 180); // ضمان الدرجة يقدّم على ضمان القالب
  assert.match(j.history[0].text, /درجة «أصلي» اختارها العميل/);
  const j2 = { brand: 'iPhone', model: '11', history: [] };
  const q2 = L.applyTemplate(j2, tpl, new Date(), { grade: 'تجاري' });
  assert.equal(q2.priced, false); assert.equal(q2.amount, null); // ما رجعش لسعر القالب في صمت
  assert.equal(j2.warrantyDays, 30);
  const j3 = { brand: 'iPhone', model: '11', history: [] };
  assert.equal(L.applyTemplate(j3, tpl).amount, 2000); // من غير درجة: سعر القالب زي ما كان
  assert.equal(L.validateBackup({ app: 'salihha', data: { jobs: [], inventory: [], faultTemplates: [tpl] } }).ok, true);
  const badGrade = structuredClone(tpl); badGrade.grades = [{ name: 'أصلي', price: -5 }];
  assert.equal(L.validateBackup({ app: 'salihha', data: { jobs: [], inventory: [], faultTemplates: [badGrade] } }).ok, false);
});

test('1.3.0 أدلة الاستلام ورسالة حالة واتساب من مرحلة التذكرة', () => {
  const full = { checklist: Object.fromEntries(L.CHECKLIST.map((_, i) => [i, true])),
    photos: ['data:image/jpeg;base64,x'], signature: 'data:image/png;base64,y', conditionNotes: 'خدش في الضهر' };
  const ev = L.intakeEvidence(full);
  assert.equal(ev.complete, true); assert.equal(ev.missing.length, 0); assert.equal(ev.photos, 1);
  const ev2 = L.intakeEvidence({ checklist: { 0: true }, photos: [], signature: null });
  assert.equal(ev2.complete, false);
  assert.ok(ev2.missing.some(m => m.includes('صور')) && ev2.missing.some(m => m.includes('توقيع')));
  const job = { customerName: 'عميل تجريبي', phone: '01000000000', brand: 'Samsung', model: 'A52',
    code: 'SH-ABC234', status: 'waiting_parts', parts: [], labor: 0, discount: 0, paid: 0,
    internalNotes: 'ملاحظة داخلية سرية',
    priceQuote: { faultType: 'تغيير شاشة', grade: 'مجدّد', priced: true, amount: 2400, warrantyDays: 90 } };
  const msg = L.waStatusMessage(job, 'ورشة تجريبية');
  assert.match(msg, /مستني قطعة الغيار/); assert.match(msg, /درجة «مجدّد»/); assert.match(msg, /SH-ABC234/);
  assert.equal(msg.includes('سرية'), false); // ملاحظات داخلية ما تطلعش للعميل
  assert.match(L.waStatusMessage({ ...job, status: 'ready' }, 'ورشة'), /جاهز للاستلام/);
  assert.match(L.waStatusMessage({ ...job, status: 'diagnosing' }, 'ورشة'), /قيد الفحص/);
  assert.equal(L.waLink(job.phone, msg), '#demo-phone'); // رقم تجريبي: واتساب معطل
});
