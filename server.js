const http = require('node:http');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const port = 4545;
const page = readFileSync(path.join(__dirname, 'index.html'));
const font = readFileSync(path.join(__dirname, 'vazirmatn.woff2'));
const illustration = readFileSync(path.join(__dirname, 'maintenance.svg'));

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

  if (pathname === '/vazirmatn.woff2') {
    res.writeHead(200, { 'Content-Type': 'font/woff2' });
    return res.end(font);
  }
  if (pathname === '/maintenance.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    return res.end(illustration);
  }

  // Clear only the browser's HTTP cache on navigation, preserving cookies and app data.
  if (req.headers['sec-fetch-dest'] === 'document') {
    res.setHeader('Clear-Site-Data', '"cache"');
  }
  res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(page);
}).listen(port, () => {
  console.log(`http://localhost:${port}`);
});
