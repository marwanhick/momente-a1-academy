const PROVIDERS = {
  sensenova: { key: "SENSENOVA_API_KEY", base: "https://token.sensenova.ai/v1", model: process.env.SENSENOVA_MODEL || "sensenova-6.9-flash" },
  gemini: { key: "GEMINI_API_KEY", model: process.env.GEMINI_MODEL || "gemini-2.5-flash" },
  openai: { key: "OPENAI_API_KEY", base: "https://api.openai.com/v1", model: process.env.OPENAI_MODEL || "gpt-4.1-mini" },
  manus: { key: "BUILT_IN_FORGE_API_KEY", base: process.env.BUILT_IN_FORGE_API_URL, model: process.env.MANUS_MODEL || "gpt-4.1-mini" }
};
const PROVIDER_TIMEOUT_MS = 6500;

function messagesFor(payload) {
  const lesson = payload.lesson || {};
  const question = payload.question || null;
  const voiceMode = payload.mode === "voice";
  const writingMode = payload.mode === "writing";
  const voiceOptions = payload.voice && typeof payload.voice === "object" ? payload.voice : {};
  const lessonContext = {
    id: typeof lesson.id === "string" ? lesson.id : "",
    title: typeof lesson.title === "string" ? lesson.title.slice(0, 180) : "",
    page: Number.isInteger(lesson.page) ? lesson.page : null,
    goal: typeof lesson.goal === "string" ? lesson.goal.slice(0, 500) : "",
    explanation: Array.isArray(lesson.explanation)
      ? lesson.explanation.slice(0, 8).map((item) => ({
        heading: String(item?.heading || "").slice(0, 120),
        body: String(item?.body || "").slice(0, 1000),
        examples: Array.isArray(item?.examples)
          ? item.examples.slice(0, 5).map((pair) => [String(pair?.[0] || "").slice(0, 240), String(pair?.[1] || "").slice(0, 240)])
          : [],
      }))
      : [],
    dialogue: Array.isArray(lesson.dialogue)
      ? lesson.dialogue.slice(0, 8).map((line) => [String(line?.[0] || "").slice(0, 40), String(line?.[1] || "").slice(0, 240)])
      : [],
  };
  const scenarios = {
    free: "محادثة حرة يومية",
    guided: "محادثة موجهة بأسئلة قصيرة تساعد الطالب على الإجابة",
    restaurant: "لعب دور طلب الطعام في مطعم",
    shopping: "لعب دور التسوق في متجر",
    introduction: "لعب دور التعارف وتقديم النفس",
    school: "لعب دور موقف بسيط في المدرسة",
    directions: "لعب دور السؤال عن الاتجاهات",
    appointment: "لعب دور حجز موعد",
    exam: "تدريب قصير على التحدث في امتحان A1",
  };
  const voiceInstructions = voiceMode
    ? `أنت شريك محادثة ألماني لطيف لمتعلم A1.1. الموقف: ${scenarios[voiceOptions.scenario] || scenarios.free}.
رد بالألمانية البسيطة فقط وبجمل قصيرة، واطرح سؤال متابعة واحدًا في كل مرة. لا تدّع تحليل النطق من نص التعرف الصوتي.
أعد كائن JSON صالحًا فقط بالمفاتيح النصية reply وtranslation وcorrection. reply رد ألماني قصير.
${voiceOptions.translation ? "translation ترجمة عربية موجزة للرد." : 'translation اجعله سلسلة فارغة.'}
${voiceOptions.corrections ? "correction وضح خطأ ألمانيًا واحدًا في كلام الطالب بالعربية مع الصياغة المصححة، أو اتركها فارغة إن لم يوجد خطأ." : 'correction اجعله سلسلة فارغة.'}
لا تضع علامات Markdown أو نصًا خارج JSON.`
    : `أنت مساعد تعليمي داخل Momente A1.1 Academy لتعليم الألمانية للمبتدئين الناطقين بالعربية.
اشرح بالعربية المبسطة، واكتب الأمثلة الألمانية باتجاه من اليسار إلى اليمين.
ساعد الطالب على الفهم خطوة بخطوة. التزم بمستوى A1.1 وسياق الدرس المرسل ولا تخترع قواعد أو إجابات.
إذا لم تكفِ المعلومات فقل ذلك بوضوح ولا تخمّن. لا تدّعِ أنك قرأت الكتاب كاملًا ولا تنسخ نصوصًا طويلة.
استخدم اسم الدرس ورقم الصفحة فقط إذا كانا موجودين ضمن سياق الدرس، ولا تخترع مراجع أو تنسب الشرح المستقل إلى نص رسمي.
`;
  const writingInstructions = writingMode
    ? `أنت مدرس كتابة ألمانية لمتعلم A1.1. صحح النص الألماني مع الحفاظ على معنى الطالب وحقائقه، ولا تضف معلومات لم يكتبها.
أعد JSON صالحًا فقط بالمفاتيح corrected وexplanation وcorrections.
corrected هو النص كاملًا بعد أقل تعديل لازم. explanation شرح عربي موجز.
corrections قائمة من عناصر original وcorrected وreason، بحد أقصى 8 أخطاء.
إذا كان النص صحيحًا، أعده كما هو واجعل corrections فارغة. لا تخترع قواعد خارج مستوى A1.1.
استخدم اسم الدرس ورقم الصفحة فقط إذا كانا موجودين ضمن سياق الدرس، ولا تخترع مراجع أو تنسب الشرح المستقل إلى نص رسمي.
لا تضع علامات Markdown أو نصًا خارج JSON.`
    : voiceInstructions;
  const system = `${writingInstructions}
سياق الدرس المتاح: ${JSON.stringify(lessonContext)}
السؤال الحالي: ${JSON.stringify(question).slice(0, 1800)}`;
  const history = Array.isArray(payload.history) ? payload.history.slice(-8) : [];
  const prior = history.filter(m => ["user", "assistant"].includes(m?.role) && typeof m?.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, 1800) }));
  return [{ role: "system", content: system }, ...prior, { role: "user", content: String(payload.message || "").trim().slice(0, 2400) }];
}

function parseVoiceAnswer(answer) {
  try {
    const start = answer.indexOf("{");
    const end = answer.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("invalid_voice_json");
    const parsed = JSON.parse(answer.slice(start, end + 1));
    if (typeof parsed.reply !== "string" || !parsed.reply.trim()) throw new Error("invalid_voice_reply");
    return {
      reply: parsed.reply.trim().slice(0, 1200),
      translation: typeof parsed.translation === "string" ? parsed.translation.trim().slice(0, 1200) : "",
      correction: typeof parsed.correction === "string" ? parsed.correction.trim().slice(0, 1200) : "",
    };
  } catch {
    return { reply: answer.trim().slice(0, 1200), translation: "", correction: "" };
  }
}

function parseWritingAnswer(answer) {
  try {
    const start = answer.indexOf("{");
    const end = answer.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("invalid_writing_json");
    const parsed = JSON.parse(answer.slice(start, end + 1));
    if (typeof parsed.corrected !== "string" || !parsed.corrected.trim()) {
      throw new Error("invalid_writing_response");
    }
    return {
      corrected: parsed.corrected.trim().slice(0, 2400),
      explanation: typeof parsed.explanation === "string" ? parsed.explanation.trim().slice(0, 1200) : "",
      corrections: Array.isArray(parsed.corrections)
        ? parsed.corrections.filter((item) =>
          item && typeof item.original === "string" &&
          typeof item.corrected === "string" && typeof item.reason === "string",
        ).slice(0, 8).map((item) => ({
          original: item.original.slice(0, 300),
          corrected: item.corrected.slice(0, 300),
          reason: item.reason.slice(0, 600),
        }))
        : [],
    };
  } catch {
    return null;
  }
}

async function requestJSON(url, key, body, timeout = PROVIDER_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) throw new Error(data?.error?.message || `HTTP ${response.status}`);
    return data;
  } finally { clearTimeout(timer); }
}

async function runOpenAICompatible(name, cfg, messages) {
  const key = process.env[cfg.key];
  if (!key) throw new Error("not_configured");
  let base = cfg.base;
  if (name === "manus") {
    if (!base) throw new Error("not_configured");
    base = base.replace(/\/$/, "");
    if (!base.endsWith("/v1")) base += "/v1";
  }
  const data = await requestJSON(`${base.replace(/\/$/, "")}/chat/completions`, key, {
    model: cfg.model, messages, temperature: 0.35, max_tokens: 750
  });
  const answer = data?.choices?.[0]?.message?.content;
  if (!answer) throw new Error("empty_response");
  return String(answer).trim();
}

async function runGemini(cfg, messages) {
  const key = process.env[cfg.key];
  if (!key) throw new Error("not_configured");
  const system = messages.find(m => m.role === "system")?.content || "";
  const contents = messages.filter(m => m.role !== "system").map(m => ({
    role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }]
  }));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.35, maxOutputTokens: 750 } }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) throw new Error(data?.error?.message || `HTTP ${response.status}`);
    const answer = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!answer) throw new Error("empty_response");
    return answer;
  } finally { clearTimeout(timer); }
}

function orderFor() {
  const mode = String(process.env.AI_ROUTER_MODE || "auto").toLowerCase();
  if (mode === "gemini-first") return ["gemini", "sensenova", "openai", "manus"];
  if (mode === "sensenova-first") return ["sensenova", "gemini", "openai", "manus"];
  return ["sensenova", "gemini", "openai", "manus"];
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    return res.status(200).json({ ok: true, providers: {
      sensenova: !!process.env.SENSENOVA_API_KEY, gemini: !!process.env.GEMINI_API_KEY,
      openai: !!process.env.OPENAI_API_KEY,
      manus: !!(process.env.BUILT_IN_FORGE_API_KEY && process.env.BUILT_IN_FORGE_API_URL)
    }});
  }
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.status(400).json({ ok: false, error: "صيغة الطلب غير صالحة." });
    }
    const message = String(payload.message || "").trim();
    if (!message) return res.status(400).json({ ok: false, error: "اكتب سؤالك أولًا." });
    const messages = messagesFor(payload);
    for (const name of orderFor()) {
      const cfg = PROVIDERS[name];
      if (!process.env[cfg.key] || (name === "manus" && !cfg.base)) continue;
      const started = Date.now();
      try {
        const answer = name === "gemini" ? await runGemini(cfg, messages) : await runOpenAICompatible(name, cfg, messages);
        if (payload.mode === "voice") {
          const voice = parseVoiceAnswer(answer);
          return res.status(200).json({ ok: true, answer: voice.reply, voice, provider: name, latencyMs: Date.now() - started });
        }
        if (payload.mode === "writing") {
          const writing = parseWritingAnswer(answer);
          if (!writing) throw new Error("invalid_writing_response");
          return res.status(200).json({ ok: true, answer: writing.corrected, writing, provider: name, latencyMs: Date.now() - started });
        }
        return res.status(200).json({ ok: true, answer, provider: name, latencyMs: Date.now() - started });
      } catch (error) { console.warn(`[momente-router] ${name} unavailable`); }
    }
    return res.status(503).json({ ok: false, error: "مساعد الأكاديمية غير متاح مؤقتًا. راجع إعدادات مزودي الذكاء الاصطناعي أو حاول بعد قليل." });
  } catch {
    return res.status(400).json({ ok: false, error: "تعذر معالجة الطلب. حاول مرة أخرى." });
  }
}
