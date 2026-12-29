// 本机试玩：node scripts/dev-server.mjs → http://localhost:8789
// 同时提供网页与 worker.js 的接口。没有设 GEMINI_API_KEY 时，国王对话转给线上接口 /v2/king（这时改本机 worker.js 不会影响回答）。
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.PORT || 8789);
const ORIGIN = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const worker = (await import('data:text/javascript;base64,' + (await readFile(path.join(ROOT, 'worker.js'))).toString('base64'))).default;

const LIVE = 'https://paris-ai.chewyenhan.workers.dev/v2/king';

http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  if (url.pathname === '/v2/king') {
    const chunks = []; for await (const c of req) chunks.push(c);
    const init = { method: req.method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined };
    const r = process.env.GEMINI_API_KEY ? await worker.fetch(new Request(url, init), process.env) : await fetch(LIVE, init);
    res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(await r.text()); return;
  }
  const file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  const type = TYPES[path.extname(file)];
  if (!file.startsWith(ROOT) || !type || file.includes('.git')) { res.writeHead(404).end('Not found'); return; }
  try { const b = await readFile(file); res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(b); } catch (e) { res.writeHead(404).end('Not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(ORIGIN));
