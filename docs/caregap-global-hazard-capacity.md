# CareGap / God's Eye — Global Hazard-to-Facility Capacity Layer (design v0)
Historical design snapshot (2026-10-11), superseded by the current implementation recorded in `docs/caregap-work-status.md`. The v0 rollout, source counts, capacity language and cadence below are planning notes, not current product behavior. Current output is a research-only exposure estimate with unknown facility operation/beds, no verified surge capacity, and pending human review.
Scope guard: open data only. No network scanning, no live probes of health facilities, no ASN "arsenal". netctx fields are context only and are not used in risk scoring.

## Goal
For every country, every 15 min: which facilities are inside or near an active hazard (fire, flood, cyclone), and how much local surge capacity they have. Output is a ranked "likely to be overwhelmed" list for each country and admin1, for ministry triage.

## Data joins
1. **Hazard layers (already in repo)**
   - Fires: `.gev-cache/firms.json`, VIIRS N20/N21/SNPP + MODIS NRT, about 139k detections globally per pull.
   - Cyclones and floods: `alerts/caregap-storm-alerts.json` (GDACS TC/FL + NHC; footprints are wind buffers, cones, or affected-area polygons). v1 needs the footprint polygons written to disk. Today only per-alert summaries are saved, so v0 can match storms by country only.
   - Later: dams/traveltime layers, quakes (`scripts/caregap/quake.mjs`), GloFAS flood forecast.
2. **Facilities**
   - SSA: WHO-GMP/KEMRI MFL (CC0) via netctx `facility-network-context-{NGA,ETH,COD}`.
   - NPL: OSM/HOT.
   - Global expansion: the Overture healthcare filter (`/workspace/caregap-overture-healthcare-filter.md`) plus `hospitals GeoJSONL`.
3. **Join**
   - Spatial grid index at 0.1° (v0).
   - Fire→facility: haversine, with 5 km "near" and 25 km "far" bands, plus summed FRP.
   - Storm/flood→facility: point-in-polygon on footprint (v1). v0 adds the country-level alert level.
   - Travel time (v2): replace radius with OSRM `road_min` (Nepal OSRM at 127.0.0.1:5000 already works; add per-country OSRM/Valhalla builds on D:).
4. **Capacity proxy**, all available TODAY with no gov APIs:
   - Facility tier from name or type (referral 4 / hospital 3 / comprehensive 2 / primary 1). Overture categories will replace the name regex.
   - Peer surge capacity: sum of peer tiers within 10 km. This stands in for "where do patients overflow to".
   - Nearest-facility density, and pop-in-gap / desert population from the `access-gap-<ISO>-pop` 0.05° cells (WorldPop). Planned for v1 as a demand multiplier.
   - Beds: OSM `beds=` tag and healthsites.io `beds` where present. Sparse, so use opportunistically.
   - `road_min` to nearest higher tier (v2).
5. **Score (v0)**
   - risk = (3·fires≤5km + fires≤25km + ln(1+FRP≤25km) + storm_level) / (tier + 0.25·Σpeer_tier≤10km)
   - v1 adds a population multiplier: risk × log(pop_in_catchment).

## Refresh cadence
- FIRMS updates about every 3 h per satellite pass, and GDACS updates about every 6 h or on events. A 15-min CareGap routine should:
  - check source `at` / `generated_at`;
  - recompute only when a hazard input changed (hash), and only for countries whose bbox contains new hazards.
- Static layers (facilities, peers, capacity proxy, pop) are precomputed weekly into `facility-capacity-<ISO>.parquet` so each 15-min tick only does the hazard join.

## Storage on D: (72 GB free; E: about 10 GB)
- NGA v0 output: 17 MB geojsonl (35.8k facilities). Slimming to exposed-only plus parquet gives about 1–2 MB.
- Global facilities (Overture healthcare, about 1.5–2M points): about 1–2 GB geojsonl, about 300 MB parquet.
- Per-tick hazard outputs (exposed-only): under 50 MB per tick globally. Keeping 7 days at 15 min (672 ticks) with dedupe on unchanged inputs: about 5–10 GB worst case. Add a retention job.
- Per-country OSRM graphs: 1–30 GB each (IND/BRA are the largest). Budget 40 GB on D:. Never C:.

## RAM / CPU risk
- v0 is pure Python with whole-file facility load. NGA: about 150 s, dominated by the peer-capacity loop over all 35k facilities in dense Kano. Fix in v0.1: precompute peers once with a KD-tree (scipy/sklearn BallTree) and score only facilities within 25 km of a hazard. Expected under 5 s per country.
- IND/BRA (about 200k+ facilities each, dense): full-load dicts are about 1–2 GB RAM. Use pyarrow/duckdb with a spatial extension, or a streaming H3 join. Global FIRMS (27 MB JSON) loads fine. OSRM for IND/BRA needs about 16–32 GB RAM to build. Build on a bigger box or do region extracts.

## Rollout
NGA, ETH, COD (netctx facilities) → NPL (OSM + OSRM) → the 16 context ISOs (BGD BRA COD COL EGY ETH IDN IND KEN MEX NGA PAK PER PHL THA VNM) using Overture facilities → global.

## Outputs
- `.gev-cache/caregap-hazard/hazard-capacity-<ISO>.geojsonl` (per-facility)
- `hazard-capacity-<ISO>-summary.json` (counts, exposed by admin1, top-N risk)
- Next: a God's Eye scene layer, plus feeding top-N into caregap alerts with `pending_human_review`.
