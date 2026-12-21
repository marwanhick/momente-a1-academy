(() => {
  const COURSE = window.COURSE;
  const store = window.MomenteLearningStore;
  const $ = (selector, root = document) => root.querySelector(selector);
  const views = [
    { id: 'grammar', label: 'مركز القواعد', icon: '∑' },
    { id: 'listening', label: 'مركز الاستماع', icon: '♫' },
    { id: 'writing', label: 'مختبر الكتابة', icon: '✎' },
    { id: 'exercise-generator', label: 'مولد التدريبات', icon: '⚡' },
    { id: 'mistakes', label: 'دفتر الأخطاء', icon: '↻' },
    { id: 'search', label: 'البحث الشامل', icon: '⌕' },
  ];

  const viewMarkup = `
    <section class="view" id="grammar">
      <div class="page-heading"><span class="eyebrow">LESSON-BASED RULES</span><h1>مركز القواعد</h1><p>شروح وأمثلة مستخرجة من دروس الأكاديمية الحالية فقط.</p></div>
      <div class="learning-filters"><input id="grammarSearch" type="search" placeholder="ابحث في الشروح والقواعد..." aria-label="ابحث في القواعد"><select id="grammarUnit" aria-label="تصفية حسب الوحدة"><option value="all">كل الوحدات</option><option value="1">الوحدة 1</option><option value="2">الوحدة 2</option><option value="3">الوحدة 3</option><option value="4">الوحدة 4</option></select></div>
      <div id="grammarCards" class="grammar-grid"></div>
    </section>
    <section class="view" id="listening">
      <div class="page-heading"><span class="eyebrow">LISTENING PRACTICE</span><h1>مركز الاستماع</h1><p>استمع إلى جمل موجودة في الدروس باستخدام صوت الجهاز، ثم اختر معناها.</p></div>
      <div class="panel listening-panel"><div class="listening-controls"><label>الدرس<select id="listeningLesson"></select></label><button class="btn primary" id="playListening">▶ استمع إلى الجملة</button><button class="btn secondary" id="stopListening" disabled>إيقاف الصوت</button></div><p id="listeningStatus" class="learning-status" role="status" aria-live="polite">الصوت يُنشأ عبر Speech Synthesis في جهازك، وليس ملفًا مسجلًا.</p><div id="listeningQuestion"></div></div>
    </section>
    <section class="view" id="writing">
      <div class="page-heading"><span class="eyebrow">A1.1 WRITING FEEDBACK</span><h1>مختبر تصحيح الكتابة</h1><p>أرسل جملة أو فقرة قصيرة إلى مزود AI المهيأ لتصحيحها مع الحفاظ على معناها.</p></div>
      <form id="writingForm" class="panel writing-lab"><label for="writingLesson">سياق الدرس (اختياري)</label><select id="writingLesson"><option value="">من دون درس محدد</option></select><label for="writingInput">نصك بالألمانية</label><textarea id="writingInput" maxlength="1500" rows="6" required placeholder="اكتب جملة أو فقرة ألمانية قصيرة..."></textarea><div class="writing-actions"><small id="writingCount">0 / 1500</small><button class="btn primary" id="writingSubmit" type="submit">صحح النص</button></div><p id="writingStatus" class="learning-status" role="status" aria-live="polite"></p><div id="writingResult" class="writing-result" aria-live="polite"></div></form>
    </section>
    <section class="view" id="exercise-generator">
      <div class="page-heading"><span class="eyebrow">PRACTICE BUILDER</span><h1>مولد التدريبات</h1><p>أنشئ مجموعة من أسئلة الأكاديمية الحالية بحسب الوحدة أو الدرس والنوع؛ لا تُنشأ إجابات جديدة أو تُنسب للكتاب.</p></div>
      <div class="panel exercise-builder"><div class="learning-filters"><label>النطاق<select id="exerciseScope"><option value="all">كل المنهج</option></select></label><label>نوع السؤال<select id="exerciseType"><option value="all">كل الأنواع</option></select></label><label>عدد الأسئلة<select id="exerciseCount"><option>5</option><option selected>10</option><option>20</option><option>30</option></select></label><button class="btn primary" id="generateExercises">أنشئ مجموعة</button></div><p class="learning-status" id="exerciseStatus" role="status" aria-live="polite">المصدر: بنك الأسئلة التدريبي الموجود في الأكاديمية.</p><div id="exerciseQuestion"></div></div>
    </section>
    <section class="view" id="mistakes">
      <div class="page-heading"><span class="eyebrow">PERSONAL REVIEW LOG</span><h1>دفتر الأخطاء</h1><p>تُجمع هنا الإجابات الخاطئة من الدروس والاختبارات والتدريب.</p></div>
      <div class="learning-filters"><select id="mistakeFilter"><option value="open">تحتاج مراجعة</option><option value="all">كل الأخطاء</option><option value="resolved">تمت مراجعتها</option></select><span id="mistakeCount" class="muted"></span></div><div id="mistakeList" class="mistake-list"></div>
    </section>
    <section class="view" id="search">
      <div class="page-heading"><span class="eyebrow">ACADEMY SEARCH</span><h1>البحث الشامل</h1><p>ابحث في الدروس والقواعد والعبارات المحفوظة وملاحظاتك.</p></div>
      <form id="globalSearchForm" class="global-search"><input id="globalSearchInput" type="search" placeholder="اكتب كلمة أو موضوعًا..." aria-label="بحث شامل"><button class="btn primary" type="submit">بحث</button></form>
      <div id="bookmarkList" class="bookmark-list"></div><div id="searchResults" class="search-results"></div>
    </section>`;

  $('#about').insertAdjacentHTML('beforebegin', viewMarkup);

  for (const view of views) {
    const button = document.createElement('button');
    button.dataset.v = view.id;
    button.innerHTML = `${view.icon} <span>${view.label}</span>`;
    button.addEventListener('click', () => show(view.id, view.label));
    $('.nav').append(button);
  }

  const phraseEntries = [];
  COURSE.lessons.forEach((lesson, lessonIndex) => {
    (lesson.explanation || []).forEach((section) => {
      (section.examples || []).forEach(([de, ar]) => {
        if (typeof de === 'string' && typeof ar === 'string' && de.trim() && ar.trim() &&
            !phraseEntries.some((entry) => entry.de === de.trim())) {
          phraseEntries.push({ de: de.trim(), ar: ar.trim(), lesson, lessonIndex });
        }
      });
    });
  });

  function populateLessonSelect(select) {
    COURSE.lessons.forEach((lesson, index) => {
      select.add(new Option(`${index + 1}. ${lesson.title}`, String(index)));
    });
  }

  function addSectionExamples(card, section, lessonIndex) {
    const examples = document.createElement('div');
    examples.className = 'grammar-examples';
    for (const [de, ar] of section.examples || []) {
      const row = document.createElement('div');
      row.className = 'example';
      const german = document.createElement('span');
      german.className = 'de';
      german.dir = 'ltr';
      german.textContent = de;
      const arabic = document.createElement('span');
      arabic.className = 'ar';
      arabic.textContent = ar;
      row.append(german, arabic);
      if ('speechSynthesis' in window) {
        const listen = document.createElement('button');
        listen.type = 'button';
        listen.className = 'sound';
        listen.textContent = '🔊';
        listen.setAttribute('aria-label', `استمع: ${de}`);
        listen.addEventListener('click', () => window.say(de));
        row.append(listen);
      }
      examples.append(row);
    }
    card.append(examples);
    const source = document.createElement('button');
    source.type = 'button';
    source.className = 'text-btn';
    source.textContent = `الدرس ${lessonIndex + 1} · ${COURSE.lessons[lessonIndex].title}`;
    source.addEventListener('click', () => window.openLesson(lessonIndex));
    card.append(source);
  }

  function renderGrammar() {
    const search = $('#grammarSearch').value.trim().toLowerCase();
    const unit = $('#grammarUnit').value;
    const entries = [];
    COURSE.lessons.forEach((lesson, lessonIndex) => {
      if (unit !== 'all' && Math.ceil((lessonIndex + 1) / 3) !== Number(unit)) return;
      (lesson.explanation || []).forEach((section) => {
        const haystack = `${section.heading} ${section.body} ${(section.examples || []).flat().join(' ')}`.toLowerCase();
        if (!search || haystack.includes(search)) entries.push({ lesson, lessonIndex, section });
      });
    });
    const container = $('#grammarCards');
    container.replaceChildren();
    if (!entries.length) {
      container.textContent = 'لا توجد نتائج مطابقة في الشروح الحالية.';
      return;
    }
    for (const { lesson, lessonIndex, section } of entries) {
      const card = document.createElement('article');
      card.className = 'panel grammar-card';
      const heading = document.createElement('h2');
      heading.textContent = section.heading;
      const body = document.createElement('p');
      body.textContent = section.body;
      const reference = document.createElement('small');
      reference.className = 'muted';
      reference.textContent = `${lesson.title} · صفحة المواءمة ${lesson.page || 'غير محددة'}`;
      card.append(heading, body, reference);
      addSectionExamples(card, section, lessonIndex);
      container.append(card);
    }
  }

  $('#grammarSearch').addEventListener('input', renderGrammar);
  $('#grammarUnit').addEventListener('change', renderGrammar);
  renderGrammar();

  const reviewContainer = document.createElement('section');
  reviewContainer.id = 'spacedReview';
  reviewContainer.className = 'spaced-review';
  reviewContainer.innerHTML = '<div class="section-heading"><div><span class="eyebrow">SPACED REPETITION</span><h2>مراجعة العبارات بذكاء</h2></div><span id="dueCount" class="subtle"></span></div><div id="reviewCard" class="review-card"></div>';
  $('#vocabGrid').before(reviewContainer);
  let reviewIndex = 0;
  let showReviewAnswer = false;

  function duePhrases() {
    const learning = store.getState();
    return phraseEntries.filter((entry) =>
      !learning.vocabulary[entry.de] || learning.vocabulary[entry.de].due <= Date.now(),
    );
  }

  function renderReviewCard() {
    const due = duePhrases();
    $('#dueCount').textContent = `${due.length} عبارة مستحقة`;
    const card = $('#reviewCard');
    card.replaceChildren();
    if (!due.length) {
      card.textContent = 'أحسنت! لا توجد عبارات مستحقة الآن. عُد لاحقًا لمراجعتها.';
      return;
    }
    reviewIndex %= due.length;
    const entry = due[reviewIndex];
    const german = document.createElement('p');
    german.className = 'de review-german';
    german.textContent = entry.de;
    german.dir = 'ltr';
    const reveal = document.createElement('button');
    reveal.type = 'button';
    reveal.className = 'btn secondary';
    reveal.textContent = showReviewAnswer ? entry.ar : 'أظهر المعنى';
    reveal.addEventListener('click', () => {
      showReviewAnswer = !showReviewAnswer;
      renderReviewCard();
    });
    card.append(german, reveal);
    if (showReviewAnswer) {
      const controls = document.createElement('div');
      controls.className = 'review-ratings';
      [['مرة أخرى', 0], ['صعب', 1], ['جيد', 2], ['سهل', 3]].forEach(([label, grade]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn secondary';
        button.textContent = label;
        button.addEventListener('click', () => {
          store.reviewVocabulary(entry.de, grade);
          store.recordAnswer({
            lessonId: entry.lesson.id,
            lessonTitle: entry.lesson.title,
            question: entry.de,
            response: label,
            answer: entry.ar,
            explanation: 'مراجعة العبارة الألمانية ومعناها من أمثلة الدرس.',
            category: 'مفردات',
            correct: grade > 0,
            activityKind: 'vocabulary-review',
          });
          reviewIndex += 1;
          showReviewAnswer = false;
          renderReviewCard();
        });
        controls.append(button);
      });
      card.append(controls);
      const attribution = document.createElement('small');
      attribution.className = 'muted';
      attribution.textContent = `من أمثلة الدرس ${entry.lessonIndex + 1}: ${entry.lesson.title}`;
      card.append(attribution);
    }
  }
  renderReviewCard();

  const listeningEntries = phraseEntries;
  populateLessonSelect($('#listeningLesson'));
  $('#listeningLesson').value = '0';
  let listeningEntry = null;
  let listeningLocked = false;

  function setListeningStatus(message, state = '') {
    $('#listeningStatus').textContent = message;
    $('#listeningStatus').dataset.state = state;
  }

  function nextListeningQuestion() {
    const lessonIndex = Number($('#listeningLesson').value);
    const pool = listeningEntries.filter((entry) => entry.lessonIndex === lessonIndex);
    if (!pool.length) {
      listeningEntry = null;
      $('#listeningQuestion').textContent = 'لا توجد أمثلة صوتية محفوظة لهذا الدرس.';
      return;
    }
    listeningEntry = pool[Math.floor(Math.random() * pool.length)];
    listeningLocked = false;
    const distractors = listeningEntries.filter((entry) => entry.ar !== listeningEntry.ar);
    const choices = [listeningEntry, ...distractors.sort(() => Math.random() - 0.5).slice(0, 2)]
      .sort(() => Math.random() - 0.5);
    const question = document.createElement('div');
    question.className = 'listening-choices';
    const prompt = document.createElement('h2');
    prompt.textContent = 'ما معنى الجملة التي سمعتها؟';
    question.append(prompt);
    choices.forEach((choice) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.textContent = choice.ar;
      button.addEventListener('click', () => {
        if (listeningLocked) return;
        listeningLocked = true;
        const correct = choice.de === listeningEntry.de;
        button.classList.add(correct ? 'correct' : 'wrong');
        question.querySelectorAll('button').forEach((item) => { item.disabled = true; });
        const answer = document.createElement('p');
        answer.className = 'feedback';
        answer.textContent = `${correct ? 'إجابة صحيحة.' : `المعنى الصحيح: ${listeningEntry.ar}.`} ${listeningEntry.de}`;
        question.append(answer);
        const next = document.createElement('button');
        next.type = 'button';
        next.className = 'btn secondary';
        next.textContent = 'سؤال استماع آخر';
        next.addEventListener('click', nextListeningQuestion);
        question.append(next);
        store.recordListening(correct, listeningEntry.lesson.id);
        store.recordAnswer({
          lessonId: listeningEntry.lesson.id,
          lessonTitle: listeningEntry.lesson.title,
          question: `معنى: ${listeningEntry.de}`,
          response: choice.ar,
          answer: listeningEntry.ar,
          explanation: `العبارة: ${listeningEntry.de}`,
          category: 'استماع',
          activityKind: 'listening',
          correct,
        });
        setListeningStatus(correct ? 'أحسنت، فهمت الجملة.' : 'راجع الجملة ثم جرّب سؤالًا آخر.', correct ? 'success' : 'warning');
      });
      question.append(button);
    });
    $('#listeningQuestion').replaceChildren(question);
    setListeningStatus('اضغط «استمع» لسماع الجملة قبل اختيار معناها.');
  }

  function playListening() {
    if (!('speechSynthesis' in window)) {
      setListeningStatus('النطق غير متاح في هذا المتصفح؛ لا يمكن تشغيل هذا التدريب الصوتي هنا.', 'error');
      return;
    }
    if (!listeningEntry) nextListeningQuestion();
    if (!listeningEntry) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(listeningEntry.de);
    utterance.lang = 'de-DE';
    utterance.rate = Number($('#voiceSpeed')?.value) || 0.9;
    utterance.onstart = () => {
      $('#stopListening').disabled = false;
      setListeningStatus('يُشغّل صوت الجملة الألمانية…');
    };
    utterance.onend = () => {
      $('#stopListening').disabled = true;
      setListeningStatus('اختر المعنى الذي سمعته.');
    };
    utterance.onerror = () => {
      $('#stopListening').disabled = true;
      setListeningStatus('تعذر تشغيل الصوت على هذا الجهاز.', 'error');
    };
    window.speechSynthesis.speak(utterance);
  }

  $('#playListening').addEventListener('click', playListening);
  $('#stopListening').addEventListener('click', () => {
    window.speechSynthesis?.cancel();
    $('#stopListening').disabled = true;
    setListeningStatus('تم إيقاف الصوت.');
  });
  $('#listeningLesson').addEventListener('change', nextListeningQuestion);
  nextListeningQuestion();

  populateLessonSelect($('#writingLesson'));
  $('#writingCount').textContent = `0 / ${$('#writingInput').maxLength}`;
  $('#writingInput').addEventListener('input', () => {
    $('#writingCount').textContent = `${$('#writingInput').value.length} / ${$('#writingInput').maxLength}`;
  });

  function setWritingStatus(message, state = '') {
    $('#writingStatus').textContent = message;
    $('#writingStatus').dataset.state = state;
  }

  $('#writingForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#writingInput');
    const text = input.value.trim();
    if (!text) {
      setWritingStatus('اكتب نصًا ألمانيًا أولًا.', 'warning');
      return;
    }
    const lessonIndex = $('#writingLesson').value;
    const lesson = lessonIndex === '' ? {} : COURSE.lessons[Number(lessonIndex)];
    const button = $('#writingSubmit');
    button.disabled = true;
    setWritingStatus('جارٍ إرسال النص إلى المدرس الذكي…');
    $('#writingResult').replaceChildren();
    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'writing', message: text, lesson }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok || !data.writing) {
        throw new Error(data.error || 'خدمة التصحيح غير متاحة. تحقق من إعداد مزود AI.');
      }
      const result = data.writing;
      const output = document.createElement('div');
      output.className = 'writing-feedback';
      const original = document.createElement('p');
      original.textContent = `نصك الأصلي: ${text}`;
      const corrected = document.createElement('p');
      corrected.className = 'de';
      corrected.dir = 'ltr';
      corrected.textContent = result.corrected;
      output.append(original, corrected);
      if (result.explanation) {
        const explanation = document.createElement('p');
        explanation.textContent = result.explanation;
        output.append(explanation);
      }
      for (const correction of result.corrections || []) {
        const item = document.createElement('div');
        item.className = 'writing-correction';
        item.textContent = `${correction.original} ← ${correction.corrected}: ${correction.reason}`;
        output.append(item);
      }
      $('#writingResult').append(output);
      const saved = store.recordWriting();
      setWritingStatus(saved ? `تم التصحيح بواسطة ${data.provider || 'مزود AI'}.` : 'تم التصحيح، لكن تعذر حفظ الإحصاء محليًا.', saved ? 'success' : 'warning');
    } catch (error) {
      setWritingStatus(error.message || 'تعذر تصحيح النص. حاول مجددًا.', 'error');
    } finally {
      button.disabled = false;
    }
  });

  populateScopeSelect($('#exerciseScope'));
  function populateScopeSelect(select) {
    for (let unit = 1; unit <= 4; unit += 1) select.add(new Option(`الوحدة ${unit}`, `unit-${unit}`));
    COURSE.lessons.forEach((lesson, index) => select.add(new Option(`الدرس ${index + 1}: ${lesson.title}`, `lesson-${index + 1}`)));
  }
  const typeSelect = $('#exerciseType');
  [...new Set(COURSE.lessons.flatMap((lesson) => lesson.exercises.map((question) => question.type || 'سؤال')))]
    .forEach((type) => typeSelect.add(new Option(type, type)));

  let exerciseSet = [];
  let exerciseIndex = 0;
  let exerciseAnswered = false;
  let exerciseResponse = '';
  let exerciseCorrect = false;
  function renderExercise() {
    const container = $('#exerciseQuestion');
    container.replaceChildren();
    if (!exerciseSet.length) return;
    const item = exerciseSet[exerciseIndex];
    const question = document.createElement('article');
    question.className = 'question generated-question';
    const heading = document.createElement('p');
    heading.textContent = `${exerciseIndex + 1} / ${exerciseSet.length} · ${item.lesson.title}`;
    const prompt = document.createElement('p');
    prompt.textContent = item.question.question;
    question.append(heading, prompt);
    let responseInput = null;
    if (item.question.options?.length) {
      const options = document.createElement('div');
      options.className = 'options';
      item.question.options.forEach((option) => {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.className = 'option';
        choice.textContent = option;
        if (exerciseAnswered) {
          choice.disabled = true;
          if (normalizeAnswer(option) === normalizeAnswer(item.question.answer)) choice.classList.add('correct');
          if (normalizeAnswer(option) === normalizeAnswer(exerciseResponse) && !exerciseCorrect) choice.classList.add('wrong');
        }
        choice.addEventListener('click', () => submitExercise(option, choice, options));
        options.append(choice);
      });
      question.append(options);
    } else {
      responseInput = document.createElement('input');
      responseInput.type = 'text';
      responseInput.className = 'exercise-answer';
      responseInput.maxLength = 400;
      responseInput.placeholder = 'اكتب إجابتك';
      responseInput.value = exerciseResponse;
      responseInput.disabled = exerciseAnswered;
      const submit = document.createElement('button');
      submit.type = 'button';
      submit.className = 'btn secondary';
      submit.textContent = 'تحقق';
      submit.disabled = exerciseAnswered;
      submit.addEventListener('click', () => submitExercise(responseInput.value, submit));
      question.append(responseInput, submit);
    }
    const feedback = document.createElement('p');
    feedback.className = 'feedback';
    feedback.id = 'exerciseFeedback';
    if (exerciseAnswered) {
      feedback.textContent = `${exerciseCorrect ? 'إجابة صحيحة.' : `الإجابة النموذجية: ${item.question.answer}.`} ${item.question.why || ''}`;
    }
    question.append(feedback);
    const source = document.createElement('small');
    source.className = 'muted';
    source.textContent = `سؤال تدريبي أصلي من الدرس ${item.lessonIndex + 1} · لا ينسب إلى الكتاب.`;
    question.append(source);
    if (exerciseAnswered) {
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'btn primary';
      next.textContent = exerciseIndex + 1 < exerciseSet.length ? 'السؤال التالي' : 'إنهاء المجموعة';
      next.addEventListener('click', () => {
        if (exerciseIndex + 1 < exerciseSet.length) {
          exerciseIndex += 1;
          exerciseAnswered = false;
          exerciseResponse = '';
          exerciseCorrect = false;
          renderExercise();
        } else {
          exerciseSet = [];
          container.replaceChildren();
          $('#exerciseStatus').textContent = 'انتهت المجموعة. أنشئ مجموعة أخرى أو راجع دفتر الأخطاء.';
        }
      });
      question.append(next);
    }
    container.append(question);
  }

  function normalizeAnswer(value) {
    return String(value || '').trim().toLowerCase().replace(/[.!؟?]/g, '').replace(/\s+/g, ' ');
  }

  function submitExercise(response, button, options) {
    if (exerciseAnswered) return;
    const item = exerciseSet[exerciseIndex];
    const correct = normalizeAnswer(response) === normalizeAnswer(item.question.answer);
    exerciseAnswered = true;
    exerciseResponse = String(response || '');
    exerciseCorrect = correct;
    if (options) {
      options.querySelectorAll('button').forEach((choice) => {
        choice.disabled = true;
        if (normalizeAnswer(choice.textContent) === normalizeAnswer(item.question.answer)) choice.classList.add('correct');
      });
      if (!correct) button.classList.add('wrong');
    } else {
      button.disabled = true;
    }
    $('#exerciseFeedback').textContent = `${correct ? 'إجابة صحيحة.' : `الإجابة النموذجية: ${item.question.answer}.`} ${item.question.why || ''}`;
    store.recordAnswer({
      lessonId: item.lesson.id,
      lessonTitle: item.lesson.title,
      question: item.question.question,
      response,
      answer: item.question.answer,
      explanation: item.question.why || '',
      category: item.question.type || 'تدريب',
      correct,
    });
    renderExercise();
  }

  $('#generateExercises').addEventListener('click', () => {
    const scope = $('#exerciseScope').value;
    const type = $('#exerciseType').value;
    const count = Number($('#exerciseCount').value) || 10;
    const candidates = [];
    COURSE.lessons.forEach((lesson, lessonIndex) => {
      const unit = Math.ceil((lessonIndex + 1) / 3);
      if (scope.startsWith('unit-') && Number(scope.slice(5)) !== unit) return;
      if (scope.startsWith('lesson-') && Number(scope.slice(7)) !== lessonIndex + 1) return;
      lesson.exercises.forEach((question) => {
        if (type !== 'all' && (question.type || 'سؤال') !== type) return;
        candidates.push({ lesson, lessonIndex, question });
      });
    });
    exerciseSet = candidates.sort(() => Math.random() - 0.5).slice(0, count);
    exerciseIndex = 0;
    exerciseAnswered = false;
    exerciseResponse = '';
    exerciseCorrect = false;
    if (!exerciseSet.length) {
      $('#exerciseStatus').textContent = 'لا توجد أسئلة مطابقة لهذا الاختيار.';
      $('#exerciseQuestion').replaceChildren();
      return;
    }
    store.recordExerciseSet();
    $('#exerciseStatus').textContent = `تم اختيار ${exerciseSet.length} سؤالًا من محتوى الأكاديمية الحالي.`;
    renderExercise();
  });

  function renderMistakes() {
    const state = store.getState();
    const filter = $('#mistakeFilter').value;
    const mistakes = state.mistakes.filter((mistake) =>
      filter === 'all' || (filter === 'resolved' ? mistake.resolved : !mistake.resolved),
    );
    $('#mistakeCount').textContent = `${mistakes.length} نتيجة`;
    const container = $('#mistakeList');
    container.replaceChildren();
    if (!mistakes.length) {
      container.textContent = state.mistakes.length
        ? 'لا توجد أخطاء ضمن هذا المرشح.'
        : 'لم تُسجل أخطاء بعد. ستظهر هنا الإجابات الخاطئة من الدروس والتمارين والامتحانات.';
      return;
    }
    mistakes.slice().reverse().forEach((mistake) => {
      const card = document.createElement('article');
      card.className = 'panel mistake-card';
      const title = document.createElement('h2');
      title.textContent = mistake.question;
      const meta = document.createElement('small');
      meta.className = 'muted';
      meta.textContent = `${mistake.lessonTitle || mistake.lessonId} · ${mistake.category} · تكررت ${mistake.count} مرة`;
      const answer = document.createElement('p');
      answer.textContent = `إجابتك الأخيرة: ${mistake.response || '—'} · النموذج: ${mistake.answer}`;
      const explanation = document.createElement('p');
      explanation.textContent = mistake.explanation;
      card.append(title, meta, answer, explanation);
      if (!mistake.resolved) {
        const done = document.createElement('button');
        done.type = 'button';
        done.className = 'btn secondary';
        done.textContent = 'تمت المراجعة';
        done.addEventListener('click', () => {
          store.markMistakeReviewed(mistake.id);
          renderMistakes();
        });
        card.append(done);
      }
      const practice = document.createElement('button');
      practice.type = 'button';
      practice.className = 'text-btn';
      practice.textContent = 'تدرّب في هذا الدرس';
      practice.addEventListener('click', () => {
        $('#exerciseScope').value = `lesson-${Math.max(1, COURSE.findIndex((lesson) => lesson.id === mistake.lessonId) + 1)}`;
        show('exercise-generator', 'مولد التدريبات');
      });
      card.append(practice);
      container.append(card);
    });
  }
  $('#mistakeFilter').addEventListener('change', renderMistakes);
  renderMistakes();

  function renderBookmarks() {
    const state = store.getState();
    const container = $('#bookmarkList');
    container.replaceChildren();
    if (!state.bookmarks.length) return;
    const heading = document.createElement('h2');
    heading.textContent = 'دروسي المحفوظة';
    container.append(heading);
    for (const id of state.bookmarks) {
      const index = COURSE.lessons.findIndex((lesson) => lesson.id === id);
      if (index < 0) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bookmark-link';
      button.textContent = COURSE.lessons[index].title;
      button.addEventListener('click', () => window.openLesson(index));
      container.append(button);
    }
  }

  function runSearch(query, saveHistory = false) {
    const term = query.trim().toLowerCase();
    if (saveHistory) store.addSearch(term);
    const results = [];
    COURSE.lessons.forEach((lesson, lessonIndex) => {
      const titleText = `${lesson.title} ${lesson.goal || ''}`;
      if (titleText.toLowerCase().includes(term)) results.push({ type: 'lesson', text: titleText, lessonIndex });
      (lesson.explanation || []).forEach((section) => {
        if (`${section.heading} ${section.body}`.toLowerCase().includes(term)) {
          results.push({ type: 'grammar', text: `${section.heading} — ${section.body}`, lessonIndex });
        }
      });
    });
    phraseEntries.forEach((phrase) => {
      if (`${phrase.de} ${phrase.ar}`.toLowerCase().includes(term)) {
        results.push({ type: 'vocabulary', text: `${phrase.de} — ${phrase.ar}`, lessonIndex: phrase.lessonIndex });
      }
    });
    const state = store.getState();
    Object.entries(state.notes).forEach(([lessonId, note]) => {
      if (note.toLowerCase().includes(term)) {
        const lessonIndex = COURSE.lessons.findIndex((lesson) => lesson.id === lessonId);
        if (lessonIndex >= 0) results.push({ type: 'note', text: note, lessonIndex });
      }
    });
    const container = $('#searchResults');
    container.replaceChildren();
    if (!term) {
      state.searchHistory.forEach((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'filter-chip';
        button.textContent = item;
        button.addEventListener('click', () => {
          $('#globalSearchInput').value = item;
          runSearch(item, true);
        });
        container.append(button);
      });
      renderBookmarks();
      return;
    }
    results.slice(0, 60).forEach((result) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      const category = document.createElement('small');
      category.textContent = `${result.type} · الدرس ${result.lessonIndex + 1}`;
      const text = document.createElement('span');
      text.textContent = result.text;
      button.append(category, text);
      button.addEventListener('click', () => {
        if (result.type === 'vocabulary') {
          show('vocabulary', 'مفرداتي');
          $('#vocabSearch').value = term;
          $('#vocabSearch').dispatchEvent(new Event('input'));
        } else if (result.type === 'grammar') {
          show('grammar', 'مركز القواعد');
          $('#grammarSearch').value = term;
          renderGrammar();
        } else {
          window.openLesson(result.lessonIndex);
        }
      });
      container.append(button);
    });
    if (!results.length) container.textContent = 'لا توجد نتائج في محتوى الأكاديمية أو ملاحظاتك.';
    renderBookmarks();
  }

  $('#globalSearchForm').addEventListener('submit', (event) => {
    event.preventDefault();
    runSearch($('#globalSearchInput').value, true);
  });
  $('#globalSearchInput').addEventListener('input', () => {
    const value = $('#globalSearchInput').value;
    if (value.trim().length >= 2) runSearch(value);
    else runSearch('');
  });
  renderBookmarks();

  function attachLessonTools(lessonIndex) {
    const lesson = COURSE.lessons[lessonIndex];
    if (!lesson) return;
    const head = $('#lessonBody .lesson-head');
    if (!head || $('#lessonStudyTools')) return;
    const state = store.getState();
    const tools = document.createElement('div');
    tools.id = 'lessonStudyTools';
    tools.className = 'lesson-study-tools';
    const bookmark = document.createElement('button');
    bookmark.type = 'button';
    bookmark.className = 'btn secondary';
    const updateBookmark = () => {
      bookmark.textContent = store.getState().bookmarks.includes(lesson.id) ? '★ محفوظ للمراجعة' : '☆ احفظ الدرس';
    };
    updateBookmark();
    bookmark.addEventListener('click', () => {
      store.toggleBookmark(lesson.id);
      updateBookmark();
      renderBookmarks();
    });
    const note = document.createElement('textarea');
    note.rows = 2;
    note.maxLength = 2000;
    note.placeholder = 'ملاحظة شخصية لهذا الدرس...';
    note.setAttribute('aria-label', 'ملاحظة شخصية للدرس');
    note.value = state.notes[lesson.id] || '';
    let saveTimer;
    note.addEventListener('input', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const saved = store.setNote(lesson.id, note.value);
        note.dataset.saved = String(saved);
      }, 250);
    });
    tools.append(bookmark, note);
    head.append(tools);
  }
  const originalOpenLesson = window.openLesson;
  window.openLesson = function openLessonWithNotes(index) {
    originalOpenLesson(index);
    attachLessonTools(index);
  };
  if (Number.isInteger(window.activeLessonIndex)) attachLessonTools(window.activeLessonIndex);

  function updateExamControls() {
    if ($('#examSetup')) return;
    const setup = document.createElement('div');
    setup.id = 'examSetup';
    setup.className = 'panel exam-setup';
    setup.innerHTML = '<h2>إعداد الاختبار</h2><div class="learning-filters"><label>النطاق<select id="examScope"><option value="all">كل المنهج</option></select></label><label>عدد الأسئلة<select id="examCount"><option>10</option><option>20</option><option selected>30</option><option>50</option></select></label><label>المدة<select id="examDuration"><option value="0">دون مؤقت</option><option value="15">15 دقيقة</option><option value="30" selected>30 دقيقة</option><option value="45">45 دقيقة</option></select></label></div><small class="muted">الأسئلة والنتائج من بنك الأكاديمية الحالي فقط.</small>';
    $('#exam').insertBefore(setup, $('#examBody'));
    const scope = $('#examScope');
    for (let unit = 1; unit <= 4; unit += 1) scope.add(new Option(`الوحدة ${unit}`, `unit-${unit}`));
    COURSE.lessons.forEach((lesson, index) => scope.add(new Option(`الدرس ${index + 1}: ${lesson.title}`, `lesson-${index + 1}`)));
    const history = document.createElement('div');
    history.id = 'examHistoryPanel';
    history.className = 'panel exam-history';
    $('#exam').append(history);
    renderExamHistory();
  }

  function renderExamHistory() {
    const panel = $('#examHistoryPanel');
    if (!panel) return;
    const progress = (() => {
      try { return JSON.parse(localStorage.getItem('germanA11AcademyProgress') || '{}'); } catch { return {}; }
    })();
    const history = progress.examHistory || (progress.lastExam ? [progress.lastExam] : []);
    panel.replaceChildren();
    const heading = document.createElement('h2');
    heading.textContent = 'سجل الامتحانات';
    panel.append(heading);
    if (!history.length) {
      panel.append(document.createTextNode('لم تُسجل نتائج امتحانات بعد.'));
      return;
    }
    history.slice(0, 10).forEach((result) => {
      const item = document.createElement('p');
      item.textContent = `${new Date(result.date).toLocaleDateString()} · ${result.correct}/${result.total} (${result.pct}%) · ${result.scope || 'المنهج الكامل'}`;
      panel.append(item);
    });
  }
  updateExamControls();

  const originalFinishExam = window.finishExam;
  window.finishExam = function finishExamWithTracking() {
    let previous;
    try { previous = JSON.parse(localStorage.getItem('germanA11ExamState') || 'null'); } catch { previous = null; }
    originalFinishExam();
    if (!previous?.items?.length) return;
    const correct = previous.items.reduce((count, item, index) =>
      count + (normalizeAnswer(previous.answers?.[index]) === normalizeAnswer(item.answer) ? 1 : 0), 0);
    const mistakes = previous.items.flatMap((item, index) => {
      const response = previous.answers?.[index] ?? '';
      if (normalizeAnswer(response) === normalizeAnswer(item.answer)) return [];
      const lesson = COURSE.lessons[item.lesson - 1];
      return [{
        lessonId: lesson?.id || '',
        lessonTitle: lesson?.title || item.lessonTitle || '',
        category: item.type || 'امتحان',
        question: item.question,
        response,
        answer: item.answer,
        explanation: item.why || '',
      }];
    });
    store.recordExam({
      correct,
      total: previous.items.length,
      percent: Math.round(correct / previous.items.length * 100),
      scope: previous.scope,
      mistakes,
    });
    renderExamHistory();
  };

  function trackLessonAnswer(questionIndex, response, correct, activityKind = 'exercise') {
    const lessonIndex = Number.isInteger(window.activeLessonIndex) ? window.activeLessonIndex : 0;
    const lesson = COURSE.lessons[lessonIndex];
    const question = lesson?.exercises?.[questionIndex];
    if (!question || !lesson) return;
    store.recordAnswer({
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      question: question.question,
      response,
      answer: question.answer,
      explanation: question.why || '',
      category: question.type || 'تدريب',
      correct,
      activityKind,
    });
  }

  const originalAnswer = window.answer;
  window.answer = function answerWithTracking(questionIndex, button) {
    const lessonIndex = Number.isInteger(window.activeLessonIndex) ? window.activeLessonIndex : 0;
    const expected = COURSE.lessons[lessonIndex]?.exercises?.[questionIndex]?.answer;
    const response = button?.textContent?.trim() || '';
    const result = originalAnswer(questionIndex, button);
    trackLessonAnswer(questionIndex, response, response.trim() === String(expected).trim());
    return result;
  };
  const originalCheck = window.check;
  window.check = function checkWithTracking(questionIndex) {
    const lessonIndex = Number.isInteger(window.activeLessonIndex) ? window.activeLessonIndex : 0;
    const value = $(`#a${questionIndex}`)?.value || '';
    const expected = COURSE.lessons[lessonIndex]?.exercises?.[questionIndex]?.answer;
    const normalize = (text) => String(text || '').trim().toLowerCase().replace(/[.!؟?]/g, '');
    const result = originalCheck(questionIndex);
    trackLessonAnswer(questionIndex, value, normalize(value) === normalize(expected));
    return result;
  };

  function renderLearningAnalytics() {
    const state = store.getState();
    let panel = $('#learningAnalytics');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'learningAnalytics';
      panel.className = 'panel learning-analytics';
      $('#analyticsContent').append(panel);
    }
    const accuracy = state.metrics.attempts
      ? Math.round(state.metrics.correct / state.metrics.attempts * 100)
      : 0;
    panel.replaceChildren();
    const heading = document.createElement('h2');
    heading.textContent = 'نشاط التعلم الفعلي';
    panel.append(heading);
    const stats = document.createElement('div');
    stats.className = 'analytics-cards';
    [
      ['محاولات مسجلة', state.metrics.attempts],
      ['دقة الإجابات', `${accuracy}%`],
      ['أخطاء للمراجعة', state.mistakes.filter((item) => !item.resolved).length],
      ['إجابات استماع', state.metrics.listening],
      ['نصوص صُححت', state.metrics.writings],
      ['مجموعات تدريب', state.metrics.exerciseSets],
    ].forEach(([label, value]) => {
      const card = document.createElement('div');
      card.className = 'analytics-card';
      const title = document.createElement('small');
      title.textContent = label;
      const number = document.createElement('strong');
      number.textContent = value;
      card.append(title, number);
      stats.append(card);
    });
    panel.append(stats);
    const categoryCounts = state.mistakes.filter((item) => !item.resolved).reduce((map, item) => {
      map.set(item.category, (map.get(item.category) || 0) + item.count);
      return map;
    }, new Map());
    const weak = document.createElement('div');
    weak.className = 'analytics-breakdown';
    const weakHeading = document.createElement('h3');
    weakHeading.textContent = 'المهارات الأكثر حاجة للمراجعة';
    weak.append(weakHeading);
    const weakCategories = [...categoryCounts].sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (weakCategories.length) {
      weakCategories.forEach(([category, count]) => {
        const row = document.createElement('p');
        row.textContent = `${category}: ${count} إجابة خاطئة مسجلة`;
        weak.append(row);
      });
    } else {
      const empty = document.createElement('p');
      empty.textContent = 'لا توجد أخطاء غير مراجعة حتى الآن.';
      weak.append(empty);
    }
    panel.append(weak);
    const activity = document.createElement('div');
    activity.className = 'weekly-activity';
    const activityHeading = document.createElement('h3');
    activityHeading.textContent = 'النشاط المسجل خلال آخر 7 أيام';
    activity.append(activityHeading);
    const today = new Date();
    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      return { key, count: state.activity.filter((item) => item.date === key).length };
    });
    const maxActivity = Math.max(1, ...daily.map((day) => day.count));
    daily.forEach((day) => {
      const row = document.createElement('div');
      row.className = 'activity-day';
      const label = document.createElement('span');
      label.textContent = new Date(`${day.key}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
      const track = document.createElement('div');
      track.className = 'activity-track';
      const bar = document.createElement('span');
      bar.style.width = `${Math.round(day.count / maxActivity * 100)}%`;
      track.append(bar);
      const count = document.createElement('b');
      count.textContent = String(day.count);
      row.append(label, track, count);
      activity.append(row);
    });
    panel.append(activity);
    const xp = document.createElement('p');
    xp.textContent = `إجمالي نقاط الممارسة المكتسبة: ${state.xp} XP.`;
    panel.append(xp);
  }

  function renderDashboardRecommendation() {
    const state = store.getState();
    const progress = (() => {
      try { return JSON.parse(localStorage.getItem('germanA11AcademyProgress') || '{}'); } catch { return {}; }
    })();
    const recommendation = store.getRecommendation(COURSE.lessons, progress);
    let card = $('#adaptiveRecommendation');
    if (!card) {
      card = document.createElement('article');
      card.id = 'adaptiveRecommendation';
      card.className = 'panel adaptive-recommendation';
      $('.dashboard-grid').after(card);
    }
    card.replaceChildren();
    const heading = document.createElement('h3');
    heading.textContent = 'خطوتك التالية';
    const detail = document.createElement('p');
    let actionLabel = 'افتح الدرس';
    if (recommendation.type === 'mistakes') {
      detail.textContent = `لديك ${recommendation.count} إجابة تحتاج مراجعة في ${recommendation.lesson.title}.`;
      actionLabel = 'راجع دفتر الأخطاء';
    } else if (recommendation.type === 'review') {
      detail.textContent = recommendation.due
        ? `لديك ${recommendation.due} عبارة حان وقت مراجعتها.`
        : 'أكملت الدروس؛ اختر عبارة لمراجعتها أو أعد اختبارًا.';
      actionLabel = 'افتح المفردات';
    } else {
      detail.textContent = `الدرس المقترح وفق تقدمك الحالي: ${recommendation.lesson?.title || '—'}.`;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn primary';
    button.textContent = actionLabel;
    button.addEventListener('click', () => {
      if (recommendation.type === 'mistakes') show('mistakes', 'دفتر الأخطاء');
      else if (recommendation.type === 'review') show('vocabulary', 'مفرداتي');
      else window.openLesson(recommendation.lessonIndex);
    });
    card.append(heading, detail, button);
    let challenge = $('#dailyChallenge');
    if (!challenge) {
      challenge = document.createElement('article');
      challenge.id = 'dailyChallenge';
      challenge.className = 'panel daily-challenge';
      card.after(challenge);
    }
    const practiceToday = store.getDailyCount();
    const challengeGoal = 5;
    const challengeDone = store.getState().rewardedChallengeDate === new Date().toISOString().slice(0, 10);
    challenge.innerHTML = `<span class="eyebrow">DAILY PRACTICE</span><h3>تحدي اليوم</h3><p>${challengeDone ? 'اكتمل التحدي! حصلت على 5 XP إضافية.' : `أجب عن ${challengeGoal} أسئلة اليوم: ${Math.min(practiceToday, challengeGoal)} / ${challengeGoal}.`}</p><div class="progress-line"><span style="width:${Math.min(100, practiceToday / challengeGoal * 100)}%"></span></div>`;
    const xp = Number(progress.xp) || 0;
    const xpElement = $('#xp');
    if (xpElement) xpElement.textContent = String(xp + state.xp);
    renderLearningAnalytics();
    renderMistakes();
    renderReviewCard();
    renderLearningBadges();
  }

  function renderLearningBadges() {
    const container = $('#achievementGrid');
    if (!container) return;
    container.querySelectorAll('.learning-achievement').forEach((item) => item.remove());
    const state = store.getState();
    const accuracy = state.metrics.attempts
      ? state.metrics.correct / state.metrics.attempts
      : 0;
    const reviews = state.activity.filter((item) => item.kind === 'vocabulary-review').length;
    const badges = [
      ['🧩', 'محاولات أولى', 'أكمل 10 محاولات تدريبية', state.metrics.attempts >= 10],
      ['🎯', 'إجابات دقيقة', 'حقق دقة 80% بعد 20 محاولة على الأقل', state.metrics.attempts >= 20 && accuracy >= 0.8],
      ['🔁', 'مراجع المفردات', 'راجع 10 عبارات بالمراجعة المتباعدة', reviews >= 10],
    ];
    for (const [icon, title, description, unlocked] of badges) {
      const card = document.createElement('article');
      card.className = `achievement learning-achievement ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `<div class="medal">${icon}</div><h3>${title}</h3><p>${description}</p><small>${unlocked ? 'تم فتح الإنجاز' : 'لم يُفتح بعد'}</small>`;
      container.append(card);
    }
  }

  window.addEventListener('momente-learning-update', renderDashboardRecommendation);
  const oldStats = window.stats;
  window.stats = function statsWithLearningTools() {
    oldStats();
    renderDashboardRecommendation();
  };
  renderDashboardRecommendation();

  function addPreferenceControls() {
    const settings = $('#settings .settings-panel');
    const panel = document.createElement('section');
    panel.className = 'backup-panel learning-preferences';
    panel.innerHTML = '<h3>تفضيلات التدريب والخدمات</h3><div class="learning-filters"><label>سرعة النطق<input id="savedSpeechRate" type="range" min="0.7" max="1.15" step="0.05"></label><label>اسم العرض<input id="displayName" maxlength="40" type="text" placeholder="اسمك"></label></div><p id="providerStatus" class="learning-status" role="status">جارٍ فحص مزود AI…</p><p id="connectionStatus" class="learning-status" role="status"></p><button class="btn secondary" type="button" id="checkProviderStatus">تحديث حالة مزود AI</button><button class="btn secondary" type="button" id="checkPwaUpdate">التحقق من تحديث التطبيق</button>';
    settings.append(panel);
    const prefs = store.getState().preferences;
    $('#savedSpeechRate').value = String(prefs.speechRate || 0.9);
    $('#displayName').value = prefs.displayName || '';
    $('#savedSpeechRate').addEventListener('input', () => {
      $('#voiceSpeed').value = $('#savedSpeechRate').value;
      store.setPreference('speechRate', Number($('#savedSpeechRate').value));
    });
    const updateDisplayName = () => {
      const name = store.getState().preferences.displayName;
      const greeting = $('#home .hero-kicker');
      if (greeting) greeting.textContent = name ? `WILLKOMMEN · أهلاً ${name}` : 'WILLKOMMEN · أهلاً بك من جديد';
    };
    $('#displayName').addEventListener('change', () => {
      store.setPreference('displayName', $('#displayName').value.trim());
      updateDisplayName();
    });
    $('#checkProviderStatus').addEventListener('click', checkProviders);
    $('#checkPwaUpdate').addEventListener('click', checkPwaUpdate);
    checkProviders();
    updateConnectionStatus();
    updateDisplayName();
  }

  async function checkProviders() {
    const status = $('#providerStatus');
    if (!status) return;
    status.textContent = 'جارٍ فحص إعدادات المزود…';
    try {
      const response = await fetch('/api/ai', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.providers) throw new Error('تعذر الحصول على حالة المزود.');
      const labels = { sensenova: 'SenseNova', gemini: 'Gemini', openai: 'OpenAI', manus: 'Manus' };
      const ready = Object.entries(data.providers).filter(([, enabled]) => enabled).map(([name]) => labels[name]);
      status.textContent = ready.length
        ? `المزودون المهيؤون: ${ready.join('، ')}. لا يعرض هذا الفحص المفاتيح ولا يختبر الاتصال الفعلي.`
        : 'لا يوجد مزود AI مهيأ. أضف مفاتيح البيئة على الخادم لاستخدام التصحيح والمحادثة.';
    } catch {
      status.textContent = 'تعذر فحص مزود AI. تحقق من اتصال الشبكة وإعدادات الخادم.';
      status.dataset.state = 'error';
    }
  }

  async function checkPwaUpdate() {
    const status = $('#connectionStatus');
    if (!('serviceWorker' in navigator)) {
      status.textContent = 'هذا المتصفح لا يدعم Service Worker.';
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      if (!registration) {
        status.textContent = 'لم يتم تسجيل Service Worker حتى الآن.';
        return;
      }
      await registration.update();
      status.textContent = 'تم فحص تحديث التطبيق. يُطبّق التحديث بعد تفعيله وإعادة تحميل الصفحة.';
    } catch {
      status.textContent = 'تعذر التحقق من التحديث؛ تحقق من الاتصال.';
      status.dataset.state = 'error';
    }
  }

  function updateConnectionStatus() {
    const status = $('#connectionStatus');
    if (!status) return;
    status.textContent = navigator.onLine
      ? 'الاتصال متاح. AI يحتاج الإنترنت؛ الملفات الثابتة مخزنة للاستخدام دون اتصال بعد أول تحميل.'
      : 'أنت دون اتصال. الدروس المخزنة متاحة؛ ميزات AI والتعرف الصوتي المعتمد على الشبكة غير متاحة.';
  }
  window.addEventListener('online', updateConnectionStatus);
  window.addEventListener('offline', updateConnectionStatus);
  addPreferenceControls();
})();
