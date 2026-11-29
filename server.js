import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0d1117"/><text x="16" y="21" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#f43f5e">404</text></svg>`;

const STATIC_FILES = new Map([
  ['/assets/ghost-popup.png', { file: path.join(__dirname, 'assets', 'ghost-popup.png'), type: 'image/png' }],
  ['/assets/haunted-bg.mp3', { file: path.join(__dirname, 'assets', 'haunted-bg.mp3'), type: 'audio/mpeg' }],
  ['/assets/leave-this-page.mp3', { file: path.join(__dirname, 'assets', 'leave-this-page.mp3'), type: 'audio/mpeg' }],
  ['/vendor/three.module.js', { file: path.join(__dirname, 'node_modules', 'three', 'build', 'three.module.js'), type: 'application/javascript; charset=utf-8' }],
  ['/vendor/three.core.js', { file: path.join(__dirname, 'node_modules', 'three', 'build', 'three.core.js'), type: 'application/javascript; charset=utf-8' }],
]);

function normalizePath(rawPathname) {
  if (!rawPathname || rawPathname === '/') return '/';
  const collapsed = rawPathname.replace(/\/+$/, '');
  return collapsed || '/';
}

function serveStaticFile(req, res, entry) {
  const stat = fs.statSync(entry.file);
  const total = stat.size;
  const rangeHeader = req.headers.range;

  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
    const start = startStr ? Number.parseInt(startStr, 10) : 0;
    const end = endStr ? Math.min(Number.parseInt(endStr, 10), total - 1) : total - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      return res.end();
    }

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': entry.type,
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(entry.file, { start, end }).pipe(res);
  }

  res.writeHead(200, {
    'Content-Type': entry.type,
    'Content-Length': total,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') return res.end();
  return fs.createReadStream(entry.file).pipe(res);
}

function serve404(req, res) {
  const html = fs.readFileSync(path.join(__dirname, 'views', 'haunted.html'), 'utf8');
  res.writeHead(404, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return req.method === 'HEAD' ? res.end() : res.end(html);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = normalizePath(url.pathname);

  if (STATIC_FILES.has(pathname) && (req.method === 'GET' || req.method === 'HEAD')) {
    return serveStaticFile(req, res, STATIC_FILES.get(pathname));
  }

  if (pathname === '/favicon.svg') {
    res.writeHead(200, {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    });
    return req.method === 'HEAD' ? res.end() : res.end(FAVICON_SVG);
  }

  if (pathname === '/favicon.ico') {
    res.writeHead(204);
    return res.end();
  }

  if (pathname === '/' && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(302, { Location: '/deep/lost/page' });
    return res.end();
  }

  return serve404(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`Dhuri Haunted 404 server listening on http://${HOST}:${PORT} -> http://localhost:${PORT}/deep/lost/page`);
});
