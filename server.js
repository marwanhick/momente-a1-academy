import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 3000);
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6-luna';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 120_000) throw new Error('الطلب كبير جدًا');
  }
  return JSON.parse(raw || '{}');
}

function compactLesson(lesson = {}) {
  return {
    title: String(lesson.title || '').slice(0, 180),
    goal: String(lesson.goal || '').slice(0, 500),
    explanation: Array.isArray(lesson.explanation)
      ? lesson.explanation.slice(0, 8).map((item) => ({
          heading: String(item.heading || '').slice(0, 160),
          body: String(item.body || '').slice(0, 700),
          examples: Array.isArray(item.examples) ? item.examples.slice(0, 6) : [],
        }))
      : [],
  };
}

function buildContext(payload) {
  const lesson = compactLesson(payload.lesson);
  const question = payload.question
    ? {
        question: String(payload.question.question || '').slice(0, 700),
        options: Array.isArray(payload.question.options) ? payload.question.options.slice(0, 6) : [],
        answer: String(payload.question.answer || '').slice(0, 300),
        why: String(payload.question.why || '').slice(0, 600),
      }
    : null;
  const system = `أنت مساعد تعليمي داخل Momente A1.1 Academy لتعليم الألمانية للمبتدئين الناطقين بالعربية.
- اشرح بالعربية المبسطة، واكتب الأمثلة الألمانية باتجاه من اليسار إلى اليمين.
- ساعد الطالب على الفهم خطوة بخطوة، ولا تكتفِ بذكر الإجابة.
- اعتمد على مستوى A1.1 وعلى سياق الدرس المرسل فقط. لا تخترع صفحات أو تمارين أو قواعد خارج المستوى.
- إذا كان السؤال من تمارين الأكاديمية، استخدم الإجابة المرجعية والسبب المرسلَين، ويمكنك إعادة صياغتهما تربويًا دون تغييرهما.
- إذا لم تكفِ المعلومات، قل بوضوح إن السؤال خارج السياق بدل التخمين.
- لا تقل إنك قرأت الكتاب كاملًا، ولا تنسخ نصوصًا طويلة من أي كتاب.

سياق الدرس:
${JSON.stringify(lesson, null, 2)}

السؤال الحالي:
${JSON.stringify(question, null, 2)}`;
  return { system, user: String(payload.message || '').trim().slice(0, 2400) };
}

async function fetchJson(url, options, timeoutMs = 28_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      throw new Error(data?.error?.message || `provider_http_${response.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAI(context) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('missing_openai_key');
  const data = await fetchJson('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [{ role: 'system', content: context.system }, { role: 'user', content: context.user }],
      max_completion_tokens: 700,
      reasoning: { effort: 'low' },
    }),
  });
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('empty_openai_response');
  return String(text).trim();
}

async function callGemini(context) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('missing_gemini_key');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`;
  const data = await fetchJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: context.system }] },
      contents: [{ role: 'user', parts: [{ text: context.user }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 700 },
    }),
  });
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
  if (!text) throw new Error('empty_gemini_response');
  return text;
}

async function callManus(context) {
  const base = process.env.BUILT_IN_FORGE_API_URL;
  const key = process.env.BUILT_IN_FORGE_API_KEY;
  if (!base || !key) throw new Error('missing_manus_provider');
  const data = await fetchJson(`${base.replace(/\/$/, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-6-luna',
      messages: [{ role: 'system', content: context.system }, { role: 'user', content: context.user }],
      max_completion_tokens: 700,
      reasoning: { effort: 'low' },
    }),
  });
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('empty_manus_response');
  return String(text).trim();
}

async function askAI(payload) {
  const context = buildContext(payload);
  if (!context.user) throw new Error('اكتب سؤالك أولًا.');
  const providers = [
    ['openai', callOpenAI],
    ['gemini', callGemini],
    ['manus', callManus],
  ];
  const failures = [];
  for (const [name, fn] of providers) {
    try {
      return { answer: await fn(context), provider: name };
    } catch (error) {
      failures.push(`${name}:${error?.message || 'error'}`);
      console.warn(`[ai-router] ${name} unavailable`);
    }
  }
  throw new Error('تعذر الوصول إلى مزودي الذكاء الاصطناعي حاليًا. جرّب مرة أخرى بعد قليل.');
}

async function serveStatic(req, res) {
  const requested = decodeURIComponent(req.url.split('?')[0]);
  const relative = requested === '/' ? '/index.html' : requested;
  const safe = normalize(relative).replace(/^([.][.][/\\])+/, '');
  const filePath = join(root, safe);
  if (!filePath.startsWith(root) || !existsSync(filePath)) {
    send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    return;
  }
  const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': type.includes('html') ? 'no-cache' : 'public, max-age=3600' });
  createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/api/health') {
      send(res, 200, {
        ok: true,
        service: 'momente-academy',
        providers: {
          openai: Boolean(process.env.OPENAI_API_KEY),
          gemini: Boolean(process.env.GEMINI_API_KEY),
          manus: Boolean(process.env.BUILT_IN_FORGE_API_KEY),
        },
      });
      return;
    }
    if (req.method === 'POST' && req.url === '/api/ai') {
      const result = await askAI(await readJson(req));
      send(res, 200, { ok: true, ...result });
      return;
    }
    if (req.method === 'GET') {
      await serveStatic(req, res);
      return;
    }
    send(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (error) {
    send(res, 400, { ok: false, error: error?.message || 'حدث خطأ غير متوقع.' });
  }
});

server.listen(port, '0.0.0.0', () => console.log(`Momente Academy listening on ${port}`));
