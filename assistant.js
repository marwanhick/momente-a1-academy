(() => {
  const $ = (selector) => document.querySelector(selector);
  const assistantState = { history: [], pending: false, listening: false, voiceReply: false, recognition: null };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const textToHtml = (value) => esc(value).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
  const providerNames = { sensenova: 'SenseNova', openai: 'OpenAI', gemini: 'Google Gemini', manus: 'Momente AI' };

  function lessonContext() { return window.COURSE?.lessons?.[window.activeLessonIndex ?? 0] || {}; }
  function questionContext(questionIndex) { const lesson = lessonContext(); return Number.isInteger(questionIndex) ? lesson.exercises?.[questionIndex] || null : null; }
  function addMessage(role, text, meta = '') {
    const box = $('#assistantMessages'); if (!box) return;
    const item = document.createElement('article'); item.className = `assistant-message ${role}`;
    item.innerHTML = `<span class="assistant-avatar">${role === 'assistant' ? '✦' : 'أنت'}</span><div><div class="assistant-meta">${role === 'assistant' ? 'مساعد Momente' : 'سؤالك'}${meta ? ` · ${esc(meta)}` : ''}</div><p>${role === 'assistant' ? textToHtml(text) : esc(text)}</p></div>`;
    box.appendChild(item); box.scrollTop = box.scrollHeight;
  }
  function setLoading(value) {
    assistantState.pending = value;
    const submit = $('#assistantSubmit'); const input = $('#assistantInput');
    if (submit) { submit.disabled = value; submit.innerHTML = value ? '<span class="spinner"></span>جاري التفكير' : 'اسأل المساعد <b>←</b>'; }
    if (input) input.disabled = value;
    document.querySelectorAll('[data-ai-prompt]').forEach((button) => { button.disabled = value; });
  }
  function setVoiceStatus(text = '', active = false) {
    const button = $('#assistantVoice'); if (!button) return;
    button.classList.toggle('is-listening', active); button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'اضغط لإيقاف الاستماع' : 'تحدث مع المساعد';
    button.textContent = active ? '⏹' : '🎙';
    const input = $('#assistantInput'); if (input && text) input.placeholder = text;
  }
  function stopSpeaking() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
  function speak(text) {
    if (!('speechSynthesis' in window) || !text) return;
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(String(text).replace(/[*_`#]/g, ''));
    utterance.lang = /[\u0600-\u06ff]/.test(text) ? 'ar-EG' : 'de-DE'; utterance.rate = 0.93; utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((voice) => voice.lang?.toLowerCase().startsWith(utterance.lang.slice(0, 2)));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
  }
  async function ask(message, question = null, speakResponse = false) {
    const clean = String(message || '').trim(); if (!clean || assistantState.pending) return;
    addMessage('user', clean); setLoading(true);
    try {
      const response = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: clean, lesson: lessonContext(), question, history: assistantState.history }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || 'تعذر الاتصال بالمساعد.');
      assistantState.history.push({ role: 'user', content: clean }, { role: 'assistant', content: data.answer });
      addMessage('assistant', data.answer, providerNames[data.provider] || lessonContext().title || 'A1.1');
      if (speakResponse || assistantState.voiceReply) speak(data.answer);
    } catch (error) {
      const message = error.message || 'حصلت مشكلة بسيطة.'; addMessage('assistant', `${message}\nجرّب مرة أخرى بعد لحظات.`, 'تنبيه');
      if (speakResponse) speak(message);
    } finally { setLoading(false); $('#assistantInput')?.focus(); }
  }
  function startListening() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setVoiceStatus('التعرف الصوتي غير متاح؛ اكتب سؤالك هنا.'); $('#assistantInput')?.focus(); return; }
    if (assistantState.listening) { assistantState.recognition?.stop(); return; }
    const recognition = new Recognition(); assistantState.recognition = recognition; recognition.lang = 'ar-EG'; recognition.interimResults = true; recognition.continuous = false;
    let transcript = '';
    recognition.onstart = () => { assistantState.listening = true; setVoiceStatus('بسمعك... اتكلم دلوقتي', true); };
    recognition.onresult = (event) => { transcript = Array.from(event.results).map((result) => result[0].transcript).join(''); const input = $('#assistantInput'); if (input) input.value = transcript; };
    recognition.onerror = () => { assistantState.listening = false; setVoiceStatus('مش قادر أسمعك؛ اكتب سؤالك لو الميكروفون غير مدعوم.'); };
    recognition.onend = () => { assistantState.listening = false; setVoiceStatus(''); if (transcript.trim()) { assistantState.voiceReply = true; ask(transcript, null, true); } };
    try { recognition.start(); } catch { setVoiceStatus('افتح صلاحية الميكروفون أو استخدم الكتابة.'); }
  }
  window.askAIAboutQuestion = (questionIndex) => { const question = questionContext(questionIndex); if (!question) return; navToAssistant(); ask(`اشرح لي هذا السؤال خطوة بخطوة، ولماذا الإجابة الصحيحة هي «${question.answer}»؟`, question); };
  function navToAssistant() { if (typeof show === 'function') show('ai', 'مساعد AI'); document.querySelectorAll('.nav button,.mobile-dock button').forEach((button) => button.classList.toggle('active', button.dataset.v === 'ai')); }
  function init() {
    document.querySelectorAll('[data-ai-prompt]').forEach((button) => button.addEventListener('click', () => ask(button.dataset.aiPrompt)));
    $('#assistantForm')?.addEventListener('submit', (event) => { event.preventDefault(); const input = $('#assistantInput'); const message = input?.value || ''; if (input) input.value = ''; ask(message); });
    $('#assistantVoice')?.addEventListener('click', startListening);
    $('#openAIFromHome')?.addEventListener('click', navToAssistant);
    addMessage('assistant', 'أهلًا! أنا مساعدك في Momente. اسألني عن قاعدة، كلمة، أو سؤال من الدرس الحالي، أو اضغط على الميكروفون واتكلم وأنا هشرح لك بالعربي وبطريقة مناسبة لمستوى A1.1.');
    if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = () => {};
  }
  init();
})();
