# Momente A1.1 Academy — Vercel AI Setup

## Vercel project
- Framework Preset: Other
- Root Directory: `./`
- Build Command: leave empty (the app is static and needs no build).
- Output Directory: leave empty; Vercel serves `index.html` and assets from the project root.
- Install Command: leave empty; there are no runtime dependencies.
- No `public/` directory is required.

## Environment Variables (add as Secret)
Required:
- `SENSENOVA_API_KEY` — your SenseNova key.

Optional fallbacks:
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `BUILT_IN_FORGE_API_KEY` and `BUILT_IN_FORGE_API_URL`

Optional model configuration:
- `SENSENOVA_MODEL` (default: `sensenova-6.9-flash`)
- `GEMINI_MODEL` (default: `gemini-2.5-flash`)
- `OPENAI_MODEL` (default: `gpt-4.1-mini`)
- `MANUS_MODEL`
- `AI_ROUTER_MODE`: `auto` (default), `sensenova-first`, or `gemini-first`

After adding/changing variables, redeploy the latest deployment.

## Deploy
1. Import this repository into Vercel and keep the project root as `./`.
2. Add `SENSENOVA_API_KEY` under Project Settings → Environment Variables (Production; add Preview/Development if needed).
3. Deploy. The static app is served at `/`; the AI endpoint is `POST /api/ai`.
4. Open the deployment and verify the app. A `GET /api/ai` response reports configured provider names only, never key values.
5. To run locally, use Node.js 20+ and `npm start`; define provider keys in the shell or a local ignored `.env` loader of your choice. The repository does not load `.env` files itself.

The static shell and learning assets are cached by `sw.js` for offline access after the first successful load. API calls are never cached; AI conversation and speech recognition services that require a network connection remain unavailable offline.

## Smart routing
By default, the router tries SenseNova first for all questions, then Gemini, OpenAI, and Manus when configured. `AI_ROUTER_MODE=gemini-first` explicitly changes the preferred provider. If a provider fails or times out, it tries the next configured provider. Each attempt has a 6.5-second timeout, keeping the full fallback chain within the configured 30-second function duration.

Speed depends on provider latency, network conditions, account limits, and model availability. Fallback improves availability but may increase response time.

## Security
Never put API keys in frontend files, GitHub, browser storage, or chat. Add keys only in Vercel Environment Variables as Secret values.

`server.js` remains for local development. Vercel uses the serverless endpoint in `api/ai.js`.
