// صَلِّحها — تطبيق إدارة ورشة صيانة (PWA، عربي مصري RTL، يعمل أوفلاين)
// البيانات محلية في localStorage. البنية جاهزة تتحول أونلاين: كل عملية تعديل
// بتعدي على save() واحدة، فاستبدالها بـ API call هو نقطة الربط الوحيدة تقريبًا.
import * as L from './logic.js';

const DB_KEY = 'salihha_v1', KEY_KEY = 'salihha_device_key', USER_KEY = 'salihha_user';
// ترحيل من اسم النسخة الأولى (mafakk) عشان بيانات أي تجربة سابقة ما تضيعش
for (const [oldK, newK] of [['mafakk_v1', DB_KEY], ['mafakk_device_key', KEY_KEY], ['mafakk_user', USER_KEY]]) {
  try { if (!localStorage.getItem(newK) && localStorage.getItem(oldK)) localStorage.setItem(newK, localStorage.getItem(oldK)); } catch {}
}
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowISO = () => new Date().toISOString();
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
const fmtDate = iso => iso ? new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) : '—';

const ICONS = {
  home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="17" cy="20" r="1.6"/><path d="M3 3h2l2.4 12.4a1 1 0 0 0 1 .6h8.9a1 1 0 0 0 1-.8L20 7H6"/>',
  dots: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
  box: '<path d="M3 8 12 3l9 5v8l-9 5-9-5Z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6Z"/><path d="m9 12 2 2 4-4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M16 5a3.5 3.5 0 0 1 0 7M21.5 20c-.5-2.4-1.9-4-4-4.7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17.5v.5"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18.5h2"/>',
  check: '<path d="m4 12.5 5 5L20 6.5"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM21 14v.5M14 21h.5M18 18h3v3h-3z"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16.5 15h.5"/>',
  backup: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
};
const icon = (n, size) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${size ? `width="${size}" height="${size}"` : ''}>${ICONS[n] || ''}</svg>`;
const logoSVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="4" width="40" height="40" rx="11" fill="#0b3b39"/><path d="M31 12a7 7 0 0 0-9.2 9.2L12 31l5 5 9.8-9.8A7 7 0 0 0 36 17l-5.5 5.5-4.5-1.5L24.5 16.5Z" fill="#f4a259"/></svg>`;

/* ---------------- Seed demo data (تواريخ نسبية عشان التنبيهات تشتغل دايمًا) ---------------- */
function seed() {
  const users = [
    { id: 'u_owner', name: 'حسام (المالك)', role: 'owner', pin: '1234' },
    { id: 'u_tech', name: 'كريم — فني', role: 'tech', pin: '2222' },
    { id: 'u_cash', name: 'سارة — كاشير', role: 'cashier', pin: '3333' },
  ];
  const inv = [
    ['شاشة iPhone 11 أصلية', 'قطع غيار', 1450, 2100, 4, 2], ['شاشة Samsung A52', 'قطع غيار', 980, 1500, 1, 2],
    ['بطارية iPhone 12', 'قطع غيار', 620, 950, 6, 2], ['بطارية Xiaomi Note 11', 'قطع غيار', 340, 550, 0, 2],
    ['سوکت شحن Type-C', 'قطع غيار', 85, 200, 14, 4], ['جراب سيليكون شفاف', 'إكسسوار', 45, 120, 32, 8],
    ['سكرينة زجاج 9H', 'إكسسوار', 30, 90, 48, 10], ['شاحن سريع 25W', 'إكسسوار', 160, 320, 9, 4],
    ['كابل Type-C مضفّر', 'إكسسوار', 55, 130, 3, 6], ['سماعة بلوتوث', 'إكسسوار', 280, 520, 5, 2],
  ].map(([name, cat, cost, price, qty, minQty], i) => ({ id: 'inv' + i, name, cat, cost, price, qty, minQty }));
  const mk = (o) => ({ id: L.uid('job'), code: L.trackingCode(), token: L.makeToken(), checklist: {}, photos: [], signature: null, lockCipher: null, parts: [], labor: 0, discount: 0, paid: 0, quoteState: 'none', warrantyDays: 30, timerSec: 0, timerStartedAt: null, history: [], priority: 'normal', ...o });
  const jobs = [
    mk({ customerName: 'أحمد سمير', phone: '01012345678', brand: 'iPhone', model: '11', issue: 'الشاشة مكسورة واللمس بيعلّق', status: 'repairing', techId: 'u_tech', createdAt: daysAgo(1), labor: 300, paid: 500, parts: [{ itemId: 'inv0', name: 'شاشة iPhone 11 أصلية', cost: 1450, price: 2100, qty: 1 }], quoteState: 'approved', timerSec: 1320 }),
    mk({ customerName: 'منى خالد', phone: '01123456789', brand: 'Samsung', model: 'A52', issue: 'الجهاز بيفصل لوحده', status: 'diagnosing', techId: 'u_tech', createdAt: daysAgo(0), priority: 'urgent' }),
    mk({ customerName: 'عمر فاروق', phone: '01234567890', brand: 'Xiaomi', model: 'Note 11', issue: 'البطارية بتنفد بسرعة', status: 'waiting_approval', techId: 'u_owner', createdAt: daysAgo(2), labor: 150, parts: [{ itemId: 'inv3', name: 'بطارية Xiaomi Note 11', cost: 340, price: 550, qty: 1 }], quoteState: 'pending' }),
    mk({ customerName: 'هبة محمود', phone: '01555667788', brand: 'iPhone', model: '12', issue: 'تغيير بطارية', status: 'ready', techId: 'u_tech', createdAt: daysAgo(11), readyAt: daysAgo(8), labor: 250, paid: 200, parts: [{ itemId: 'inv2', name: 'بطارية iPhone 12', cost: 620, price: 950, qty: 1 }], quoteState: 'approved' }),
    mk({ customerName: 'يوسف ناصر', phone: '01098765432', brand: 'Realme', model: 'C55', issue: 'سوکت الشحن بايظ', status: 'ready', techId: 'u_owner', createdAt: daysAgo(20), readyAt: daysAgo(16), labor: 200, parts: [{ itemId: 'inv4', name: 'سوکت شحن Type-C', cost: 85, price: 200, qty: 1 }], quoteState: 'approved' }),
    mk({ customerName: 'كريم عادل', phone: '01144556677', brand: 'Oppo', model: 'A78', issue: 'السماعة صوتها واطي', status: 'ready', techId: 'u_tech', createdAt: daysAgo(40), readyAt: daysAgo(33), labor: 180, paid: 180, quoteState: 'approved' }),
    mk({ customerName: 'نورهان سامي', phone: '01277889900', brand: 'iPhone', model: '11', issue: 'شاشة', status: 'delivered', techId: 'u_tech', createdAt: daysAgo(6), readyAt: daysAgo(4), deliveredAt: daysAgo(3), labor: 300, paid: 2400, parts: [{ itemId: 'inv0', name: 'شاشة iPhone 11 أصلية', cost: 1450, price: 2100, qty: 1 }], quoteState: 'approved', warrantyDays: 90 }),
    mk({ customerName: 'محمود رضا', phone: '01033445566', brand: 'Samsung', model: 'A32', issue: 'مش بيشحن', status: 'delivered', techId: 'u_owner', createdAt: daysAgo(3), readyAt: daysAgo(2), deliveredAt: daysAgo(1), labor: 200, paid: 400, parts: [{ itemId: 'inv4', name: 'سوکت شحن Type-C', cost: 85, price: 200, qty: 1 }], quoteState: 'approved' }),
    mk({ customerName: 'دينا وليد', phone: '01512349876', brand: 'Honor', model: 'X8', issue: 'كاميرا خلفية مهزوزة', status: 'waiting_parts', techId: 'u_tech', createdAt: daysAgo(4), labor: 250, quoteState: 'approved' }),
    mk({ customerName: 'طارق حسن', phone: '01199887766', brand: 'iPhone', model: 'XR', issue: 'Face ID مش شغال', status: 'received', techId: 'u_owner', createdAt: daysAgo(0) }),
  ];
  jobs.forEach(j => j.history = [{ at: j.createdAt, text: 'تم استلام الجهاز' }]);
  return {
    shop: { name: 'ورشة صَلِّحها', phone: '01000000000', hours: '11 صباحًا – 10 مساءً' },
    users, inventory: inv, jobs,
    sales: [
      { id: L.uid('sale'), at: daysAgo(0), items: [{ name: 'جراب سيليكون شفاف', cost: 45, price: 120, qty: 1 }, { name: 'سكرينة زجاج 9H', cost: 30, price: 90, qty: 1 }], total: 210 },
      { id: L.uid('sale'), at: daysAgo(2), items: [{ name: 'شاحن سريع 25W', cost: 160, price: 320, qty: 1 }], total: 320 },
    ],
    expenses: [
      { id: L.uid('exp'), at: daysAgo(1), label: 'إيجار المحل (جزء شهري)', amount: 1500 },
      { id: L.uid('exp'), at: daysAgo(3), label: 'كهرباء ونت', amount: 350 },
      { id: L.uid('exp'), at: daysAgo(5), label: 'مواصلات جلب قطع', amount: 120 },
    ],
  };
}

let db;
try { db = JSON.parse(localStorage.getItem(DB_KEY)) || seed(); } catch { db = seed(); }
const save = () => { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { toast('مساحة التخزين المحلية مليانة — صدّر نسخة احتياطية وامسح صور قديمة'); } };
save();
let currentUserId = localStorage.getItem(USER_KEY) || 'u_owner';
const me = () => db.users.find(u => u.id === currentUserId) || db.users[0];
const can = perm => ({ owner: ['all'], tech: ['jobs', 'intake', 'timer', 'lock'], cashier: ['jobs', 'intake', 'pos'] }[me().role] || []).some(p => p === 'all' || p === perm);
const jobById = id => db.jobs.find(j => j.id === id);
const techName = id => (db.users.find(u => u.id === id) || {}).name || 'غير مُسند';

let view = 'home', jobsMode = 'kanban', jobsFilter = 'all', jobsQuery = '', sheet = null, cart = [], intakeStep = 1, draft = null, timerTick = null;

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------------- Lock-code encryption (محلي، بصراحة) ----------------
   AES-GCM بمفتاح جهاز محفوظ في نفس المتصفح. ده بيمنع ظهور الرقم كنص صريح
   في البيانات/النسخة الاحتياطية، لكنه مش حماية ضد حد ماسك الجهاز نفسه.
   الحماية الحقيقية: الرقم بيتمسح نهائيًا لحظة التسليم. */
async function deviceKey() {
  let jwk = localStorage.getItem(KEY_KEY);
  if (jwk) return crypto.subtle.importKey('jwk', JSON.parse(jwk), 'AES-GCM', true, ['encrypt', 'decrypt']);
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  localStorage.setItem(KEY_KEY, JSON.stringify(await crypto.subtle.exportKey('jwk', k)));
  return k;
}
async function encryptLock(plain) {
  if (!plain) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deviceKey(), new TextEncoder().encode(plain));
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
  return { iv: b64(iv), data: b64(data) };
}
async function decryptLock(cipher) {
  if (!cipher) return null;
  const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(cipher.iv) }, await deviceKey(), un(cipher.data));
  return new TextDecoder().decode(plain);
}

/* ---------------- Shell ---------------- */
const statusChip = j => { const s = L.statusOf(j.status); return `<span class="chip" style="color:${s.color}"><i></i>${s.label}</span>`; };
const forgottenChip = j => { const f = L.forgottenTier(j); return f ? `<span class="chip ${f.tier >= 30 ? 'danger' : 'warn'}">${icon('alert', 14)} ${f.label} (${f.days} يوم)</span>` : ''; };

function jobCard(j, compact = false) {
  const t = L.jobTotals(j);
  return `<article class="job" draggable="true" data-drag="${j.id}">
    <div class="top"><div><h3>${esc(j.brand)} ${esc(j.model)} — ${esc(j.customerName)}</h3>
    <p class="meta">${esc(j.issue)} · ${techName(j.techId)} · من ${fmtDate(j.createdAt)}${j.priority === 'urgent' ? ' · <b style="color:var(--danger)">مستعجل</b>' : ''}</p></div>
    <span class="code ltr">${j.code}</span></div>
    <div class="foot">${statusChip(j)}${forgottenChip(j)}
      <span class="num"><b>${L.money(t.total)}</b>${t.remaining ? ` · باقي <b style="color:var(--danger)">${L.money(t.remaining)}</b>` : ''}</span></div>
    ${compact ? `<div class="move-row">
      <button data-action="move" data-id="${j.id}" data-dir="-1" aria-label="رجوع مرحلة">‹ السابق</button>
      <button data-action="open-job" data-id="${j.id}">التفاصيل</button>
      <button class="next" data-action="move" data-id="${j.id}" data-dir="1">التالي ›</button></div>`
    : `<div class="move-row"><button data-action="open-job" data-id="${j.id}">فتح التذكرة</button>
      <a class="btn small wa" style="flex:1" target="_blank" rel="noopener" href="${L.waLink(j.phone, L.waTemplate(j.status === 'ready' ? 'ready' : 'received', j, db.shop.name))}">واتساب</a></div>`}
  </article>`;
}

function shell(content) {
  const nav = [['home', 'الرئيسية', 'home'], ['jobs', 'الشغل', 'wrench'], ['intake', 'استلام', 'plus'], ['pos', 'البيع', 'cart'], ['more', 'المزيد', 'dots']];
  return `<header class="topbar"><div class="logo">${logoSVG}</div>
    <div class="brand"><h1>صَلِّحها</h1><p>${esc(db.shop.name)} · ورشتك في جيبك</p></div>
    <button class="userchip" data-action="switch-user" aria-label="تبديل المستخدم"><span class="dot"></span><span>${esc(me().name.split('—')[0].trim())}</span></button></header>
  <main id="main">${content}</main>
  <nav class="bottomnav" aria-label="التنقل الرئيسي">${nav.map(([v, label, ic]) =>
    v === 'intake'
      ? `<button class="fab" data-action="nav" data-view="intake" aria-label="استلام جهاز جديد">${icon(ic)}<span>${label}</span></button>`
      : `<button data-action="nav" data-view="${v}" ${view === v ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></button>`).join('')}
  </nav>${sheet || ''}`;
}

/* ---------------- Dashboard ---------------- */
function vHome() {
  const open = db.jobs.filter(j => L.OPEN_STATUSES.includes(j.status));
  const ready = db.jobs.filter(j => j.status === 'ready');
  const forgotten = db.jobs.map(j => ({ j, f: L.forgottenTier(j) })).filter(x => x.f).sort((a, b) => b.f.days - a.f.days);
  const low = db.inventory.filter(L.isLowStock);
  const todaySales = db.sales.filter(s => L.daysBetween(s.at, new Date()) === 0).reduce((s, x) => s + x.total, 0);
  const due = open.reduce((s, j) => s + L.jobTotals(j).remaining, 0);
  const p = L.trueProfit(db);
  const urgent = open.filter(j => j.priority === 'urgent');
  return `
  <section class="hero"><p class="k">أجهزة شغالة في الورشة دلوقتي</p>
    <p class="big num">${open.length} جهاز</p>
    <div class="row"><span class="pill">${ready.length} جاهز للاستلام</span>
    <span class="pill">${forgotten.length} منسي محتاج متابعة</span>
    ${urgent.length ? `<span class="pill">${urgent.length} مستعجل</span>` : ''}</div></section>

  <div class="quick" role="group" aria-label="إجراءات سريعة">
    <button data-action="nav" data-view="intake">${icon('plus')}استلام جهاز</button>
    <button data-action="nav" data-view="jobs">${icon('wrench')}لوحة الشغل</button>
    <button data-action="nav" data-view="pos">${icon('cart')}بيع إكسسوار</button>
    <button data-action="goto" data-view="more" data-sub="inventory">${icon('box')}المخزون</button>
  </div>

  <div class="grid kpis">
    <div class="card kpi"><p class="k">${icon('wallet', 17)} مبيعات النهارده (إكسسوار)</p><p class="v num">${L.money(todaySales)}</p><p class="s">من نقطة البيع</p></div>
    <div class="card kpi ${due ? 'alert' : ''}"><p class="k">${icon('clock', 17)} فلوس لسه برّه</p><p class="v num">${L.money(due)}</p><p class="s">متبقي على أجهزة مفتوحة</p></div>
    ${can('reports') ? `<div class="card kpi"><p class="k">${icon('chart', 17)} الربح الحقيقي</p><p class="v num" style="color:${p.profit >= 0 ? 'var(--ok)' : 'var(--danger)'}">${L.money(p.profit)}</p><p class="s">بعد القطع والمصروفات</p></div>` : ''}
    <div class="card kpi ${low.length ? 'alert' : ''}"><p class="k">${icon('box', 17)} مخزون بيخلص</p><p class="v num">${low.length} صنف</p><p class="s">${low.slice(0, 2).map(i => esc(i.name)).join('، ') || 'كله تمام'}</p></div>
  </div>

  ${forgotten.length ? `<div class="section-head"><h2>أجهزة منسية — كلّم أصحابها</h2></div>
    ${forgotten.map(({ j }) => jobCard(j)).join('')}` : ''}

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
      <input id="q" type="search" placeholder="ابحث بالاسم، التليفون، الموديل، أو الكود…" value="${esc(jobsQuery)}" data-search></div>
    <div class="seg" role="group" aria-label="طريقة العرض">
      <button data-action="jobs-mode" data-mode="kanban" aria-pressed="${jobsMode === 'kanban'}">لوحة</button>
      <button data-action="jobs-mode" data-mode="list" aria-pressed="${jobsMode === 'list'}">قائمة</button></div>
  </div>
  ${jobsMode === 'kanban'
    ? `<div class="kanban">${cols.map(s => {
        const items = db.jobs.filter(j => j.status === s.id && match(j));
        return `<section class="kcol" data-drop="${s.id}" aria-label="${s.label}">
          <h3><span><span style="color:${s.color}">●</span> ${s.label}</span><span class="count num">${items.length}</span></h3>
          ${items.map(j => jobCard(j, true)).join('') || '<p style="color:var(--muted);text-align:center;padding:18px 6px">فاضي</p>'}
        </section>`; }).join('')}</div>`
    : `<div class="filterchips">${[['all', 'الكل'], ...L.STATUSES.map(s => [s.id, s.short])].map(([id, label]) =>
        `<button data-action="jobs-filter" data-f="${id}" aria-pressed="${jobsFilter === id}">${label}</button>`).join('')}</div>
       ${list.map(j => jobCard(j)).join('') || '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة بحث تانية أو غيّر الفلتر.</div>'}`}`;
}

function setStatus(j, status, note) {
  const from = L.statusOf(j.status).label;
  j.status = status;
  if (status === 'ready') j.readyAt = nowISO();
  if (status === 'delivered') {
    j.deliveredAt = nowISO();
    if (j.lockCipher) { j.lockCipher = null; j.history.push({ at: nowISO(), text: 'اتمسح رمز قفل الجهاز نهائيًا عند التسليم' }); }
    stopTimer(j);
  }
  j.history.push({ at: nowISO(), text: note || `الحالة: ${from} ← ${L.statusOf(status).label}` });
  save();
}
function moveJob(id, dir) {
  const j = jobById(id); if (!j) return;
  const flow = L.STATUSES.map(s => s.id).filter(x => x !== 'cancelled');
  const i = flow.indexOf(j.status), n = flow[i + dir];
  if (!n) { toast(dir > 0 ? 'دي آخر مرحلة' : 'دي أول مرحلة'); return; }
  if (n === 'delivered' && L.jobTotals(j).remaining > 0 && !confirm(`لسه باقي ${L.money(L.jobTotals(j).remaining)} على العميل. تسلّم برضه؟`)) return;
  setStatus(j, n); toast(`${j.code}: ${L.statusOf(n).label}`); render();
}
function stopTimer(j) { if (j.timerStartedAt) { j.timerSec += Math.floor((Date.now() - j.timerStartedAt) / 1000); j.timerStartedAt = null; } }
const liveTimer = j => j.timerSec + (j.timerStartedAt ? Math.floor((Date.now() - j.timerStartedAt) / 1000) : 0);

/* ---------------- Intake (استلام في دقيقتين) ---------------- */
function newDraft() {
  return { customerName: '', phone: '', brand: '', model: '', imei: '', issue: '', accessories: 'بدون إكسسوار', lock: '', priority: 'normal', techId: me().id, paid: '', checklist: {}, photos: [], signature: null, conditionNotes: '' };
}
function vIntake() {
  if (!draft) draft = newDraft();
  const d = draft, step = intakeStep;
  const stepsBar = `<ol class="steps">${['العميل والجهاز', 'الفحص والصور', 'التوقيع والتسليم'].map((s, i) =>
    `<li class="${step === i + 1 ? 'on' : ''}" ${step === i + 1 ? 'aria-current="step"' : ''}>${i + 1}. ${s}</li>`).join('')}</ol>`;
  let body = '';
  if (step === 1) body = `<div class="cols">
    <div class="field"><label for="f-name">اسم العميل *</label><input id="f-name" type="text" autocomplete="name" value="${esc(d.customerName)}" data-draft="customerName" placeholder="مثال: أحمد سمير"></div>
    <div class="field"><label for="f-phone">رقم الموبايل (واتساب) *</label><input id="f-phone" type="tel" inputmode="tel" dir="ltr" style="text-align:end" value="${esc(d.phone)}" data-draft="phone" placeholder="01xxxxxxxxx">
      <p class="hint" id="phone-hint">${d.phone && !L.isValidPhoneEG(d.phone) ? '⚠️ الرقم شكله مش مصري صحيح — راجعه' : 'هنبعت عليه حالة الجهاز وعرض السعر'}</p></div>
    <div class="field"><label for="f-brand">الشركة</label><input id="f-brand" type="text" list="brands" value="${esc(d.brand)}" data-draft="brand" placeholder="iPhone / Samsung…">
      <datalist id="brands"><option>iPhone</option><option>Samsung</option><option>Xiaomi</option><option>Oppo</option><option>Realme</option><option>Honor</option><option>Vivo</option><option>Huawei</option><option>Infinix</option></datalist></div>
    <div class="field"><label for="f-model">الموديل *</label><input id="f-model" type="text" value="${esc(d.model)}" data-draft="model" placeholder="11 / A52 / Note 11"></div>
    <div class="field"><label for="f-imei">IMEI / سيريال (اختياري)</label><input id="f-imei" type="text" inputmode="numeric" dir="ltr" style="text-align:end" value="${esc(d.imei)}" data-draft="imei"></div>
    <div class="field"><label for="f-tech">الفني المسؤول</label><select id="f-tech" data-draft="techId">${db.users.filter(u => u.role !== 'cashier').map(u => `<option value="${u.id}" ${d.techId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div></div>
    <div class="field"><label for="f-issue">العطل زي ما العميل قاله *</label><textarea id="f-issue" data-draft="issue" placeholder="مثال: الشاشة مكسورة من وقعة، اللمس بيعلّق فوق">${esc(d.issue)}</textarea></div>
    <div class="cols"><div class="field"><label for="f-acc">إكسسوار مع الجهاز</label><input id="f-acc" type="text" value="${esc(d.accessories)}" data-draft="accessories"></div>
    <div class="field"><label for="f-pri">الأولوية</label><select id="f-pri" data-draft="priority"><option value="normal" ${d.priority === 'normal' ? 'selected' : ''}>عادية</option><option value="urgent" ${d.priority === 'urgent' ? 'selected' : ''}>مستعجل — العميل مستني</option></select></div></div>
    <button class="btn primary block" data-action="intake-next">التالي: الفحص والصور</button>`;
  if (step === 2) body = `
    <p class="notice info">علّم على اللي شغال فعلًا قدام العميل. اللي مش متعلّم = كان بايظ قبل الاستلام، وده بيحميك من الخلافات.</p>
    <div class="checkgrid">${L.CHECKLIST.map((c, i) => `<label class="checkitem"><input type="checkbox" data-check="${i}" ${d.checklist[i] ? 'checked' : ''}>${c}</label>`).join('')}</div>
    <div class="field"><label>صور حالة الجهاز (من موبايلك — معاينة محلية)</label>
      <div class="photos">${[0, 1, 2].map(i => `<label class="photo">${d.photos[i] ? `<img src="${d.photos[i]}" alt="صورة حالة الجهاز ${i + 1}">` : `${icon('phone', 26)}<span>${['وش الجهاز', 'ضهر الجهاز', 'العيب عن قرب'][i]}</span>`}
        <input type="file" accept="image/*" capture="environment" data-photo="${i}" aria-label="صورة ${i + 1}"></label>`).join('')}</div>
      <p class="hint">الصور بتتصغّر وبتتخزن على الجهاز ده بس. في النسخة الأونلاين هتترفع على تخزين سحابي.</p></div>
    <div class="field"><label for="f-cond">ملاحظات حالة إضافية</label><input id="f-cond" type="text" value="${esc(d.conditionNotes)}" data-draft="conditionNotes" placeholder="خدش في الضهر، جراب مع الجهاز…"></div>
    <div class="btnrow"><button class="btn" data-action="intake-back">رجوع</button><button class="btn primary" data-action="intake-next">التالي: التوقيع</button></div>`;
  if (step === 3) body = `
    <div class="field"><label for="f-lock">رمز قفل الجهاز (لو العميل وافق يسيبه)</label>
      <input id="f-lock" type="password" autocomplete="off" value="${esc(d.lock)}" data-draft="lock" placeholder="PIN أو نمط — اختياري">
      <p class="hint">بيتخزن مشفّر على الجهاز ده، مش بيظهر إلا برقمك السري، وبيتمسح نهائيًا لحظة تسليم الجهاز.</p></div>
    <div class="field"><label for="f-paid">عربون مدفوع دلوقتي (ج.م)</label><input id="f-paid" type="number" inputmode="numeric" min="0" value="${esc(d.paid)}" data-draft="paid" placeholder="0"></div>
    <div class="field"><label>توقيع العميل على الاستلام والشروط</label>
      <canvas class="sig" id="sig" width="640" height="340" aria-label="مساحة توقيع العميل"></canvas>
      <div class="btnrow" style="margin-top:8px"><button class="btn small" data-action="sig-clear">مسح التوقيع</button></div>
      <p class="hint">بالتوقيع العميل موافق إن الفحص ممكن يكشف أعطال إضافية، وإن مفيش إصلاح هيبدأ قبل موافقته على السعر، وإن الجهاز المنسي أكتر من 90 يوم بيتم التصرف فيه حسب سياسة المحل المعلنة.</p></div>
    <div class="btnrow"><button class="btn" data-action="intake-back">رجوع</button>
    <button class="btn primary" data-action="intake-submit">${icon('check', 20)} استلام وإنشاء تذكرة</button></div>`;
  return `<h2 class="view-title">استلام جهاز</h2><p class="view-sub">ثلاث خطوات سريعة — الهدف تخلص في دقيقتين والعميل واقف.</p>
    ${stepsBar}<form class="form" onsubmit="return false">${body}</form>`;
}

async function submitIntake() {
  const d = draft;
  const job = {
    id: L.uid('job'), code: L.trackingCode(), token: L.makeToken(),
    customerName: d.customerName.trim(), phone: d.phone.trim(), brand: d.brand.trim() || 'جهاز', model: d.model.trim(),
    imei: d.imei.trim(), issue: d.issue.trim(), accessories: d.accessories, conditionNotes: d.conditionNotes,
    checklist: { ...d.checklist }, photos: d.photos.filter(Boolean), signature: d.signature,
    lockCipher: await encryptLock(d.lock.trim()), status: 'received', techId: d.techId, priority: d.priority,
    parts: [], labor: 0, discount: 0, paid: Number(d.paid) || 0, quoteState: 'none', warrantyDays: 30,
    timerSec: 0, timerStartedAt: null, createdAt: nowISO(),
    history: [{ at: nowISO(), text: `تم استلام الجهاز بواسطة ${me().name}` }],
  };
  db.jobs.unshift(job); save(); draft = null; intakeStep = 1; view = 'jobs';
  openJobSheet(job.id, true); render();
  toast(`اتعملت تذكرة ${job.code}`);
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
  const t = L.jobTotals(j), w = L.warrantyState(j);
  const flow = L.STATUSES.filter(s => s.id !== 'cancelled');
  const checked = L.CHECKLIST.filter((_, i) => j.checklist?.[i]);
  const unchecked = L.CHECKLIST.filter((_, i) => !j.checklist?.[i]);
  sheet = `<div class="sheet-wrap" data-action="sheet-bg"><section class="sheet" role="dialog" aria-modal="true" aria-label="تفاصيل التذكرة ${j.code}">
    <div class="grab"></div>
    <div class="sheet-head"><div style="flex:1"><h2>${esc(j.brand)} ${esc(j.model)} — ${esc(j.customerName)}</h2>
      <p style="margin:4px 0 0">${statusChip(j)} ${forgottenChip(j)} <span class="code ltr">${j.code}</span></p></div>
      <button class="iconbtn" data-action="close-sheet" aria-label="إغلاق">✕</button></div>
    ${justCreated ? `<p class="notice ok">التذكرة جاهزة. ادي العميل الكود أو صوّر الـQR، وابعتله رسالة الاستلام واتساب.</p>` : ''}

    <div class="card" style="margin-bottom:12px"><dl class="kv">
      <dt>الموبايل</dt><dd class="ltr num">${esc(j.phone)}</dd>
      <dt>العطل</dt><dd>${esc(j.issue)}</dd>
      ${j.imei ? `<dt>IMEI</dt><dd class="ltr num">${esc(j.imei)}</dd>` : ''}
      <dt>الفني</dt><dd>${techName(j.techId)}</dd>
      <dt>الاستلام</dt><dd>${fmtDate(j.createdAt)}</dd>
      ${j.accessories ? `<dt>إكسسوار</dt><dd>${esc(j.accessories)}</dd>` : ''}
      ${j.conditionNotes ? `<dt>حالة الجهاز</dt><dd>${esc(j.conditionNotes)}</dd>` : ''}
      ${w ? `<dt>الضمان</dt><dd>${w.active ? `شغال — باقي ${w.daysLeft} يوم` : 'انتهى'} (لحد ${fmtDate(w.end)})</dd>` : ''}
    </dl>
    ${j.photos?.length ? `<div class="photos" style="margin-top:12px">${j.photos.map((p, i) => `<div class="photo"><img src="${p}" alt="صورة حالة الجهاز ${i + 1}"></div>`).join('')}</div>` : ''}
    ${checked.length || unchecked.length ? `<p style="margin:12px 0 0;font-size:.9rem"><b>فحص الاستلام:</b> شغال: ${checked.join('، ') || '—'}<br><span style="color:var(--danger)"><b>مش شغال/مش متأكد:</b> ${unchecked.join('، ') || '—'}</span></p>` : ''}
    ${j.signature ? `<p style="margin:10px 0 4px"><b>توقيع العميل:</b></p><img src="${j.signature}" alt="توقيع العميل" style="max-width:260px;background:#fff;border:1px solid var(--border);border-radius:12px">` : ''}
    </div>

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 10px">حالة الجهاز</h3>
      <div class="filterchips" style="margin:0">${flow.map(s => `<button data-action="set-status" data-id="${j.id}" data-status="${s.id}" aria-pressed="${j.status === s.id}">${s.short}</button>`).join('')}</div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:8px;flex-wrap:wrap">
        <span class="timer num" data-timer="${j.id}">${L.fmtDuration(liveTimer(j))}</span>
        <span style="color:var(--muted);font-size:.88rem">وقت شغل الفني</span>
        ${j.timerStartedAt
          ? `<button class="btn small danger" data-action="timer-stop" data-id="${j.id}">إيقاف المؤقّت</button>`
          : `<button class="btn small petrol" data-action="timer-start" data-id="${j.id}">${icon('clock', 17)} بدء الشغل</button>`}
      </div></div>

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 8px">التكلفة والموافقة</h3>
      ${j.parts.length ? j.parts.map((p, i) => `<div class="cartline"><span>${esc(p.name)} × ${p.qty}</span><span class="num">${L.money(p.price * p.qty)}
        <button class="linkbtn" data-action="remove-part" data-id="${j.id}" data-i="${i}" aria-label="حذف القطعة">حذف</button></span></div>`).join('') : '<p style="color:var(--muted);margin:0 0 8px">لسه مفيش قطع مضافة.</p>'}
      <div class="form" style="gap:10px;margin-top:10px">
        <div class="field"><label for="part-sel">إضافة قطعة من المخزون (بتتخصم من الكمية)</label>
          <select id="part-sel">${db.inventory.filter(i => i.qty > 0).map(i => `<option value="${i.id}">${esc(i.name)} — ${L.money(i.price)} (متاح ${i.qty})</option>`).join('') || '<option value="">المخزون فاضي</option>'}</select></div>
        <button class="btn small" data-action="add-part" data-id="${j.id}">إضافة القطعة</button>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
          <div class="field"><label for="labor">مصنعية</label><input id="labor" type="number" inputmode="numeric" min="0" value="${j.labor}"></div>
          <div class="field"><label for="paid">المدفوع</label><input id="paid" type="number" inputmode="numeric" min="0" value="${j.paid}"></div>
          <div class="field"><label for="discount">خصم</label><input id="discount" type="number" inputmode="numeric" min="0" value="${j.discount}"></div>
        </div>
        <button class="btn small petrol" data-action="save-money" data-id="${j.id}">حفظ المبالغ</button>
      </div>
      <dl class="kv" style="margin-top:12px">
        <dt>الإجمالي</dt><dd class="num">${L.money(t.total)}</dd>
        <dt>المتبقي</dt><dd class="num" style="color:${t.remaining ? 'var(--danger)' : 'var(--ok)'}">${L.money(t.remaining)}</dd>
        ${can('reports') ? `<dt>ربح التذكرة</dt><dd class="num">${L.money(t.profit)} <span style="color:var(--muted);font-weight:600">(بعد تكلفة القطع ${L.money(t.partsCost)})</span></dd>` : ''}
        <dt>حالة الموافقة</dt><dd>${{ none: 'لسه ما اتبعتش عرض سعر', pending: 'مستني رد العميل', approved: 'العميل وافق', declined: 'العميل رفض' }[j.quoteState]}</dd>
      </dl>
      <div class="btnrow" style="margin-top:12px">
        <button class="btn small" data-action="send-quote" data-id="${j.id}">إنشاء رابط موافقة</button>
        <button class="btn small" data-action="preview-portal" data-id="${j.id}">معاينة صفحة العميل</button>
      </div>
      <p class="hint" style="color:var(--muted);font-size:.82rem">رابط الموافقة فيه توكن عشوائي طويل. في النسخة المحلية دي المحاكاة على نفس الجهاز؛ أونلاين السيرفر هيتحقق من التوكن وميعاد انتهائه.</p>
    </div>

    <div class="qrbox" style="margin-bottom:12px"><canvas id="qr" width="228" height="228" aria-label="QR تتبع ${j.code}"></canvas>
      <p style="margin:8px 0 2px"><b>كود التتبع:</b> <span class="code ltr">${j.code}</span></p>
      <p style="margin:0;color:var(--muted);font-size:.85rem;word-break:break-all" dir="ltr">${esc(trackURL(j))}</p>
      <div class="btnrow" style="margin-top:12px"><button class="btn small" data-action="copy" data-text="${esc(trackURL(j))}">نسخ رابط التتبع</button>
      <button class="btn small" data-action="copy" data-text="${j.code}">نسخ الكود</button></div></div>

    <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 10px">رسائل واتساب جاهزة (إرسال يدوي)</h3>
      <div class="btnrow">${[['received', 'استلام'], ['quote', 'عرض سعر'], ['ready', 'جاهز'], ['forgotten', 'تذكير منسي']].map(([k, label]) =>
        `<a class="btn small wa" target="_blank" rel="noopener" href="${L.waLink(j.phone, L.waTemplate(k, j, db.shop.name))}">${label}</a>`).join('')}</div>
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
         <button class="btn primary block" style="margin-top:12px" data-action="checkout">إتمام البيع — ${L.money(total)}</button>`
      : '<p style="color:var(--muted);margin:0">السلة فاضية.</p>'}
  </div>
  ${db.sales.length ? `<div class="section-head"><h2>آخر المبيعات</h2></div>${db.sales.slice(0, 5).map(s =>
    `<div class="itemrow"><div class="grow"><h3>${s.items.map(i => `${esc(i.name)} ×${i.qty}`).join('، ')}</h3><p>${fmtDate(s.at)}</p></div><b class="num">${L.money(s.total)}</b></div>`).join('')}` : ''}`;
}

function vInventory() {
  const low = db.inventory.filter(L.isLowStock);
  return `<h2 class="view-title">المخزون</h2><p class="view-sub">قيمة المخزون بسعر التكلفة: <b class="num">${L.money(L.stockValue(db.inventory))}</b></p>
  ${low.length ? `<p class="notice warn">${icon('alert', 17)} <b>${low.length} صنف قرب يخلص:</b> ${low.map(i => `${esc(i.name)} (${i.qty})`).join('، ')}</p>` : ''}
  <div style="margin-top:14px">${db.inventory.map(i => `<div class="itemrow"><div class="grow">
      <h3>${esc(i.name)} ${L.isLowStock(i) ? '<span class="chip warn">منخفض</span>' : ''}</h3>
      <p>${i.cat} · تكلفة ${L.money(i.cost)} · بيع ${L.money(i.price)} · حد التنبيه ${i.minQty}</p></div>
    <div class="qtyctl"><button data-action="qty" data-id="${i.id}" data-d="-1" aria-label="إنقاص ${esc(i.name)}">−</button>
      <b class="num">${i.qty}</b><button data-action="qty" data-id="${i.id}" data-d="1" aria-label="زيادة ${esc(i.name)}">+</button></div></div>`).join('')}</div>
  <form class="form card" style="margin-top:16px" onsubmit="return false"><h3 style="margin:0">إضافة صنف جديد</h3>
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
  const warranties = db.jobs.map(j => ({ j, w: L.warrantyState(j) })).filter(x => x.w);
  return `<h2 class="view-title">التقارير</h2><p class="view-sub">الربح الحقيقي بعد تكلفة القطع والمصروفات — مش بس اللي دخل الكاش.</p>
  <section class="hero"><p class="k">الربح الحقيقي الكلي</p><p class="big num">${L.money(p.profit)}</p>
    <div class="row"><span class="pill">إيراد ${L.money(p.revenue)}</span><span class="pill">تكلفة قطع وبضاعة ${L.money(p.cogs)}</span><span class="pill">مصروفات ${L.money(p.expenses)}</span></div></section>
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">تفصيل الربح</h3><table>
    <tr><td>صيانة اتسلّمت (${p.delivered} جهاز)</td><td class="num">${L.money(p.repairRevenue)}</td></tr>
    <tr><td>بيع إكسسوار</td><td class="num">${L.money(p.posRevenue)}</td></tr>
    <tr><td>تكلفة قطع الصيانة</td><td class="num">− ${L.money(p.repairPartsCost)}</td></tr>
    <tr><td>تكلفة بضاعة مباعة</td><td class="num">− ${L.money(p.posCost)}</td></tr>
    <tr><td>مصروفات تشغيل</td><td class="num">− ${L.money(p.expenses)}</td></tr>
    <tr><th>الصافي</th><th class="num">${L.money(p.profit)}</th></tr></table></div>
  <div class="card" style="margin-top:12px"><h3 style="margin:0">إيراد آخر 7 أيام</h3>
    <div class="bars">${days.map(d => `<div class="bar ${d.today ? 'today' : ''}"><span class="num">${d.rev ? Math.round(d.rev) : ''}</span><i style="height:${Math.max(3, d.rev / max * 78)}%"></i><span>${d.label}</span></div>`).join('')}</div></div>
  <div class="section-head"><h2>أداء الفنيين</h2></div>
  ${techs.map(({ u, open, done, profit, mins }) => `<div class="itemrow"><div class="grow"><h3>${esc(u.name)}</h3>
    <p>مفتوح ${open} · اتسلّم ${done} · وقت شغل ${L.fmtDuration(mins)}</p></div><b class="num">${L.money(profit)}</b></div>`).join('')}
  <div class="section-head"><h2>المصروفات</h2></div>
  ${db.expenses.map(e => `<div class="itemrow"><div class="grow"><h3>${esc(e.label)}</h3><p>${fmtDate(e.at)}</p></div><b class="num">− ${L.money(e.amount)}</b></div>`).join('')}
  <form class="form card" style="margin-top:12px" onsubmit="return false"><h3 style="margin:0">إضافة مصروف</h3>
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px">
      <div class="field"><label for="ex-label">البند</label><input id="ex-label" type="text" placeholder="إيجار / كهرباء / مواصلات"></div>
      <div class="field"><label for="ex-amt">المبلغ</label><input id="ex-amt" type="number" inputmode="numeric" min="0"></div></div>
    <button class="btn petrol block" data-action="add-expense">حفظ المصروف</button></form>
  <div class="section-head"><h2>الضمانات</h2></div>
  ${warranties.length ? warranties.map(({ j, w }) => `<div class="itemrow"><div class="grow"><h3>${esc(j.brand)} ${esc(j.model)} — ${esc(j.customerName)}</h3>
    <p>${j.code} · ${w.active ? `ضمان شغال، باقي ${w.daysLeft} يوم` : 'الضمان انتهى'}</p></div>
    <span class="chip ${w.active ? 'ok' : 'danger'}">${w.active ? 'شغال' : 'منتهي'}</span></div>`).join('')
    : '<div class="empty"><b>مفيش ضمانات لسه</b>بتظهر هنا بعد تسليم أي جهاز.</div>'}`;
}

/* ---------------- More / settings ---------------- */
let moreSub = null;
function vMore() {
  if (moreSub === 'inventory') return vInventory();
  if (moreSub === 'reports') return vReports();
  return `<h2 class="view-title">المزيد</h2><p class="view-sub">المخزون والتقارير والنسخ الاحتياطي وإعدادات الورشة.</p>
  <div class="menu-list">
    <button data-action="goto" data-view="more" data-sub="inventory">${icon('box')}<span>المخزون<small>${db.inventory.filter(L.isLowStock).length} صنف منخفض · قيمة ${L.money(L.stockValue(db.inventory))}</small></span></button>
    <button data-action="goto" data-view="more" data-sub="reports">${icon('chart')}<span>التقارير والربح الحقيقي<small>${can('reports') ? 'صافي ' + L.money(L.trueProfit(db).profit) : 'للمالك بس'}</small></span></button>
    <button data-action="switch-user">${icon('users')}<span>تبديل المستخدم<small>الحالي: ${esc(me().name)} — الدخول برقم سري PIN</small></span></button>
  </div>
  <div class="card" style="margin-top:16px"><h3 style="margin:0 0 6px">المستخدمون والأدوار (تجريبي)</h3>
    <table><tr><th>الاسم</th><th>الدور</th><th>PIN التجريبي</th></tr>
    ${db.users.map(u => `<tr><td>${esc(u.name)}</td><td>${{ owner: 'مالك — كل حاجة', tech: 'فني — شغل ومؤقّت ورمز قفل', cashier: 'كاشير — بيع واستلام' }[u.role]}</td><td class="num ltr">${u.pin}</td></tr>`).join('')}</table>
    <p style="color:var(--muted);font-size:.85rem;margin:8px 0 0">الـPIN هنا قفل شاشة تجريبي على جهاز واحد، مش نظام صلاحيات حقيقي. أونلاين كل مستخدم هيبقى له حساب وكلمة سر على السيرفر.</p></div>
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 10px">النسخة الاحتياطية</h3>
    <div class="btnrow"><button class="btn petrol" data-action="export">${icon('backup', 19)} تصدير نسخة</button>
    <label class="btn" style="position:relative">استيراد نسخة<input type="file" accept="application/json" data-import style="position:absolute;inset:0;opacity:0;cursor:pointer" aria-label="استيراد نسخة احتياطية"></label></div>
    <p style="color:var(--muted);font-size:.85rem">البيانات عايشة على الجهاز ده (localStorage). صدّر نسخة كل فترة واحفظها برّه الجهاز. رمز قفل أي جهاز مش بيطلع في النسخة كنص صريح — بيطلع مشفّر ومش هيتفك غير على نفس الجهاز.</p>
    <button class="btn small danger" data-action="reset-demo">رجوع لبيانات تجريبية جديدة</button></div>
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">بيانات الورشة</h3>
    <form class="form" style="gap:10px" onsubmit="return false">
      <div class="field"><label for="shop-name">اسم الورشة (بيظهر في رسائل واتساب)</label><input id="shop-name" type="text" value="${esc(db.shop.name)}"></div>
      <button class="btn small petrol" data-action="save-shop">حفظ</button></form></div>
  <p class="notice info" style="margin-top:12px"><b>جاهز يبقى أونلاين:</b> كل البيانات في كائن واحد وكل تعديل بيعدي على نقطة حفظ واحدة، وكل تذكرة ليها توكن تتبع/موافقة. الخطوة الجاية عند الرفع: سيرفر + قاعدة بيانات + حسابات حقيقية + إشعارات — التفاصيل في ملف الشرح.</p>`;
}

/* ---------------- Customer portal (تتبع / موافقة) ---------------- */
function vPortal(job, mode) {
  if (!job) return `<div class="portal"><div class="empty"><b>الرابط مش صالح</b>اتأكد إنك فتحت الرابط زي ما وصلك من الورشة بالظبط.</div></div>`;
  const t = L.jobTotals(job);
  const flow = ['received', 'diagnosing', 'waiting_approval', 'repairing', 'ready', 'delivered'];
  const idx = Math.max(0, flow.indexOf(job.status === 'waiting_parts' ? 'repairing' : job.status));
  return `<div class="portal">
    <section class="hero"><div class="logo" style="margin:0 auto 8px">${logoSVG}</div>
      <p class="k">${esc(db.shop.name)}</p><p class="big" style="font-size:1.5rem">${esc(job.brand)} ${esc(job.model)}</p>
      <p class="k">رقم التتبع <bdi class="ltr">${job.code}</bdi> · أهلاً ${esc(job.customerName)}</p></section>
    <div class="card" style="margin-top:14px"><h3 style="margin:0 0 12px">حالة جهازك: ${L.statusOf(job.status).label}</h3>
      <div class="progress" role="progressbar" aria-valuenow="${Math.round((idx + 1) / flow.length * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(idx + 1) / flow.length * 100}%"></i></div>
      <ol class="timeline" style="margin-top:16px">${flow.map((s, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><span class="tdot"></span><b>${L.statusOf(s).label}</b></li>`).join('')}</ol></div>
    <div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">التكلفة</h3>
      ${job.parts.map(p => `<div class="cartline"><span>${esc(p.name)}</span><span class="num">${L.money(p.price * p.qty)}</span></div>`).join('')}
      <div class="cartline"><span>مصنعية</span><span class="num">${L.money(job.labor)}</span></div>
      <div class="cartline" style="font-size:1.08rem"><span>الإجمالي</span><span class="num">${L.money(t.total)}</span></div>
      <div class="cartline"><span>المدفوع</span><span class="num">${L.money(t.paid)}</span></div>
      <div class="cartline"><span>المتبقي عند الاستلام</span><span class="num">${L.money(t.remaining)}</span></div>
      ${mode === 'approve' && job.quoteState === 'pending' ? `<div class="btnrow" style="margin-top:14px">
        <button class="btn primary" data-action="quote-decide" data-id="${job.id}" data-ok="1">موافق — ابدأوا الإصلاح</button>
        <button class="btn danger" data-action="quote-decide" data-id="${job.id}" data-ok="0">مش موافق</button></div>`
        : job.quoteState === 'approved' ? '<p class="notice ok" style="margin-top:12px">وافقت على التكلفة والإصلاح شغال.</p>'
        : job.quoteState === 'declined' ? '<p class="notice danger" style="margin-top:12px">رفضت عرض السعر — كلّم الورشة عشان تستلم جهازك.</p>' : ''}
    </div>
    <p style="text-align:center;color:var(--muted);font-size:.88rem">مواعيد الورشة: ${esc(db.shop.hours)}<br>صفحة العميل دي محاكاة محلية — أونلاين هتتفتح من أي موبايل بالرابط نفسه.</p>
  </div>`;
}

/* ---------------- PIN gate ---------------- */
let pinState = null; // {purpose, userId?, jobId?, entered}
function openPin(purpose, opts = {}) {
  pinState = { purpose, entered: '', ...opts };
  renderPin();
}
function renderPin() {
  const title = pinState.purpose === 'switch'
    ? `رقم ${esc((db.users.find(u => u.id === pinState.userId) || {}).name || '')} السري`
    : 'اكتب رقمك السري عشان يظهر رمز القفل';
  sheet = `<div class="sheet-wrap"><section class="sheet" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="grab"></div><div class="sheet-head"><h2>${title}</h2>
    <button class="iconbtn" data-action="close-sheet" aria-label="إغلاق">✕</button></div>
    ${pinState.purpose === 'switch' ? `<div class="filterchips">${db.users.map(u =>
      `<button data-action="pin-user" data-id="${u.id}" aria-pressed="${pinState.userId === u.id}">${esc(u.name)}</button>`).join('')}</div>` : ''}
    <div class="pindots" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${pinState.entered.length > i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'مسح', 0, '⌫'].map(k =>
      `<button data-action="pin-key" data-k="${k}" aria-label="${k}">${k}</button>`).join('')}</div>
    <p style="text-align:center;color:var(--muted);font-size:.86rem">أرقام تجريبية: المالك 1234 · الفني 2222 · الكاشير 3333</p>
  </section></div>`;
  render(true);
}
async function pinDone() {
  const { purpose, entered, userId, jobId } = pinState;
  if (purpose === 'switch') {
    const u = db.users.find(x => x.id === userId);
    if (u && u.pin === entered) { currentUserId = u.id; localStorage.setItem(USER_KEY, u.id); sheet = null; pinState = null; toast(`أهلاً ${u.name}`); render(); }
    else { pinState.entered = ''; toast('الرقم السري غلط'); renderPin(); }
  } else if (purpose === 'reveal') {
    if (me().pin !== entered) { pinState.entered = ''; toast('الرقم السري غلط'); renderPin(); return; }
    const j = jobById(jobId); sheet = null; pinState = null; openJobSheet(jobId); render();
    try {
      const plain = await decryptLock(j.lockCipher);
      const out = document.querySelector('[data-lock-out]');
      if (out) { out.innerHTML = `<p class="notice info" style="margin-top:10px">رمز القفل: <b class="ltr num" style="font-size:1.2rem">${esc(plain)}</b><br>هيختفي لوحده بعد 20 ثانية.</p>`;
        setTimeout(() => { out.innerHTML = ''; }, 20000); }
    } catch { toast('مش قادر أفك تشفير الرمز على الجهاز ده'); }
  }
}

/* ---------------- Render ---------------- */
function render(keepSheet = false) {
  const hash = location.hash.match(/^#(track|approve)\/([a-f0-9]+)$/);
  if (hash) {
    const job = db.jobs.find(j => j.token === hash[2]);
    $('#app').innerHTML = vPortal(job, hash[1]) + (sheet || '');
    return;
  }
  const views = { home: vHome, jobs: vJobs, intake: vIntake, pos: vPOS, more: vMore };
  $('#app').innerHTML = shell((views[view] || vHome)());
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
}

/* ---------------- Events ---------------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const a = el.dataset.action, id = el.dataset.id;
  const job = id ? jobById(id) : null;
  switch (a) {
    case 'nav': view = el.dataset.view; moreSub = null; sheet = null; render(); window.scrollTo(0, 0); break;
    case 'goto': view = el.dataset.view; moreSub = el.dataset.sub || null; render(); window.scrollTo(0, 0); break;
    case 'jobs-mode': jobsMode = el.dataset.mode; render(); break;
    case 'jobs-filter': jobsFilter = el.dataset.f; render(); break;
    case 'open-job': openJobSheet(id); render(); break;
    case 'close-sheet': sheet = null; pinState = null; render(); break;
    case 'sheet-bg': if (e.target === el) { sheet = null; render(); } break;
    case 'move': moveJob(id, Number(el.dataset.dir)); break;
    case 'set-status': {
      const st = el.dataset.status;
      if (st === 'delivered' && L.jobTotals(job).remaining > 0 && !confirm(`لسه باقي ${L.money(L.jobTotals(job).remaining)}. تسلّم برضه؟`)) break;
      setStatus(job, st); openJobSheet(id); render(); toast(L.statusOf(st).label); break; }
    case 'deliver': setStatus(job, 'delivered', 'تم تسليم الجهاز للعميل'); openJobSheet(id); render(); toast('اتسلّم — ورمز القفل اتمسح'); break;
    case 'timer-start': job.timerStartedAt = Date.now(); job.history.push({ at: nowISO(), text: `بدأ الشغل (${me().name})` }); save(); openJobSheet(id); render(); break;
    case 'timer-stop': stopTimer(job); job.history.push({ at: nowISO(), text: `وقف الشغل — إجمالي ${L.fmtDuration(job.timerSec)}` }); save(); openJobSheet(id); render(); break;
    case 'add-part': {
      const item = db.inventory.find(i => i.id === $('#part-sel').value);
      if (!item || item.qty <= 0) { toast('اختار قطعة متاحة'); break; }
      item.qty--; job.parts.push({ itemId: item.id, name: item.name, cost: item.cost, price: item.price, qty: 1 });
      job.history.push({ at: nowISO(), text: `اتضافت قطعة: ${item.name}` }); save(); openJobSheet(id); render(); break; }
    case 'remove-part': {
      const [p] = job.parts.splice(Number(el.dataset.i), 1);
      const item = db.inventory.find(i => i.id === p.itemId); if (item) item.qty += p.qty;
      save(); openJobSheet(id); render(); break; }
    case 'save-money':
      job.labor = Number($('#labor').value) || 0; job.paid = Number($('#paid').value) || 0; job.discount = Number($('#discount').value) || 0;
      save(); openJobSheet(id); render(); toast('اتحفظت المبالغ'); break;
    case 'send-quote':
      job.quoteState = 'pending'; job.token = L.makeToken();
      if (job.status === 'diagnosing' || job.status === 'received') setStatus(job, 'waiting_approval', 'اتبعت عرض سعر للعميل');
      job.history.push({ at: nowISO(), text: 'اتعمل رابط موافقة على السعر (توكن جديد)' }); save();
      try { await navigator.clipboard.writeText(approveURL(job)); toast('رابط الموافقة اتنسخ — ابعته واتساب للعميل'); }
      catch { toast('الرابط: ' + approveURL(job)); }
      openJobSheet(id); render(); break;
    case 'preview-portal': sheet = null; location.hash = '#approve/' + job.token; break;
    case 'quote-decide': {
      const ok = el.dataset.ok === '1';
      job.quoteState = ok ? 'approved' : 'declined';
      job.history.push({ at: nowISO(), text: ok ? 'العميل وافق على عرض السعر' : 'العميل رفض عرض السعر' });
      if (ok && job.status === 'waiting_approval') job.status = 'repairing';
      save(); render(); toast(ok ? 'تمام، هنبدأ الإصلاح' : 'اتسجل الرفض'); break; }
    case 'copy': try { await navigator.clipboard.writeText(el.dataset.text); toast('اتنسخ'); } catch { toast(el.dataset.text); } break;
    case 'reveal-lock': openPin('reveal', { jobId: id }); break;
    case 'wipe-lock': if (confirm('مسح رمز قفل الجهاز نهائيًا؟')) { job.lockCipher = null; job.history.push({ at: nowISO(), text: 'اتمسح رمز القفل يدويًا' }); save(); openJobSheet(id); render(); } break;
    case 'warranty-claim': {
      const claim = { ...structuredClone(job), id: L.uid('job'), code: L.trackingCode(), token: L.makeToken(), status: 'received',
        issue: `مطالبة ضمان على: ${job.issue}`, parts: [], labor: 0, paid: 0, discount: 0, quoteState: 'approved',
        lockCipher: null, signature: null, photos: [], timerSec: 0, timerStartedAt: null, createdAt: nowISO(), readyAt: null, deliveredAt: null,
        history: [{ at: nowISO(), text: `مطالبة ضمان مرتبطة بالتذكرة ${job.code}` }] };
      db.jobs.unshift(claim); save(); openJobSheet(claim.id); render(); toast('اتفتحت مطالبة ضمان ' + claim.code); break; }
    case 'delete-job': if (confirm(`حذف تذكرة ${job.code} نهائيًا؟`)) { db.jobs = db.jobs.filter(j => j.id !== id); save(); sheet = null; render(); } break;
    case 'intake-next':
      if (intakeStep === 1) {
        if (!draft.customerName.trim() || !draft.model.trim() || !draft.issue.trim()) { toast('كمّل اسم العميل والموديل والعطل'); break; }
        if (!L.isValidPhoneEG(draft.phone)) { toast('رقم الموبايل مش صحيح'); break; }
      }
      intakeStep = Math.min(3, intakeStep + 1); render(); window.scrollTo(0, 0); break;
    case 'intake-back': intakeStep = Math.max(1, intakeStep - 1); render(); break;
    case 'sig-clear': draft.signature = null; render(); break;
    case 'intake-submit': await submitIntake(); break;
    case 'cart-add': {
      const item = db.inventory.find(i => i.id === id);
      const line = cart.find(c => c.itemId === id);
      if (line) { if (line.qty >= item.qty) { toast('دي كل الكمية المتاحة'); break; } line.qty++; }
      else cart.push({ itemId: id, name: item.name, cost: item.cost, price: item.price, qty: 1 });
      render(); break; }
    case 'cart-remove': cart.splice(Number(el.dataset.i), 1); render(); break;
    case 'checkout': {
      cart.forEach(c => { const item = db.inventory.find(i => i.id === c.itemId); if (item) item.qty -= c.qty; });
      db.sales.unshift({ id: L.uid('sale'), at: nowISO(), items: cart, total: cart.reduce((s, c) => s + c.price * c.qty, 0) });
      cart = []; save(); render(); toast('اتسجل البيع واتخصم من المخزون'); break; }
    case 'qty': { const item = db.inventory.find(i => i.id === id); item.qty = Math.max(0, item.qty + Number(el.dataset.d)); save(); render(); break; }
    case 'add-item': {
      const name = $('#ni-name').value.trim(); if (!name) { toast('اكتب اسم الصنف'); break; }
      db.inventory.push({ id: L.uid('inv'), name, cat: $('#ni-cat').value, qty: Number($('#ni-qty').value) || 0,
        cost: Number($('#ni-cost').value) || 0, price: Number($('#ni-price').value) || 0, minQty: 2 });
      save(); render(); toast('اتضاف للمخزون'); break; }
    case 'add-expense': {
      const label = $('#ex-label').value.trim(), amount = Number($('#ex-amt').value) || 0;
      if (!label || !amount) { toast('اكتب البند والمبلغ'); break; }
      db.expenses.unshift({ id: L.uid('exp'), at: nowISO(), label, amount }); save(); render(); toast('اتسجل المصروف'); break; }
    case 'save-shop': db.shop.name = $('#shop-name').value.trim() || db.shop.name; save(); render(); toast('اتحفظ'); break;
    case 'switch-user': openPin('switch', { userId: currentUserId }); break;
    case 'pin-user': pinState.userId = id; pinState.entered = ''; renderPin(); break;
    case 'pin-key': {
      const k = el.dataset.k;
      if (k === 'مسح') pinState.entered = '';
      else if (k === '⌫') pinState.entered = pinState.entered.slice(0, -1);
      else if (pinState.entered.length < 4) pinState.entered += k;
      if (pinState.entered.length === 4) await pinDone(); else renderPin();
      break; }
    case 'export': {
      const blob = new Blob([JSON.stringify({ app: 'salihha', version: 1, exportedAt: nowISO(), data: db }, null, 2)], { type: 'application/json' });
      const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(blob);
      aEl.download = `salihha-backup-${new Date().toISOString().slice(0, 10)}.json`; aEl.click();
      URL.revokeObjectURL(aEl.href); toast('نزلت النسخة الاحتياطية'); break; }
    case 'reset-demo': if (confirm('هنمسح البيانات الحالية ونرجع لبيانات تجريبية. متأكد؟')) { db = seed(); cart = []; save(); sheet = null; view = 'home'; moreSub = null; render(); } break;
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.search !== undefined && el.hasAttribute('data-search')) { jobsQuery = el.value; const pos = el.selectionStart; render(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); }
  if (el.dataset.draft && draft) draft[el.dataset.draft] = el.value;
  if (el.dataset.check !== undefined && draft) draft.checklist[el.dataset.check] = el.checked;
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.photo !== undefined && el.files?.[0]) {
    const img = new Image();
    img.onload = () => { // تصغير الصورة قبل التخزين المحلي
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * scale; c.height = img.height * scale;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      draft.photos[Number(el.dataset.photo)] = c.toDataURL('image/jpeg', 0.72);
      URL.revokeObjectURL(img.src); render();
    };
    img.src = URL.createObjectURL(el.files[0]);
  }
  if (el.hasAttribute('data-import') && el.files?.[0]) {
    el.files[0].text().then(txt => {
      try {
        const obj = JSON.parse(txt), v = L.validateBackup(obj);
        if (!v.ok) { toast(v.error); return; }
        if (!confirm(`استيراد نسخة فيها ${v.jobs} تذكرة و${v.items} صنف؟ البيانات الحالية هتتستبدل.`)) return;
        db = obj.data; save(); render(); toast('اتستوردت النسخة بنجاح');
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
  if (j && j.status !== col.dataset.drop) { setStatus(j, col.dataset.drop); render(); }
});
window.addEventListener('hashchange', () => { sheet = null; render(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) { sheet = null; pinState = null; render(); } });

render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
