# God's Eye View - verified layer inventory

Verified live on 12 Oct 2026, 03:56-04:05 BST (UK time), against the dev server on :4173 (HTTP 200) or the upstream URL.
Key status comes from `.env` and shows key **names only**. Layer ids come from `src/data/layerState.js` / `layerStateTokenReservations.json` (39 ids, including the 33 user-facing layers plus helper ids).

**Summary.** 39 ids: 14 global, 25 regional or local. **Keyless / degraded:** `ais-live-vessels` returns 503 because `AISSTREAM_API_KEY` is empty. `traffic` has `TOMTOM_API_KEY` empty and uses an OSM fallback with no live flow. `street-level` has no Mapillary token (`configured:false`). `cctv` has 3,902 sources registered, but `/api/cctv/health` reports 0 healthy cameras. Google Maps keys are empty, so Street View and Places are unavailable. **No dead upstreams found.**

## Earthquakes (`earthquakes`, token `e`)
- Source: USGS `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson` (all magnitudes, past 24 h), fetched directly by the browser (`src/layers/earthquakes/source.js`). No key needed. Global coverage.
- Refresh: `updateInterval: 60000`, so it re-polls every 60 s. Circle radius is 2^mag km; M>=5.0 is drawn as significant.
- Live (03:56 BST): HTTP 200, **203 quakes** in the last 24 h. Newest event at **03:56:00 BST 12 Oct** (02:56:00 UTC). Feed generated 03:56:09 BST. 20 events are M4.5+.
- China: **0** events in the 24 h feed. In the USGS M4.5+ 7-day feed (167 events) there is **1**: M4.9, 114 km SW of Turpan, Xinjiang, at 19:15 BST on 6 Oct.

## Table
| id | token | name | source | key needed / configured | coverage | live status | count | newest data (UK) | verified (BST) |
|---|---|---|---|---|---|---|---|---|---|
| earthquakes | e | Earthquakes | USGS all_day.geojson | none | global | 200 | 203 | 03:56 12 Oct | 03:56 |
| flights | f | Aircraft | /api/flights -> OpenSky (anon) + adsb.lol | OPENSKY_CLIENT_ID/SECRET empty (anon mode) | global | 200 | 6,779 states | 03:56 | 03:56 |
| military | m | Military aircraft | /api/military (ADS-B military filter) | none | global | 200 | 76 aircraft | live | 03:56 |
| military-awareness | g | Military awareness overlay | derived from military + installations | none | global | (derived) | - | - | 03:56 |
| military-installations | i | Military installations | /api/military-installations (OSM/Overpass, bbox <=10 deg) | none | regional per viewport | 200 with valid bbox (400 without, by design) | per bbox | static OSM | 03:57 |
| ais-live-vessels | a | AIS live ships | /api/vessels -> AISStream | AISSTREAM_API_KEY **empty** | global | **503 missing-key** | 0 | - | 03:56 |
| satellites | s | Satellites | /api/celestrak/active -> CelesTrak GP | none | global | 200 | ~15.9k TLEs (47,818 lines) | current GP epoch | 03:58 |
| rocket-launches | x | Launches | /api/launches -> LL2 thespacedevs | LL2_API_TOKEN (optional) | global | 200 | 24 | 02:36 12 Oct | 03:56 |
| cctv | c | CCTV / traffic cams | /api/cctv/sources (DOT/511/TfL/Digitraffic, etc.) | none (Street View needs GOOGLE_MAPS keys, empty) | regional (NA/EU) | 200 | 3,902 sources; health 0 | - | 03:58 |
| alpr-cameras | p | ALPR cameras | tiles.dontgetflocked.com cameras-{cc}-hourly (OSM) | none | regional (US etc.) | 200 (tilejson) | vector tiles | hourly | 03:58 |
| fire-perimeters | 2 | Fire perimeters | /api/fire-perimeters -> NIFC ArcGIS + InciWeb | none | US | 200 | 110 | 03:56 | 03:56 |
| local-firms | w | Active fires (FIRMS) | /api/firms -> NASA FIRMS VIIRS area CSV | FIRMS_MAP_KEY set | global | 200 | 174,573 | 03:56 | 03:56 |
| weather-cyclones | y | Tropical cyclones | /api/cyclones -> NOAA NHC CurrentStorms.json | none | Atlantic + E/C Pacific | 200 | 1 (HU Simon, 105 kt) | adv. 04:00 BST | 03:57 |
| weather-radar | v | Radar | /api/weather (nowCOAST MRMS) | none | CONUS | 200 | 13 frames | 03:52 | 03:58 |
| weather-lightning | l | Lightning | /api/weather (nowCOAST lightning density) | none | Americas/Pacific | 200 | 13 frames | 03:45 | 03:58 |
| weather-satellite | o | Satellite IR | /api/weather clouds (nowCOAST/GIBS) | none | global (60S-60N) | 200 | frames | hourly | 03:58 |
| wind | k | Wind | /api/wind (NOAA GFS / ECMWF open data) | none | global | 200 | grid | 03:57 | 03:57 |
| radio | r | Radio | /api/radio/stations -> radio-browser.info | none | global | 200 | 750 | 03:57 | 03:57 |
| transit | j | Transit vehicles | /api/transit (GTFS-rt MBTA, HSL, OVapi, Metro Transit, TransLink, CapMetro, Entur) | none | regional (7 feeds) | 200 | MBTA 279 vehicles | live | 03:58 |
| bikeshare | b | Bikeshare | /api/gbfs proxy (Lyft, BCycle, PBSC...) | none | regional (US cities) | 200 | per system | live (ttl 60 s) | 03:58 |
| traffic | t | Traffic flow | /api/tomtom -> TomTom flow tiles | TOMTOM_API_KEY **empty** | global (with key) | 200 status, hasKey=false | - | - | 03:56 |
| directions | n | Directions | /api/route -> routing.openstreetmap.de OSRM | none | global | 200 | on demand | - | 03:58 |
| street-level | 0 | Street-level imagery | /api/mapillary | Mapillary token not configured | global | 200 configured:false | - | - | 03:56 |
| recent-imagery | 1 | Recent imagery | NASA CMR / GIBS HLS S30 | none | global | 200 | catalog | 03:57 | 03:57 |
| telegeography-submarine-cables | u | Submarine cables | bundled local_data/telegeography_submarine_cables | none | global | static file | bundled | static | 03:58 |
| bhote-koshi-2026 | h | Bhote Koshi 2026 event | bundled scene + USGS event us7000tbwb | none | regional (Nepal/Tibet) | static | scene | static | 03:58 |
| bhote-koshi-locator | z | Bhote Koshi locator | bundled (bhoteKoshiLocator.js) | none | regional | static | - | static | 03:58 |
| local-dams | q | Dams | local_data/dams/dams.geojsonl | none | global | 200 static | 704 | file 15 Sep | 03:59 |
| local-datacenters | d | Data centres | local_data/datacenters/datacenters.geojsonl | none | global | 200 static | 4,351 | file 15 Sep | 03:59 |
| local-hospitals | 3 | Hospitals | local_data/hospitals/hospitals.geojsonl | none | regional (NPL focus) | static | 7,301 | file 11 Oct 19:12 | 03:59 |
| local-overture-healthcare | 9 | Overture healthcare | hospitals/global/overture-healthcare-global-overview.geojsonl | none | global | static | 38,238 | 11 Oct 21:36 | 03:59 |
| local-caregap | 4 | CareGap deserts | hospitals/caregap-deserts.geojsonl | none | regional | static | 23,036 | 11 Oct 11:23 | 03:59 |
| local-caregap-pop | 5 | CareGap population | global/caregap-deserts-global-pop.geojsonl (GHSL) | none | global | static | 33,551 | 11 Oct 22:36 | 03:59 |
| local-caregap-traveltime | 6 | CareGap travel time | global/caregap-deserts-global-traveltime.geojsonl (MAP 2020) | none | global | static | 33,553 | 11 Oct 22:37 | 03:59 |
| local-caregap-ind-overture | 02 | CareGap India | caregap-deserts-IND-overture-merged-pop.geojsonl | none | regional (IND) | static | 16,218 | 11 Oct 18:03 | 03:59 |
| local-caregap-dam-downstream | 7 | Dam downstream | global/caregap-dam-downstream-global-top.geojsonl (GDW + HydroRIVERS) | none | global | static | 12,000 | 11 Oct 22:54 | 03:59 |
| local-caregap-netctx | 8 | Network context | global/network-context-global.geojsonl (PeeringDB) | none | global | static | 3,660 | 11 Oct 21:42 | 03:59 |
| local-caregap-fac-netctx | 01 | Facility network context NPL | facility-network-context-NPL-top.geojsonl | none | regional (NPL) | static | 4,000 | 11 Oct 17:40 | 03:59 |
| local-caregap-hazard | 00 | Live hazard impact | global/caregap-hazard-global.geojsonl (rebuilt; see CAREGAP-LIVE-IMPACT.md) | FIRMS_MAP_KEY set | global | static, refreshable | see doc | see doc | 03:59 |

Notes: "static" means a bundled file served by Vite (200 via /src/data/local_data/...); its newest data is the file build time. In probes, 400s from `/api/military-installations` (missing bbox) and `/api/gbfs` (missing upstream target) are by-design request errors, not outages.
