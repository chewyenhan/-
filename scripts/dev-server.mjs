// 本机试玩：node scripts/dev-server.mjs → http://localhost:8789
// 同时提供网页与 worker.js 的接口。没有设 GEMINI_API_KEY 时，AI 请求转给线上旧接口 /gemini（停用后就要自备密钥）。
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.PORT || 8789);
const ORIGIN = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const worker = (await import('data:text/javascript;base64,' + (await readFile(path.join(ROOT, 'worker.js'))).toString('base64'))).default;

if (!process.env.GEMINI_API_KEY) {
  const real = globalThis.fetch;
  globalThis.fetch = (url, init) => (String(url).includes('generativelanguage.googleapis.com')
    ? real('https://paris-ai.chewyenhan.workers.dev/gemini', { ...init, headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' } })
    : real(url, init));
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  if (url.pathname === '/v2/king') {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request(url, { method: req.method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined }), process.env);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); return;
  }
  const file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  const type = TYPES[path.extname(file)];
  if (!file.startsWith(ROOT) || !type || file.includes('.git')) { res.writeHead(404).end('Not found'); return; }
  try { const b = await readFile(file); res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(b); } catch (e) { res.writeHead(404).end('Not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(ORIGIN));
