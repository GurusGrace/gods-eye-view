import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Fast static serving for bundled layer data (src/data/local_data/**.geojsonl
 * and *.summary.json) in the dev server. Vite's default pipeline served the
 * 8-14 MB CareGap files at ~1 MB/s, which dominated layer "ENABLING" time.
 * This caches raw + gzipped buffers in memory keyed by file ETag (size+mtime),
 * answers If-None-Match with 304, and serves full buffers with Content-Length
 * so HTTP/1.1 keep-alive connections finish in <5ms.
 */
const DATA_PREFIX = '/src/data/local_data/';
const ALLOWED_EXT = /\.(geojsonl|json)$/i;
const _bufferCache = new Map();

export function localDataStaticPlugin({ root }) {
  const base = path.resolve(root, 'src', 'data', 'local_data');
  return {
    name: 'gev-local-data-static',
    apply: 'serve',
    configureServer(server) {
      // Register before Vite's static/transform handlers so large layer files
      // reach the cache. Do not return Connect's app as a Vite post hook.
        server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        let pathname;
        try {
          pathname = decodeURIComponent(new URL(req.url || '', 'http://x').pathname);
        } catch {
          return next();
        }
        if (!pathname.startsWith(DATA_PREFIX) || !ALLOWED_EXT.test(pathname)) return next();
        // Leave Vite's own ?import / ?url module requests alone.
        if ((req.url || '').includes('?')) return next();
        const file = path.resolve(base, pathname.slice(DATA_PREFIX.length));
        if (!file.startsWith(base + path.sep)) return next();
        fs.stat(file, (err, st) => {
          if (err || !st.isFile()) return next();
          const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
          res.setHeader('ETag', etag);
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader(
            'Content-Type',
            pathname.endsWith('.json')
              ? 'application/json; charset=utf-8'
              : 'application/geo+json-seq; charset=utf-8',
          );
          res.setHeader('Vary', 'Accept-Encoding');
          if (req.headers['if-none-match'] === etag) {
            res.statusCode = 304;
            return res.end();
          }
          const wantGzip =
            /\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) &&
            st.size > 64 * 1024;
          res.statusCode = 200;
          if (req.method === 'HEAD') {
            if (!wantGzip) res.setHeader('Content-Length', String(st.size));
            return res.end();
          }

          const cached = _bufferCache.get(file);
          if (cached && cached.etag === etag) {
            if (wantGzip && cached.gz) {
              res.setHeader('Content-Encoding', 'gzip');
              res.setHeader('Content-Length', String(cached.gz.length));
              return res.end(cached.gz);
            }
            if (!wantGzip && cached.raw) {
              res.setHeader('Content-Length', String(cached.raw.length));
              return res.end(cached.raw);
            }
          }

          fs.readFile(file, (readErr, rawBuf) => {
            if (readErr) return res.destroy();
            if (wantGzip) {
              zlib.gzip(rawBuf, { level: 1 }, (gzErr, gzBuf) => {
                if (gzErr) return res.destroy();
                _bufferCache.set(file, { etag, raw: rawBuf, gz: gzBuf });
                res.setHeader('Content-Encoding', 'gzip');
                res.setHeader('Content-Length', String(gzBuf.length));
                res.end(gzBuf);
              });
            } else {
              _bufferCache.set(file, { etag, raw: rawBuf, gz: cached?.etag === etag ? cached.gz : null });
              res.setHeader('Content-Length', String(rawBuf.length));
              res.end(rawBuf);
            }
          });
          });
        });
    },
  };
}
