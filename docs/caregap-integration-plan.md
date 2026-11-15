# CareGap x God's Eye: Integration Plan
Initial plan written 2026-10-11. The original inventory below is retained; implementation status was checked against the code and generated assets on 2026-10-12.
Repo: `D:\Tools\repos\gods-eye-view` · Research: `D:\Tools\repos\sapphire\user\caregap-research`

## Current verified status (2026-10-12)

| Workstream | Status | Evidence and limits |
|---|---|---|
| Quake + care-access exposure | Implemented for research estimates | `data/global/hazard/live_impact.py` scores population catchments against magnitude/distance exposure. It is not ShakeMap/PAGER and does not verify damage, closures or service. |
| Cyclone/flood exposure | Implemented for research estimates | GDACS footprint and NHC storm paths feed the same scorer; candidate events require human review. |
| Fire exposure | Implemented for research estimates | FIRMS feed is filtered and joined to the conservative core profile. Lightning remains omitted because the available raster is not an event feed. |
| Road travel-time coverage | Partial | A historical travel-time layer exists; global refreshable top-cell routing and its validation remain open. Do not bulk-query the public OSRM demo server. |
| Imagery QA of settlements | Not implemented | Needs a human-review queue, licensed footprint source and uncertainty labels. |
| Public road-camera route matching | Offline research tool implemented; real candidate run requires supplied snapshots | `D:\Tools\repos\sapphire\user\caregap-research\route_camera_match.py` accepts a saved route, enriched camera catalog and documented facility-point snapshot. Its 13-pack endpoint reference is `public_road_camera_catalogs.json`; each camera input must carry a catalog URL validated against the allowlisted HTTPS host/path. It enforces 200 m route distance, 1 km facility exclusion, known/unknown timestamps and human review. The current `/api/cctv/sources` response omits source URLs and retrieval timestamps, so inputs need explicit source metadata. No route/facility snapshot was supplied for a real run. No images are fetched and no frame proves route safety or facility status. |
| Dam downstream flowpath | Partial | Existing proximity context is not a downstream model; a sourced HydroSHEDS flowpath remains open. |

The live hazard pipeline currently uses the versioned `core` facility profile (1,573,781 selected records). Facility operations and capacity remain unknown. See `docs/caregap-work-status.md` for current provenance, source dates, test status and blockers.

## 0. Inventory, taken from the code

### 0.1 God's Eye layers (`src/data/layerState.js`, 32 layer ids)
| Layer id | Data source (from the code) | Cadence (from the code) | Key files |
|---|---|---|---|
| earthquakes | USGS `earthquake.usgs.gov/.../summary/all_day.geojson` | polled | `src/layers/earthquakes/source.js`, `src/data/earthquakes.js` |
| local-firms (FIRMS fires) | NASA FIRMS CSV | via proxy | `src/data/firmsCsv.js`, `firmsAdapt.js`, `firmsHeatmap.js` |
| fire-perimeters | InciWeb / ArcGIS | via proxy | `firePerimetersProxy.test.mjs`, `fireAnchors.js` |
| weather-radar / weather-lightning / weather-satellite | NOAA nowCOAST / mapservices.weather.noaa.gov, NASA GIBS | radar 20 min and lightning 45 min max frame age; clouds 240 min; `RADAR_MAX_GAP_MS` and `LIGHTNING_MAX_GAP_MS` are 30 min | `src/layers/weather/index.js`, `clock.js`, `source.js` |
| weather-cyclones | NOAA NHC | via proxy | `cyclonesProxy.test.mjs` |
| wind | GFS / ECMWF IFS, open-meteo | grid | `src/data/wind.js` |
| satellites | CelesTrak TLE for orbits and passes | tracked-refresh logic | `src/data/satellites.js`, `satellitePass.js`, `issPass.js` |
| recent-imagery | NASA CMR / GIBS / Earthdata | on demand | `src/layers/weather/imageryHost.js` |
| flights / military | adsb.lol, OpenSky, adsbdb | POLL 60 s; tracked refresh at ~1 s | `src/layers/flights/*`, `adsbLolFallback.js` |
| military-awareness / military-installations | OSM names and registry | static | `militaryAwareness*.js`, `militaryInstallations.js` |
| ais-live-vessels | AIS stream via a local proxy | streaming, with a watchdog | `aisLiveVessels.js`, `aisStreamAdapter.js`, `aisWatchdog.js` |
| cctv | public DOT road cameras (Caltrans, TxDOT, DriveBC, 511ON, NSW, Digitraffic FI, Vegvesen NO, EE, Calgary, DelDOT, Austin, Warendorf) | static frame refresh, about 10 s to 60 s | `src/data/cctv*.js` |
| alpr-cameras | dontgetflocked tiles | tiles | `alprCameras.js` (EXCLUDED from CareGap) |
| traffic | TomTom flow tiles | about 10 min (`REFRESH_INTERVAL_MS 600_000`) | `traffic*.js`, `tomtomTiles.js` |
| transit / bikeshare | GTFS-RT, TfL, GBFS | about 10 s to 60 s | `transit*.js`, `gtfsRealtime.js`, `gbfsSource.js` |
| directions | OSRM routing.openstreetmap.de | on demand | `directions.js`, `routeSteps.js` |
| street-level | Mapillary | on demand | - |
| radio | radio-browser.info | on demand | `radio*.js` |
| rocket-launches | launch feed | - | `rocketLaunches.js` |
| telegeography-submarine-cables, local-dams, local-datacenters | local GeoJSON | static | `local_data/*`, `infrastructure.js` |
| local-hospitals (token 3), local-caregap (4), local-caregap-pop (5) | local GeoJSONL (OSM/HOT, WorldPop) | static | `local_data/hospitals/` |
| bhote-koshi-2026, bhote-koshi-locator | local incident evidence pack | static | `bhoteKoshi*.js` |
Other code: regional brief / GDELT and Google News (`regionalBrief.js`), Nominatim, the analyst engine. Other local_data folders: cctv_ground_heights, natural_earth, neighborhoods, osm_military_names, us_census_counties.
Director recipes (`src/scenes/recipes.js`): the Bhote Koshi evidence pack (about 10 beats), `caregap-nepal-access`, `caregap-ssa-deserts`, `caregap-pop-deserts-global`.

### 0.2 CareGap assets
- `hospitals/`: 50 SSA+NPL `access-gap-<ISO>` geometry files plus `-pop` joins. 14 LMIC wave-1 countries (BGD IDN PAK PHL EGY AFG YEM VNM THA COL PER MEX BRA IND) have `-pop`, and some also have `-overture-merged(-pop)`. Also present: `BRA-cnes-merged`, `ETH/NGA/SSD-accel-merged`, per-country `caregap-deserts-*-pop`, `caregap-deserts-LMIC-pop(-top)` (523,794 points; top 5000), `SSA-pop(-top)`, and `caregap-deserts-pop.geojsonl` (11,553 cells = NPL 1553 + SSA-top 5000 + LMIC-top 5000), plus `ssa-public-health-facilities.geojsonl` and `ssa-by-country/`.
- LMIC headline (STATUS.md): 2.85 B people, of whom 275 M are in a gap band (10-20 km) and 241 M in a desert band (>=20 km), 18.1% combined. Population is WorldPop 2020 (CC BY 4.0). Facilities are OSM/HOT (ODbL), with facility_status set to unknown.
- Historical tranche note: `lmic-tranche/PROGRESS.json` records 14/14 geometry and population joins; treat its modeled access percentages as that source-vintage output only. Current India NIN/NHP 2025 snapshots are staged and reconciled with the existing 379,946-row national baseline; the official OGD NIN listing reports an Aug 11, 2026 update, but the CSV endpoint timed out and its resource-level licence field is blank. Brazil CNES snapshot is June 2025. See `docs/caregap-work-status.md` for current source, candidate and license status; all original national baselines remain preserved.
- Verification update (2026-10-12): `node --test src/data/layerStateTokenLedger.test.mjs` passes 8/8; the old token 3/4/5 failure note is cleared. Remaining work includes review of quarantined historical hospital files, network-context dry runs and dam-flowpath integration; no quarantined facility status is treated as verified.
- Local public-data tools for Amass/SpiderFoot/Shodan/Nmap/Masscan are now implemented at `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\`; 17 fixture tests pass and parent-host bounded checks were recorded in `public_data_tools/VERIFICATION.md`. They use certificate transparency/RDAP or supplied historical corpora only, report partial coverage, and do not run active scans.

## 1. Feature -> health use
| God's Eye feature | Health-data use |
|---|---|
| earthquakes (USGS) | Intensity-radius x pop-weighted gap/desert cells and facilities = live "people cut off from care" estimate |
| local-firms / fire-perimeters | Facility exposure (buffer hits) and desert cells newly cut off |
| weather-radar/lightning/cyclones/wind | Cyclone cone or heavy-rain footprint x facilities/deserts = exposure forecast 24-72 h ahead |
| recent-imagery / satellites (TLE passes) | QA of settlements in desert cells (are people really there?). Pass prediction says when fresh imagery of an affected desert is likely |
| directions (OSRM) | Replace straight-line km with a road-network travel time for the top desert cells |
| traffic (TomTom) and public DOT road cams ONLY | Status of access routes (closures, flooding) on the routes to the nearest facility. Cameras are never pointed at or near hospitals |
| flights / ais-live-vessels | Context only: medevac/airport and port activity after a disaster. Low priority; no tracking of individuals |
| regional brief (GDELT/news) | Corroborate facility damage reports. Human review required |
| local-dams | Downstream facility and desert exposure if a dam fails (the Bhote Koshi pattern) |
| submarine cables, datacenters, military, ALPR, radio | No health use / excluded |
| Director recipes | Emit "CareGap Impact: <event>" recipes from the alert hooks below |

## 2-3. Ranked combinations (impact x feasibility)
| # | Combination | Impact | Feas. | Novel vs existing |
|---|---|---|---|---|
| 1 | Quake x pop-deserts "cut off from care" | H | H | USGS PAGER estimates exposed population, but not care access; WHO/OCHA do this manually after an event. Automated access-weighted exposure is new |
| 2 | Cyclone/flood forecast x facilities x deserts | H | M-H | GDACS/OCHA publish exposure; the facility-plus-desert view is the new part |
| 3 | FIRMS fires x facility buffers | M | H | FIRMS alerts exist; tying them to a facility list with access gaps is new |
| 4 | OSRM travel time for the top-5000 desert cells | H | M | Malaria Atlas friction surfaces (Weiss 2020) already exist. The new part is cell-level and refreshable |
| 5 | Imagery QA of desert settlements | M | M | Overlaps HOT/Meta settlement layers. Here it is a QA step, not novel |
| 6 | Road cams + traffic on access routes (public DOT only) | L-M | M | Cameras are mostly in high-income countries and miss LMIC deserts, so value is limited |
| 7 | Dam layer x downstream facilities | M | M | The Bhote Koshi recipe already shows this pattern |

### Details
1 Quake. Have: USGS feed (`src/layers/earthquakes/source.js`), `caregap-deserts-*-pop`, `access-gap-*-pop`, facilities. Missing: an intensity->radius model (magnitude/depth heuristic or ShakeMap from the USGS detail feed), a spatial index, and an alert sink. Effort: 1-2 days. Hook (every 15 min): poll all_hour/all_day, filter M>=5.5 inside the LMIC/SSA bbox, sum the population of gap+desert cells and facilities within the radius, and emit an alert JSON plus a Director recipe `caregap-quake-<id>` (fly to the epicentre and enable earthquakes + local-caregap-pop + local-hospitals).
2 Cyclone/flood. Have: NHC proxy, radar, wind. Missing: NHC covers the Atlantic/E-Pacific only, so add GDACS/JTWC (new source), plus cone polygon parsing. Effort: 2-3 days. Hook: poll NHC/GDACS, intersect cones with facilities and deserts, emit a `caregap-storm-<id>` recipe when facilities in the cone exceed N.
3 Fires. Have: FIRMS CSV pipeline, facilities. Missing: a buffer join and dedup. Effort: 0.5-1 day. Hook: poll FIRMS (skip the cycle if unchanged), flag facilities within 5 km, emit an alert.
4 Travel time. Have: the `directions.js` OSRM client and top-5000 cells. Missing: a self-hosted OSRM (no bulk queries to the public demo server) and OSM extracts. Effort: 3-5 days. Hook: offline; recompute only the cells touched by alerts 1-3.
5 Imagery QA. Have: CMR/GIBS, TLE passes, partial Overture merge. Missing: a building-footprint check and a review UI. Effort: 2-4 days. Hook: queue cells flagged by 1-3 for review and predict the next pass.
6 Road cams. Have: the cctv catalog and TomTom. Missing: route-to-camera matching. Effort: 2 days. Hook: for alert regions, list public cams within 200 m of the OSRM access route and send them to a human. Never pick cams near facilities.
7 Dams. Have: local-dams, the Bhote Koshi recipe template. Missing: a downstream flowpath (HydroSHEDS). Effort: 3 days. Hook: trigger on an earthquake or extreme rain near a dam.

Prerequisite: fix `layerStateTokenLedger.test.mjs` (tokens 3/4/5) before adding layers. Add one runner script (Python, on D:) scheduled every 15 min that writes `alerts/*.json` plus generated recipes.

## 4. Ethics guardrails
- No hospital network mapping: no IP, ASN, PeeringDB, Shodan, port, or domain-infrastructure enumeration of facilities. Review the `facility-network-context-NPL-dryrun` file and the `SKILL-caregap-health-network-context` file, and probably quarantine or remove them.
- Twin skills (if they exist) only for public organisation metadata (registries/CT logs). No probing and never against facility hosts.
- No surveillance of facilities or people. Cameras: only public DOT road cams on access routes, never selected by proximity to a facility. ALPR and tracking of individual flights or vessels are excluded.
- Aggregate outputs only. Keep facility_status unknown unless MoH-validated, and label estimates as estimates.
- Respect licenses (WorldPop CC BY, OSM ODbL, FIRMS/USGS attribution) and public API rate limits. Use a self-hosted OSRM for bulk routing.
- Humans review alerts before any outward use.
