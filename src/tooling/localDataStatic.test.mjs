import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { localDataStaticPlugin } from '../../server/standalone/local-data-static.js';

function serve(root) {
  const stack = [];
  const configureResult=localDataStaticPlugin({ root }).configureServer({ middlewares: { use: (fn) => {stack.push(fn);return ()=>{};} } });
  assert.equal(configureResult,undefined,'registration must not return a Connect app/post hook');
  assert.equal(stack.length,1,'data middleware must be installed before Vite static handlers');
  const server = http.createServer((req, res) => {
    stack[0](req, res, () => { res.statusCode = 418; res.end('next'); });
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

function get(server, url, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path: url, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

test('local data static: streams, gzips, 304s and refuses traversal', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gev-lds-'));
  const dir = path.join(root, 'src', 'data', 'local_data', 'x');
  fs.mkdirSync(dir, { recursive: true });
  const line = JSON.stringify({ type: 'Feature', properties: { a: 1 }, geometry: { type: 'Point', coordinates: [1, 2] } });
  const text = (line + '\n').repeat(5000);
  fs.writeFileSync(path.join(dir, 'f.geojsonl'), text);
  fs.writeFileSync(path.join(root, 'secret.txt'), 'nope');
  const server = await serve(root);
  try {
    const raw = await get(server, '/src/data/local_data/x/f.geojsonl');
    assert.equal(raw.status, 200);
    assert.equal(raw.body.toString(), text);
    const gz = await get(server, '/src/data/local_data/x/f.geojsonl', { 'accept-encoding': 'gzip' });
    assert.equal(gz.headers['content-encoding'], 'gzip');
    assert.equal(zlib.gunzipSync(gz.body).toString(), text);
    const cached = await get(server, '/src/data/local_data/x/f.geojsonl', { 'if-none-match': raw.headers.etag });
    assert.equal(cached.status, 304);
    assert.equal((await get(server, '/src/data/local_data/x/f.geojsonl?import')).status, 418);
    assert.equal((await get(server, '/src/data/local_data/%2e%2e/%2e%2e/%2e%2e/secret.txt')).status, 418);
    assert.equal((await get(server, '/src/data/local_data/x/missing.geojsonl')).status, 418);
  } finally {
    server.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
