import { responseHeaders } from './response-headers.mjs';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(fileURLToPath(new URL('../public/', import.meta.url)));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};
export function createServer({
  preview = null
} = {}) {
  return http.createServer(async (req, res) => {
    for (const [k, v] of Object.entries(responseHeaders)) res.setHeader(k, v);
    let urlPath;
    try {
      urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      return res.end('Invalid path');
    }
    const requestUrl = new URL(req.url, 'http://localhost');
    // Local demos open the platform with its profile switcher straight away.
    if (preview && ['/', '/index.html'].includes(urlPath) && requestUrl.searchParams.get('live') !== '1') {
      res.writeHead(302, {
        Location: '/platform.html' + requestUrl.search
      });
      return res.end();
    }
    if (preview && (await preview.handle(req, res, requestUrl))) return;
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405);
      return res.end('Method not allowed');
    }
    if (urlPath === '/.well-known/health') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({
        status: 'ok',
        app: 'MyRank',
        mode: preview ? 'local-preview' : 'supabase-connected'
      }));
    }
    if (urlPath.includes('\\') || urlPath.split('/').some(p => p.startsWith('.'))) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const target = path.resolve(root, '.' + (urlPath === '/' ? '/index.html' : urlPath));
    if (!target.startsWith(root + path.sep) && target !== path.join(root, 'index.html')) {
      res.writeHead(404);
      return res.end('Not found');
    }
    try {
      if (!(await stat(target)).isFile()) throw new Error('notfile');
      let data = await readFile(target);
      if (preview && ['/', '/index.html', '/platform.html'].includes(urlPath) && requestUrl.searchParams.get('live') === '1') data = Buffer.from(data.toString().replace('src="config.js"', 'src="config.js?live=1"'));
      res.setHeader('Content-Type', mime[path.extname(target)] || 'application/octet-stream');
      res.writeHead(200);
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  const server = createServer();
  server.listen(port, '127.0.0.1', () => console.log('MyRank connected app: http://127.0.0.1:' + server.address().port));
  server.on('error', e => {
    console.error('Could not start MyRank: ' + e.message);
    process.exitCode = 1;
  });
}
