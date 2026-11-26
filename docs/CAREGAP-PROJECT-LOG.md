# CareGap / God's Eye Health: Project Log (start to 2026-10-11 ~17:32 BST)


## 2026-10-11 18:03 Europe/London — deserts-pop no-delta + IND overture pop-join
- UI `caregap-deserts-pop` already preferred Overture/accel/gov/cnes (11553 / ~3.46 MB); no rebuild delta.
- Finished `access-gap-IND-overture-merged-pop` + deserts (16218 pts); %gap+desert 1.86%; UI still prefers IND-gov (0.337%).
- Backup `D:\Tools\repos\sapphire\user\user_backups\caregap-20261011-180242`; evidence under caregap-research `UI_DESERTS_POP_NO_DELTA_*` + `IND_OVERTURE_POP_EVIDENCE_*`.
- Licenses: WorldPop CC BY 4.0; Overture/OSM ODbL/CDLA as existing.

Owner and attribution: Jasdeep Singh ("Flying Sikh"), GitHub https://github.com/gods-eye-view. Project name: CareGap / God's Eye Health.
Compiled 2026-10-11 ~17:35 BST from on-disk sources. No passwords, tokens, or API key values appear in this log.
Sources merged: `sapphire\user\caregap-research\FULL-PROJECT-REPORT-2026-10-11.md` (start to ~14:00), `gods-eye-view\src\data\local_data\hospitals\STATUS.md`, `NEPAL_ACCESS_GAP_EVIDENCE.json` (17:24), `docs\caregap-global-hazard-capacity.md`, `docs\caregap-nepal-phone-stack.md`, `docs\caregap-routing-valhalla-status.md`, `docs\caregap-integration-plan.md`, the `user_backups\caregap-*` list, Grok box notes (`caregap-overture-healthcare-filter.md`, `caregap-gov-api-onboarding\`, `caregap\netctx\`), and the afternoon session record.
Anything marked **(unverified)** was not checked against a file or live state when this log was written.

---
## 1. Summary
CareGap uses only open data to map where people live far from health care, then layers live hazards on top. It is built into the God's Eye View (GEV) map app.
- **Nepal first:** 7,267 OSM facilities and 5,413 population-weighted cells. About 3.8% of people fall in the gap/desert bands, and the population-weighted median distance is ~1.7 km. Re-verified PASS at 17:24.
- **Expansion:** all 49 SSA countries plus 14 LMICs, using WorldPop, HOT OSM, Overture, GRID3/3iS/WHO, Brazil CNES and India NIN/NHP.
- **In GEV:** layers on tokens 3 to 8, including travel time, dam downstream and PeeringDB network context.
- **Afternoon additions:**
  - a local OSRM Nepal router on :5000
  - a Nepal phone API on :8787 (local only)
  - global hazard-to-facility capacity scoring v0.2 for NGA, ETH and COD
  - a pull of 1.19M Overture healthcare places
  - imagery QA (48/50 pass)
  - Healthsites.io onboarding (key waiting for admin approval)
- **Guardrails:** open data only, aggregate outputs, facility status "unknown" unless MoH-validated, human review before any alert, and no scanning of hospitals or their networks.

## 2. Timeline by phase (all BST, 2026-10-11 unless noted)
| Time | Phase | What happened |
|---|---|---|
| before 11:00 (earlier sessions) | Phase 0: Nepal base | `hospitals.geojsonl` (7,267 HDX/OSM facilities). `access-gap-NPL` 0.05° grid: 5,413 cells; served 2,317 / limited 1,519 / gap 1,076 / desert 501; median 6.07 km. |
| ~11:00–11:30 | Phase 1: SSA geometry | Maina et al. 2019 MFL (CC0): 96,395 geocoded facilities, 49/49 SSA ISOs built in ~229 s. Research file `caregap-deserts-SSA` (141,279 points). UI `local-caregap` (token 4) shows NPL plus SSA HIGH-15 deserts. |
| ~11:40 | Phase 2: Nepal population | WorldPop 2020 1 km join: 3.842% of people in gap+desert; population-weighted median 1.66 km. Recipe `caregap-nepal-access`. |
| 11:58 | UI | `local-caregap-pop` (token 5), "Care Gaps (pop)". |
| ~12:00–12:25 | Phase 3: population joins | 49 SSA countries (1,105.7M people, 14.87% in gap+desert). 14 LMIC wave-1 (HOT OSM) with WorldPop joins. Recipe `caregap-ssa-deserts`. |
| 12:42–12:55 | Merges | LMIC top-5k merge (2.85B people, 18.128%). UI `caregap-deserts-pop` = NPL 1,553 + SSA 5,000 + LMIC 5,000 = 11,553. Recipe `caregap-pop-deserts-global`. |
| 13:00–13:20 | Overture gap-fill | Overture release 2026-09-23.1 merged for all 14 LMICs. |
| 13:07 | Ledger fix | Token-ledger fixtures fixed: tests went from 2/8 to 77/77 PASS. Same run: BRA CNES bulk pull, India NIN+NHP pull, HAPI probe. |
| 13:15–13:26 | Overture pop and registries | Overture-merged population joins. SSA accelerators (COD/NGA/ETH/SSD). BRA CNES merge (157,133 facilities); IND gov merge (379,946). |
| 13:39 | Quake alerts | 6 quakes of M5.5+, all outside coverage, so 0 alerts. |
| ~14:00 | Report | Mid-day full report written. UI deserts-pop rebuilt to use the preferred sources. |
| 14:05–14:11 | FIRMS | FIRMS env and fires fix (backups `caregap-firms-env-…140526`, `caregap-firesfix-…141118`). |
| 14:19 | Network context and travel time | PeeringDB NPL network-context sidecar built. `local-caregap-traveltime` (token 6) wired. |
| 14:31 | Routing | OSRM `osrm-routed` started on 127.0.0.1:5000 (Nepal MLD). |
| afternoon | Phase 4 work | Phone API; hazard-capacity v0 to v0.2; storm footprints; Overture healthcare pull; DeepSearch netctx; gov API onboarding; imagery QA. |
| mid-day to ~16:52 | Outage | The PC went offline (Grok Bot desktop app disconnected). It reconnected ~16:52. |
| 17:03 | UI | `local-caregap-dam-downstream` (token 7) wired: 1,454 dams. |
| 17:21–17:24 | Nepal re-verify | `facility_status=unknown` set on all 7,267 facilities. Nepal Access Gap re-verify **PASS**. `local-caregap-netctx` (token 8) wired. Tests 77/77. |
| ~17:32 | Now | See section 11 for work in progress. |

## 3. Data sources and licences
| Source | Use | Licence |
|---|---|---|
| OSM via osgeonepal/oex Geofabrik NPL 2026-05-09 / HDX | Nepal facilities | ODbL (OSM); CDLA Permissive 2.0 package |
| HOT OSM health_facilities (HDX/S3) | LMIC wave-1 | ODbL |
| Maina et al. 2019 SSA public MFL (doi 10.6084/m9.figshare.7725374) | SSA facilities | CC0-1.0 |
| GRID3 COD v9.0, GRID3 NGA v3.0 (24/37 states), 3iS ETH 2025, WHO/OCHA SSD MFL Apr 2025 | SSA accelerators | CC BY |
| WorldPop 2020 1 km UN-adj (doi 10.5258/SOTON/WP00671) | Population | CC BY 4.0 |
| Overture Places 2026-09-23.0 / .1 | Gap-fill and healthcare pull | CDLA / Apache / CC0 by source; merges with OSM may be ODbL derivatives |
| Brazil CNES (opendatasus, 2025-06-11 snapshot) | BRA registry | Open government data |
| India NIN 2025 + NHP (data.gov.in via mirror) | IND registry | GODL |
| MAP / Weiss et al. 2020 travel time | Token 6 | CC BY |
| GDW v1.0; HydroRIVERS v1.0 | Dams (token 7) | CC BY 4.0; HydroSHEDS licence |
| PeeringDB fac/ix/org | Network context (token 8, DeepSearch) | PeeringDB AUP / data terms (attribution) |
| World Bank / ITU indicators | Country broadband tiers | World Bank CC BY 4.0; ITU terms (unverified per indicator) |
| NASA FIRMS (VIIRS/MODIS NRT) | Fires | NASA open data |
| GDACS, NHC | Storms and floods | Public, attribution |
| USGS | Quakes | Public domain |
| Smithsonian GVP Holocene volcanoes | Volcano filter | Smithsonian GVP terms (unverified) |
| Natural Earth | Country polygons | Public domain |
| OSM extract (Geofabrik `nepal-latest.osm.pbf`) | OSRM graph | ODbL |

## 4. Layers in GEV
| Token | Layer id | File (`src\data\local_data\hospitals\`) | Recipe |
|---|---|---|---|
| 3 | `local-hospitals` | `hospitals.geojsonl` (7,267 NPL) | used by several recipes |
| 4 | `local-caregap` | `caregap-deserts.geojsonl` (NPL + SSA HIGH-15 deserts, ~23k points) | `caregap-ssa-deserts` |
| 5 | `local-caregap-pop` | `caregap-deserts-pop.geojsonl` (11,553: NPL + SSA-top-5k + LMIC-top-5k, preferred sources) | `caregap-nepal-access`, `caregap-pop-deserts-global` |
| 6 | `local-caregap-traveltime` | `caregap-deserts-pop-traveltime.geojsonl` (11,553) | `caregap-traveltime-deserts` |
| 7 | `local-caregap-dam-downstream` | `caregap-dam-downstream-top.geojsonl` (1,454) | `caregap-dam-downstream` |
| 8 | `local-caregap-netctx` | `access-gap-network-context-NPL.geojsonl` (1,553) | `caregap-npl-netctx` |

Tests: infrastructure + layerState + ledger **77/77 PASS** (17:24). The next free token is listed in STATUS as "9" (the text is garbled; treat as unverified).

## 5. Services and ports
| Service | Bind | Details | State at ~17:32 |
|---|---|---|---|
| OSRM `osrm-routed` v26.10.0 (Windows binaries) | 127.0.0.1:5000 | Binaries `D:\Tools\osrm\binding_napi_v8`; profiles `D:\Tools\osrm\profiles` (`car.lua`); graph `D:\Tools\osrm\data\nepal-latest.osrm` (MLD); log `D:\Tools\osrm\routed.log`. Started 14:31. Smoke test Kathmandu→Pokhara: 199.8 km, ~176 min. No Docker, no WSL. | Port open (checked live). The routed.log shows 200s at 16:55 and 17:04. |
| CareGap phone API (`server\caregap-phone-api.mjs`, Node) | 127.0.0.1:8787 | Endpoints: `/health`, `/route`, `/nearby`, `/fires`, `/gap`, `/check`. ~118 MB RAM. GET only, rate limited. | Port open (checked live). Local only. The `CAREGAP_TOKEN` + Cloudflare tunnel step is **planned, not done**. |
| GEV UI | :4173 (preview) / `npm run dev` | Never exposed | (unverified whether running) |
| Valhalla | — | Not installed (C: protection). OSRM chosen instead. | — |

## 6. Scripts and paths
- **Deliverables:** `D:\Tools\repos\gods-eye-view\src\data\local_data\hospitals\`
- **Research root:** `D:\Tools\repos\sapphire\user\caregap-research\`
  - `build_access_gap.py`, `join_npl_pop.py`, `join_ssa_pop.py`, `lmic_pop.py`
  - `merge_ssa_pop_deserts.py`, `merge_lmic_pop_deserts.py`, `join_overture_pop.py`
  - `ssa-accelerators\accel_pipeline.py`
  - `build_npl_peeringdb_netctx.py`
  - `lmic-tranche\` (BRA\cnes, IND\gov, overture, HAPI-COVERAGE.md)
- **Alert modules:** `gods-eye-view\scripts\caregap\` (`quake.mjs`, `lib.mjs`, `data.mjs`, `fires.mjs`, `dams.mjs`, `caregap.test.mjs`). Also `scripts\caregap-storms.mjs`.
- **Hazard capacity:** `scripts\caregap\hazard_capacity_v0.py` writes to `.gev-cache\caregap-hazard\`:
  - `hazard-capacity-{NGA,ETH,COD}.geojsonl` and `-summary.json`
  - `gvp-holocene-volcanoes.geojson`
  - `facility-network-context-{NGA,ETH,COD}.geojsonl`
  - `prev-v0.1\`
- **Storm footprints:** `alerts\caregap-storm-footprints.geojson`.
- **Alerts:** `src\data\local_data\caregap-alerts\` (`caregap-quake-alerts.json`, `caregap-imagery-qa.json`, `traveltime-prototype-top20.json`).
- **Overture healthcare:** `gods-eye-view\data\overture\healthcare\healthcare_<ISO2>_2026-09-23.parquet` (14 files).
- **Box (Grok, not the PC):**
  - `/workspace/caregap-overture-healthcare-filter.md`
  - `/workspace/caregap-gov-api-onboarding/` (ABDM_INDIA, SATUSEHAT_INDONESIA, CHECKLIST, OPEN_DATASETS, GLOBAL_ALTERNATIVES)
  - `/workspace/caregap/netctx/` (`run_netctx.py`, `out/`: 16 country-city JSON files, NGA/ETH/COD facility sidecars, `report.json`)
- **Docs:** `gods-eye-view\docs\` (`caregap-integration-plan.md`, `caregap-global-hazard-capacity.md`, `caregap-nepal-phone-stack.md`, `caregap-routing-valhalla-status.md`, this log).

## 7. Metrics and results
**Nepal (Access Gap PASS, 17:24)**
- 7,267 facilities: Point 6,465 / Polygon 799 / MultiPolygon 2 / LineString 1.
- 5,413 cells; 28.8M people; 3.842% in gap+desert; population-weighted median 1.66 km.
- 1,553 desert/gap points.
- Facility status is unknown for all facilities.

**SSA (49 countries)**
- 1,105.7M people; gap 100.5M; desert 63.9M; 14.87% in gap+desert.
- Highest shares: SDN 76.9%, GNB 61.9%, SOM 56.5%.
- With accelerators:

| ISO | Before | After |
|---|---:|---:|
| COD | 18.81% | 4.66% |
| NGA | 2.58% | 1.03% |
| ETH | 12.74% | 4.50% |
| SSD | 40.40% | 35.06% |

**LMIC wave-1 (HOT)**
- 2.85B people; 18.128% in gap+desert.
- Overture-merged results:

| ISO | Gap+desert |
|---|---:|
| VNM | 5.65% |
| AFG | 62.44% |
| PAK | 21.56% |
| IDN | 9.44% |
| THA | 0.54% |

**Registries**
- BRA CNES-merged: 157,133 facilities; 2.798% in gap+desert; population-weighted median 0.85 km.
- IND gov-merged: 379,946 facilities; 0.337% in gap+desert; population-weighted median 1.34 km.

**Dams:** 1,454 exposed dams in the UI file (14,595 in the full file). Top countries: Brazil 450, Zimbabwe 287, Vietnam 224.

**Quakes:** 6 events of M5.5+, all outside coverage, so 0 alerts.

**OSRM:** Kathmandu→Pokhara 199.8 km, ~176 min.

**Hazard to facility capacity v0.2**
- Exposed facilities (≤25 km of a fire):

| ISO | Exposed | Total facilities |
|---|---:|---:|
| NGA | 2,197 | 35,774 |
| ETH | 4,352 | not recorded |
| COD | 6,331 | not recorded |

- Volcano filter (Smithsonian GVP): Nyamulagira's 176 detections removed.
- Pharmacies and drug stores excluded (ETH: 8,659 removed).
- Storm and flood footprints: 85 shapes (`caregap-storms.mjs`).
- Top risk facilities: Doro Duguri HC (Borno), Detbahri HP (Afar), PS Kipiri (Tanganyika).
- All outputs are estimates pending human review.

**Overture healthcare pull** (release 2026-09-23.0, top level `health_care`)
- 14 countries, 1,188,599 places, ~98 MB. A live check found 14 files totalling 90.2 MiB (~94.6 MB).

| Country | Places |
|---|---:|
| BR | 370,273 |
| IN | 277,388 |
| MX | 208,045 |
| TH | 69,467 |
| ID | 57,138 |
| PH | 47,999 |
| VN | 39,426 |
| EG | 31,988 |
| CO | 30,449 |
| PE | 30,140 |
| PK | 12,500 |
| BD | 12,336 |
| YE | 781 |
| AF | 669 |

- Schema change: `categories` was removed in release 2026-09-23.0. Its replacements are `taxonomy.hierarchy` / `primary` / `alternates` plus `basic_category`.
- Caveats: pharmacies are likely missing, and places without an address country were missed.

**DeepSearch network context** (PeeringDB + World Bank/ITU only; no scans)
- NGA/ETH/COD facility sidecars.
- Country/city context for 16 ISOs (BGD BRA COD COL EGY ETH IDN IND KEN MEX NGA PAK PER PHL THA VNM).
- Broadband tiers.
- Context only; not used in risk scoring.

**Satellite imagery QA:** 48/50 pass (`caregap-imagery-qa.json`).

## 8. Accounts and onboarding status
| Item | Status |
|---|---|
| Indonesia SATUSEHAT | Sign-up blocked: needs a +62 phone number. |
| India ABDM HFR | Needs a registered organisation; takes months. |
| Healthsites.io | OSM account `gods-eye-viewp25GurusGrace` created and email-confirmed. API enrolment submitted (contact Jasdeep Singh, jasdeeprocks25@gmail.com; org CareGap / God's Eye Health; url https://github.com/gods-eye-view). Key created; status "Waiting admin approval". A routine checks every 2 h. |
| NASA FIRMS | Key configured in env (14:05 backup `caregap-firms-env`). The value is not recorded here. (unverified beyond the backup name) |
| Philippines NHFR / Kenya KMHFL / Nigeria NHFR | 403 or unreachable (as of the mid-day report). |
| AMD credits | Form submitted; confirmation pending (unverified / from memory). |

## 9. Known issues and open decisions
- **Open decision:** 13 persistent heat cells in COD (likely mines) are kept in the hazard layer until the user decides whether to drop them.
- **C: drive** has ~3.45 GB free (live check: 3.44 GB) against a target of at least 10 GB. Heavy work stays on D: (67.25 GB free).
- **Phone API** is not yet exposed. It needs a `CAREGAP_TOKEN` of at least 24 characters plus a Cloudflare tunnel/Access before any phone use.
- **Distances:** gap layers use straight-line km. OSRM car times are a lower bound (monsoon, landslides and trails are not modelled).
- **Overture healthcare:** pharmacy coverage is incomplete and places without an address country are missed.
- **Data quality:** the NGA accelerator covers only 24/37 states. ETH may still contain duplicates. MAP travel times disagree with OSM on some "desert" cells.
- **Facility status** is unknown everywhere unless MoH-validated.
- **Visual check:** no browser check of the new layers has been recorded (unverified).
- **Twin skills:** Nmap fails. Recon tools must never be used against facility hosts.
- **OSRM file names:** an MLD build has no single `nepal-latest.osrm` file. The graph is a set of `nepal-latest.osrm.*` files, which are present.

## 10. Backups (`D:\Tools\repos\sapphire\user\user_backups\`)
- **Main backups:** `caregap-20261011-` followed by:
  - 110015, 112342, 113956, 114904, 115212
  - 121015, 121453, 122250, 122551, 122551-status, 122619
  - 124202, 125054
  - 1300, 1310, 131520, 132125, 133937, 134007
  - 140151, 141125
  - 165940 (dam wire), 172135 (hospitals normalise), 172313 (netctx wire)
- **Other:** `caregap-firms-env-20261011-140526`, `caregap-firesfix-20261011-141118`.
- **This log:** any earlier copy would be backed up as `CAREGAP-PROJECT-LOG.md.bak-<timestamp>` next to the file. There was none at creation.

## 11. Next steps
**In progress now (~17:32):**
- Loading the Overture healthcare layer into GEV.
- Indonesia using OSM health data, because the Healthsites key is still pending.
- An NGA/ETH/COD hazard-risk layer in GEV.
- A walkthrough at `docs\caregap-walkthrough.md` (not yet on disk at 17:35).

**Then:**
1. Decide what to do with the 13 COD heat cells.
2. Healthsites approval: pull its data once the key is approved.
3. Phone API Phase 2: token, cloudflared on D:, Cloudflare Access, then the PWA.
4. Feed OSRM `road_min` into hazard capacity (v2). Build per-country graphs on D: only.
5. Hazard capacity: v1 population multiplier; 15-min tick runner; extend to NPL, the 16 ISOs, and then global.
6. Free C: up to at least 10 GB.
7. Do a visual browser QA of tokens 3–8.

**Standing rules:**
- No live scanning of hospitals or medical networks.
- Arsenal and defence data are refused.
- Open data only.
- Aggregate outputs with human review.

## 2026-10-11 17:50 BST — Overture + hazard layers in GEV; Guru's Grace branding
- Token 9 `local-overture-healthcare` "Care Gaps (Overture facilities, 14 LMICs)": `src/data/local_data/hospitals/overture-healthcare-overview.geojsonl` (38,290 pts, best-confidence per 0.1°, from 1,188,599 Overture rows, 14 LMICs incl. ID 57,138). Per-country full files in `overture-healthcare/`.
- Token 00 `local-caregap-hazard` "Care Gaps (clinics at hazard risk)": `caregap-hazard-capacity.geojsonl` (12,880 pts NGA/ETH/COD, risk_band low/medium/high).
- Recipes added: `caregap-overture-lmic`, `caregap-hazard-risk`. All caregap-* recipes now have a description "CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)"; layer credits for tokens 3–00 carry the same credit.
- Indonesia: covered by Overture; no HOT/OSM Indonesia extract found; Healthsites API not called (key pending).
- Tests: layerState + ledger + infrastructure 77/77, director/document 59/59. Token-ledger tests updated for 9 and 00.
- Share link: http://localhost:4173/?v=2&l=4.7.00.8.5.6.3.9
- Backups: sapphire/user/user_backups/caregap-20261011-173310 and caregap-20261011-174504.

## 2026-10-11 18:57 (UTC+1) India Overture layer + CareGap layers default-on

- India gov-based rows in caregap-deserts-pop.geojsonl kept unchanged (a swap was tried, then restored byte-identical from caregap-deserts-pop.geojsonl.bak-govIND).
- New separate layer local-caregap-ind-overture ('Care gap India (Overture facilities)'), token 02, data hospitals/caregap-deserts-IND-overture-merged-pop.geojsonl (16,218 gap/desert cells).
- India figures: gov-merged facilities 0.337% pop in gap+desert, median 1.34 km (pop-weighted) / 2.3 km (cells); Overture+gov merged 1.86%, median 2.16 km (pop-weighted) / 4.16 km (cells), 214,369 facilities.
- Travel time (local-caregap-traveltime) NOT recomputed: it samples MAP Weiss 2020 rasters (2019 facility inputs), not our facility list; no local raster to re-sample for India.
- Default-on: plain open (no v/l params, nothing stored) now enables all CareGap layers; stored prefs get them once (gev:layer-defaults-on:caregap-v1); v=2&l= links still override.
