# Momente A1.1 Academy — Vercel AI Setup

## Vercel project
- Framework Preset: Other
- Root Directory: `./`
- Build Command: empty
- Output Directory: empty (serve static files from repository root)
- Install Command: leave default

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

## Smart routing
For ordinary questions, the router tries SenseNova first, then Gemini, OpenAI, and Manus when configured. For requests that appear analytical/complex, it tries OpenAI, Gemini, SenseNova, then Manus. If a provider fails or times out, it tries the next configured provider. Each attempt has an 18-second timeout.

Speed depends on provider latency, network conditions, account limits, and model availability. Fallback improves availability but may increase response time.

## Security
Never put API keys in frontend files, GitHub, browser storage, or chat. Add keys only in Vercel Environment Variables as Secret values.

`server.js` remains for local development. Vercel uses the serverless endpoint in `api/ai.js`.
