# CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace): GEV walkthrough

1. **Start GEV**: `cd D:\Tools\repos\gods-eye-view; npx vite --port 4173 --strictPort --host 127.0.0.1`, then open http://localhost:4173.
   All CareGap layers on: http://localhost:4173/?v=2&l=4.7.00.8.5.6.3.9
2. **Open the Layers panel** and enable any of these (layer-state token in brackets; each credit reads "… · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)"):
   - **Health Facilities** [3]: Nepal HDX/OSM facilities (pink `+`).
   - **Care Gaps** [4]: NPL + SSA straight-line gap/desert cells (amber `!`).
   - **Care Gaps (pop)** [5]: pop-weighted desert cells, WorldPop 2020 (orange).
   - **Care Gaps (travel time)** [6]: MAP Weiss 2020 motor/walk minutes (purple).
   - **Care Gaps (dam downstream)** [7]: GDW x HydroRIVERS exposure (teal).
   - **Care Gaps (network context)** [8]: Nepal PeeringDB city/country context (blue).
   - **Care Gaps (Overture facilities, 14 LMICs)** [9]: Overture Places healthcare overview, incl. Indonesia (green `+`).
   - **Care Gaps (clinics at hazard risk)** [00]: NGA/ETH/COD facilities, FIRMS fire + storm/flood exposure vs peer capacity (red `!`).
3. **Bands**: *gap* = 10–20 km and *desert* = ≥20 km straight-line to the nearest facility. Higher pop or longer travel minutes = higher priority. Hazard `risk_band` (from `overwhelm_risk`): low <20, medium 20–50, high ≥50. Dam layer ranks by gap+desert pop downstream (150 km trace, 2 km buffer). All estimates are `pending_human_review`.
4. **Click a facility or cell**: click any marker to open its card (name, category/class, distance, pop, minutes, fires/flood, risk, source).
5. **Director recipes** (Director/Scenes panel, each described "CareGap — by Guru's Grace"): `caregap-nepal-access`, `caregap-ssa-deserts`, `caregap-pop-deserts-global`, `caregap-traveltime-deserts`, `caregap-npl-netctx`, `caregap-quake-latest`, `caregap-dam-downstream`, `caregap-overture-lmic`, `caregap-hazard-risk` (+ generated storm recipe from `npm run caregap:storms`).
6. **Nepal phone API**: `node server/caregap-phone-api.mjs`, then `GET http://127.0.0.1:8787/check?lat=<lat>&lon=<lon>` returns the nearest facility and gap status.
7. **Routing**: OSRM at http://127.0.0.1:5000 (e.g. `/route/v1/driving/<lon1>,<lat1>;<lon2>,<lat2>`).

Data notes: the Overture overview keeps the most confident facility per 0.1° cell (38,290 of 1,188,599). Full per-country detail is in `src/data/local_data/hospitals/overture-healthcare/overture-healthcare-<ISO2>.geojsonl` (not loaded in the UI). Built by `scripts/caregap/build_overture_hazard_layers.py`.
