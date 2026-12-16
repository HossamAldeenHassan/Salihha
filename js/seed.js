// صَلِّحها — بيانات تجريبية أول مرة فقط
import * as L from './logic.js';
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };

/* ---------------- Seed demo data (تواريخ نسبية عشان التنبيهات تشتغل دايمًا) ---------------- */
export function seed() {
  const users = [
    { id: 'u_owner', name: 'حسام (المالك)', role: 'owner', pinMustSet: true },
    { id: 'u_tech', name: 'كريم — فني', role: 'tech', pinMustSet: true },
    { id: 'u_cash', name: 'سارة — كاشير', role: 'cashier', pinMustSet: true },
  ];
  const inv = [
    ['شاشة iPhone 11 أصلية', 'قطع غيار', 1450, 2100, 4, 2], ['شاشة Samsung A52', 'قطع غيار', 980, 1500, 1, 2],
    ['بطارية iPhone 12', 'قطع غيار', 620, 950, 6, 2], ['بطارية Xiaomi Note 11', 'قطع غيار', 340, 550, 0, 2],
    ['سوکت شحن Type-C', 'قطع غيار', 85, 200, 14, 4], ['جراب سيليكون شفاف', 'إكسسوار', 45, 120, 32, 8],
    ['سكرينة زجاج 9H', 'إكسسوار', 30, 90, 48, 10], ['شاحن سريع 25W', 'إكسسوار', 160, 320, 9, 4],
    ['كابل Type-C مضفّر', 'إكسسوار', 55, 130, 3, 6], ['سماعة بلوتوث', 'إكسسوار', 280, 520, 5, 2],
  ].map(([name, cat, cost, price, qty, minQty], i) => ({ id: 'inv' + i, name, cat, cost, price, qty, minQty }));
  const usedCodes = [];
  const mk = (o) => ({ id: L.uid('job'), code: (() => { const c = L.uniqueTrackingCode(usedCodes); usedCodes.push(c); return c; })(), token: L.makeToken(), checklist: {}, photos: [], signature: null, lockCipher: null, parts: [], labor: 0, discount: 0, paid: 0, quoteState: 'none', warrantyDays: 30, timerSec: 0, timerStartedAt: null, history: [], priority: 'normal', ...o });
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
