// 本地开发服务器：不用装 vercel CLI 也能跑通 /api/*，部署到 Vercel 时这些 handler 直接生效
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const routes = {
  '/api/weather': (await import('./api/weather.js')).default,
  '/api/outfit': (await import('./api/outfit.js')).default,
  '/api/history': (await import('./api/history.js')).default,
  '/api/config': (await import('./api/config.js')).default,
};

function decorate(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
  };
  return res;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (routes[pathname]) {
    req.query = Object.fromEntries(url.searchParams.entries());
    if (req.method === 'POST') {
      const raw = await readBody(req);
      try {
        req.body = raw ? JSON.parse(raw) : {};
      } catch {
        res.status(400).json({ ok: false, error: '请求体不是合法 JSON' });
        return;
      }
    }
    try {
      await routes[pathname](req, decorate(res));
    } catch (err) {
      console.error('[api]', pathname, err);
      if (!res.headersSent) res.status(500).json({ ok: false, error: err.message });
      else res.end();
    }
    return;
  }

  if (pathname === '/' || pathname === '/index.html') {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
    return;
  }

  if (pathname === '/app' || pathname === '/app/' || pathname === '/app.html') {
    const html = fs.readFileSync(path.join(ROOT, 'app.html'));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
    return;
  }

  res.statusCode = 404;
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`AI 天气穿搭平台已启动：http://localhost:${PORT}`);
});
