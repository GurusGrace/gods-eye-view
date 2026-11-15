# Golden Globe — release notes

**Release date: 2026-11-12**
**Version: v0.4.0**
**Branch: `main` (local working branch, 24 commits ahead of `origin/main`)**

## What this release is

The Cesium globe was replaced by a MapLibre globe that boots in seconds, keeps
the original launch sequence byte-for-byte, and runs the whole CareGap catalog
plus the live feeds on the same approved artwork.

## The launch sequence (unchanged, verified)

`index.html` cover (photo card, *More information*) → **Enter** → the exact
Cesium dawn shader, ported verbatim → the golden dawn card → click → the 3D map
opening over **Harmandir Sahib, Amritsar** (zoom 11.2, pitch 58, bearing 30).

The cover is copied verbatim from `index.html`; the dawn keeps the original
shader and timeline; only the camera basis was rebuilt for the globe.

## What was fixed in this release

### The globe went black
- The page fetched `./maplibre/manifest.json`; the server answered with its
  HTML shell, the JSON parse failed and the map never started. The manifest is
  now looked for at both roots, the body is sniffed for JSON instead of
  trusting the HTTP status, and every asset path resolves against the root the
  manifest was actually found in.
- The raster imagery was hidden the instant 3D switched on, before a single 3D
  tile had painted — so a cold tile fetch opened on a black screen. The
  imagery now stays visible until the tiles renderer reports real geometry.

### The globe disappeared when you turned it
- MapLibre's globe projection defaults to `minZoom: -2`. Below zoom 0 the
  transform is invalid: city dots, cluster badges and the approved 3D art
  projected **into the sea**, and on a shared-memory GPU the renderer died.
  The floor is 0.9, with a guarded settle after a drag.
- The 3D tiles renderer was created eagerly at map load and kept rendering
  behind the dawn, queueing the whole planet mid-flight. It is now created on
  first use, only near the ground, and yields the screen during camera motion.

### Frame rate
| | Before | After |
|---|---|---|
| 3D tiles cache | 0.4 GB (library default) | 80 MB / 400 tiles |
| Tiles detail | `errorTarget` 20 | 42 |
| 3D renderer | 2× pixels, MSAA | 1× pixels, no MSAA, 20 fps cap |
| Dawn shader | 2× pixels, < 1 fps, capped at 34 frames | half resolution, 51–60 fps, time-driven |
| **Startup** | **85 s to the card** | **12 s to the card** |

### The globe read wrong at planet scale
- Cluster chips and the approved 3D icons were drawn at street-zoom size, so a
  few bubbles swallowed whole continents and the 3D art towered over the
  planet. Chips now interpolate 7 px → 22 px with zoom, icons 0.10 → 0.55, and
  cluster counts 7 px → 12 px.
- The map is padded by the layers panel's width so the earth is centred in the
  space the visitor can actually see.

## The catalog

15 bundled datasets — 7,301 health facilities · 25,000 facility hazard
exposures · 23,036 access-gap cells · 703 dams · 4,351 datacenters · 38,238
Overture healthcare POIs · 16,218 India care-gap · 20 Antarctic imagery-gap ·
3,660 network-context cities · 16,157 facility network context · 712 submarine
cables · 1,917 cable landing points — with roads from OpenStreetMap, the
approved 3D icons, and Google Photorealistic Tiles for the 3D.

Live feeds are the same public sources as the Cesium app: USGS earthquakes,
OpenSky aircraft, NASA FIRMS fires, WFIGS perimeters, NOAA NHC cyclones,
CelesTrak satellites, Space Devs launches, AIS vessels, transit, GBFS,
CCTV, radio, ALPR, Overpass installations, GFS wind, and the live weather
tiles (radar, satellite, lightning, NASA GIBS).

## Known limits, stated plainly

- A programmatic teleport across the globe (India → UK in one frame) is
  pathologically slow on this shared-memory GPU. Dragging, wheel zoom and the
  app's own fly-to are smooth at 60 fps.
- The app's own preview server (vite on 4173) can wedge under a heavy request
  burst and recovers on its own; `alexandra/tools/gev-static-server.py` serves
  the globe without vite.

## Commits in this release

```
07b10ff  launch: Enter now hands off to the fast MapLibre globe
44e9b7c  globe: fix the black screen, the disappearing globe and the frame stalls
d7d95cd  globe: 3D opens on imagery, not on black
7c4f259  globe: clusters and icons scale with zoom, and the earth sits clear of the panel
```

Earlier in the series: `41f1769` (the original launch sequence, byte-for-byte) ·
`d5c795f` (every live layer of the Cesium catalog, ported and verified) ·
`ea37e6d` (Harmandir Sahib startup, hybrid Google 3D, live feeds) ·
`ff830a4` (every bundled CareGap layer, roads and the approved 3D icons) ·
`5ec0860` (card mojibake, default-stack cable pass, drifted tests).
