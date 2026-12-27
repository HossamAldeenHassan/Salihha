// صَلِّحها — طبقة منطق نقية قابلة للاختبار (بدون DOM)
// Pure logic layer: money, statuses, alerts, warranty, phone, QR encoder.

export const STATUSES = [
  { id: 'received',        label: 'تم الاستلام',        short: 'استلام',   color: '#64748b' },
  { id: 'diagnosing',      label: 'قيد الفحص',          short: 'فحص',      color: '#b45309' },
  { id: 'waiting_approval',label: 'مستني موافقة العميل',short: 'موافقة',   color: '#be185d' },
  { id: 'waiting_parts',   label: 'مستني قطع غيار',     short: 'قطع',      color: '#7c3aed' },
  { id: 'repairing',       label: 'قيد الإصلاح',        short: 'إصلاح',    color: '#0369a1' },
  { id: 'ready',           label: 'جاهز للاستلام',      short: 'جاهز',     color: '#15803d' },
  { id: 'delivered',       label: 'تم التسليم',         short: 'اتسلّم',   color: '#0b3b39' },
  { id: 'cancelled',       label: 'ملغي',               short: 'ملغي',     color: '#991b1b' },
];
export const statusOf = id => STATUSES.find(s => s.id === id) || STATUSES[0];
export const OPEN_STATUSES = STATUSES.map(s => s.id).filter(id => id !== 'delivered' && id !== 'cancelled');

export const CHECKLIST = [
  'الشاشة سليمة بدون كسر', 'اللمس شغال في كل الشاشة', 'الكاميرا الأمامية', 'الكاميرا الخلفية',
  'السماعة والمايك', 'الشحن والمنفذ', 'البصمة / Face ID', 'الأزرار (باور وصوت)',
  'الشبكة والواي فاي', 'البطارية سليمة (بدون انتفاخ)', 'الجسم سليم بدون خدوش أو صدمات', 'لا توجد آثار مياه أو رطوبة',
];

export const PAYMENT_METHODS = [
  { id: 'cash', label: 'نقدي' },
  { id: 'instapay', label: 'إنستاباي' },
  { id: 'wallet', label: 'محفظة إلكترونية' },
  { id: 'card', label: 'بطاقة' },
];
export const payMethodLabel = id => (PAYMENT_METHODS.find(m => m.id === id) || PAYMENT_METHODS[0]).label;
export const POST_CHECK_STATES = ['untested', 'ok', 'issue'];

/* ---------- بوابات الحالة: تشخيص قبل موافقة السعر، وفحص جودة أخير قبل «جاهز» ----------
   البوابة بتتطبق على الانتقال نفسه (لوحة/سحب/أزرار/رابط العميل) مش على زرار واحد،
   فمفيش طريق جانبي يوصل لـ«مستني موافقة» من غير تشخيص مسجل، ولا لـ«جاهز/اتسلّم»
   وفحص الجودة ناقص أو فيه بند «به عطل». التذاكر القديمة اللي أصلًا في المرحلة
   بتفضل زي ما هي (البوابة على الانتقال الجديد بس) ومش بنخترع لها فحص ما حصلش. */
export const diagnosisNote = job => String(job?.diagnosis?.note || job?.diagnosisNote || '').trim();
export const hasDiagnosis = job => diagnosisNote(job).length >= 3;
export function recordDiagnosis(job, note, by = '', now = new Date()) {
  const text = String(note || '').trim().slice(0, 1000);
  if (text.length < 3) return { ok: false, error: 'اكتب نتيجة التشخيص الأول (العطل وسببه) قبل أي عرض سعر' };
  job.diagnosis = { note: text, by: String(by || '').slice(0, 80), at: now.toISOString() };
  job.history = job.history || [];
  job.history.push({ at: now.toISOString(), text: `اتسجل التشخيص: ${text}` });
  return { ok: true, diagnosis: job.diagnosis };
}
export function qualityGate(job) {
  const post = job?.postChecklist || {};
  const ok = CHECKLIST.filter((_, i) => post[i] === 'ok').length;
  const issue = CHECKLIST.filter((_, i) => post[i] === 'issue');
  const untested = CHECKLIST.filter((_, i) => post[i] !== 'ok' && post[i] !== 'issue');
  return { okCount: ok, total: CHECKLIST.length, issue, untested,
    complete: ok === CHECKLIST.length,
    error: issue.length ? `لسه فيه عطل في فحص الجودة: ${issue.join('، ')} — صلّحه وعلّمه «سليم» قبل «جاهز»`
      : untested.length ? `فحص الجودة الأخير ناقص (${ok}/${CHECKLIST.length} سليم) — كمّل البنود اللي لسه «لم يُفحص» قبل «جاهز»` : '' };
}
// هل الانتقال للحالة دي مسموح؟ بيرجع سبب الرفض بالعربي عشان يظهر للمستخدم زي ما هو
export function statusGate(job, next) {
  if (!job || job.status === next) return { ok: true };
  if (next === 'waiting_approval' && !hasDiagnosis(job))
    return { ok: false, gate: 'diagnosis', error: 'مفيش موافقة على سعر قبل التشخيص — سجّل نتيجة الفحص في التذكرة الأول' };
  if ((next === 'ready' || next === 'delivered') && job.status !== 'ready' && job.status !== 'delivered') {
    const q = qualityGate(job);
    if (!q.complete) return { ok: false, gate: 'quality', error: q.error, quality: q };
  }
  return { ok: true };
}
export const canSendQuote = job => hasDiagnosis(job)
  ? { ok: true } : { ok: false, gate: 'diagnosis', error: 'مفيش عرض سعر قبل التشخيص — سجّل نتيجة الفحص في التذكرة الأول' };
export const canDecideQuote = job => (job?.quoteState !== 'pending')
  ? { ok: false, error: 'مفيش عرض سعر مستني رد دلوقتي' }
  : hasDiagnosis(job) ? { ok: true }
  : { ok: false, gate: 'diagnosis', error: 'الموافقة واقفة لحد ما الورشة تسجل التشخيص — كلّم الورشة' };

/* ---------- دفتر دفعات بمنع تكرار (idempotency) ----------
   كل دفعة ليها requestId ثابت من لحظة فتح نموذج الدفع: الدوسة المزدوجة أو إعادة
   المحاولة بنفس المعرّف بترجع «مسجلة أصلًا» من غير ما تزود المدفوع مليم.
   المدفوع الكلي (paid) بيتحسب من الدفتر، فمفيش رقمين يختلفوا. */
export function ensurePaymentLedger(job, now = new Date()) {
  if (!Array.isArray(job.payments)) job.payments = [];
  const paid = Math.max(0, Number(job.paid) || 0);
  const sum = job.payments.reduce((s, p) => s + Math.max(0, Number(p.amount) || 0), 0);
  if (paid > sum) job.payments.push({ id: uid('pay'), requestId: `legacy:${job.id || 'job'}`,
    amount: paid - sum, method: PAYMENT_METHODS.some(m => m.id === job.payMethod) ? job.payMethod : 'cash',
    at: job.createdAt || now.toISOString(), note: 'مدفوع مسجل قبل دفتر الدفعات' });
  job.paid = job.payments.reduce((s, p) => s + Math.max(0, Number(p.amount) || 0), 0);
  return job.payments;
}
export function recordPayment(job, { amount, method = 'cash', requestId, note = '', by = '', transferRef = '' } = {}, now = new Date()) {
  ensurePaymentLedger(job, now);
  const amt = Math.round((Number(amount) || 0) * 100) / 100;
  if (!requestId) return { ok: false, error: 'الدفعة من غير معرّف طلب — حدّث الصفحة وحاول تاني' };
  const dup = job.payments.find(p => p.requestId === requestId);
  if (dup) return { ok: true, duplicate: true, payment: dup, paid: job.paid };
  if (!(amt > 0)) return { ok: false, error: 'اكتب مبلغ دفعة أكبر من صفر' };
  if (!PAYMENT_METHODS.some(m => m.id === method)) return { ok: false, error: 'طريقة دفع غير معروفة' };
  const payment = { id: uid('pay'), requestId: String(requestId).slice(0, 120), amount: amt,
    method, at: now.toISOString(), note: String(note || '').slice(0, 200), by: String(by || '').slice(0, 80),
    ...(String(transferRef || '').trim() ? { transferRef: String(transferRef).trim().slice(0, 60) } : {}) };
  job.payments.push(payment);
  job.paid = job.payments.reduce((s, p) => s + Math.max(0, Number(p.amount) || 0), 0);
  job.payMethod = method;
  job.history = job.history || [];
  job.history.push({ at: now.toISOString(), text: `اتسجلت دفعة ${money(amt)} (${payMethodLabel(method)}) — إجمالي المدفوع ${money(job.paid)}` });
  return { ok: true, duplicate: false, payment, paid: job.paid };
}
// بيع إكسسوار مرة واحدة: نفس requestId (دوسة مزدوجة على «إتمام البيع») ما يعملش بيعتين
export function addSaleOnce(sales, sale) {
  const dup = sale.requestId && sales.find(s => s.requestId === sale.requestId);
  if (dup) return { added: false, sale: dup };
  sales.unshift(sale);
  return { added: true, sale };
}

/* ---------- تقرير قبل / بعد ----------
   بيقارن فحص الاستلام (قبل) بفحص الجودة بعد الإصلاح (بعد) بند بند، من غير
   تكلفة/ربح/ملاحظات داخلية — صالح يتبعت للعميل زي ما هو. */
export function beforeAfterReport(job, shop = 'ورشة صَلِّحها') {
  const rows = CHECKLIST.map((label, i) => {
    const before = job.checklist?.[i] ? 'ok' : 'issue';
    const raw = job.postChecklist?.[i];
    const after = raw === 'ok' || raw === 'issue' ? raw : 'untested';
    return { label, before, after, fixed: before === 'issue' && after === 'ok',
      regressed: before === 'ok' && after === 'issue' };
  });
  const t = jobTotals(job);
  const q = qualityGate(job);
  const summary = { fixed: rows.filter(r => r.fixed).length,
    stillIssue: rows.filter(r => r.after === 'issue').length,
    untested: rows.filter(r => r.after === 'untested').length,
    okAfter: q.okCount, total: q.total, qualityComplete: q.complete };
  const mark = v => v === 'ok' ? 'سليم' : v === 'issue' ? 'به عطل' : 'لم يُفحص';
  const lines = [
    `تقرير قبل / بعد — ${shop}`,
    `الجهاز: ${job.brand || ''} ${job.model || ''} · كود التتبع: ${job.code || ''}`,
    `العطل المُبلّغ: ${job.issue || '—'}`,
    ...(hasDiagnosis(job) ? [`التشخيص: ${diagnosisNote(job)}`] : []),
    ...(job.parts?.length ? [`القطع المركّبة: ${job.parts.map(p => `${p.name} ×${p.qty}`).join('، ')}`] : []),
    'الفحص قبل ← بعد:',
    ...rows.map(r => `- ${r.label}: ${mark(r.before)} ← ${mark(r.after)}${r.fixed ? ' (اتصلح)' : ''}`),
    `النتيجة: ${summary.okAfter}/${summary.total} بند سليم بعد الإصلاح${summary.fixed ? `، منها ${summary.fixed} كان به عطل واتصلح` : ''}${summary.stillIssue ? `، ولسه ${summary.stillIssue} به عطل` : ''}${summary.untested ? `، و${summary.untested} لم يُفحص` : ''}.`,
    `الإجمالي ${money(t.total)} · المدفوع ${money(t.paid)} · المتبقي ${money(t.remaining)}`,
    ...(job.priceQuote?.grade ? [`درجة القطعة اللي اختارها العميل: «${job.priceQuote.grade}»`] : []),
    ...(job.priceQuote?.priced && job.priceQuote.source !== 'warranty'
      ? [`السعر المتفق مبدئيًا لقالب «${job.priceQuote.faultType}»: ${money(job.priceQuote.amount)}`] : []),
    ...(job.warrantyDays ? [`الضمان: ${job.warrantyDays} يوم على نفس العطل من التسليم`] : []),
    ...(job.priceQuote?.warrantyText ? [`شروط الضمان: ${job.priceQuote.warrantyText}`] : []),
  ];
  return { rows, summary, totals: t, text: lines.join('\n') };
}

/* ---------- طلب صيانة «يبدأ من» العميل ----------
   العميل يبدأ الطلب قبل ما ييجي (اسم/موبايل/جهاز/عطل)، والورشة تحوّله لتذكرة
   استلام. محلي على نفس الجهاز دلوقتي وده مكتوب في الواجهة بصراحة؛ السعر
   النهائي بعد التشخيص وموافقة العميل — «يبدأ من» سعر فحص استرشادي بس لو
   الورشة حددته، مش وعد بسعر إصلاح. */
export function validateIntakeRequest(r = {}) {
  const clean = { customerName: String(r.customerName || '').trim().slice(0, 120),
    phone: String(r.phone || '').trim().slice(0, 30),
    brand: String(r.brand || '').trim().slice(0, 60), model: String(r.model || '').trim().slice(0, 60),
    issue: String(r.issue || '').trim().slice(0, 1000),
    preferredTime: String(r.preferredTime || '').trim().slice(0, 120) };
  if (clean.customerName.length < 2) return { ok: false, error: 'اكتب اسمك' };
  if (!isValidPhoneEG(clean.phone) && !isDemoPhone(clean.phone)) return { ok: false, error: 'رقم الموبايل مش مصري صحيح — راجعه' };
  if (!clean.model) return { ok: false, error: 'اكتب موديل الجهاز' };
  if (clean.issue.length < 3) return { ok: false, error: 'اكتب العطل باختصار' };
  return { ok: true, value: clean };
}
export function addIntakeRequestOnce(requests, req) {
  const dup = req.requestId && requests.find(r => r.requestId === req.requestId);
  if (dup) return { added: false, request: dup };
  requests.unshift(req);
  return { added: true, request: req };
}

export const money = n => `${Math.round(Number(n) || 0).toLocaleString('en-US')} ج.م`;
// أرقام كبيرة في عناوين الداشبورد: مختصرة بدون كسور عشان ما تفيضش (الرقم الدقيق في التفاصيل)
export const moneyCompact = n => { const v = Math.round(Number(n) || 0);
  return Math.abs(v) < 1000000 ? money(v)
    : `${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0 }).format(v)} ج.م`; };
// اسم العميل: الأول + العيلة، بدون قصّ بنقط
export const displayName = name => { const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  return w.length <= 2 ? w.join(' ') : `${w[0]} ${w[w.length - 1]}`; };
export const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// كود تتبع قصير سهل النطق في التليفون (بدون حروف ملخبطه 0/O/1/I)
export function trackingCode(seed = Math.random) {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += abc[Math.floor(seed() * abc.length)];
  return 'SH-' + s;
}
// كود فريد فعلًا: التصادم ممكن نظريًا، فنتأكد ضد الأكواد الموجودة قبل الاستخدام
export function uniqueTrackingCode(existing = [], seed = Math.random) {
  const taken = new Set(existing);
  for (let i = 0; i < 100; i++) { const c = trackingCode(seed); if (!taken.has(c)) return c; }
  throw new Error('مش قادر أولّد كود تتبع فريد');
}
// إضافة تذكرة مرة واحدة بس: نفس requestId (دوسة مزدوجة/إعادة محاولة) أو نفس الكود = مش تذكرة جديدة
export function addJobOnce(jobs, job) {
  const dup = jobs.find(j => (job.requestId && j.requestId === job.requestId) || j.code === job.code);
  if (dup) return { added: false, job: dup };
  jobs.unshift(job);
  return { added: true, job };
}
// مطالبة ضمان مفتوحة لنفس التذكرة الأصلية؟ (دوسة مزدوجة ما تفتحش مطالبتين)
export const findOpenWarrantyClaim = (jobs, jobId) =>
  jobs.find(j => j.warrantyOf === jobId && !['delivered', 'cancelled'].includes(j.status)) || null;

// توكن موافقة/تتبع: عشوائي طويل، في النسخة الأونلاين يتحقق منه السيرفر وينتهي بوقت
export function makeToken(bytes = 18) {
  const a = new Uint8Array(bytes);
  (globalThis.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.floor(Math.random() * 256));
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function normalizePhoneEG(raw = '') {
  let d = String(raw).replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('0020')) d = d.slice(4);
  if (d.startsWith('20') && d.length === 12) return d;
  if (d.startsWith('0') && d.length === 11) return '20' + d.slice(1);
  if (d.length === 10 && d.startsWith('1')) return '20' + d;
  return d;
}
export const isValidPhoneEG = raw => /^20(10|11|12|15)\d{8}$/.test(normalizePhoneEG(raw));
export const DEMO_PHONE = '01000000000';
export const isDemoPhone = raw => normalizePhoneEG(raw) === '201000000000';
const LEGACY_DEMO_PHONES = new Set(['01012345678','01123456789','01234567890','01555667788','01098765432','01144556677','01277889900','01033445566','01512349876','01199887766','01012340000']);
export const sanitizeDemoPhones = db => { if(!db||typeof db!=='object') return db; for(const j of db.jobs||[]) if(LEGACY_DEMO_PHONES.has(String(j.phone||'').replace(/\D/g,''))) j.phone=DEMO_PHONE; if(db.shop&&LEGACY_DEMO_PHONES.has(String(db.shop.phone||'').replace(/\D/g,''))) db.shop.phone=DEMO_PHONE; return db; };

export const daysBetween = (a, b) => Math.floor((new Date(b) - new Date(a)) / 86400000);

// جهاز جاهز والعميل ماجاش: درجات 7 / 15 / 30 يوم
export function forgottenTier(job, now = new Date()) {
  if (job.status !== 'ready' || !job.readyAt) return null;
  const d = daysBetween(job.readyAt, now);
  if (d >= 30) return { tier: 30, days: d, label: 'منسي من شهر+' };
  if (d >= 15) return { tier: 15, days: d, label: 'منسي من أسبوعين+' };
  if (d >= 7)  return { tier: 7,  days: d, label: 'منسي من أسبوع+' };
  return null;
}

const lineQty = q => q === undefined || q === null ? 1 : Math.max(0, Number(q) || 0);
export function jobTotals(job) {
  const parts = (job.parts || []).reduce((s, p) => s + Math.max(0, Number(p.price) || 0) * lineQty(p.qty), 0);
  const partsCost = (job.parts || []).reduce((s, p) => s + Math.max(0, Number(p.cost) || 0) * lineQty(p.qty), 0);
  const labor = Number(job.labor) || 0;
  const discount = Number(job.discount) || 0;
  const total = Math.max(0, parts + labor - discount);
  const paid = Number(job.paid) || 0;
  return { parts, partsCost, labor, discount, total, paid, remaining: Math.max(0, total - paid), profit: total - partsCost };
}

// الربح الحقيقي = (صيانة اتسلّمت + مبيعات إكسسوار) − تكلفة القطع − مصروفات − مرتجعات
export function trueProfit({ jobs = [], sales = [], expenses = [] } = {}) {
  let repairRevenue = 0, repairPartsCost = 0, delivered = 0;
  for (const j of jobs) {
    if (j.status !== 'delivered') continue;
    const t = jobTotals(j);
    repairRevenue += t.total; repairPartsCost += t.partsCost; delivered++;
  }
  let posRevenue = 0, posCost = 0;
  for (const s of sales) for (const it of (s.items || [])) {
    posRevenue += Math.max(0, Number(it.price) || 0) * lineQty(it.qty);
    posCost += Math.max(0, Number(it.cost) || 0) * lineQty(it.qty);
  }
  const exp = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const revenue = repairRevenue + posRevenue;
  const cogs = repairPartsCost + posCost;
  return { repairRevenue, posRevenue, revenue, repairPartsCost, posCost, cogs, expenses: exp, delivered, profit: revenue - cogs - exp };
}

export function warrantyState(job, now = new Date()) {
  if (job.status !== 'delivered' || !job.deliveredAt || !job.warrantyDays) return null;
  const end = new Date(job.deliveredAt); end.setDate(end.getDate() + Number(job.warrantyDays));
  const left = daysBetween(now, end);
  return { end: end.toISOString(), daysLeft: left, active: left >= 0 };
}

// خصم مخزون ذرّي: بيجمّع السطور المكررة لنفس الصنف الأول، ولو أي صنف ناقص ما بيخصمش حاجة خالص
// (سطرين 3+3 على مخزون 5 كانوا هيعدّوا فحص كل سطر لوحده ويوصّلوا الكمية لـ-1)
export function deductStock(inventory, lines = []) {
  const want = new Map();
  for (const l of lines) {
    const qty = Number(l.qty);
    if (!l.itemId || !Number.isFinite(qty) || qty <= 0) return { ok: false, short: [l.itemId || null] };
    want.set(l.itemId, (want.get(l.itemId) || 0) + qty);
  }
  const short = [];
  for (const [itemId, qty] of want) {
    const item = inventory.find(i => i.id === itemId);
    if (!item || Number(item.qty) < qty) short.push(itemId);
  }
  if (short.length) return { ok: false, short };
  for (const [itemId, qty] of want) inventory.find(i => i.id === itemId).qty -= qty;
  return { ok: true, short: [] };
}
// إرجاع قطع تذكرة للمخزون (حذف تذكرة لسه ما اتسلّمتش) — القطعة المخصومة ما تضيعش من الحسابات
export function restoreJobParts(inventory, job) {
  let restored = 0;
  for (const p of job.parts || []) {
    const item = inventory.find(i => i.id === p.itemId);
    if (item) { item.qty += lineQty(p.qty); restored += lineQty(p.qty); }
  }
  return restored;
}
// التسليم وحدة واحدة: حالة + deliveredAt + مسح رمز القفل + إيقاف المؤقّت، والرصيد المتبقي
// بيفضل مسجل زي ما هو (مش بيتصفّر بالغلط). إعادة التسليم no-op عشان ما تمدّش الضمان.
export function deliverJob(job, now = new Date()) {
  if (job.status === 'delivered') return { delivered: false, remaining: jobTotals(job).remaining };
  job.status = 'delivered';
  job.deliveredAt = now.toISOString();
  if (job.timerStartedAt) { job.timerSec = (job.timerSec || 0) + Math.max(0, Math.floor((now.getTime() - job.timerStartedAt) / 1000)); job.timerStartedAt = null; }
  job.history = job.history || [];
  if (job.lockCipher) { job.lockCipher = null; job.history.push({ at: now.toISOString(), text: 'اتمسح رمز قفل الجهاز نهائيًا عند التسليم' }); }
  return { delivered: true, remaining: jobTotals(job).remaining };
}
// النسخة الاحتياطية ما تطلعش ببيانات دخول: PIN المستخدمين بيتمسح من التصدير
export function stripCredentials(db) {
  const copy = structuredClone(db);
  for (const u of copy.users || []) { delete u.pin; delete u.pinHash; u.pinMustSet = true; }
  return copy;
}

export const isLowStock = item => Number(item.qty) <= Number(item.minQty ?? 2);
export function stockValue(items = []) {
  return items.reduce((s, i) => s + (Number(i.cost) || 0) * (Number(i.qty) || 0), 0);
}

/* ---------- PIN: PBKDF2 (WebCrypto) — لا PIN افتراضي ولا نص صريح ----------
   الصيغة: pbkdf2$<iterations>$<salt b64>$<hash b64>. القيم القديمة النصية
   تُقبل مرة واحدة للتحقق ثم تُرقّى فورًا (pinNeedsUpgrade) ولا تُحفظ بعدها. */
const b64enc = bytes => btoa(String.fromCharCode(...bytes));
const b64dec = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
async function pbkdf2(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}
export async function hashPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 120000;
  return `pbkdf2$${iterations}$${b64enc(salt)}$${b64enc(await pbkdf2(pin, salt, iterations))}`;
}
export const pinNeedsUpgrade = stored => !!stored && !String(stored).startsWith('pbkdf2$');
export async function verifyPin(pin, stored) {
  if (!stored) return false;
  const parts = String(stored).split('$');
  if (parts[0] !== 'pbkdf2' || parts.length !== 4) return String(stored) === String(pin); // legacy: مرة واحدة ثم ترقية إجبارية
  const iterations = Math.min(600000, Math.max(10000, parseInt(parts[1], 10) || 0));
  let expected; try { expected = b64dec(parts[3]); } catch { return false; }
  const got = await pbkdf2(pin, b64dec(parts[2]), iterations);
  if (got.length !== expected.length) return false;
  let diff = 0; for (let i = 0; i < got.length; i++) diff |= got[i] ^ expected[i];
  return diff === 0;
}
/* النسخة الاحتياطية لا تحمل أي سر PIN (لا نص ولا هاش) — بعد الاستيراد يُعيَّن PIN جديد */
export function stripPinSecrets(db) {
  const copy = JSON.parse(JSON.stringify(db));
  if (Array.isArray(copy.users)) copy.users.forEach(u => { delete u.pin; delete u.pinHash; u.pinMustSet = true; });
  return copy;
}

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const numOk = (v, max = 1e9) => v == null || (typeof v === 'number' && isFinite(v) && v >= 0 && v <= max);
const strOk = (v, max = 500) => v == null || (typeof v === 'string' && v.length <= max);
function hasDangerousKeys(v, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 8) return depth > 8;
  return Object.keys(v).some(k => k === '__proto__' || k === 'constructor' || k === 'prototype'
    || hasDangerousKeys(v[k], depth + 1));
}
export function validateBackup(obj) {
  const bad = error => ({ ok: false, error });
  if (!isObj(obj)) return bad('الملف مش نسخة احتياطية صالحة');
  // 'mafakk' = اسم النسخة الأولى قبل إعادة التسمية — قبولها يحافظ على النسخ القديمة
  if (obj.app !== 'salihha' && obj.app !== 'mafakk') return bad('دي مش نسخة «صَلِّحها»');
  if (hasDangerousKeys(obj)) return bad('النسخة فيها مفاتيح غير آمنة — اترفضت والبيانات الحالية زي ما هي');
  const d = obj.data;
  if (!isObj(d) || !Array.isArray(d.jobs) || !Array.isArray(d.inventory)) return bad('النسخة ناقصة بيانات أساسية');
  if (d.jobs.length > 20000 || d.inventory.length > 20000) return bad('النسخة أكبر من الحد المعقول — اترفضت');
  for (const j of d.jobs) {
    if (!isObj(j) || !strOk(j.id, 80) || !j.id) return bad('فيه تذكرة تالفة في النسخة — اترفضت والبيانات الحالية زي ما هي');
    if (j.status != null && !STATUSES.some(x => x.id === j.status)) return bad('فيه حالة تذكرة غير معروفة — اترفضت النسخة');
    if (!numOk(j.labor) || !numOk(j.paid) || !numOk(j.discount)) return bad('فيه مبالغ تالفة في النسخة — اترفضت');
    if (j.parts != null && (!Array.isArray(j.parts) || j.parts.length > 200
      || j.parts.some(pt => !isObj(pt) || !numOk(pt.price) || !numOk(pt.cost) || !numOk(pt.qty, 10000))))
      return bad('فيه قطع تالفة في النسخة — اترفضت');
    if (!strOk(j.customerName, 200) || !strOk(j.phone, 40) || !strOk(j.issue, 2000)) return bad('فيه نصوص تالفة/طويلة جدًا — اترفضت النسخة');
    if (!strOk(j.internalNotes, 2000) || !strOk(j.customerNotes, 2000)) return bad('فيه ملاحظات تالفة/طويلة جدًا — اترفضت النسخة');
    if (j.payMethod != null && !PAYMENT_METHODS.some(m => m.id === j.payMethod)) return bad('طريقة دفع غير معروفة — اترفضت النسخة');
    if (j.rating != null && (!isObj(j.rating) || typeof j.rating.stars !== 'number' || j.rating.stars < 1 || j.rating.stars > 5 || !strOk(j.rating.comment, 300)))
      return bad('تقييم تالف في النسخة — اترفضت');
    if (j.diagnosis != null && (!isObj(j.diagnosis) || !strOk(j.diagnosis.note, 1000)))
      return bad('تشخيص تالف في النسخة — اترفضت');
    if (j.payments != null && (!Array.isArray(j.payments) || j.payments.length > 1000
      || j.payments.some(p => !isObj(p) || !numOk(p.amount) || !(p.amount > 0)
        || !strOk(p.requestId, 120) || !strOk(p.transferRef, 60)
        || (p.method != null && !PAYMENT_METHODS.some(m => m.id === p.method)))))
      return bad('دفتر دفعات تالف في النسخة — اترفضت');
    if (!strOk(j.faultType, 80) || !strOk(j.warrantyOf, 80) || !strOk(j.promisedAt, 40))
      return bad('بيانات عطل/ضمان/ميعاد تالفة في النسخة — اترفضت');
    if (j.priceQuote != null && (!isObj(j.priceQuote) || !numOk(j.priceQuote.amount)
      || !strOk(j.priceQuote.faultType, 80) || !strOk(j.priceQuote.warrantyText, 500)
      || !strOk(j.priceQuote.grade, 60)))
      return bad('سعر قالب تالف في النسخة — اترفضت');
    if (Array.isArray(j.payments)) { const seen = new Set();
      for (const p of j.payments) { if (!p.requestId) continue;
        if (seen.has(p.requestId)) return bad('دفعة مكررة بنفس معرّف الطلب في النسخة — اترفضت');
        seen.add(p.requestId); } }
  }
  if (d.intakeRequests != null && (!Array.isArray(d.intakeRequests) || d.intakeRequests.length > 5000
    || d.intakeRequests.some(r => !isObj(r) || !strOk(r.customerName, 120) || !strOk(r.phone, 40)
      || !strOk(r.issue, 1000) || (r.status != null && !['new', 'converted', 'dismissed'].includes(r.status)))))
    return bad('طلبات صيانة تالفة في النسخة — اترفضت');
  { const ids = new Set(), codes = new Set();
    for (const j of d.jobs) {
      if (ids.has(j.id)) return bad('فيه تذكرة مكررة (نفس المعرف) — اترفضت النسخة والبيانات الحالية زي ما هي');
      ids.add(j.id);
      if (j.code) { if (codes.has(j.code)) return bad('فيه كود تتبع مكرر — اترفضت النسخة'); codes.add(j.code); }
    } }
  for (const i of d.inventory) {
    if (!isObj(i) || !strOk(i.name, 200) || !numOk(i.cost) || !numOk(i.price)
      || !numOk(i.qty, 1e6) || !numOk(i.minQty, 1e6)) return bad('فيه صنف مخزون تالف — اترفضت النسخة');
  }
  if (d.users != null && (!Array.isArray(d.users) || d.users.length > 50
    || d.users.some(u => !isObj(u) || !strOk(u.id, 80) || !u.id || !strOk(u.name, 120)
      || !['owner', 'tech', 'cashier'].includes(u.role) || (u.commissionPct != null && !numOk(u.commissionPct, 100)))))
    return bad('فيه مستخدم تالف في النسخة — اترفضت');
  for (const k of ['sales', 'expenses']) {
    if (d[k] != null && (!Array.isArray(d[k]) || d[k].length > 50000
      || d[k].some(x => !isObj(x) || !numOk(x.total ?? x.amount))))
      return bad('فيه سجلات مالية تالفة — اترفضت النسخة');
  }
  if (d.faultTemplates != null && (!Array.isArray(d.faultTemplates) || d.faultTemplates.length > 500
    || d.faultTemplates.some(t => !isObj(t) || !strOk(t.name, 80) || !t.name
      || !(t.price == null || numOk(t.price, 1e7)) || !numOk(t.warrantyDays, 3650)
      || !strOk(t.warrantyText, 500)
      || (t.modelPrices != null && (!Array.isArray(t.modelPrices) || t.modelPrices.length > 50
        || t.modelPrices.some(e => !isObj(e) || !strOk(e.match, 80)
          || !(e.price == null || numOk(e.price, 1e7)))))
      || (t.grades != null && (!Array.isArray(t.grades) || t.grades.length > 10
        || t.grades.some(g => !isObj(g) || !strOk(g.name, 60) || !g.name
          || !(g.price == null || numOk(g.price, 1e7))
          || !(g.warrantyDays == null || numOk(g.warrantyDays, 3650))))))))
    return bad('قوالب أعطال تالفة في النسخة — اترفضت');
  if (d.shop != null && !isObj(d.shop)) return bad('بيانات الورشة تالفة — اترفضت النسخة');
  return { ok: true, jobs: d.jobs.length, items: d.inventory.length };
}

/* ---------- أدلة الاستلام + رسالة حالة واتساب ----------
   الأدلة (فحص/صور/توقيع/ملاحظات حالة) بتتجمع من التذكرة زي ما اتسجلت عند
   الاستلام من غير ما نخترع بند ما حصلش، وبتتعرض في مكان واحد يقفل نزاع
   «الخدش ده من عندكم». رسالة الحالة بتتبنى من مرحلة التذكرة الحالية فعلًا،
   وبتتفتح في واتساب مكتوبة عشان صاحب المحل يراجعها ويدوس إرسال بنفسه —
   لا إرسال تلقائي، ولا ملاحظات داخلية ولا تكلفة/ربح في الرسالة أبدًا. */
export function intakeEvidence(job) {
  const checked = CHECKLIST.filter((_, i) => job?.checklist?.[i]);
  const unchecked = CHECKLIST.filter((_, i) => !job?.checklist?.[i]);
  const photos = Array.isArray(job?.photos) ? job.photos.filter(Boolean).length : 0;
  const hasSignature = !!job?.signature;
  const conditionNotes = String(job?.conditionNotes || '').trim();
  return { checked, unchecked, checkedCount: checked.length, total: CHECKLIST.length,
    photos, hasSignature, conditionNotes,
    complete: checked.length === CHECKLIST.length && photos > 0 && hasSignature,
    missing: [...(checked.length < CHECKLIST.length ? [`فحص الاستلام ${checked.length}/${CHECKLIST.length}`] : []),
      ...(photos ? [] : ['صور حالة الجهاز']), ...(hasSignature ? [] : ['توقيع العميل'])] };
}
export function waStatusMessage(job, shop = 'ورشة صَلِّحها') {
  const t = jobTotals(job);
  const dev = `${job.brand || ''} ${job.model || ''}`.trim();
  const base = `أهلاً ${job.customerName || ''}، معاك ${shop}.`;
  const grade = job.priceQuote?.grade ? ` القطعة المتفق عليها: درجة «${job.priceQuote.grade}»${job.priceQuote.priced ? ` بسعر متفق مبدئيًا ${money(job.priceQuote.amount)}` : ''} وضمان ${job.priceQuote.warrantyDays || 0} يوم.` : '';
  const tail = ` رقم التتبع: ${job.code}`;
  const map = {
    received: `${base} استلمنا جهازك (${dev}) وهنفحصه ونبعتلك التكلفة قبل ما نبدأ أي إصلاح.${grade}${tail}`,
    diagnosing: `${base} جهازك (${dev}) قيد الفحص دلوقتي، وهنبعتلك نتيجة التشخيص والتكلفة قبل أي إصلاح.${grade}${tail}`,
    waiting_approval: `${base} خلّصنا فحص جهازك (${dev}). التكلفة الإجمالية ${money(t.total)}${t.paid ? `، المدفوع ${money(t.paid)} والمتبقي ${money(t.remaining)}` : ''}.${grade} رد علينا بـ«موافق» عشان نبدأ، أو كلّمنا لو عندك سؤال.${tail}`,
    waiting_parts: `${base} جهازك (${dev}) مستني قطعة الغيار توصل، وأول ما توصل هنكمل الإصلاح على طول.${grade}${tail}`,
    repairing: `${base} جهازك (${dev}) قيد الإصلاح دلوقتي، وهنبعتلك أول ما يبقى جاهز للاستلام.${grade}${tail}`,
    ready: `${base} جهازك (${dev}) بقى جاهز للاستلام. المتبقي ${money(t.remaining)}.${grade}${tail}`,
    delivered: `${base} جهازك (${dev}) اتسلّم${job.warrantyDays ? ` وعليه ضمان ${job.warrantyDays} يوم على نفس العطل` : ''}.${grade} احتفظ برقم التتبع: ${job.code}`,
    cancelled: `${base} طلب إصلاح جهازك (${dev}) اتلغى، وتقدر تيجي تستلمه في أي وقت.${tail}`,
  };
  return map[job.status] || map.received;
}

export function waTemplate(kind, job, shop = 'ورشة صَلِّحها') {
  const t = jobTotals(job);
  const dev = `${job.brand || ''} ${job.model || ''}`.trim();
  const base = `أهلاً ${job.customerName || ''}، معاك ${shop}.`;
  const map = {
    received: `${base} استلمنا جهازك (${dev}) برقم تتبع ${job.code}. هنفحصه ونبعتلك التكلفة قبل ما نبدأ أي إصلاح.`,
    quote: `${base} خلّصنا فحص جهازك (${dev}). التكلفة الإجمالية ${money(t.total)}${t.paid ? `، المدفوع ${money(t.paid)} والمتبقي ${money(t.remaining)}` : ''}. رد علينا بـ«موافق» عشان نبدأ، أو كلّمنا لو عندك سؤال. رقم التتبع: ${job.code}`,
    ready: `${base} جهازك (${dev}) بقى جاهز للاستلام. المتبقي ${money(t.remaining)}. مواعيدنا من 11 صباحًا لـ10 مساءً. رقم التتبع: ${job.code}`,
    forgotten: `${base} جهازك (${dev}) جاهز عندنا من فترة ولسه ما استلمتوش. ياريت تيجي تستلمه أو كلّمنا نرتّب معاد. رقم التتبع: ${job.code}`,
    warranty: `${base} جهازك (${dev}) اتسلّم وعليه ضمان ${job.warrantyDays || 0} يوم على نفس العطل. احتفظ برقم التتبع: ${job.code}`,
  };
  return map[kind] || base;
}
export const waLink = (phone, text) => isDemoPhone(phone) ? '#demo-phone' : `https://wa.me/${normalizePhoneEG(phone)}?text=${encodeURIComponent(text)}`;

export function fmtDuration(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return `${h} س ${m} د`;
  if (m) return `${m} د ${s} ث`;
  return `${s} ث`;
}

/* ---------- QR Encoder (Byte mode, EC level M, versions 1–6) ----------
   مكتوب من الصفر حسب مواصفة QR: Reed–Solomon فوق GF(256)،
   قناع ثابت رقم 0 (أي قناع صالح طالما معلومات التنسيق مطابقة). */
const QR_M = [ // [totalCodewords, ecPerBlock, blocks, dataCodewords, alignmentCenters]
  null,
  [26, 10, 1, 16, []],
  [44, 16, 1, 28, [6, 18]],
  [70, 26, 1, 44, [6, 22]],
  [100, 18, 2, 64, [6, 26]],
  [134, 24, 2, 86, [6, 30]],
  [172, 16, 4, 108, [6, 34]],
];
const GF_EXP = new Array(512), GF_LOG = new Array(256);
{ let x = 1; for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]; }
const gfMul = (a, b) => (a && b) ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
function rsGenerator(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) { next[j] ^= gfMul(poly[j], GF_EXP[i]); next[j + 1] ^= poly[j]; }
    poly = next;
  }
  return poly; // معاملات من الأقل درجة للأعلى
}
function rsRemainder(data, gen) {
  const deg = gen.length - 1;
  const res = new Array(deg).fill(0);
  for (const b of data) {
    const factor = b ^ res.shift(); res.push(0);
    for (let i = 0; i < deg; i++) res[i] ^= gfMul(gen[deg - 1 - i], factor);
  }
  return res;
}
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  let version = 0;
  for (let v = 1; v <= 6; v++) if (bytes.length <= QR_M[v][3] - 2) { version = v; break; }
  if (!version) throw new Error('النص أطول من سعة QR المحلي (104 بايت)');
  const [, ecPerBlock, blocks, dataCw, align] = QR_M[version];
  // bitstream: mode 0100 + length 8bit + data + terminator + pad
  const bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  push(0b0100, 4); push(bytes.length, 8); bytes.forEach(b => push(b, 8));
  push(0, Math.min(4, dataCw * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let pad = 0xec; data.length < dataCw; pad ^= 0xec ^ 0x11) data.push(pad);
  // تقسيم بلوكات + EC + interleaving
  const perBlock = dataCw / blocks, gen = rsGenerator(ecPerBlock);
  const dataBlocks = [], ecBlocks = [];
  for (let i = 0; i < blocks; i++) {
    const blk = data.slice(i * perBlock, (i + 1) * perBlock);
    dataBlocks.push(blk); ecBlocks.push(rsRemainder(blk, gen));
  }
  const final = [];
  for (let i = 0; i < perBlock; i++) for (const b of dataBlocks) final.push(b[i]);
  for (let i = 0; i < ecPerBlock; i++) for (const b of ecBlocks) final.push(b[i]);

  const size = version * 4 + 17;
  const m = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (x, y, v) => { if (x >= 0 && x < size && y >= 0 && y < size) m[y][x] = v; };
  const finder = (x0, y0) => {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || x >= size || y < 0 || y >= size) continue;
      const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6;
      const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
      set(x, y, (dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (ring || core)) ? 1 : 0);
    }
  };
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
  for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0 ? 1 : 0); set(6, i, i % 2 === 0 ? 1 : 0); }
  for (const cy of align) for (const cx of align) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ? 1 : 0);
  }
  set(8, size - 8, 1); // dark module
  // حجز أماكن معلومات التنسيق
  for (let i = 0; i < 9; i++) { if (m[8][i] === null) m[8][i] = 0; if (m[i][8] === null) m[i][8] = 0; }
  for (let i = 0; i < 8; i++) { if (m[8][size - 1 - i] === null) m[8][size - 1 - i] = 0; if (m[size - 1 - i][8] === null) m[size - 1 - i][8] = 0; }
  // وضع البيانات zigzag من تحت يمين + قناع 0: (r+c) زوجي
  const finalBits = [];
  final.forEach(b => push2(finalBits, b));
  function push2(arr, b) { for (let i = 7; i >= 0; i--) arr.push((b >> i) & 1); }
  let idx = 0, upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col = 5;
    for (let i = 0; i < size; i++) {
      const row = upward ? size - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (m[row][c] !== null) continue;
        let bit = idx < finalBits.length ? finalBits[idx++] : 0;
        if ((row + c) % 2 === 0) bit ^= 1;
        m[row][c] = bit;
      }
    }
    upward = !upward;
  }
  // معلومات التنسيق: EC=M (00) + قناع 0 (000) → BCH(15,5) + قناع 0x5412
  const data5 = 0b00000;
  let rem = data5;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  const fmt = ((data5 << 10) | (rem & 0x3ff)) ^ 0x5412;
  const fbit = i => (fmt >> i) & 1;
  for (let i = 0; i <= 5; i++) m[8][i] = fbit(i);
  m[8][7] = fbit(6); m[8][8] = fbit(7); m[7][8] = fbit(8);
  for (let i = 9; i < 15; i++) m[14 - i][8] = fbit(i);
  for (let i = 0; i < 8; i++) m[size - 1 - i][8] = fbit(i);
  for (let i = 8; i < 15; i++) m[8][size - 15 + i] = fbit(i);
  m[size - 8][8] = 1;
  return m;
}

/* ---------- Competitor-inspired pure helpers (payments, commissions, ratings, CSV) ---------- */
export function paymentBreakdown({ jobs = [], sales = [] } = {}) {
  const totals = new Map(PAYMENT_METHODS.map(m => [m.id, { id: m.id, label: m.label, repairs: 0, pos: 0, total: 0, count: 0 }]));
  for (const j of jobs) {
    if (j.status === 'cancelled') continue;
    // دفتر الدفعات هو المصدر لو موجود (كل دفعة بطريقتها)، والمدفوع الكلي للقديم بس
    if (Array.isArray(j.payments) && j.payments.length) {
      for (const p of j.payments) {
        const amt = Math.max(0, Number(p.amount) || 0);
        if (!amt) continue;
        const row = totals.get(p.method) || totals.get('cash');
        row.repairs += amt; row.total += amt; row.count++;
      }
      continue;
    }
    const paid = Math.max(0, Number(j.paid) || 0);
    if (!paid) continue;
    const row = totals.get(j.payMethod) || totals.get('cash');
    row.repairs += paid; row.total += paid; row.count++;
  }
  for (const s of sales) {
    const amt = Math.max(0, Number(s.total) || 0);
    if (!amt) continue;
    const row = totals.get(s.payMethod) || totals.get('cash');
    row.pos += amt; row.total += amt; row.count++;
  }
  return [...totals.values()];
}

export function techCommissions(jobs = [], users = []) {
  return users.filter(u => u.role !== 'cashier').map(u => {
    const pct = Math.min(100, Math.max(0, Number(u.commissionPct) || 0));
    const done = jobs.filter(j => j.techId === u.id && j.status === 'delivered');
    const laborTotal = done.reduce((s, j) => s + Math.max(0, Number(j.labor) || 0), 0);
    const commission = Math.round(laborTotal * pct / 100);
    return { userId: u.id, name: u.name, pct, done: done.length, laborTotal, commission };
  });
}

export function rateJob(job, stars, comment = '', now = new Date()) {
  if (!job || job.status !== 'delivered') return { ok: false, error: 'التقييم متاح بعد التسليم بس' };
  const s = Math.round(Number(stars));
  if (!Number.isFinite(s) || s < 1 || s > 5) return { ok: false, error: 'اختار تقييم من 1 لـ 5' };
  job.rating = { stars: s, comment: String(comment || '').trim().slice(0, 300), at: now.toISOString() };
  return { ok: true, rating: job.rating };
}

export function ratingStats(jobs = []) {
  const rated = jobs.filter(j => j.rating && j.rating.stars >= 1 && j.rating.stars <= 5);
  if (!rated.length) return { count: 0, avg: 0 };
  const sum = rated.reduce((s, j) => s + j.rating.stars, 0);
  return { count: rated.length, avg: Math.round((sum / rated.length) * 10) / 10 };
}

export function csvCell(v) {
  let s = String(v ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s.trimStart())) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(rows = [], headers = []) {
  const head = headers.map(h => csvCell(h.label)).join(',');
  const body = rows.map(r => headers.map(h => csvCell(typeof h.get === 'function' ? h.get(r) : r[h.key])).join(','));
  return '\uFEFF' + [head, ...body].join('\r\n');
}

/* ---------- قوالب أعطال بسعر وضمان + سعر موديل أدق + «مش متسعّر» ----------
   سعر القالب «سعر متفق مبدئيًا» منفصل عن إجمالي التذكرة (قطع + مصنعية − خصم)
   عشان إضافة قطعة من المخزون ما تحسبش السعر مرتين. تركيبة بلا سعر (لا سعر
   موديل ولا سعر أساسي، أو سعر موديل أدق فاضي) بتتعلّم «مش متسعّرة» ولا
   بنخمّن لها رقم أبدًا. السعر صفر سعر حقيقي (مجاني) ومختلف عن «مفيش سعر». */
export const normText = s => String(s ?? '').toLowerCase().replace(/[ً-ٰٟ]/g, '')
  .replace(/\s+/g, ' ').trim();
const priceOrNull = v => (v === null || v === undefined || v === '') ? null
  : (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 1e7 ? Math.round(Number(v) * 100) / 100 : undefined);
export function validateFaultTemplate(raw = {}) {
  const name = String(raw.name || '').trim().slice(0, 80);
  if (name.length < 2) return { ok: false, error: 'اكتب اسم العطل في القالب (مثال: تغيير شاشة)' };
  const price = priceOrNull(raw.price);
  if (price === undefined) return { ok: false, error: 'السعر الأساسي مش رقم صحيح — سيبه فاضي لو العطل مش متسعّر' };
  const warrantyDays = raw.warrantyDays === '' || raw.warrantyDays == null ? 0 : Number(raw.warrantyDays);
  if (!Number.isInteger(warrantyDays) || warrantyDays < 0 || warrantyDays > 3650)
    return { ok: false, error: 'مدة الضمان لازم تكون أيام صحيحة من 0 لـ3650' };
  const modelPrices = [];
  for (const e of raw.modelPrices || []) {
    const match = String(e?.match || '').trim().slice(0, 80);
    if (!match) continue;
    const p = priceOrNull(e.price);
    if (p === undefined) return { ok: false, error: `سعر «${match}» مش رقم صحيح — سيبه فاضي لو مش متسعّر` };
    modelPrices.push({ match, price: p });
    if (modelPrices.length > 50) return { ok: false, error: 'أسعار الموديلات في القالب الواحد آخرها 50 سطر' };
  }
  const grades = [];
  for (const g of raw.grades || []) {
    const gname = String(g?.name || '').trim().slice(0, 60);
    if (!gname) continue;
    const gp = priceOrNull(g.price);
    if (gp === undefined) return { ok: false, error: `سعر درجة «${gname}» مش رقم صحيح — سيبه فاضي لو الدرجة مش متسعّرة` };
    const gw = g.warrantyDays === '' || g.warrantyDays == null ? null : Number(g.warrantyDays);
    if (gw !== null && (!Number.isInteger(gw) || gw < 0 || gw > 3650))
      return { ok: false, error: `ضمان درجة «${gname}» لازم يكون أيام صحيحة من 0 لـ3650 أو فاضي ياخد ضمان القالب` };
    if (grades.some(x => normText(x.name) === normText(gname)))
      return { ok: false, error: `درجة «${gname}» مكررة في نفس القالب` };
    grades.push({ name: gname, price: gp, warrantyDays: gw });
    if (grades.length > 10) return { ok: false, error: 'درجات القطعة في القالب الواحد آخرها 10 درجات' };
  }
  return { ok: true, value: { name, price, warrantyDays,
    warrantyText: String(raw.warrantyText || '').trim().slice(0, 500), modelPrices, grades } };
}
// سطور «درجة = سعر = ضمان» من نموذج الإدخال؛ سعر فاضي = درجة مش متسعّرة،
// وضمان فاضي = تاخد ضمان القالب. مثال: أصلي = 3200 = 180
export function parseGrades(text = '') {
  const out = [];
  for (const line of String(text).split('\n')) {
    const t = line.trim(); if (!t) continue;
    const parts = t.split('=').map(s => s.trim());
    const name = parts[0] || '';
    if (!name) return { ok: false, error: `سطر درجة ناقص اسم الدرجة: «${t}»` };
    const rawPrice = (parts[1] || '').replace(/[^\d.]/g, '');
    const price = priceOrNull(rawPrice);
    if (parts[1] && price === undefined) return { ok: false, error: `سعر درجة «${name}» مش رقم صحيح` };
    const rawWarranty = (parts[2] || '').replace(/[^\d]/g, '');
    out.push({ name, price: parts[1] ? price : null,
      warrantyDays: rawWarranty ? Number(rawWarranty) : null });
  }
  return { ok: true, value: out };
}
export const templateGrades = template => Array.isArray(template?.grades) ? template.grades : [];
export function resolveGrade(template, gradeName = '') {
  const wanted = normText(gradeName);
  if (!wanted) return null;
  return templateGrades(template).find(g => normText(g.name) === wanted) || null;
}
// سطور «موديل = سعر» من نموذج الإدخال؛ سطر من غير سعر = موديل معروف بس مش متسعّر
export function parseModelPrices(text = '') {
  const out = [];
  for (const line of String(text).split('\n')) {
    const t = line.trim(); if (!t) continue;
    const i = Math.max(t.lastIndexOf('='), t.lastIndexOf(':'));
    const match = (i >= 0 ? t.slice(0, i) : t).trim();
    const rawPrice = i >= 0 ? t.slice(i + 1).trim() : '';
    if (!match) return { ok: false, error: `سطر سعر موديل ناقص اسم الموديل: «${t}»` };
    const price = priceOrNull(rawPrice.replace(/[^\d.]/g, ''));
    if (rawPrice && price === undefined) return { ok: false, error: `سعر «${match}» مش رقم صحيح` };
    out.push({ match, price: rawPrice ? price : null });
  }
  return { ok: true, value: out };
}
export function resolveTemplatePrice(template, brand = '', model = '') {
  if (!template) return { priced: false, amount: null, source: 'none', label: 'مش متسعّر' };
  const full = normText(`${brand} ${model}`), mod = normText(model);
  let best = null;
  for (const e of template.modelPrices || []) {
    const m = normText(e.match); if (!m) continue;
    let score = -1;
    if (m === full) score = 1000 + m.length;                    // الشركة + الموديل بالظبط
    else if (mod && m === mod) score = 900 + m.length;          // الموديل بالظبط
    else if (full.startsWith(m + ' ')) score = 500 + m.length;  // عيلة أعم (iPhone 11 يشمل 11 Pro)
    else if (mod && mod.startsWith(m + ' ')) score = 400 + m.length;
    // سعر موديل أدق من الجهاز (11 Pro) ما ينطبقش على الأساسي (11) أبدًا
    if (score >= 0 && (!best || score > best.score)) best = { score, entry: e };
  }
  if (best) {
    const p = priceOrNull(best.entry.price);
    return p === null || p === undefined
      ? { priced: false, amount: null, source: 'model', matched: best.entry.match, label: 'مش متسعّر' }
      : { priced: true, amount: p, source: 'model', matched: best.entry.match, label: money(p) };
  }
  const base = priceOrNull(template.price);
  return base === null || base === undefined
    ? { priced: false, amount: null, source: 'none', label: 'مش متسعّر' }
    : { priced: true, amount: base, source: 'base', label: money(base) };
}
export function applyTemplate(job, template, now = new Date(), { grade = '' } = {}) {
  // درجة القطعة اختيار العميل وبتتسجل على التذكرة: سعرها وضمانها بيقدّموا
  // على سعر القالب الأساسي/الموديل، ودرجة بلا سعر = «مش متسعّرة» من غير
  // ما نرجع لسعر تاني في صمت — العميل اختار الدرجة دي بالذات.
  const g = resolveGrade(template, grade);
  const r = g
    ? (priceOrNull(g.price) == null
      ? { priced: false, amount: null, source: 'grade', matched: g.name, label: 'مش متسعّر' }
      : { priced: true, amount: priceOrNull(g.price), source: 'grade', matched: g.name, label: money(priceOrNull(g.price)) })
    : resolveTemplatePrice(template, job.brand, job.model);
  job.templateId = template.id || null;
  job.faultType = template.name;
  if (Number.isInteger(template.warrantyDays)) job.warrantyDays = template.warrantyDays;
  if (g && Number.isInteger(g.warrantyDays)) job.warrantyDays = g.warrantyDays;
  job.priceQuote = { templateId: template.id || null, faultType: template.name,
    priced: r.priced, amount: r.amount, source: r.source, matched: r.matched || '',
    grade: g ? g.name : '',
    warrantyDays: job.warrantyDays || 0, warrantyText: String(template.warrantyText || '').slice(0, 500),
    at: now.toISOString() };
  job.history = job.history || [];
  job.history.push({ at: now.toISOString(), text: r.priced
    ? `اتطبق قالب «${template.name}»${g ? ` بدرجة «${g.name}» اختارها العميل` : ''} بسعر متفق مبدئيًا ${money(r.amount)}${r.source === 'model' ? ` (سعر موديل ${r.matched})` : ''} وضمان ${job.warrantyDays || 0} يوم`
    : `اتطبق قالب «${template.name}»${g ? ` بدرجة «${g.name}»` : ''} — مش متسعّر، السعر بعد التشخيص وموافقة العميل` });
  return job.priceQuote;
}
export const faultTypeOf = job => String(job?.faultType || job?.priceQuote?.faultType || '').trim() || 'غير مصنّف';

/* ---------- فحص ضمان + استلام مرتجع مربوط + نسبة ارتجاع لكل نوع عطل ---------- */
export function makeWarrantyClaim(job, { id, code, token, requestId, by = '', now = new Date() } = {}) {
  const claim = { ...structuredClone(job), id: id || uid('job'), warrantyOf: job.id,
    code, token, status: 'received', priority: 'urgent', // مرتجع الضمان له أولوية ظاهرة
    issue: `مطالبة ضمان على: ${job.issue}`, parts: [], labor: 0, paid: 0, payments: [], discount: 0,
    quoteState: 'approved',
    priceQuote: { templateId: job.templateId || null, faultType: faultTypeOf(job), priced: true,
      amount: 0, source: 'warranty', matched: '', warrantyDays: job.warrantyDays || 0,
      warrantyText: job.priceQuote?.warrantyText || '', at: now.toISOString() },
    diagnosis: { note: `مطالبة ضمان على نفس العطل — التشخيص الأصلي: ${diagnosisNote(job) || job.issue}`,
      by: String(by || '').slice(0, 80), at: now.toISOString() },
    lockCipher: null, signature: null, photos: [], timerSec: 0, timerStartedAt: null,
    createdAt: now.toISOString(), readyAt: null, deliveredAt: null, promisedAt: '',
    requestId: requestId || uid('req'), rating: undefined,
    history: [{ at: now.toISOString(), text: `مطالبة ضمان مرتبطة بالتذكرة ${job.code}` }] };
  delete claim.rating;
  return claim;
}
// فحص ضمان برقم إيصال (كود التتبع) أو IMEI أو موبايل العميل
export function warrantyLookup(jobs = [], query = '', now = new Date()) {
  const q = String(query || '').trim(); if (q.length < 3) return [];
  const qUpper = q.toUpperCase(), digits = q.replace(/\D/g, '');
  const phoneNorm = digits.length >= 7 ? normalizePhoneEG(q) : '';
  return jobs
    .filter(j => j.status === 'delivered' && !j.warrantyOf)
    .filter(j => String(j.code || '').toUpperCase().includes(qUpper)
      || (digits.length >= 4 && String(j.imei || '').replace(/\D/g, '').includes(digits))
      || (phoneNorm && normalizePhoneEG(j.phone || '') === phoneNorm))
    .map(j => ({ job: j, warranty: warrantyState(j, now), openClaim: findOpenWarrantyClaim(jobs, j.id) }))
    .sort((a, b) => Number(b.warranty?.active || false) - Number(a.warranty?.active || false)
      || new Date(b.job.deliveredAt || 0) - new Date(a.job.deliveredAt || 0));
}
// نسبة الارتجاع والربح لكل نوع عطل: المقام إصلاحات أصلية اتسلّمت بس،
// والمطالبات نفسها مش بتتحسب إصلاح جديد عشان النسبة ما تتخففش
export function faultStats(jobs = []) {
  const byId = new Map(jobs.map(j => [j.id, j]));
  const rows = new Map();
  const row = type => { if (!rows.has(type)) rows.set(type,
    { faultType: type, delivered: 0, claims: 0, revenue: 0, profit: 0, rate: null }); return rows.get(type); };
  for (const j of jobs) {
    if (j.warrantyOf) { row(faultTypeOf(byId.get(j.warrantyOf) || j)).claims++; continue; }
    if (j.status !== 'delivered') continue;
    const r = row(faultTypeOf(j)), t = jobTotals(j);
    r.delivered++; r.revenue += t.total; r.profit += t.profit;
  }
  for (const r of rows.values()) r.rate = r.delivered ? Math.round(r.claims / r.delivered * 1000) / 10 : null;
  return [...rows.values()].sort((a, b) => b.delivered - a.delivered || b.claims - a.claims);
}

/* ---------- «محتاج تدخّل دلوقتي» + دخل متوقع ----------
   كل تذكرة بتظهر في مجموعة واحدة بس (الأهم الأول) عشان الرئيسية ما تكررش
   نفس الجهاز: جاهز>3 أيام، مدين بعد التسليم، متأخر عن معاد التسليم المتفق،
   مستني موافقة، مستني قطع. */
export function needsAction(jobs = [], now = new Date()) {
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const groups = { readyStale: [], debtors: [], late: [], waitingApproval: [], waitingParts: [] };
  let readyRemaining = 0, openRemaining = 0, debtorRemaining = 0;
  const oldest = key => (a, b) => new Date(a[key] || a.createdAt || 0) - new Date(b[key] || b.createdAt || 0);
  for (const j of jobs) {
    const t = jobTotals(j);
    if (j.status === 'ready') readyRemaining += t.remaining;
    if (OPEN_STATUSES.includes(j.status)) openRemaining += t.remaining;
    if (j.status === 'delivered' && t.remaining > 0) debtorRemaining += t.remaining;
    if (j.status === 'ready' && j.readyAt && daysBetween(j.readyAt, now) >= 3) groups.readyStale.push(j);
    else if (j.status === 'delivered' && t.remaining > 0) groups.debtors.push(j);
    else if (OPEN_STATUSES.includes(j.status) && j.promisedAt
      && new Date(j.promisedAt) < today && !isNaN(new Date(j.promisedAt))) groups.late.push(j);
    else if (j.status === 'waiting_approval') groups.waitingApproval.push(j);
    else if (j.status === 'waiting_parts') groups.waitingParts.push(j);
  }
  groups.readyStale.sort(oldest('readyAt')); groups.debtors.sort(oldest('deliveredAt'));
  groups.late.sort(oldest('promisedAt')); groups.waitingApproval.sort(oldest('createdAt'));
  groups.waitingParts.sort(oldest('createdAt'));
  const count = Object.values(groups).reduce((s, g) => s + g.length, 0);
  return { ...groups, count,
    expected: { readyRemaining, openRemaining, debtorRemaining,
      collectableNow: readyRemaining + debtorRemaining } };
}

/* ---------- تنبيه تكرار رقم عملية تحويل (إنستاباي / محفظة) ---------- */
export const normalizeTransferRef = ref => String(ref ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export function findDuplicateTransfer({ jobs = [], sales = [] } = {}, ref, { excludeRequestId = '' } = {}) {
  const key = normalizeTransferRef(ref);
  if (key.length < 4) return [];
  const hits = [];
  for (const j of jobs) for (const p of j.payments || []) {
    if (excludeRequestId && p.requestId === excludeRequestId) continue;
    if (normalizeTransferRef(p.transferRef) === key)
      hits.push({ kind: 'payment', code: j.code || '', customerName: j.customerName || '',
        amount: Math.max(0, Number(p.amount) || 0), method: p.method || 'cash', at: p.at || '' });
  }
  for (const s of sales) {
    if (excludeRequestId && s.requestId === excludeRequestId) continue;
    if (normalizeTransferRef(s.transferRef) === key)
      hits.push({ kind: 'sale', code: '', customerName: '', amount: Math.max(0, Number(s.total) || 0),
        method: s.payMethod || 'cash', at: s.at || '' });
  }
  return hits;
}

/* ---------- نسخ أمان دوّارة محلية + نسخة قبل الاستيراد ----------
   آخر 3 نسخ على نفس الجهاز (من غير PIN)، الأحدث الأول. دي حماية من غلطة
   استيراد/مسح، مش بديل عن تصدير ملف برّه الجهاز. */
export const MAX_SNAPSHOTS = 3;
export function makeSnapshot(db, label = 'نسخة أمان', now = new Date()) {
  return { id: uid('snap'), at: now.toISOString(), label: String(label).slice(0, 80),
    jobs: (db.jobs || []).length, data: stripCredentials(db) };
}
export function rotateSnapshots(list = [], snapshot, max = MAX_SNAPSHOTS) {
  return [snapshot, ...(Array.isArray(list) ? list : []).filter(s => s && s.id !== snapshot.id)]
    .slice(0, Math.max(1, max));
}
