// Vercel-style serverless proxy. Configure MESHY_API_KEY and MESHY_ALLOWED_ORIGIN in the host environment.
const API_BASE = process.env.MESHY_API_BASE || 'https://api.meshy.ai/openapi/v2';

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function allowedOrigins() {
  return (process.env.MESHY_ALLOWED_ORIGIN || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function cors(req, res) {
  const origin = req.headers.origin;
  const allowed = allowedOrigins();
  if (!allowed.length) return false;
  if (origin && (allowed.includes(origin) || allowed.includes('*'))) {
    res.setHeader('Access-Control-Allow-Origin', allowed.includes('*') ? '*' : origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Max-Age', '600');
    return true;
  }
  return !origin;
}

function validImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !['localhost', '127.0.0.1', '0.0.0.0'].includes(url.hostname);
  } catch (_) { return false; }
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 20000) throw new Error('Request body too large.');
  }
  try { return JSON.parse(body || '{}'); } catch (_) { throw new Error('Invalid JSON request body.'); }
}

async function upstream(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.MESHY_API_KEY}`,
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  let data;
  try { data = await response.json(); } catch (_) { data = {}; }
  if (!response.ok) throw new Error(data.message || data.error || `Meshy request failed (${response.status}).`);
  return data;
}

module.exports = async function handler(req, res) {
  const corsAllowed = cors(req, res);
  if (!corsAllowed) return send(res, 403, { error: 'This website is not allowed to use the configured Meshy proxy.' });
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (!process.env.MESHY_API_KEY || !process.env.MESHY_ALLOWED_ORIGIN) return send(res, 503, { error: 'Configure MESHY_API_KEY and MESHY_ALLOWED_ORIGIN on the server.' });

  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.searchParams.get('health') === '1') return send(res, 200, { ok: true, provider: 'Meshy' });

  try {
    if (req.method === 'POST') {
      const body = await readBody(req);
      if (body.action !== 'create') return send(res, 400, { error: 'Use action=create to start a task.' });
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt || prompt.length > 1000) return send(res, 400, { error: 'Prompt is required and must be at most 1000 characters.' });
      const mode = body.mode === 'image' ? 'image' : 'text';
      let route, payload;
      if (mode === 'image') {
        if (!validImageUrl(body.imageUrl)) return send(res, 400, { error: 'Image generation requires a public HTTPS image URL.' });
        route = '/image-to-3d';
        payload = { image_url: body.imageUrl, enable_pbr: Boolean(body.enablePbr) };
      } else {
        route = '/text-to-3d';
        payload = { mode: 'preview', prompt, art_style: String(body.artStyle || 'realistic'), should_remesh: true };
      }
      const data = await upstream(route, { method: 'POST', body: JSON.stringify(payload) });
      const taskId = data.result || data.task_id || data.id;
      if (!taskId) return send(res, 502, { error: 'Meshy did not return a task ID.' });
      return send(res, 202, { taskId: String(taskId), mode, status: data.status || 'PENDING' });
    }

    if (req.method === 'GET') {
      const taskId = url.searchParams.get('taskId');
      const mode = url.searchParams.get('mode') === 'image' ? 'image' : 'text';
      if (!taskId || taskId.length > 200) return send(res, 400, { error: 'A valid taskId is required.' });
      const data = await upstream(`/${mode}-to-3d/${encodeURIComponent(taskId)}`, { method: 'GET' });
      return send(res, 200, {
        taskId,
        status: data.status || 'IN_PROGRESS',
        progress: Number(data.progress) || 0,
        modelUrls: data.model_urls || {},
        thumbnailUrl: data.thumbnail_url || '',
        error: data.task_error?.message || data.error || '',
      });
    }

    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return send(res, 405, { error: 'Method not allowed.' });
  } catch (error) {
    return send(res, 502, { error: error.message || 'Meshy service request failed.' });
  }
}
