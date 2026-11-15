# CareGap live hazard impact

> Restored 2026-10-16. The original file was never committed to git and no copy survived on disk, so this version was rebuilt from `data/global/hazard/live_impact.py`, `refresh_hazards.py`, `refresh-config.json`, and the live summary from 2026-10-16T18:06:14Z. Other docs (GEV-LAYER-INVENTORY.md, CAREGAP-COMPLETE-HISTORY-2026-10-13.md) link to it.

**This is an exposure estimate, not a measure of confirmed impact, and it is not medical advice.** `priority_score` is an index that ranks catchments by exposure. The legacy `people_at_risk` fields are aliases for that index. They do not predict casualties, closures or lives saved. We do not know whether a facility is operating, what its capacity is, or whether its routes are safe.

## What it produces
- `data/global/active-core/caregap-hazard-global.geojsonl` and `.summary.json` (schema `caregap-live-hazard-impact/2.0`)
- Atomic UI copies in `src/data/local_data/hospitals/global/` (layer `local-caregap-hazard`), along with `data/global/hazard/live-hazards-index.json`
- `data/global/hazard/refresh-status.json`, which records state, per-stage seconds and any error

## Inputs
| Input | Source | Freshness gate |
|---|---|---|
| Earthquakes | USGS M4.5+ for the past 7 days | must be `live` |
| Fires | NASA FIRMS VIIRS 24h world (`fetch_firms.py`, FIRMS_MAP_KEY) | snapshot no older than 2 h; volcano, persistent and outside-24h heat is filtered out |
| Storm/flood | GDACS TC/FL footprints (`scripts/caregap-storms.mjs` writes `alerts/caregap-storm-footprints.geojson`) | no older than 2 h |
| Cyclones | NOAA NHC from God's Eye `/api/cyclones` on :4173 | must be `live` |
| Facilities | `facilities_global_consolidated.parquet`, `core` profile (about 1.57M selected, pinned by SHA256 in the summary) | the profile must match the config |
| Population | GHSL 2025 cells, `candidate-core/gap_cells_v2.npz` | — |
| Lightning | not scored (no point-event source with cleared rights) | — |

## Pipeline (`refresh_hazards.py`)
1. Take a non-blocking OS byte lock on `hazard/refresh.lock`. If a run is already active, exit 0 with "Refresh already running".
2. Back up the current outputs to `hazard/refresh-backups/<UTC stamp>/`, keeping the last 24.
3. Run the stages: firms (420 s timeout), storms (900 s), then scoring with `live_impact.py` (1200 s), using at most 6 threads and DuckDB 2048 MB, with TEMP set to D:/tmp.
4. Validate the result: generated_at must be later than the start time, USGS and NHC must be live, and the profile must match. Then publish the UI copies atomically.
5. If anything fails, restore every output from the backup and write `state: failed` with the error class.

## Schedule
There is one Windows task, **CareGap-Hazard-Refresh**, which runs hourly at :28 and is limited to 30 minutes, with IgnoreNew for overlapping instances. Since 2026-10-16 it launches `CareGap-Hazard-Refresh.bat` through `conhost.exe --headless`, so it no longer opens a console window. The log is `data/global/hazard/auto-refresh.log`.

### Incident 2026-10-15/16: interrupted :28 runs
- **Cause.** A second task, `CareGap-Hazard-Refresh-Ultra`, was added on 2026-10-15 and ran the same script on the same :28 trigger with the same log. Both tasks are Interactive and showed visible cmd consoles. When a console window was closed, or an interrupt was sent to it, the run was killed: the log shows `^C` and the task result is 0xC000013A (STATUS_CONTROL_C_EXIT). The two tasks also raced for the lock and for the log file, and the loser exited 1. The 18:28 run on 2026-10-16 was also killed by a user restart at 18:29.
- **Fix.** The Ultra task's .bat is now a no-op. The original is kept as `.bak-20261016`. The task itself could not be disabled without admin rights. The main task now runs headless. XML backups of both tasks are in `sapphire/user/caregap-research/*.task-backup-20261016.xml`.
- **Admin follow-up.** Disable or delete the `CareGap-Hazard-Refresh-Ultra` task from an elevated shell.

## Manual run
`python data/global/hazard/refresh_hazards.py --gev http://127.0.0.1:4173 --threads 6` (needs God's Eye running on :4173).
