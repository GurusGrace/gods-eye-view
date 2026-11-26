# CareGap item 5 - Sentinel-2 imagery QA

Script: scripts/caregap/imagery.py (Python; venv D:\Tools\venvs\caregap-imagery: pystac-client, rasterio, numpy, pillow)
Run: $env:TEMP='D:\tmp\caregap-imagery'; $env:TMP=$env:TEMP; D:\Tools\venvs\caregap-imagery\Scripts\python scripts\caregap\imagery.py --limit 50 --workers 6
Input: hospitals/caregap-deserts-pop-traveltime.geojsonl (fallback caregap-deserts-pop.geojsonl), top N by pop, access_band desert/gap.
Source: Element84 Earth Search v1, sentinel-2-l2a, eo:cloud_cover<20, last 365 days, lowest-cloud scene. COG window reads only (B04/B03/B02/B08 10 m, B11 + SCL 20 m resampled), 2.56 km box = 256x256 px.
Outputs: src/data/local_data/caregap-alerts/caregap-imagery-qa.json (status pending_human_review); chips D:\caregap-research\imagery\<cell>_rgb.png, <cell>_ndvi.png.
QA: pass if >=50% pixels valid after SCL cloud/shadow/snow mask. review_hint (builtup_frac>=0.02 via NDBI>0 & NDVI<0.2) is a hint, not a verdict. No facility names.

## Scaling to 5k
- Pilot: 50 cells, 135 s with 6 workers, ~11.6 MB chips (~230 KB/cell).
- 5k estimate: ~1.2 GB chips on D; ~1.5-2 h at 8 workers. Run with --limit 5000 --workers 8.
- Before scaling: add resume (skip cells whose chips exist), write JSON incrementally / per-ISO3 shards, retry with backoff on STAC 429/5xx, optionally switch chips to JPEG/WebP (~3x smaller).
- Keep TEMP/TMP + CPL_TMPDIR on D (script forces this); VSI_CACHE off so nothing spills to C.
