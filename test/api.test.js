import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/ai.js';

const providerEnv = [
  'SENSENOVA_API_KEY',
  'GEMINI_API_KEY',
  'OPENAI_API_KEY',
  'BUILT_IN_FORGE_API_KEY',
  'BUILT_IN_FORGE_API_URL',
  'AI_ROUTER_MODE',
];

async function withEnv(env, run) {
  const previous = Object.fromEntries(providerEnv.map((name) => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  for (const name of providerEnv) delete process.env[name];
  Object.assign(process.env, env);
  try {
    return await run();
  } finally {
    for (const name of providerEnv) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
    globalThis.fetch = originalFetch;
  }
}

function mockResponse() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('GET reports provider configuration without exposing credentials', async () => {
  await withEnv({ SENSENOVA_API_KEY: 'test-only-key' }, async () => {
    const res = mockResponse();
    await handler({ method: 'GET' }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.providers.sensenova, true);
    assert.equal(JSON.stringify(res.body).includes('test-only-key'), false);
    assert.equal(res.headers['Cache-Control'], 'no-store');
  });
});

test('missing AI provider keys keeps status API healthy and returns a handled 503 for AI requests', async () => {
  await withEnv({}, async () => {
    let providerCalled = false;
    globalThis.fetch = async () => {
      providerCalled = true;
      throw new Error('No provider should be called without a key');
    };

    const status = mockResponse();
    await handler({ method: 'GET' }, status);
    assert.equal(status.statusCode, 200);
    assert.deepEqual(status.body.providers, {
      sensenova: false,
      gemini: false,
      openai: false,
      manus: false,
    });

    const answer = mockResponse();
    await handler({ method: 'POST', body: { message: 'اشرح السؤال' } }, answer);
    assert.equal(answer.statusCode, 503);
    assert.equal(answer.body.ok, false);
    assert.match(answer.body.error, /غير متاح/);
    assert.equal(providerCalled, false);
  });
});

test('SenseNova handles a question through the protected server route', async () => {
  await withEnv({
    SENSENOVA_API_KEY: 'test-only-key',
    AI_ROUTER_MODE: 'sensenova-first',
  }, async () => {
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({
        choices: [{ message: { content: 'إجابة تجريبية' } }],
      }));
    };

    const res = mockResponse();
    await handler({ method: 'POST', body: { message: 'اشرح السؤال' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.answer, 'إجابة تجريبية');
    assert.equal(res.body.provider, 'sensenova');
    assert.equal(request.url, 'https://token.sensenova.ai/v1/chat/completions');
    assert.equal(request.options.headers.Authorization, 'Bearer test-only-key');
    assert.equal(JSON.stringify(res.body).includes('test-only-key'), false);
  });
});

test('auto mode keeps SenseNova primary for complex questions', async () => {
  await withEnv({
    SENSENOVA_API_KEY: 'test-sensenova-key',
    OPENAI_API_KEY: 'test-openai-key',
  }, async () => {
    const requested = [];
    globalThis.fetch = async (url) => {
      requested.push(url);
      return new Response(JSON.stringify({
        choices: [{ message: { content: 'شرح مناسب' } }],
      }));
    };

    const res = mockResponse();
    await handler({ method: 'POST', body: { message: 'حلل السؤال بالتفصيل' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.provider, 'sensenova');
    assert.deepEqual(requested, ['https://token.sensenova.ai/v1/chat/completions']);
  });
});

test('router falls back to Gemini when SenseNova is unavailable', async () => {
  await withEnv({
    SENSENOVA_API_KEY: 'test-sensenova-key',
    GEMINI_API_KEY: 'test-gemini-key',
    AI_ROUTER_MODE: 'sensenova-first',
  }, async () => {
    const requested = [];
    let geminiOptions;
    globalThis.fetch = async (url, options) => {
      requested.push(url);
      if (url.startsWith('https://token.sensenova.ai/')) {
        return new Response(JSON.stringify({ error: { message: 'unavailable' } }), { status: 503 });
      }
      geminiOptions = options;
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'رد بديل' }] } }],
      }));
    };

    const res = mockResponse();
    await handler({ method: 'POST', body: { message: 'سؤال عادي' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.answer, 'رد بديل');
    assert.equal(res.body.provider, 'gemini');
    assert.equal(requested.length, 2);
    assert.equal(requested[1], 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
    assert.equal(geminiOptions.headers['x-goog-api-key'], 'test-gemini-key');
    assert.equal(requested[1].includes('test-gemini-key'), false);
  });
});

test('voice mode returns a validated turn-based German response', async () => {
  await withEnv({
    SENSENOVA_API_KEY: 'test-only-key',
    AI_ROUTER_MODE: 'sensenova-first',
  }, async () => {
    let requestBody;
    globalThis.fetch = async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              reply: 'Was machst du gern?',
              translation: 'ماذا تحب أن تفعل؟',
              correction: '',
            }),
          },
        }],
      }));
    };

    const res = mockResponse();
    await handler({
      method: 'POST',
      body: {
        mode: 'voice',
        message: 'Ich gern tanzen.',
        voice: { scenario: 'guided', translation: true, corrections: true },
      },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.voice, {
      reply: 'Was machst du gern?',
      translation: 'ماذا تحب أن تفعل؟',
      correction: '',
    });
    assert.equal(res.body.answer, 'Was machst du gern?');
    assert.match(requestBody.messages[0].content, /رد بالألمانية البسيطة فقط/);
    assert.match(requestBody.messages[0].content, /translation ترجمة عربية موجزة/);
    assert.equal(JSON.stringify(res.body).includes('test-only-key'), false);
  });
});

test('writing mode validates correction output and keeps lesson references in context', async () => {
  await withEnv({
    SENSENOVA_API_KEY: 'test-sensenova-key',
    GEMINI_API_KEY: 'test-gemini-key',
  }, async () => {
    const requested = [];
    let firstRequestBody;
    globalThis.fetch = async (url, options) => {
      requested.push(url);
      if (url.startsWith('https://token.sensenova.ai/')) {
        firstRequestBody = JSON.parse(options.body);
        return new Response(JSON.stringify({
          choices: [{ message: { content: 'not structured output' } }],
        }));
      }
      return new Response(JSON.stringify({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                corrected: 'Ich heiße Sara.',
                explanation: 'مع ich نستخدم heiße.',
                corrections: [{
                  original: 'Ich heißt Sara.',
                  corrected: 'Ich heiße Sara.',
                  reason: 'التصريف الصحيح مع ich هو heiße.',
                }],
              }),
            }],
          },
        }],
      }));
    };

    const res = mockResponse();
    await handler({
      method: 'POST',
      body: {
        mode: 'writing',
        message: 'Ich heißt Sara.',
        lesson: {
          id: 'l01',
          title: 'Ich heiße Miriam.',
          page: 6,
          goal: 'التعريف بالنفس',
          explanation: [{ heading: 'تصريف heißen', body: 'مع ich نستخدم heiße.' }],
        },
      },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.provider, 'gemini');
    assert.equal(res.body.writing.corrected, 'Ich heiße Sara.');
    assert.equal(res.body.writing.corrections.length, 1);
    assert.match(firstRequestBody.messages[0].content, /"page":6/);
    assert.match(firstRequestBody.messages[0].content, /لا تخترع مراجع/);
    assert.deepEqual(requested, [
      'https://token.sensenova.ai/v1/chat/completions',
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    ]);
  });
});

test('rejects invalid and empty request bodies', async () => {
  await withEnv({}, async () => {
    for (const body of [null, [], '{}']) {
      const res = mockResponse();
      await handler({ method: 'POST', body }, res);
      assert.equal(res.statusCode, 400);
    }
  });
});
