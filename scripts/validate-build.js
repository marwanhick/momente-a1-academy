import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
assert.equal(config.framework, null, 'Vercel framework must be Other/null');
assert.equal(config.buildCommand, null, 'Vercel must skip a compiled-app build');
assert.equal(config.outputDirectory, '.', 'Vercel must serve static files from repository root');
assert.ok(config.functions['api/ai.js'], 'AI Function configuration is missing');
const ignored = new Set(readFileSync('.vercelignore', 'utf8').split(/\r?\n/).map((line) => line.trim()));
for (const path of ['server.js', 'Dockerfile', 'test/', 'scripts/', 'README.md', 'PRODUCTION_READINESS_REPORT.md', 'manus-routes.json']) {
  assert.ok(ignored.has(path), `non-runtime file must be excluded from Vercel upload: ${path}`);
}
for (const path of ['index.html', 'manifest.webmanifest', 'sw.js', 'package.json']) {
  assert.ok(!ignored.has(path), `required runtime file must remain deployable: ${path}`);
}
assert.ok(existsSync('server.js'), 'local development server must remain present');

const required = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'api/ai.js',
  'api/health.js',
  'assets/css/tokens.css',
  'assets/css/app.css',
  'assets/css/voice-lab.css',
  'assets/css/learning-centers.css',
  'assets/js/course-data.js',
  'assets/js/app.js',
  'assets/js/academy.js',
  'assets/js/assistant.js',
  'assets/js/voice-lab.js',
  'assets/js/learning-store.js',
  'assets/js/learning-centers.js',
  'assets/js/data-tools.js',
  'assets/js/pwa.js',
  'assets/images/momente-icon.svg',
];
for (const path of required) assert.ok(existsSync(path), `required deployment file is missing: ${path}`);

const sources = [
  readFileSync('index.html', 'utf8'),
  ...['tokens.css', 'app.css', 'voice-lab.css', 'learning-centers.css']
    .map((file) => readFileSync(resolve('assets/css', file), 'utf8')),
];
const assetPaths = new Set();
for (const source of sources) {
  for (const match of source.matchAll(/(?:href|src)=["'](\/(?:assets\/[^"']+|manifest\.webmanifest|sw\.js))["']/g)) {
    assetPaths.add(match[1]);
  }
  for (const match of source.matchAll(/url\(["']?(\/(?:assets\/[^)'"\s]+))["']?\)/g)) {
    assetPaths.add(match[1]);
  }
}
for (const path of assetPaths) assert.ok(existsSync(path.slice(1)), `referenced static asset is missing: ${path}`);

console.log(`Static deployment preflight passed: ${required.length} required files, ${assetPaths.size} local references, 2 API Functions.`);
