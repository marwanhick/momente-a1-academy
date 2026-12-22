import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import aiHandler from './api/ai.js';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function apiResponse(res) {
  const response = {
    statusCode: 200,
    setHeader(name, value) {
      res.setHeader(name, value);
    },
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      res.statusCode = this.statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(body));
      return res;
    },
  };
  return response;
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 120_000) {
      const error = new Error('الطلب كبير جدًا');
      error.statusCode = 413;
      throw error;
    }
  }
  return JSON.parse(raw || '{}');
}

async function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    sendJson(res, 400, { ok: false, error: 'مسار الطلب غير صالح.' });
    return;
  }

  const requestedPath = pathname === '/' ? '/index.html' : pathname;
  const isPublicAsset = requestedPath === '/index.html'
    || requestedPath === '/manifest.webmanifest'
    || requestedPath === '/sw.js'
    || requestedPath.startsWith('/assets/');
  if (!isPublicAsset || requestedPath.split('/').some((part) => part.startsWith('.'))) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const filePath = resolve(root, `.${requestedPath}`);
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  try {
    const file = await stat(filePath);
    if (!file.isFile()) throw new Error('Not a file');
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': type.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600',
  });
  createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
      sendJson(res, 200, { ok: true, service: 'momente-academy' });
      return;
    }
    if (url.pathname === '/api/ai') {
      const body = req.method === 'POST' ? await readJson(req) : undefined;
      await aiHandler({ method: req.method, body }, apiResponse(res));
      return;
    }
    if (req.method === 'GET') {
      await serveStatic(req, res);
      return;
    }
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (error) {
    sendJson(res, error.statusCode || 400, {
      ok: false,
      error: error?.statusCode === 413 ? error.message : 'تعذر معالجة الطلب.',
    });
  }
});

server.listen(port, host, () => console.log(`Momente Academy listening on http://${host}:${port}`));
