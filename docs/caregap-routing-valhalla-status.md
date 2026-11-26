# CareGap item 4b: road routing (Valhalla/OSRM) - status & scale recipe (2026-10-11)

## Status: NOT INSTALLED - stopped by design (C: protection)
- No docker, valhalla_service, osrm-routed on PATH; nothing listening on 8002/5000/8080.
- WSL has NO distro installed. Docker Desktop / WSL distro default to C: (C: has ~3.9 GB free) -> not installed.
- Free: C 3.9 GB, D 68.7 GB, E 10.2 GB. RAM ~18 GB (enough for country-scale Valhalla, not planet).
- Fallback prototype: src/data/local_data/caregap-alerts/traveltime-prototype-top20.json
  (top 20 desert cells by pop, MAP motor/walk minutes, road_min_valhalla=null, status pending_human_review, no facility names).
  Caveat: MAP motor_min for several >=20 km "desert" cells is ~1 min -> MAP 2019 facility set differs from OSM/HOT set; flag for review.

## Queued install recipe (D:-only), run when approved
1. Set TEMP/TMP=D:\Tools\tmp.
2. Option A (preferred): WSL distro imported to D:
   wsl --install --no-distribution  (needs admin + reboot; small C footprint for WSL kernel only)
   download Ubuntu rootfs tar to D:\Tools\wsl\ ; wsl --import ge-valhalla D:\Tools\wsl\ge-valhalla <tar>
   inside: apt install docker.io (data-root on /mnt/d is slow; keep vhdx on D: instead - import already does this)
   docker run -p 8002:8002 -v /data:/custom_files -e tile_urls=https://download.geofabrik.de/asia/nepal-latest.osm.pbf ghcr.io/gis-ops/docker-valhalla/valhalla:latest
   Nepal pbf ~100 MB, tiles ~0.5-1 GB.
   Option B: OSRM Windows binaries (osrm-extract/contract/routed) in D:\Tools\osrm with nepal-latest.osm.pbf, car.lua, port 5000.
3. Smoke: GET http://localhost:8002/route (or /sources_to_targets matrix).

## Prototype routing step (once engine is up)
- Input: caregap-deserts-pop-traveltime.geojsonl desert cells for one ISO; candidates = k=5 nearest facilities (straight-line, local file only) per cell.
- Valhalla sources_to_targets (auto + pedestrian) -> min time; write road_min_valhalla into the same JSON schema; aggregate only.

## Scaling to top 5,000 cells
- Group cells by ISO; build per-country tiles (Geofabrik extracts) on D:; a full SSA+LMIC set ~ 20-40 GB tiles -> D: only, one country at a time, delete pbf after build.
- Matrix calls: 5,000 cells x 5 candidates = 25k pairs; batched 50x5 per call -> ~100 calls, minutes on localhost.
- Never bulk-query public OSRM/Valhalla demo servers. Recompute only cells touched by quake/fire/storm alerts thereafter.
