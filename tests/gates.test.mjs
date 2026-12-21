// بوابات الحالة + منع الدفع المزدوج + تقرير قبل/بعد + طلب صيانة «يبدأ من»
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { seed } from '../js/seed.js';

const job = (o = {}) => ({ id: 'j1', code: 'SH-TEST1', customerName: 'عميل تجريبي', phone: '01000000000',
  brand: 'Samsung', model: 'A52', issue: 'مش بيشحن', status: 'diagnosing', quoteState: 'none',
  checklist: {}, postChecklist: {}, parts: [], labor: 0, discount: 0, paid: 0, payments: [], history: [], ...o });
const allOkPost = () => Object.fromEntries(L.CHECKLIST.map((_, i) => [i, 'ok']));

test('gate: مفيش موافقة سعر قبل تشخيص مسجل', () => {
  const j = job();
  assert.equal(L.canSendQuote(j).ok, false);
  assert.equal(L.statusGate(j, 'waiting_approval').ok, false);
  assert.equal(L.recordDiagnosis(j, '  ').ok, false);
  assert.equal(L.canSendQuote(j).ok, false);
  assert.equal(L.recordDiagnosis(j, 'سوكيت الشحن تالف — تغيير فلاتة', 'فني').ok, true);
  assert.equal(L.canSendQuote(j).ok, true);
  assert.equal(L.statusGate(j, 'waiting_approval').ok, true);
});

test('gate: قرار العميل واقف لو عرض السعر اتبعت من غير تشخيص (بيانات قديمة)', () => {
  const j = job({ status: 'waiting_approval', quoteState: 'pending' });
  assert.equal(L.canDecideQuote(j).ok, false);
  L.recordDiagnosis(j, 'بطارية منتفخة — تغيير بطارية');
  assert.equal(L.canDecideQuote(j).ok, true);
  j.quoteState = 'approved';
  assert.equal(L.canDecideQuote(j).ok, false); // مفيش قرار تاني على نفس العرض
});

test('gate: مفيش «جاهز» ولا تسليم قبل فحص جودة أخير كامل وسليم', () => {
  const j = job({ status: 'repairing' });
  assert.equal(L.statusGate(j, 'ready').ok, false);
  assert.equal(L.statusGate(j, 'delivered').ok, false); // مفيش قفز فوق «جاهز»
  j.postChecklist = allOkPost(); j.postChecklist[5] = 'issue';
  const g = L.statusGate(j, 'ready');
  assert.equal(g.ok, false); assert.match(g.error, /الشحن/);
  j.postChecklist[5] = 'ok'; delete j.postChecklist[11];
  assert.equal(L.statusGate(j, 'ready').ok, false); // بند لم يُفحص
  j.postChecklist[11] = 'ok';
  assert.equal(L.statusGate(j, 'ready').ok, true);
  j.status = 'ready'; j.postChecklist = {}; // قديم أصلًا جاهز: التسليم ما يتعطلش بأثر رجعي
  assert.equal(L.statusGate(j, 'delivered').ok, true);
});

test('payment: نفس معرّف الطلب ما يسجلش الدفعة مرتين', () => {
  const j = job();
  const a = L.recordPayment(j, { amount: 500, method: 'instapay', requestId: 'req-1' });
  const b = L.recordPayment(j, { amount: 500, method: 'instapay', requestId: 'req-1' });
  assert.equal(a.duplicate, false); assert.equal(b.duplicate, true);
  assert.equal(j.paid, 500); assert.equal(j.payments.length, 1);
  const c = L.recordPayment(j, { amount: 500, method: 'cash', requestId: 'req-2' });
  assert.equal(c.duplicate, false); assert.equal(j.paid, 1000); // دفعة جديدة حقيقية تعدي
  assert.equal(L.recordPayment(j, { amount: 0, requestId: 'req-3' }).ok, false);
  assert.equal(L.recordPayment(j, { amount: 100 }).ok, false); // من غير معرّف مفيش تسجيل
  assert.equal(j.paid, 1000);
});

test('payment: مدفوع قديم من غير دفتر يتحول لدفعة موثقة واحدة بس', () => {
  const j = job({ paid: 300, payMethod: 'wallet', payments: undefined });
  L.ensurePaymentLedger(j); L.ensurePaymentLedger(j);
  assert.equal(j.payments.length, 1); assert.equal(j.paid, 300);
  assert.equal(j.payments[0].method, 'wallet');
  const rows = L.paymentBreakdown({ jobs: [j], sales: [] });
  assert.equal(rows.find(r => r.id === 'wallet').repairs, 300);
});

test('payment: بيعة إكسسوار بنفس معرّف الطلب ما تتسجلش مرتين', () => {
  const sales = [];
  const sale = { id: 's1', requestId: 'sale-1', total: 210, items: [] };
  assert.equal(L.addSaleOnce(sales, sale).added, true);
  assert.equal(L.addSaleOnce(sales, { ...sale, id: 's2' }).added, false);
  assert.equal(sales.length, 1);
});

test('report: قبل/بعد بيحسب اللي اتصلح وما بيطلعش تكلفة ولا ربح', () => {
  const j = job({ checklist: { 0: true, 5: false }, postChecklist: allOkPost(),
    diagnosis: { note: 'سوكيت تالف' }, labor: 200,
    parts: [{ name: 'سوكيت', cost: 85, price: 200, qty: 1 }] });
  const r = L.beforeAfterReport(j, 'ورشة صَلِّحها');
  assert.equal(r.summary.fixed, 11); // كل اللي ما كانش متعلم شغال وبقى سليم
  assert.equal(r.summary.qualityComplete, true);
  assert.match(r.text, /تقرير قبل \/ بعد/);
  assert.match(r.text, /الشحن والمنفذ: به عطل ← سليم \(اتصلح\)/);
  assert.doesNotMatch(r.text, /85|ربح|تكلفة القطع/);
});

test('intake request: تحقق + نفس معرّف الطلب ما يعملش طلبين', () => {
  assert.equal(L.validateIntakeRequest({ customerName: 'أ', phone: '123', model: '', issue: '' }).ok, false);
  const v = L.validateIntakeRequest({ customerName: 'سارة محمود', phone: '01000000000',
    brand: 'Samsung', model: 'A14', issue: 'الشاشة بتومض' });
  assert.equal(v.ok, true);
  const reqs = [];
  const req = { id: 'r1', requestId: 'rq-1', status: 'new', ...v.value };
  assert.equal(L.addIntakeRequestOnce(reqs, req).added, true);
  assert.equal(L.addIntakeRequestOnce(reqs, { ...req, id: 'r2' }).added, false);
  assert.equal(reqs.length, 1);
});

test('backup: دفتر دفعات مكرر أو طلبات تالفة بتترفض', () => {
  const base = seed();
  const ok = L.validateBackup({ app: 'salihha', data: base });
  assert.equal(ok.ok, true, ok.error);
  const dup = structuredClone(base);
  dup.jobs[0].payments.push({ ...dup.jobs[0].payments[0] });
  assert.equal(L.validateBackup({ app: 'salihha', data: dup }).ok, false);
  const badReq = structuredClone(base);
  badReq.intakeRequests = [{ customerName: 5 }];
  assert.equal(L.validateBackup({ app: 'salihha', data: badReq }).ok, false);
});

test('seed: الديمو نفسه ملتزم بالبوابات وأرقامه مستحيلة', () => {
  const db = seed();
  for (const j of db.jobs) {
    assert.equal(j.phone, '01000000000');
    if (['waiting_approval', 'waiting_parts', 'repairing', 'ready', 'delivered'].includes(j.status))
      assert.equal(L.hasDiagnosis(j), true, `${j.code} من غير تشخيص`);
    if (['ready', 'delivered'].includes(j.status))
      assert.equal(L.qualityGate(j).complete, true, `${j.code} جاهز/متسلم من غير فحص كامل`);
    assert.equal(j.paid, j.payments.reduce((s, p) => s + p.amount, 0));
  }
  assert.equal(db.intakeRequests[0].phone, '01000000000');
  assert.equal(L.isDemoPhone(db.intakeRequests[0].phone), true);
});

test('release workflow publishes honest debug prerelease and customer report hides secrets', async () => {
  const { readFileSync } = await import('node:fs');
  const wf = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');
  assert.ok(wf.includes('contents: write') && wf.includes('--prerelease') && wf.includes('--notes-file'));
  assert.ok(wf.includes('KEYSTORE_BASE64') && wf.includes('KEYSTORE_PASSWORD') && wf.includes('KEY_ALIAS') && wf.includes('KEY_PASSWORD'));
  const rep = L.beforeAfterReport({ brand: 'Samsung', model: 'A52', code: 'SH-1', issue: 'شاشة', checklist: [1, 0], postChecklist: { 0: 'ok', 1: 'ok' }, parts: [{ name: 'شاشة', cost: 400, price: 800, qty: 1 }], lockCipher: { iv: 'x', data: 'y' }, internalNotes: 'سري' }, 'ورشة تجريبية');
  assert.ok(!rep.text.includes('400') && !rep.text.includes('سري') && !rep.text.includes('lockCipher'));
});
