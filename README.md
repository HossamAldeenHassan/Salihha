# صَلِّحها — Salihha

**صَلِّحها** تطبيق إدارة ورشة صيانة موبايل، عربي مصري RTL، Mobile-first، PWA بيشتغل أوفلاين بعد أول فتح.

- استلام في دقيقتين: عميل وجهاز، فحص 12 بند وصور، توقيع على الشاشة وعربون ورمز قفل اختياري
- لوحة شغل Kanban بـ7 مراحل، مؤقّت فني، قطع تخصم من المخزون، وربح حقيقي لكل تذكرة
- QR تتبع ورابط موافقة على السعر للعميل، ورسائل واتساب جاهزة (إرسال يدوي)
- بوابات حالة: مفيش موافقة سعر قبل تشخيص مسجل، ومفيش «جاهز للاستلام» قبل فحص جودة أخير كامل (12/12 سليم)
- دفتر دفعات بمعرّف طلب لكل دفعة: الدوسة المزدوجة ما بتسجلش الدفعة ولا البيعة مرتين
- تقرير قبل/بعد لكل تذكرة (فحص الاستلام مقابل فحص الجودة) يتنسخ أو يتبعت واتساب، وبيظهر للعميل عند الجاهزية
- طلب صيانة «يبدأ من» العميل من صفحة `#request` (الفحص يبدأ من سعر استرشادي لو الورشة حددته) وبيتحول لتذكرة استلام من لوحة الورشة
- تنبيه الأجهزة المنسية 7/15/30 يوم، مخزون وتنبيه انخفاض، نقطة بيع إكسسوار، ضمان وتقارير
- رمز قفل الجهاز مشفّر AES-GCM محليًا ويتمسح نهائيًا عند التسليم
- نسخ احتياطي JSON تصدير/استيراد

الشرح الكامل والحدود بصراحة في [`الشرح.md`](الشرح.md)، ودليل البيع والشرح المختصر في [`docs/دليل-صاحب-المحل.md`](docs/دليل-صاحب-المحل.md)، وقائمة اختبار الموبايل في [`docs/قائمة-فحص-الموبايل.md`](docs/قائمة-فحص-الموبايل.md)، وبحث المنافسين وقرارات التصميم في [`تقرير-بحث-التصميم.md`](تقرير-بحث-التصميم.md).

## تشغيل

- **أونلاين (GitHub Pages):** بعد تفعيل Pages من `Settings ← Pages ← Deploy from a branch ← main ← /(root)` هيبقى الرابط: https://hossamaldeenhassan.github.io/Salihha/
- **محليًا:** `python3 -m http.server 8000` ثم افتح `http://localhost:8000`
- **اختبارات:** `npm test` (منطق + أسوأ يوم + بوابات/دفع مزدوج/تقرير/طلبات في `tests/gates.test.mjs`، والتصميم في [`SPEC.md`](SPEC.md))

## حدود النسخة دي

محلية بالكامل الآن: البيانات في `localStorage` على جهاز واحد، وصفحة العميل/الموافقة/طلب الصيانة محاكاة على نفس الجهاز لحد الرفع أونلاين بسيرفر. لا مزامنة، لا طباعة حرارية، لا دفع إلكتروني بعد.

## APK (workflow يدوي مرة واحدة)

ملف `.github/workflows/build-apk.yml` لازم يتعمل يدويًا مرة واحدة من واجهة GitHub (**Add file ← Create new file** واكتب المسار ده بالحرف)، لأن صلاحية Workflows مش متاحة للأداة اللي بترفع الكود. محتواه:

```yaml
name: Build APK
on: [push, workflow_dispatch]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: {node-version: 20}
      - uses: actions/setup-java@v4
        with: {distribution: temurin, java-version: 17}
      - run: npm test
      - run: npm install @capacitor/core @capacitor/cli @capacitor/android
      - run: npx cap init Salihha com.hossamaldeenhassan.salihha --web-dir=.
      - run: npx cap add android
      - run: npx cap sync android
      - run: cd android && ./gradlew assembleDebug
      - uses: actions/upload-artifact@v4
        with: {name: salihha-debug-apk, path: android/app/build/outputs/apk/debug/*.apk}
```

بعد الـCommit افتح تبويب **Actions**، وبعد نجاح التشغيل حمّل Artifact باسم `salihha-debug-apk`. ده APK تجريبي Debug، مش نسخة إصدار موقعة بمفتاح ثابت.
