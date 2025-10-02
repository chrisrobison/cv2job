import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 5173);
const OPENAI_KEY = process.env.OPENAI_API_KEY || '';

const mime = (p) => {
  const ext = path.extname(p).toLowerCase();
  return (
    ext === '.html' ? 'text/html; charset=utf-8' :
    ext === '.js' ? 'application/javascript; charset=utf-8' :
    ext === '.mjs' ? 'application/javascript; charset=utf-8' :
    ext === '.css' ? 'text/css; charset=utf-8' :
    ext === '.json' ? 'application/json; charset=utf-8' :
    ext === '.svg' ? 'image/svg+xml' :
    ext === '.png' ? 'image/png' :
    'application/octet-stream'
  );
};

async function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  if (urlPath === '/') urlPath = '/index.html';
  const fsPath = path.join(ROOT, urlPath);
  try {
    const s = await stat(fsPath);
    if (s.isDirectory()) {
      const idx = path.join(fsPath, 'index.html');
      const buf = await readFile(idx);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(buf);
      return;
    }
    const buf = await readFile(fsPath);
    res.writeHead(200, { 'content-type': mime(fsPath) });
    res.end(buf);
  } catch (e) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

async function proxyOpenAI(req, res) {
  if (!OPENAI_KEY) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'OPENAI_API_KEY not set in .env' }));
    return;
  }
  try {
    const u = new URL(req.url, `http://${req.headers.host}`);
    // Strip prefix /api/openai or /api/openai/
    const prefix = '/api/openai';
    let rest = u.pathname.slice(prefix.length);
    if (rest.startsWith('/')) rest = rest.slice(1);
    const target = new URL(`https://api.openai.com/${rest}`);
    if (u.search) target.search = u.search;
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await new Promise((resolve) => {
      let data = '';
      req.on('data', (c) => { data += c; });
      req.on('end', () => resolve(data));
    });
    const resp = await fetch(target, {
      method: req.method,
      headers: {
        'authorization': `Bearer ${OPENAI_KEY}`,
        'content-type': req.headers['content-type'] || 'application/json',
      },
      body
    });
    const headers = Object.fromEntries(resp.headers);
    const status = resp.status;
    const buf = new Uint8Array(await resp.arrayBuffer());
    res.writeHead(status, { 'content-type': headers['content-type'] || 'application/json' });
    res.end(buf);
  } catch (e) {
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: String(e?.message || e) }));
  }
}

const server = http.createServer(async (req, res) => {
  const { url, method } = req;
  if (!url) { res.writeHead(400); res.end(); return; }
  const pathname = new URL(url, `http://${req.headers.host}`).pathname;
  if (pathname.startsWith('/api/openai')) {
    await proxyOpenAI(req, res);
    return;
  }
  await serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`Dev server on http://localhost:${PORT}`);
});

