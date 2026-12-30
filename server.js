const http = require('node:http');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const port = 4545;
const page = readFileSync(path.join(__dirname, 'index.html'));
const font = readFileSync(path.join(__dirname, 'vazirmatn.woff2'));
const illustration = readFileSync(path.join(__dirname, 'maintenance.svg'));

http.createServer((req, res) => {
  const pathname = req.url.split('?')[0];
  if (pathname === '/vazirmatn.woff2') {
    res.writeHead(200, { 'Content-Type': 'font/woff2' });
    return res.end(font);
  }
  if (pathname === '/maintenance.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    return res.end(illustration);
  }

  res.writeHead(503, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(page);
}).listen(port, () => {
  console.log(`http://localhost:${port}`);
});
