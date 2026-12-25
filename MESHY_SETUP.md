# Meshy pipeline setup

The Miniapp browser calls a configurable proxy. It never receives or stores the Meshy API key.

## Deploy the proxy

1. Deploy this repository to a Node.js serverless host that supports Vercel-style `/api/*.js` functions. GitHub Pages is static hosting and cannot execute `api/meshy.js`.
2. In the host's private environment settings, add `MESHY_API_KEY` from your Meshy account and `MESHY_ALLOWED_ORIGIN` with the exact HTTPS origin(s) allowed to call the proxy. Separate multiple origins with commas. Do not put the Meshy key in this repository, the Miniapp, or a public build log.
3. Review the current Meshy API, account quota, generated-asset license, and your hosting provider's billing terms. A free Miniapp does not make third-party generation or hosting free.
4. Add host-level authentication, abuse protection, and rate limits before offering a public endpoint. CORS/origin checks are browser controls, not authentication; a public proxy can otherwise be called outside the browser and consume your Meshy credits.
5. In AI Studio's Meshy section, enter the HTTPS function URL (for example, `https://your-deployment.example/api/meshy`), save it, then test the connection.

## Available operations

- `GET /api/meshy?health=1` checks server configuration.
- `POST /api/meshy` accepts `{ "action":"create", "mode":"text"|"image", "prompt":"...", "imageUrl":"https://...", "artStyle":"realistic", "enablePbr":true }` and returns a task ID.
- `GET /api/meshy?taskId=...&mode=text|image` returns task status, progress, and available model URLs.

The browser polls the task and exposes the resulting GLB as a download. Current Studio mesh editing accepts OBJ and STL, not GLB. Convert the downloaded result to a supported format before importing it into that editor.
