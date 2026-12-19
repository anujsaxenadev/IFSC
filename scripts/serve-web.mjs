import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../apps/web/dist', import.meta.url)));
const basePath = '/IFSC/';
const port = Number(process.env.PORT ?? 4173);
const host = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
};

function sendFile(res, filePath) {
  const ext = extname(filePath).toLowerCase();
  res.writeHead(200, {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  createReadStream(filePath).pipe(res);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${host}:${port}`);
  if (url.pathname === '/' || url.pathname === '/IFSC') {
    res.writeHead(302, { location: basePath });
    res.end();
    return;
  }
  if (!url.pathname.startsWith(basePath)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const relative = decodeURIComponent(url.pathname.slice(basePath.length));
  const candidate = normalize(join(root, relative));
  if (!candidate.startsWith(root + sep) && candidate !== root) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  if (relative !== '' && existsSync(candidate) && statSync(candidate).isFile()) {
    sendFile(res, candidate);
    return;
  }

  // Static client-side fallback: unknown paths get index.html.
  sendFile(res, join(root, 'index.html'));
});

if (!existsSync(join(root, 'index.html'))) {
  console.error('apps/web/dist is missing. Run "npm run build:web" first.');
  process.exit(1);
}

server.listen(port, host, () => {
  console.log(`Serving apps/web/dist at http://${host}:${port}${basePath}`);
});
