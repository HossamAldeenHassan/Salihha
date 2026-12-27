// صَلِّحها — بيانات تجريبية واقعية جاهزة للعرض والبيع (تواريخ نسبية للتنبيهات)
import * as L from './logic.js';
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };

export function seed() {
  const users = [
    { id: 'u_owner', name: 'حسام (المالك)', role: 'owner', pinMustSet: true, commissionPct: 0 },
    { id: 'u_tech', name: 'كريم — فني', role: 'tech', pinMustSet: true, commissionPct: 20 },
    { id: 'u_cash', name: 'سارة — كاشير', role: 'cashier', pinMustSet: true, commissionPct: 0 },
  ];
  const inv = [
    ['شاشة iPhone 11 أصلية', 'قطع غيار', 1450, 2100, 4, 2], ['شاشة Samsung A52', 'قطع غيار', 980, 1500, 1, 2],
    ['بطارية iPhone 12', 'قطع غيار', 620, 950, 6, 2], ['بطارية Xiaomi Note 11', 'قطع غيار', 340, 550, 0, 2],
    ['سوكيت شحن Type-C', 'قطع غيار', 85, 200, 14, 4], ['جراب سيليكون شفاف', 'إكسسوار', 45, 120, 32, 8],
    ['سكرينة زجاج 9H', 'إكسسوار', 30, 90, 48, 10], ['شاحن سريع 25W', 'إكسسوار', 160, 320, 9, 4],
    ['كابل Type-C مضفّر', 'إكسسوار', 55, 130, 3, 6], ['سماعة بلوتوث', 'إكسسوار', 280, 520, 5, 2],
  ].map(([name, cat, cost, price, qty, minQty], i) => ({ id: 'inv' + i, name, cat, cost, price, qty, minQty }));

  const usedCodes = [];
  const allOk = { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true, 10: true, 11: true };
  const screenBroken = { ...allOk, 0: false, 1: false };
  const allPostOk = Object.fromEntries(Object.keys(allOk).map(k => [k, 'ok']));
  const mk = (o) => {
    const code = L.uniqueTrackingCode(usedCodes);
    usedCodes.push(code);
    return {
      id: L.uid('job'), code, token: L.makeToken(),
      checklist: { ...allOk }, postChecklist: {}, photos: [], signature: null, lockCipher: null,
      parts: [], labor: 0, discount: 0, paid: 0, payMethod: 'cash', quoteState: 'none',
      warrantyDays: 30, timerSec: 0, timerStartedAt: null,
      internalNotes: '', customerNotes: '', history: [], priority: 'normal', ...o,
    };
  };

  const jobs = [
    mk({
      customerName: 'أحمد سمير', phone: '01000000000', brand: 'iPhone', model: '11', imei: '356982104451209',
      issue: 'الشاشة مكسورة واللمس بيعلّق فوق', faultType: 'تغيير شاشة', accessories: 'جراب شفاف',
      conditionNotes: 'خدش بسيط في الفريم الجانبي', checklist: screenBroken,
      status: 'repairing', techId: 'u_tech', createdAt: daysAgo(1),
      labor: 300, paid: 500, payMethod: 'instapay',
      parts: [{ itemId: 'inv0', name: 'شاشة iPhone 11 أصلية', cost: 1450, price: 2100, qty: 1 }],
      diagnosis: { note: 'الشاشة مكسورة واللمس تالف — تغيير شاشة أصلية', by: 'كريم — فني', at: daysAgo(1) },
      quoteState: 'approved', timerSec: 1320,
      internalNotes: 'العميل مستعجل؛ تم حجز شاشة فرز أول من المخزن واختبار True Tone',
      customerNotes: 'جهازك في مرحلة تركيب الشاشة النهائية وفحص الألوان.',
      history: [
        { at: daysAgo(1), text: 'تم استلام الجهاز ودفع عربون 500 ج.م إنستاباي' },
        { at: daysAgo(1), text: 'تم فحص البوردة وتحديد تغيير الشاشة' },
        { at: daysAgo(0), text: 'العميل وافق على عرض السعر وبدأ الإصلاح' },
      ],
    }),
    mk({
      customerName: 'منى خالد', phone: '01000000000', brand: 'Samsung', model: 'A52',
      issue: 'الجهاز بيفصل لوحده عند 30% بطارية', faultType: 'فحص بوردة وشحن', priority: 'urgent',
      status: 'diagnosing', techId: 'u_tech', createdAt: daysAgo(0),
      internalNotes: 'اختبار سحب الباور سبلاي — احتمال آيسي شحن أو بطارية',
      customerNotes: 'قيد الفحص الدقيق الآن وسنبلغك بالتكلفة قبل أي شغل.',
      history: [{ at: daysAgo(0), text: 'تم استلام الجهاز بحالة مستعجل' }, { at: daysAgo(0), text: 'بدأ الفني كريم الفحص' }],
    }),
    mk({
      customerName: 'عمر فاروق', phone: '01000000000', brand: 'Xiaomi', model: 'Note 11',
      issue: 'البطارية بتنفد بسرعة والشحن بطيء', faultType: 'تغيير بطارية',
      checklist: { ...allOk, 5: false, 9: false },
      status: 'waiting_approval', techId: 'u_owner', createdAt: daysAgo(2),
      labor: 150, parts: [{ itemId: 'inv3', name: 'بطارية Xiaomi Note 11', cost: 340, price: 550, qty: 1 }],
      diagnosis: { note: 'البطارية منتفخة والسوكيت سليم — تغيير بطارية', by: 'حسام (المالك)', at: daysAgo(1) },
      quoteState: 'pending',
      internalNotes: 'في انتظار رد العميل على الواتساب لطلب البطارية من المورد',
      customerNotes: 'تم تجهيز عرض السعر: بطارية جديدة + مصنعية، بانتظار موافقتك.',
      history: [{ at: daysAgo(2), text: 'تم الاستلام' }, { at: daysAgo(1), text: 'اتبعت عرض سعر 700 ج.م للعميل' }],
    }),
    mk({
      customerName: 'هبة محمود', phone: '01000000000', brand: 'iPhone', model: '12',
      issue: 'تغيير بطارية (صحة البطارية 71%)', faultType: 'تغيير بطارية', checklist: { ...allOk, 9: false },
      postChecklist: { ...allPostOk },
      status: 'ready', techId: 'u_tech', createdAt: daysAgo(11), readyAt: daysAgo(8),
      labor: 250, paid: 200, payMethod: 'wallet',
      parts: [{ itemId: 'inv2', name: 'بطارية iPhone 12', cost: 620, price: 950, qty: 1 }],
      diagnosis: { note: 'صحة البطارية 71% — تغيير بطارية ونقل بياناتها', by: 'كريم — فني', at: daysAgo(10) },
      quoteState: 'approved', timerSec: 2100,
      internalNotes: 'تم لحام الفلاتة ونقل البيانات؛ الجهاز جاهز على الرف رقم 3',
      customerNotes: 'جهازك جاهز للاستلام في أي وقت، ومختبر بعد الإصلاح.',
      history: [
        { at: daysAgo(11), text: 'تم الاستلام بعربون 200 ج.م محفظة' },
        { at: daysAgo(8), text: 'خلص الإصلاح وجاهز للاستلام' },
      ],
    }),
    mk({
      customerName: 'يوسف ناصر', phone: '01000000000', brand: 'Realme', model: 'C55',
      issue: 'سوكيت الشحن بايظ وبيفصل مع الكابل', faultType: 'سوكيت شحن', checklist: { ...allOk, 5: false },
      postChecklist: { ...allPostOk },
      status: 'ready', techId: 'u_owner', createdAt: daysAgo(20), readyAt: daysAgo(16),
      labor: 200, parts: [{ itemId: 'inv4', name: 'سوكيت شحن Type-C', cost: 85, price: 200, qty: 1 }],
      diagnosis: { note: 'سوكيت الشحن متآكل — تغيير فلاتة وسوكيت', by: 'حسام (المالك)', at: daysAgo(19) },
      quoteState: 'approved', timerSec: 960,
      customerNotes: 'تم تغيير فلاتة وسوكيت الشحن الأصلي — بانتظار حضورك للاستلام.',
      history: [{ at: daysAgo(20), text: 'تم الاستلام' }, { at: daysAgo(16), text: 'جاهز للاستلام' }],
    }),
    mk({
      customerName: 'كريم عادل', phone: '01000000000', brand: 'Oppo', model: 'A78',
      issue: 'السماعة الخارجية صوتها واطي', faultType: 'سماعة خارجية', checklist: { ...allOk, 4: false },
      postChecklist: { ...allPostOk },
      status: 'ready', techId: 'u_tech', createdAt: daysAgo(40), readyAt: daysAgo(33),
      labor: 180, paid: 180, payMethod: 'cash', diagnosis: { note: 'السماعة مسدودة وشبكتها تالفة — تنظيف وتغيير شبكة', by: 'كريم — فني', at: daysAgo(39) }, quoteState: 'approved', timerSec: 780,
      internalNotes: 'تم تذكير العميل مرتين — جهاز منسي أكتر من 30 يوم في الدرج الخاص',
      customerNotes: 'تم تنظيف وتركيب السماعة والصوت ممتاز — برجاء الاستلام.',
      history: [{ at: daysAgo(40), text: 'تم الاستلام' }, { at: daysAgo(33), text: 'جاهز للاستلام (منسي)' }],
    }),
    mk({
      customerName: 'نورهان سامي', phone: '01000000000', brand: 'iPhone', model: '11',
      issue: 'تغيير شاشة كاملة أصلية', faultType: 'تغيير شاشة', checklist: screenBroken,
      postChecklist: { ...allPostOk },
      status: 'delivered', techId: 'u_tech', createdAt: daysAgo(6), readyAt: daysAgo(4), deliveredAt: daysAgo(3),
      labor: 300, paid: 2400, payMethod: 'instapay',
      parts: [{ itemId: 'inv0', name: 'شاشة iPhone 11 أصلية', cost: 1450, price: 2100, qty: 1 }],
      diagnosis: { note: 'شاشة مكسورة ولمس تالف — تغيير شاشة كاملة', by: 'كريم — فني', at: daysAgo(5) },
      quoteState: 'approved', warrantyDays: 90, timerSec: 1800,
      internalNotes: 'تأكدنا من مسح رمز القفل تلقائيًا عند التسليم',
      customerNotes: 'معاك ضمان 90 يوم على الشاشة بشرط عدم الكسر أو السوائل.',
      rating: { stars: 5, comment: 'سرعة في التنفيذ والشاشة ممتازة وألوانها أصلية', at: daysAgo(2) },
      history: [
        { at: daysAgo(6), text: 'تم الاستلام' },
        { at: daysAgo(4), text: 'جاهز للاستلام' },
        { at: daysAgo(3), text: 'تم التسليم واستلام المبلغ إنستاباي' },
      ],
    }),
    mk({
      customerName: 'محمود رضا', phone: '01000000000', brand: 'Samsung', model: 'A32',
      issue: 'مش بيشحن نهائيًا', faultType: 'سوكيت شحن', checklist: { ...allOk, 5: false },
      postChecklist: { ...allPostOk },
      status: 'delivered', techId: 'u_owner', createdAt: daysAgo(3), readyAt: daysAgo(2), deliveredAt: daysAgo(1),
      labor: 200, paid: 300, payMethod: 'cash',
      parts: [{ itemId: 'inv4', name: 'سوكيت شحن Type-C', cost: 85, price: 200, qty: 1 }],
      diagnosis: { note: 'سوكيت الشحن فاصل — تغيير سوكيت واختبار شحن سريع', by: 'حسام (المالك)', at: daysAgo(2) },
      quoteState: 'approved', timerSec: 900,
      customerNotes: 'تم تغيير السوكيت واختبار الشحن السريع — ضمان 30 يوم.',
      rating: { stars: 5, comment: 'شغل نضيف ومحترم وسعر واضح من الأول', at: daysAgo(1) },
      history: [{ at: daysAgo(3), text: 'تم الاستلام' }, { at: daysAgo(1), text: 'تم التسليم للعميل' }],
    }),
    mk({
      customerName: 'دينا وليد', phone: '01000000000', brand: 'Honor', model: 'X8',
      issue: 'كاميرا خلفية مهزوزة وبتفصل الفوكس', faultType: 'كاميرا خلفية', promisedAt: daysAgo(1), checklist: { ...allOk, 3: false },
      status: 'waiting_parts', techId: 'u_tech', createdAt: daysAgo(4),
      labor: 250, diagnosis: { note: 'موديول الكاميرا الخلفية تالف — تغيير كاميرا أصلية', by: 'كريم — فني', at: daysAgo(3) }, quoteState: 'approved',
      internalNotes: 'تم طلب موديول كاميرا خلفية X8 من العطار — الوصول بكرة',
      customerNotes: 'وافقتِ على السعر وجارٍ استلام الكاميرا الأصلية للتركيب.',
      history: [{ at: daysAgo(4), text: 'تم الاستلام' }, { at: daysAgo(3), text: 'في انتظار وصول قطعة الغيار' }],
    }),
    mk({
      customerName: 'طارق حسن', phone: '01000000000', brand: 'iPhone', model: 'XR',
      issue: 'Face ID مش شغال بعد خبطة خفيفة', faultType: 'فحص بوردة وشحن', checklist: { ...allOk, 6: false, 10: false },
      status: 'received', techId: 'u_owner', createdAt: daysAgo(0),
      customerNotes: 'جهازك دخل الاستلام وبانتظار دور الفحص اليوم.',
      history: [{ at: daysAgo(0), text: 'تم استلام الجهاز' }],
    }),
  ];

  const sales = [
    { id: L.uid('sale'), at: daysAgo(0), payMethod: 'cash', items: [{ name: 'جراب سيليكون شفاف', cost: 45, price: 120, qty: 1 }, { name: 'سكرينة زجاج 9H', cost: 30, price: 90, qty: 1 }], total: 210 },
    { id: L.uid('sale'), at: daysAgo(0), payMethod: 'instapay', items: [{ name: 'سماعة بلوتوث', cost: 280, price: 520, qty: 1 }], total: 520 },
    { id: L.uid('sale'), at: daysAgo(1), payMethod: 'card', items: [{ name: 'شاحن سريع 25W', cost: 160, price: 320, qty: 1 }, { name: 'كابل Type-C مضفّر', cost: 55, price: 130, qty: 1 }], total: 450 },
    { id: L.uid('sale'), at: daysAgo(2), payMethod: 'wallet', items: [{ name: 'شاحن سريع 25W', cost: 160, price: 320, qty: 1 }], total: 320 },
    { id: L.uid('sale'), at: daysAgo(4), payMethod: 'cash', items: [{ name: 'سكرينة زجاج 9H', cost: 30, price: 90, qty: 3 }], total: 270 },
  ];

  const expenses = [
    { id: L.uid('exp'), at: daysAgo(1), label: 'إيجار المحل (جزء شهري)', amount: 1500 },
    { id: L.uid('exp'), at: daysAgo(3), label: 'كهرباء ونت', amount: 350 },
    { id: L.uid('exp'), at: daysAgo(5), label: 'مواصلات جلب قطع', amount: 120 },
  ];

  jobs.forEach(j => L.ensurePaymentLedger(j)); // المدفوع التجريبي يبقى دفتر دفعات من أول لحظة
  if (jobs[0].payments[0]) jobs[0].payments[0].transferRef = 'DEMO-0001'; // رقم عملية تجريبي لعرض تنبيه التكرار
  const faultTemplates = [
    { id: 'tpl_screen', name: 'تغيير شاشة', price: null, warrantyDays: 90,
      warrantyText: 'الضمان على الشاشة واللمس بشرط عدم الكسر أو السوائل.',
      modelPrices: [{ match: 'iPhone 11', price: 2400 }, { match: 'Samsung A52', price: 1800 }, { match: 'iPhone 12', price: null }],
      grades: [{ name: 'أصلي', price: 3200, warrantyDays: 180 }, { name: 'مجدّد', price: 2400, warrantyDays: 90 }, { name: 'تجاري', price: 1500, warrantyDays: 30 }] },
    { id: 'tpl_battery', name: 'تغيير بطارية', price: 700, warrantyDays: 30,
      warrantyText: 'ضمان البطارية على عيوب الصناعة، مش الانتفاخ الناتج عن شاحن تالف.',
      modelPrices: [{ match: 'iPhone 12', price: 1200 }] },
    { id: 'tpl_socket', name: 'سوكيت شحن', price: 400, warrantyDays: 30, warrantyText: '', modelPrices: [] },
    { id: 'tpl_camera', name: 'كاميرا خلفية', price: null, warrantyDays: 30,
      warrantyText: '', modelPrices: [] }, // مثال «مش متسعّر»: السعر بعد التشخيص، ما بنخمّنش
  ];
  return {
    shop: { name: 'ورشة صَلِّحها', phone: '01000000000', hours: '11 صباحًا – 11 مساءً', startingFrom: '' },
    users, inventory: inv, jobs, sales, expenses, faultTemplates,
    intakeRequests: [{ id: L.uid('req'), requestId: L.uid('req'), customerName: 'سارة محمود', phone: '01000000000',
      brand: 'Samsung', model: 'A14', issue: 'الشاشة بتومض بعد وقعة خفيفة', preferredTime: 'بكرة بعد العصر',
      status: 'new', createdAt: daysAgo(0) }],
  };
}
