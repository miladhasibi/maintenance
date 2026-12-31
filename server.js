const http = require('node:http');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');

const port = 4545;

function load(name, type) {
  const data = readFileSync(path.join(__dirname, name));
  return { type, data, gzip: type === 'font/woff2' ? null : gzipSync(data) };
}

const page = load('index.html', 'text/html; charset=utf-8');
const assets = new Map([
  ['/vazirmatn.woff2', load('vazirmatn.woff2', 'font/woff2')],
  ['/maintenance.svg', load('maintenance.svg', 'image/svg+xml')],
  ['/tower.js', load('tower.js', 'text/javascript; charset=utf-8')],
  ['/tower.html', load('tower.html', 'text/html; charset=utf-8')],
]);

http.createServer((req, res) => {
  const pathname = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');

  // Match browser update checks at the app's original worker URL, whatever its name.
  if (req.headers['service-worker'] === 'script' || req.headers['sec-fetch-dest'] === 'serviceworker') {
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Service-Worker-Allowed': '/',
    });
    // No fetch handler: the browser uses the network until the app updates its worker.
    return res.end("self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));");
  }

  const asset = assets.get(pathname);
  // Clear only the browser's HTTP cache on navigation, preserving cookies and app data.
  if (!asset && req.headers['sec-fetch-dest'] === 'document') {
    res.setHeader('Clear-Site-Data', '"cache"');
  }

  const { type, data, gzip } = asset || page;
  const compress = gzip && req.headers['accept-encoding']?.split(/,\s*/).includes('gzip');
  if (gzip) res.setHeader('Vary', 'Accept-Encoding');
  if (compress) res.setHeader('Content-Encoding', 'gzip');
  res.writeHead(asset ? 200 : 503, { 'Content-Type': type });
  res.end(compress ? gzip : data);
}).listen(port, () => {
  console.log(`http://localhost:${port}`);
});
