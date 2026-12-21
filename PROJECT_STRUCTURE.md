# بنية المشروع

```text
momente-a11-academy/
├── index.html
├── server.js                 # خادم الملفات ونقطة AI
├── package.json              # أمر التشغيل
├── manus-routes.json         # مسارات المعاينة
├── requirements.md           # المتطلبات المحفوظة
├── architecture.md           # المعمارية واتجاه التصميم
├── content-sources.md        # توافق الوحدات مع الكتاب
├── assets/
│   ├── css/
│   │   ├── tokens.css
│   │   └── app.css
│   └── js/
│       ├── course-data.js    # 12 درسًا / 360 سؤالًا
│       ├── app.js
│       ├── academy.js
│       └── assistant.js      # واجهة مساعد AI
└── public/
    └── manus-routes.json
```

لا توجد قاعدة بيانات مطلوبة لهذه النسخة؛ بيانات تقدم الطالب تبقى محليًا في المتصفح، بينما يستعمل مساعد AI خادم المشروع وسرّ Manus المدمج فقط.
