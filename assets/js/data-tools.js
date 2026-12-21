(() => {
  const BACKUP_FORMAT = 'momente-a1-academy-backup';
  const BACKUP_VERSION = 1;
  const KEYS = [
    'germanA11AcademyProgress',
    'germanA11ExamState',
    'mimoA11Theme',
    'momenteVoiceTurns',
    'momenteLearningState',
  ];
  const settings = document.querySelector('#settings .settings-panel');
  if (!settings) return;

  const tools = document.createElement('section');
  tools.className = 'backup-panel';
  tools.innerHTML = `
    <h3>نسخ بيانات التعلم احتياطيًا</h3>
    <p>صدّر تقدمك ونتائجك ومفضلاتك وسجل محادثتك الصوتية إلى ملف JSON على جهازك.</p>
    <div class="backup-actions">
      <button type="button" class="btn secondary" id="exportBackup">تصدير نسخة احتياطية</button>
      <button type="button" class="btn secondary" id="chooseBackup">استعادة نسخة احتياطية</button>
      <input type="file" id="backupFile" accept="application/json,.json" hidden>
    </div>
    <p class="backup-status" id="backupStatus" role="status" aria-live="polite"></p>
  `;
  settings.append(tools);

  const status = document.querySelector('#backupStatus');
  const say = (message, isError = false) => {
    status.textContent = message;
    status.dataset.state = isError ? 'error' : 'success';
  };

  function readStoredData() {
    const data = {};
    for (const key of KEYS) {
      const value = localStorage.getItem(key);
      if (value !== null) data[key] = value;
    }
    return data;
  }

  function validateValue(key, value) {
    if (typeof value !== 'string') return false;
    if (key === 'mimoA11Theme') return value === 'light' || value === 'dark';
    let parsed;
    try {
      parsed = JSON.parse(value);
    } catch {
      return false;
    }
    if (key === 'germanA11AcademyProgress') {
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) &&
        (parsed.done === undefined || (Array.isArray(parsed.done) && parsed.done.every((id) => typeof id === 'string'))) &&
        (parsed.xp === undefined || (Number.isFinite(parsed.xp) && parsed.xp >= 0));
    }
    if (key === 'germanA11ExamState') {
      return parsed === null || (parsed && typeof parsed === 'object' && !Array.isArray(parsed) &&
        Array.isArray(parsed.items) && parsed.items.length <= 100);
    }
    if (key === 'momenteVoiceTurns') {
      return Array.isArray(parsed) && parsed.length <= 100 &&
        parsed.every((turn) => turn && ['user', 'assistant'].includes(turn.role) &&
          typeof turn.text === 'string' && turn.text.length <= 1200);
    }
    if (key === 'momenteLearningState') {
      return parsed && typeof parsed === 'object' && parsed.version === 1 &&
        parsed.metrics && typeof parsed.metrics === 'object' &&
        Array.isArray(parsed.mistakes) && parsed.mistakes.length <= 1000 &&
        Array.isArray(parsed.activity) && parsed.activity.length <= 1000 &&
        parsed.notes && typeof parsed.notes === 'object' && !Array.isArray(parsed.notes) &&
        Array.isArray(parsed.bookmarks) &&
        parsed.vocabulary && typeof parsed.vocabulary === 'object' && !Array.isArray(parsed.vocabulary);
    }
    return false;
  }

  function validateBackup(backup) {
    if (!backup || typeof backup !== 'object' || Array.isArray(backup) ||
        backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION ||
        !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) {
      return false;
    }
    const keys = Object.keys(backup.data);
    return keys.every((key) =>
      KEYS.includes(key) && validateValue(key, backup.data[key]),
    );
  }

  document.querySelector('#exportBackup').addEventListener('click', () => {
    try {
      const backup = {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        data: readStoredData(),
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `momente-academy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      say('تم تنزيل النسخة الاحتياطية.');
    } catch {
      say('تعذر إنشاء النسخة الاحتياطية. تحقق من مساحة التخزين وحاول مجددًا.', true);
    }
  });

  const fileInput = document.querySelector('#backupFile');
  document.querySelector('#chooseBackup').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > 5_000_000) {
      say('حجم ملف النسخة الاحتياطية أكبر من 5 ميغابايت.', true);
      return;
    }

    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      say('تعذر قراءة الملف. اختر نسخة JSON صالحة.', true);
      return;
    }
    if (!validateBackup(backup)) {
      say('ملف النسخة غير صالح أو يحتوي بنية بيانات غير مدعومة؛ لم يتم تغيير بياناتك.', true);
      return;
    }
    if (!window.confirm('ستُستبدل بيانات التعلم الحالية بالبيانات الموجودة في الملف. هل تريد المتابعة؟')) return;

    const previous = readStoredData();
    try {
      for (const key of KEYS) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(backup.data)) localStorage.setItem(key, value);
      say('تمت استعادة البيانات. أعد تحميل الصفحة لتطبيق جميع التغييرات.');
    } catch {
      try {
        for (const key of KEYS) localStorage.removeItem(key);
        for (const [key, value] of Object.entries(previous)) localStorage.setItem(key, value);
      } catch {
        console.error('تعذر التراجع الكامل عن استعادة النسخة الاحتياطية.');
      }
      say('تعذرت استعادة النسخة؛ حاول إتاحة مساحة تخزين ثم أعد المحاولة.', true);
    }
  });
})();
