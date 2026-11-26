# CareGap global plan

Historical snapshot: 2026-10-11. This plan's statement that no global downloads had started is superseded by the verified work recorded in `docs/caregap-work-status.md` and `docs/caregap-global-facility-sources.md` (2026-10-12). Treat the coverage table and estimates below as a point-in-time planning baseline, not current inventory or completion status. Recheck available disk space before any new large build; the figures and cache instructions below were recorded on 2026-10-11.

## Current coverage

| Layer | Countries | Features | File size |
|---|---|---|---|
| local-hospitals | NPL | 7,301 (points, polygons, 1 line) | 4.6 MB |
| local-caregap | 16 (SSA + NPL) | 23,036 | 8.2 MB |
| local-caregap-pop | 54 (NPL/SSA/LMIC) | 11,551 | 3.6 MB |
| local-caregap-traveltime | 55 | 11,553 | 5.1 MB |
| local-caregap-ind-overture | IND | 16,218 | 5.1 MB |
| local-caregap-dam-downstream | 31 | 1,454 | 1.2 MB |
| local-caregap-netctx | NPL | 1,553 | 1.0 MB |
| local-caregap-fac-netctx | NPL | 4,000 | 2.9 MB |
| local-overture-healthcare | 14 LMICs | 38,290 (from 1.19 M rows) | 10.2 MB |
| local-caregap-hazard | NGA, ETH, COD | 12,880 | 7.2 MB |

## Global sources, per layer

| Layer | Global source | Raw download | Build time | Fits on D? |
|---|---|---|---|---|
| hospitals / overture-healthcare | Overture Places (global, filter category = health). Query S3/Azure GeoParquet with DuckDB and pull only the health columns. Optionally merge healthsites.io and OSM amenity=hospital/clinic. | About 8-10 GB for all Places parquet, about 0.5-1.5 GB for the filtered health subset (roughly 4-6 M rows) | 1-3 h | Yes |
| caregap, caregap-pop, ind-overture | Global facilities (above), plus WorldPop 2020 1 km UN-adjusted global mosaic (about 1 GB) or GHSL GHS-POP 2025 1 km (about 0.5 GB), on a global 0.05° grid with nearest-facility distance (KD-tree) | About 2 GB | 2-6 h (CPU) | Yes |
| caregap-traveltime | MAP Weiss 2020 global healthcare travel-time rasters, motorized and walking (about 2 x 0.2-1 GB GeoTIFF). Sample at the cell centroids. | About 2 GB | Under 1 h | Yes |
| caregap-dam-downstream | GDW v1.0 (global, about 0.3 GB) and HydroRIVERS (global, about 1.5 GB). Rerun the existing pipeline worldwide. | About 2 GB | 3-8 h | Yes |
| caregap-netctx / fac-netctx | PeeringDB full dump (global, about 50 MB JSON, no scanning). City/country join against global facilities and cells. | Under 0.1 GB | Under 1 h | Yes |
| caregap-hazard | NASA FIRMS (global, already live in the app) plus GDACS/IBTrACS storms and GloFAS/GDACS floods (global feeds). Rerun the capacity model on global facilities. | About 1-3 GB rolling | 1-3 h | Yes |

Total working set is about 15-25 GB raw plus about 10 GB intermediates, so roughly 35 GB at most on D.

## UI constraint

Each served GeoJSONL file has to stay at about 10-15 MB or less (around 40k features). The 38k Overture overview already makes headless software-GL renders slow. For global coverage, ship one overview file per layer (top-N or one cell per 0.25°) and split the detail into per-country files under local_data/hospitals/<layer>/<ISO3>.geojsonl, loaded on demand. Do not add new layer IDs; keep the existing IDs and the existing tokens 00, 01, 02 and 4-8.
