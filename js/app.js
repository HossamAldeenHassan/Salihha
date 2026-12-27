// صَلِّحها — تطبيق إدارة ورشة صيانة (PWA، عربي مصري RTL، يعمل أوفلاين)
// البيانات محلية في localStorage. البنية جاهزة تتحول أونلاين: كل عملية تعديل
// بتعدي على save() واحدة، فاستبدالها بـ API call هو نقطة الربط الوحيدة تقريبًا.
import * as L from './logic.js';
import { icon, logoSVG } from './icons.js';
import { seed } from './seed.js';
import { createLock } from './lock.js';

const DB_KEY = 'salihha_v1', KEY_KEY = 'salihha_device_key', USER_KEY = 'salihha_user', THEME_KEY = 'salihha_theme', SNAP_KEY = 'salihha_snapshots';
const APP_VERSION = '1.3.0';
const { encryptLock, decryptLock } = createLock(KEY_KEY);
let theme = 'light';
try { theme = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch {}
const applyTheme = () => { if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('dark', theme === 'dark'); };
// ترحيل من اسم النسخة الأولى (mafakk) عشان بيانات أي تجربة سابقة ما تضيعش
for (const [oldK, newK] of [['mafakk_v1', DB_KEY], ['mafakk_device_key', KEY_KEY], ['mafakk_user', USER_KEY]]) {
  try { if (!localStorage.getItem(newK) && localStorage.getItem(oldK)) localStorage.setItem(newK, localStorage.getItem(oldK)); } catch {}
}
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowISO = () => new Date().toISOString();
const fmtDate = iso => { const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return '—';
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
// تاريخ بسياق: النهارده / امبارح / من N يوم (الرقم لوحده مش كفاية)
const relDate = iso => { if (!iso || isNaN(new Date(iso))) return '—'; const d = L.daysBetween(iso, new Date());
  return d <= 0 ? 'النهارده' : d === 1 ? 'امبارح' : `من ${d} يوم`; };
const nonNeg = v => Math.max(0, Number(v) || 0);
const estimateStorageBytes = () => {
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      total += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
    return total;
  } catch { return 0; }
};
const downloadTextFile = (name, text, mime) => {
  const blob = new Blob([text], { type: mime });
  const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(blob);
  aEl.download = name; aEl.click(); URL.revokeObjectURL(aEl.href);
};

function normalizeDb(d) { d = L.sanitizeDemoPhones(d);
  if (!d || typeof d !== 'object' || !Array.isArray(d.jobs) || !Array.isArray(d.inventory)) return seed();
  if (!Array.isArray(d.intakeRequests)) d.intakeRequests = [];
  if (!Array.isArray(d.faultTemplates)) d.faultTemplates = []; // نسخة قديمة من غير قوالب: فاضية، ما نخترعش أسعار
  d.jobs.forEach(j => L.ensurePaymentLedger(j)); // مدفوع قديم من غير دفتر يتحول لدفعة واحدة موثقة
  const missing = !d.shop || !Array.isArray(d.users) || !d.users.length || !Array.isArray(d.sales) || !Array.isArray(d.expenses);
  if (!missing) return d;
  const base = seed();
  return { ...base, ...d,
    shop: d.shop && typeof d.shop === 'object' ? { ...base.shop, ...d.shop } : base.shop,
    users: Array.isArray(d.users) && d.users.length ? d.users : base.users, intakeRequests: d.intakeRequests,
    sales: Array.isArray(d.sales) ? d.sales : [], expenses: Array.isArray(d.expenses) ? d.expenses : [] };
}
let db;
try { db = normalizeDb(JSON.parse(localStorage.getItem(DB_KEY))); } catch { db = seed(); }
const save = () => { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { toast('مساحة التخزين المحلية مليانة — صدّر نسخة احتياطية وامسح صور قديمة'); } };
save();
/* نسخ أمان دوّارة على نفس الجهاز: آخر 3، من غير PIN. حماية من غلطة
   استيراد/مسح، مش بديل عن ملف JSON برّه الجهاز. */
const loadSnapshots = () => { try { const a = JSON.parse(localStorage.getItem(SNAP_KEY));
  return Array.isArray(a) ? a.filter(x => x && x.data && Array.isArray(x.data.jobs)) : []; } catch { return []; } };
function saveSnapshot(label, { quiet = false } = {}) {
  try {
    const list = L.rotateSnapshots(loadSnapshots(), L.makeSnapshot(db, label));
    localStorage.setItem(SNAP_KEY, JSON.stringify(list));
    if (!quiet) toast('اتحفظت نسخة أمان على الجهاز (آخر 3 نسخ بتتخزن بالتناوب)');
    return true;
  } catch { if (!quiet) toast('مش قادر أحفظ نسخة الأمان — التخزين مليان، صدّر ملف JSON برّه الجهاز'); return false; }
}
{ const snaps = loadSnapshots(); // نسخة يومية تلقائية لو آخر واحدة عدّى عليها يوم
  if (!snaps.length || Date.now() - new Date(snaps[0].at).getTime() > 86400000)
    saveSnapshot('نسخة يومية تلقائية', { quiet: true }); }
let currentUserId = localStorage.getItem(USER_KEY) || 'u_owner';
const me = () => db.users.find(u => u.id === currentUserId) || db.users[0];
const can = perm => ({ owner: ['all'], tech: ['jobs', 'intake', 'timer', 'lock'], cashier: ['jobs', 'intake', 'pos'] }[me().role] || []).some(p => p === 'all' || p === perm);
const jobById = id => db.jobs.find(j => j.id === id);
const techName = id => (db.users.find(u => u.id === id) || {}).name || 'غير مُسند';

let view = 'home', jobsMode = 'kanban', jobsFilter = 'all', jobsQuery = '', sheet = null, cart = [], posPayMethod = 'cash', intakeStep = 1, draft = null, timerTick = null, jobsLimit = 50, searchQuery = '', portalRating = 5, lastFocusEl = null, checkoutRequestId = L.uid('sale'), checkingOut = false, requestDraft = null, payRequestIds = {}, templateEditId = null, warrantyQuery = '';
const captureFocus = () => { if (document.activeElement && !document.activeElement.closest('.sheet-wrap')) lastFocusEl = document.activeElement; };
const closeSheet = () => { sheet = null; pinState = null; render(); if (lastFocusEl && lastFocusEl.isConnected) { lastFocusEl.focus(); lastFocusEl = null; } };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------------- Shell ---------------- */
const statusChip = j => { const s = L.statusOf(j.status); return `<span class="chip" style="color:${s.color};background:color-mix(in srgb, ${s.color} 12%, #fffdf8)"><i></i>${s.label}</span>`; };
const urgentChip = j => j.priority === 'urgent' && !['delivered','cancelled'].includes(j.status) ? '<span class="chip danger">مستعجل</span>' : '';
const forgottenChip = j => { const f = L.forgottenTier(j); return f ? `<span class="chip ${f.tier >= 30 ? 'danger' : 'warn'}">${icon('alert', 14)} ${f.label} (${f.days} يوم)</span>` : ''; };
const warrantyChip = j => j.warrantyOf ? `<span class="chip warn">${icon('shield', 14)} مرتجع ضمان</span>` : '';
const unpricedChip = j => j.priceQuote && !j.priceQuote.priced && !['delivered', 'cancelled'].includes(j.status)
  ? '<span class="chip danger">مش متسعّر</span>' : '';

function jobCard(j, compact = false) {
  const t = L.jobTotals(j);
  return `<article class="job" draggable="true" data-drag="${j.id}">
    <div class="top"><div><h3>${esc(j.brand)} ${esc(j.model)} — ${esc(L.displayName(j.customerName))}</h3>
    <p class="meta">${esc(j.issue)} · ${esc(techName(j.techId))} · <span title="${fmtDate(j.createdAt)}">${relDate(j.createdAt)}</span></p></div>
    <span class="code ltr">${esc(j.code)}</span></div>
    <div class="foot">${statusChip(j)}${urgentChip(j)}${warrantyChip(j)}${unpricedChip(j)}${forgottenChip(j)}
      <span class="num"><b>${L.money(t.total)}</b>${t.remaining ? ` · باقي <b style="color:var(--danger)">${L.money(t.remaining)}</b>` : ''}</span></div>
    ${compact ? `<div class="move-row">
      <button data-action="move" data-id="${j.id}" data-dir="-1" aria-label="رجوع مرحلة">‹ السابق</button>
      <button data-action="open-job" data-id="${j.id}">التفاصيل</button>
      <button class="next" data-action="move" data-id="${j.id}" data-dir="1">التالي ›</button></div>`
    : `<div class="move-row"><button data-action="open-job" data-id="${j.id}">فتح التذكرة</button>
      ${j.phone && !L.isDemoPhone(j.phone) ? `<a class="btn small" href="tel:${esc(j.phone.replace(/[^\d+]/g, ''))}">اتصال</a>` : ''}
      <a class="btn small wa" style="flex:1" target="_blank" rel="noopener noreferrer" aria-disabled="${L.isDemoPhone(j.phone)}" title="${L.isDemoPhone(j.phone) ? 'رقم تجريبي — واتساب معطل' : 'واتساب'}" href="${L.waLink(j.phone, L.waTemplate(j.status === 'ready' ? 'ready' : 'received', j, db.shop.name))}">واتساب</a></div>`}
  </article>`;
}

function shell(content) {
  const nav = [['home', 'الرئيسية', 'home'], ['jobs', 'الشغل', 'wrench'], ['intake', 'استلام', 'plus'], ['pos', 'البيع', 'cart'], ['more', 'المزيد', 'dots']];
  const cartCount = cart.reduce((s, c) => s + (c.qty || 0), 0);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return `<header class="topbar"><div class="logo">${logoSVG}</div>
    <div class="brand"><h1>صَلِّحها</h1><p>${esc(db.shop.name)} · ورشتك في جيبك</p></div>
    <button class="topbtn" data-action="toggle-theme" aria-label="تبديل الوضع الليلي والنهاري" title="تبديل المظهر">${theme === 'dark' ? '☀️' : '🌙'}</button>
    <button class="topbtn" data-action="open-search" aria-label="بحث سريع (Ctrl+K)" title="بحث سريع (Ctrl+K)">${icon('search', 20)}</button>
    <button class="userchip" data-action="switch-user" aria-label="تبديل المستخدم"><span class="dot"></span><span>${esc(me().name.split('—')[0].trim())}</span></button></header>
  <main id="main">${offline ? '<div class="offline-bar" role="status">أنت تعمل أوفلاين — كل بياناتك محفوظة بأمان على هذا الجهاز</div>' : ''}${content}</main>
  <nav class="bottomnav" aria-label="التنقل الرئيسي">${nav.map(([v, label, ic]) =>
    v === 'intake'
      ? `<button type="button" class="fab" data-action="nav" data-view="intake" aria-label="استلام جهاز جديد">${icon(ic)}<span>${label}</span></button>`
      : `<button type="button" data-action="nav" data-view="${v}" ${view === v ? 'aria-current="page"' : ''}>${v === 'pos' && cartCount ? `<span class="navbadge">${cartCount}</span>` : ''}${icon(ic)}<span>${label}</span></button>`).join('')}
  </nav>${sheet || ''}`;
}

/* ---------------- طلب صيانة «يبدأ من» العميل ---------------- */
const pendingRequests = () => (db.intakeRequests || []).filter(r => r.status === 'new');
function intakeInbox() {
  const reqs = pendingRequests();
  return `<div class="section-head"><h2>طلبات صيانة بدأت من العميل${reqs.length ? ` (${reqs.length} جديد)` : ''}</h2>
    <a class="linkbtn" href="#request">فتح صفحة الطلب</a></div>
  ${reqs.length ? reqs.map(r => `<div class="itemrow"><div class="grow">
      <h3>${esc(r.brand)} ${esc(r.model)} — ${esc(L.displayName(r.customerName))}</h3>
      <p>${esc(r.issue)}${r.preferredTime ? ` · يفضّل: ${esc(r.preferredTime)}` : ''} · <span class="ltr num">${esc(r.phone)}</span></p></div>
    <div class="btnrow" style="flex:0 0 auto"><button class="btn small petrol" data-action="request-convert" data-id="${r.id}">تحويل لاستلام</button>
    <button class="btn small" data-action="request-dismiss" data-id="${r.id}">تجاهل</button></div></div>`).join('')
    : '<div class="empty"><b>مفيش طلبات جديدة</b>العميل يقدر يبدأ طلب صيانة من صفحة الطلب، ويوصلك هنا عشان تحوّله لتذكرة استلام.</div>'}`;
}
function vRequest() {
  if (!requestDraft) requestDraft = { requestId: L.uid('req'), customerName: '', phone: '', brand: '', model: '', issue: '', preferredTime: '', sent: false };
  const d = requestDraft, from = Number(db.shop.startingFrom) || 0;
  return `<div class="portal">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
      <button class="btn small" data-action="exit-portal">← رجوع للورشة</button>
      ${db.shop.phone && !L.isDemoPhone(db.shop.phone) ? `<a class="btn small" href="tel:${esc(db.shop.phone.replace(/[^\d+]/g, ''))}">اتصال بالورشة</a>` : ''}</div>
    <section class="hero"><div class="logo" style="margin:0 auto 8px">${logoSVG}</div>
      <p class="k">${esc(db.shop.name)}</p><p class="big" style="font-size:1.5rem">طلب صيانة يبدأ منك</p>
      <p class="k">${from ? `الفحص يبدأ من ${L.money(from)}، والسعر النهائي بعد التشخيص وموافقتك — مفيش إصلاح قبل ما توافق على السعر.` : 'السعر النهائي بعد فحص الجهاز وتشخيصه وموافقتك — مفيش إصلاح قبل ما توافق على السعر.'}</p></section>
    ${d.sent ? `<div class="card" style="margin-top:14px"><p class="notice ok" style="margin:0">وصل طلبك للورشة على الجهاز ده. هات الجهاز في المعاد اللي يناسبك، وهنفحصه ونبعتلك السعر قبل أي إصلاح.</p>
      <button class="btn block" style="margin-top:12px" data-action="request-again">طلب جديد</button></div>`
    : `<form class="form card" style="margin-top:14px">
      <div class="field"><label for="rq-name">اسمك *</label><input id="rq-name" type="text" autocomplete="name" value="${esc(d.customerName)}" data-reqdraft="customerName"></div>
      <div class="field"><label for="rq-phone">رقم الموبايل (واتساب) *</label><input id="rq-phone" type="tel" inputmode="tel" dir="ltr" style="text-align:end" value="${esc(d.phone)}" data-reqdraft="phone" placeholder="01xxxxxxxxx"></div>
      <div class="cols"><div class="field"><label for="rq-brand">الشركة</label><input id="rq-brand" type="text" value="${esc(d.brand)}" data-reqdraft="brand" placeholder="iPhone / Samsung…"></div>
      <div class="field"><label for="rq-model">الموديل *</label><input id="rq-model" type="text" value="${esc(d.model)}" data-reqdraft="model"></div></div>
      <div class="field"><label for="rq-issue">العطل باختصار *</label><textarea id="rq-issue" data-reqdraft="issue" placeholder="مثال: الشاشة بتومض بعد وقعة">${esc(d.issue)}</textarea></div>
      <div class="field"><label for="rq-time">هتيجي امتى تقريبًا؟ (اختياري)</label><input id="rq-time" type="text" value="${esc(d.preferredTime)}" data-reqdraft="preferredTime" placeholder="بكرة بعد العصر"></div>
      <button class="btn primary block" data-action="request-submit">إرسال طلب الصيانة</button>
      <p class="hint" style="color:var(--muted);font-size:.82rem;margin:0">الطلب بيتحفظ محليًا على نفس الجهاز في النسخة دي (محاكاة لصفحة العميل) وبيظهر في لوحة الورشة. أونلاين هيوصل من موبايل العميل نفسه.</p>
    </form>`}
    <p style="text-align:center;color:var(--muted);font-size:.88rem">مواعيد الورشة: ${esc(db.shop.hours)}</p>
  </div>`;
}

/* ---------------- «محتاج تدخّل دلوقتي» على الرئيسية ---------------- */
function needsActionSection() {
  const na = L.needsAction(db.jobs);
  const e = na.expected;
  const expectedLine = e.collectableNow || e.openRemaining
    ? `<p class="view-sub" style="margin:-4px 0 10px">دخل متوقع يتحصّل دلوقتي: <b class="num">${L.money(e.collectableNow)}</b>${e.readyRemaining ? ` (جاهز ${L.money(e.readyRemaining)})` : ''}${e.debtorRemaining ? ` (مدينين بعد التسليم ${L.money(e.debtorRemaining)})` : ''}${e.openRemaining ? ` · ومتبقي على شغل مفتوح ${L.money(e.openRemaining)}` : ''}</p>` : '';
  if (!na.count) return `<div class="section-head"><h2>محتاج تدخّل دلوقتي</h2></div>${expectedLine}
    <div class="empty"><b>مفيش حاجة مستعجلة</b>مفيش جاهز متأخر ولا مدين ولا مستني موافقة أو قطع — الشغل ماشي.</div>`;
  const groups = [['readyStale', 'جاهز أكثر من 3 أيام ولسه ما اتسلّمش'],
    ['debtors', 'استلم جهازه ولسه عليه فلوس'], ['late', 'متأخر عن معاد التسليم المتفق'],
    ['waitingApproval', 'مستني موافقة العميل على السعر'], ['waitingParts', 'مستني قطع غيار']];
  return `<div class="section-head"><h2>محتاج تدخّل دلوقتي (${na.count})</h2></div>${expectedLine}
  ${groups.filter(([k]) => na[k].length).map(([k, label]) =>
    `<div class="section-head" style="margin-top:10px"><h2 style="font-size:1rem">${label} (${na[k].length})</h2></div>
     ${na[k].slice(0, 5).map(j => jobCard(j)).join('')}
     ${na[k].length > 5 ? `<p style="color:var(--muted);text-align:center">+ ${na[k].length - 5} تذكرة تانية في المجموعة دي — شوفها في «الشغل»</p>` : ''}`).join('')}`;
}

/* ---------------- Dashboard ---------------- */
function vHome() {
  const open = db.jobs.filter(j => L.OPEN_STATUSES.includes(j.status));
  const ready = db.jobs.filter(j => j.status === 'ready');
  const forgotten = db.jobs.map(j => ({ j, f: L.forgottenTier(j) })).filter(x => x.f).sort((a, b) => b.f.days - a.f.days);
  const low = db.inventory.filter(L.isLowStock);
  const todaySales = db.sales.filter(s => L.daysBetween(s.at, new Date()) === 0).reduce((s, x) => s + x.total, 0);
  const yesterdaySales = db.sales.filter(s => L.daysBetween(s.at, new Date()) === 1).reduce((s, x) => s + x.total, 0);
  const salesCtx = todaySales === yesterdaySales ? `زي امبارح بالظبط (${L.money(yesterdaySales)})`
    : `${todaySales > yesterdaySales ? 'أعلى' : 'أقل'} من امبارح بـ ${L.money(Math.abs(todaySales - yesterdaySales))} (امبارح ${L.money(yesterdaySales)})`;
  const oldestReady = ready.slice().sort((a, b) => new Date(a.readyAt || a.createdAt) - new Date(b.readyAt || b.createdAt))[0];
  const due = open.reduce((s, j) => s + L.jobTotals(j).remaining, 0);
  const p = L.trueProfit(db);
  const urgent = open.filter(j => j.priority === 'urgent');
  return `
  <section class="hero"><p class="k">مبيعات النهارده (إكسسوار)${todaySales ? ` · ${salesCtx}` : ''}</p>
    <p class="big num" ${todaySales ? `title="${L.money(todaySales)}"` : ''}>${todaySales ? L.moneyCompact(todaySales) : 'لسه مفيش مبيعات'}</p>
    <div class="row">${open.length ? `<span class="pill">${open.length} جهاز في الورشة</span>` : '<span class="pill">الورشة فاضية — استلم أول جهاز من تحت</span>'}
    ${ready.length ? `<span class="pill">${ready.length} جاهز للاستلام</span>` : ''}
    ${forgotten.length ? `<span class="pill">${forgotten.length} منسي محتاج متابعة</span>` : ''}
    ${urgent.length ? `<span class="pill">${urgent.length} مستعجل</span>` : ''}</div></section>

  <div class="quick" role="group" aria-label="إجراءات سريعة">
    <button data-action="nav" data-view="intake">${icon('plus')}استلام جهاز</button>
    <button data-action="nav" data-view="jobs">${icon('wrench')}لوحة الشغل</button>
    <button data-action="nav" data-view="pos">${icon('cart')}بيع إكسسوار</button>
    <button data-action="goto" data-view="more" data-sub="inventory">${icon('box')}المخزون</button>
  </div>

  <div class="grid kpis">
    ${can('reports') ? `<div class="card kpi primary"><p class="k">${icon('chart', 17)} الربح الحقيقي الكلي</p><p class="v num" ${p.revenue ? `title="${L.money(p.profit)}"` : ''} style="color:${p.profit >= 0 ? 'var(--petrol)' : 'var(--danger)'}">${p.revenue ? L.moneyCompact(p.profit) : 'لسه مفيش إيراد'}</p><p class="s">${p.revenue ? `إيراد ${L.money(p.revenue)} بعد القطع والمصروفات` : 'هيظهر بعد أول تسليم أو بيع'}</p></div>` : ''}
    <div class="card kpi ${due ? 'alert' : ''}"><p class="k">${icon('clock', 17)} فلوس لسه برّه</p><p class="v num" ${due ? `title="${L.money(due)}"` : ''}>${due ? L.moneyCompact(due) : 'مفيش فلوس برّه'}</p><p class="s">${due ? `متبقي على ${open.length} جهاز مفتوح` : 'كل الأجهزة المفتوحة مدفوعة'}</p></div>
    <div class="card kpi"><p class="k">${icon('check', 17)} جاهز للاستلام</p><p class="v num">${ready.length ? `${ready.length} جهاز` : 'مفيش جاهز'}</p><p class="s">${oldestReady ? `أقدمهم جاهز ${relDate(oldestReady.readyAt)} (${fmtDate(oldestReady.readyAt)})` : 'مفيش حاجة مستنية العميل'}</p></div>
    <div class="card kpi ${low.length ? 'alert' : ''}"><p class="k">${icon('box', 17)} مخزون بيخلص</p><p class="v num">${low.length ? `${low.length} صنف` : 'المخزون تمام'}</p><p class="s">${low.slice(0, 2).map(i => esc(i.name)).join('، ') || 'مفيش صنف قرب يخلص'}</p></div>
  </div>

  ${needsActionSection()}
  ${intakeInbox()}

  <div class="section-head"><h2>أحدث الشغل</h2><button class="linkbtn" data-action="nav" data-view="jobs">عرض الكل</button></div>
  ${open.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4).map(j => jobCard(j)).join('') || '<div class="empty"><b>مفيش شغل مفتوح</b>استلم أول جهاز من زر «استلام» اللي تحت.</div>'}`;
}

/* ---------------- Jobs: Kanban + list ---------------- */
function vJobs() {
  const q = jobsQuery.trim().toLowerCase();
  const match = j => !q || [j.customerName, j.phone, j.brand, j.model, j.code].join(' ').toLowerCase().includes(q);
  const cols = L.STATUSES.filter(s => s.id !== 'cancelled');
  const list = db.jobs.filter(match).filter(j => jobsFilter === 'all' || j.status === jobsFilter)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return `<h2 class="view-title">الشغل</h2><p class="view-sub">اسحب الكارت أو دوس «التالي» عشان تحرك الجهاز بين المراحل.</p>
  <div class="toolbar">
    <div class="search"><label class="sr" for="q" style="position:absolute;left:-9999px">بحث</label>
      <input id="q" type="search" placeholder="ابحث بالاسم، التليفون، الموديل، أو الكود…" value="${esc(jobsQuery)}" data-search>
      ${jobsQuery ? '<button class="search-clear" type="button" data-action="clear-search" aria-label="مسح البحث">✕</button>' : ''}</div>
    <div class="seg" role="group" aria-label="طريقة العرض">
      <button data-action="jobs-mode" data-mode="kanban" aria-pressed="${jobsMode === 'kanban'}">لوحة</button>
      <button data-action="jobs-mode" data-mode="list" aria-pressed="${jobsMode === 'list'}">قائمة</button></div>
  </div>
  ${q ? `<p class="view-sub" style="margin:-4px 0 10px">نتائج البحث: <b class="num">${list.length}</b> تذكرة</p>` : ''}
  ${jobsMode === 'kanban'
    ? `<div class="kanban">${cols.map(s => {
        const items = db.jobs.filter(j => j.status === s.id && match(j));
        return `<section class="kcol" data-drop="${s.id}" aria-label="${s.label}">
          <h3><span><span style="color:${s.color}">●</span> ${s.label}</span>${items.length ? `<span class="count num">${items.length}</span>` : ''}</h3>
          ${items.slice(0, jobsLimit).map(j => jobCard(j, true)).join('') || '<p style="color:var(--muted);text-align:center;padding:16px 8px">مفيش أجهزة هنا — اسحب تذكرة للمرحلة دي أو استلم جهاز جديد</p>'}
          ${items.length > jobsLimit ? `<p style="color:var(--muted);text-align:center">+ ${items.length - jobsLimit} تذكرة تانية في المرحلة دي</p>` : ''}
        </section>`; }).join('')}</div>
       ${db.jobs.some(j => match(j) && db.jobs.filter(x => x.status === j.status && match(x)).length > jobsLimit) ? '<button class="btn block" data-action="jobs-more">عرض المزيد</button>' : ''}`
    : `<div class="filterchips">${[['all', 'الكل'], ...L.STATUSES.map(s => [s.id, s.short])].map(([id, label]) =>
        `<button data-action="jobs-filter" data-f="${id}" aria-pressed="${jobsFilter === id}">${label}</button>`).join('')}</div>
       ${list.slice(0, jobsLimit).map(j => jobCard(j)).join('') || '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة بحث تانية أو غيّر الفلتر.</div>'}
       ${list.length > jobsLimit ? `<button class="btn block" data-action="jobs-more">عرض المزيد — باقي ${list.length - jobsLimit} من ${list.length}</button>` : ''}`}`;
}

function setStatus(j, status, note) {
  const gate = L.statusGate(j, status); // بوابة واحدة لكل الطرق: لوحة/سحب/أزرار حالة
  if (!gate.ok) { toast(gate.error); return false; }
  if (status === 'delivered' && j.status === 'delivered') return true; // إعادة تسليم ما تمدّش الضمان ولا تكرر السجل
  const from = L.statusOf(j.status).label;
  if (status === 'delivered') L.deliverJob(j); // حالة+تاريخ+مسح رمز القفل+مؤقّت في تعديل واحد قبل save واحدة
  else j.status = status;
  if (status === 'ready') j.readyAt = nowISO();
  j.history.push({ at: nowISO(), text: note || `الحالة: ${from} ← ${L.statusOf(status).label}` });
  save();
  return true;
}
function moveJob(id, dir) {
  const j = jobById(id); if (!j) return;
  const flow = L.STATUSES.map(s => s.id).filter(x => x !== 'cancelled');
  const i = flow.indexOf(j.status), n = flow[i + dir];
  if (!n) { toast(dir > 0 ? 'دي آخر مرحلة' : 'دي أول مرحلة'); return; }
  const gate = L.statusGate(j, n);
  if (!gate.ok) { toast(gate.error); openJobSheet(id); render(); return; }
  if (n === 'delivered' && L.jobTotals(j).remaining > 0 && !confirm(`لسه باقي ${L.money(L.jobTotals(j).remaining)} على العميل. تسلّم برضه؟`)) return;
  if (setStatus(j, n)) toast(`${j.code}: ${L.statusOf(n).label}`); render();
}
function stopTimer(j) { if (j.timerStartedAt) { j.timerSec += Math.floor((Date.now() - j.timerStartedAt) / 1000); j.timerStartedAt = null; } }
const liveTimer = j => j.timerSec + (j.timerStartedAt ? Math.floor((Date.now() - j.timerStartedAt) / 1000) : 0);

/* ---------------- Intake (استلام في دقيقتين) ---------------- */
function newDraft() {
  return { requestId: L.uid('req'), customerName: '', phone: '', brand: '', model: '', imei: '', issue: '', accessories: 'بدون إكسسوار', lock: '', priority: 'normal', techId: me().id, paid: '', payMethod: 'cash', transferRef: '', faultTemplateId: '', gradeName: '', promisedAt: '', checklist: {}, photos: [], signature: null, conditionNotes: '' };
}
const templateById = id => (db.faultTemplates || []).find(t => t.id === id) || null;
function templatePreviewHtml(d) {
  const tpl = templateById(d.faultTemplateId);
  if (!tpl) return '';
  const grades = L.templateGrades(tpl);
  const grade = L.resolveGrade(tpl, d.gradeName);
  const gradeSelect = grades.length ? `<div class="field" style="margin-top:10px"><label for="f-grade">درجة القطعة (العميل بيختار وتتسجل على التذكرة)</label>
    <select id="f-grade" data-draft="gradeName"><option value="">من غير درجة محددة — سعر القالب/الموديل</option>
    ${grades.map(g => `<option value="${esc(g.name)}" ${grade && grade.name === g.name ? 'selected' : ''}>${esc(g.name)} — ${g.price == null ? 'مش متسعّرة' : L.money(g.price)} · ضمان ${g.warrantyDays ?? tpl.warrantyDays ?? 0} يوم</option>`).join('')}</select>
    <p class="hint">سعر الدرجة وضمانها بيقدّموا على سعر القالب، والدرجة اللي بلا سعر بتظهر «مش متسعّرة» بدل رقم مخترع.</p></div>` : '';
  if (grade) return gradeSelect + (grade.price == null
    ? `<p class="notice warn" style="margin:8px 0 0"><b>مش متسعّرة:</b> درجة «${esc(grade.name)}» من قالب «${esc(tpl.name)}» مالها سعر — ما تقولش رقم للعميل، السعر بعد التشخيص وموافقته. ضمان الدرجة ${grade.warrantyDays ?? tpl.warrantyDays ?? 0} يوم.</p>`
    : `<p class="notice ok" style="margin:8px 0 0">درجة «${esc(grade.name)}» من قالب «${esc(tpl.name)}»: <b class="num">${L.money(grade.price)}</b> · ضمان ${grade.warrantyDays ?? tpl.warrantyDays ?? 0} يوم${tpl.warrantyText ? ` — ${esc(tpl.warrantyText)}` : ''}<br>اختيار العميل هيتسجل على التذكرة، وده سعر متفق مبدئيًا؛ إجمالي التذكرة بيتحسب من القطع والمصنعية.</p>`);
  const r = L.resolveTemplatePrice(tpl, d.brand, d.model);
  return gradeSelect + (r.priced
    ? `<p class="notice ok" style="margin:8px 0 0">سعر قالب «${esc(tpl.name)}»${r.source === 'model' ? ` لموديل ${esc(r.matched)}` : ''}: <b class="num">${L.money(r.amount)}</b> · ضمان ${tpl.warrantyDays || 0} يوم${tpl.warrantyText ? ` — ${esc(tpl.warrantyText)}` : ''}<br>ده سعر متفق مبدئيًا؛ إجمالي التذكرة بيتحسب من القطع والمصنعية.</p>`
    : `<p class="notice warn" style="margin:8px 0 0"><b>مش متسعّر:</b> قالب «${esc(tpl.name)}» مالوش سعر${d.model ? ` لموديل ${esc(d.brand)} ${esc(d.model)}` : ' للموديل ده'} — ما تقولش رقم للعميل، السعر بعد التشخيص وموافقته. ضمان القالب ${tpl.warrantyDays || 0} يوم.</p>`);
}
function vIntake() {
  if (!draft) draft = newDraft();
  const d = draft, step = intakeStep;
  const stepsBar = `<ol class="steps">${['العميل والجهاز', 'الفحص والصور', 'التوقيع والتسليم'].map((s, i) =>
    `<li class="${step === i + 1 ? 'on' : ''}" ${step === i + 1 ? 'aria-current="step"' : ''}>${i + 1 < step ? `<button type="button" data-action="intake-step" data-step="${i + 1}">${i + 1}. ${s}</button>` : `${i + 1}. ${s}`}</li>`).join('')}</ol>`;
  let body = '';
  if (step === 1) body = `<div class="cols">
    <div class="field"><label for="f-name">اسم العميل *</label><input id="f-name" type="text" autocomplete="name" value="${esc(d.customerName)}" data-draft="customerName" placeholder="مثال: أحمد سمير"></div>
    <div class="field"><label for="f-phone">رقم الموبايل (واتساب) *</label><input id="f-phone" type="tel" inputmode="tel" dir="ltr" style="text-align:end" value="${esc(d.phone)}" data-draft="phone" placeholder="01xxxxxxxxx">
      <p class="hint" id="phone-hint">${d.phone && !L.isValidPhoneEG(d.phone) ? 'الرقم شكله مش مصري صحيح — راجعه' : 'هنبعت عليه حالة الجهاز وعرض السعر'}</p></div>
    <div class="field"><label for="f-brand">الشركة</label><input id="f-brand" type="text" list="brands" value="${esc(d.brand)}" data-draft="brand" placeholder="iPhone / Samsung…">
      <datalist id="brands"><option>iPhone</option><option>Samsung</option><option>Xiaomi</option><option>Oppo</option><option>Realme</option><option>Honor</option><option>Vivo</option><option>Huawei</option><option>Infinix</option></datalist></div>
    <div class="field"><label for="f-model">الموديل *</label><input id="f-model" type="text" value="${esc(d.model)}" data-draft="model" placeholder="11 / A52 / Note 11"></div>
    <div class="field"><label for="f-imei">IMEI / سيريال (اختياري)</label><input id="f-imei" type="text" inputmode="numeric" dir="ltr" style="text-align:end" value="${esc(d.imei)}" data-draft="imei"></div>
    <div class="field"><label for="f-tech">الفني المسؤول</label><select id="f-tech" data-draft="techId">${db.users.filter(u => u.role !== 'cashier').map(u => `<option value="${u.id}" ${d.techId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div></div>
    <div class="field"><label for="f-issue">العطل زي ما العميل قاله *</label><textarea id="f-issue" data-draft="issue" placeholder="مثال: الشاشة مكسورة من وقعة، اللمس بيعلّق فوق">${esc(d.issue)}</textarea></div>
    <div class="cols"><div class="field"><label for="f-tpl">قالب عطل (سعر وضمان جاهزين)</label>
      <select id="f-tpl" data-draft="faultTemplateId"><option value="">من غير قالب</option>
      ${(db.faultTemplates || []).map(t => `<option value="${t.id}" ${d.faultTemplateId === t.id ? 'selected' : ''}>${esc(t.name)}${t.price == null && !(t.modelPrices || []).some(e => e.price != null) ? ' — مش متسعّر' : ''}</option>`).join('')}</select>
      <p class="hint">${(db.faultTemplates || []).length ? 'السعر الأدق للموديل بيطبق لوحده، واللي مالوش سعر بيظهر «مش متسعّر».' : 'لسه مفيش قوالب — ضيفها من «المزيد» عشان الاستلام يبقى بسعر ثابت.'}</p></div>
    <div class="field"><label for="f-promised">معاد تسليم متفق (اختياري)</label>
      <input id="f-promised" type="date" data-draft="promisedAt" value="${esc(d.promisedAt || '')}">
      <p class="hint">لو عدّى المعاد والجهاز لسه في الورشة هيظهر في «محتاج تدخّل دلوقتي».</p></div></div>
    <div id="tpl-preview">${templatePreviewHtml(d)}</div>
    <div class="cols"><div class="field"><label for="f-acc">إكسسوار مع الجهاز</label><input id="f-acc" type="text" value="${esc(d.accessories)}" data-draft="accessories"></div>
    <div class="field"><label for="f-pri">الأولوية</label><select id="f-pri" data-draft="priority"><option value="normal" ${d.priority === 'normal' ? 'selected' : ''}>عادية</option><option value="urgent" ${d.priority === 'urgent' ? 'selected' : ''}>مستعجل — العميل مستني</option></select></div></div>
    <button class="btn petrol block" data-action="intake-next">التالي: الفحص والصور</button>`;
  if (step === 2) body = `
    <p class="notice info">علّم على اللي شغال فعلًا قدام العميل. اللي مش متعلّم = كان بايظ قبل الاستلام، وده بيحميك من الخلافات.</p>
    <div class="btnrow"><button type="button" class="btn small" data-action="check-all">تحديد الكل شغال</button><button type="button" class="btn small" data-action="check-none">إلغاء التحديد</button></div>
    <div class="checkgrid">${L.CHECKLIST.map((c, i) => `<label class="checkitem"><input type="checkbox" data-check="${i}" ${d.checklist[i] ? 'checked' : ''}>${c}</label>`).join('')}</div>
    <div class="field"><label>صور حالة الجهاز (من موبايلك — معاينة محلية)</label>
      <div class="photos">${[0, 1, 2].map(i => `<label class="photo">${d.photos[i] ? `<img loading="lazy" decoding="async" src="${d.photos[i]}" alt="صورة حالة الجهاز ${i + 1}">` : `${icon('phone', 26)}<span>${['وش الجهاز', 'ضهر الجهاز', 'العيب عن قرب'][i]}</span>`}
        <input type="file" accept="image/*" capture="environment" data-photo="${i}" aria-label="صورة ${i + 1}"></label>`).join('')}</div>
      <p class="hint">الصور بتتصغّر وبتتخزن على الجهاز ده بس. في النسخة الأونلاين هتترفع على تخزين سحابي.</p></div>
    <div class="field"><label for="f-cond">ملاحظات حالة إضافية</label><input id="f-cond" type="text" value="${esc(d.conditionNotes)}" data-draft="conditionNotes" placeholder="خدش في الضهر، جراب مع الجهاز…"></div>
    <div class="btnrow"><button class="btn" data-action="intake-back">رجوع</button><button class="btn petrol" data-action="intake-next">التالي: التوقيع</button></div>`;
  if (step === 3) body = `
    <div class="field"><label for="f-lock">رمز قفل الجهاز (لو العميل وافق يسيبه)</label>
      <input id="f-lock" type="password" autocomplete="off" value="${esc(d.lock)}" data-draft="lock" placeholder="PIN أو نمط — اختياري">
      <p class="hint">بيتخزن مشفّر على الجهاز ده، مش بيظهر إلا برقمك السري، وبيتمسح نهائيًا لحظة تسليم الجهاز.</p></div>
    <div class="cols"><div class="field"><label for="f-paid">عربون مدفوع دلوقتي (ج.م)</label><input id="f-paid" type="number" inputmode="numeric" min="0" value="${esc(d.paid)}" data-draft="paid" placeholder="0"></div>
    <div class="field"><label for="f-paym">طريقة الدفع</label><select id="f-paym" data-draft="payMethod">${L.PAYMENT_METHODS.map(m => `<option value="${m.id}" ${d.payMethod === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div></div>
    <div class="field"><label for="f-transfer">رقم عملية التحويل (إنستاباي/محفظة — اختياري)</label>
      <input id="f-transfer" type="text" dir="ltr" style="text-align:end" value="${esc(d.transferRef || '')}" data-draft="transferRef" placeholder="رقم العملية من رسالة التأكيد">
      <p class="hint">لو الرقم اتسجل قبل كده هننبهك قبل ما نكمل — حماية من تسجيل نفس التحويل مرتين.</p></div>
    <div class="field"><label>توقيع العميل على الاستلام والشروط</label>
      <canvas class="sig" id="sig" width="640" height="340" aria-label="مساحة توقيع العميل"></canvas>
      <div class="btnrow" style="margin-top:8px"><button class="btn small" data-action="sig-clear">مسح التوقيع</button></div>
      <p class="hint">بالتوقيع العميل موافق إن الفحص ممكن يكشف أعطال إضافية، وإن مفيش إصلاح هيبدأ قبل موافقته على السعر، وإن الجهاز المنسي أكتر من 90 يوم بيتم التصرف فيه حسب سياسة المحل المعلنة.</p></div>
    <div class="btnrow"><button class="btn" data-action="intake-back">رجوع</button>
    <button class="btn primary" data-action="intake-submit">${icon('check', 20)} استلام وإنشاء تذكرة</button></div>`;
  const hasDraftData = Boolean(d.customerName || d.phone || d.model || d.issue || d.photos.some(Boolean));
  return `<div class="section-head" style="margin-top:0"><div><h2 class="view-title">استلام جهاز</h2><p class="view-sub" style="margin-bottom:0">ثلاث خطوات سريعة — الهدف تخلص في دقيقتين والعميل واقف.</p></div>
    ${hasDraftData ? '<button type="button" class="linkbtn" data-action="intake-reset">مسح المسودة</button>' : ''}</div>
    ${stepsBar}<form class="form">${body}</form>`;
}

let submitting = false;
async function submitIntake() {
  if (submitting || !draft) return; // ديدوب: دوسة مزدوجة ما تعملش تذكرتين
  submitting = true;
  try {
  const d = draft;
  if (nonNeg(d.paid) > 0 && d.transferRef?.trim()) {
    const dup = L.findDuplicateTransfer(db, d.transferRef);
    if (dup.length && !confirm(`تنبيه: رقم العملية «${d.transferRef.trim()}» اتسجل قبل كده (${dup.map(x => `${L.money(x.amount)}${x.code ? ' على تذكرة ' + x.code : ' في بيعة إكسسوار'}`).join('، ')}). ده نفس التحويل ولا تحويل جديد؟ دوس «موافق» بس لو متأكد إنه جديد.`)) return;
  }
  let lockCipher = null, lockSkipped = false;
  if (d.lock.trim()) {
    try { lockCipher = await encryptLock(d.lock.trim()); }
    catch { lockCipher = null; lockSkipped = true; }
  }
  const job = {
    id: L.uid('job'), requestId: d.requestId, code: L.uniqueTrackingCode(db.jobs.map(j => j.code)), token: L.makeToken(),
    customerName: d.customerName.trim(), phone: d.phone.trim(), brand: d.brand.trim() || 'جهاز', model: d.model.trim(),
    imei: d.imei.trim(), issue: d.issue.trim(), accessories: d.accessories, conditionNotes: d.conditionNotes,
    internalNotes: '', customerNotes: '', postChecklist: {},
    checklist: { ...d.checklist }, photos: d.photos.filter(Boolean), signature: d.signature,
    lockCipher, status: 'received', techId: d.techId, priority: d.priority,
    parts: [], labor: 0, discount: 0, paid: 0, payments: [], payMethod: d.payMethod || 'cash', quoteState: 'none', warrantyDays: 30,
    faultType: '', templateId: null, priceQuote: null, promisedAt: d.promisedAt || '',
    timerSec: 0, timerStartedAt: null, createdAt: nowISO(),
    history: [{ at: nowISO(), text: `تم استلام الجهاز بواسطة ${me().name}` }],
  };
  const tpl = templateById(d.faultTemplateId);
  if (tpl) L.applyTemplate(job, tpl, new Date(), { grade: d.gradeName || '' }); // سعر متفق مبدئيًا + ضمان القالب، من غير ما يلمس إجمالي القطع/المصنعية
  if (nonNeg(d.paid) > 0) L.recordPayment(job, { amount: nonNeg(d.paid), method: d.payMethod || 'cash',
    requestId: d.requestId + ':deposit', note: 'عربون عند الاستلام', by: me().name, transferRef: d.transferRef || '' });
  const { added, job: saved } = L.addJobOnce(db.jobs, job); // نفس المسودة مرتين = تذكرة واحدة وعربون واحد
  save(); draft = null; intakeStep = 1; view = 'jobs';
  openJobSheet(saved.id, added); render();
  toast(lockSkipped ? `اتعملت تذكرة ${saved.code} — التشفير محتاج HTTPS فماتحفظش رمز القفل`
    : (added ? `اتعملت تذكرة ${saved.code}` : `التذكرة دي موجودة أصلًا: ${saved.code}`));
  } finally { submitting = false; }
}

/* ---------------- QR drawing ---------------- */
function drawQR(canvas, text) {
  try {
    const m = L.qrMatrix(text), n = m.length, quiet = 2, cell = Math.floor(canvas.width / (n + quiet * 2));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#12211f';
    m.forEach((row, y) => row.forEach((v, x) => { if (v) ctx.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell); }));
  } catch { canvas.replaceWith(Object.assign(document.createElement('p'), { textContent: 'الكود: ' + text })); }
}
const trackURL = j => `${location.href.split('#')[0]}#track/${j.token}`;
const approveURL = j => `${location.href.split('#')[0]}#approve/${j.token}`;

/* ---------------- Job detail sheet ---------------- */
function openJobSheet(id, justCreated = false) {
  const j = jobById(id); if (!j) return;
  captureFocus();
  const t = L.jobTotals(j), w = L.warrantyState(j);
  const flow = L.STATUSES.filter(s => s.id !== 'cancelled');
  const postOk = L.CHECKLIST.filter((_, i) => j.postChecklist?.[i] === 'ok').length;
  const postIssue = L.CHECKLIST.filter((_, i) => j.postChecklist?.[i] === 'issue').length;
  sheet = `<div class="sheet-wrap" data-action="sheet-bg"><section class="sheet" role="dialog" aria-modal="true" aria-label="تفاصيل التذكرة ${j.code}">
    <div class="grab"></div>
    <div class="sheet-head"><div style="flex:1"><h2>${esc(j.brand)} ${esc(j.model)} — ${esc(L.displayName(j.customerName))}</h2>
      <p style="margin:4px 0 0">${statusChip(j)} ${forgottenChip(j)} <span class="code ltr">${j.code}</span></p></div>
      <button class="iconbtn" data-action="close-sheet" aria-label="إغلاق">✕</button></div>
    ${justCreated ? `<p class="notice ok">التذكرة جاهزة. ادي العميل الكود أو صوّر الـQR، وابعتله رسالة الاستلام واتساب.</p>` : ''}

    <div class="card" style="margin-bottom:12px"><dl class="kv">
      <dt>العميل</dt><dd>${esc(j.customerName)}</dd>
      <dt>الموبايل</dt><dd class="ltr num">${esc(j.phone)} ${j.phone && !L.isDemoPhone(j.phone) ? `<a class="btn small" style="margin-inline-start:8px" href="tel:${esc(j.phone.replace(/[^\d+]/g, ''))}">اتصال</a>` : ''}</dd>
      <dt>العطل</dt><dd>${esc(j.issue)}</dd>
      ${j.faultType ? `<dt>نوع العطل</dt><dd>${esc(j.faultType)}</dd>` : ''}
      ${j.warrantyOf ? `<dt>مرتجع ضمان</dt><dd>مربوط بالتذكرة الأصلية <span class="code ltr">${esc((jobById(j.warrantyOf) || {}).code || '')}</span> — له أولوية</dd>` : ''}
      ${j.promisedAt ? `<dt>معاد التسليم المتفق</dt><dd>${fmtDate(j.promisedAt)}</dd>` : ''}
      ${j.imei ? `<dt>IMEI</dt><dd class="ltr num">${esc(j.imei)}</dd>` : ''}
      <dt>الفني</dt><dd>${esc(techName(j.techId))}</dd>
      <dt>الاستلام</dt><dd>${fmtDate(j.createdAt)} (${relDate(j.createdAt)})</dd>
      ${j.accessories ? `<dt>إكسسوار</dt><dd>${esc(j.accessories)}</dd>` : ''}
      ${j.conditionNotes ? `<dt>حالة الجهاز</dt><dd>${esc(j.conditionNotes)}</dd>` : ''}
      ${w ? `<dt>الضمان</dt><dd>${w.active ? `شغال — باقي ${w.daysLeft} يوم` : 'انتهى'} (لحد ${fmtDate(w.end)})</dd>` : ''}
    </dl>
    </div>

    ${(() => { const ev = L.intakeEvidence(j); return `<div class="card" style="margin-bottom:12px">
      <h3 style="margin:0 0 6px">أدلة الاستلام ${ev.complete ? '<span class="chip ok">كاملة</span>' : '<span class="chip warn">ناقصة</span>'}</h3>
      <p style="margin:0 0 10px;color:var(--muted);font-size:.88rem">فحص ${ev.checkedCount}/${ev.total} · صور ${ev.photos} · توقيع ${ev.hasSignature ? 'موجود' : 'مش موجود'}${ev.missing.length ? ` — الناقص: ${ev.missing.join('، ')}` : ' — دي اللي بتقفل نزاع حالة الجهاز عند الاستلام.'}</p>
      <p style="margin:0;font-size:.9rem"><b>شغال عند الاستلام:</b> ${ev.checked.join('، ') || '—'}<br><span style="color:var(--danger)"><b>مش شغال/مش متأكد:</b> ${ev.unchecked.join('، ') || '—'}</span></p>
      ${ev.conditionNotes ? `<p style="margin:10px 0 0"><b>ملاحظات الحالة:</b> ${esc(ev.conditionNotes)}</p>` : ''}
      ${j.photos?.length ? `<div class="photos" style="margin-top:12px">${j.photos.map((p, i) => `<div class="photo"><img loading="lazy" decoding="async" src="${p}" alt="صورة حالة الجهاز ${i + 1}"></div>`).join('')}</div>` : '<p style="margin:10px 0 0;color:var(--muted)">مفيش صور حالة متسجلة على التذكرة دي.</p>'}
      ${j.signature ? `<p style="margin:12px 0 4px"><b>توقيع العميل على الاستلام والشروط:</b></p><img loading="lazy" decoding="async" src="${j.signature}" alt="توقيع العميل" style="max-width:260px;background:#fff;border:1px solid var(--border);border-radius:12px">` : '<p style="margin:10px 0 0;color:var(--muted)">مفيش توقيع عميل متسجل على التذكرة دي.</p>'}
    </div>`; })()}

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 10px">حالة الجهاز</h3>
      <div class="filterchips" style="margin:0">${flow.map(s => `<button data-action="set-status" data-id="${j.id}" data-status="${s.id}" aria-pressed="${j.status === s.id}">${s.short}</button>`).join('')}</div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px;flex-wrap:wrap">
        <span class="timer num" data-timer="${j.id}">${L.fmtDuration(liveTimer(j))}</span>
        <span style="color:var(--muted);font-size:.88rem">وقت شغل الفني</span>
        ${j.timerStartedAt
          ? `<button class="btn small danger" data-action="timer-stop" data-id="${j.id}">إيقاف المؤقّت</button>`
          : `<button class="btn small petrol" data-action="timer-start" data-id="${j.id}">${icon('clock', 17)} بدء الشغل</button>`}
      </div></div>

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 8px">التشخيص ${L.hasDiagnosis(j) ? '<span class="chip ok">مسجل</span>' : '<span class="chip warn">لسه ما اتسجلش</span>'}</h3>
      ${L.hasDiagnosis(j) ? `<p style="margin:0 0 8px">${esc(L.diagnosisNote(j))}</p>
        <p style="margin:0 0 10px;color:var(--muted);font-size:.85rem">${j.diagnosis.by ? `بواسطة ${esc(j.diagnosis.by)} · ` : ''}${j.diagnosis.at ? fmtDate(j.diagnosis.at) : ''}</p>`
        : '<p class="notice warn" style="margin:0 0 10px">مفيش عرض سعر ولا موافقة عميل قبل ما التشخيص يتسجل هنا.</p>'}
      <div class="form" style="gap:10px">
        <div class="field"><label for="diagnosis-note">${L.hasDiagnosis(j) ? 'تعديل التشخيص' : 'نتيجة الفحص (العطل وسببه والإصلاح المقترح)'}</label>
          <textarea id="diagnosis-note" maxlength="1000" placeholder="مثال: البطارية منتفخة والسوكيت سليم — تغيير بطارية">${esc(L.diagnosisNote(j))}</textarea></div>
        <button class="btn small petrol" data-action="save-diagnosis" data-id="${j.id}">حفظ التشخيص</button>
      </div></div>

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 8px">التكلفة والموافقة</h3>
      ${j.priceQuote ? (j.priceQuote.priced
        ? `<p class="notice ok" style="margin:0 0 10px">${j.priceQuote.source === 'warranty' ? 'إصلاح ضمان — من غير تكلفة على العميل على نفس العطل.' : `سعر قالب «${esc(j.priceQuote.faultType)}»${j.priceQuote.grade ? ` بدرجة «${esc(j.priceQuote.grade)}» اختارها العميل` : ''} المتفق مبدئيًا${j.priceQuote.source === 'model' ? ` لموديل ${esc(j.priceQuote.matched)}` : ''}: <b class="num">${L.money(j.priceQuote.amount)}</b>`} · ضمان ${j.priceQuote.warrantyDays || 0} يوم${j.priceQuote.warrantyText ? `<br>${esc(j.priceQuote.warrantyText)}` : ''}</p>`
        : `<p class="notice warn" style="margin:0 0 10px"><b>مش متسعّر:</b> قالب «${esc(j.priceQuote.faultType)}»${j.priceQuote.grade ? ` بدرجة «${esc(j.priceQuote.grade)}»` : ''} مالوش سعر للموديل ده — السعر النهائي بعد التشخيص وموافقة العميل، وما تبعتش عرض سعر برقم مخترع.</p>`) : ''}
      ${j.parts.length ? j.parts.map((p, i) => `<div class="cartline"><span>${esc(p.name)} × ${p.qty}</span><span class="num">${L.money(p.price * p.qty)}
        <button class="linkbtn" data-action="remove-part" data-id="${j.id}" data-i="${i}" aria-label="حذف القطعة">حذف</button></span></div>`).join('') : '<p style="color:var(--muted);margin:0 0 8px">لسه مفيش قطع مضافة.</p>'}
      <div class="form" style="gap:10px;margin-top:10px">
        <div class="field"><label for="part-sel">إضافة قطعة من المخزون (بتتخصم من الكمية)</label>
          <select id="part-sel">${db.inventory.filter(i => i.qty > 0).map(i => `<option value="${i.id}">${esc(i.name)} — ${L.money(i.price)} (متاح ${i.qty})</option>`).join('') || '<option value="">المخزون فاضي</option>'}</select></div>
        <button class="btn small" data-action="add-part" data-id="${j.id}">إضافة القطعة</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div class="field"><label for="labor">مصنعية</label><input id="labor" type="number" inputmode="numeric" min="0" value="${j.labor}"></div>
          <div class="field"><label for="discount">خصم</label><input id="discount" type="number" inputmode="numeric" min="0" value="${j.discount}"></div>
        </div>
        <button class="btn small petrol" data-action="save-money" data-id="${j.id}">حفظ المصنعية والخصم</button>
        <div style="border-top:1px solid var(--border);padding-top:12px">
          <h4 style="margin:0 0 8px">تسجيل دفعة جديدة</h4>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div class="field"><label for="pay-amount">المبلغ (ج.م)</label><input id="pay-amount" type="number" inputmode="numeric" min="0" placeholder="0" data-id="${j.id}"></div>
            <div class="field"><label for="pay-method">طريقة الدفع</label><select id="pay-method">${L.PAYMENT_METHODS.map(m => `<option value="${m.id}" ${(j.payMethod || 'cash') === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div>
          </div>
          <div class="field" style="margin-top:8px"><label for="pay-transfer">رقم عملية التحويل (إنستاباي/محفظة — اختياري)</label>
            <input id="pay-transfer" type="text" dir="ltr" style="text-align:end" placeholder="رقم العملية من رسالة التأكيد">
            <p class="hint">لو الرقم اتسجل قبل كده على أي تذكرة أو بيعة هننبهك قبل التسجيل.</p></div>
          <button class="btn small primary" style="margin-top:10px" data-action="record-payment" data-id="${j.id}" data-req="${payRequestIds[j.id] ??= L.uid('payreq')}">تسجيل الدفعة</button>
          <p class="hint" style="color:var(--muted);font-size:.82rem;margin:8px 0 0">كل دفعة ليها معرّف طلب ثابت: الدوسة المزدوجة أو إعادة المحاولة ما بتسجلش الدفعة مرتين. المدفوع الكلي بيتحسب من الدفتر اللي تحت.</p>
          ${(j.payments || []).length ? `<div style="margin-top:10px">${j.payments.slice().reverse().map(pay => `<div class="cartline"><span>${fmtDate(pay.at)} · ${esc(L.payMethodLabel(pay.method))}${pay.transferRef ? ` · عملية <span class="ltr num">${esc(pay.transferRef)}</span>` : ''}${pay.note ? ` · ${esc(pay.note)}` : ''}</span><span class="num">${L.money(pay.amount)}</span></div>`).join('')}</div>`
            : '<p style="color:var(--muted);margin:10px 0 0">لسه مفيش دفعات مسجلة على التذكرة دي.</p>'}
        </div>
      </div>
      <dl class="kv" style="margin-top:12px">
        <dt>الإجمالي</dt><dd class="num">${L.money(t.total)}</dd>
        <dt>المتبقي</dt><dd class="num" style="color:${t.remaining ? 'var(--danger)' : 'var(--ok)'}">${L.money(t.remaining)}</dd>
        ${can('reports') ? `<dt>ربح التذكرة</dt><dd class="num">${L.money(t.profit)} <span style="color:var(--muted);font-weight:600">(بعد تكلفة القطع ${L.money(t.partsCost)})</span></dd>` : ''}
        <dt>حالة الموافقة</dt><dd><span class="chip ${{ none: '', pending: 'warn', approved: 'ok', declined: 'danger' }[j.quoteState] || ''}">${{ none: 'لسه ما اتبعتش عرض سعر', pending: 'مستني رد العميل', approved: 'العميل وافق', declined: 'العميل رفض' }[j.quoteState] || '—'}</span></dd>
      </dl>
      <div class="btnrow" style="margin-top:12px">
        <button class="btn small" data-action="send-quote" data-id="${j.id}">إنشاء رابط موافقة</button>
        <button class="btn small" data-action="preview-portal" data-id="${j.id}">معاينة صفحة العميل</button>
      </div>
      <p class="hint" style="color:var(--muted);font-size:.82rem">${L.hasDiagnosis(j) ? 'رابط الموافقة فيه توكن عشوائي طويل. في النسخة المحلية دي المحاكاة على نفس الجهاز؛ أونلاين السيرفر هيتحقق من التوكن وميعاد انتهائه.' : 'زر «إنشاء رابط موافقة» واقف لحد ما التشخيص يتسجل فوق — مفيش موافقة سعر قبل تشخيص.'}</p>
    </div>

    <div class="qrbox" style="margin-bottom:12px"><canvas id="qr" width="228" height="228" aria-label="QR تتبع ${j.code}"></canvas>
      <p style="margin:8px 0 2px"><b>كود التتبع:</b> <span class="code ltr">${j.code}</span></p>
      <p style="margin:0;color:var(--muted);font-size:.85rem;word-break:break-all" dir="ltr">${esc(trackURL(j))}</p>
      <div class="btnrow" style="margin-top:12px"><button class="btn small" data-action="copy" data-text="${esc(trackURL(j))}">نسخ رابط التتبع</button>
      <button class="btn small" data-action="copy" data-text="${j.code}">نسخ الكود</button></div></div>

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 10px">ملاحظات منفصلة</h3>
      <div class="form" style="gap:10px">
        <div class="field"><label for="notes-internal">ملاحظات داخلية للفنيين (مش بتظهر للعميل)</label>
          <textarea id="notes-internal" placeholder="قطع مطلوبة، تفاصيل فنية داخلية…">${esc(j.internalNotes || '')}</textarea></div>
        <div class="field"><label for="notes-customer">ملاحظات للعميل (بتظهر في صفحة التتبع)</label>
          <textarea id="notes-customer" placeholder="تعليمات الاستخدام أو ملاحظة التسليم للعميل…">${esc(j.customerNotes || '')}</textarea></div>
        <button class="btn small petrol" data-action="save-notes" data-id="${j.id}">حفظ الملاحظات</button>
      </div>
      <details class="fold" style="margin-top:10px">
        <summary>فحص الجودة الأخير قبل «جاهز» (${postOk}/${L.CHECKLIST.length} سليم${postIssue ? ` · ${postIssue} به عطل` : ''})</summary>
        <p class="hint" style="color:var(--muted);font-size:.85rem">${L.qualityGate(j).complete ? 'الفحص كامل — التذكرة تقدر تروح «جاهز للاستلام».' : 'التذكرة مش هتروح «جاهز للاستلام» ولا «اتسلّم» غير لما كل بند يبقى «سليم» هنا.'}</p>
        <div class="postlist">${L.CHECKLIST.map((label, i) => {
          const cur = j.postChecklist?.[i] || 'untested';
          return `<div class="postrow"><b>${label}</b><div class="postbtns">
            <button data-action="post-check" data-id="${j.id}" data-i="${i}" data-val="ok" aria-pressed="${cur === 'ok'}">سليم</button>
            <button data-action="post-check" data-id="${j.id}" data-i="${i}" data-val="issue" aria-pressed="${cur === 'issue'}">به عطل</button>
            <button data-action="post-check" data-id="${j.id}" data-i="${i}" data-val="untested" aria-pressed="${cur === 'untested'}">لم يُفحص</button>
          </div></div>`; }).join('')}</div>
      </details>
    </div>

    ${(() => { const rep = L.beforeAfterReport(j, db.shop.name); return `<div class="card" style="margin-bottom:12px">
      <h3 style="margin:0 0 6px">تقرير قبل / بعد</h3>
      <p style="margin:0 0 10px;color:var(--muted);font-size:.88rem">${rep.summary.okAfter}/${rep.summary.total} بند سليم بعد الإصلاح${rep.summary.fixed ? ` · ${rep.summary.fixed} اتصلح` : ''}${rep.summary.stillIssue ? ` · ${rep.summary.stillIssue} لسه به عطل` : ''}${rep.summary.untested ? ` · ${rep.summary.untested} لم يُفحص` : ''} — من غير تكلفة أو ربح أو ملاحظات داخلية، صالح يتبعت للعميل.</p>
      <div style="overflow-x:auto"><table><tr><th>البند</th><th>قبل</th><th>بعد</th></tr>
      ${rep.rows.map(r => `<tr><td>${r.label}</td><td>${r.before === 'ok' ? 'سليم' : 'به عطل'}</td><td>${r.after === 'ok' ? 'سليم' : r.after === 'issue' ? 'به عطل' : 'لم يُفحص'}${r.fixed ? ' ✓ اتصلح' : ''}</td></tr>`).join('')}</table></div>
      <div class="btnrow" style="margin-top:12px">
        <button class="btn small" data-action="copy-report" data-id="${j.id}">نسخ التقرير</button>
        <a class="btn small wa" target="_blank" rel="noopener noreferrer" aria-disabled="${L.isDemoPhone(j.phone)}" title="${L.isDemoPhone(j.phone) ? 'رقم تجريبي — واتساب معطل' : 'واتساب'}" href="${L.waLink(j.phone, rep.text)}">إرسال واتساب</a>
      </div></div>`; })()}

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 10px">رسائل واتساب جاهزة (إرسال يدوي)</h3>
      <p style="margin:0 0 10px;color:var(--muted);font-size:.88rem">رسالة الحالة بتتبنى من مرحلة التذكرة دلوقتي («${esc(L.statusOf(j.status).label)}») — راجعها هنا الأول، والزر بيفتح واتساب بيها مكتوبة وإنت اللي بتدوس إرسال.</p>
      <p class="notice info" style="margin:0 0 10px;white-space:pre-wrap">${esc(L.waStatusMessage(j, db.shop.name))}</p>
      <div class="btnrow" style="margin-bottom:10px"><a class="btn small wa" target="_blank" rel="noopener noreferrer" aria-disabled="${L.isDemoPhone(j.phone)}" title="${L.isDemoPhone(j.phone) ? 'رقم تجريبي — واتساب معطل' : 'واتساب'}" href="${L.waLink(j.phone, L.waStatusMessage(j, db.shop.name))}">إرسال رسالة الحالة دلوقتي</a></div>
      <div class="btnrow">${[['received', 'استلام'], ['quote', 'عرض سعر'], ['ready', 'جاهز'], ['forgotten', 'تذكير منسي']].map(([k, label]) =>
        `<a class="btn small wa" target="_blank" rel="noopener noreferrer" aria-disabled="${L.isDemoPhone(j.phone)}" title="${L.isDemoPhone(j.phone) ? 'رقم تجريبي — واتساب معطل' : 'واتساب'}" href="${L.waLink(j.phone, L.waTemplate(k, j, db.shop.name))}">${label}</a>`).join('')}</div>
      <p class="hint" style="color:var(--muted);font-size:.82rem">الزر بيفتح واتساب بالرسالة مكتوبة — إنت اللي بتدوس إرسال. مفيش إرسال تلقائي ولا تكلفة API.</p></div>

    ${j.lockCipher ? `<div class="notice warn" style="margin-bottom:12px">فيه رمز قفل متخزن مشفّر للجهاز ده.
      <div class="btnrow" style="margin-top:10px">
      ${can('lock') ? `<button class="btn small" data-action="reveal-lock" data-id="${j.id}">إظهار برقمي السري</button>` : ''}
      <button class="btn small danger" data-action="wipe-lock" data-id="${j.id}">مسح الرمز دلوقتي</button></div>
      <span data-lock-out></span></div>`
    : (j.status === 'delivered' ? `<p class="notice ok" style="margin-bottom:12px">رمز قفل الجهاز اتمسح نهائيًا عند التسليم.</p>` : '')}

    ${j.status === 'delivered' && w?.active ? `<button class="btn block" style="margin-bottom:12px" data-action="warranty-claim" data-id="${j.id}">${icon('shield', 19)} فتح مطالبة ضمان (تذكرة جديدة مرتبطة)</button>` : ''}
    ${j.status === 'ready' ? `<button class="btn primary block" style="margin-bottom:12px" data-action="deliver" data-id="${j.id}">${icon('check', 20)} تسليم الجهاز للعميل</button>` : ''}

    <div class="card"><h3 style="margin:0 0 12px">سجل التذكرة</h3>
      <ol class="timeline">${j.history.slice().reverse().map(h => `<li class="done"><span class="tdot"></span><div><b>${esc(h.text)}</b><br><span style="color:var(--muted);font-size:.84rem">${fmtDate(h.at)}</span></div></li>`).join('')}</ol>
      ${can('all') ? `<button class="btn small danger" data-action="delete-job" data-id="${j.id}">حذف التذكرة نهائيًا</button>` : ''}
    </div>
  </section></div>`;
}

/* ---------------- POS + Inventory ---------------- */
function vPOS() {
  const items = db.inventory.filter(i => i.cat === 'إكسسوار');
  const total = cart.reduce((s, c) => s + c.price * c.qty, 0);
  return `<h2 class="view-title">بيع إكسسوار</h2><p class="view-sub">دوس على الصنف يضاف للسلة، والمخزون بيقل لوحده بعد البيع.</p>
  <div class="posgrid">${items.map(i => `<button class="positem" data-action="cart-add" data-id="${i.id}" ${i.qty <= 0 ? 'disabled' : ''}>
    <h3>${esc(i.name)}</h3><p>${i.qty > 0 ? `متاح ${i.qty}` : 'خلص من المخزون'}${L.isLowStock(i) && i.qty > 0 ? ' · <b style="color:var(--warn)">قرب يخلص</b>' : ''}</p>
    <p class="price num">${L.money(i.price)}</p></button>`).join('')}</div>
  <div class="card" style="margin-top:16px"><h3 style="margin:0 0 6px">السلة</h3>
    ${cart.length ? cart.map((c, i) => `<div class="cartline"><span>${esc(c.name)} × ${c.qty}</span><span class="num">${L.money(c.price * c.qty)}
      <button class="linkbtn" data-action="cart-remove" data-i="${i}">حذف</button></span></div>`).join('')
      + `<div class="cartline" style="font-size:1.1rem"><span>الإجمالي</span><span class="num">${L.money(total)}</span></div>
         <div class="field" style="margin-top:10px"><label for="pos-pay">طريقة الدفع</label>
           <select id="pos-pay" data-pos-pay>${L.PAYMENT_METHODS.map(m => `<option value="${m.id}" ${posPayMethod === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div>
         <div class="field" style="margin-top:8px"><label for="pos-transfer">رقم عملية التحويل (إنستاباي/محفظة — اختياري)</label>
           <input id="pos-transfer" type="text" dir="ltr" style="text-align:end" placeholder="رقم العملية — هننبهك لو اتسجل قبل كده"></div>
         <button class="btn primary block" style="margin-top:12px" data-action="checkout">إتمام البيع — ${L.money(total)}</button>`
      : '<p style="color:var(--muted);margin:0">السلة فاضية — دوس على صنف فوق عشان تبدأ البيع.</p>'}
  </div>
  ${db.sales.length ? `<div class="section-head"><h2>آخر المبيعات</h2></div>${db.sales.slice(0, 5).map(s =>
    `<div class="itemrow"><div class="grow"><h3>${s.items.map(i => `${esc(i.name)} ×${i.qty}`).join('، ')}</h3><p>${fmtDate(s.at)} · ${esc(L.payMethodLabel(s.payMethod))}</p></div><b class="num">${L.money(s.total)}</b></div>`).join('')}` : ''}`;
}

function vInventory() {
  const low = db.inventory.filter(L.isLowStock);
  return `<h2 class="view-title">المخزون</h2><p class="view-sub">قيمة المخزون بسعر التكلفة: <b class="num">${L.money(L.stockValue(db.inventory))}</b></p>
  ${low.length ? `<p class="notice warn">${icon('alert', 17)} <b>${low.length} صنف قرب يخلص:</b> ${low.map(i => `${esc(i.name)} (${i.qty})`).join('، ')}</p>` : ''}
  <div style="margin-top:14px">${db.inventory.map(i => `<div class="itemrow"><div class="grow">
      <h3>${esc(i.name)} ${L.isLowStock(i) ? '<span class="chip warn">منخفض</span>' : ''}</h3>
      <p>${esc(i.cat)} · تكلفة ${L.money(i.cost)} · بيع ${L.money(i.price)} · حد التنبيه ${i.minQty}</p></div>
    <div class="qtyctl"><button data-action="qty" data-id="${i.id}" data-d="-1" aria-label="إنقاص ${esc(i.name)}">−</button>
      <b class="num">${i.qty}</b><button data-action="qty" data-id="${i.id}" data-d="1" aria-label="زيادة ${esc(i.name)}">+</button></div></div>`).join('')}</div>
  <form class="form card" style="margin-top:16px"><h3 style="margin:0">إضافة صنف جديد</h3>
    <div class="field"><label for="ni-name">الاسم</label><input id="ni-name" type="text" placeholder="شاشة / بطارية / جراب…"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="field"><label for="ni-cat">النوع</label><select id="ni-cat"><option>قطع غيار</option><option>إكسسوار</option></select></div>
      <div class="field"><label for="ni-qty">الكمية</label><input id="ni-qty" type="number" inputmode="numeric" min="0" value="1"></div>
      <div class="field"><label for="ni-cost">سعر التكلفة</label><input id="ni-cost" type="number" inputmode="numeric" min="0"></div>
      <div class="field"><label for="ni-price">سعر البيع</label><input id="ni-price" type="number" inputmode="numeric" min="0"></div>
    </div>
    <button class="btn petrol block" data-action="add-item">إضافة للمخزون</button></form>`;
}

/* ---------------- Reports ---------------- */
function vReports() {
  if (!can('reports')) return `<div class="empty"><b>التقارير للمالك بس</b>بدّل المستخدم برقم المالك السري عشان تشوف الأرباح.</div>`;
  const p = L.trueProfit(db);
  const techs = db.users.filter(u => u.role !== 'cashier').map(u => {
    const js = db.jobs.filter(j => j.techId === u.id);
    const done = js.filter(j => j.status === 'delivered');
    const mins = js.reduce((s, j) => s + liveTimer(j), 0);
    return { u, open: js.filter(j => L.OPEN_STATUSES.includes(j.status)).length, done: done.length, profit: done.reduce((s, j) => s + L.jobTotals(j).profit, 0), mins };
  });
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const same = iso => iso && new Date(iso).toDateString() === d.toDateString();
    const rev = db.jobs.filter(j => same(j.deliveredAt)).reduce((s, j) => s + L.jobTotals(j).total, 0)
      + db.sales.filter(s => same(s.at)).reduce((s, x) => s + x.total, 0);
    return { label: d.toLocaleDateString('ar-EG', { weekday: 'short' }), rev, today: i === 6 };
  });
  const max = Math.max(1, ...days.map(d => d.rev));
  const rev7 = days.reduce((s, d) => s + d.rev, 0);
  const inPrev7 = iso => { const n = L.daysBetween(iso, new Date()); return n >= 7 && n < 14; };
  const revPrev7 = db.jobs.filter(j => inPrev7(j.deliveredAt)).reduce((s, j) => s + L.jobTotals(j).total, 0)
    + db.sales.filter(s => inPrev7(s.at)).reduce((s, x) => s + x.total, 0);
  const warranties = db.jobs.map(j => ({ j, w: L.warrantyState(j) })).filter(x => x.w);
  const payRows = L.paymentBreakdown(db).filter(x => x.total > 0);
  const comms = L.techCommissions(db.jobs, db.users);
  const rStats = L.ratingStats(db.jobs);
  return `<h2 class="view-title">التقارير</h2><p class="view-sub">الربح الحقيقي بعد تكلفة القطع والمصروفات — مش بس اللي دخل الكاش.</p>
  <section class="hero"><p class="k">الربح الحقيقي الكلي</p><p class="big num" ${p.revenue ? `title="${L.money(p.profit)}"` : ''}>${p.revenue ? L.moneyCompact(p.profit) : 'لسه مفيش إيراد'}</p>
    <div class="row"><span class="pill">إيراد ${L.money(p.revenue)}</span><span class="pill">تكلفة قطع وبضاعة ${L.money(p.cogs)}</span><span class="pill">مصروفات ${L.money(p.expenses)}</span></div>
    <p class="k" style="margin-top:10px">إيراد آخر 7 أيام ${L.money(rev7)} · الـ7 اللي قبلهم ${L.money(revPrev7)}</p></section>
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">تفصيل الربح</h3><table>
    <tr><td>صيانة اتسلّمت (${p.delivered} جهاز)</td><td class="num">${L.money(p.repairRevenue)}</td></tr>
    <tr><td>بيع إكسسوار</td><td class="num">${L.money(p.posRevenue)}</td></tr>
    <tr><td>تكلفة قطع الصيانة</td><td class="num">− ${L.money(p.repairPartsCost)}</td></tr>
    <tr><td>تكلفة بضاعة مباعة</td><td class="num">− ${L.money(p.posCost)}</td></tr>
    <tr><td>مصروفات تشغيل</td><td class="num">− ${L.money(p.expenses)}</td></tr>
    <tr><th>الصافي</th><th class="num">${L.money(p.profit)}</th></tr></table></div>
  <div class="card" style="margin-top:12px"><h3 style="margin:0">إيراد آخر 7 أيام</h3>
    <div class="bars">${days.map(d => `<div class="bar ${d.today ? 'today' : ''}"><span class="num">${d.rev ? L.moneyCompact(d.rev).replace(' ج.م', '') : ''}</span><i style="height:${Math.max(3, d.rev / max * 78)}%"></i><span>${d.label}</span></div>`).join('')}</div></div>
  <div class="section-head"><h2>أداء الفنيين والعمولات</h2></div>
  ${techs.map(({ u, open, done, profit, mins }) => {
    const c = comms.find(x => x.userId === u.id);
    const commTxt = c && c.pct > 0 ? ` · عمولة ${c.pct}%: ${L.money(c.commission)}` : '';
    return `<div class="itemrow"><div class="grow"><h3>${esc(u.name)}</h3>
    <p>${[open ? `مفتوح ${open}` : '', done ? `اتسلّم ${done}` : '', mins ? `وقت شغل ${L.fmtDuration(mins)}` : ''].filter(Boolean).join(' · ') || 'لسه مفيش شغل متسجل'}${commTxt}</p></div><b class="num">${L.money(profit)}</b></div>`;
  }).join('')}
  ${payRows.length ? `<div class="section-head"><h2>توزيع طرق الدفع</h2></div><div class="card"><table>${payRows.map(x => `<tr><td>${esc(x.label)} (${x.count})</td><td class="num">${L.money(x.total)}</td></tr>`).join('')}</table></div>` : ''}
  ${(() => { const fs = L.faultStats(db.jobs).filter(r => r.delivered || r.claims);
    return fs.length ? `<div class="section-head"><h2>نسبة الارتجاع والربح لكل نوع عطل</h2></div>
    <div class="card" style="overflow-x:auto"><table><tr><th>نوع العطل</th><th>اتسلّم</th><th>مرتجع ضمان</th><th>نسبة الارتجاع</th><th>ربح</th></tr>
    ${fs.map(r => `<tr><td>${esc(r.faultType)}</td><td class="num">${r.delivered}</td><td class="num">${r.claims}</td>
      <td class="num">${r.rate == null ? '—' : r.rate + '%'}</td><td class="num">${L.money(r.profit)}</td></tr>`).join('')}</table>
    <p style="color:var(--muted);font-size:.85rem;margin:8px 0 0">النسبة = مطالبات ضمان ÷ إصلاحات أصلية اتسلّمت من نفس النوع. المطالبة نفسها مش بتتحسب إصلاح جديد.</p></div>` : ''; })()}
  ${rStats.count > 0 ? `<div class="section-head"><h2>تقييمات العملاء</h2></div><div class="card"><p style="margin:0">المتوسط: <b class="num">${rStats.avg} / 5</b> (${rStats.count} تقييم)</p></div>` : ''}
  <div class="section-head"><h2>المصروفات</h2></div>
  ${db.expenses.length ? db.expenses.map(e => `<div class="itemrow"><div class="grow"><h3>${esc(e.label)}</h3><p>${fmtDate(e.at)}</p></div><b class="num">− ${L.money(e.amount)}</b></div>`).join('') : '<div class="empty"><b>مفيش مصروفات متسجلة</b>ضيف أول مصروف من النموذج اللي تحت عشان الربح الحقيقي يبقى دقيق.</div>'}
  <form class="form card" style="margin-top:12px"><h3 style="margin:0">إضافة مصروف</h3>
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px">
      <div class="field"><label for="ex-label">البند</label><input id="ex-label" type="text" placeholder="إيجار / كهرباء / مواصلات"></div>
      <div class="field"><label for="ex-amt">المبلغ</label><input id="ex-amt" type="number" inputmode="numeric" min="0"></div></div>
    <button class="btn petrol block" data-action="add-expense">حفظ المصروف</button></form>
  <div class="section-head"><h2>الضمانات</h2></div>
  ${warranties.length ? warranties.map(({ j, w }) => `<div class="itemrow"><div class="grow"><h3>${esc(j.brand)} ${esc(j.model)} — ${esc(L.displayName(j.customerName))}</h3>
    <p>${esc(j.code)} · ${w.active ? `ضمان شغال، باقي ${w.daysLeft} يوم` : 'الضمان انتهى'}</p></div>
    <span class="chip ${w.active ? 'ok' : 'danger'}">${w.active ? 'شغال' : 'منتهي'}</span></div>`).join('')
    : '<div class="empty"><b>مفيش ضمانات لسه</b>بتظهر هنا بعد تسليم أي جهاز.</div>'}`;
}

/* ---------------- More / settings ---------------- */
let moreSub = null;
function vWarranty() {
  const q = warrantyQuery.trim();
  const results = q.length >= 3 ? L.warrantyLookup(db.jobs, q)
    : db.jobs.filter(j => j.status === 'delivered' && !j.warrantyOf && L.warrantyState(j)?.active)
        .map(j => ({ job: j, warranty: L.warrantyState(j), openClaim: L.findOpenWarrantyClaim(db.jobs, j.id) }));
  return `<h2 class="view-title">فحص الضمان</h2>
  <p class="view-sub">ابحث برقم الإيصال (كود التتبع) أو IMEI أو موبايل العميل، وافتح مرتجع ضمان مربوط بالتذكرة الأصلية بضغطة.</p>
  <div class="search" style="margin-bottom:12px"><label class="sr" for="wq" style="position:absolute;left:-9999px">بحث ضمان</label>
    <input id="wq" type="search" placeholder="كود التتبع / IMEI / رقم الموبايل…" value="${esc(warrantyQuery)}" data-warranty-search></div>
  ${q.length < 3 ? '<p class="view-sub">الضمانات الشغالة دلوقتي:</p>' : ''}
  ${results.length ? results.map(({ job: j, warranty: w, openClaim }) => `<div class="itemrow"><div class="grow">
      <h3>${esc(j.brand)} ${esc(j.model)} — ${esc(L.displayName(j.customerName))}</h3>
      <p><span class="code ltr">${esc(j.code)}</span>${j.faultType ? ` · ${esc(j.faultType)}` : ''} · اتسلّم ${fmtDate(j.deliveredAt)} ·
      ${w ? (w.active ? `<b style="color:var(--ok)">ضمان شغال — باقي ${w.daysLeft} يوم</b> (لحد ${fmtDate(w.end)})` : `<b style="color:var(--danger)">الضمان انتهى</b> (${fmtDate(w.end)})`) : 'مفيش ضمان مسجل على التذكرة دي'}</p></div>
    <div class="btnrow" style="flex:0 0 auto">
      <button class="btn small" data-action="open-job" data-id="${j.id}">التذكرة</button>
      ${openClaim ? `<button class="btn small petrol" data-action="open-job" data-id="${openClaim.id}">مطالبة مفتوحة ${esc(openClaim.code)}</button>`
        : w?.active ? `<button class="btn small petrol" data-action="warranty-claim" data-id="${j.id}">${icon('shield', 16)} استلام بالضمان</button>` : ''}
    </div></div>`).join('')
    : `<div class="empty"><b>مفيش نتيجة</b>${q.length >= 3 ? 'مفيش تذكرة متسلّمة مطابقة — راجع الكود أو الرقم.' : 'مفيش ضمانات شغالة دلوقتي. ابحث فوق برقم الإيصال أو الموبايل.'}</div>`}`;
}
function vMore() {
  if (moreSub === 'inventory') return vInventory();
  if (moreSub === 'reports') return vReports();
  if (moreSub === 'warranty') return vWarranty();
  const usedBytes = estimateStorageBytes();
  const storageWarn = usedBytes > 2_500_000
    ? `<p class="notice warn" style="margin-top:12px">مساحة التخزين المحلية قربت من الحد (${(usedBytes / 1_048_576).toFixed(1)} ميجا من ~5 ميجا). صدّر نسخة احتياطية وامسح تذاكر/صور قديمة.</p>`
    : '';
  return `<h2 class="view-title">المزيد</h2><p class="view-sub">المخزون والتقارير والنسخ الاحتياطي وإعدادات الورشة.</p>
  <div class="menu-list">
    <button data-action="goto" data-view="more" data-sub="inventory">${icon('box')}<span>المخزون<small>${db.inventory.filter(L.isLowStock).length ? `${db.inventory.filter(L.isLowStock).length} صنف منخفض · ` : ''}قيمة المخزون ${L.moneyCompact(L.stockValue(db.inventory))}</small></span></button>
    <button data-action="goto" data-view="more" data-sub="reports">${icon('chart')}<span>التقارير والربح الحقيقي<small>${can('reports') ? 'صافي ' + L.money(L.trueProfit(db).profit) : 'للمالك بس'}</small></span></button>
    <button data-action="goto" data-view="more" data-sub="warranty">${icon('shield')}<span>فحص الضمان<small>برقم الإيصال أو IMEI أو الموبايل — واستلام مرتجع مربوط بالأصلية</small></span></button>
    <button data-action="open-request">${icon('plus')}<span>صفحة طلب صيانة «يبدأ من» العميل<small>${pendingRequests().length ? `${pendingRequests().length} طلب جديد مستني في الرئيسية` : 'العميل يبدأ الطلب قبل ما ييجي — محلي على نفس الجهاز دلوقتي'}</small></span></button>
    <button data-action="switch-user">${icon('users')}<span>تبديل المستخدم<small>الحالي: ${esc(me().name)} — الدخول برقم سري PIN</small></span></button>
    <button data-action="change-pin">${icon('lock')}<span>تغيير رقمي السري<small>للمستخدم الحالي — هيطلب الرقم الحالي الأول لو موجود</small></span></button>
  </div>
  ${storageWarn}
  <div class="card" style="margin-top:16px"><h3 style="margin:0 0 6px">المستخدمون والأدوار والعمولات</h3>
    <table><tr><th>الاسم</th><th>الدور</th><th>عمولة %</th><th>PIN</th></tr>
    ${db.users.map(u => `<tr><td>${esc(u.name)}</td><td>${{ owner: 'مالك — كل حاجة', tech: 'فني — شغل ومؤقّت ورمز قفل', cashier: 'كاشير — بيع واستلام' }[u.role]}</td>
      <td>${can('all') && u.role !== 'cashier' ? `<input type="number" min="0" max="100" value="${Number(u.commissionPct) || 0}" data-comm-id="${u.id}" aria-label="نسبة عمولة ${esc(u.name)}" style="min-height:44px;width:76px;padding:6px 8px">` : (u.role !== 'cashier' ? `<span class="num">${Number(u.commissionPct) || 0}%</span>` : '—')}</td>
      <td class="num ltr" aria-label="مخفي">••••</td></tr>`).join('')}</table>
    <p style="color:var(--muted);font-size:.85rem;margin:8px 0 0">مفيش PIN افتراضي: كل مستخدم بيختار رقمه أول مرة يبدّل أو يفتح رمز قفل، وبيتحفظ مشفّر (PBKDF2) على الجهاز ده بس — قفل شاشة محلي، مش نظام صلاحيات سيرفر.</p></div>
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 10px">النسخة الاحتياطية والتصدير</h3>
    <div class="btnrow"><button class="btn petrol" data-action="export">${icon('backup', 19)} تصدير نسخة JSON</button>
    <label class="btn" style="position:relative">استيراد نسخة<input type="file" accept="application/json" data-import style="position:absolute;inset:0;opacity:0;cursor:pointer" aria-label="استيراد نسخة احتياطية"></label></div>
    <div class="btnrow" style="margin-top:8px">
      <button class="btn small" data-action="export-csv" data-kind="jobs">CSV التذاكر</button>
      <button class="btn small" data-action="export-csv" data-kind="inventory">CSV المخزون</button>
      <button class="btn small" data-action="export-csv" data-kind="sales">CSV المبيعات</button>
      <button class="btn small" data-action="export-csv" data-kind="expenses">CSV المصروفات</button>
    </div>
    <p style="color:var(--muted);font-size:.85rem">البيانات عايشة على الجهاز ده (localStorage). صدّر نسخة كل فترة واحفظها برّه الجهاز. رمز قفل أي جهاز مش بيطلع كنص صريح (مشفّر لنفس الجهاز بس)، وأرقام PIN للمستخدمين مش بتطلع في النسخة خالص — بعد الاستيراد كل مستخدم بيختار رقمه من جديد.</p>
    <h4 style="margin:14px 0 6px">نسخ أمان دوّارة على الجهاز (آخر ${L.MAX_SNAPSHOTS})</h4>
    <p style="color:var(--muted);font-size:.85rem;margin:0 0 8px">بتتحفظ تلقائيًا كل يوم وقبل أي استيراد أو مسح، ومن غير أرقام PIN. دي حماية من غلطة على نفس الجهاز — ملف JSON برّه الجهاز لسه مهم.</p>
    ${loadSnapshots().length ? loadSnapshots().map(sn => `<div class="itemrow"><div class="grow">
        <h3>${esc(sn.label)}</h3><p>${fmtDate(sn.at)} · ${sn.jobs ?? (sn.data.jobs || []).length} تذكرة</p></div>
      <div class="btnrow" style="flex:0 0 auto">
        <button class="btn small petrol" data-action="snapshot-restore" data-id="${sn.id}">استرجاع</button>
        <button class="btn small" data-action="snapshot-download" data-id="${sn.id}">تنزيل</button>
        <button class="btn small danger" data-action="snapshot-delete" data-id="${sn.id}">حذف</button></div></div>`).join('')
      : '<p style="color:var(--muted);margin:0 0 8px">لسه مفيش نسخ أمان محفوظة.</p>'}
    <div class="btnrow" style="margin:8px 0 14px"><button class="btn small" data-action="snapshot-save">${icon('backup', 16)} حفظ نسخة أمان دلوقتي</button></div>
    <div class="btnrow">
      <button class="btn small petrol" data-action="start-clean">ابدأ بورشتك فاضية</button>
      <button class="btn small danger" data-action="reset-demo">رجوع لبيانات تجريبية جديدة</button>
    </div></div>
  ${(() => { const editing = templateEditId ? templateById(templateEditId) : null; return `
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">قوالب الأعطال (سعر وضمان)</h3>
    <p style="color:var(--muted);font-size:.85rem;margin:0 0 10px">القالب بيملأ الاستلام بسعر متفق مبدئيًا وضمان. سعر الموديل الأدق بيطبق، واللي مالوش سعر بيظهر «مش متسعّر» بدل رقم مخترع.</p>
    ${(db.faultTemplates || []).length ? db.faultTemplates.map(t => `<div class="itemrow"><div class="grow">
        <h3>${esc(t.name)} ${t.price == null && !(t.modelPrices || []).some(e => e.price != null) ? '<span class="chip danger">مش متسعّر</span>' : ''}</h3>
        <p>أساسي: ${t.price == null ? 'مش متسعّر' : L.money(t.price)} · ضمان ${t.warrantyDays || 0} يوم${(t.modelPrices || []).length ? `<br>${t.modelPrices.map(e => `${esc(e.match)}: ${e.price == null ? 'مش متسعّر' : L.money(e.price)}`).join(' · ')}` : ''}${L.templateGrades(t).length ? `<br>درجات: ${L.templateGrades(t).map(g => `${esc(g.name)}: ${g.price == null ? 'مش متسعّرة' : L.money(g.price)} · ضمان ${g.warrantyDays ?? t.warrantyDays ?? 0} يوم`).join(' · ')}` : ''}${t.warrantyText ? `<br>${esc(t.warrantyText)}` : ''}</p></div>
      <div class="btnrow" style="flex:0 0 auto"><button class="btn small" data-action="template-edit" data-id="${t.id}">تعديل</button>
      <button class="btn small danger" data-action="template-delete" data-id="${t.id}">حذف</button></div></div>`).join('')
      : '<div class="empty"><b>لسه مفيش قوالب</b>ضيف أول قالب تحت — مثال: تغيير شاشة بسعر لكل موديل وضمان 90 يوم.</div>'}
    <form class="form" style="gap:10px;margin-top:12px"><h4 style="margin:0">${editing ? `تعديل قالب «${esc(editing.name)}»` : 'قالب جديد'}</h4>
      <div class="cols"><div class="field"><label for="tpl-name">اسم العطل *</label>
        <input id="tpl-name" type="text" value="${esc(editing?.name || '')}" placeholder="تغيير شاشة"></div>
      <div class="field"><label for="tpl-price">السعر الأساسي (ج.م — فاضي = مش متسعّر)</label>
        <input id="tpl-price" type="number" inputmode="numeric" min="0" value="${editing?.price ?? ''}" placeholder="سيبه فاضي لو السعر حسب الموديل بس"></div></div>
      <div class="field"><label for="tpl-models">أسعار موديلات (سطر لكل موديل: الموديل = السعر)</label>
        <textarea id="tpl-models" dir="ltr" style="text-align:end" placeholder="iPhone 11 = 2400&#10;Samsung A52 = 1800&#10;iPhone 12 =">${esc((editing?.modelPrices || []).map(e => `${e.match} = ${e.price ?? ''}`).join('\n'))}</textarea>
        <p class="hint">الأدق بيطبق: «iPhone 11 Pro» ياخد سعر «iPhone 11» لو مالوش سعر خاص، وسطر من غير سعر = الموديل ده مش متسعّر.</p></div>
      <div class="field"><label for="tpl-grades">درجات القطعة (سطر لكل درجة: الدرجة = السعر = الضمان بالأيام)</label>
        <textarea id="tpl-grades" placeholder="أصلي = 3200 = 180&#10;مجدّد = 2400 = 90&#10;تجاري = 1500 = 30">${esc(L.templateGrades(editing).map(g => `${g.name} = ${g.price ?? ''} = ${g.warrantyDays ?? ''}`).join('\n'))}</textarea>
        <p class="hint">العميل بيختار الدرجة عند الاستلام واختياره بيتسجل على التذكرة بسعرها وضمانها. سعر فاضي = درجة مش متسعّرة، وضمان فاضي = ضمان القالب.</p></div>
      <div class="cols"><div class="field"><label for="tpl-warranty">الضمان (يوم)</label>
        <input id="tpl-warranty" type="number" inputmode="numeric" min="0" value="${editing?.warrantyDays ?? 30}"></div>
      <div class="field"><label for="tpl-warranty-text">نص الضمان للعميل (اختياري)</label>
        <input id="tpl-warranty-text" type="text" value="${esc(editing?.warrantyText || '')}" placeholder="بشرط عدم الكسر أو السوائل"></div></div>
      <div class="btnrow"><button class="btn small petrol" data-action="template-save">${editing ? 'حفظ التعديل' : 'إضافة القالب'}</button>
      ${editing ? '<button class="btn small" data-action="template-cancel">إلغاء التعديل</button>' : ''}</div>
    </form></div>`; })()}
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">بيانات الورشة</h3>
    <form class="form" style="gap:10px">
      <div class="field"><label for="shop-name">اسم الورشة (بيظهر في رسائل واتساب)</label><input id="shop-name" type="text" value="${esc(db.shop.name)}"></div>
      <div class="cols">
        <div class="field"><label for="shop-phone">تليفون الورشة (للعميل)</label><input id="shop-phone" type="tel" inputmode="tel" dir="ltr" style="text-align:end" value="${esc(db.shop.phone || '')}" placeholder="01xxxxxxxxx"></div>
        <div class="field"><label for="shop-hours">مواعيد العمل</label><input id="shop-hours" type="text" value="${esc(db.shop.hours || '')}" placeholder="11 صباحًا – 11 مساءً"></div>
      </div>
      <div class="field"><label for="shop-from">الفحص يبدأ من (ج.م — اختياري، بيظهر في صفحة طلب الصيانة)</label>
        <input id="shop-from" type="number" inputmode="numeric" min="0" value="${esc(db.shop.startingFrom ?? '')}" placeholder="سيبه فاضي لو مش عايز تعلن سعر بداية">
        <p class="hint">ده سعر بداية استرشادي للفحص بس — السعر النهائي بعد التشخيص وموافقة العميل.</p></div>
      <button class="btn small petrol" data-action="save-shop">حفظ بيانات الورشة</button></form></div>
  <div class="card" style="margin-top:12px">
    <details class="fold">
      <summary>دليل صاحب المحل في 60 ثانية</summary>
      <ol style="margin:8px 0 0;padding-inline-start:20px;line-height:1.75;font-size:.9rem">
        <li><b>غيّر بيانات محلك:</b> اكتب اسم الورشة ورقمك والمواعيد فوق عشان تظهر في رسائل الواتساب.</li>
        <li><b>استلم جهاز في دقيقتين:</b> من زر «استلام» اللي تحت سجّل العميل والعطل، علّم على الفحص، وصوّر الجهاز وخُد التوقيع.</li>
        <li><b>تابِع وحاسِب بوضوح:</b> حرّك الكروت في «الشغل»، ابعت رابط الموافقة أو كود التتبع على واتساب يدويًا، وسجّل القطع والمدفوعات.</li>
        <li><b>مفيش مصاريف متخبية:</b> التقارير بتحسب الربح الحقيقي بعد تكلفة القطع والمصروفات، وبتنبهك على الأجهزة المنسية 7 و15 و30 يوم.</li>
        <li><b>ابدأ شغل حقيقي أو احتفظ بنسخة:</b> لما تخلص التجربة دوس «ابدأ بورشتك فاضية»، وصدّر نسخة JSON كل أسبوع.</li>
      </ol>
    </details>
  </div>
  <p style="text-align:center;color:var(--muted);font-size:.85rem;margin-top:14px">صَلِّحها — إصدار ${APP_VERSION} · البيانات محلية على جهازك</p>
  <p class="notice info" style="margin-top:12px"><b>جاهز يبقى أونلاين:</b> كل البيانات في كائن واحد وكل تعديل بيعدي على نقطة حفظ واحدة، وكل تذكرة ليها توكن تتبع/موافقة. الخطوة الجاية عند الرفع: سيرفر + قاعدة بيانات + حسابات حقيقية + إشعارات — التفاصيل في ملف الشرح.</p>`;
}

/* ---------------- Customer portal (تتبع / موافقة) ---------------- */
function vPortal(job, mode) {
  const shopTel = db.shop.phone && !L.isDemoPhone(db.shop.phone)
    ? `<a class="btn small" href="tel:${esc(db.shop.phone.replace(/[^\d+]/g, ''))}">اتصال بالورشة</a>` : '';
  const topActions = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
    <button class="btn small" data-action="exit-portal">← رجوع للورشة</button>${shopTel}</div>`;
  if (!job) return `<div class="portal">${topActions}<div class="empty"><b>الرابط مش صالح</b>اتأكد إنك فتحت الرابط زي ما وصلك من الورشة بالظبط.</div></div>`;
  const t = L.jobTotals(job);
  const flow = ['received', 'diagnosing', 'waiting_approval', 'repairing', 'ready', 'delivered'];
  const idx = Math.max(0, flow.indexOf(job.status === 'waiting_parts' ? 'repairing' : job.status));
  return `<div class="portal">${topActions}
    <section class="hero"><div class="logo" style="margin:0 auto 8px">${logoSVG}</div>
      <p class="k">${esc(db.shop.name)}</p><p class="big" style="font-size:1.5rem">${esc(job.brand)} ${esc(job.model)}</p>
      <p class="k">رقم التتبع <bdi class="ltr">${job.code}</bdi> · أهلاً ${esc(L.displayName(job.customerName))}</p></section>
    <div class="card" style="margin-top:14px"><h3 style="margin:0 0 12px">حالة جهازك: ${L.statusOf(job.status).label}</h3>
      <div class="progress" role="progressbar" aria-valuenow="${Math.round((idx + 1) / flow.length * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(idx + 1) / flow.length * 100}%"></i></div>
      <ol class="timeline" style="margin-top:16px">${flow.map((s, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><span class="tdot"></span><b>${L.statusOf(s).label}</b></li>`).join('')}</ol></div>
    <div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">التكلفة</h3>
      ${job.parts.map(p => `<div class="cartline"><span>${esc(p.name)}</span><span class="num">${L.money(p.price * p.qty)}</span></div>`).join('')}
      <div class="cartline"><span>مصنعية</span><span class="num">${L.money(job.labor)}</span></div>
      <div class="cartline" style="font-size:1.08rem"><span>الإجمالي</span><span class="num">${L.money(t.total)}</span></div>
      <div class="cartline"><span>المدفوع</span><span class="num">${L.money(t.paid)}</span></div>
      <div class="cartline"><span>المتبقي عند الاستلام</span><span class="num">${L.money(t.remaining)}</span></div>
      ${mode === 'approve' && job.quoteState === 'pending' && !L.hasDiagnosis(job) ? '<p class="notice warn" style="margin-top:12px">الموافقة واقفة لحد ما الورشة تسجل التشخيص — كلّم الورشة الأول.</p>'
        : mode === 'approve' && job.quoteState === 'pending' ? `<div class="btnrow" style="margin-top:14px">
        <button class="btn primary" data-action="quote-decide" data-id="${job.id}" data-ok="1">موافق — ابدأوا الإصلاح</button>
        <button class="btn danger" data-action="quote-decide" data-id="${job.id}" data-ok="0">مش موافق</button></div>`
        : job.quoteState === 'approved' ? '<p class="notice ok" style="margin-top:12px">وافقت على التكلفة والإصلاح شغال.</p>'
        : job.quoteState === 'declined' ? '<p class="notice danger" style="margin-top:12px">رفضت عرض السعر — كلّم الورشة عشان تستلم جهازك.</p>' : ''}
    </div>
    ${job.customerNotes ? `<div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">ملاحظة من الورشة</h3><p style="margin:0">${esc(job.customerNotes)}</p></div>` : ''}
    ${['ready', 'delivered'].includes(job.status) ? (() => { const rep = L.beforeAfterReport(job, db.shop.name); return `<div class="card" style="margin-top:12px">
      <h3 style="margin:0 0 6px">تقرير قبل / بعد</h3>
      ${L.hasDiagnosis(job) ? `<p style="margin:0 0 8px"><b>التشخيص:</b> ${esc(L.diagnosisNote(job))}</p>` : ''}
      <p style="margin:0 0 10px;color:var(--muted);font-size:.88rem">${rep.summary.okAfter}/${rep.summary.total} بند سليم بعد الإصلاح${rep.summary.fixed ? ` · ${rep.summary.fixed} كان به عطل واتصلح` : ''}</p>
      <div style="overflow-x:auto"><table><tr><th>البند</th><th>قبل</th><th>بعد</th></tr>
      ${rep.rows.map(r => `<tr><td>${r.label}</td><td>${r.before === 'ok' ? 'سليم' : 'به عطل'}</td><td>${r.after === 'ok' ? 'سليم' : r.after === 'issue' ? 'به عطل' : 'لم يُفحص'}${r.fixed ? ' ✓' : ''}</td></tr>`).join('')}</table></div></div>`; })() : ''}
    ${job.status === 'delivered' ? `<div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">تقييم الخدمة</h3>
      ${job.rating ? `<p class="notice ok" style="margin:0">شكرًا لتقييمك: <b>${job.rating.stars} / 5 ★</b>${job.rating.comment ? ` — «${esc(job.rating.comment)}»` : ''}</p>`
      : `<div class="stars" role="group" aria-label="اختر عدد النجوم">${[1, 2, 3, 4, 5].map(n =>
        `<button type="button" data-action="rate-stars" data-v="${n}" aria-pressed="${portalRating >= n}" aria-label="${n} نجوم">★</button>`).join('')}</div>
        <div class="field"><label for="rate-cmt">ملاحظة سريعة (اختياري)</label><input id="rate-cmt" type="text" maxlength="300" placeholder="رأيك في الخدمة أو الوقت…"></div>
        <button class="btn petrol block" style="margin-top:8px" data-action="rate-submit" data-id="${job.id}">إرسال التقييم (${portalRating}/5)</button>`}
    </div>` : ''}
    <p style="text-align:center;color:var(--muted);font-size:.88rem">مواعيد الورشة: ${esc(db.shop.hours)}<br>صفحة العميل دي محاكاة محلية على نفس الجهاز — أونلاين هتتفتح من أي موبايل بالرابط نفسه.</p>
  </div>`;
}

function openSearchSheet() {
  captureFocus();
  const q = searchQuery.trim().toLowerCase();
  const hits = q
    ? db.jobs.filter(j => [j.code, j.customerName, j.phone, j.brand, j.model, j.imei].join(' ').toLowerCase().includes(q)).slice(0, 20)
    : db.jobs.slice(0, 8);
  sheet = `<div class="sheet-wrap" data-action="sheet-bg"><section class="sheet" role="dialog" aria-modal="true" aria-label="بحث سريع في التذاكر">
    <div class="grab"></div><div class="sheet-head"><h2>بحث سريع (Ctrl+K)</h2>
    <button class="iconbtn" data-action="close-sheet" aria-label="إغلاق">✕</button></div>
    <div class="field"><label for="quick-q">الكود، الاسم، الموبايل، الموديل، أو IMEI</label>
      <input id="quick-q" type="search" data-quick-search value="${esc(searchQuery)}" placeholder="اكتب للبحث الفوري…"></div>
    <div style="margin-top:12px">${hits.length ? hits.map(j => `<div class="itemrow"><div class="grow">
      <h3>${esc(j.brand)} ${esc(j.model)} — ${esc(L.displayName(j.customerName))}</h3>
      <p><span class="code ltr">${esc(j.code)}</span> · ${esc(L.statusOf(j.status).label)} · ${esc(j.phone)}</p></div>
      <button class="btn small petrol" data-action="open-job" data-id="${j.id}">فتح</button></div>`).join('')
      : '<p style="color:var(--muted);text-align:center">مفيش نتائج مطابقة.</p>'}</div>
  </section></div>`;
}

/* ---------------- PIN gate ---------------- */
let pinState = null; // {purpose, userId?, jobId?, entered}
let pinFails = 0, pinLockUntil = 0; // rate-limit: local PIN attempts
function openPin(purpose, opts = {}) {
  captureFocus();
  pinState = { purpose, entered: '', ...opts };
  renderPin();
}
function renderPin() {
  const who = esc((db.users.find(u => u.id === pinState.userId) || me()).name || '');
  const title = pinState.purpose === 'set' ? `اختار رقم سري جديد لـ${who} (4 أرقام)`
    : pinState.purpose === 'confirm' ? 'اكتب الرقم الجديد مرة تانية للتأكيد'
    : pinState.purpose === 'switch' ? `رقم ${who} السري`
    : pinState.purpose === 'verify-change' ? 'اكتب رقمك السري الحالي الأول'
    : 'اكتب رقمك السري عشان يظهر رمز القفل';
  sheet = `<div class="sheet-wrap"><section class="sheet" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="grab"></div><div class="sheet-head"><h2>${title}</h2>
    <button class="iconbtn" data-action="close-sheet" aria-label="إغلاق">✕</button></div>
    ${pinState.purpose === 'switch' ? `<div class="filterchips">${db.users.map(u =>
      `<button data-action="pin-user" data-id="${u.id}" aria-pressed="${pinState.userId === u.id}">${esc(u.name)}</button>`).join('')}</div>` : ''}
    <div class="pindots" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${pinState.entered.length > i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'مسح', 0, '⌫'].map(k =>
      `<button data-action="pin-key" data-k="${k}" aria-label="${k}">${k}</button>`).join('')}</div>
    <p style="text-align:center;color:var(--muted);font-size:.86rem">${pinState.purpose==='set'||pinState.purpose==='confirm'?'مفيش رقم افتراضي — الرقم اللي هتختاره هو اللي هيفتح بعد كده. احفظه كويس.':'الرقم السري بيتحفظ مشفّر على الجهاز ده بس.'}</p>
  </section></div>`;
  render(true);
}
async function doReveal(jobId) {
  const j = jobById(jobId); sheet = null; pinState = null; openJobSheet(jobId); render();
  try {
    const plain = await decryptLock(j.lockCipher);
    const out = document.querySelector('[data-lock-out]');
    if (out) { out.innerHTML = `<p class="notice info" style="margin-top:10px">رمز القفل: <b class="ltr num" style="font-size:1.2rem">${esc(plain)}</b><br>هيختفي لوحده بعد 20 ثانية.</p>`;
      setTimeout(() => { out.innerHTML = ''; }, 20000); }
  } catch { toast('مش قادر أفك تشفير الرمز على الجهاز ده'); }
}
async function pinDone() {
  if (Date.now() < pinLockUntil) { pinState.entered=''; toast('محاولات كتير — استنى شوية وحاول تاني'); renderPin(); return; }
  const { purpose, entered, userId, jobId, pendingPin, after } = pinState;
  const fail = () => { pinFails++; if (pinFails>=5){pinLockUntil=Date.now()+30000; pinFails=0;} pinState.entered=''; toast('الرقم السري غلط'); renderPin(); };
  if (purpose === 'set') { pinState = { purpose:'confirm', entered:'', pendingPin: entered, userId, jobId, after }; renderPin(); return; }
  if (purpose === 'confirm') {
    if (entered !== pendingPin) { toast('الرقمان مش زي بعض — اختار الرقم من الأول');
      pinState = { purpose:'set', entered:'', userId, jobId, after }; renderPin(); return; }
    const u = db.users.find(x => x.id === userId) || me();
    try { u.pinHash = await L.hashPin(entered); } catch { toast('المتصفح مش داعم التشفير هنا — جرّب من رابط https'); return; }
    delete u.pin; delete u.pinMustSet; save(); pinFails = 0;
    if (after === 'switch') { currentUserId = u.id; localStorage.setItem(USER_KEY, u.id);
      sheet = null; pinState = null; toast(`اتحفظ الرقم الجديد — أهلاً ${u.name}`); render(); }
    else if (after === 'reveal') { toast('اتحفظ الرقم الجديد'); await doReveal(jobId); }
    else { sheet = null; pinState = null; toast('اتحفظ الرقم السري الجديد'); render(); }
    return;
  }
  const u = purpose === 'switch' ? db.users.find(x => x.id === userId) : me();
  if (!u) { sheet = null; pinState = null; render(); return; }
  const stored = u.pinHash || u.pin || '';
  if (!stored) { // أول مرة: مفيش افتراضي — المستخدم يختار رقمه دلوقتي
    pinState = { purpose:'set', entered:'', userId: u.id, jobId, after: purpose === 'verify-change' ? 'none' : purpose };
    toast('لسه مفيش رقم سري — اختار واحد دلوقتي'); renderPin(); return;
  }
  let ok = false; try { ok = await L.verifyPin(entered, stored); } catch { ok = false; }
  if (!ok) { fail(); return; }
  pinFails = 0;
  if (purpose === 'verify-change' || L.pinNeedsUpgrade(stored)) {
    // الرقم القديم/التجريبي اشتغل مرة واحدة — لازم يتبدّل قبل ما نكمل
    pinState = { purpose:'set', entered:'', userId: u.id, jobId, after: purpose === 'verify-change' ? 'none' : purpose };
    toast(L.pinNeedsUpgrade(stored) ? 'رقمك الحالي قديم/تجريبي — اختار رقم جديد عشان تكمل' : 'اختار الرقم الجديد');
    renderPin(); return;
  }
  if (purpose === 'switch') { currentUserId = u.id; localStorage.setItem(USER_KEY, u.id);
    sheet = null; pinState = null; toast(`أهلاً ${u.name}`); render(); }
  else if (purpose === 'reveal') await doReveal(jobId);
}

/* ---------------- Render ---------------- */
function render(keepSheet = false) {
  if (location.hash === '#request') { $('#app').innerHTML = vRequest() + (sheet || ''); return; }
  const hash = location.hash.match(/^#(track|approve)\/([a-f0-9]+)$/);
  if (hash) {
    const job = db.jobs.find(j => j.token === hash[2]);
    $('#app').innerHTML = vPortal(job, hash[1]) + (sheet || '');
    return;
  }
  const views = { home: vHome, jobs: vJobs, intake: vIntake, pos: vPOS, more: vMore };
  try { $('#app').innerHTML = shell((views[view] || vHome)()); } catch (err) { console.error(err); if (view === 'jobs') { jobsMode = 'list'; $('#app').innerHTML = shell(vJobs()); } else { view = 'home'; $('#app').innerHTML = shell(vHome()); } }
  const qr = $('#qr');
  if (qr) { const m = document.querySelector('.sheet .code'); const job = db.jobs.find(j => j.code === (m || {}).textContent); if (job) drawQR(qr, trackURL(job).length <= 100 ? trackURL(job) : job.code); }
  if (view === 'intake' && intakeStep === 3) initSignature();
  clearInterval(timerTick);
  if (document.querySelector('[data-timer]')) timerTick = setInterval(() => {
    document.querySelectorAll('[data-timer]').forEach(el => { const j = jobById(el.dataset.timer); if (j) el.textContent = L.fmtDuration(liveTimer(j)); });
  }, 1000);
}

function initSignature() {
  const c = $('#sig'); if (!c) return;
  const ctx = c.getContext('2d');
  ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = '#12211f';
  if (draft.signature) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0); img.src = draft.signature; }
  let drawing = false;
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.addEventListener('pointerdown', e => { drawing = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); });
  c.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); });
  c.addEventListener('pointerup', () => { drawing = false; draft.signature = c.toDataURL('image/png'); });
  c.addEventListener('pointercancel', () => { drawing = false; draft.signature = c.toDataURL('image/png'); });
}

/* ---------------- Events ---------------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const a = el.dataset.action, id = el.dataset.id;
  const job = id ? jobById(id) : null;
  switch (a) {
    case 'nav': view = el.dataset.view; moreSub = null; sheet = null; render(); window.scrollTo(0, 0); break;
    case 'goto': view = el.dataset.view; moreSub = el.dataset.sub || null; render(); window.scrollTo(0, 0); break;
    case 'toggle-theme': theme = theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(THEME_KEY, theme); } catch {} applyTheme(); render(); toast(theme === 'dark' ? 'تم تفعيل الوضع الليلي' : 'تم تفعيل الوضع النهاري'); break;
    case 'clear-search': jobsQuery = ''; jobsLimit = 50; render(); $('#q')?.focus(); break;
    case 'jobs-mode': jobsMode = el.dataset.mode; render(); break;
    case 'jobs-filter': jobsFilter = el.dataset.f; jobsLimit = 50; render(); break;
    case 'jobs-more': jobsLimit += 50; render(); break;
    case 'open-job': openJobSheet(id); render(); $('.sheet .iconbtn')?.focus(); break;
    case 'open-search': openSearchSheet(); render(); setTimeout(() => { const elQ = $('#quick-q'); if (elQ) elQ.focus(); }, 20); break;
    case 'close-sheet': closeSheet(); break;
    case 'sheet-bg': if (e.target === el) closeSheet(); break;
    case 'move': moveJob(id, Number(el.dataset.dir)); break;
    case 'set-status': {
      const st = el.dataset.status;
      const gate = L.statusGate(job, st);
      if (!gate.ok) { toast(gate.error); break; }
      if (st === 'delivered' && L.jobTotals(job).remaining > 0 && !confirm(`لسه باقي ${L.money(L.jobTotals(job).remaining)}. تسلّم برضه؟`)) break;
      if (setStatus(job, st)) toast(L.statusOf(st).label); openJobSheet(id); render(); break; }
    case 'deliver': { const gate = L.statusGate(job, 'delivered');
      if (!gate.ok) { toast(gate.error); break; }
      if (L.jobTotals(job).remaining > 0 && !confirm(`لسه باقي ${L.money(L.jobTotals(job).remaining)} على العميل. تسلّم برضه؟`)) break;
      if (setStatus(job, 'delivered', 'تم تسليم الجهاز للعميل')) toast('اتسلّم — ورمز القفل اتمسح'); openJobSheet(id); render(); break; }
    case 'save-diagnosis': {
      const r = L.recordDiagnosis(job, $('#diagnosis-note')?.value || '', me().name);
      if (!r.ok) { toast(r.error); break; }
      if (job.status === 'received') job.status = 'diagnosing';
      save(); openJobSheet(id); render(); toast('اتسجل التشخيص — دلوقتي تقدر تبعت عرض السعر'); break; }
    case 'record-payment': {
      const transferRef = ($('#pay-transfer')?.value || '').trim();
      if (transferRef) {
        const dup = L.findDuplicateTransfer(db, transferRef, { excludeRequestId: el.dataset.req });
        if (dup.length && !confirm(`تنبيه: رقم العملية «${transferRef}» اتسجل قبل كده (${dup.map(x => `${L.money(x.amount)}${x.code ? ' على تذكرة ' + x.code : ' في بيعة إكسسوار'}`).join('، ')}). تسجّل الدفعة دي برضه؟ دوس «موافق» بس لو متأكد إنه تحويل جديد.`)) break;
      }
      const r = L.recordPayment(job, { amount: $('#pay-amount')?.value, method: $('#pay-method')?.value || 'cash',
        requestId: el.dataset.req, by: me().name, transferRef });
      if (!r.ok) { toast(r.error); break; }
      save(); openJobSheet(id); render();
      toast(r.duplicate ? 'الدفعة دي مسجلة أصلًا — ما اتسجلتش مرتين' : `اتسجلت دفعة ${L.money(r.payment.amount)} — إجمالي المدفوع ${L.money(r.paid)}`);
      break; }
    case 'copy-report': try { await navigator.clipboard.writeText(L.beforeAfterReport(job, db.shop.name).text); toast('اتنسخ تقرير قبل/بعد'); }
      catch { toast('مش قادر أنسخ هنا — ابعته واتساب من الزر اللي جنبه'); } break;
    case 'request-submit': {
      const v = L.validateIntakeRequest(requestDraft || {});
      if (!v.ok) { toast(v.error); break; }
      const req = { id: L.uid('req'), requestId: requestDraft.requestId, ...v.value, status: 'new', createdAt: nowISO() };
      const { added } = L.addIntakeRequestOnce(db.intakeRequests, req); // دوسة مزدوجة = طلب واحد
      save(); requestDraft = { ...requestDraft, sent: true }; render();
      toast(added ? 'وصل طلب الصيانة للورشة' : 'الطلب ده وصل أصلًا — ما اتسجلش مرتين'); break; }
    case 'request-again': requestDraft = null; render(); break;
    case 'request-convert': {
      const r = (db.intakeRequests || []).find(x => x.id === id); if (!r || r.status !== 'new') break;
      r.status = 'converted'; draft = { ...newDraft(), customerName: r.customerName, phone: r.phone,
        brand: r.brand, model: r.model, issue: r.issue };
      intakeStep = 1; view = 'intake'; location.hash = ''; save(); render(); window.scrollTo(0, 0);
      toast('اتحوّل الطلب لاستلام — كمّل الفحص والتوقيع مع العميل'); break; }
    case 'request-dismiss': {
      const r = (db.intakeRequests || []).find(x => x.id === id); if (!r) break;
      r.status = 'dismissed'; save(); render(); toast('اتجاهل الطلب'); break; }
    case 'timer-start': job.timerStartedAt = Date.now(); job.history.push({ at: nowISO(), text: `بدأ الشغل (${me().name})` }); save(); openJobSheet(id); render(); break;
    case 'timer-stop': stopTimer(job); job.history.push({ at: nowISO(), text: `وقف الشغل — إجمالي ${L.fmtDuration(job.timerSec)}` }); save(); openJobSheet(id); render(); break;
    case 'add-part': {
      const item = db.inventory.find(i => i.id === $('#part-sel').value);
      if (!item || !L.deductStock(db.inventory, [{ itemId: item.id, qty: 1 }]).ok) { toast('اختار قطعة متاحة'); break; }
      const line = job.parts.find(p => p.itemId === item.id); if (line) line.qty++; else job.parts.push({ itemId: item.id, name: item.name, cost: item.cost, price: item.price, qty: 1 });
      job.history.push({ at: nowISO(), text: `اتضافت قطعة: ${item.name}` }); save(); openJobSheet(id); render(); break; }
    case 'remove-part': {
      const [p] = job.parts.splice(Number(el.dataset.i), 1); if (!p) break;
      const item = db.inventory.find(i => i.id === p.itemId); if (item) item.qty += p.qty;
      save(); openJobSheet(id); render(); break; }
    case 'save-money':
      job.labor = nonNeg($('#labor').value); job.discount = nonNeg($('#discount').value);
      save(); openJobSheet(id); render(); toast('اتحفظت المصنعية والخصم — المدفوع من دفتر الدفعات بس'); break;
    case 'save-notes':
      job.internalNotes = ($('#notes-internal')?.value || '').slice(0, 2000);
      job.customerNotes = ($('#notes-customer')?.value || '').slice(0, 2000);
      save(); openJobSheet(id); render(); toast('اتحفظت الملاحظات'); break;
    case 'post-check': {
      job.postChecklist = job.postChecklist || {};
      job.postChecklist[el.dataset.i] = el.dataset.val;
      save(); openJobSheet(id); render(); break; }
    case 'rate-stars': portalRating = Number(el.dataset.v) || 5; render(); break;
    case 'rate-submit': {
      const r = L.rateJob(job, portalRating, $('#rate-cmt')?.value || '');
      if (!r.ok) { toast(r.error); break; }
      job.history.push({ at: nowISO(), text: `تقييم العميل: ${r.rating.stars}/5 نجوم` });
      save(); render(); toast('شكرًا لتقييمك'); break; }
    case 'send-quote': {
      const gate = L.canSendQuote(job);
      if (!gate.ok) { toast(gate.error); $('#diagnosis-note')?.focus(); break; }
      if (job.priceQuote && !job.priceQuote.priced
        && !confirm(`التذكرة دي «مش متسعّرة» من قالب «${job.priceQuote.faultType}». تبعت عرض سعر بالإجمالي الحالي ${L.money(L.jobTotals(job).total)}؟ اتأكد إن القطع والمصنعية مظبوطين الأول.`)) break;
      if (L.jobTotals(job).total <= 0
        && !confirm('إجمالي التذكرة صفر — عرض السعر هيوصل للعميل بصفر. تبعته برضه؟')) break;
      job.quoteState = 'pending'; job.token = L.makeToken();
      if (job.status === 'diagnosing' || job.status === 'received') setStatus(job, 'waiting_approval', 'اتبعت عرض سعر للعميل');
      job.history.push({ at: nowISO(), text: 'اتعمل رابط موافقة على السعر (توكن جديد)' }); save();
      try { await navigator.clipboard.writeText(approveURL(job)); toast('رابط الموافقة اتنسخ — ابعته واتساب للعميل'); }
      catch { toast('الرابط: ' + approveURL(job)); }
      openJobSheet(id); render(); break; }
    case 'preview-portal': sheet = null; location.hash = '#approve/' + job.token; break;
    case 'quote-decide': {
      const gate = L.canDecideQuote(job);
      if (!gate.ok) { toast(gate.error); break; }
      const ok = el.dataset.ok === '1';
      job.quoteState = ok ? 'approved' : 'declined';
      job.history.push({ at: nowISO(), text: ok ? 'العميل وافق على عرض السعر' : 'العميل رفض عرض السعر' });
      if (ok && job.status === 'waiting_approval') job.status = 'repairing';
      save(); render(); toast(ok ? 'تمام، هنبدأ الإصلاح' : 'اتسجل الرفض'); break; }
    case 'copy': try { await navigator.clipboard.writeText(el.dataset.text); toast('اتنسخ'); } catch { toast(el.dataset.text); } break;
    case 'reveal-lock': openPin('reveal', { jobId: id }); break;
    case 'wipe-lock': if (confirm('مسح رمز قفل الجهاز نهائيًا؟')) { job.lockCipher = null; job.history.push({ at: nowISO(), text: 'اتمسح رمز القفل يدويًا' }); save(); openJobSheet(id); render(); } break;
    case 'warranty-claim': {
      const open = L.findOpenWarrantyClaim(db.jobs, job.id);
      if (open) { openJobSheet(open.id); render(); toast('فيه مطالبة ضمان مفتوحة أصلًا: ' + open.code); break; }
      const claim = L.makeWarrantyClaim(job, { code: L.uniqueTrackingCode(db.jobs.map(j => j.code)),
        token: L.makeToken(), by: me().name }); // مربوطة بالأصلية + أولوية مستعجل + من غير تكلفة على العميل
      db.jobs.unshift(claim); save(); openJobSheet(claim.id); render(); toast('اتفتحت مطالبة ضمان ' + claim.code); break; }
    case 'delete-job': if (confirm(`حذف تذكرة ${job.code} نهائيًا؟`)) { if (job.status !== 'delivered') L.restoreJobParts(db.inventory, job); db.jobs = db.jobs.filter(j => j.id !== id); save(); sheet = null; render(); } break;
    case 'intake-next':
      if (intakeStep === 1) {
        if (!draft.customerName.trim()) { toast('اكتب اسم العميل الأول'); $('#f-name')?.focus(); break; }
        if (!L.isValidPhoneEG(draft.phone)) { toast('رقم الموبايل مش صحيح'); $('#f-phone')?.focus(); break; }
        if (!draft.model.trim()) { toast('اكتب موديل الجهاز'); $('#f-model')?.focus(); break; }
        if (!draft.issue.trim()) { toast('اكتب وصف العطل'); $('#f-issue')?.focus(); break; }
      }
      intakeStep = Math.min(3, intakeStep + 1); render(); window.scrollTo(0, 0); break;
    case 'intake-back': intakeStep = Math.max(1, intakeStep - 1); render(); break;
    case 'intake-step': { const s = Number(el.dataset.step) || 1; if (s >= 1 && s < intakeStep) { intakeStep = s; render(); window.scrollTo(0, 0); } break; }
    case 'intake-reset': if (confirm('مسح مسودة الاستلام الحالية والبدء من جديد؟')) { draft = newDraft(); intakeStep = 1; render(); } break;
    case 'check-all': if (draft) { L.CHECKLIST.forEach((_, i) => { draft.checklist[i] = true; }); render(); } break;
    case 'check-none': if (draft) { draft.checklist = {}; render(); } break;
    case 'sig-clear': draft.signature = null; render(); break;
    case 'intake-submit': await submitIntake(); break;
    case 'cart-add': {
      const item = db.inventory.find(i => i.id === id); if (!item || item.qty <= 0) break;
      const line = cart.find(c => c.itemId === id);
      if (line) { if (line.qty >= item.qty) { toast('دي كل الكمية المتاحة'); break; } line.qty++; }
      else cart.push({ itemId: id, name: item.name, cost: item.cost, price: item.price, qty: 1 });
      render(); break; }
    case 'cart-remove': cart.splice(Number(el.dataset.i), 1); render(); break;
    case 'checkout': {
      if (!cart.length || checkingOut) break; // دوسة مزدوجة ما تعملش بيعتين ولا خصم مخزون مرتين
      const posTransferRef = ($('#pos-transfer')?.value || '').trim();
      if (posTransferRef) {
        const dup = L.findDuplicateTransfer(db, posTransferRef, { excludeRequestId: checkoutRequestId });
        if (dup.length && !confirm(`تنبيه: رقم العملية «${posTransferRef}» اتسجل قبل كده (${dup.map(x => `${L.money(x.amount)}${x.code ? ' على تذكرة ' + x.code : ' في بيعة إكسسوار'}`).join('، ')}). تكمّل البيع برضه؟`)) break;
      }
      checkingOut = true;
      try {
      // خصم ذرّي مجمّع: لو أي صنف ناقص ما بيخصمش حاجة، والسلة تتظبط للمراجعة بدل ما المخزون يروح بالسالب
      if (!L.deductStock(db.inventory, cart).ok) {
        cart = cart.map(c => ({ ...c, qty: Math.min(c.qty, (db.inventory.find(i => i.id === c.itemId) || {}).qty || 0) })).filter(c => c.qty > 0);
        render(); toast('كمية في السلة كانت أكبر من المتاح — اتظبطت، راجعها وكمّل'); break; }
      const sale = { id: L.uid('sale'), requestId: checkoutRequestId, at: nowISO(), payMethod: posPayMethod, items: cart, total: cart.reduce((s, c) => s + c.price * c.qty, 0),
        ...(posTransferRef ? { transferRef: posTransferRef.slice(0, 60) } : {}) };
      const { added } = L.addSaleOnce(db.sales, sale);
      cart = []; checkoutRequestId = L.uid('sale'); save(); render();
      toast(added ? 'اتسجل البيع واتخصم من المخزون' : 'البيعة دي مسجلة أصلًا — ما اتسجلتش مرتين'); break;
      } finally { checkingOut = false; } }
    case 'qty': { const item = db.inventory.find(i => i.id === id); if (!item) break; item.qty = Math.max(0, item.qty + Number(el.dataset.d)); save(); render(); break; }
    case 'add-item': {
      const name = $('#ni-name').value.trim(); if (!name) { toast('اكتب اسم الصنف'); break; }
      db.inventory.push({ id: L.uid('inv'), name, cat: $('#ni-cat').value, qty: nonNeg($('#ni-qty').value),
        cost: nonNeg($('#ni-cost').value), price: nonNeg($('#ni-price').value), minQty: 2 });
      save(); render(); toast('اتضاف للمخزون'); break; }
    case 'add-expense': {
      const label = $('#ex-label').value.trim(), amount = Number($('#ex-amt').value) || 0;
      if (!label || amount <= 0) { toast('اكتب البند ومبلغ أكبر من صفر'); break; }
      db.expenses.unshift({ id: L.uid('exp'), at: nowISO(), label, amount }); save(); render(); toast('اتسجل المصروف'); break; }
    case 'save-shop': {
      const name = $('#shop-name').value.trim();
      const phone = ($('#shop-phone')?.value || '').trim();
      const hours = ($('#shop-hours')?.value || '').trim();
      if (phone && !L.isValidPhoneEG(phone)) { toast('رقم تليفون الورشة مش مصري صحيح — راجعه'); $('#shop-phone')?.focus(); break; }
      if (name) db.shop.name = name;
      db.shop.phone = phone;
      db.shop.startingFrom = $('#shop-from')?.value === '' ? '' : nonNeg($('#shop-from')?.value);
      if (hours) db.shop.hours = hours;
      save(); render(); toast('اتحفظت بيانات الورشة'); break; }
    case 'exit-portal': location.hash = ''; sheet = null; render(); break;
    case 'open-request': location.hash = '#request'; break;
    case 'switch-user': openPin('switch', { userId: currentUserId }); break;
    case 'change-pin': openPin('verify-change', { userId: currentUserId }); break;
    case 'pin-user': pinState.userId = id; pinState.entered = ''; renderPin(); break;
    case 'pin-key': {
      const k = el.dataset.k;
      if (k === 'مسح') pinState.entered = '';
      else if (k === '⌫') pinState.entered = pinState.entered.slice(0, -1);
      else if (pinState.entered.length < 4) pinState.entered += k;
      if (pinState.entered.length === 4) await pinDone(); else renderPin();
      break; }
    case 'export': {
      downloadTextFile(`salihha-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'salihha', version: 1, exportedAt: nowISO(), data: L.stripCredentials(db) }, null, 2), 'application/json');
      toast('نزلت النسخة الاحتياطية'); break; }
    case 'export-csv': {
      const kind = el.dataset.kind;
      const d = new Date().toISOString().slice(0, 10);
      if (kind === 'jobs') {
        downloadTextFile(`salihha-jobs-${d}.csv`, L.toCsv(db.jobs, [
          { label: 'الكود', key: 'code' }, { label: 'العميل', key: 'customerName' }, { label: 'الموبايل', key: 'phone' },
          { label: 'الجهاز', get: j => `${j.brand || ''} ${j.model || ''}`.trim() }, { label: 'الحالة', get: j => L.statusOf(j.status).label },
          { label: 'الإجمالي', get: j => L.jobTotals(j).total }, { label: 'المدفوع', get: j => L.jobTotals(j).paid },
          { label: 'المتبقي', get: j => L.jobTotals(j).remaining }, { label: 'الدفع', get: j => L.payMethodLabel(j.payMethod) },
          { label: 'تاريخ الاستلام', key: 'createdAt' },
        ]), 'text/csv;charset=utf-8');
      } else if (kind === 'inventory') {
        downloadTextFile(`salihha-inventory-${d}.csv`, L.toCsv(db.inventory, [
          { label: 'الصنف', key: 'name' }, { label: 'الفئة', key: 'cat' }, { label: 'الكمية', key: 'qty' },
          { label: 'سعر التكلفة', key: 'cost' }, { label: 'سعر البيع', key: 'price' }, { label: 'حد التنبيه', key: 'minQty' },
        ]), 'text/csv;charset=utf-8');
      } else if (kind === 'sales') {
        downloadTextFile(`salihha-sales-${d}.csv`, L.toCsv(db.sales, [
          { label: 'التاريخ', key: 'at' }, { label: 'الأصناف', get: s => (s.items || []).map(i => `${i.name} x${i.qty}`).join(' | ') },
          { label: 'الإجمالي', key: 'total' }, { label: 'الدفع', get: s => L.payMethodLabel(s.payMethod) },
        ]), 'text/csv;charset=utf-8');
      } else if (kind === 'expenses') {
        downloadTextFile(`salihha-expenses-${d}.csv`, L.toCsv(db.expenses, [
          { label: 'التاريخ', key: 'at' }, { label: 'البند', key: 'label' }, { label: 'المبلغ', key: 'amount' },
        ]), 'text/csv;charset=utf-8');
      }
      toast('نزل ملف CSV'); break; }
    case 'template-save': {
      const parsed = L.parseModelPrices($('#tpl-models')?.value || '');
      if (!parsed.ok) { toast(parsed.error); break; }
      const parsedGrades = L.parseGrades($('#tpl-grades')?.value || '');
      if (!parsedGrades.ok) { toast(parsedGrades.error); break; }
      const v = L.validateFaultTemplate({ name: $('#tpl-name')?.value, price: $('#tpl-price')?.value,
        warrantyDays: $('#tpl-warranty')?.value, warrantyText: $('#tpl-warranty-text')?.value,
        modelPrices: parsed.value, grades: parsedGrades.value });
      if (!v.ok) { toast(v.error); break; }
      db.faultTemplates = db.faultTemplates || [];
      const dupName = db.faultTemplates.find(t => t.id !== templateEditId
        && L.normText(t.name) === L.normText(v.value.name));
      if (dupName) { toast(`فيه قالب بنفس الاسم «${dupName.name}» — عدّله بدل ما تكرره`); break; }
      if (templateEditId && templateById(templateEditId)) Object.assign(templateById(templateEditId), v.value);
      else db.faultTemplates.push({ id: L.uid('tpl'), ...v.value });
      templateEditId = null; save(); render();
      toast(v.value.price == null && !v.value.modelPrices.some(e => e.price != null)
        ? `اتحفظ قالب «${v.value.name}» — ومتعلّم «مش متسعّر» لحد ما تحط له سعر`
        : `اتحفظ قالب «${v.value.name}»`); break; }
    case 'template-edit': templateEditId = id; render();
      setTimeout(() => $('#tpl-name')?.focus(), 20); break;
    case 'template-cancel': templateEditId = null; render(); break;
    case 'template-delete': { const t = templateById(id);
      if (t && confirm(`حذف قالب «${t.name}»؟ التذاكر اللي استخدمته هتفضل زي ما هي.`)) {
        db.faultTemplates = db.faultTemplates.filter(x => x.id !== id);
        if (templateEditId === id) templateEditId = null;
        save(); render(); toast('اتحذف القالب'); } break; }
    case 'snapshot-save': saveSnapshot('نسخة أمان يدوية'); render(); break;
    case 'snapshot-restore': { const sn = loadSnapshots().find(x => x.id === id); if (!sn) break;
      if (!confirm(`استرجاع نسخة «${sn.label}» (${fmtDate(sn.at)}، ${sn.jobs ?? ''} تذكرة)؟ البيانات الحالية هتتستبدل، وهنحفظ نسخة أمان من الحالية الأول.`)) break;
      saveSnapshot('قبل استرجاع نسخة أمان', { quiet: true });
      db = normalizeDb({ ...structuredClone(sn.data), users: db.users }); // PIN الحالي ما بيستبدلش من نسخة
      cart = []; sheet = null; save(); render(); toast('اتسترجعت نسخة الأمان'); break; }
    case 'snapshot-download': { const sn = loadSnapshots().find(x => x.id === id); if (!sn) break;
      downloadTextFile(`salihha-backup-${String(sn.at).slice(0, 10)}.json`,
        JSON.stringify({ app: 'salihha', version: 1, exportedAt: sn.at, data: sn.data }, null, 2), 'application/json');
      toast('نزلت نسخة الأمان كملف'); break; }
    case 'snapshot-delete': { const sn = loadSnapshots().find(x => x.id === id); if (!sn) break;
      if (confirm(`حذف نسخة الأمان «${sn.label}» نهائيًا؟`)) {
        try { localStorage.setItem(SNAP_KEY, JSON.stringify(loadSnapshots().filter(x => x.id !== id))); } catch {}
        render(); toast('اتحذفت نسخة الأمان'); } break; }
    case 'start-clean': if (confirm('مسح التذاكر والمبيعات والمصروفات التجريبية والبدء بورشتك فاضية؟ (بيانات الورشة والمستخدمين والمخزون وقوالب الأعطال بتفضل، وهنحفظ نسخة أمان قبل المسح)')) {
      saveSnapshot('قبل البدء بورشة فاضية', { quiet: true });
      db.jobs = []; db.sales = []; db.expenses = []; db.intakeRequests = []; cart = []; save(); sheet = null; view = 'home'; moreSub = null; render(); toast('جاهز! ابدأ باستلام أول جهاز'); } break;
    case 'reset-demo': if (confirm('هنمسح البيانات الحالية ونرجع لبيانات تجريبية (هنحفظ نسخة أمان من الحالية الأول). متأكد؟')) {
      saveSnapshot('قبل الرجوع لبيانات تجريبية', { quiet: true });
      db = seed(); cart = []; save(); sheet = null; view = 'home'; moreSub = null; render(); } break;
  }
});

document.addEventListener('submit', e => e.preventDefault());
document.addEventListener('input', e => {
  const el = e.target;
  if (el.hasAttribute('data-search')) { jobsQuery = el.value; jobsLimit = 50;
    clearTimeout(el._deb); el._deb = setTimeout(() => { const pos = el.selectionStart; render(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 150); }
  if (el.hasAttribute('data-warranty-search')) { warrantyQuery = el.value;
    clearTimeout(el._deb); el._deb = setTimeout(() => { const pos = el.selectionStart; render();
      const q = $('#wq'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 150); }
  if (el.hasAttribute('data-quick-search')) { searchQuery = el.value;
    clearTimeout(el._deb); el._deb = setTimeout(() => { const pos = el.selectionStart; openSearchSheet(); render(); const q = $('#quick-q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 120); }
  if (el.dataset.draft && draft) {
    draft[el.dataset.draft] = el.value;
    if (el.dataset.draft === 'faultTemplateId') draft.gradeName = ''; // درجة قالب قديم ما تتنقلش لقالب جديد
    if (['brand', 'model', 'faultTemplateId', 'gradeName'].includes(el.dataset.draft)) {
      const pv = $('#tpl-preview'); if (pv) pv.innerHTML = templatePreviewHtml(draft);
    }
    if (el.dataset.draft === 'phone') {
      const hint = $('#phone-hint');
      if (hint) hint.textContent = el.value && !L.isValidPhoneEG(el.value) ? 'الرقم شكله مش مصري صحيح — راجعه' : 'هنبعت عليه حالة الجهاز وعرض السعر';
    }
  }
  if (el.dataset.check !== undefined && draft) draft.checklist[el.dataset.check] = el.checked;
  if (el.dataset.reqdraft && requestDraft) requestDraft[el.dataset.reqdraft] = el.value;
  if (el.id === 'pay-amount') { const b = document.querySelector('[data-action="record-payment"]');
    payRequestIds[el.dataset.id] = L.uid('payreq');
    if (b) b.dataset.req = payRequestIds[el.dataset.id]; } // مبلغ جديد = طلب دفع جديد؛ إعادة الدوس من غير تعديل = نفس الطلب فما يتسجلش مرتين
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.hasAttribute('data-pos-pay')) { posPayMethod = el.value || 'cash'; }
  if (el.dataset.commId && can('all')) {
    const u = db.users.find(x => x.id === el.dataset.commId);
    if (u) { u.commissionPct = Math.min(100, Math.max(0, Number(el.value) || 0)); save(); toast(`اتحفظت عمولة ${u.name}`); }
  }
  if (el.dataset.photo !== undefined && el.files?.[0]) {
    const img = new Image();
    img.onload = () => { // تصغير الصورة قبل التخزين المحلي
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * scale; c.height = img.height * scale;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const webp = c.toDataURL('image/webp', 0.72);
      draft.photos[Number(el.dataset.photo)] = webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.72);
      URL.revokeObjectURL(img.src); render();
    };
    img.src = URL.createObjectURL(el.files[0]);
  }
  if (el.hasAttribute('data-import') && el.files?.[0]) {
    el.files[0].text().then(txt => {
      try {
        const obj = JSON.parse(txt), v = L.validateBackup(obj);
        if (!v.ok) { toast(v.error); return; }
        if (!confirm(`استيراد نسخة فيها ${v.jobs} تذكرة و${v.items} صنف؟ البيانات الحالية هتتستبدل، وهنحفظ نسخة أمان منها الأول تقدر ترجع لها من «المزيد».`)) return;
        if (!saveSnapshot('قبل استيراد نسخة', { quiet: true })
          && !confirm('مش قادر أحفظ نسخة أمان من البيانات الحالية (التخزين مليان). تكمّل الاستيراد من غير نسخة أمان؟')) return;
        db = normalizeDb({ ...obj.data, users: db.users }); save(); render(); toast('اتستوردت النسخة بنجاح — ونسخة الأمان قبلها في «المزيد»'); // بيانات الدخول ما بتستوردش من ملف
      } catch { toast('الملف مش JSON صالح'); }
    });
  }
});
/* Drag & drop للوحة (كمبيوتر) — على الموبايل أزرار التالي/السابق */
document.addEventListener('dragstart', e => { const c = e.target.closest('[data-drag]'); if (c) e.dataTransfer.setData('text/plain', c.dataset.drag); });
document.addEventListener('dragover', e => { if (e.target.closest('[data-drop]')) e.preventDefault(); });
document.addEventListener('drop', e => {
  const col = e.target.closest('[data-drop]'); if (!col) return;
  e.preventDefault();
  const j = jobById(e.dataTransfer.getData('text/plain'));
  if (j && j.status !== col.dataset.drop) {
    const gate = L.statusGate(j, col.dataset.drop);
    if (!gate.ok) { toast(gate.error); openJobSheet(j.id); render(); return; }
    if (col.dataset.drop === 'delivered' && L.jobTotals(j).remaining > 0 && !confirm(`لسه باقي ${L.money(L.jobTotals(j).remaining)} على العميل. تسلّم برضه؟`)) return;
    setStatus(j, col.dataset.drop); render();
  }
});
window.addEventListener('hashchange', () => { sheet = null; render(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheet) { closeSheet(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!location.hash.match(/^#(track|approve)\//)) { openSearchSheet(); render(); setTimeout(() => { const elQ = $('#quick-q'); if (elQ) elQ.focus(); }, 20); }
  }
});

applyTheme();
render();
window.addEventListener('online', () => render());
window.addEventListener('offline', () => render());
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
