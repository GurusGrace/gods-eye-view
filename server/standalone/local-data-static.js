import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Fast static serving for large layer files and icon art in the dev server.
 * Vite's default pipeline served the 8-14 MB CareGap files at ~1 MB/s, which
 * dominated layer "ENABLING" time.
 *
 * Coverage:
 *   /src/data/local_data/**  .geojsonl / .json
 *   /dist/assets/**          .geojsonl / .json / .png
 *   /src/caregap/marker-assets/**  .png
 *
 * Freshness: every request stats the file on disk and builds an ETag from
 * size + mtime. The in-memory raw/gzip buffers are used only when that ETag
 * still matches. Cache-Control is no-cache, so browsers revalidate with
 * If-None-Match and receive a 304 or a new body immediately when the file
 * changes. Query strings are ignored for lookup (except Vite's ?import / ?url
 * / ?raw / ?worker / ?direct, which are left to Vite).
 */
const VITE_QUERY_KEYS = new Set(['import', 'url', 'raw', 'worker', 'direct']);

const MOUNTS = [
  {
    prefix: '/src/data/local_data/',
    rel: ['src', 'data', 'local_data'],
    ext: /\.(geojsonl|json)$/i,
  },
  {
    prefix: '/dist/assets/',
    rel: ['dist', 'assets'],
    ext: /\.(geojsonl|json|png)$/i,
  },
  {
    prefix: '/src/caregap/marker-assets/',
    rel: ['src', 'caregap', 'marker-assets'],
    ext: /\.png$/i,
  },
];

const _bufferCache = new Map();

function contentType(pathname) {
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/geo+json-seq; charset=utf-8';
}

function isViteModuleQuery(searchParams) {
  for (const key of searchParams.keys()) {
    if (VITE_QUERY_KEYS.has(key)) return true;
  }
  return false;
}

function resolveMount(pathname, root) {
  for (const mount of MOUNTS) {
    if (!pathname.startsWith(mount.prefix) || !mount.ext.test(pathname)) continue;
    const base = path.resolve(root, ...mount.rel);
    const file = path.resolve(base, pathname.slice(mount.prefix.length));
    if (!file.startsWith(base + path.sep)) return null;
    return { file };
  }
  return null;
}

export function localDataStaticPlugin({ root }) {
  return {
    name: 'gev-local-data-static',
    apply: 'serve',
    configureServer(server) {
      // Register before Vite's static/transform handlers so large layer files
      // reach the cache. Do not return Connect's app as a Vite post hook.
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        let url;
        try {
          url = new URL(req.url || '', 'http://x');
        } catch {
          return next();
        }
        const pathname = decodeURIComponent(url.pathname);
        if (isViteModuleQuery(url.searchParams)) return next();
        const hit = resolveMount(pathname, root);
        if (!hit) return next();

        // Always stat: mtime/size change invalidates the memory cache on this request.
        fs.stat(hit.file, (err, st) => {
          if (err || !st.isFile()) return next();
          const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
          res.setHeader('ETag', etag);
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Content-Type', contentType(pathname));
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

          const cached = _bufferCache.get(hit.file);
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

          fs.readFile(hit.file, (readErr, rawBuf) => {
            if (readErr) return res.destroy();
            if (wantGzip) {
              zlib.gzip(rawBuf, { level: 1 }, (gzErr, gzBuf) => {
                if (gzErr) return res.destroy();
                _bufferCache.set(hit.file, { etag, raw: rawBuf, gz: gzBuf });
                res.setHeader('Content-Encoding', 'gzip');
                res.setHeader('Content-Length', String(gzBuf.length));
                res.end(gzBuf);
              });
            } else {
              _bufferCache.set(hit.file, {
                etag,
                raw: rawBuf,
                gz: cached?.etag === etag ? cached.gz : null,
              });
              res.setHeader('Content-Length', String(rawBuf.length));
              res.end(rawBuf);
            }
          });
        });
      });
    },
  };
}
