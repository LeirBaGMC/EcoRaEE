import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('API relativa conserva prefijo, consultas y token bajo HTTPS', async () => {
  const source = readFileSync(new URL('../src/api/client.js', import.meta.url), 'utf8')
    .replace('import.meta.env.VITE_API_URL', "'/api'")
    .replace('import.meta.env.DEV', 'false')
    // El modulo se carga desde un data: URL, asi que su import relativo necesita la ruta absoluta.
    .replace("'./config.js'", `'${new URL('../src/api/config.js', import.meta.url).href}'`);
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  globalThis.window = { location: { origin: 'https://demo.cloudfront.net' } };
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response('{}', { headers: { 'content-type': 'application/json' } });
  };
  try {
    const { api, sesion } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
    sesion.guardar('token-prueba');
    await api('GET', '/lotes', { query: { pagina: 2 } });
    assert.equal(request.url, 'https://demo.cloudfront.net/api/lotes?pagina=2');
    assert.equal(request.options.headers.Authorization, 'Bearer token-prueba');
  } finally {
    globalThis.window = previousWindow;
    globalThis.fetch = previousFetch;
  }
});
