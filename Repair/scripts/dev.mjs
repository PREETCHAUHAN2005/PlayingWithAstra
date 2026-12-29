import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { watch } from 'node:fs';
const args = process.argv.slice(2);
const option = (key, defaultValue) => (args.includes(key) ? args[args.indexOf(key) + 1] : defaultValue);
const host = option('--host', '127.0.0.1');
const port = Number(option('--port', 3000));
const rebuild = () => execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' });
rebuild();
let timeout;
watch('src', { recursive: true }, () => {
  clearTimeout(timeout);
  timeout = setTimeout(() => {
    try {
      rebuild();
    } catch {
      console.error('Build failed. Waiting for changes.');
    }
  }, 90);
});
createServer(async (req, res) => {
  if (req.url.split('?')[0] !== '/' && req.url.split('?')[0] !== '/index.html') {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(await readFile('dist/index.html'));
}).listen(port, host, () => console.log('Serving The Last Ferry on ' + host + ':' + port));
