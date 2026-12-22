# Momente A1.1 Academy — Vercel Deployment

راجع [VERCEL_DEPLOYMENT_GUIDE.md](./VERCEL_DEPLOYMENT_GUIDE.md) لتفاصيل إعداد المشروع والتحقق من Preview بعد الإصلاح.

## بنية الملفات

- Static: `index.html`, `assets/`, `sw.js`, `manifest.webmanifest` من جذر المشروع.
- Functions: `api/ai.js`, `api/health.js`.
- `server.js` للتطوير المحلي وDocker؛ يستبعد من Vercel بواسطة `.vercelignore` كي لا يُلتقط كمدخل Node بديل عن الواجهة الثابتة.

## مفاتيح مزودي الذكاء الاصطناعي

أضفها كمتغيرات سرية في Vercel Project Settings، ولا تضعها في Git:

مطلوب لتفعيل المزود الأساسي:
- `SENSENOVA_API_KEY` — مفتاح SenseNova.

اختياري للمزودين البديلين:
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `BUILT_IN_FORGE_API_KEY` و`BUILT_IN_FORGE_API_URL`

اختياري لضبط النموذج/التوجيه:
- `SENSENOVA_MODEL` (الافتراضي `sensenova-6.9-flash`)
- `GEMINI_MODEL` (الافتراضي `gemini-2.5-flash`)
- `OPENAI_MODEL` (الافتراضي `gpt-4.1-mini`)
- `MANUS_MODEL`
- `AI_ROUTER_MODE`: `auto` (الافتراضي)، `sensenova-first`، أو `gemini-first`.

بعد إضافة أو تغيير أي متغير، أنشئ deployment جديدًا. لا يمكن استنتاج اتصال حي ناجح من وجود المفتاح وحده؛ اختبره بطلب حقيقي آمن. في جولة الإصلاح الحالية لم يجر اتصال حي بـSenseNova.

## التشغيل المحلي

يتطلب Node.js 20+:

```bash
npm start
npm test
npm run check
```

ثم افتح `http://localhost:3000`. يمرر الخادم المحلي طلب AI إلى `api/ai.js`.

## الأمان والعمل دون اتصال

لا تضع مفاتيح AI في ملفات Frontend أو GitHub أو LocalStorage. Health API يعيد حالة خدمة عامة فقط. يخزن Service Worker غلاف التطبيق وملفاته الثابتة، ولا يخزن طلبات `/api/`؛ تظل AI والتعرف الصوتي الذي يحتاج الشبكة غير متاحة دون اتصال.

## حالة تحقق الإصلاح

تشغيل الاختبارات المحلية وHTTP موثق في [TEST_RESULTS.md](./TEST_RESULTS.md). لم ينفذ بعد deployment Preview أو Production بعد إضافة `.vercelignore`؛ لا تعتبر الصفحة قد تم التحقق منها على Vercel حتى تُفحص موارد ونتائج deployment جديد.
