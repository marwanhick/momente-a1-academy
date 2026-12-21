# بنية المشروع

```text
momente-a1-academy/
├── index.html
├── server.js                 # خادم الملفات المحلي
├── package.json              # أوامر التشغيل والاختبار
├── vercel.json               # إعداد Serverless
├── api/
│   └── ai.js                 # Vercel Serverless Function
├── assets/
│   ├── images/
│   │   └── momente-icon.svg
│   ├── css/
│   │   ├── tokens.css
│   │   └── app.css
│   └── js/
│       ├── course-data.js    # 12 درسًا / 360 سؤالًا
│       ├── app.js
│       ├── academy.js
│       └── assistant.js
├── manifest.webmanifest
├── requirements.md
├── architecture.md
├── content-sources.md
├── README.md
├── VERCEL_DEPLOY.md
├── Dockerfile
└── manus-routes.json
```

لا توجد قاعدة بيانات مطلوبة لهذه النسخة؛ بيانات تقدم الطالب تبقى محليًا في المتصفح. لا حاجة إلى `public/`: Vercel يخدم الواجهة من جذر المشروع ويحوّل `/api/ai` إلى الدالة داخل `api/`.
