(() => {
  const $ = (selector) => document.querySelector(selector);
  const STORAGE_KEY = 'momenteVoiceTurns';
  const MAX_TURNS = 20;
  const recognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let isRecording = false;
  let pending = false;
  let turns = [];

  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(stored)) {
      turns = stored.filter((turn) =>
        turn && ['user', 'assistant'].includes(turn.role) &&
        typeof turn.text === 'string' && turn.text.length <= 1200,
      ).slice(-MAX_TURNS);
    }
  } catch {
    turns = [];
  }

  function setStatus(message, state = '') {
    const status = $('#voiceStatus');
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state;
  }

  function saveTurns() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(turns.slice(-MAX_TURNS)));
    } catch {
      setStatus('تعذر حفظ سجل المحادثة على هذا الجهاز؛ يمكنك متابعة التدريب دون حفظ.', 'error');
    }
  }

  function renderTurns() {
    const container = $('#voiceMessages');
    if (!container) return;
    container.replaceChildren();

    if (!turns.length) {
      const empty = document.createElement('p');
      empty.className = 'voice-empty';
      empty.textContent = 'ستظهر جولات المحادثة هنا بعد إرسال أول جملة.';
      container.append(empty);
      return;
    }

    for (const turn of turns) {
      const article = document.createElement('article');
      article.className = `voice-message ${turn.role}`;
      const label = document.createElement('span');
      label.className = 'voice-message-label';
      label.textContent = turn.role === 'user' ? 'جملتك' : 'Momente AI · بالألمانية';
      const text = document.createElement('p');
      text.textContent = turn.text;
      text.dir = turn.role === 'assistant' ? 'ltr' : 'auto';
      article.append(label, text);

      if (turn.role === 'assistant' && turn.translation) {
        const translation = document.createElement('p');
        translation.className = 'voice-translation';
        translation.textContent = `المعنى: ${turn.translation}`;
        article.append(translation);
      }
      if (turn.role === 'assistant' && turn.correction) {
        const correction = document.createElement('p');
        correction.className = 'voice-correction';
        correction.textContent = `ملاحظة: ${turn.correction}`;
        article.append(correction);
      }
      container.append(article);
    }
    container.scrollTop = container.scrollHeight;
  }

  function syncRecordingButtons() {
    $('#voiceRecord').disabled = isRecording || pending;
    $('#voiceStop').disabled = !isRecording;
    $('#voiceSend').disabled = pending || isRecording;
    $('#voiceInput').disabled = pending;
    $('#voiceScenario').disabled = pending;
  }

  function updateVoices() {
    const select = $('#voiceSelect');
    if (!select || !('speechSynthesis' in window)) return;
    const selected = select.value;
    const voices = window.speechSynthesis.getVoices().filter((voice) =>
      voice.lang.toLowerCase().startsWith('de'),
    );
    select.replaceChildren(new Option('الصوت الافتراضي للجهاز', ''));
    for (const voice of voices) {
      select.add(new Option(`${voice.name} (${voice.lang})`, voice.voiceURI));
    }
    if (voices.some((voice) => voice.voiceURI === selected)) select.value = selected;
    if (!voices.length) {
      $('#voiceSupportNote').textContent = 'لم يعثر الجهاز على صوت ألماني مخصص؛ سيستخدم الصوت الافتراضي إن توفر.';
    }
  }

  function speakGerman(text) {
    if (!('speechSynthesis' in window)) {
      setStatus('النطق الصوتي غير مدعوم في هذا المتصفح؛ يمكنك قراءة الرد الألماني.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    utterance.rate = Number($('#voiceSpeed').value) || 0.9;
    const selectedVoice = window.speechSynthesis.getVoices()
      .find((voice) => voice.voiceURI === $('#voiceSelect').value);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.onerror = () => setStatus('تعذر تشغيل الصوت؛ يمكنك متابعة قراءة الرد.', 'warning');
    window.speechSynthesis.speak(utterance);
  }

  function recognitionErrorMessage(code) {
    const messages = {
      'not-allowed': 'لم تسمح للمتصفح باستخدام الميكروفون. غيّر الصلاحية أو اكتب الجملة يدويًا.',
      'service-not-allowed': 'خدمة التعرف الصوتي غير مسموحة في هذا المتصفح.',
      'audio-capture': 'لم يتم العثور على ميكروفون صالح.',
      'no-speech': 'لم نلتقط كلامًا واضحًا. حاول مجددًا أو اكتب الجملة.',
      network: 'تعذر الاتصال بخدمة التعرف الصوتي. تحقق من الإنترنت أو اكتب الجملة.',
      aborted: 'تم إيقاف التسجيل.',
    };
    return messages[code] || 'تعذر التعرف على الكلام. يمكنك كتابة الجملة بدلًا من التسجيل.';
  }

  function startRecording() {
    if (!recognitionApi) {
      setStatus('التعرف الصوتي غير مدعوم هنا. اكتب الجملة الألمانية في الحقل لإكمال التدريب.', 'warning');
      $('#voiceInput').focus();
      return;
    }
    if (!window.isSecureContext && location.hostname !== 'localhost') {
      setStatus('يتطلب الميكروفون اتصالًا آمنًا (HTTPS). يمكنك الكتابة بدلًا من التسجيل.', 'warning');
      return;
    }

    recognition = new recognitionApi();
    recognition.lang = 'de-DE';
    recognition.interimResults = true;
    recognition.continuous = false;
    let finalTranscript = '';
    const input = $('#voiceInput');

    recognition.onstart = () => {
      isRecording = true;
      input.value = '';
      setStatus('جارٍ الاستماع بالألمانية… تحدث بوضوح، ثم راجع النص قبل إرساله.', 'recording');
      syncRecordingButtons();
    };
    recognition.onresult = (event) => {
      let interimTranscript = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) finalTranscript += result[0].transcript;
        else interimTranscript += result[0].transcript;
      }
      input.value = `${finalTranscript}${interimTranscript}`.trim();
    };
    recognition.onerror = (event) => {
      setStatus(recognitionErrorMessage(event.error), 'warning');
    };
    recognition.onend = () => {
      isRecording = false;
      syncRecordingButtons();
      if (input.value.trim()) {
        setStatus('راجع النص الذي التقطه المتصفح وعدّله إن لزم، ثم أرسله.', 'ready');
      } else if ($('#voiceStatus').dataset.state === 'recording') {
        setStatus('لم يلتقط المتصفح نصًا. حاول مجددًا أو اكتب جملتك.', 'warning');
      }
    };

    try {
      recognition.start();
    } catch {
      isRecording = false;
      syncRecordingButtons();
      setStatus('تعذر بدء التسجيل. أغلق أي تسجيل آخر وحاول مجددًا.', 'warning');
    }
  }

  async function sendTurn(event) {
    event.preventDefault();
    const input = $('#voiceInput');
    const message = input.value.trim();
    if (!message || pending) return;
    if (message.length > 1000) {
      setStatus('اجعل الجملة أقصر من 1000 حرف ثم أرسلها.', 'warning');
      return;
    }

    pending = true;
    syncRecordingButtons();
    setStatus('Momente AI يجهّز ردًا ألمانيًا قصيرًا…', 'thinking');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const history = turns.slice(-8).map((turn) => ({
        role: turn.role,
        content: turn.text,
      }));
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'voice',
          message,
          history,
          lesson: window.COURSE?.lessons?.[window.activeLessonIndex ?? 0] || {},
          voice: {
            scenario: $('#voiceScenario').value,
            corrections: $('#voiceCorrections').checked,
            translation: $('#voiceTranslation').checked,
          },
        }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || 'المساعد غير متاح الآن.');
      const voiceReply = data.voice || { reply: data.answer || '' };
      if (typeof voiceReply.reply !== 'string' || !voiceReply.reply.trim()) {
        throw new Error('لم يصل رد صوتي صالح. حاول مرة أخرى.');
      }

      turns.push({ role: 'user', text: message });
      turns.push({
        role: 'assistant',
        text: voiceReply.reply.trim(),
        translation: $('#voiceTranslation').checked ? String(voiceReply.translation || '') : '',
        correction: $('#voiceCorrections').checked ? String(voiceReply.correction || '') : '',
      });
      turns = turns.slice(-MAX_TURNS);
      saveTurns();
      renderTurns();
      input.value = '';
      setStatus('وصل الرد. يمكنك الاستماع إليه أو إرسال جملة أخرى.', 'ready');
      speakGerman(voiceReply.reply.trim());
    } catch (error) {
      const messageText = error.name === 'AbortError'
        ? 'استغرق الرد وقتًا طويلًا. تحقق من الاتصال ثم أعد المحاولة.'
        : error.message || 'تعذر الاتصال بالمساعد. حاول مجددًا.';
      setStatus(messageText, 'error');
    } finally {
      clearTimeout(timeout);
      pending = false;
      syncRecordingButtons();
    }
  }

  function addNavigationButton(container, mobile = false) {
    if (!container || container.querySelector('[data-v="voice"]')) return;
    const button = document.createElement('button');
    button.dataset.v = 'voice';
    button.setAttribute('aria-label', 'مختبر المحادثة الصوتية');
    if (mobile) {
      button.innerHTML = '🎙<small>الصوت</small>';
      const aiButton = container.querySelector('[data-v="ai"]');
      container.insertBefore(button, aiButton);
      container.querySelector('[data-v="analytics"]')?.remove();
    } else {
      button.innerHTML = '🎙 <span>مختبر الصوت</span>';
      container.append(button);
    }
    button.addEventListener('click', () => {
      show('voice', 'مختبر المحادثة الصوتية');
      document.querySelectorAll('.mobile-dock button').forEach((item) =>
        item.classList.toggle('active', item.dataset.v === 'voice'),
      );
    });
  }

  addNavigationButton(document.querySelector('.nav'));
  addNavigationButton(document.querySelector('.mobile-dock'), true);
  $('#voiceRecord').addEventListener('click', startRecording);
  $('#voiceStop').addEventListener('click', () => recognition?.stop());
  $('#voiceForm').addEventListener('submit', sendTurn);
  $('#voiceStopSpeech').addEventListener('click', () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  });
  $('#voiceClear').addEventListener('click', () => {
    if (!turns.length || !window.confirm('هل تريد مسح سجل المحادثة الصوتية المحفوظ على هذا الجهاز؟')) return;
    turns = [];
    saveTurns();
    renderTurns();
    setStatus('تم مسح سجل المحادثة.', 'ready');
  });
  renderTurns();
  syncRecordingButtons();
  updateVoices();
  if ('speechSynthesis' in window) window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
  if (!recognitionApi) {
    setStatus('التعرف الصوتي غير متاح في هذا المتصفح؛ استخدم الكتابة اليدوية، وسيبقى نطق الرد متاحًا إن دعمه الجهاز.', 'warning');
  }
})();
