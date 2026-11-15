# Source-only branch

This branch carries the application **source**, not the data lake. It is the same tree as the
development checkout minus three things, so it can live under GitHub's push and file limits:

| Excluded | Size | Why |
| --- | --- | --- |
| `data/` | ~7.2 GB | Country extracts (`china-latest.osm.pbf` is 1.5 GB), population rasters, global parquet facilities, hazard capacity GeoJSONL. GitHub rejects files over 100 MB. |
| `src/data/` | ~3.8 GB | The generated local dataset store the app reads at runtime (hospitals, hazards, consolidated facility parquet). |
| `work/` | ~45 MB | Scratch space from agent sessions; nothing depends on it. |

Individual blobs over 20 MB were dropped too (the largest survivor is
`src/maps/assets/nasa-earth-clouds-2023.glb` at 18 MB).

Everything else is intact: `src/`, `server/`, `public/`, `scripts/`, `docs/` with its demo media,
`config/`, alerts, tests, and the licence.

## Running it

The globe half of the app runs standalone — `public/maplibre/` needs no backend and no data lake,
only a Google Maps key with Photorealistic 3D Tiles enabled (see `public/maplibre/globe.js`).
It is also published on its own, with a live demo:
[gods-eye-globe](https://github.com/GurusGrace/gods-eye-globe) ·
[gurusgrace.github.io/gods-eye-globe](https://gurusgrace.github.io/gods-eye-globe/).

The full data-driven application needs `data/` and `src/data/` restored, which are produced by the
import scripts in `scripts/` from the sources listed in `DATA_SOURCES.md`.

## Note on the key

`public/maplibre/globe.js` in this branch carries a placeholder instead of the project's Google key.
Set your own, or inject one at runtime with `window.GEV_PHOTO_KEY` before the module script loads.
