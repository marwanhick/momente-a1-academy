import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/health.js';

function mockResponse() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('GET /api/health returns a minimal uncached health response', () => {
  const res = mockResponse();
  handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true, service: 'momente-academy' });
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(JSON.stringify(res.body).includes('API_KEY'), false);
});

test('unsupported methods are rejected and declare allowed methods', () => {
  const res = mockResponse();
  handler({ method: 'POST' }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, 'GET, HEAD');
});
