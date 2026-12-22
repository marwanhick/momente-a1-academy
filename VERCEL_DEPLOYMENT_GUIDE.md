# دليل Vercel — MOMENTE A1.1 Academy

## بنية النشر المعتمدة

- `index.html` و`assets/` و`sw.js` و`manifest.webmanifest`: ملفات Static من جذر المشروع.
- `api/ai.js`: Vercel Function الخاصة بمساعد AI.
- `api/health.js`: Vercel Function مستقلة لفحص الصحة.
- `server.js`: خادم تطوير محلي وDocker فقط؛ يستبعد من Vercel. يستثني `.vercelignore` أيضًا Dockerfile والاختبارات والسكربتات والتوثيق غير اللازم للتشغيل، مع إبقاء `api/` و`package.json` وملفات الواجهة.

لا يعتمد هذا المشروع على framework build أو مجلد `dist/` أو `public/`، ولا يحتاج rewrite لصفحة SPA؛ الروابط داخل التطبيق hash-based. لا تزل استثناء `server.js` دون إعادة فحص سلوك Vercel، لأن ظهوره كـ root entrypoint كان السبب المرصود لغياب الملفات الثابتة.

## إعدادات المشروع في Vercel

تحقق من الإعدادات التالية قبل Preview:

1. **Root Directory:** `./`.
2. **Framework Preset:** `Other` / لا يوجد Framework خاص.
3. **Build Command:** `null` في `vercel.json`؛ لا يوجد framework build، وهذا لا يشغّل `npm run build`.
4. **Output Directory:** `.` في `vercel.json` لاستخدام ملفات جذر المشروع؛ لا تغيّره إلى `dist` غير الموجود.
5. **Install Command:** الافتراضي مقبول؛ لا توجد اعتماديات تشغيلية خارج Node.js.
6. لا تضف rewrite شاملًا إلى `server.js` أو إلى `/index.html` قبل التأكد من تأثيره على API والملفات الثابتة.

> فشل فحص GitHub على commit التنفيذ `98da6c0bd83516e43805f298b7709517cfa8e09b`، كما فشل commit `7c5898e` السابق. تعذر قراءة Build Logs: صفحة Vercel بلا جلسة أظهرت `TeamNotFound` ولم تعرض السجل، وVercel CLI غير متاح. يلزم حساب مسجل وله صلاحية على فريق `marwanhicks-projects` ومشروع `momente-a1-academy` لفتح سجل الـdeployment. سبب الفشل غير معروف، ولم يُختبر Preview بعد التغيير.

## متغيرات AI

أضف المفاتيح من **Project Settings → Environment Variables** كقيم سرية، في البيئات المطلوبة فقط:

- أساسي: `SENSENOVA_API_KEY`.
- اختياري: `GEMINI_API_KEY`, `OPENAI_API_KEY`.
- Manus اختياري: `BUILT_IN_FORGE_API_KEY` و`BUILT_IN_FORGE_API_URL` معًا.
- اختياري: `AI_ROUTER_MODE` واسماء النماذج كما هو موضح في `VERCEL_DEPLOY.md`.

لا تضع أي مفتاح في ملفات الواجهة أو GitHub أو تقارير الاختبار. بعد ضبط المتغيرات يلزم deployment جديد. في هذه المهمة لم يُختبر اتصال SenseNova حيًا.

## فحوص ما بعد Preview

استخدم عنوان Preview الخاص بالفرع، لا Production، وتحقق من الآتي:

| الطلب | المتوقع |
|---|---|
| `GET /` | 200 وHTML الأكاديمية |
| `GET /index.html` | 200 وHTML الأكاديمية |
| ملفات `/assets/css/...` و`/assets/js/...` و`/assets/images/...` | 200 ونوع المحتوى الصحيح |
| `GET /manifest.webmanifest` و`GET /sw.js` | 200 |
| `GET /api/health` | 200 و`{"ok":true,"service":"momente-academy"}` بلا أسرار |
| `POST /api/health` | 405 |
| `GET /api/ai` | معلومات إعداد عامة فقط؛ لا يظهر أي مفتاح |
| `POST /api/ai` دون مزود مهيأ | 503 برسالة مناسبة، لا يؤدي لتعطل الصفحة |
| `POST /api/ai` مع مفتاح مهيأ | اختبار حي بمحتوى غير حساس، بعد إعداد السر في Vercel |

افحص Vercel Deployment → Resources للتأكد أن HTML والأصول موجودة كـ Static resources، وأن `api/ai.js` و`api/health.js` ظاهرتان كـ Functions. احتفظ برابط الـPreview ونتيجة الطلبات. قارن أخطاء Console وNetwork، واختبر التصفح وتجربة الهاتف وPWA منفصلًا.

## النشر إلى Production

هذا الدليل لا ينفذ نشرًا ولا يأذن به. بعد مراجعة نتيجة Preview وPull Request، اطلب موافقة صريحة قبل الدمج أو أي نشر Production. تحقق بعد النشر من العنوان الرسمي ومن Health وStatic assets، ثم دوّن النتيجة الفعلية بدل استنتاج نجاحها من حالة Ready وحدها.

## تشخيص عودة 404

- إذا كانت كل المسارات تعيد 404، راجع Resources في الـdeployment وسجلات Build وحقلي Root/Output Directory.
- إذا عاد Build log إلى `Using server.js as the root entrypoint`، تأكد أن `.vercelignore` موجود في جذر المشروع، وأن `server.js` مستبعد من ملفات deployment، وأن Vercel يبني commit الصحيح.
- إذا كانت API تعمل والصفحة لا، أعد فحص موارد Static بدل إضافة rewrites عشوائية.
- إذا ظهرت الواجهة وظهر 404 لمسار أصل بعينه، افحص اسم الملف وحالته في Git وحساسية الأحرف والمسار المطلق المستخدم في HTML.

## مراجع إعداد Vercel

- [Build configuration](https://vercel.com/docs/builds/configure-a-build): اختيار preset وأوامر البناء للملفات الثابتة.
- [vercel.json configuration](https://vercel.com/docs/project-configuration/vercel-json): `framework`, `buildCommand`, `outputDirectory` وخصائص المشروع.
- [Vercel Functions](https://vercel.com/docs/functions): تشغيل Functions ضمن `api/`.
- [.vercelignore](https://vercel.com/docs/deployments/vercel-ignore): استثناء ملفات من حزمة النشر.

هذه المراجع تصف الإعداد المقصود ولا تعوض اختبار Preview. لا تعتمد deployment قبل مراجعة سجل الفشل واختبار URL فعليًا.
