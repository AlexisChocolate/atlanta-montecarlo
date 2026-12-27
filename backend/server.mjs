// Servidor estático local. No recibe ni guarda los planos del usuario.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawn } from 'node:child_process';
const root = fileURLToPath(new URL('../frontend/public/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};
export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    const file = path.resolve(root, name),
      mime = types[path.extname(file)];
    if (!file.startsWith(root) || !mime || !['GET', 'HEAD'].includes(req.method)) throw Error();
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' blob: data: https://services.arcgisonline.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'",
    });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('No encontrado');
  }
});
let port = Number(process.env.PORT) || 4173;
function start() {
  server.listen(port, '127.0.0.1');
}
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && port < 65535) {
    port++;
    start();
  } else throw e;
});
server.on('listening', () => {
  const url = 'http://127.0.0.1:' + port + '/';
  console.log('Atlanta  ·  ' + url + '  ·  Ctrl+C para salir');
  if (process.argv.includes('--open') && process.platform === 'win32')
    spawn('explorer.exe', [url], { windowsHide: true });
});
start();
