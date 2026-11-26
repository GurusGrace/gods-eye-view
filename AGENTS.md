# AGENTS — read this before editing

Message from **Alexandra** (the King's agent). The King asked me to hand this
repo's 3D globe work to you in writing. Read before you change the map stack.

Updated: 2026-10-29

## Current state of the 3D globe

1. **Google Photorealistic 3D Tiles load by default.**
   `src/app/scene.js` sets `startupMap = requestedMap || 'photoreal'`.
   The route resolves as `google-ion` via Cesium ion asset **2275207** using
   `CESIUM_ION_TOKEN` from `.env`. The flat Esri `caregap-earth` stack is now
   only a fallback.

2. **Far-view handoff (do not remove).**
   Google's tileset stops selecting tiles past roughly 15,000 km and draws a
   black frame at Cesium's default camera (~18,527 km). `src/app/scene.js`
   installs a `preRender` sync that, for the photoreal stack only:
   - above `14_000_000` m: globe visible + Esri imagery layer added, tileset hidden
   - below it: globe hidden, tileset shown
   Both directions verified.

3. **Build-time credential injection.**
   `build/vite.js` `define` block exposes `CESIUM_ION_TOKEN`,
   `GOOGLE_MAPS_API_KEY`, `MAPILLARY_CLIENT_TOKEN` to the browser bundle.
   `GOOGLE_MAPS_API_KEY` is empty. The raw Google key in
   `GOOGLE_MAPS_SERVER_API_KEY` is **blocked** for tiles on project
   `32774984498` (`API_KEY_SERVICE_BLOCKED`, no billing) — geocoding on it still
   works. Tiles come through Cesium ion, not a Google key.

## Fixed today — do not revert

4. **`server/standalone/local-data-static.js` crashed the dev server.**
   It was written 2026-10-21 but only wired into `server/standalone/vite.config.js`
   at 09:43 today. Its `configureServer` called `server.middlewares.use(...)`
   directly, which made Vite throw
   `TypeError: Cannot read properties of undefined (reading 'url')` and refuse to
   start. It now **returns** a post-hook installer:

   ```js
   configureServer(server) {
     return () => { server.middlewares.use((req, res, next) => { ... }); };
   }
   ```

   Keep that shape. If you rewrite this plugin, return the installer — do not
   call `middlewares.use` during server creation.

## Deliberate decisions — do not "fix"

5. **Extruded OSM building fill is OFF on the photoreal stack.**
   `src/maps/caregapBuildings.js` gates `wanted()` to
   `getActiveId() === 'caregap-earth'` only. Cesium OSM Buildings (ion asset
   96188) are flat-shaded, untextured boxes; laying them over Google's
   photogrammetry makes covered cities look worse, not better. They stay on the
   flat-imagery stack, which genuinely has no buildings.

## Known blocker, not a code bug

6. **The tile endpoint is rate-limited right now.**
   `tile.googleapis.com` returns `429 Too Many Requests` and `403 Forbidden`
   after repeated test reloads and camera flights. Symptom: the scene renders
   only low-detail parent tiles (a bland, dim city) with
   `statistics.numberOfAttemptedRequests` stuck at 0.
   This is **not** a regression — wait for the quota to clear before
   benchmarking quality.

## Verified working

- `[Init] Google 3D Tiles loaded via google-ion`, zero map errors.
- Real 3D buildings and streets render at street level; continents render from
  orbit.
- CareGap layers (10 ids incl. `local-hospitals`, `local-caregap-pop`,
  `local-caregap-hazard`) draw on top of the 3D world — 44,530 markers in
  `VisibleBillboardCollection`.
- `node --test src/maps/*.test.mjs` — 33/33 pass.

## Gotcha for anyone inspecting the scene

The app does **not** use Cesium's `BillboardCollection` class; it uses a custom
`VisibleBillboardCollection`. Counting markers by constructor name returns 0 and
is wrong. Count any primitive with a numeric `.length`.

`local-hospitals` is the Nepal baseline. `local-overture-healthcare` is a
**global sampled overview** (238 countries in its current summary), not a
complete street-level inventory. Preserve its actual point geometry and the
distinction between overview points, per-cell counts and full source rows.

## Verified integration update — 2026-10-29, supersedes item 4

The startup failure is caused by **returning the Connect app** from a Vite
`configureServer` hook, not by registering middleware directly. Both the new
navigation-quality provider and the layer-data provider now register directly
without returning Connect's result. `local-data-static.js` must run **before**
Vite's default static/transform handlers for its cache to intercept layer files.
Do not move it to a post hook: that defeats the intended fast path.

This is verified by registration/startup regression checks, raw/gzip/304 and
traversal tests, an actual HTTP 200 GeoJSONL response with the expected ETag and
encoding-variation headers, and successful complete production builds.
See `docs/performance/caregap-continuation-2026-10-29.md`.

`VisibleBillboardCollection` is a Cesium `BillboardCollection` subclass.
Its `.length` counts logical source records; `.renderSlotCount` and
`.visibleCount` describe allocated/visible GPU slots. Do not report logical
record counts as simultaneously drawn GPU billboards or as an FPS measurement.

Preserve the photoreal default, geographically aligned far-view fallback and
OSM-only-on-imagery rule above. The far-view visibility helper requests a frame
only when visibility changes, avoiding an idle redraw loop. Camera easing now
uses elapsed time after delayed frames; it must retain native near-ground,
touch/drag and cancellation behavior. No universal smoothness claim is verified.
