import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { sendJSON, getJSON, RequestError } from './src/http.js';
import { DEFAULT_MODEL, normalizeChat, askGroq } from './src/groq.js';
export { normalizeModelReply } from './src/groq.js';
const assets = new Map([
  ['/', 'text/html'],
  ['/index.html', 'text/html'],
  ['/css/hologram.css', 'text/css'],
  ['/css/russo-one.woff2', 'font/woff2'],
  ['/css/russo-one-LICENSE.txt', 'text/plain'],
  ['/css/app.css', 'text/css'],
  ['/css/desk.png', 'image/png'],
  ...['app', 'character', 'speech', 'state'].map((name) => [
    '/js/' + name + '.js',
    'text/javascript',
  ]),
]);
export function createApp({
  apiKey = process.env.GROQ_API_KEY?.trim() || '',
  model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL,
  fetchImpl = globalThis.fetch,
} = {}) {
  return createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      // Keep the previous /css and /js URLs working for cached pages.
      const path = url.pathname.replace(/^\/public\/(?=css\/|js\/)/, '/');
      if (req.method === 'GET' && path === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      if (req.method === 'GET' && assets.has(path)) {
        const asset = path === '/' || path === '/index.html'
          ? await readFile(new URL('./index.html', import.meta.url))
          : await readFile(new URL('./public' + path, import.meta.url));
        res.writeHead(200, {
          'Content-Type': assets.get(path) + '; charset=utf-8',
          'Content-Length': asset.length,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy':
            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
        });
        res.end(asset);
        return;
      }
      if (req.method === 'GET' && path === '/api/health') {
        sendJSON(res, 200, { configured: Boolean(apiKey), model });
        return;
      }
      if (req.method === 'POST' && path === '/api/chat') {
        // Same-origin app; don't enable cross-origin access to a cost-incurring endpoint.
        const origin = req.headers.origin;
        if (
          origin &&
          origin !== 'http://' + req.headers.host &&
          origin !== 'https://' + req.headers.host
        ) {
          throw new RequestError(403, 'Cross-origin requests are not allowed.');
        }
        if (req.headers['sec-fetch-site'] === 'cross-site')
          throw new RequestError(403, 'Cross-site requests are not allowed.');
        if (!apiKey)
          throw new RequestError(
            503,
            'Add GROQ_API_KEY to your .env file and restart the server.',
          );
        const messages = normalizeChat(await getJSON(req));
        const controller = new AbortController();
        res.once('close', () => {
          if (!res.writableEnded) controller.abort();
        });
        const answer = await askGroq({
          messages,
          apiKey,
          model,
          fetchImpl,
          signal: controller.signal,
        });
        sendJSON(res, 200, answer);
        return;
      }
      sendJSON(res, 404, { error: 'Not found.' });
    } catch (error) {
      if (!res.headersSent && !res.destroyed) {
        const status = error instanceof RequestError ? error.status : 500;
        sendJSON(res, status, {
          error:
            error instanceof RequestError
              ? error.message
              : 'An unexpected server error occurred.',
        });
      } else if (!res.destroyed) res.end();
    }
  });
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  try {
    process.loadEnvFile(new URL('./.env', import.meta.url));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

// The hosting runtime owns the listener when this module is imported.
const server = createApp();
export default server;

if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('PORT must be an integer from 1 to 65535.');
    process.exit(1);
  }
  server.once('error', (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(
      `Cannot start Mixx Minutes because ${host}:${port} is already in use. If Mixx is running, open http://${host}:${port} or stop it with Ctrl+C before restarting.`,
    );
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    console.log('Mixx Minutes is available at http://' + host + ':' + port);
    if (!process.env.GROQ_API_KEY?.trim())
      console.log(
        'Groq key not configured. Copy .env.example to .env and add GROQ_API_KEY.',
      );
  });
}
