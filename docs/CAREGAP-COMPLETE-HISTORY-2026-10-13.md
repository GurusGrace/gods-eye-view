# CareGap, God's Eye and Sapphire: consolidated history and active goal

Prepared 13 October 2026 from saved local project records and this chat's verified work. Read the overview first; the verbatim appendices preserve the detailed recorded history, paths, counts, caveats and next tasks. This is a dated handoff, not a release declaration.

## Scope and evidence

The project is CareGap / God's Eye Health, integrated into God's Eye View, with Sapphire research and tooling support. The purpose is to combine documented health-facility locations, population/access gaps and dated hazard/environmental information into a useful global research and review interface.

Work came from Grokbot/Grok Build, Sapphire, OpenCode, other coding sessions and this Codex conversation. The historical files attribute some contributions, but they do not establish who authored every change. This document therefore distinguishes saved project history from directly verified recent work. It does not claim Codex alone created everything.

The complete original Grokbot/Sapphire J voice conversations were not recovered. Missing voice transcriptions, remote files and unsaved sessions cannot be reconstructed faithfully. The appendices include the available local records without silently filling those gaps. Earlier licence assertions and model estimates remain historical statements; later corrections supersede them.

No credential values or .env files are included. Local work has not been externally published by this continuation.

## 1. Original Nepal implementation

- The early Nepal baseline used 7,267 documented OSM/HDX facility records. The later bundled point file has 7,301 records; these are different recorded snapshots, not a single unchanged count.
- The first 0.05-degree access grid had 5,413 cells: 2,317 served, 1,519 limited, 1,076 gap and 501 desert. The early cell median distance was 6.07 km.
- WorldPop 2020 population weighting produced a historical estimate of 3.842% of people in gap/desert bands and a weighted median distance of 1.66 km. These are model outputs from that vintage, not current patient access or service availability.
- Facility status was explicitly set to unknown, and the Nepal access-gap evidence was reverified. Recipes, layer tokens, fixtures and backups were created.
- Local routing work used OSRM on port 5000, with a Nepal MLD graph. A historical Kathmandu–Pokhara smoke test returned about 199.8 km and 176 minutes. Routing was not validated for monsoon conditions, trails, closures or emergency dispatch.
- A local phone API on port 8787 exposed health, route, nearby, fires, gap and check endpoints, with GET-only/rate-limit design. Public exposure, authenticated tunnel/Access and PWA rollout remained planned; current runtime must be checked before claiming that service is up.
- Valhalla was researched but OSRM was selected; the older records document storage and installation constraints.

## 2. Africa and LMIC expansion

- The historical Maina 2019 public master list supplied 96,395 geocoded records across 49 sub-Saharan African country codes.
- SSA geometry and population joins were built, followed by 14 LMICs using HOT/OSM and Overture supplements. An early SSA model represented 1,105.7 million people and estimated 14.87% in gap/desert bands; an early LMIC merge represented 2.85 billion and estimated 18.128%. These are historical model figures, not verified live national coverage.
- Preferred early source files for Nepal + 49 SSA + 14 LMIC countries were preserved. A later audit normalized 868,264 prior-source rows and retained provenance/geometry limitations.
- Accelerator inputs included GRID3 COD, GRID3 Nigeria (only 24 of 37 states), 3iS Ethiopia and WHO/OCHA South Sudan. Their limitations and possible duplicates remain documented.
- Early map exports sampled top gap cells to keep the interface manageable. A displayed sample is not the entire underlying dataset.
- India and Brazil government-derived country baselines were incorporated historically and retained through later global work: India 379,946 records and Brazil 157,133 records in their recorded merged baselines. Later derived candidates do not overwrite those baselines.

## 3. Global consolidation and corrections

- The broad global baseline contained 5,310,343 healthcare POIs. It includes dental, diagnostics, alternative medicine, optical and other categories; it cannot truthfully be called a global hospital list.
- An initial three-country supplement candidate contained 5,342,298 rows and 31,955 additions.
- The broader consolidated candidate contains 5,894,001 rows, with 583,658 additions over the broad baseline. Recorded audits count 237 country codes in that candidate; source-country counts and country-code coverage measure different things.
- The main global displayed Overture overview contains 38,238 sampled points from 5,202,717 broad source POIs, representing 230 country codes, with three displayed rows missing a country code. The source catalog lists 238 countries. Sampling and POI categorization prevent treating this as a complete official facility map.
- America and Europe were checked explicitly: recorded samples include US 6,158, Canada 1,347, Mexico 1,183, Brazil 3,204, Argentina 876, Chile 289, Colombia 428, Peru 391 and Italy 469. Those are overview samples, not national completeness counts.
- The global population-gap export has 33,551 model cells across 130 country codes; the travel-time export has 33,553 across 114. The regional access-gap export has 23,036 rows across 16 codes. Empty gap coverage does not establish that a country lacks clinics or that its population has adequate access.
- A clinical core profile was separated from the broad inventory after exclusion strings were found not to match actual category names. The active core selects 1,573,781 records across 233 ISO2 codes. A core2 sensitivity candidate selects 2,339,444 from the same source hash.
- Historical matched-model estimates were 12.406% population beyond 10 km for core versus 12.245% for core2, weighted median 1.751 km versus 1.694 km. Core2 remains a sensitivity candidate, not an activated replacement.
- The active core grid and hazard scorer share the same facility-source SHA. Row-level export comparison checked geometry/properties against the candidate export. Broader POIs were preserved.
- A provenance-sidecar audit covered all 583,658 addition rows, 68 ISO3 codes and 64 source-file paths, with no parse errors. Dedicated row-level licence was missing on 142,216 rows, source date on 474,674, source file on 90,628 and dedicated URL fields on all rows. Country manifests can locate supporting provenance, but they do not repair every row or independently clear reuse rights.
- Country attribution in older global access grids sometimes follows the nearest facility country. Boundary-based attribution remains a separate modelling gap.

## 4. Official national sources and staged candidates

| Country/source | Recorded work | Current limitation |
|---|---|---|
| India NIN/NHP | Preserved country baseline; normalized 2025 NIN/NHP data and reconciled derived additions/conflicts. | The newer official OGD resource has conflicting date metadata, blank resource-level licence and an inaccessible CSV in recorded fetches. The claimed 166,462 new rows is unsupported by retrieved metadata. |
| Brazil CNES | Preserved June 2025 country baseline; reconciled derived candidate inputs. | Catalog advertises 13 Oct 2026 update, but package CC-BY conflicts with footer CC-BY-ND; resource schema/coordinates not verified. No new archive download/staging/merge. |
| Canada ODHF | 3,172 clinical points normalized; 2,122 candidate additions and 1,050 possible matches held. | 2020 vintage and incomplete clinical estate. |
| France FINESS | 17,661 clinical points from 5 Jan 2026; 16,563 candidate additions, 1,098 held matches. | Category/coordinate filtering and candidate review remain relevant. |
| US HRSA | 18,014 primary-care sites; 14,271 candidate additions, 3,743 held matches. | This does not cover all US hospitals or clinics. |
| Italy | 2,387 equipment locations retained separately; historical inpatient HSP data joined to 252 candidate hospital locations. | 172 candidate additions, 80 held matches; 39 ambiguous code/name/coordinate matches held. Equipment coordinates are not entrances; 2022 activity is not current operation. |
| UK GP | 6,563 England/Wales/NI GP points; 858 candidate additions, 5,705 held matches. Scotland July 2026 extract normalized 879 codes, with 120 additions and 759 held matches. | Postcode-centroid geometry, partial GP coverage, no inferred operation/beds; Scotland review queue is not adjudication. |
| Japan MHLW | 82,637 named coordinate records; 5,233 lacking coordinates excluded. 57,672 exact ID matches and 24,964 possible location/name matches. | Only one unmatched point added to separate candidate; source already largely represented. Candidate not activated. |
| Peru RENIPRESS | September 2026 official CSV/dictionary retrieved and hashed: 36,128 unique codes; 22,947 mapped candidates after exclusions. | Axis dictionary conflict, 24 ambiguous mapped status rows and 20,296 near-Overture pairs unresolved. Registry authorization is not live operation. |
| Chile | Official catalog checked; newer release metadata resolves to the same pinned content hash. | Metadata change does not require activating new rows. |
| Uruguay | Official ASSE source monitored separately. | Source subset, semantics, geometry/overlap and licensing still constrain integration. |
| Mexico | Hidalgo-only CLUES workbook preserved; national CLUES/SIS leads investigated; DENUE May 2026 sector-62 metadata/terms researched. | CLUES bulk reuse rights unresolved; DENUE download ficha unavailable/API token required, mixes health and social assistance and omits some rural scope. No new national candidate staged. |
| Spain | Euskadi and Madrid official regional catalog leads investigated. | No retrieved/validated row dataset in this continuation; publisher terms, geometry, scope and overlap remain open. |
| China/Russia/Central Asia | Beijing names-only lead, Russian registry descriptions, Kazakhstan/Kyrgyz/Uzbek leads reviewed. | Current bulk geometry and reuse rights not verified; thin coverage remains explicit. |
| Additional Africa | Official-source follow-up for Kenya, Western Cape, Ghana and other leads. | No reviewed new national source passed all current-row, coordinate and explicit reusable-terms gates. |

Separate staged Parquet candidates and conflict queues preserve exact IDs, matched lineage and withheld possibilities. They are not released or silently merged. The appendices retain every recorded source URL, hash, row count and exclusion detail.

## 5. Hazard, imagery and cross-layer context

- Early hazard prototypes combined facilities with quakes, FIRMS fires, GDACS storms/floods, NHC cyclones, population catchments, dams/downstream rivers and city-level internet infrastructure context.
- Volcano, persistent/urban heat and other fire-filter issues were investigated. Historical COD persistent heat cells and their interpretation are recorded in the original log.
- The canonical refresh runner uses an OS byte lock, bounded threads, atomic output replacement and rollback. Failures preserve prior outputs. A Windows UTF-8 cache-read issue was repaired.
- Hazard exposure is a model. Its legacy people_at_risk and ranking fields are explicitly exposure-weighted heuristic indices, not casualties, verified closures, capacity, dispatch decisions or lives saved.
- Research briefings preserve source timestamps, contain ten pending-review records, and require human/authoritative checks. The downstream live-hazards index has no current frontend/phone-API consumer.
- A separate synthetic Kathmandu M7 exercise used a hypothetical point and magnitude-only radius, 6,465 documented Nepal points and WorldPop cells. Its 1,992 in-radius facilities and 116,058 modelled people in gap cells are scenario calculations, not an actual disaster impact.
- The latest verified hazard refresh before this summary generated at 2026-10-13T16:31:55Z: 1,573,781 core facilities; 10,771 modelled exposure records; 10,311 severity >=0.35. USGS/NHC live, FIRMS 16:30:50Z, storm footprints 16:31:26Z. Active/UI summary and GeoJSONL hashes match; briefing input uses that exact time.
- The scheduled 17:28 BST attempt was interrupted (3221225786). After no worker and a free OS lock were confirmed, one canonical retry succeeded. The next scheduled run was 18:28:31 BST at the current check; no duplicate is started before it is due.
- NASA LANCE/GIBS daily MODIS and VIIRS flood classification was added as an optional Recent Imagery source, off by default. Capability and sample tile checks succeeded. The UI carries product dates, class legend, source links, cloud-shadow cautions and No Water/NoData ambiguity. A Data-Present:false sample is not proof of dry land.
- FIRMS_MAP_KEY and a general NASA_API_KEY are different credentials. The documented GIBS requests needed no general NASA key; secret values were never printed.
- Lightning remains missing from hazard scoring. NOAA nowCOAST's regional raster density is not a global point-event feed. EUMETSAT MTG LI was researched, but access credentials, rights, schema, latency, quality and geographic limitations remain unvalidated for this pipeline.
- Cameras/ALPR/orbital satellites/weather layers have source-specific coverage. They are contextual resources; they do not jointly establish live facility availability or safe routes.

## 6. The five public-data tools and integration

The runnable Python modes are Amass, SpiderFoot, Shodan, Masscan and Nmap. ASN enrichment is a capability shared by applicable modes, not a replacement for the other four tools.

1. Amass reads bounded published CT and domain RDAP data from an explicit seed.
2. SpiderFoot produces an offline/cached domain-hostname graph from those records.
3. Shodan mode is certificate-only, with explicit separate RIR ASN metadata support. It does not claim ports/products or query the commercial Shodan account API.
4. Masscan mode streams a supplied licensed historical corpus into service/ASN-port observation histograms. It does not launch Masscan.
5. Nmap mode looks up an explicitly covered IP in a supplied historical corpus. Missing coverage becomes DATA_UNAVAILABLE, not closed ports. It does not launch Nmap.

All five preserve active_scans=false. They do not perform target DNS resolution, hospital/defense probes or host/facility joins. Their names describe compatible research modes, not installed scanner execution.

Historical smoke results: Amass 223/PARTIAL, SpiderFoot 223/PARTIAL, Shodan 222/PARTIAL, Masscan 72 histogram bins over 1,015 service observations in a 2020-08 LZR prefix, and Nmap 17 observations for one explicitly covered corpus IP. That prefix represented 270 hosts; completeness applies to the bounded supplied query only. Noncommercial corpus/redistribution constraints remain recorded.

The GEV importer exposes sanitized non-spatial report summaries for all five modes, source/evidence timestamps, licence/limitations and cache/freshness state. It suppresses arbitrary host identifiers, credentials and untrusted strings; CT validity-start is distinct from observation/fetch time; histogram bins are distinct from observations. PeeringDB is explicitly city-grain context, not facility connectivity evidence.

Latest repeated verification: Sapphire synthetic fixtures 18/18 and GEV bridge historical verification 6/6. CT/RDAP refresh is constrained to the existing seed, allowlisted APIs and due TTL; historical corpus modes stay dated. No live query ran during the most recent fixture tests.

## 7. God's Eye rendering, loading and performance

- CareGap layers were labelled to distinguish Nepal points, regional gap cells, global sampled POIs, population/travel-time models and hazard exposure.
- Loading feedback exposes phases, progress and fetch errors/timeouts. Local JSONL parse/build yields in 1,500-row batches, with a 30-second fetch timeout.
- CareGap symbols use semantic glyphs/access-band palettes instead of generic dots through 40k records; higher stress cases retain point primitives. Detailed symbols, legends, loader/reduced-motion handling and LOD work were implemented under the approved visual/performance spec.
- Bounded exact top-K selection replaced full candidate sorting. Equality tests preserve IDs/ties/occlusion and budgets; rejected-candidate allocation, cold lookup timeouts, cache reuse and frame/allocation instrumentation were addressed.
- The most recent fingerprinted synthetic benchmark was generated 16:49:37Z: 6k/25k/50k activation medians 107.99/351.29/630.98 ms; first LOD 31.47/53.01/116.01 ms; move 13.92/23.44/40.77 ms. The 50k heap delta was about 99.1 MiB. Git HEAD/core/LOD/harness hashes matched current source.
- These measurements use Node, synthetic records, real Cesium value objects and a mock viewer. They do not prove real GPU FPS, all-live-layer performance, mobile/iOS/Safari behavior or visual quality.
- Focused current local GeoJSON/bulk/LOD/layer-panel tests passed 81/81. Prior full test runs and 13-profile allocation gates passed at dated checkpoints. A later full run lacked a terminal result; a fresh full run is currently tracked under exec session 95537 with its own saved log.
- Production builds passed at several checkpoints, including 809 modules; a >1.5 MB chunk warning remains. Older benchmark groups use different sizes/configurations and are not a controlled performance comparison with the latest report.
- The user approved metadata-only road-camera matching: public transport-agency allowlist, 200 m route proximity, 1 km documented care-site exclusion, provider/timestamp information and human review. No frames are fetched. A real metadata-snapshot route test remains open.
- Ontario 511 catalog errors were corrected by skipping requests without its developer key and redacting configured keys in failures; 3/3 provider tests passed. Public KML was investigated but fetch validation remained unavailable.

## 8. Browser and server status

The local Vite server is on 127.0.0.1:4173. A hidden 20-second per-user watchdog and Startup shortcut were installed after an observed no-listener state. Initial server start and health passed; current PID 50216 and watcher PID 51908 remain running. Task Scheduler registration for the server watchdog was denied, so it is not a Windows service.

The recovery loop/sign-in shortcut are configured, but recovery after a forced server crash and launch after reboot/sign-out have not been tested. It cannot serve with the PC off/asleep or user signed out; if the watcher itself exits it is not OS-supervised until next sign-in. HTTP/title health does not verify every provider or WebGL layer. Provider 429/timeouts and stale terrain fallback are not evidence the whole server is down.

I incorrectly interpreted one empty process query as proving server/watchdog shutdown; a subsequent direct check showed the original PIDs and no restart in the log. That statement was corrected.

Earlier recorded CUA sessions inspected the globe and NASA controls. A separate chat later demonstrated Chrome DOM interaction and a screenshot. This task's subsequent Chrome/Edge page-access attempts were explicitly rejected by the browser tool's saved-origin security check, including the most recent retry. Tab metadata visibility is not page-control access. No raw-CDP/alternate-surface bypass was performed. Current live visual/FPS QA remains blocked here, despite those separate historical successes.

## 9. Sapphire, REA and Ghidra

- REA 6.4.0, skill v37/170 tools, Ghidra 12.1.4 and JDK 21 were installed/configured. Nine provider readiness checks and a focused headless inspection passed historically. GHIDRA_INSTALL_DIR and JAVA_HOME are the relevant provider variables; REA_GHIDRA_HOME was additionally set but is not required by this REA version.
- MCP/client configuration was aligned for Claude Code, Codex, OpenCode and Grok Build, with backups; clients need restart to expose new registrations. Missing optional Hopper/IDA and unused-client stale registrations are distinct from working Ghidra.
- A broad built-GEV REA scan inventoried 164 JavaScript/data sources but produced a huge truncated report, with no source maps. It was not accepted as reliable whole-app understanding and should not be repeated wholesale.
- Available GEV JavaScript and Sapphire Python source are used directly for ordinary code behavior. Ghidra is used narrowly for shipped native artifacts, with exact hashes and function/string evidence.
- Focused native evidence for rea-windows-x64.node is anchored to SHA-256 c4fd9f377e567bcf15ba3fec3e0b0ed965d82b765a2adcdac49e46f14524b6d5; a later installed-binary hash check matched. This is not whole-app reverse engineering.
- Sapphire's plugin loader was traced through immediate plugin subdirectories, plugin.json capabilities, signature checks and FunctionManager registration. Config listed 45 enabled plugins and 52 tool modules; this is configuration evidence, not proof of live registration. A stale registration-order comment was corrected; five plugin-loader test files produced 90 passing tests, with a separate Windows pytest cleanup-hook issue documented.
- Session discovery, tool registration, model loading and calibration issues were investigated in the broader chat. Recorded calibration repair required restart before live enablement; current runtime must be verified. A claim that all requested consciousness tools are active or that Sapphire has become objectively conscious/smarter than every model is not established by these tests.
- User requests for self-improvement and broad reverse engineering are part of the project direction; their achievement must be judged by measured tool use, memory/session access, runtime tests and concrete fixes. Medical firmware/proprietary-format work was proposed, not completed by the recorded focused Ghidra helper analysis.
- REA's callable tool namespace was later removed from this session. Installed files and historical evidence are retained; current tool availability must be checked before promising a new REA run.

## 10. Memory, disk, backups and history

An actual hazard scoring failure exhausted Windows commit: historical 18.8 GB RAM/4 GB pagefile configuration had only about 0.79 GB free virtual memory. Atomic rollback retained old outputs. Pagefile changes/restarts and disk cleanup were handled across the session; D: settings were at one stage saved but not active, and permission/restart constraints were documented.

The later observed active pagefile was C:\\pagefile.sys, 8,192 MB, with 1,493 MB use. Recorded C: free space was 28.11 GiB (about 30.2 decimal GB). This is a dated observation, not proof that paging moved to D: or that C: will always have 30 GB free.

Earlier country/source/launcher/config backups and script paths are retained in the verbatim project log. The durable ledger and AI handoff were built for other AIs to resume safely. Exact voice history absent from files remains unrecovered. No private credentials are included in this report.

## 11. Automation and dynamism

The system combines dated static baselines with timestamped dynamic overlays. Static does not mean useless: it supports repeatable model joins, provenance checks, layer exports and updated hazard calculations. New metadata/release advertisements never silently activate new rows.

- Hourly CareGap-Hazard-Refresh: check scheduler/process/OS lock; use existing server; publish atomically; verify sources/output/hash/briefing.
- Monthly day-1 registry metadata watch: Overture, Peru, Chile, Uruguay and Brazil; latest saved check 12:49:39Z on 13 October, successful and baseline_files_changed=false. Task XML records the November trigger; scheduler metadata had an anomalous historical next-run display before its first registered run, so future scheduling still deserves verification.
- Public CT/RDAP report refresh: due TTL only, existing explicit seed/allowlists; sanitized GEV import; corpus results retain historical dates.
- Local server startup watchdog: 20-second check during active user session; per-user Startup shortcut.
- Older Healthsites approval and Sapphire J-monitor requests exist in history. Their present routine/approval state is not confirmed by the active hazard/registry checks; do not assume every requested routine is operational.

Full unsupervised facility availability, global camera coverage, verified road safety and universal satellite-based damage detection have not been implemented or validated. Keep unknowns and stale/unavailable source states visible.

## 12. The pursuing goal: exactly what remains

The active goal is to complete the tracked CareGap, God's Eye and Sapphire work: improve global health coverage and provenance while preserving country baselines; maintain locked hourly hazards; integrate source-backed cross-layer medical context; finish repeatable all-layer performance/visual QA; and validate all five tools plus relevant Sapphire/REA work. It remains ACTIVE.

Completion requires evidence for the actual requested scope, not just tests on a convenient subset. Required next work includes:

1. Resolve candidate registry rights, coordinate axes, source-date conflicts, row provenance and overlap queues; improve uncovered countries without erasing existing work. India/Brazil release checks and partial regional leads remain open.
2. Maintain hourly refreshes and rebuild/verify the exact research briefing against each success. Investigate repeated scheduled interruptions rather than pretending every scheduled attempt succeeded.
3. Validate an appropriate lightning event source, access rights/schema/geographic coverage/latency/quality before scoring. Lightning remains disabled.
4. Finish rendered CareGap glyph/loading/navigation inspection, real three-run all-layer and movement frame/memory evidence, and relevant device/browser testing. The current saved-origin denial blocks this task's live inspection.
5. Finish a real metadata-only camera-route test using valid catalog and route snapshots; do not fetch camera frames or infer route safety.
6. Verify live Sapphire session discovery, tools/registration and calibration after restart, using source code and focused native evidence where applicable. Configured tools do not equal runtime success.
7. Continue passive five-tool source freshness/bridge validation; preserve historical corpus licensing and absence of host/facility joins.
8. Verify server crash recovery/sign-in behavior, storage/pagefile state and recurring-job reliability under actual conditions. Configured watchdogs and saved settings are not permanent uptime guarantees.
9. Complete current full test/build gates and address material failures; maintain source-fingerprinted benchmark evidence without calling mock timings hardware FPS.
10. Keep the handoff/ledger current and prepare a reviewable release only once required verification or explicit evidence-backed blocker documentation is complete. Nothing has been externally published by this continuation.

The goal cannot honestly be marked complete yet. Browser permission, source rights/access and missing live-runtime/device evidence are specific blockers; many independent tasks can still proceed. The project is not globally blocked merely because one verification stream is blocked.

## Verbatim recorded-detail appendices

The following source snapshots are appended automatically with source path, byte count and SHA-256. They preserve the full saved detail rather than paraphrasing every historical line. Historical figures, claims and next-run times are not automatically current. Later dated evidence takes precedence. The documentation may contain personal contact details already in the user's local records; it remains local and should be redacted before any external sharing.


### Appendix source inventory

1. D:\Tools\repos\gods-eye-view\docs\CAREGAP-AI-HANDOFF.md — 43,764 bytes; SHA-256 `867e742e046b173bdec5a68f5bb25a4fc66802905d8706f1e07a531c6ad96b12`
2. D:\Tools\repos\gods-eye-view\docs\caregap-global-facility-sources.md — 33,802 bytes; SHA-256 `412ab897a93e944decf216d979f45dae73d5a882a54b7b8d72c66b757945cd06`
3. D:\Tools\repos\gods-eye-view\docs\caregap-global-hazard-capacity.md — 5,024 bytes; SHA-256 `9e9221b0ef9a9a7185f6408192e049b78848598473cc09c848b7021b1af397e5`
4. D:\Tools\repos\gods-eye-view\docs\caregap-global-plan.md — 3,253 bytes; SHA-256 `b88130b6a1bab2cd8dc67413f3f65b1d7786df694efcd6d65ebd32f59661d140`
5. D:\Tools\repos\gods-eye-view\docs\caregap-integration-plan.md — 13,573 bytes; SHA-256 `87449cd676cffce1d29cde473dbaf20df9dbcf5c0796c7b8e9e24568c6800189`
6. D:\Tools\repos\gods-eye-view\docs\caregap-nepal-phone-stack.md — 5,943 bytes; SHA-256 `564bc2eb16a8287486ebfcd61b3cb35b0ba09199207ec0cf2fec52d4feb734a5`
7. D:\Tools\repos\gods-eye-view\docs\CAREGAP-PROJECT-LOG.md — 19,621 bytes; SHA-256 `e6d1b9e1b7a94e6a678870e524090c102244d261b9503562c5c45744fcde0e70`
8. D:\Tools\repos\gods-eye-view\docs\caregap-routing-valhalla-status.md — 2,441 bytes; SHA-256 `a6b64888883aa290c7dcd13deedc3d7820d26144b637b6e8ab8d81d73908c0f0`
9. D:\Tools\repos\gods-eye-view\docs\caregap-walkthrough.md — 2,638 bytes; SHA-256 `d7017ad1bcc1ad617c2ced808a37c47f519bced131c4f555e4ca409fce20b0ea`
10. D:\Tools\repos\gods-eye-view\docs\caregap-work-status.md — 133,148 bytes; SHA-256 `724c657867db59ced1c0bc0d5db09ee6c8abdec013e6d4197e5aa6d8517ea5aa`
11. D:\Tools\repos\gods-eye-view\docs\GEV-LAYER-INVENTORY.md — 7,922 bytes; SHA-256 `aa93db4b491a9b6b1ccae21fc4ae3e6f9691a80598ab03b3f4b8081a3631280d`
12. D:\Tools\repos\gods-eye-view\docs\performance\caregap-bulk-after-2026-10-13.json — 19,965 bytes; SHA-256 `e02782768fa2068b19a907cc6ed1215bea7a266aa20d4e55c11e750a6c47f8be`
13. D:\Tools\repos\gods-eye-view\docs\performance\caregap-bulk-before-2026-10-13.json — 19,948 bytes; SHA-256 `186b1db8543a445e96e20d09b3a7391eba59a69924d2dfce7ba78bac5d40c4ba`
14. D:\Tools\repos\gods-eye-view\docs\performance\caregap-bulk-current-2026-10-13.json — 20,394 bytes; SHA-256 `6e196a85fd321de731972693bf71d6a72b713a537f13b35ed97ff0f092bb1219`
15. D:\Tools\repos\gods-eye-view\docs\superpowers\specs\2026-10-12-caregap-public-road-camera-matching-design.md — 4,194 bytes; SHA-256 `b87465ebc4de87a2fbb9c15d9528efcfbe5cee7831eca50ebd70ea007907f932`
16. D:\Tools\repos\gods-eye-view\docs\superpowers\specs\2026-10-13-gods-eye-all-layer-performance-and-caregap-visuals-design.md — 12,222 bytes; SHA-256 `7688429a26a6dc6616920e5ee59d2efee3d558664cba7b1ef7d40ce93c9f5ce5`
17. D:\Tools\repos\sapphire\user\caregap-research\FULL-PROJECT-REPORT-2026-10-11.md — 9,627 bytes; SHA-256 `12f40f17bb717968dc461df0dbcc60598551717214c06bdbb5cf8c1f91311d19`
18. D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\README.md — 5,322 bytes; SHA-256 `f368b9f33bceb701e819c34a212938918710ed8742962150877d9fbc585bcdf9`
19. D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\VERIFICATION.md — 3,750 bytes; SHA-256 `48db17eae397c9d7783491b4b0ff2b5dac2078f3af98417e106a578851281d81`
20. D:\Tools\repos\sapphire\user\caregap-research\STATUS.md — 6,238 bytes; SHA-256 `db75424787e45e7c0a4c3c2bd72b88760f209a4355957c5a224dd3dfc20542ee`


## Appendix 1: CAREGAP-AI-HANDOFF.md

Source: `D:\Tools\repos\gods-eye-view\docs\CAREGAP-AI-HANDOFF.md`

SHA-256: `867e742e046b173bdec5a68f5bb25a4fc66802905d8706f1e07a531c6ad96b12`

``````text
# CareGap / God's Eye / Sapphire — Godzilla server. AI handoff

**Snapshot:** 2026-10-13 16:17 UTC. **Status:** active, incomplete. Use this as this handoff's snapshot; use the live ledger for detailed, dated evidence. No API-key values belong in project notes.

## Latest continuation - 2026-10-13 16:17 UTC

- The scheduled core hazard refresh was manually retried after its 14:28 BST task ended with `^C`. One Python worker and the OS byte lock were verified clear before the retry, using the already-running GEV server. It succeeded at `2026-10-13T13:45:19Z`: live USGS/NHC, FIRMS `13:44:22Z`, footprint mtime `13:44:50Z`; 1,573,781 core facilities, 9,468 modeled exposure records, 9,140 at severity >=0.35. Active/UI GeoJSONL and summary hashes match; the 10-record research-only briefing was rebuilt with matching `input_generated_at`. Lightning remains unscored. See the ledger for hashes and counts.
- CareGap overview markers now retain the existing semantic glyphs through 40,000 records; larger stress datasets retain point primitives. Local JSONL parsing/build yields every 1,500 records and exposes phase text; local fetches time out after 30 seconds. Focused tests pass 52/52; the 809-module Vite production build passed. The latest 30k/40k/50k timings are Node/mock-viewer only and do not establish browser FPS.
- The user reported the page unreachable. No Vite listener existed, so the documented dev server was restarted in a hidden process and now listens on loopback port 4173; TCP connections to `localhost` and `127.0.0.1` both succeed. The existing Edge tab was retried through CUA, but its saved permission still blocks the origin. The tool explicitly forbids CDP/alternate-browser workarounds; none were used. User can reload Edge while visual and hardware FPS verification remain pending. A subsequent production build passed with 809 modules in 19.84 s; the latest generated hazard snapshot is included. Existing large-chunk warning remains.
- `CareGap-Hazard-Refresh` next run: 17:28:31 BST; check process and OS lock first. `CareGap-Registry-Metadata-Check` remains monthly, next 2026-11-01 09:00 BST. The latest metadata watch remains metadata-only and all national baselines are preserved.
- The official Mexico DENUE 05/2026 health/social category is reusable with attribution, but its exact 25.7 MB CSV ficha (`MEX-INEGI.EEC2.05-DENUE-2026`) says the file is unavailable/not in the open-data standard; API access requires a registered token. No token or records were used. Keep it as a separate metadata-only supplement candidate; see the source inventory and ledger for its correction note and rural/scope caveats.
- Ontario 511's official GET Cameras API requires a registered developer key; none is configured. The server now skips that catalog request cleanly when the key is absent and never logs a configured value. A published Ontario KML alternative is catalog-only/OGL, but its MTO host reset the TLS connection during this session. No camera frames were fetched. Focused fixtures pass 3/3; production build passes. The dev server restarted on loopback; CUA saved-site permission still blocks rendered inspection.
- Spain coverage review found current regional candidate catalogs for Euskadi (public care facilities, weekly to 2026-10-11) and Madrid (public/private authorized providers, updated 2026-10-08). Data.gob.es reports CC-BY 4.0, but raw downloads, schema, geometry and overlap could not be verified because this environment's direct HTTPS requests failed; nothing was staged or merged. Treat Spain as regional-source leads only until source bytes and licensing terms are independently confirmed. A complete `npm test` run also ended without a final summary; do not count it as passed.

## Latest hazard verification - 2026-10-13 15:52 UTC

- The scheduled 16:28 BST core refresh succeeded at `2026-10-13T15:29:32Z` with live USGS/NHC, FIRMS `15:28:35Z`, and storm footprints `15:29:08Z`. Core inputs remain 1,573,781 facilities; output is 10,771 modeled exposures and 10,311 severity >=0.35. Active/UI hashes match. The scheduled runner had not refreshed the downstream briefing, so it was rebuilt and verified as a 10-record research-only queue with all records pending and exact matching `input_generated_at`.
- Lightning remains unscored. Next locked hourly run is 17:28:31 BST. The monthly metadata watcher and all national baselines are unchanged.

## Start here

1. Read [`caregap-work-status.md`](caregap-work-status.md) for the current ledger, verified results, caveats and next tasks. It is append-oriented; older entries below later entries are historical snapshots, not current truth.
2. Read [`CAREGAP-PROJECT-LOG.md`](CAREGAP-PROJECT-LOG.md) for the preserved project history through 2026-10-11 17:32 BST. It records the initial project, sources, baselines, services, paths and earlier work.
3. Use [`caregap-integration-plan.md`](caregap-integration-plan.md), [`caregap-global-facility-sources.md`](caregap-global-facility-sources.md), and [`GEV-LAYER-INVENTORY.md`](GEV-LAYER-INVENTORY.md) for integration ideas, source reviews and layer semantics. Older planning documents can be superseded by later ledger evidence.
4. For Sapphire's public-data tools, read `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\README.md` and `VERIFICATION.md`. For Sapphire/runtime and national-registry history, read `D:\Tools\repos\sapphire\user\caregap-research\STATUS.md` and its evidence manifests.

The available files preserve substantial project history, but they do not contain every earlier Grokbot voice transcription. Treat this handoff as a sourced index of retained records, not a recovered complete chat transcript. Check the source file and its timestamp before repeating any claim.

## Project goal and boundaries

CareGap combines sourced health-facility and access-gap data with God's Eye's geographic layers to support global medical-access research and disaster-context review. Preserve every national baseline. Distinguish facility inventories, modeled access gaps, modeled hazard exposure, and contextual imagery. Facility operation, emergency capability, beds, capacity, closure, route safety, damage, casualties and patient routing remain unknown unless an authoritative current source explicitly provides that fact and the data is reviewed. A camera frame, satellite pixel, nearby hazard, mapped point or absence of a point does not establish facility status. Keep outputs research-only unless separately reviewed and explicitly authorized for release.

Do not run hospital/defense network probes, infer facility operation/capacity, activate unreviewed country candidates, publish externally, or message third parties. Keep the five public-data tools bounded to published records and historical corpora; their existing verification reports `active_scans=false`. Keep all source, retrieval-time, license, uncertainty and model limitations visible. Lightning remains missing from the global hazard scorer; do not turn regional lightning-density imagery into worldwide event points.

## Historical snapshot (2026-10-13 09:16 UTC)

### CareGap data

- Active hazard/scoring profile uses **1,573,781** core-profile facilities from the staged consolidated input across **233 ISO2 codes**. This is broad model input, not a complete, official or current global facility register. The wider 5,894,001-row consolidated candidate has row-level source/license/date gaps and remains staged; preserve the national India and Brazil baselines.
- The global Overture map is a sampled broad-health POI overview: **38,238 displayed records** from **5,202,717 source rows**, with **230 represented country codes** (3 records lack a country code; source catalog lists 238 countries). It is not a complete facility inventory.
- Population-weighted and travel-time gap layers are modeled cells, not clinics or evidence that a country has no care. The bundled facility-point base includes 7,301 Nepal records; the regional gap layer is selected Nepal/SSA coverage.
- No current active or staged registry record was found with a source-reported operational/closure value suitable for live facility status. The sampled Overture properties contain name/category/confidence/country/cell/source but no status. Staged Italy and Scotland supplements explicitly keep `facility_status: unknown`; their 2022 activity evidence and 2026 GP contact/list-size snapshot do not establish current operation. Any future status display needs an explicit provider field, source and observation/update timestamp, plus a documented freshness window.
- A read-only country-source check found Mexico's official CLUES archive listing monthly releases through Aug 2026 but no verified open reuse right; DENUE is a potential geocoded fallback with INEGI reuse terms, but its current file page timed out. Beijing's 15,191-row hospital table is names-only (updated 2024-11-20); Russia FRMO confirms a registry but no public export; Kazakhstan leads are address-only/license-unclear; Kyrgyz data are aggregate and noncommercial; Uzbekistan leads are old. No country baseline or staged file changed. See the dated evidence table in `caregap-global-facility-sources.md`.
- The latest verified hazard summary is `D:\Tools\repos\gods-eye-view\data\global\active-core\caregap-hazard-global.summary.json`, generated **2026-10-13 11:29:27Z** from **1,573,781 facilities**. It reports **9,447 modeled exposure records**, **9,116** at severity >=0.35; USGS/NHC were live, FIRMS snapshot 11:28:36Z and storm-footprint snapshot 11:29:03Z. Active-core summary SHA-256 `c34c92ec7e141179eab002d4abd68da9c585134dbf106f3805bc990343938d40` and GeoJSONL SHA-256 `7c7c5663898c38a48c3aaf4174c4035d4d7615d288fd02212bd4ed7ae6925c6b` match the served UI copies. Lightning remains unscored. The 10-record `research_only` briefing was rebuilt from this exact timestamp; all records remain `pending` and non-authoritative. `people_at_risk_total` is a heuristic, not casualty data.
- The hourly scheduled task succeeded at 12:28 BST (11:28 UTC), exit 0, in 55.3 seconds; its process ended and the lock is free. Next run: **13:28 BST**. Continue to check the task and lock before any refresh.

### God's Eye app and satellite context

- In the live 807x600 app view, Google's satellite basemap rendered after startup. A prior flat-looking capture was not reproduced once imagery loaded. Hidden accessibility text showed “syncing” and “0/0”; the later screenshot showed those status chips hidden, so they were not confirmed visible failures.
- The prior approved visual/performance implementation includes CareGap detail glyphs, more accurate access-band colors and legends, a dev-only frame sampler, loader motion/reduced-motion handling, and reuse of the camera-selected LOD cohort. Focused prior glyph/LOD/sampler tests passed **106/106**; the production build succeeded. A real three-run Windows all-layer/motion benchmark is still missing, so no measured FPS improvement is claimed. When supported browser-console access is available, enable the target layers in the normal UI and run `await window.__godsEyeView.sampleLayerPerformance({durationMs:5000, sampleLabel:"all-layers-motion"})` three times with consistent movement and viewport.
- This continuation adds an optional **NASA LANCE/GIBS MODIS + VIIRS 1-day flood-classification** source group to Recent Imagery. Current GIBS capabilities listed `MODIS_Combined_Flood_1-Day` through 2026-10-13 and `VIIRS_Combined_Flood_1-Day` through 2026-10-12; level-9 sample tiles for both returned HTTP 200 `image/png`. The Worldview snapshot for the Austin MODIS box/date returned HTTP 200 with `Data-Present:false`, which means no classified pixels for that request, not that the area is dry. NASA LANCE describes both global daily products as about 250 m, says VIIRS was released in 2025 as the successor as Terra/Aqua are expected to retire in 2026–27, and warns that cloud shadows can create 1-day false positives; compare with contemporaneous true-colour imagery. The UI displays the class legend and warns that transparent pixels may mean No Water or NoData. This is environmental context only, never a facility-operational status.
- The GEV `.env` has a nonempty `FIRMS_MAP_KEY` and a Cesium token; the key values were not printed or copied. There is no `NASA_API_KEY` variable in that file or the current process environment. `FIRMS_MAP_KEY` is NASA FIRMS's separate web-service credential, not the general NASA developer API key. The GIBS tile/snapshot requests above did not require a NASA API key.
- The Recent Imagery flood source is off by default. The data-layer control and checkbox were exercised in CUA, then the page was navigated back to its original URL and layer selection. The feature tests cover source toggling, dates, the GIBS template, legend, and share encoding. A box-specific flood composite has not yet been selected in the app.

### Sapphire, REA and local resources

- Local Sapphire work, REA setup, and the focused Ghidra native-process evidence are documented in `caregap-work-status.md` and `D:\Tools\rea-runtime\ghidra\native-process-evidence-focused.txt`. Use the evidence for the exact artifact digest recorded there; do not repeat the earlier oversized whole-`dist` analysis. Sapphire's later calibration repair required an app restart before it could become active; re-check live runtime state before claiming it is active.
- The current Windows page file is `C:\pagefile.sys`, **8,192 MB allocated**; observed usage was 1,493 MB. C: had **28.11 GiB free** (about 30.2 decimal GB). This is an observed snapshot, not a guarantee of future free space.
- Three independent read-only audits for this continuation were run on GPT-6 Luna: NASA flood-layer semantics, handoff/source audit, and visual/map-root-cause audit. Their useful findings are incorporated here; they made no file changes.

### 2026-10-13 10:12 UTC continuation update

- The five Sapphire public-data modes remain passive/published-record or historical-corpus tools with `active_scans=false`. Explicit RIR ASN metadata is now also supported by Shodan mode as a separate row; the synthetic suite passes 18/18. They are not dynamically connected to God's Eye yet. Their current reports contain no validated geometry, so the safe integration is a bounded provenance-rich non-spatial report panel, not a facility/map overlay.
- PeeringDB global network context is a city aggregate, not a scan or facility-level connectivity evidence. Its displayed source date/license previously used hardcoded/empty strings. The source builder now derives the source snapshot timestamp from PeeringDB's embedded metadata and emits source, license, join grain and disclaimer; the GeoJSONL output remained byte-identical and global/UI summary copies match. The panel reads that provenance; focused tests pass 8/8.
- Cross-platform performance research supports measuring memory and frame cost on real target devices, reducing work/resource retention, and testing Safari separately. God's Eye has a 2.5 GiB configured 3D tile-cache budget and unbounded layer-restore fan-out as candidates for measurement, not yet proven causes. No cache default changed and no FPS improvement is claimed.
- Direct app/browser inspection remains blocked by the saved localhost permission; no alternate browser/CDP route was used. See the latest ledger entry for Apple/Cesium references, exact evidence, current blocker and next tasks.

### Latest status - 2026-10-13 10:18 UTC

- The local report adapter now imports and displays metadata-only summaries from all five existing public-data tools. Bridge tests pass 4/4, panel tests 9/9, Sapphire tool tests 18/18, and production build passes. Previous CT/RDAP outputs are from 2026-10-12; Masscan/Nmap use a 2020-08 historical corpus. The hourly automation watches report/source freshness and refreshes allowlisted CT/RDAP only when cache TTL expires. No target probes.
- Cross-platform optimization and CareGap coverage are still in progress. Direct visual inspection and actual browser measurements remain blocked by the saved localhost permission; no alternate browser/CDP route was used. See the latest ledger entry for exact evidence and next tasks.

### Latest status - 2026-10-13 10:28 UTC

- Independent reviews found and we fixed data-meaning/privacy issues in the five-tool bridge: it now suppresses untrusted host identifiers, separates CT certificate validity dates from observed times, and labels Masscan histogram bins versus underlying historical observations correctly. The PeeringDB city-grain and facility caveat now appear in the panel and point popup. Tests: importer 6/6, CareGap panel/popup 11/11, Sapphire tools 18/18; production build passes.
- The hourly hazard refresh has just started; do not run a duplicate. Wait for its existing process and lock to clear, then verify the generated summary, source timestamps and active/UI hashes. Direct browser inspection remains blocked by saved localhost permission.

### Latest verification - 2026-10-13 10:45 UTC

- The full `npm test` runner passes, including 13/13 all-live overlay allocation profiles. The CareGap panel/popup, bridge importer and Sapphire tool suites pass 11/11, 6/6 and 18/18. The latest production build passed with the existing large-chunk warning.
- The latest hazard refresh generated at 10:29:30Z, exited 0 and matches the served UI hashes. Its research-only briefing was rebuilt; next refresh 12:28 BST. Direct visual/browser performance verification remains blocked by the saved localhost permission.

### Latest coverage update - 2026-10-13 11:02 UTC

- Downloaded and staged Peru's official September 2026 RENIPRESS source under `data/global/registries/`. It contains 36,128 unique codes; 22,947 mapped rows survive the first coordinate/identity screen. The candidate has a 2026-09-30 snapshot and ODC-By attribution; it is not merged into the global baseline.
- High-priority hold: the data dictionary's coordinate-axis descriptions conflict with the CSV values/official preview, and 20,296 candidate points are within 250 m of existing broad Overture Peru points. The code preserves an overlap report and source status fields; no automatic deduplication or operation-status inference is permitted. Details are in the latest work-status entry and `data/global/registries/raw/PER/SOURCE.md`.
- The hourly automation now checks for a newer RENIPRESS release at monthly cadence and leaves its candidate staged until coordinate and overlap reviews are resolved. Existing hourly hazard refresh is separate and continues under its process/lock checks.

### Latest global-coverage update - 2026-10-13 11:15 UTC

- Peru RENIPRESS, Chile DEIS and Uruguay ASSE source files are normalized into separate staged candidates with hashes, source dates, licenses and overlap audits. Candidate tests pass 4/4, 4/4 and 3/3. None replaces or modifies national baselines.
- Peru has coordinate-axis and 24 unmapped status-label concerns; Chile has a file-vintage/catalog-date mismatch and substantial Overture overlap; Uruguay is ASSE's public network only and its 35 service fields are dated declarations. See the ledger/source inventory for detail. No facility operation/capacity inference or merge is made.
- The hourly automation checks these catalogs at monthly/source-date cadence, while hazard overlays retain the locked hourly refresh. Current hazard and full GEV test results are in the ledger.

- Staged-source tests currently pass Peru 4/4, Chile 4/4, and Uruguay 3/3. All three candidates remain outside active baselines and the map; candidate coordinates/status/services retain source dates and collision/overlap warnings.

### Latest source automation update - 2026-10-13 11:33 UTC

- Added a metadata-only official-source watcher at `data/global/registries/check_source_metadata.py`, with the live result at `data/global/registries/source-watch/latest.json`. It checks the Overture STAC release and Peru, Chile and Uruguay catalog metadata over an HTTPS host allowlist; it does not download registry rows, alter a baseline or activate a candidate. A monthly Windows task, `CareGap-Registry-Metadata-Check`, is registered for day 1 at 09:00 with `StartWhenAvailable`; `schtasks /Query` confirms the next run is 2026-11-01 09:00.
- The live metadata check at 11:25:30Z found Overture still at 2026-09-23.1, Peru at 2026-09-30, and Uruguay at 2026-09-29. Chile's catalog lists a 2026-10-06 CSV, but its downloaded bytes match the Sept 10 pinned file exactly; no candidate rebuild or baseline change was needed. The catalog evidence and matching SHA are in the raw source note and watcher report.
- Source watcher plus Peru/Chile/Uruguay normalizer tests pass 16/16; Sapphire tool tests pass 18/18. `caregap-work-status.md` contains the detailed run and limitations. Static registries and access-model inputs remain versioned; hazard, imagery and provider-camera feeds refresh on their own cadences. A newer catalog date means review is due, not automatic data activation or verified facility availability.
- The three API-backed public-data tools were re-run offline from cache and their summaries re-imported. Actual CT/RDAP cache fetch times now survive into the CareGap panel, all five tool modes are passive, and Masscan/Nmap still display their 2020-08 historical vintage. No raw host/IP rows are present in the UI summary. The 12:28 BST hazard cycle also completed successfully at 11:29:27Z, and its research briefing now matches that exact input timestamp.

### Latest UI and regression update - 2026-10-13 11:44 UTC

- CareGap panel now reads the source-watch JSON alongside existing summaries and displays each official catalog version, the watch time and whether review is needed. It explicitly says a newer catalog version does not alter active map data. The panel refreshes its local summaries every 15 minutes while visible; hidden pages skip those reads. The monthly checker updates both the durable report and the JSON path served by the existing local Vite data endpoint.
- Full `npm test` passed, including 13/13 serialized all-live allocation profiles. Production build passed in 19.39 s (809 modules); the existing large chunk warning remains. New focused check counts: registry/watch **17/17**, CareGap UI **12/12**, public-data tools **18/18**, report bridge **6/6**.
- Local HTTP checks returned 200 for the CareGap module and source-watch JSON. That verifies the data path, not the screen: direct visual QA and three-run Windows all-layer performance measurements remain pending until the saved browser permission permits the app session.

### Latest coverage and measured-performance update - 2026-10-13 12:20 UTC

- Brazil's official CNES catalog now advertises a daily CSV resource timestamped 2026-10-13. The baseline remains June 2025/157,133 records. The dataset package says CC-BY while the portal footer says CC-BY-ND 3.0, and the current archive schema/coordinates remain unchecked. The source watcher records the conflict and keeps the candidate review-only; no ZIP rows were downloaded, no baseline changed. See the live ledger and `data/global/registries/source-watch/latest.json`.
- The local point-layer selector now uses exact bounded top-K ranking instead of sorting all in-view records. A 12,000-candidate deterministic test proves exact output equality with the old full-sort policy across duplicate IDs, ties, occlusion and global/continental/regional budgets. On the same Node fixture runner, 50k selector median was 40.62 ms for full sort and 19.53 ms for top-K (51.9% reduction); 50k first LOD pass decreased from 98.94 to 80.02 ms and move reselection from 53.89 to 43.09 ms. Activation and heap remained about 461-464 ms and 100.3 MB. These are Node/mock-viewer measurements, not GPU/FPS claims; details and source fingerprints are in `data/global/performance/local-bulk-activation-20261013T120545Z.json`.
- Full `npm test` passed earlier in this turn (6,227 passed, 10 skipped; all 13 serialized allocation profiles passed). The latest focused suites pass: registry/watch 17/17, CareGap panel 14/14, local GeoJSON/LOD 73/73, Sapphire public tools 18/18 and bridge 6/6. The latest production build succeeded in 17.56 s with 809 modules; the pre-existing >1.5 MB chunk warning remains.
- The local dev panel now prefers the no-cache local-data endpoint, with build-time JSON as fallback. A deployed/static build remains a snapshot and needs rebuilding after metadata changes. Browser visual QA and real Windows all-layer FPS sampling remain pending because the saved localhost permission blocks the app view; do not bypass it.

## Main work streams and what remains

1. **Global health coverage:** retain existing national baselines; review candidate registries, row-level source-file/license/date/URL gaps, deduplication conflicts, and update dates. The 2026-10-13 follow-up found a visible Mexico CLUES archive through Aug 2026, but access/reuse rights remain unresolved; INEGI DENUE is a possible geocoded fallback whose current download endpoint was not verified. Beijing's 15,191-row hospital list is names-only (2024); Russia FRMO is a registry description with no public export verified; Kazakhstan's regional spreadsheets are address-only and terms unclear; Kyrgyz data are aggregate/noncommercial, and Uzbekistan leads are old. See the dated source table in `caregap-global-facility-sources.md`. Keep staged candidates staged until terms, geometry, provenance and completeness are checked. Do not treat missing coverage as absence of care.
2. **Hazard and satellite layers:** keep hourly refreshes sequential and locked; verify fresh source times, successful summary, active/UI hashes and research briefing. Include satellite products with product date, visible legend, source and no-data semantics. Keep environmental exposure separate from operational status. Implement and validate a worldwide lightning event source separately before marking lightning present.
3. **Performance and visual QA:** finish repeatable all-layer baseline (idle, individual, CareGap bundle, mixed and all-on), three runs per scenario, static versus motion, hardware/browser/renderer and source counts. Optimize only measured bottlenecks; keep all layer controls/data intact. Complete user-browser visual QA at the current viewport and representative world locations.
4. **Cameras and routes:** the approved metadata-only route-camera matcher exists at `D:\Tools\repos\sapphire\user\caregap-research\route_camera_match.py`; it has 21 focused tests but no real route candidate run because source snapshots were not supplied. Camera catalogue URLs are references, not live checks, and source license labels are not reuse clearance. Keep image fetches and route-safety inference out of the matcher.
5. **Facility status and five public-data tools:** the current active/staged facility data do not support dynamic closure/open status. Find a public provider field with per-record state and timestamp before implementation; keep missing/stale values unknown. For the five public-data modes retain published-record/historical-only scope and historical timestamps; keep `active_scans=false`, verify corpus licensing and do not interpret archived observations as current service/host state.
6. **Sapphire and REA:** preserve source-backed fixes and evidence. Verify post-restart runtime state where required. REA/Ghidra is useful for shipped native/managed behavior; ordinary GEV JavaScript changes are best explained through source/tests unless runtime evidence is specifically needed.
7. **Durable project record:** append dated, evidence-backed updates to `caregap-work-status.md` and keep this handoff index current. Never include credential values. Historical docs with stale states should be labelled historical, not silently overwritten.

## Latest verified update (2026-10-13 12:33 UTC)

- Scheduled hazard refresh generated `2026-10-13T12:31:28Z`, exit 0, using live USGS/NHC, FIRMS `12:28:39Z`, and GDACS footprints `12:29:37Z`; 1,573,781 core facilities, 9,469 modeled exposures, 9,140 at severity >=0.35. Active/UI summary and GeoJSONL copies match. Lightning remains unscored. Next hourly run is 14:28 BST.
- CareGap hazard popups now show the matched hazard/event, modeled distance/severity and only the corresponding event-source attribution. Facility provenance is not present in the hazard feature; operation/capacity/route safety remain unknown. Sapphire's Shodan certificate-only warning is no longer hidden by a three-limitation display cap. CareGap panel/popup tests pass 18/18; production build passes (809 modules, 50.08 s). Existing large-chunk warning remains.
- Coverage audit confirms that the global POI display is sampled. Peru, Chile and Uruguay official candidates are staged and not mapped; country or city absence from the sample does not mean no facility coverage. Resolved: 230 distinct non-null ISO2 codes plus 3 rows with null ISO2; a set count including null is 231, so the summary is correct. Brazil CNES remains metadata-only due conflicting CC-BY/CC-BY-ND claims and unverified schema/coordinates. The detailed ledger has findings and next steps.
- Real-browser visual QA and hardware all-layer FPS remain unverified. Synthetic 30k-point Node/mock benchmark, seven repetitions each: cold activation medians 293/270/310 ms and cached restore medians 201/160/176 ms for 1/3/5 layer instances; timing ranges overlap, so no material layer-count penalty was established. This does not substitute for browser/GPU FPS. Preserve national baselines and consult the detailed ledger.
- Full `npm test` exits 0 with all 13/13 serialized all-live allocation profiles. CareGap panel/popup tests pass 18/18; latest production build passes (809 modules, 50.08 s), with the existing large-chunk warning.
- `CareGap-Registry-Metadata-Check` now runs daily at 09:00 after a verified successful metadata-only check at 12:49:39Z. It covers five sources including daily CNES metadata, downloaded no registry rows, and changed no baselines; watcher and normalizer tests pass 17/17.

## Latest verified update (2026-10-13 12:57 UTC)

- The official registry catalog watcher now runs daily at 09:00 after the schedule was changed from monthly. The live check at 12:49:39Z succeeded for Overture, Peru, Chile, Uruguay and Brazil; it downloads no registry rows, changes no baseline, and refreshes both source-watch JSON copies. Next task run is 2026-10-14 09:00 BST.
- Peru's staged coordinate audit now records 22,954 finite pairs, 22,947 in Peru with `NORTE=latitude` and `ESTE=longitude`, and 0 with reversed axes. This is strong data-backed evidence, not explicit publisher column-level confirmation; the translated dictionary still conflicts. The 24 mapped `CIERRE TEMPORAL DE PARTE` rows remain unknown, 20,296 near-Overture pairs remain review-only, and the candidate remains staged without changing any baseline.
- Brazil's dataset package says CC-BY, but the CSV resource has no own license and the portal footer says all site content is CC-BY-ND. Whether that footer applies to the downloadable rows remains unresolved; no CNES archive was downloaded.
- Verification: source watcher/country normalizers 17/17; Sapphire tools 18/18; public-report bridge 6/6; all five report modes remain passive, with the Shodan certificate-only warning and the 2020-08 corpus dates visible. Production build 809 modules, 16.64 s (existing chunk warning). The installed REA native helper hash still matches the focused Ghidra evidence hash. CUA visual QA at `http://localhost:4173/` was blocked by the saved browser permission; no workaround was attempted. True hardware all-layer FPS remains outstanding.
## Latest source and QA update (2026-10-13 13:07 UTC)

- Mexico: official INEGI catalog lists DENUE 05/2026, including health/social-assistance data, with INEGI reuse terms. No rows were downloaded; exact file URL/schema is still unverified, and sector 62 is broader than clinical care with approximate coordinates/rural omissions. Treat it as a staged supplement candidate, not a complete registry.
- Italy/Rome remains medium/partial: the Ministry equipment catalog is newer than the preserved coordinate snapshot and represents equipment locations, not a complete facility census. The 2022 HSP join remains staged; no current complete reusable geocoded all-care register was verified.
- Offline route-camera matcher tests pass 21/21; a real run still needs a saved route geometry and allowlisted camera snapshots. No network/image content is fetched by the matcher.
- CUA explicitly rejected opening `http://localhost:4173/` because of a saved browser permission. No workaround was attempted. User-side permission change is required for rendered visual inspection and true all-layer FPS.
## Historical continuation (2026-10-13 13:08 UTC)

- Scheduled `CareGap-Hazard-Refresh` is enabled and ready. Last run succeeded at 13:28 BST (12:28Z); next is 14:28 BST. Do not start a duplicate; check process and OS lock first.
- Daily metadata watcher last succeeded at 12:49:39Z across Overture, Peru, Chile, Uruguay and Brazil. It records metadata only, downloads no registry rows, and leaves national baselines unchanged. Its next run is 2026-10-14 09:00 BST.
- Mexico: DENUE 05/2026 is a candidate supplement with reusable terms, but the exact file URL/schema remains unverified and the health/social-assistance sector is broader than clinical care. Italy remains medium/partial; equipment-location data are not a complete facility census. Peru's axis audit strongly supports `NORTE=latitude`, `ESTE=longitude`, while formal column confirmation, overlap review and 24 ambiguous registry states remain open. No country data was activated.
- Current focused checks: registry/source watcher 17/17, Sapphire tools 18/18, report bridge 6/6, route-camera matcher 21/21; latest production build passes (809 modules, 16.64 s). The last full `npm test` also passed with all 13 serialized allocation profiles.
- CUA blocked visual inspection of `http://localhost:4173/` because the saved browser permission denies the origin. Do not route around this. Visual inspection and true all-layer hardware FPS remain outstanding. Other project work can continue.
## Additional coverage check (2026-10-13 14:10 BST)

- Africa source audit found no new national dataset meeting current + geocoded + explicit reuse-rights criteria. Western Cape is daily-updated but provincial/licence-unclear; Kenya's CC0 download is 2007 while current KMHFR terms are unclear; Ghana's current 4,445-site program subset has no coordinates; WHO AFRO eSURV is not a confirmed reusable bulk registry. No rows were downloaded.
- EUMETSAT MTG Lightning Imager remains a promising broad satellite event source, but the Data Store collection endpoint was not verified in this session and EUMDAC requires personal API keys. No credential name was found in the checked project/process environments; no data were fetched, and hazard lightning remains unscored. See the source audit in `caregap-global-facility-sources.md`.
## Coverage and lightning follow-up (2026-10-13 13:14 UTC)

- African official-source audit found no new national source meeting all three gates: current rows, coordinates and explicit reusable terms. Western Cape has a daily-updated provincial point layer but no reuse license; Kenya's current facility API terms are unclear and its CC0 CSV is stale; Ghana's program subset lacks coordinates. No files were added.
- EUMETSAT MTG Lightning Imager offers filtered event products and an accumulated-flash product with >80% visible Earth-disc coverage. Its event bodies are 10-second chunks within 10-minute cycles. Data Store access needs personal API keys; none appeared in checked project/process environments and the direct collection request was unavailable this session. No data downloaded; scorer still marks lightning missing pending validated authorized access, schema, quality and coverage.
## Current continuation (2026-10-13 13:18 UTC)

- `CareGap-Hazard-Refresh` is ready and next due at 14:28 BST; its last run succeeded at 13:28 BST with exit 0. No active worker exists now. Verify fresh sources, exact generated_at, active/UI hashes and briefing after the scheduled run; do not duplicate it.
- Per current scheduled-task instructions, `CareGap-Registry-Metadata-Check` runs monthly on day 1 at 09:00. It covers five source catalogs without downloading rows or activating data; the latest check is 2026-10-13 12:49:39Z. Next run 2026-11-01 09:00 BST.
- Mexico DENUE, Italy/Rome and African source audits are appended to the source inventory and ledger. Peru remains a staged candidate with an evidence-backed coordinate axis interpretation, unresolved dictionary/overlap/status items, and no baseline change. Brazil remains metadata-only until license scope and schema are resolved.
- CUA visual QA still cannot open `http://localhost:4173/` because the saved browser permission blocks that origin. No browser/CDP workaround is permitted. User action is required for rendered visual review and true hardware FPS; source/test work continues meanwhile.
## Durable source index

| File | Role / authority |
|---|---|
| `docs/caregap-work-status.md` | Live detailed status, model caveats, operational refresh history, tests, paths and open tasks. Most current project evidence. |
| `docs/CAREGAP-PROJECT-LOG.md` | Initial project history through 2026-10-11 17:32 BST. |
| `docs/caregap-integration-plan.md` | Integration candidates, layers, source constraints, historical plan plus later verified status. |
| `docs/caregap-global-facility-sources.md` | Global/national facility-source inventory; reported licenses require independent clearance. |
| `docs/caregap-global-plan.md` | Historical coverage/UX plan; consult ledger for newer coverage. |
| `docs/caregap-global-hazard-capacity.md` | Historical v0 design, superseded by the active core runner and current limits in the ledger. |
| `docs/caregap-routing-valhalla-status.md` | 2026-10-11 install/scale snapshot; use newer ledger entries for live routing state. |
| `docs/GEV-LAYER-INVENTORY.md` | Layer/source inventory and descriptions. |
| `D:\Tools\repos\sapphire\user\caregap-research\STATUS.md` | Append-style registry and access-gap work notes; older than the current work-status ledger. |
| `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\README.md` / `VERIFICATION.md` | Five public-data modes, boundaries, fixtures and smoke-test results. |
| `D:\Tools\rea-runtime\ghidra\native-process-evidence-focused.txt` | Focused REA/Ghidra evidence for the exact native helper hash; not a broad app analysis. |
| `docs/superpowers/specs/2026-10-13-gods-eye-all-layer-performance-and-caregap-visuals-design.md` | User-approved performance and visual modernization acceptance criteria. |
| `docs/superpowers/specs/2026-10-12-caregap-public-road-camera-matching-design.md` | User-approved, metadata-only route-camera matching specification. |

## External source references verified for the flood imagery

- NASA LANCE Flood overview: https://lance.modaps.eosdis.nasa.gov/flood/
- NASA GIBS MODIS flood color map: https://gibs.earthdata.nasa.gov/colormaps/v1.3/output/MODIS_Flood.html
- NASA FIRMS MAP_KEY documentation: https://firms.modaps.eosdis.nasa.gov/api/map_key/


## Local server and scheduled refresh continuation (2026-10-13 16:30 UTC)

- At 17:24 BST, `127.0.0.1:4173` had no listener. The God’s Eye Vite server was started, and HTTP 200 plus the expected page title were verified. A hidden per-user watchdog now checks every 20 seconds, avoids duplicate monitors with a named mutex, and starts Vite only when the expected page is missing and the port is free. A Startup shortcut launches it on sign-in. `scripts/keep-gev-dev-server.ps1`, `scripts/watch-gev-dev-server.ps1`, and `scripts/install-gev-dev-server-watchdog.ps1` implement this. Task Scheduler registration was denied by Windows access control; it was not created. This user-session solution requires the PC to be on and the user signed in. The CUA saved-origin restriction remains separate and unchanged.
- The 17:28 BST hazard scheduled attempt ended `3221225786`. Confirmed no worker remained and `refresh.lock` was OS-unlocked, then launched one canonical retry via the existing batch and GEV server at 17:30:47 BST. Retry was still running at this note; verify its source timestamps, output hashes, and research briefing before considering the hourly refresh complete. Do not start another copy.

## Refresh verification and browser access update (2026-10-13 16:35 UTC)

- The single canonical retry completed successfully at 17:31:57 BST: generated_at `2026-10-13T16:31:55Z`; USGS/NHC live, FIRMS `16:30:50Z`, footprints `16:31:26Z`; core facilities 1,573,781, exposure records 10,771, severity >=0.35 count 10,311. Active/UI summary and GeoJSONL hashes match. The active index export was refreshed but has no frontend copy/consumer. Rebuilt the 10-record research-only briefing; its input_generated_at is exactly `16:31:55Z`, all records pending. The scheduled attempt itself still reports interruption code `3221225786`; the next scheduled run remains 18:28:31 BST.
- At 17:34 BST the local page again returned HTTP 200 with the expected title; port 4173 has one Vite listener and the hidden monitor remains running. CUA was retried on the current Edge tab and again explicitly rejected access to `http://localhost:4173/` because a saved user permission blocks the origin. No alternate browser or CDP workaround was attempted. User must update that exact saved-origin permission before rendered inspection can proceed.

## Performance and source-watch continuation (2026-10-13 16:52 UTC)

- Reran `node --expose-gc scripts/qa-local-bulk-activation.mjs --output docs/performance/caregap-bulk-current-2026-10-13.json`. Report generated `2026-10-13T16:49:37Z`; Git HEAD and SHA-256 fingerprints for `localGeojsonCore.js`, `localGeojsonLod.js`, and the benchmark script all match. Three-run medians: 6k activation/first-LOD/move 107.99/31.47/13.92 ms; 25k 351.29/53.01/23.44 ms; 50k 630.98/116.01/40.77 ms; 50k heap delta 99.1 MiB. 6k and 25k fixtures used billboard glyphs; 50k stress fixture used point primitives. Node, synthetic records and mock viewer only; not all-layer browser or FPS evidence.
- Focused current tests `node --test src/data/localGeojson.test.mjs src/data/localGeojsonBulk.test.mjs src/data/localGeojsonLod.test.mjs src/ui/layerPanel.test.mjs`: 81/81 passed. Sapphire five-tool fixture suite `python -m unittest -v` in `public_data_tools`: 18/18 passed; no live API requests or target probes.
- Inspected `data/global/registries/source-watch/latest.json`: successful metadata-only check at `2026-10-13T12:49:39Z`, `baseline_files_changed:false`; Overture/Peru/Uruguay current, Chile newer catalog metadata points to same pinned hash, Brazil newer metadata remains review-only because of license conflict/schema uncertainty. Task XML is enabled with monthly day-1 trigger at `2026-11-01T10:00:00+01:00`; `Get-ScheduledTaskInfo` displays a historical 1959 next-run value before its first registered run, so verify the trigger when November approaches. No catalog bytes or baseline files were changed this turn.
- Current Chrome tab is listed, but CUA access control rejected the attempted DOM read for `http://localhost:4173/` on the saved-origin permission. This is separate from the Vite server's verified local HTTP 200 response. No screenshot, browser visual QA, or GPU/FPS result was obtained.

``````

## Continuation update — 2026-10-13 (God's Eye health-site evidence and satellite feeds)

This section records the continuation work performed in `D:\Tools\repos\gods-eye-view`; the history above is preserved unchanged.

### Implemented in the working tree

- Health-site selection keeps the current camera view instead of forcing a close-in camera flight. This addresses the upside-down / distorted-map behavior reported when selecting points.
- Selected Nepal hospital and sampled Overture health points can be used as Directions endpoints A/B. The Directions UI labels these as mapped source records and keeps routing caveats visible.
- Selecting a health point opens a detail panel with the source/layer, source date when present, provider/category, phone/website when present, current status as supplied, physical-presence evidence, imagery context, and nearby public-camera catalog/health matches when available.
- Evidence claims are kept separate: a camera match is labeled by distance and feed health, satellite/weather imagery by layer/time, and neither is represented as proof of provider identity or current operation. A record without appropriate evidence remains unverified/unknown.
- Added a field-report control for an attributed display name, visit time, claim (visited / personally observed operating), and optional note. Reports currently persist only in the local browser profile and are explicitly labeled user-submitted / unaudited; they are not a shared verification service.
- The selected site can trigger a 10 km NASA CMR/GIBS Recent Imagery search for the last 30 days. Results expose the catalog date/sensor/readout when available. This reuses the app's existing layer and does not require a new API key; 30 m imagery can show surface changes but cannot by itself verify that a building is a medical facility or is open.
- Added `docs/caregap-medical-site-verification-research-2026-10-13.md` with the alternative provider comparison and evidence policy.

### Satellite-provider findings

- Planet SkySat is the closest match found for the requested live-like view: Planet documents 50 cm imagery, up to 10 revisits/day, and short 30–120 second video clips at nominal 30 fps. Collections are scheduled and processed, not an always-on stream. High-resolution tasking requires Planet API access/key and a tasking entitlement/contract. God’s Eye does **not** yet integrate Planet.
- BlackSky Gen-3, Airbus Pléiades Neo, and Maxar WorldView offer commercial high-resolution imagery/tasking, with different revisit, access and area constraints; none supplies continuous public video.
- WHO HeRAMS / country Health Facility Master Lists are better sources for recognized facility identity, functionality and service availability. Access to facility-level data is permission/workspace or partner managed. Copernicus EMS is an emergency-activation mapping service, not a per-site always-on feed.
- The existing app also has NOAA nowCOAST weather imagery and a live public CCTV catalog. Weather is regional context; nearby CCTV/feed health does not prove the camera sees the clinic.

### Bundled-data audit

- `hospitals.geojsonl`: 7,301 Nepal rows; zero rows with `verification_evidence`; 1,108 phone fields; 105 website fields; all 7,301 `facility_status` values are `unknown`; 34 rows have a source date field.
- `overture-healthcare-global-overview.geojsonl`: 38,238 sampled rows; zero rows with per-row verification evidence, contact fields or operating/status fields.
- Existing points were preserved. No physical verification is claimed for records lacking direct evidence.

### Validation and outstanding work

- Focused tests passed: 43 tests across health-site evidence, bulk local GeoJSON selection, Directions and CCTV source behavior.
- `npm run build` passed (810 modules transformed); Vite still reports the existing >1.5 MB chunk-size warning.
- `git diff --check` and Node syntax checks passed for the touched code during this continuation.
- Live Chrome click-through was not confirmed: Chrome page-tree inspection timed out in the computer-control session. Recheck the visual panel and click behavior in the running app.
- Planet integration remains a future gated step requiring an authorized Planet account/API access, an approved pilot scope and an access-control decision for fresh imagery of sensitive/conflict-area health sites. Do not describe Planet as integrated or imagery as continuously live until that work is done.


## Appendix 2: caregap-global-facility-sources.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-global-facility-sources.md`

SHA-256: `412ab897a93e944decf216d979f45dae73d5a882a54b7b8d72c66b757945cd06`

``````text
# CareGap – Global Open Health Facility Data Sources (2026-10-12)

URL check legend: ? = returned HTTP 200 from our box on 2026-10-12; ?? = real/known URL but blocked or timed out. This is a working source inventory, not licence clearance. Dataset-level reuse terms, coordinate scope, retrieval date and coverage must be verified per source. Current project results and blockers are in docs/caregap-work-status.md. Do not use this table alone to activate or redistribute data.

## Our current state
- Global base: **Overture Places 2026-09-23**, healthcare categories (~5.2M POIs).
- **OSM fill** for 72 thin countries (~107k facilities).
- **HDX/Healthsites.io** for many LMICs.
- **China:** no national openly reusable coordinate dataset has been verified. The NHC lookup is query-only; a Beijing names-only 2024 dataset lead still needs coordinate and licence checks.

## 1. Global sources
| Source | Coverage / quality | Licence | Format / access | URL | Ease |
|---|---|---|---|---|---|
| Overture Places (healthcare cats) | Very broad; commercial-derived (Meta/Microsoft). Category noise (pharmacies/spas/vets/"doctor" businesses mislabelled), duplicates, closed POIs | CDLA-Permissive-2.0 (places) | GeoParquet on S3/Azure; DuckDB queries | ✅ https://docs.overturemaps.org/guides/places/ | Easy |
| OpenStreetMap / HOT Export Tool | Strong in Europe and humanitarian-mapped Africa; patchy elsewhere; uneven tagging (amenity=hospital/clinic, healthcare=*) | ODbL (share-alike) | PBF/GeoPackage/SHP via HOT export or Geofabrik | ✅ https://export.hotosm.org | Easy |
| Healthsites.io (+HDX country sets) | OSM-based, curated health schema; good for LMIC humanitarian use | ODbL | SHP/GeoJSON/CSV per country on HDX; API | ✅ https://healthsites.io · ✅ https://data.humdata.org/organization/healthsites | Easy |
| WHO Global Health Facility Database (GHFD) | Supports country-owned health facility master lists; WHO states the central global directory is not available yet and targets regular country contributions by 2027 | Varies by country | Country-level collaboration/support; no global download yet | https://www.who.int/data/GIS/GHFD | Medium |
| Maina et al. 2019 – public facilities, sub-Saharan Africa | ~98.7k public facilities, 50 countries; good baseline but frozen at ~2019 (stale) | CC BY 4.0 (Scientific Data) | XLSX via paper's data links | ✅ https://www.nature.com/articles/s41597-019-0142-2 | Easy |
| GeoNames | Feature code HSP etc.; small and dated; useful only as a fallback for names | CC BY 4.0 | TSV dumps | ✅ https://download.geonames.org/export/dump/ | Easy |
| Wikidata | Hospitals (Q16917) with coordinates; good for large/notable hospitals only | CC0 | SPARQL / JSON dumps | ✅ https://www.wikidata.org/wiki/Q16917 | Medium |

## 2. National registries by region
| Region / country | Source | Quality | Licence | Format / access | URL |
|---|---|---|---|---|---|
| UK – England (+UK-wide orgs) | NHS ODS (Organisation Data Service) | Good, authoritative codes; addresses + postcodes (geocode via ONS NSPL) | OGL v3 | CSV exports, ORD API | ✅ https://www.odsdatasearchandexport.nhs.uk/ · ⚠️ https://digital.nhs.uk/services/organisation-data-service |
| UK – England | NHS website datasets (hospitals, GPs, pharmacies, with lat/long) | Good | OGL | CSV | ✅ https://www.nhs.uk/about-us/nhs-website-datasets/ |
| UK – Scotland | Public Health Scotland GP Practice Contact Details and List Sizes (July 2026; 879 practices in local staged point candidate) | Good for GP practice list only; not a complete care estate | UK Open Government Licence | CSV; postcode centroid geocoding via ONS Gridlink | https://www.opendata.nhs.scot/dataset/gp-practice-contact-details-and-list-sizes |
| UK – Wales | NWSSP / ODS Wales datasets (also in ODS) | Good via ODS | OGL | CSV | ⚠️ https://www.businessservices.wales.nhs.uk/ |
| UK – Northern Ireland | OpenDataNI (GP practices, hospitals, pharmacies) | Good | OGL | CSV | ✅ https://www.opendatani.gov.uk/ |
| Australia | National Health Services Directory (Healthdirect) | Good, but you need licensed API access, not open bulk data | Restricted / agreement | API | ✅ https://about.healthdirect.gov.au/nhsd |
| Australia | AIHW MyHospitals (public and private hospitals) | Good for hospitals only | CC BY (AIHW) | XLSX/API | ⚠️ https://www.aihw.gov.au/reports-data/myhospitals · ✅ https://data.gov.au/ |
| US | CMS Provider Data (hospitals, nursing homes, dialysis, home health…) | Good (Medicare-certified) | Public domain | CSV/API | ✅ https://data.cms.gov/provider-data/ |
| US | HRSA Data Warehouse (FQHC/health centre service-delivery sites; not all US care) | Good official primary-care subset | HRSA source page lists Usage limitations: None; explicit licence grant not located in current audit | CSV/XLSX | https://data.hrsa.gov/data/download |
| US | HIFLD (hospitals, urgent care, etc.) | Good but some layers moved to restricted/archived since 2025 | Public domain (open layers) | ArcGIS FeatureServer/CSV | ✅ https://hifld-geoplatform.hub.arcgis.com/ |
| Canada | StatCan Open Database of Healthcare Facilities (ODHF) | Medium–good; geocoded; updates only now and then | Open Government Licence – Canada | CSV | ✅ https://www.statcan.gc.ca/en/lode/databases/odhf |
| France | FINESS (all health/social establishments, geocoded Lambert) | Very good | Licence Ouverte 2.0 | CSV on data.gouv.fr | ✅ https://www.data.gouv.fr/fr/datasets/finess-extraction-du-fichier-des-etablissements/ |
| Germany | Bundes-Klinik-Atlas (hospitals); no open national all-facility registry | Medium (hospitals only) | Terms unclear; scrape-only | Web | ✅ https://www.bundes-klinik-atlas.de/ |
| Italy | Ministero della Salute Apparecchiature Sanitarie | Equipment locations in health structures; not a clinical-care facility register. Catalog page last updated 2026-10-12; preserved coordinate snapshot is 2026-10-10 | Italian Open Data Licence v2.0 | CSV/XML/JSON | https://www.dati.salute.gov.it/it/dataset/apparecchiature-sanitarie/ |
| Italy - HSP subset | Ministry public/equivalent inpatient structures (2022 activity), exact-code/name joined to 2026 equipment coordinates | 509 HSP rows; 252 strict point candidates, 172 unmatched additions after global reconciliation, 80 possible duplicates held, 39 ambiguous code joins held; not all care estate | Italian Open Data Licence v2.0 (both sources) | CSV plus exact-structure-code equipment-point join; staged only | https://www.dati.salute.gov.it/it/dataset/strutture-di-ricovero-pubbliche-e-equiparate-presenti-nel-territorio-della-asl/ ; https://www.dati.salute.gov.it/it/dataset/apparecchiature-sanitarie/ |
| Spain (regional leads) | Euskadi public health centers/clinics/hospitals; Madrid public/private authorized health establishments | Regional only, not national. Euskadi catalog says weekly, updated 2026-10-11; Madrid catalog updated 2026-10-08. Actual data bytes, geometry fields, row counts and overlap were not retrieved. | Datos.gob.es reports CC-BY 4.0 for each, while the Euskadi publisher page points to a general legal page whose dataset-specific terms were not retrievable; require exact-term verification before staging. | Euskadi offers a 389.58 KB GeoJSON; Madrid lists 7.52 MB CSV/31.85 MB JSON. Direct downloads failed in this environment; metadata-only leads, not staged. | https://opendata.euskadi.eus/catalogo/-/centros-de-salud-publicos-en-euskadi/ ; https://datos.gob.es/es/catalogo/a16003011-centros-de-salud-ambulatorios-y-hospitales-publicos-de-euskadi1 ; https://datos.gob.es/es/catalogo/a13002908-centros-servicios-y-establecimientos-sanitarios1 |
| India | ABDM Health Facility Registry (HFR; successor to NHRR) plus separate NIN/NHP OGD datasets | Local 2025 snapshots are merged into a 379,946-record baseline; the OGD NIN listing reports an 11 Aug 2026 update and a 26.6 MB CSV, but the direct endpoint timed out so no current row count/coordinates were verified | HFR bulk reuse terms unclear; NIN resource-specific licence field is blank, OGD terms defer to the resource licence metadata | HFR portal/API; NIN/NHP CSV snapshots | https://facility.abdm.gov.in/ ; https://www.data.gov.in/resource/nin-health-faclities-geo-code-and-additional-parameters-updated-till-last-month ; https://www.data.gov.in/terms-of-use |
| Brazil | CNES (Cadastro Nacional de Estabelecimentos de Saúde) | Official and broad; preserved local baseline is June 2025 (157,133 records). The new ministry portal reports a daily CSV resource updated 2026-10-13, but no rows/schema were downloaded or validated. | Catalog package says CC BY; the portal footer says CC BY-ND 3.0. This material conflict must be clarified before copying/deriving the archive. The API's MIT license applies to API software, not the dataset. | Current catalog CSV resource id `78b91d79-bb6d-43ad-bda5-f015e3575a84`; metadata-only watch only, not staged | https://dadosabertos.saude.gov.br/dataset/cnes-cadastro-nacional-de-estabelecimentos-de-saude ; https://apidadosabertos.saude.gov.br/v1/#/CNES/get_cnes_estabelecimentos ; https://cnes.datasus.gov.br/ |
| Mexico | GOBI Salud SIS/master CLUES catalogues (Aug 2026), public monthly CLUES consultation, and INEGI DENUE 05/2026 health/social-assistance category | CLUES bulk reuse/national scope unresolved. DENUE is a national economic-establishment supplement, not a complete clinical registry. INEGI mass catalog lists the national health/social-assistance category (CSV 25.7 MB / DBF 52.4 MB); exact fiche `tit=3615691` identifies `MEX-INEGI.EEC2.05-DENUE-2026`, but the ficha says the file is unavailable or not in the open-data standard. No 2026 rows/schema were retrieved. | CLUES: no public bulk-reuse licence confirmed. DENUE: INEGI free-use terms allow adaptation/extraction with attribution, metadata retention and transformation disclosure | CLUES web consultation/XLSX leads; DENUE catalogue/ficha metadata only, no rows downloaded | https://gobi.salud.gob.mx/ ; https://dof.gob.mx/nota_detalle_popup.php?codigo=5761090 ; https://www.inegi.org.mx/app/descarga/?ti=6 ; https://www.inegi.org.mx/app/descarga/ficha.html?ag=0&f=csv&tit=3615691 ; https://www.inegi.org.mx/inegi/terminos.html |
| Indonesia | Kemenkes SIRS (hospitals); puskesmas lists via SatuSehat/ASPAK | Medium; no clean bulk download | Unclear | Web | ✅ https://sirs.kemkes.go.id |
| Japan | MHLW Medical Information Net hospital/clinic archive (June 2026 local snapshot) | Official point data; 82,637 named coordinate records normalized, with missing coordinates excluded | Source licence/version and reuse text need rechecking before redistribution | CSV/archive | https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/newpage_43373.html |
| China | NHC query portal; Beijing official hospital-name dataset lead (15,191 records, updated 20 Nov 2024) | No national open coordinate registry verified; Beijing lead appears names-only and is not a national facility layer | Beijing reuse terms unverified; NHC lookup is not bulk | Query portal / older CSV-XLSX lead | https://app.gjzwfw.gov.cn/jmopen/webapp/html5/zwfwunitsearch/index.html ; https://data.beijing.gov.cn/publish/bjdata/zyml/wnkfsj/5652.htm |
| Russia | Ministry Federal Medical Organizations Register (EGISZ) description; old 2014 open-data announcement | Current public bulk access and reuse rights not verified; 2014 outpatient CSV is stale | Unclear | Government system / old CSV lead | https://minzdrav.gov.ru/ministry/web-site/informatsionnye-sistemy-minzdrava-rossii/katalog-podsistem-egisz/federalnyy-re%D0%B5%D1%81%D1%82%D1%80-meditsinskih-organizatsiy ; https://minzdrav.gov.ru/news/2014/05/15/2344-svedeniya-obo-vseh-poliklinikah-rossiyskoy-federatsii-v-formate-otkrytyh-dannyh |
| Central Asia | Kazakhstan eGov medical-organizations dataset; Kyrgyz and Uzbekistan official statistics/register leads | Kazakhstan page shows 3,917 records but weekly freshness metadata is stale (last update 27 Apr 2024; current status no) despite weekly refresh label; Kyrgyz data are aggregate-only; Uzbekistan register is old | Kazakhstan/Uzbekistan reuse terms unclear; Kyrgyz counts CC BY-NC-SA 4.0 | API key / aggregate CSV / older register | https://data.egov.kz/datasets/view?index=medical_organizations ; https://stat.gov.kg/en/opendata/category/57/ ; https://olddata.gov.uz/en/datasets/561?dp-1-sort=g7 |
| Middle East | Gulf states: per-emirate/MoH portals, inconsistent. Conflict states (Syria, Yemen, Iraq): HDX/Healthsites/WHO HeRAMS (often restricted) | Mixed: medium (HDX) to thin | Varies | HDX | see HDX above |
| Latin America (other) | Chile DEIS, Peru RENIPRESS and Uruguay ASSE national/public-network sources now have dated, source-attributed staging candidates; Colombia REPS and remaining countries still need individual review | Medium/open candidate: CHL 5,412 mapped; PER 22,947 mapped with data-backed axis interpretation, dictionary conflict, unknown status and overlap review; URY 944 ASSE-only points | CC0 (Chile), ODC-By (Peru), Uruguay DAG; candidate-specific attribution/source caveats | CSV/GeoJSON, staged only | See 2026-10-13 South American registry candidates below |
| Pacific / small islands | HDX/Healthsites + OSM; WHO GHFD for some PICs | Thin | ODbL | HDX | see HDX above |

## 3. Regional rating
| Region | Rating | Best source |
|---|---|---|
| Brazil | **Medium** | CNES catalog advertises an Oct 13, 2026 CSV; preserved baseline remains 2025-06 until file schema, coordinates, and CC-BY vs CC-BY-ND terms are resolved |
| US | **Medium** | CMS sector datasets plus HRSA primary-care sites; not all facilities |
| Italy | **Medium / partial** | Official device locations plus staged 2022 inpatient subset; no current complete all-care register verified |
| Mexico | **Medium / partial** | DENUE 05/2026 is a reusable national supplement; the exact category file/schema and rural coverage limits need review; CLUES bulk rights remain unresolved |
| UK, France, Canada, Japan | **Good/Medium** | Official national sources, with snapshot and scope caveats documented per country |
| Rest of W. Europe (incl. Germany), Australia | **Good-Medium** | OSM + Overture plus hospital-focused lists |
| Sub-Saharan Africa | **Medium** | Maina 2019 + Healthsites/HDX + country lists; licence and source-age review remains open |
| India, Indonesia, SE Asia, rest of LatAm | **Medium / open issues** | Existing baselines and partial national registries; latest source rights and completeness vary |
| Middle East | **Medium-Thin** | HDX/OSM and country-specific sources |
| China, Russia, Central Asia, small islands | **Thin / unverified** | OSM/Overture plus official-source leads; no complete current reusable national point lists verified |

## 4. Gaps and quality issues
- **China:** the NHC lookup is query-only; the Beijing portal lead is names-only, dated 2024, and has no verified reuse terms. It is not a national coordinate inventory.
- **Russia / Central Asia:** official registry leads exist, but public bulk access, coordinates, freshness and reuse terms are not verified. Kazakhstan eGov metadata is stale despite a weekly refresh label; Kyrgyz data are aggregate statistics; Uzbekistan registry files are old.
- **Mexico:** GOBI lists August 2026 SIS/master catalogues, but national scope, direct access and open reuse terms remain unverified; public consultation is not a bulk reuse licence. Local Hidalgo data are state-only.
- **Middle East:** fragmented MoH portals; conflict-zone facility status (functional or not) changes quickly.
- **Small islands:** very low counts, and a single missing hospital matters a lot. Check manually against WHO/MoH lists.
- **Italy:** the Ministry equipment inventory provides device locations, not a complete facility register. A separate 2022 inpatient file was code/name joined to single equipment coordinates for a staged subset; the source year is historical, 80 global name/location matches and 39 ambiguous source joins remain held, and the candidate is not activated.
- **Overture category noise:** non-clinical businesses in healthcare categories (spas, beauty, vets, pharmacies, health shops), duplicates, and closed places. Filter by confidence score plus a category allowlist, and dedupe against OSM and registries.
- **OSM gaps:** tagging differs by country (clinic vs doctors vs healthcare=centre); quality depends on how much mapping has been done; it often lacks facility type or ownership.
- **Stale data:** Maina 2019, GeoNames, and some HDX country sets haven't been updated in years. HIFLD open layers are shrinking. Always record the snapshot date.
- **Licence mixing:** OSM/Healthsites are ODbL (share-alike) while Overture is CDLA-Permissive. A merged derived database may trigger ODbL obligations.

## 5. Official-source follow-up (2026-10-13)

This is a read-only lead check; no files were downloaded, normalized or activated. It updates source discovery, not the country coverage rating. Exact reuse terms and file-level schemas still need review before staging.

| Area | New evidence | Reuse/access and geometry | Decision |
|---|---|---|---|
| Mexico — CLUES | Official GOBI archive displays monthly CLUES releases for Jan–Aug 2026 and historical years ([archive](https://gobi.salud.gob.mx/Bases_Clues.html)). The 2025 official CLUES guidelines describe the national catalogue as the official inventory and specify its governed application/update process ([DOF guideline](https://dof.gob.mx/nota_detalle_popup.php?codigo=5761090)). | The page confirms that an archive exists, not that a national file is freely reusable. No public bulk reuse license was verified. Do not treat the prior Hidalgo slice or the separate SIS catalogue as a national CLUES extract. | Best authoritative lead for Mexico; verify exact current file access, terms, fields and geometry before any import. Keep current baselines unchanged. |
| Mexico — DENUE fallback | INEGI's DENUE is a national economic-establishment directory with a healthcare category; its specific current direct-download page timed out during this check ([DENUE](https://www.inegi.org.mx/app/mapa/denue/Default.aspx), [download metadata](https://en.www.inegi.org.mx/app/descarga/ficha.html?ag=0&f=csv&tit=2027455)). | INEGI terms explicitly permit copying, publishing, adapting and commercial use with attribution and disclosure of transformations ([terms](https://www.inegi.org.mx/inegi/terminos.html)). It is not a complete health-facility registry; source summaries report coverage limitations for very small rural localities. The current file and record-level coordinates were not fetched here. | Potential public fallback, not a CLUES replacement. Recheck the exact file, update date, healthcare categories, geographic fields and scope before staging. |
| China — Beijing | Beijing Municipal Health Commission hospital dataset metadata reports 15,191 rows, annual updates, last updated 2024-11-20, and lists XLSX/CSV downloads ([dataset](https://data.beijing.gov.cn/publish/bjdata/zyml/wnkfsj/5652.htm)). | Metadata describes organization names only, with no geographic coverage/coordinates. Beijing portal terms permit free, non-exclusive use with attribution to the Beijing Public Data Open Platform, but a registered portal account is needed to obtain resources; dataset-level metadata should still be retained. | Historical city-level name list only; no geospatial import without a permitted file and validated coordinates. Not a national China layer. |
| Russia — FRMO | The Russian Ministry of Health describes the Federal Register of Medical Organizations as covering medical/pharmaceutical organizations, structural units, profiles and territorial locations, updated 2025-11-14 ([Ministry page](https://minzdrav.gov.ru/special/ministry/web-site/informatsionnye-sistemy-minzdrava-rossii/katalog-podsistem-egisz/federalnyy-reestr-meditsinskih-organizatsiy)). | The page does not expose a public bulk download or geospatial export, and no reusable data license was found. | Authoritative registry-existence lead only; public bulk access, geometry and terms remain unverified. |
| Central Asia | Kazakhstan's Ashyq Data portal surfaces regional medical-organization spreadsheets (reported 2025-02-20); Kyrgyzstan's national statistics page publishes only aggregate counts for 2012–2016 under CC BY-NC-SA 4.0 ([Kyrgyz statistics](https://www.stat.gov.kg/kg/opendata/category/251/)); Uzbekistan's surfaced registry is old and private-sector-focused. | Kazakhstan's lead is address-only and license-unclear; portal content is JavaScript-rendered. Kyrgyz counts contain no facility rows/coordinates and the noncommercial share-alike terms do not support unrestricted use. Uzbekistan's portal and reuse terms were not verified during this pass. | No current, reusable, geocoded national registry is confirmed for these countries. Tajikistan and Turkmenistan searches surfaced aggregate statistics only. Preserve thin/unverified status. |

The agency pages above were viewed on 2026-10-13. This review did not contact agencies, download candidate datasets, geocode addresses or change any country baseline.

Peru RENIPRESS official source and staged candidate - 2026-10-13 11:02 UTC

- The Peru national SUSALUD RENIPRESS catalog reports a monthly official register of public, private and mixed health establishments, fields including `COD_IPRESS`, category, registry `ESTADO`, `NORTE`/`ESTE` coordinates, and September 2026 availability. The resource is `RENIPRESS_30-09-2026.csv`, 19,852,149 bytes, dated 2026-09-30. The catalog declares ODC-By 1.0; attribution and individual-content rights still need care. Source links and exact checksums are in `data/global/registries/raw/PER/SOURCE.md`.
- Downloaded the CSV and dictionary into `data/global/registries/raw/PER/`, SHA-256 CSV `89040c55e9c53398465975171fb348109fd11b787d238970161a243115070823`; dictionary `730f2fa2ac1510a6fd5f38471ed05b97cd0a8262f446e5f5f2dad7280b8e6bab`. Actual parser found 36,128 rows/unique codes. Staging normalization yielded 22,947 mapped candidate points; exclusions: 13,154 no coordinates, 20 missing identity, 7 outside the rough Peru bounds; no duplicate RENIPRESS codes. The mapped candidate contains 19,970 `authorized_in_registry`, 2,953 `not_authorized_in_registry`, and 24 `unknown_registry_state` records. In raw source, `ACTIVO` is 26,972; `CIERRE TEMPORAL DE PARTE` 29; a strict crosswalk leaves this label unmapped. No beds, opening hours, live operation, or availability is inferred.
- The 2021 SUSALUD regulation defines ACTIVO as authorization to provide services and its closure/baja categories as not authorized; a 2022 amendment updates some categories. These remain dated registry-authorization states, not real-time operations. `facility_status` remains `unknown`; registry labels are separate. Sources: https://www.leyes.congreso.gob.pe/Documentos/2016_2021/Boletin_de_Normas_Legales/NL20210122.pdf and https://www.leyes.congreso.gob.pe/Documentos/2021_2026/Boletin_de_Normas_Legales/2022/NL20220210.pdf.
- Coordinate review found a material field-dictionary conflict: the dictionary text labels `LONGITUD_NORTE` as longitude and `LONGITUD_ESTE` as latitude, while the CSV values and April official preview align with `NORTE` as latitude and `ESTE` as longitude. A reproducible bounds audit of the staged file finds 22,954 finite pairs, 22,947 inside Peru with that mapping and 0 with axes reversed. The candidate retains this strong data-backed interpretation plus the missing formal publisher column confirmation; it does not silently treat the dictionary as resolved.
- Compared with the existing broad Overture Peru subset (38,129 rows from two sources), 20,296 candidate points have an Overture nearest point within 250 m and 5,756 of those nearest pairs also have the same normalized name. Direct RENIPRESS-code joining is unavailable because the baseline has no such code field. These are review counts only; no rows were removed or merged. Audit at `data/global/registries/staged/PER/RENIPRESS_2026-09/overlap-audit.json`.
- Candidate GeoJSONL and summary are under `data/global/registries/staged/PER/RENIPRESS_2026-09/`; state is `staged_candidate_needs_review_not_activated`. Normalizer and four synthetic tests are `data/global/registries/normalize_per_renipress.py` and `test_normalize_per_renipress.py` (4/4 passed). The existing national baseline files and global output were not changed.

## 2026-10-13 South American registry candidates

- **Peru:** SUSALUD's September 2026 RENIPRESS candidate is staged at `data/global/registries/staged/PER/RENIPRESS_2026-09/`. It has 22,947 points after coordinate/identity filtering; 13,154 source rows lack coordinates, 20 lack identity, and 7 are outside the conservative Peru bounds. A reproducible bounds audit strongly supports `NORTE=latitude`, `ESTE=longitude` (22,947 direct-order points in bounds, 0 reversed), but the translated field dictionary conflicts and publisher column-level confirmation is absent. The ODC-By source's administrative registry state is dated and distinct from real-time operation; 24 mapped `CIERRE TEMPORAL DE PARTE` records remain `unknown_registry_state`. The 20,296 near-Overture pairs remain review candidates only; no rows were deduplicated or baseline changed.
- **Chile:** DEIS's national `Establecimientos de Salud Vigentes` source file (2026-09-10; portal metadata updated 2026-10-06) is CC0. Candidate at `data/global/registries/staged/CHL/DEIS_2026-09/`: 5,412 mapped points from 5,782 unique IDs; 370 lack coordinates. It contains source-reported status values, not a live feed. 4,007 points fall within 250 m of Overture; 272 same-name pairs. Keep separate from the baseline until scope/date and overlap are reviewed.
- **Uruguay:** ASSE's 2026-09-29 monthly dataset is under Uruguay's DAG license. Candidate at `data/global/registries/staged/URY/ASSE_2026-09/`: 944 WGS84 units with a perfect CSV/GeoJSON ID-coordinate match and 35 documented service fields. It is ASSE's public network only; the fields are a date-stamped inventory, not live availability. 260 points fall within 250 m of Overture, 21 same-name pairs. Keep staged.
- Tests pass (PER 4, CHL 4, URY 3). The official catalog/docs, hashes, normalizers and overlap summaries are linked within each candidate folder and in `caregap-work-status.md`. Existing national baselines have not changed.

## Mexico DENUE and Italy source-scope follow-up - 2026-10-13

- **Mexico DENUE (official metadata recheck 2026-10-13):** The INEGI mass-download catalogue lists the national 05/2026 `Servicios de salud y de asistencia social` category at 25.7 MB CSV / 52.4 MB DBF. Its specific ficha is `https://www.inegi.org.mx/app/descarga/ficha.html?ag=0&f=csv&tit=3615691`, metadata ID `MEX-INEGI.EEC2.05-DENUE-2026`, catalogue date 2026-05-20; the ficha currently says the file does not exist or does not comply with the open-data standard. The API documentation confirms coordinates and SCIAN activity fields but requires a registered API token. No credential was used and no establishment rows were retrieved. INEGI's free-use terms permit copying, publication, adaptation and extraction with attribution, metadata retention, and disclosure of transformations. A correction note says the May 2026 edition was corrected on 29 May and 1 July (13 records; no data structure or coverage-universe change). DENUE is a broad economic-establishment supplement, not a complete clinical register: sector 62 includes social assistance, the product focuses primarily on larger establishments, excludes very small rural localities, and may use approximate/locality-centroid or shared coordinates. Keep it as a separate candidate until a usable file/API access path and schema are verified; preserve SCIAN codes and separate clinical classes from social assistance. The next scheduled DENUE release listed for 2026 is November 25. Sources: [INEGI mass-download catalogue](https://www.inegi.org.mx/app/descarga/?ti=6), [specific DENUE health/social ficha](https://www.inegi.org.mx/app/descarga/ficha.html?ag=0&f=csv&tit=3615691), [DENUE directory](https://www.inegi.org.mx/app/mapa/denue/Default.aspx), [API docs](https://www.inegi.org.mx/servicios/api_denue.html), [correction note](https://www.inegi.org.mx/app/mapa/denue/nota.pdf), [free-use terms](https://www.inegi.org.mx/inegi/terminos.html), [2026 release calendar](https://inegi.org.mx/contenidos/saladeprensa/doc/cal_2026.pdf).
- **Italy/Rome:** no verified current, complete geocoded all-care registry with reusable terms was found. The Ministry equipment inventory page is IODL v2.0 and its catalog was updated 2026-10-12, but the locally preserved point snapshot is 2026-10-10 and the coordinates locate structures where devices were reported, not a facility census. The separate ordinary-inpatient HSP source is dated 2022, and its 252 strict points remain staged; 80 possible duplicates and 39 ambiguous joins remain held. The broader hospital workbook is at 2023-03-01 without verified coordinates. The MRA point-register initiative has no verified open export. Keep Italy medium/partial; equipment counts do not establish facility count, operation or capacity. Sources: [equipment inventory](https://www.dati.salute.gov.it/it/dataset/apparecchiature-sanitarie/), [equipment dictionary](https://www.dati.salute.gov.it/dati/documenti/ID_80_Dataset_Apparecchiature_Sanitarie_v2.0.pdf), [HSP inpatient data](https://www.dati.salute.gov.it/it/dataset/strutture-di-ricovero-pubbliche-e-equiparate-presenti-nel-territorio-della-asl/), [facility directory](https://www.salute.gov.it/new/it/banche-dati/elenco-aziende-sanitarie-locali-e-strutture-di-ricovero/), [MRA initiative](https://www.salute.gov.it/new/it/tema/nuovo-sistema-informativo-sanitario/monitoraggio-rete-di-assistenza/).

Peru coordinate and status crosswalk follow-up - 2026-10-13 12:58 UTC

- Direct audit of the preserved CSV plus geographic bounds finds 22,954 finite coordinate pairs; 22,947 fall within Peru bounds with `NORTE` as latitude and `ESTE` as longitude, while 0 fit Peru with reversed axes. The official April preview corroborates the same column pattern. This strongly supports the normalizer mapping but does not replace explicit publisher column-level confirmation; the English dictionary descriptions remain contradictory.
- The September candidate remains staged only. Its mapped-row GeoJSONL remained byte-identical after the summary audit was regenerated. The 24 mapped `CIERRE TEMPORAL DE PARTE` rows stay `unknown_registry_state` because no source crosswalk equates them to the legal canonical wording. Existing Overture proximity counts do not trigger deduplication.

Africa and lightning source access audit - 2026-10-13 13:12 UTC

- No new African country-level candidate met all three currentness, coordinates, and explicit reusable-rights gates. The official Western Cape DoH ArcGIS layer is daily-updated, geocoded, and has facility IDs/types/status fields, but is provincial and no explicit reuse license was found. Do not activate it until rights are clear. Kenya's 2007 CC0 dataset is too old; its current KMHFR API has coordinates but no explicit dataset reuse license. Ghana's 4,445 Free Primary Health Care program sites lack coordinates and are not a national master facility list. WHO AFRO eSURV is a recent reporting dashboard, not a confirmed reusable bulk registry. No records were downloaded or staged.
- EUMETSAT's official MTG LI Level 2 specification confirms event products, 10-second event chunks, 10-minute cycles, and an accumulated-flash product with >80% Earth coverage; products are satellite-observation context, not facility operation or local ground truth. The official collection search lists `EO:EUM:DAT:0690` with `Data Policy: NoConditions`, but a direct page fetch in this session returned 404; EUMETSAT's official Data Store client documentation says personal API keys are needed. No EUMETSAT credential variable was found in checked GEV/Sapphire project environment files or process environment (other credential stores were not searched). No product data were downloaded and lightning remains unscored pending a verifiable access route, format/QC, and coverage validation. Sources: [MTG product distribution baseline](https://user.eumetsat.int/s3/eup-strapi-media/MTG_Products_Distribution_Baseline_MTGDIS_v4_B_8e06009946.pdf), [LI Level 2 collection](https://api.eumetsat.int/data/browse/collections/EO%3AEUM%3ADAT%3A0690?format=html), [EUMDAC/Data Store client](https://gitlab.eumetsat.int/eumetlab/data-services/eumdac_data_store).

Western Cape health-facility metadata lead - 2026-10-13 13:14 UTC

- Official Western Cape DoH ArcGIS layer `All Health Facilities Search` is a public point service in WGS84. Its metadata says records come from the Sinjani database and are updated daily; only rows with coordinates, publisher `STATUS = 'A'`, public-government authority and selected health classifications are included. Fields include `CODE`, `MHFL_UID`, `NAME`, `STATUS`, `CLASSIFICATION`, `LATITUDE` and `LONGITUDE`. The REST layer identifies `copyrightText: Department of Health, CGIS` but no explicit reuse license/terms. Coverage is Western Cape public-government facilities only, not all South Africa. Keep as a license-review lead; do not download, stage, or use its source status as live operation until rights and freshness semantics are clarified. Sources: [official REST layer 10](https://gis.westerncape.gov.za/server2/rest/services/SpatialDataWarehouse/DOH_Facilities/MapServer/10), [REST layer 1](https://gis.westerncape.gov.za/server2/rest/services/SpatialDataWarehouse/DOH_Facilities/MapServer/1).

``````


## Appendix 3: caregap-global-hazard-capacity.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-global-hazard-capacity.md`

SHA-256: `9e9221b0ef9a9a7185f6408192e049b78848598473cc09c848b7021b1af397e5`

``````text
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

``````


## Appendix 4: caregap-global-plan.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-global-plan.md`

SHA-256: `b88130b6a1bab2cd8dc67413f3f65b1d7786df694efcd6d65ebd32f59661d140`

``````text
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

``````


## Appendix 5: caregap-integration-plan.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-integration-plan.md`

SHA-256: `87449cd676cffce1d29cde473dbaf20df9dbcf5c0796c7b8e9e24568c6800189`

``````text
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

``````


## Appendix 6: caregap-nepal-phone-stack.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-nepal-phone-stack.md`

SHA-256: `564bc2eb16a8287486ebfcd61b3cb35b0ba09199207ec0cf2fec52d4feb734a5`

``````text
# CareGap Nepal — phone-queryable stack (minimal)

Status: Phase 1 built (local API, loopback only). Nothing is exposed to the internet yet.
Audience: local health workers and district disaster offices in Nepal, using a phone browser.

## 1. Architecture

```
phone (PWA / browser)
   │  HTTPS + bearer token        (Phase 2 only)
   ▼
Cloudflare Tunnel (cloudflared, outbound-only; no inbound port opened on the router)
   │  [optional] Cloudflare Access: email OTP / service token in front
   ▼
caregap-phone-api  127.0.0.1:8787   (Node 24, server/caregap-phone-api.mjs, GET only)
   ├── OSRM 127.0.0.1:5000  (Nepal MLD, v26.10)       → /route, /check drive time
   ├── facility-network-context-NPL.geojsonl (7,267)   → /nearby
   ├── access-gap-NPL-pop.geojsonl (0.05° pop cells)   → /gap
   └── .gev-cache/firms.json (filtered to Nepal bbox ±1°) → /fires
```

OSRM and the God's Eye UI (:4173) are never exposed directly. Only the API is.

## 2. Options ranked by speed to a demo

| Rank | Option | Time | Notes |
|---|---|---|---|
| 1 | **A. Tunnel + read-only API** (built) | ~30 min after Phase 1 | `cloudflared tunnel` gives a stable HTTPS hostname and handles TLS. ngrok works too, but on the free tier the URL keeps changing. |
| 2 | **C. One-page PWA** calling the API | ~1–2 h | One HTML file served by the API at `/` (Phase 2). Uses `navigator.geolocation` and a "Check here" button, and caches the last result so it still shows with a weak signal. |
| 3 | B. Telegram bot | ~half a day | Uses the Bot API with long-polling, so it's outbound-only and needs no tunnel. The user sends a location pin and the bot replies with `/check`. Out of scope for now. WhatsApp needs the Meta Business API and approval, so it's not trivial. |

## 3. API (Phase 1, implemented)

All endpoints are GET and return JSON. Coordinates are `lon,lat` and must fall inside Nepal (lon 79–89, lat 26–31); anything else gets a 400.

| Endpoint | Purpose |
|---|---|
| `/health` | Load stats, whether OSRM is reachable, RSS memory. No token needed. |
| `/route?from=lon,lat&to=lon,lat[&geom=1]` | Proxies to OSRM and returns km and minutes. |
| `/nearby?lon=&lat=&km=10&limit=10` | Nearest facilities, using straight-line (haversine) distance. |
| `/fires?lon=&lat=&km=25` | FIRMS hotspots near the point, with the feed timestamp. |
| `/gap?lon=&lat=` | Access-gap / population cell. |
| `/check?lon=&lat=&km=15` | **Phone one-shot**: 3 nearest facilities, drive time to the closest, fire count and max FRP, gap cell. |

Memory: all the data is streamed line by line into a 0.1° grid index. The 27 MB global FIRMS file is parsed once, filtered to Nepal, and the rest is thrown away. Measured RSS is in §7.

## 4. Security / token plan (mandatory before any exposure)

Risks of opening this without auth: anyone could pull the full facility list by sweeping coordinates, use OSRM for free compute or DoS, and track it as an extra attack surface on the home PC. The data itself is open (OSM/PeeringDB/FIRMS/WorldPop), but the PC is not.

Controls (✔ already in the code):
- ✔ Binds to `127.0.0.1` by default. **The server refuses to start on a non-loopback host unless `CAREGAP_TOKEN` is set and at least 24 characters.**
- ✔ When `CAREGAP_TOKEN` is set, every endpoint except `/health` needs `Authorization: Bearer <token>` (`?token=` also works for a quick phone test, but it leaks into logs and history, so rotate the token after a demo).
- ✔ GET only. No writes, no file paths taken from the request, inputs clamped (km ≤ 100, limit ≤ 50, Nepal bbox).
- ✔ Naive per-IP rate limit of 60/min (reads `cf-connecting-ip` behind the tunnel).
- ✔ OSRM calls time out (3–10 s). OSRM stays on loopback.
- Phase 2: cloudflared points only at `http://127.0.0.1:8787`. Put **Cloudflare Access** (email OTP for named health workers, or a service token for the PWA) in front, as a second layer on top of the bearer token. Set the CORS origin to the PWA hostname instead of `*`.
- Generate the token with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`, keep it in `D:\Tools\repos\gods-eye-view\.env` (already gitignored), and rotate it per demo or per partner.
- Out of scope / refused: no scanning or probing of hospitals or their networks. The network-context data comes from registry aggregates only.

## 5. Phase 2 — expose via tunnel (documented, NOT done)

```powershell
# install cloudflared to D: (not C:)
winget install --id Cloudflare.cloudflared --location D:\Tools\cloudflared   # or download the exe to D:\Tools\cloudflared
$env:CAREGAP_TOKEN = '<32-byte token>'
node D:\Tools\repos\gods-eye-view\server\caregap-phone-api.mjs        # still 127.0.0.1
# Quick demo (random trycloudflare URL; token still enforced by the API):
D:\Tools\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:8787
# Stable: cloudflared tunnel login; tunnel create caregap; route dns caregap caregap.<yourdomain>; + Access policy
```
Note: the token is enforced by the app no matter what the bind address is. The tunnel connects to loopback, so a host bind is never needed.

## 6. Phase 3 — PWA
Add `public/caregap.html`, served at `/` with a manifest and service worker: a "Use my location" button that calls `/check` and shows a big readable card (nearest facility, drive minutes, fires nearby, access band), plus a link to open the route in OSM. It caches the last 20 results offline. The token goes in once and is stored in localStorage.

## 7. Caveats for field use
- Drive times use the OSRM car profile on the OSM road network. They don't account for monsoon landslides, road closures, or trails, so treat them as a lower bound.
- Facility status is mostly "unknown" (OSM). Call ahead.
- FIRMS is satellite hotspot data with roughly a 3 h lag. It isn't ground-truth fire perimeters.
- The gap layer is straight-line distance + WorldPop 2020, not travel time.

``````


## Appendix 7: CAREGAP-PROJECT-LOG.md

Source: `D:\Tools\repos\gods-eye-view\docs\CAREGAP-PROJECT-LOG.md`

SHA-256: `e6d1b9e1b7a94e6a678870e524090c102244d261b9503562c5c45744fcde0e70`

``````text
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

``````


## Appendix 8: caregap-routing-valhalla-status.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-routing-valhalla-status.md`

SHA-256: `a6b64888883aa290c7dcd13deedc3d7820d26144b637b6e8ab8d81d73908c0f0`

``````text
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

``````


## Appendix 9: caregap-walkthrough.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-walkthrough.md`

SHA-256: `d7017ad1bcc1ad617c2ced808a37c47f519bced131c4f555e4ca409fce20b0ea`

``````text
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

``````


## Appendix 10: caregap-work-status.md

Source: `D:\Tools\repos\gods-eye-view\docs\caregap-work-status.md`

SHA-256: `724c657867db59ced1c0bc0d5db09ee6c8abdec013e6d4197e5aa6d8517ea5aa`

``````text
# CareGap work status

Implementation in progress; current snapshot refreshed 2026-10-13 16:52 UTC. Older snapshots are historical and later dated entries supersede them. Preserve all completed work and national baselines. Do not label the project complete while tracked gaps remain. The concise AI handoff is `docs/CAREGAP-AI-HANDOFF.md`; this ledger remains the detailed source of current and historical evidence.

## Current snapshot (2026-10-13 16:52 UTC)

- Scheduled core refresh retry succeeded at `2026-10-13T16:31:55Z` using live USGS/NHC, FIRMS `16:30:50Z`, and storm footprints `16:31:26Z`; 1,573,781 core facilities, 10,771 modeled exposure records, and 10,311 at severity >=0.35. Active/UI summary and GeoJSONL SHA-256 match (`ECF294...CE63` and `FAA1FD...2BCA5`). `active-core/live-hazards-index.json` was refreshed, but it is only a downstream export and has no UI copy/consumer. Rebuilt briefing input matches `16:31:55Z` (10 research-only records, all pending). Lightning remains missing/unscored. The scheduled 17:28:31 BST attempt ended `3221225786`; verified no worker remained and the OS byte lock was free before the single retry at 17:30:47 BST. Next scheduled time is 18:28:31 BST. Do not duplicate.
- God’s Eye local server recovery: at 17:24 BST port 4173 had no listener. Started the repository Vite server and confirmed HTTP 200 plus the expected page title at `127.0.0.1:4173`. Added `scripts/keep-gev-dev-server.ps1` (single health/start check), `scripts/watch-gev-dev-server.ps1` (hidden 20-second monitor with a named mutex), and `scripts/install-gev-dev-server-watchdog.ps1`; installed a per-user Startup shortcut and started the monitor. Task Scheduler registration was denied by Windows access control, so no task was created. Current check shows one Vite listener and one monitor. This keeps the local server available while the PC is running and the user session is active, and starts it at next sign-in; it cannot serve while the PC is off or the user is signed out. CUA was retried against the Edge God’s Eye tab, but the saved permission still blocks this origin; no workaround was used.
- Current fixture benchmark at `docs/performance/caregap-bulk-current-2026-10-13.json` was generated 16:49:37Z. Its recorded Git HEAD and three file SHA-256 fingerprints (core, LOD, benchmark script) match the current files. Three repetitions: 6k/25k/50k activation medians 107.99/351.29/630.98 ms; first LOD 31.47/53.01/116.01 ms; move reselection 13.92/23.44/40.77 ms; 50k mock heap delta ~99.1 MiB. The 6k and 25k fixtures used billboard glyphs; the 50k stress fixture used point primitives. This is Node with synthetic data, real Cesium value objects, and a mock viewer; it is not browser/GPU/FPS or an all-live-layer measurement. Focused local GeoJSON/bulk/LOD/layer-panel tests passed 81/81 in 4.9 seconds.
- The Chrome tab appears in current browser inventory, but CUA control of it was rejected by the saved-origin permission for `http://localhost:4173/`. No screenshot or browser visual/FPS QA was collected. A separate chat reported successful Chrome inspection; that does not override this execution's access check.
- Registry metadata watcher remains monthly day 1 at 09:00; last metadata-only check succeeded `12:49:39Z` across Overture/Peru/Chile/Uruguay/Brazil with `baseline_files_changed:false`; next 2026-11-01 09:00 BST. Brazil CNES still has package CC-BY vs portal CC-BY-ND conflict and null resource-level license; no archive rows downloaded. National baselines unchanged.
- Peru RENIPRESS remains staged: 22,954 finite coordinate pairs, 22,947 in-country using `NORTE=latitude`/`ESTE=longitude`, 0 reversed; explicit column confirmation and dictionary conflict remain open. 24 ambiguous status rows stay unknown; 20,296 near-Overture pairs remain review-only. No deduplication or merge.
- Mexico DENUE 05/2026 is a metadata-only regional supplement lead: official fiche says the 25.7 MB CSV is unavailable/not in open-data standard; API requires registered token. No rows or key used. Spain has current regional Euskadi/Madrid catalog leads, but data bytes/schema/license terms/overlap are not fully verified and nothing is staged. Details are in the country source inventory.
- Layer fix: CareGap overview glyphs replace generic colored dots through 40k records; local JSONL parse/build yields in 1,500-row batches with phase status and 30-second fetch timeout. Focused layer tests 52/52 and Ontario 511 provider tests 3/3 passed. Production build passed (809 modules, 18.08 s); existing >1.5 MB chunk warning remains. A full `npm test` attempt ended without a final result; do not report it as passed. A prior full suite pass is historical evidence.
- The Node/mock bulk benchmark is source-fingerprinted and current: medians 449 ms (30k glyphs), 843 ms (40k glyphs), 1,330 ms (50k point-primitive stress case). It does not measure browser/GPU/FPS. Real-browser visual QA and hardware all-layer results remain blocked by the CUA saved localhost permission; no raw CDP/alternate-browser route may be used.
- Sapphire's 18 fixture tests and report-bridge 6/6 remain verified from 2026-10-13; no active scan or target probe. Installed REA native helper hash matches the focused Ghidra evidence artifact; this does not constitute whole-app reverse engineering. Preserve the `active_scans=false` published-record/historical-corpus boundary.
- Preserve all national baselines and separate dated static registries from timestamped overlays. Remaining work: improve verified global coverage (India/Brazil rights and release checks; region candidates; country gaps), validate a reusable worldwide lightning-event source before scoring, finish real-browser all-layer visual/FPS QA when CUA access is available, and run a real metadata-only camera-route test when route/camera metadata snapshots exist. Operation/capacity/closure/route-safety/damage/casualty/dispatch remain unknown without authoritative evidence.
- Africa audit found no new national dataset meeting current rows + coordinates + explicit reusable terms. Western Cape is a provincial near-miss with unclear reuse rights; EUMETSAT MTG LI remains the promising global lightning candidate but still needs approved access, data/schema/coverage/latency validation. Lightning stays unscored.
## Historical snapshot (2026-10-13 09:16 UTC)

- Latest verified core hazard output: `data/global/active-core/caregap-hazard-global.summary.json`, generated `2026-10-13T08:31:43Z`; 1,573,781 core facilities, 9,532 modeled exposure records and 9,300 at severity >=0.35. USGS/NHC live; FIRMS snapshot 08:29:38Z; storm footprints 08:30:34Z. Active-core and UI summary/GeoJSONL copies match by SHA-256. Ten-record research-only pending briefing was rebuilt from this summary. Lightning is still missing.
- The scheduled 09:28 BST worker was interrupted (`3221225786`; `auto-refresh.log` shows `^C`). Process and lock were checked; one canonical retry succeeded in 136.3 s. No duplicate process remains. Next scheduled run: 10:28 BST; check process and OS lock before starting anything.
- Windows page file is active on `C:\pagefile.sys` at 8,192 MB; observed current use 1,493 MB. C: free space was 28.11 GiB (about 30.2 decimal GB) at this snapshot.
- Live CUA screenshot after app load showed the satellite basemap rendering around Austin. Hidden accessibility strings “SYNCING ROAD NETWORK” and “LOADING FRAMES 0/0” were not visible status chips in the screenshot. All listed CareGap layers were enabled from the current view state. A previous flat-looking screenshot was not reproduced after the map settled.
- A new optional NASA LANCE/GIBS MODIS + VIIRS daily flood-classification source group was added to Recent Imagery, off by default. Direct GIBS capability/tile checks succeeded for both; current layer dates were MODIS 2026-10-13 and VIIRS 2026-10-12. WVS returned `Data-Present:false` for the current Austin MODIS box/date, which is no classified pixel evidence for that request—not evidence of dry land. The UI exposes class legend, product date/source URL, cloud-shadow false-positive caveat and operational-status limitation. NASA LANCE says VIIRS is the successor as MODIS Terra/Aqua are expected to retire in 2026–27. CUA verified the source checkbox and the page was restored to its original URL/layer selection afterward.
- Focused imagery/layer-state/UI suite passed 144/144. Production build succeeded in 55.86 s; existing chunk-size warning remains for minified files over 1.5 MB. Real three-run all-layer Windows performance results remain uncollected.
- A 2026-10-13 read-only source follow-up found an official Mexico CLUES archive through Aug 2026 but no verified public reuse right; INEGI DENUE is a potentially reusable geocoded fallback whose exact current download was not fetched. Beijing has a 15,191-row names-only 2024 hospital table; Russia FRMO is a registry description without a verified public export; Kazakhstan is address-only/terms unclear, Kyrgyz is aggregate/noncommercial, and Uzbekistan leads are old. No candidate was downloaded or activated; India/Brazil baselines and current ratings remain unchanged. Full evidence and source links are appended in `caregap-global-facility-sources.md` below.

## Verified implementation

- Five runnable public-data modes: `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\public_data_tools.py`. Seventeen synthetic-fixture tests pass (rerun 2026-10-12). Parent-host smoke run: Amass live CT/RDAP returned 223 rows/PARTIAL at the two-page cap; SpiderFoot offline returned 223/PARTIAL; Shodan certificate-only offline returned 222/PARTIAL; all report `active_scans=false`. The supplied 2020 LZR prefix has 1,015 service observations across 270 hosts; Masscan completed a 72-row ASN/port histogram, and Nmap returned 17 historical observations for one explicitly covered IP. These results are not current service/host states and do not imply arbitrary-host coverage. The corpus has non-commercial terms and no explicit redistribution grant verified; keep raw data and outputs internal. Explicit ASN enrichment is public RIR metadata, not hostname-to-network proof.
- Global hazard runner: `data/global/hazard/refresh_hazards.py`. Latest successful core live run generated `2026-10-12T14:10:11Z`, with live USGS/NHC, FIRMS at `14:08:29Z`, storm footprints at `14:08:59Z`, 1,573,781 core-profile facilities and 2,703,378 population cells. Refresh took 114.0 seconds (FIRMS 9.2, storms 29.8, scoring 74.7); active and UI GeoJSONL/summary/index outputs match exactly by SHA-256. The current summary reports 75,452 exposed records, 19,254 with combined severity >=0.35, and a 25,000-feature overview. The ten-record research-only briefing was rebuilt from this timestamp at `2026-10-12T14:10:31Z` and verified pending/non-authoritative. Overlap lock, safe logs, bounded threads, atomic writes and rollback protect existing outputs. Windows UTF-8 cache read repaired. Lightning is explicitly missing. Core2 hazard scoring completed at `2026-10-12T10:48:38Z` against the same facility source SHA and 2,339,444 selected records; it reused cached USGS/NHC plus the core run's 10:15Z FIRMS and 10:16Z footprint snapshots, so it is a matched profile comparison, not a fresh hazard refresh.
- Research briefing: `D:\Tools\repos\sapphire\user\caregap-research\build_research_briefing.py` exports ten source-preserving pending-review records to `alerts/caregap-research-briefing.json`. Exposure-weighted heuristic scores are not casualties, verified facility closures or lives saved.
- OpenCode's rescue-briefing board task now has a separate synthetic Kathmandu exercise at `D:\Tools\repos\sapphire\user\caregap-research\research-only\scenarios\caregap-kathmandu-m7-synthetic.json`, generated by `build_kathmandu_synthetic_briefing.py`. It uses a hypothetical M7.0 point, the live scorer's magnitude-only 81.3 km radius heuristic, 6,465 published Nepal facility points, and WorldPop 2020 access-grid cells. The model counts 1,992 mapped points in-radius and estimates 116,058 people in gap/desert cells in-radius. All facility status/capacity remain unknown; no event, shaking, damage, road safety, casualties or dispatch is asserted. Nepal OSM licensing review remains required.
- Production region timeout now covers cold bundled lookups. Analyst ranking avoids rejected-candidate allocation. Focused region/analyst tests 49/49 passed with the unchanged 400 ms ranking threshold. New tie/filter and demo evidence tests 4/4 passed. Runner plan tests 3/3 passed.
- Demo at `C:\Users\jasde\claude-workspaces\sapphire-caregap-demo\index.html` no longer invents status, beds, evidence timestamps or random evidence counts; its counters now reflect unknown/source-backed status.
- Global network-context layer remains 16,157 features across ten countries; local medical facility status remains unknown.

## Country sources and global incorporation

Normalizer: `D:\Tools\repos\sapphire\user\caregap-research\national_registry_imports.py`; eleven meaningful tests pass.

| Country | Current evidence | Remaining |
|---|---|---|
| India | Existing NIN/NHP/gov merged baseline 379,946 records and access grids retained. Local 2025 NIN snapshot: 192,905 raw rows, 165,548 within India bounds; NHP snapshot: 10,672 within bounds; 50 NIN/NHP duplicate candidates, 176,170 deduplicated government rows. | The consolidated candidate reconciles a 321,202-row prior-source input (221,313 added; 97,227 ID matches; 2,655 name/location candidates; 7 identity conflicts held out). This derived merge does not replace the full national baseline. The [OGD NIN catalogue](https://www.data.gov.in/resource/nin-health-faclities-geo-code-and-additional-parameters-updated-till-last-month) search-indexed listing reports Updated On 11 Aug 2026. Its retrieved embedded resource metadata identifies the official CSV URL, 26,644,508-byte listed size, UUID `0dfebd78-bac4-44be-9291-025a983323f4`, and CMS `changed` timestamp 2026-08-11 07:09:47 UTC, but also retains a separate `updated_date` of 10/12/2021 (date-format meaning is not specified). The resource `field_data_licence` is blank; OGD footer says platform content is under Government Open Data License - India, while OGD Terms of Use says the individual resource license metadata governs. Treat exact resource-level reuse terms as unresolved until that field/provider is clarified. At 2026-10-12 12:45 UTC, a direct IPv4 HTTPS fetch of the official CSV timed out at connection setup after 20 s with HTTP 000/zero bytes; HTTP port 80 also timed out after 8 s. Therefore no 2026 CSV snapshot, schema, coordinate audit or row count was obtained. The claimed 166,462 rows is not stated in the official catalogue metadata and remains unsupported, not disproved. Keep the 2025 snapshot and national baseline unchanged.
| Brazil | Existing CNES merged baseline 157,133 records and access grids retained | The consolidated candidate reconciles 133,451 source rows (61,021 added; 71,410 ID matches; 1,019 name/location candidates; 1 identity conflict held out). CNES source snapshot is June 2025; original baseline stays intact. |
| Canada | 3,172 clinical points normalized from official ODHF 2020 vintage | Included in the staged consolidated candidate: 2,122 added, 1,050 name/location duplicate candidates held out. Source is old and not exhaustive. |
| France | 17,661 clinical points normalized from Jan 5, 2026 FINESS snapshot; nonclinical categories and coarse coordinates excluded | Included in the staged consolidated candidate: 16,563 added, 1,098 name/location duplicate candidates held out. Candidate grid refresh/review remains open. |
| USA | 18,014 HRSA primary-care sites normalized | Included in the staged consolidated candidate: 14,271 added, 3,743 name/location duplicate candidates held out; not all US hospitals/clinics. |
| Italy | 2,387 official equipment-location points remain labelled `equipment-site` (2026-10-10 snapshot). A separate Ministry HSP CSV for 2022 ordinary-inpatient activity was retrieved: 509 rows, 508 structure codes. Exact structure-code + normalized-name matches to a single 2026 equipment coordinate produce 252 staged hospital-location points. Both Ministry datasets declare IODL v2.0. | Separate candidate `D:\Tools\repos\gods-eye-view\data\global\facilities_global_consolidated_plus_ita_hsp_2024.parquet` has 5,894,173 rows (172 additions; 80 name/location candidates within 250m held). Not activated. Another 39 HSP/equipment code matches were held because names differ or multiple coordinates exist; 217 HSP codes have no equipment coordinate and one HSP row has no code. Candidate coordinates are apparatus locations, not verified entrances; HSP evidence is historical year 2022, current operation and capacity remain unknown. Keep equipment-only points excluded from core; review held matches and seek current HSP/STS registry data before broader use. Ministry file snapshot, checksum and join details are under `national-registries/ITA-HSP-2024/`; the equipment CSV and prior SSL failure remain recorded under `national-registries/ITA/`. Sources: [Ministry equipment dataset and licence](https://www.dati.salute.gov.it/it/dataset/apparecchiature-sanitarie/), [official HSP inpatient dataset and licence](https://www.dati.salute.gov.it/it/dataset/strutture-di-ricovero-pubbliche-e-equiparate-presenti-nel-territorio-della-asl/), [Ministry HSP/STS register description](https://www.salute.gov.it/new/it/scheda-statistica/anagrafi-asl-strutture-e-contesto-demografico/). |
| UK | Current ODS GP reports and ONS Gridlink normalized 6,563 point records across England, Wales and Northern Ireland; separate Public Health Scotland July 2026 contact/list-size extract adds 879 unique GP practice codes, all geocoded from postcode centroids. | England/Wales/NI candidate remains 5,894,859 rows (858 additions; 5,705 possible matches held). New Scotland-only candidate `D:\Tools\repos\gods-eye-view\data\global\facilities_global_consolidated_plus_ukgp_scotland.parquet` is 5,894,979 rows (120 additions; 759 same-name candidates within 250m held for review); not activated. A deterministic review queue ranks 102 name-equal/within-50m cases first, 457 next, and 200 later; this is a human-review ordering only and does not resolve or remove candidates. Scotland source snapshot SHA256 `7d6494a1d2b9653a7bca8f67094cd854d3f3fe0e1281624966eaf28c2f423a11`; OGL. Coordinates are 100m postcode centroids, not facility entrances. Facility status and beds remain unknown; the published registered-patient list size is not capacity. The Scotland extract excludes dummy/admin and certain special-purpose practices. Isle of Man and Channel Islands remain excluded. Sources: [PHS July 2026 GP file](https://www.opendata.nhs.scot/dataset/f23655c3-6e23-4103-a511-a80d998adb90/resource/0032ce94-f7f6-44dd-879c-7d3074d8e2e8/download/practice_contact_details_20260701_opendata.csv), [PHS dataset and licence](https://www.opendata.nhs.scot/dataset/gp-practice-contact-details-and-list-sizes), [ODS GP reports](https://digital.nhs.uk/services/organisation-data-service/data-search-and-export/csv-downloads/gp-and-gp-practice-related-data), [home-country reports](https://digital.nhs.uk/services/organisation-data-service/data-search-and-export/csv-downloads/home-countries), [ONS Gridlink postcode data](https://digital.nhs.uk/services/organisation-data-service/data-search-and-export/csv-downloads/office-for-national-statistics-data). |
| Japan | Official June 2026 MHLW hospital/clinic archive normalized to 82,637 named coordinate records; zero invalid coordinates; 5,233 rows without coordinates excluded from the point layer | Reconciled to a separate staged candidate: 57,672 exact source-ID matches, 24,964 same-country name/location duplicate candidates, and one unmatched point added. No baseline overwritten; review candidate before any profile rebuild. |
| Mexico | [REIS Hidalgo](https://reishgo.ssh.gob.mx/recursos/estadistica) links an August 2026 CLUES workbook, retrieved to `work/mex-clues-2026-08.xlsx` (SHA256 `afd2ee6aa256eba22f99c2fae923d0353acecc9826742b79751722672c25f50a`); workbook has 1,262 Hidalgo-only establishment rows. | Not national. [GOBI Salud](https://gobi.salud.gob.mx/) lists August 2026 SIS and master CLUES XLSX catalogues, but official GOBI/web and local fetch attempts timed out. The [2025 DOF CLUES guidelines](https://dof.gob.mx/nota_detalle_popup.php?codigo=5761090) say public monthly consultation is free, while full current-file downloads are for registered official data providers for internal use; this does not grant a public reuse licence. The SIS workbook is not confirmed as a complete national CLUES extract. The listed [SIS workbook](https://gobi.salud.gob.mx/gobi/guias/sis/catalogos/ESTABLECIMIENTO_DE_SALUD_SIS_202608.xlsx?v=2026.09.30) and [master workbook](https://gobi.salud.gob.mx/gobi/catalogos/catalogosmaestros/ESTABLECIMIENTO_SALUD_202608.xlsx?v=2026.09.23) each timed out on official-source fetch attempts. Keep the Hidalgo slice and existing baselines separate; obtain an explicit reusable licence/terms and verify national scope before normalization.
| China/Russia/Central Asia | Existing published baselines retained. China: NHC lookup is query-only/CAPTCHA; Beijing portal lead reports 15,191 hospital-name records updated 20 Nov 2024, with coordinates and reuse licence unverified. Russia: Ministry describes a Federal Medical Organizations Register inside EGISZ; no public bulk download or reuse terms verified; 2014 CSV is stale. Central Asia: Kazakhstan eGov medical-organizations page shows 3,917 records but weekly freshness metadata is stale (last update 27 Apr 2024; current status no) and API use requires a key; reuse terms unconfirmed. Kyrgyz 2024 facility counts are aggregate-only under CC BY-NC-SA 4.0. Uzbekistan facility register is old (last modified 2019). WHO GHFD global directory is not available yet. | Verify facility-level geometry, update date and reuse rights for any lead before staging; use official ministry/WHO lists where available. Missing records are not absence of care. Sources: [Beijing dataset](https://data.beijing.gov.cn/publish/bjdata/zyml/wnkfsj/5652.htm), [Kazakhstan eGov dataset](https://data.egov.kz/datasets/view?index=medical_organizations), [Kyrgyz official statistics](https://stat.gov.kg/en/opendata/category/57/), [Uzbekistan register](https://olddata.gov.uz/en/datasets/561?dp-1-sort=g7), [WHO GHFD](https://www.who.int/data/GIS/GHFD). |

Earlier three-country candidate `data/global/facilities_global_with_registries.parquet` contains 5,342,298 rows, including 31,955 additions after bounded spatial/name deduplication. It is STAGED, not activated. The broader preserved-source consolidation candidate `data/global/facilities_global_consolidated.parquet` contains 5,894,001 rows (583,658 additions over the 5,310,343-row broad baseline) across 69 source countries. India/Brazil existing baselines remain intact and are reconciled as derived candidates, never overwritten. Provenance is retained in `national-registries/global-supplement/`, `prior-facility-normalized/`, and the source manifests. The consolidated candidate remains staged pending license/provenance review; it is the input generation for the matched core and core2 profiles. A read-only stream audit of `global-consolidation/additions.geojsonl` on 2026-10-12 parsed 583,658 rows across 68 ISO3 codes with 0 parse errors and 64 distinct source-file paths. Dedicated row `license` is missing on 142,216 rows, `source_date` on 474,674, `source_url` on all rows, and source file on 90,628; some generic `source` values are URLs, but that is not uniform attribution. A local-only per-record provenance sidecar is generated at `global-consolidation/additions-provenance-sidecar.geojsonl` with coverage summary `global-consolidation/additions-provenance-sidecar-summary.json`; streaming generation wrote 583,658 rows, 68 ISO3 codes, 16 source labels and 64 distinct non-null source-file paths. Its 2 synthetic checks passed, and the input SHA256 stayed unchanged. The prior-source manifest has no entries for CAN/FRA/JPN/USA; the sidecar resolves those 90,628 rows through their national-registry summary files, leaving 0 rows without any country provenance source. These registry summaries preserve source URLs, dates, hashes and reported licence text verbatim, not independent licence clearance. Row-level source_file remains missing on 90,628 rows, row licence on 142,216, source date on 474,674, and dedicated source_url/download_url on all rows. Manifest notes remain evidence pointers, not reuse permission. Rights remain unresolved; no candidate is activated or redistributed.

UK GP reconciliation is staged in `data/global/facilities_global_consolidated_plus_ukgp.parquet` (5,894,859 rows) with the 6,563 source points at `national-registries/UK-GP/facilities.geojsonl` and matched lineage under `global-consolidation/uk-gp-supplement/`. The published ODS report role was filtered to RO76 in England/Wales, then joined with NI GP records; ONS postcode grid references were transformed to WGS84. The 5,705 England/Wales/NI name/location candidates were held out for review; only 858 were added. Nothing was activated in the map or care profile. The England/Wales/NI UK-GP candidate still omits Scotland; a separate July 2026 Scotland candidate is now staged at `national-registries/UK-GP-SCT/` and `data/global/facilities_global_consolidated_plus_ukgp_scotland.parquet`, with 120 additions and 759 name/location candidates held for review. Scotland coverage is partial to the published GP practice extract, not the entire care estate; its absence from the older candidate was a source limitation, not a care-absence finding.

Japan reconciliation is in `D:\Tools\repos\gods-eye-view\data\global\facilities_global_consolidated_plus_jpn.parquet` (5,894,002 rows) with row-level additions and match lineage under `global-consolidation/jpn-supplement/`. Of the 82,637 normalized official records, 57,672 match exact IDs already present and 24,964 are name/location candidates within 100m; only one unmatched point was added. The existing consolidated baseline remains unchanged. This is staged evidence that Japan's published dataset was already almost entirely represented in that candidate, not 82k new facilities.

Critical no-work-left-behind audit: preferred raw source files for 64 countries exist (NPL + 49 SSA + 14 LMIC), including India gov, Brazil CNES, Africa accelerator and Healthsites merges. Their normalized audit covers 868,264 rows and preserves source dates, geometry limitations and missing metadata. The consolidated candidate reconciles these inputs with bounded spatial/name matching; retain original country files and unresolved conflicts. Manifest at shared `work/prior-facility-sources.json`; source license/provenance review and country-by-country completeness work remain open. Never delete or overwrite original country baselines.

## Critical modelling correction in progress

The 5.3M baseline is a broad healthcare POI inventory. Actual categories include dental_clinic, diagnostics_imaging_or_lab_service, alternative medicine and vision care. The scorer's old exclusion strings did not match those category names. Preserve the full inventory and use separately labelled care profiles. The verified `core` population grid and live hazard summary both use the same source SHA `f7fdc24e9ac20efbdee3c9e77b4d105c46de5f3e69e79489404b9787924675b0` and 1,573,781 selected facilities. The UI map export has 33,551 rows; row-by-row validation confirms its geometry and source properties match the candidate export after excluding the two intentionally added fields (`facility_profile`, `method_note`). The versioned UI summary identifies the same profile/source SHA and export filename. The separately staged `core2` candidate selects 2,339,444 facilities from that same inventory; its matched grid estimates 12.245% population beyond 10km versus core's 12.406% and weighted median 1.694km versus 1.751km. Its hazard run used cached USGS/NHC data, so keep core2 as a category-sensitivity candidate and do not activate it as the default. Unknown or excluded records remain in the broad inventory; do not silently call all POIs hospitals or infer medical capacity.

Country attribution in old global grids uses the nearest facility's country and is approximate. Treat this as a separate model limitation pending boundary-based attribution. Travel-time layers use a published historical baseline, not a newly solved route model. Keep limitations visible.

## Testing and permissions

First broad run from an older child sandbox was incomplete: test timing competed with heavy work; Git ownership and Vite cache writes were denied. Traffic test cleanup now restores real timers before Vite shutdown, including failure paths. Analyst wall-clock tests run separately from ordinary tests; thresholds are unchanged. The full-access parent suite completed successfully: 6,275 total tests, 6,265 passed, 0 failed, 10 skipped (6,208 ordinary-suite passes plus 43 analyst, 1 allocation, and 13 traffic-allocation passes). Focused clinical-profile tests passed (11); CareGap panel and storm-exposure tests passed (12); public-data tools passed 17 tests; the UK ODS/ONS import logic passed four focused tests, and the Nepal synthetic-briefing acceptance checks passed. The interrupted sandbox log is not the current product result.

Additional parent checks on 2026-10-12: public-data tools passed 17/17 fixture tests; bounded live/offline mode runs are documented in `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\VERIFICATION.md` and all reported `active_scans=false`. The new Scotland GP candidate was independently reviewed (879 normalized points, 0 invalid coordinates, 759 possible matches held, 120 additions); its 759-row manual review queue sorts 102/457/200 and does not auto-dedupe. The new Italy HSP/equipment subset was independently queried (252 source points, all status unknown, 0 invalid coordinates; global candidate 5,894,173 rows with 172 additions and 80 possible matches held). Both remain staged. `node --test src/data/layerStateTokenLedger.test.mjs` passed 8/8; this clears the older issue note in `docs/caregap-integration-plan.md`.

Visual QA status (2026-10-12): the user explicitly authorized inspection of the existing God’s Eye browser window. CUA inventory identified the `God's Eye View` tab at `http://localhost:4173`, but the saved browser permission setting blocks reading that tab; Browser Use rejected both opening a new tab and inspecting the existing one. Do not bypass this through CDP, Puppeteer or another browser surface. The visible appearance and on-screen layer state therefore remain unverified until that saved site permission is changed. Non-visual checks succeeded: `/` and the active hazard summary, GeoJSONL and live-hazard index all returned HTTP 200; the active core summary/index are generated at `2026-10-12T14:10:11Z`, declare live USGS/NHC and FIRMS/footprint snapshots, and the active scorer/UI summary/GeoJSONL/index copies have matching SHA-256. The model covers 1,573,781 core facilities; its current summary reports 75,452 exposed records, 19,254 with combined severity >=0.35, and a 25,000-record map overview. The legacy `people_at_risk_total` value is a heuristic catchment-weighted score, not a count of affected people, casualties or lives saved. Lightning is not scored. The research briefing is 14:10:31Z and has ten pending, non-authoritative records. Legacy outputs are separate: `hazard-capacity-GLOBAL-summary.json` is dated `2026-10-11T21:45:06Z`; root-level `data/global/caregap-hazard-global.summary.json` is schema 1.0 from `09:49:12Z` (broad-profile 5,310,343 facilities); `candidate-core` is schema 1.0 from `09:54:34Z`; `candidate-core2` is a core2 sensitivity run from `10:48:38Z`. None is used by the current UI or hourly runner. Current code reads `active-core/caregap-hazard-global.*` and matching `src/data/local_data/hospitals/global/` copies. `live-hazards-index.json` is served under `data/global/hazard/` but has no frontend consumer or UI copy; repository search shows the current Nepal phone API exposes `/fires` and has no `/hazards` route. Its generator comment now states that it is a downstream export, not a connected UI/API layer. Do not treat legacy files as the current summary. The 2026-10-11 `caregap-global-plan.md` is now marked historical because it incorrectly says global downloads had not started.

Verification follow-up (2026-10-12): focused CareGap panel, storm-exposure and layer-state-token tests passed 20/20. The full `npm test -- --runInBand` run reported 6,208 passed, 1 failed and 10 skipped (6,219 total); the sole failure was `concurrent malformed-file repairs return the same persisted key` in `src/tools/mcpPanelKey.test.mjs` (`2 !== 1`). An isolated rerun of that file passed 8/8, including that case, so record the full-run failure and isolated pass rather than treating the full suite as green. `npm run build` completed successfully; Vite emitted a chunk-size warning for minified chunks above 1.5 MB. The active UI hazard GeoJSONL from the 14:10Z run was parsed locally: 25,000 valid point features, no malformed rows, invalid coordinates or risk-band values. Every row is explicitly marked `exposure_estimate_not_confirmed_impact`, has unknown facility and alternative availability, null beds, unverified capacity and clinical routing disabled. The current research briefing was rebuilt at `2026-10-12T14:10:31Z` from the `14:10:11Z` hazard summary and contains ten pending, non-authoritative review records. The running app page and active hazard data endpoints were served successfully; no visual inspection was completed.

## Reverse-engineering tool readiness

REA 6.4.0 is installed with 170 tools and skill v37. The installed Ghidra 12.1.4/JDK 21 provider passes all nine REA checks; a read-only `rea inspect` run launched `analyzeHeadless.bat` with `D:\Tools\Java\Zulu21\bin\java.exe`, returned exit code 0, and removed its temporary project. The supported environment names are `GHIDRA_INSTALL_DIR` and `JAVA_HOME`; the additional `REA_GHIDRA_HOME` machine variable is not required by current REA. REA MCP registration and skill are configured for Claude Code, Codex, OpenCode and Grok Build; a dry-run for those four clients now reports zero remaining actions. Backups exist beside each prior config. Restart those clients before expecting their newly registered MCP tools to appear. The overall REA doctor remains non-green for missing optional Hopper/IDA and stale registrations for unused Claude Desktop, Copilot CLI and VS Code; Ghidra itself is green.

The built God’s Eye `dist` was analyzed once with REA: 164 JavaScript/data sources were inventoried and parsed, but the CLI rendered a 4.4-million-token Markdown result that was truncated by the caller. The build contains no source maps, so source attribution is limited. No module-specific finding was accepted from that preview; do not repeat the broad scan. After the clients restart, use REA’s retained-evidence summary/page views on a narrower asset set, or rely on source/tests for ordinary GEV changes. Sapphire’s plugin loader is available as Python source, so direct repository analysis is more appropriate than REA for its manifest flow. It scans immediate subdirectories under `plugins/` and `user/plugins/`, reads `plugin.json` capabilities, verifies signatures before loading code, and registers tool paths through `FunctionManager`; the checked `user/webui/plugins.json` config currently declares 45 plugins enabled and 52 tool modules, but that is configuration state, not proof of live registration. The live plugin-list endpoint requires login, so runtime enablement remains unverified. Corrected a stale plugin-loader comment that claimed a registration order inconsistent with the code. Five focused plugin-loader test files produced 90 passing tests; Pytest needed its dead-symlink cleanup hook disabled because Windows returned WinError 1463 after the test assertions completed.

## Continuation schedule and next tasks

2026-10-12 15:16 UTC refresh attempt: the runner acquired its lock and updated FIRMS (10.5 s) and storm footprints (70.8 s), then scoring exited at `live_impact.py:35` with `numpy._core._exceptions._ArrayMemoryError`. Windows reported about 0.79 GB free virtual memory on an 18.8 GB RAM / 4 GB pagefile system. The runner reported `failed` and restored its prior outputs; active and UI summary hashes still match, generated at 14:10:11 UTC. Do not call this a fresh hazard output or start a duplicate job. Reassess memory/pagefile and rerun when adequate commit is available; the runner will re-fetch sources then. The model shown in the desktop UI is GPT-6 Sol Light. Browser access still has a saved-permission denial despite Settings showing `http://localhost:4173` as Always allow; changing models did not establish a permission change.

Memory diagnosis after failure: Windows commit was 22.7 GB against a 23.6 GB limit, with ~4.3 GB physical RAM free. C: has the only active page file (4 GB); D: has 146.9 GB free and an already saved 8–32 GB page-file setting, but no active `D:\pagefile.sys` or performance-counter entry in this boot. Microsoft documents that page-file configuration requires a restart to take effect. Attempting to increase D: initial size to 16 GB via `Set-CimInstance` returned Access denied, leaving the existing 8–32 GB setting intact. Await saved-work/restart choice before rebooting and potentially discarding open application state; after reboot, verify an active D: page file and rerun the locked hazard refresh.

Hourly chat continuation is ACTIVE: automation id `caregap-global-project-continuation`. PC/app must remain running. Notify only for verified meaningful changes, failures, completion or needed user input. Check existing processes and locks before starting work.

1. Continue country coverage work: review the staged Scotland GP candidate and its 759 duplicate candidates; identify a publicly reusable national Mexico source or obtain explicit reuse terms for CLUES; verify update date, bulk access, geometry and reuse rights for the China/Russia/Central Asia leads without treating missing records as care absence.
2. Review the sidecar source-summary fallbacks and close row-level source-file/licence/date/URL gaps; independently verify data reuse terms (including HRSA), then review deduplication conflicts and completeness before any broader activation or redistribution. Keep India and Brazil national baselines preserved.
3. Review the staged Italy HSP candidate and its 80 held global matches plus 39 ambiguous equipment joins; locate a current HSP/STS registry with suitable geometry/terms. Keep the 2,387 equipment-only points out of core and the 2022 candidate unactivated until review.
4. Refresh hazard feeds hourly using the tested runner when due and unlocked; check processes/locks first. Rebuild the research briefing after successful refresh. Decide whether `live-hazards-index.json` needs a new downstream consumer; the current UI and Nepal phone API do not read it. Lightning remains missing; do not invent worldwide point events from a regional density raster.
5. Recover missing earlier main Grok Bot history/cloud outputs. Available main cache holds only latest 200 entries; claims in remote reports are not independent verification. The latest OpenCode and Sapphire bot-board artifacts have been inspected, but their claims were checked against outputs rather than accepted uncritically.
6. Visual QA remains pending: user authorization is in place, but the saved Browser Use setting blocks reading the existing `http://localhost:4173` tab. Do not bypass the block through CDP, Puppeteer or another browser surface; retry only after the saved site permission changes. Meanwhile, keep validating the app and served layers through local tests/builds and HTTP data checks.
7. The integration plan's quake, cyclone/flood and FIRMS exposure paths now have working research pipelines. The two-day public road-camera matcher is implemented at `D:\Tools\repos\sapphire\user\caregap-research\route_camera_match.py`; 21 focused tests pass and an independent review found no blocker. The 13-pack source URL reference is in `public_road_camera_catalogs.json`. The matcher requires a saved route, camera records carrying per-record `catalog_source_url`, and a facility GeoJSONL plus coverage metadata. The existing `/api/cctv/sources` response does not include source URLs or retrieval timestamps, so a saved input must add source URLs and include timestamps only when known; missing times remain unknown. The catalog URLs were read from local provider code and are reference endpoints, not live-availability checks. No real candidate list was run because no route/facility snapshots were supplied. The tool does not fetch camera images, emit alerts or infer route safety/status. Source license labels are not verified reuse permissions. Imagery QA and dam downstream flowpaths remain open.
8. The metadata-only road-camera design was approved, reviewed and implemented as specified in `D:\Tools\repos\gods-eye-view\docs\superpowers\specs\2026-10-12-caregap-public-road-camera-matching-design.md`. The design spec remains staged but uncommitted because this checkout has no Git author identity configured.

No external publication, pitches, messages to third parties, medical dispatch or guaranteed popularity is authorized by this implementation work alone. Outputs are research estimates for review.



Post-restart verification, 2026-10-12 15:37 UTC: reboot completed at 15:23:33 UTC. Free virtual memory recovered to ~11.6 GiB. D: pagefile is still configured 8192–32768 MB but absent from active Win32_PageFileUsage; C: 4096 MB is the only active pagefile. Therefore immediate pressure is relieved, permanent commit-limit expansion remains unresolved. God’s Eye Vite server restarted on 127.0.0.1:4173 (PID 13800). Locked hazard refresh succeeded in 87.0 s, generated 15:36:55Z with live USGS/NHC, FIRMS 15:35:39Z and storm footprints 15:36:15Z. Active and UI summary/GeoJSONL SHA-256 match. Research-only briefing rebuilt with ten records from 15:36:55Z. No national baseline changed. Next: investigate why D: paging is not activated, with administrator diagnostics; do not assume another reboot alone fixes it.

Permanent paging repair, 2026-10-12: administrator diagnostics confirmed D: is BitLocker-encrypted with auto-unlock, and Memory Management PagefileOnOsVolume=1 restricts paging to the OS volume. This explains the ignored D: page-file setting. Kept that restriction and encryption intact. Elevated Set-CimInstance successfully changed C:\pagefile.sys from 4096/4096 to 8192/8192 MB after verifying >9 GiB disk free. Prior settings saved in data/global/hazard/pagefile-before-repair.json; verified settings and active allocation saved in pagefile-repair-result.json. Active C: allocation remains 4096 MB until restart. Expected extra commit capacity is 4 GiB, with ~6.5 GiB C: disk reserve at measurement. Still pending: restart after user saves current work; verify active 8192 MB C: pagefile, higher commit limit, and successful refresh. Do not mark repair fully verified before those checks.

Follow-up: C: pagefile is now active at 8192 MB after the second restart; free virtual memory is ~19 GiB. C: free space is 16.33 GiB after verified relocation of TAKE-WITH-YOU, VS Code, Grok Bot, Downloads, .claudexor, .bun, CodeBuff, OpenMausBot, WisprFlow and Notion to D: with original-path junctions. Whole `alexandra` relocation was halted when pre-existing disabled symlinks caused verification failure; its source remains intact. Sapphire’s `functions/consciousness.py` executor now accepts the FunctionManager three-argument contract; a controlled REA-owned-pipe probe passed 21 focused tests, and a fresh Sapphire startup loaded the consciousness module with 17 tools. `functions/local_sessions.py` provides bounded read-only metadata discovery for the verified OpenCode (289), Sapphire (10) and Codex (63) stores; Grok Bot desktop remains unsupported pending schema evidence. REA native Windows PTY capture remains intentionally unavailable; the isolated owned-pipe companion passed cleanup and timeout checks. Ghidra opened REA’s native Windows helper (`rea-windows-x64.node`, SHA-256 c4fd9f...b6d5) for focused analysis. No browser permission bypass attempted.

Continuation update 2026-10-12 20:24 UTC: hourly global core refresh recovered and succeeded at `2026-10-12T20:23:22Z` after an earlier 19:28 run failed the runner's live USGS/NHC assertion and restored outputs. The successful run fetched live FIRMS at `20:20:27Z` and footprints at `20:21:27Z`; scoring took 125.8 seconds. Summary counts: 92,892 exposed, 19,775 at combined severity >=0.35, 25,000 overview features. It includes 1,573,781 core-profile facilities and 2,703,378 population cells. Active summary/GeoJSONL hashes match UI copies. Research briefing rebuilt with ten pending records from `20:23:22Z`. Lightning remains unscored. Sapphire's live session-discovery tool was invoked via FunctionManager and returned metadata for 289 OpenCode sessions, 10 Sapphire chats and 63 Codex threads; message bodies were not included. The live Sapphire server remained on 8073 with repaired consciousness tools executing in logs and no new dispatcher error.

Sapphire learning-loop repair, 2026-10-12: consciousness calibration tools previously kept predictions/outcomes in an in-memory class and paired independent lists positionally, so results disappeared after restarts and could score the wrong prediction. They now store through the existing disk-persistent self-model calibration log, link outcomes by prediction ID (or most recent unmatched task type for compatibility), reject duplicate/missing matches, and persist a SHA-256 fingerprint instead of raw task descriptions. The core self-model save now writes a temporary sibling file and atomically replaces the prior JSON. The tool now uses the self-model's configured abstention threshold. Focused persistence, tool-dispatch and session-discovery tests passed 22/22, including out-of-order outcomes, exact Brier score, reload, duplicate rejection, and absence of raw descriptions in persisted state. These code changes are not active in the long-running Sapphire process yet; app restart remains required. No identity/core-value fields or national baselines were modified.

Ghidra native Windows REA evidence was exported to `D:\Tools\rea-runtime\ghidra\native-process-evidence-focused.txt` from exact artifact SHA-256 `c4fd9f377e567bcf15ba3fec3e0b0ed965d82b765a2adcdac49e46f14524b6d5`. Focused recovered symbols include `createJob`, `spawnProcess`, `processCall`, `activeProcesses`, native imports `CreateProcessW`, `SetInformationJobObject`, `ResumeThread`, `QueryInformationJobObject`, `TerminateJobObject`, and dispatch strings `process_spawn`, `process_stdin_write`, `process_stdin_close`, `process_poll`, `process_alive`, `process_terminate`. The `createJob` pseudocode sets `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`, checks the returned policy for unexpected breakaway, and raises on mismatch. The `spawnProcess` pseudocode initializes and updates a Windows process-thread attribute list before creating the child and reports failure as `Create process atomically inside owned Job Object failed`. This static Ghidra evidence agrees with the exercised native owned-pipe and ConPTY bootstrap tests: timeout and forced owner death removed root/target/descendant processes; interactive input and 100x30 resize passed both Node and independent `mode.com CON` queries. REA's MCP PTY capture guard was not modified; integration needs owner/target PID settlement support.

Verified C: free space is 29.33 GiB (above 30 decimal GB) with the 8 GiB page file active. Verified user data relocations use junctions and per-copy checks; the link-heavy Alexandra `.agents` tree remains on C because Windows reports its symlink type disabled. Existing national baselines are preserved.

Scheduled task validation, 2026-10-12 23:29:51 UTC: hourly `CareGap-Hazard-Refresh` used the repaired canonical core runner and succeeded in 82.3 seconds. The summary records core profile, live USGS/NHC, FIRMS 23:28:41Z, storm footprints 23:29:16Z, 1,573,781 facilities, 95,484 exposed estimate records, 19,661 with severity >=0.35, and a 25,000-feature overview. Active-core summary and GeoJSONL match the UI copies; the ten-record pending review briefing was rebuilt from 23:29:51Z. Lightning remains unscored. C: currently has 28.37 GiB free with the 8 GiB page file active.

Scheduled-run verification, 2026-10-12 22:29:58 UTC: the corrected Windows hourly task invoked the canonical runner and succeeded in 90.1 s. It refreshed core-profile inputs with live USGS/NHC, FIRMS at 22:28:40Z and storm footprints at 22:29:16Z; active summary/GeoJSONL match UI copies by SHA-256. Counts: 95,506 exposed estimates, 19,661 at severity >=0.35, 25,000-feature overview. The ten-record pending research briefing was rebuilt from the new timestamp. Lightning remains unscored. Free C: space is 28.37 GiB (over 30 decimal GB); C: pagefile is 8 GiB.

2026-10-12 continuation follow-up: fixed the enabled `CareGap-Hazard-Refresh` scheduled task to call canonical `data/global/hazard/refresh_hazards.py` (core config, shared OS lock) with `http://127.0.0.1:4173`. The old scheduled BAT called a separate stale workspace copy with the default broad 5.31M profile; its 21:30Z output overwrote the UI summary/GeoJSONL as broad while the verified `active-core` stayed at 20:23Z. Preserved the displaced broad UI files at `hazard/refresh-backups/manual-ui-broad-20261012`, then restored the two UI files atomically from active-core and verified SHA equality. After the task was corrected, a canonical due refresh succeeded at `2026-10-12T22:08:01Z`: core 1,573,781 facilities; USGS/NHC live; FIRMS `22:06:40Z`; storm footprints `22:07:16Z`; 95,506 exposed estimate records, 19,661 combined severity >=0.35, 25,000-feature overview. Active-core summary and GeoJSONL match UI copies. Ten pending research-only briefing records rebuilt from the new timestamp. Lightning remains unscored. The root-level broad summary is retained as a separate data artifact; it is not the active-core UI source.

2026-10-12 scheduled-runner reconciliation: inspected the enabled Windows task `CareGap-Hazard-Refresh`. Its batch had been calling the separate stale copy `C:\Users\jasde\Documents\Codex\2026-10-12\w\work\hazard-refresh\refresh_hazards.py` without the core config, so it scored the broad 5.31M facility profile and overwrote the UI-copy summary/GeoJSONL, while leaving `active-core` at 20:23:22Z. The task's last run log and SHA checks establish the mismatch. The batch now calls the canonical repository runner with its configured core profile, local GEV address `127.0.0.1:4173`, shared OS lock, live-input assertions, and atomic restore/publish behavior. The broad-profile UI files displaced by the old task were preserved under `data/global/hazard/refresh-backups/manual-ui-broad-20261012`; the UI summary and GeoJSONL were restored atomically from `active-core` and SHA-verified. The unrelated root-level broad summary remains as a historical artifact. The next scheduled-run test is due at the task's normal hourly boundary; do not start a second copy before then.


Scheduled refresh verification, 2026-10-13 00:29:28 UTC: CareGap-Hazard-Refresh ran at 00:28:32Z and exited 0 in 57.0 seconds. Canonical core profile used 1,573,781 facilities; USGS and NHC were marked live, FIRMS timestamp 00:28:35Z, storm footprint timestamp 00:29:06Z. Output reports 14,015 exposed estimates (13,778 severity >=0.35) and 14,015 overview features. Active-core summary and GeoJSONL SHA-256 match the GEV-served copies. Rebuilt the ten-record research-only briefing from the 00:29:28Z summary. Lightning remains unscored. National baselines unchanged; next scheduled refresh 01:28 local. The lower exposure count versus earlier refreshes reflects the current fetched event set and is not evidence of facility operation or actual impact.


Scheduled refresh verification, 2026-10-13 01:29:22 UTC: CareGap-Hazard-Refresh ran at 01:28:32Z and exited 0 in 51.1 seconds. Canonical core profile used 1,573,781 facilities; USGS/NHC were live, FIRMS timestamp 01:28:35Z and storm footprint timestamp 01:29:01Z. Output reports 10,065 exposure estimates (9,828 severity >=0.35). Active-core summary and GeoJSONL match the GEV-served files by SHA-256. Rebuilt ten pending research-only briefing records from the new summary. Lightning remains unscored; national baselines unchanged. No separate refresh was started.


Scheduled refresh verification, 2026-10-13 02:29:59 UTC: CareGap-Hazard-Refresh ran at 02:28:33Z and exited 0 in 88.8 seconds. Core profile used 1,573,781 facilities; USGS/NHC live, FIRMS timestamp 02:28:36Z, storm footprints 02:29:25Z. It reports 10,064 exposure estimates (9,828 severity >=0.35). Active-core summary/GeoJSONL match the GEV-served copies by SHA-256. Rebuilt ten pending research-only briefing records from this output. Lightning remains unscored; national baselines unchanged.


Scheduled refresh verification, 2026-10-13 03:29:45 UTC: CareGap-Hazard-Refresh ran at 03:28:32Z and exited 0 in 74.6 seconds. Core profile used 1,573,781 facilities; USGS/NHC live, FIRMS timestamp 03:28:35Z, storm footprints 03:29:20Z. It reports 9,839 exposure estimates (9,603 severity >=0.35). Active-core summary/GeoJSONL match GEV-served copies by SHA-256. Rebuilt ten pending research-only briefing records. Lightning remains unscored; national baselines unchanged; no duplicate refresh launched.


Scheduled refresh verification, 2026-10-13 04:29:49 UTC: CareGap-Hazard-Refresh ran at 04:28:32Z and exited 0 in 78.6 seconds. Core profile used 1,573,781 facilities; USGS/NHC live, FIRMS timestamp 04:28:35Z, storm footprints 04:29:26Z. Output is 9,839 exposure estimates (9,603 severity >=0.35). Active-core summary and GeoJSONL match the GEV-served copies by SHA-256. Rebuilt the ten-record research-only briefing. Lightning remains unscored; national baselines unchanged.


Scheduled refresh verification, 2026-10-13 05:29:25 UTC: CareGap-Hazard-Refresh ran at 05:28:32Z and exited 0 in 54.6 seconds. Core profile used 1,573,781 facilities; USGS/NHC live, FIRMS timestamp 05:28:35Z, storm footprints 05:29:03Z. It reports 9,838 exposure estimates (9,603 severity >=0.35). Active-core summary/GeoJSONL match the GEV-served copies by SHA-256. Rebuilt ten pending research-only briefing records. Lightning remains unscored; national baselines unchanged.


Scheduled refresh verification, 2026-10-13 06:29:32 UTC: CareGap-Hazard-Refresh ran at 06:28:32Z and exited 0 in 61.4 seconds. Core profile used 1,573,781 facilities; USGS/NHC live, FIRMS timestamp 06:28:35Z, storm footprints 06:29:08Z. Output is 9,534 exposure estimates (9,300 severity >=0.35). Active-core summary/GeoJSONL match the GEV-served copies by SHA-256. Rebuilt ten pending research-only briefing records. Lightning remains unscored; national baselines unchanged.


Design update, 2026-10-13: user approved an all-layer performance and CareGap visual modernization scope. Drafted docs/superpowers/specs/2026-10-13-gods-eye-all-layer-performance-and-caregap-visuals-design.md; it records the full layer-registry benchmark, same-machine p95 all-layer improvement criterion, render-governor and data-provenance constraints, and CareGap symbol refresh. Spec self-review found no TODO/TBD placeholders. User approved the written spec on 2026-10-13; implementation is underway. Repository has no configured Git author identity, so the design file remains uncommitted rather than assigning a fabricated author. Browser visual/frame capture remains blocked by saved site permission.


God's Eye performance/visual implementation update, 2026-10-13: The user approved and asked to proceed from the all-layer benchmark/CareGap visual spec. Source-only reverse engineering was appropriate; no Ghidra scan was needed. In src/data/localGeojsonCore.js, the 450 ms local-infrastructure visibility walk now reuses the camera-selected stem/label cohort instead of scanning every record each pass; evicted entity records hide on a fresh LOD selection. A 6,000-feature fixture asserts recurring walk work stays below one quarter of total records, and LOD/lifecycle behavior remains covered. CareGap detail-LOD markers now use distinct cached SVG glyphs by source class (facility, access gap, population, travel time, dam-flow context, network context, modeled hazard); global overview points remain batched. Loading UI now has two composited orbital rings and a moving node, with live status semantics and a prefers-reduced-motion fallback. Added dev-only window.__godsEyeView.sampleLayerPerformance({durationMs:5000}); it samples the currently selected layer state without toggling layers and returns FPS, median/p95 frame interval, layer counts/status, render-governor holds, viewport and heap when supported. Focused layer/LOD/glyph/sampler suite passed 106/106; production build succeeded. Build still reports existing large JS chunks (>1.5 MB). The local Vite page and changed source/style modules returned HTTP 200, and an app preview was queued in Codex; visual appearance and real Windows all-layer FPS are NOT yet verified because saved browser inspection remains blocked. To capture a Windows all-layer sample when browser-console access is available: enable the desired layers in the normal UI, then call await window.__godsEyeView.sampleLayerPerformance({durationMs:5000}) in that app's DevTools console; repeat three times and save the returned snapshots. No new source data, national baselines or facility status claims were changed. Next: collect that matched all-on Windows baseline; optimize the measured top hot paths; visually review the CareGap glyphs and loading orb; continue source/provenance and cross-layer suitability review before any CareGap analytical integration.

Global CareGap coverage audit and refresh recovery, 2026-10-13: verified from bundled files and summary metadata. The global Overture overview is 38,238 sampled broad health POIs from 5,202,717 source rows, 230 country codes represented (3 points lack a country code), from a source catalog listing 238 countries. Sample counts: US 6,158, Canada 1,347, Mexico 1,183, Brazil 3,204, Argentina 876, Chile 289, Colombia 428, Peru 391, Italy 469. Within 100 km of the major-city reference points, it has NYC 32, Austin 32, Sao Paulo 33, Rome 30 and London 45. This is a sampled broad POI layer, not a complete facility registry. The population-weighted access-gap layer has 33,551 modeled cells across 130 codes and is intentionally sparse in well-served areas: US 4, Canada 0, Mexico 45, Brazil 1, Italy 1. Travel-time gaps have 33,553 cells across 114 codes and are also not a facility inventory; counts include Mexico 5, Brazil 3, Colombia 33, Peru 10. The bundled health-facility points layer is Nepal-only (7,301 NPL records); the regional gap layer contains selected Nepal/SSA coverage (23,036 rows, 16 codes). The latest global hazard overlay is a dynamic exposure subset, not all facilities or confirmed damage. Updated layer names and summary text to distinguish these scopes, expose sampled-vs-source counts, and show the Overture overview's represented code count. Access-gap point colors now follow the documented modeled access bands (served/limited/gap/desert); no operation/status is inferred. The current Overture geojsonl stayed byte-identical; only coverage metadata was added to its summary, and the build script now writes both data and UI summary copies.

The scheduled 08:28 UK hazard run was interrupted (log shows Ctrl+C; Task Scheduler result 3221225786). No refresh process remained and the OS file lock was not held, so one canonical retry ran at 08:07:37Z via the existing GEV server and succeeded at 08:09:00Z after 86.0 seconds. Fresh inputs: USGS/NHC live, FIRMS 08:07:40Z, storm footprints 08:08:26Z. Core profile: 1,573,781 facilities; 9,532 exposure records (9,300 severity >=0.35). Active-core summary and GeoJSONL match the GEV-served copies by SHA-256; the ten-record research briefing was rebuilt. Lightning remains unscored. National baselines unchanged.

CareGap coverage and cross-layer audit, 2026-10-13: inspected actual GeoJSONL rows, summary files and the registered layer sources. The corrected Overture toggle/panel now reads Global health POI overview (sampled); its summary separately reports the 38,238 displayed points, 5,202,717 broad source POIs, 230 represented country codes, 3 rows without country codes and 238 source-catalog countries. Sampled rows include US 6,158, Canada 1,347, Mexico 1,183, Brazil 3,204, Argentina 876, Chile 289, Colombia 428, Peru 391, Italy 469; approximate 100-km counts around NYC/Austin/Sao Paulo/Rome/London are 32/32/33/30/45. The file is one best-confidence POI per about 0.3-degree cell; broad categories and uneven source quality mean it is not a complete/official facility registry.

The separate global population-gap layer contains 33,551 modeled gap/desert cells in 130 country codes (US 4, Canada 0, Mexico 45, Brazil 1, Italy 1); travel-time layer contains 33,553 cells across 114 codes (US/Canada/Italy no rows; Mexico 5, Brazil 3, Colombia 33, Peru 10). These are access-gap/ travel-time results, not a clinic inventory; absence of a gap cell means only that the model did not publish a gap there. The regional access-gap layer has 23,036 rows across 16 codes; local health-facility points contain 7,301 Nepal records only. The hazard layer is also not a full inventory: latest verified 08:09Z output has 9,532 modeled exposure records across 18 codes, 1,365 Italy, 5,315 US, 1,111 Mexico and 61 Brazil; active events drive its sparse map.

The 5,894,001-row consolidated broad Parquet includes 237 country codes but row-level source/date/licence review is incomplete; do not simply publish all rows. The scorer's exact documented core category filter independently returns 1,573,781 records across 233 ISO2 codes. That is model input, not a currently wired full-detail facility map. Preserve national baselines and the current Overture/gap layers until a provenance-checked zoom/detail design is ready. Camera coverage is source-limited; CCTV is a view of a particular feed, ALPR metadata is US/Canada-focused, satellite orbital layers do not mean ground imagery, and regional weather/lightning products are not worldwide. Existing quake/fire/storm feeds support modeled exposure screening only with their timestamps/footprint caveats; cameras and imagery are human-review context, never proof of road safety or facility status. The cross-layer audit identified these boundaries; no extra feeds or external scans were run.

Implementation update: layer-switch labels and the CareGap summary now distinguish Nepal-only facilities, regional gap cells, global sampled POIs, population/travel-time gap models and modeled hazard exposure. Overture summary metadata includes the number of represented codes and is synchronized between data/global and the UI copy; the source builder preserves that field. Gap markers take the documented access-band palette, while facility/POI classes keep separate glyphs. The global summary panel now shows full hazard generated_at and source timestamps/profile, with lightning explicitly unscored. No national baseline changed. Remaining: confirm visuals in the user browser, capture three matched Windows all-layer/motion samples via the dev-only sampler, inspect whether a zoomed, provenance-checked general/acute-care detail layer can safely extend full facility coverage, then optimize measured bottlenecks.

Continuation, live hazard recovery, NASA imagery and AI handoff — 2026-10-13 08:57 UTC

- Scheduled task `CareGap-Hazard-Refresh` started at 09:28:33 BST and was interrupted (`LastTaskResult=3221225786`; the log ends with `^C`). Checked Python processes and the canonical OS lock; no worker remained and the lock was free. The one canonical retry began at 08:29:34Z using `http://127.0.0.1:4173`, `--threads 2`, core profile, and succeeded at `08:31:43Z` after 136.3 s. Inputs: live USGS/NHC; FIRMS timestamp 08:29:38Z; storm-footprint mtime 08:30:34Z. Core facilities: 1,573,781. Summary counts: 9,532 modeled exposure records; 9,300 severity >=0.35; 9,241 storm/flood-inside records; 616 quake-radius records; no fire 25-km records. Lightning remains not used. Active-core and UI summary/GeoJSONL SHA-256 match. Rebuilt `alerts/caregap-research-briefing.json`: ten records, `research_only`, all pending, input generated_at 08:31:43Z. Next scheduled task time 10:28:31 BST. Check process and OS lock before the next attempt; don't start a duplicate.
- Current Windows memory/disk observation: `C:\pagefile.sys` allocated 8,192 MB, current use 1,493 MB, peak 1,595 MB; C: free 28.11 GiB (~30.2 decimal GB). This supersedes older pending-restart notes above, which are preserved as history.
- Audited the open GEV page with CUA. A settled screenshot showed the satellite basemap rendering around Austin; the earlier flat-looking image did not persist. “SYNCING ROAD NETWORK” and “LOADING FRAMES 0/0” were hidden accessibility text, not visible chips in the screenshot. The current fragment had the CareGap layers enabled. Recent Imagery is off in the original page state.
- Verified NASA Earthdata GIBS `MODIS_Combined_Flood_1-Day` in current WMTS capabilities, including 250-m MODIS Terra+Aqua product date through 2026-10-13 and `GoogleMapsCompatible_Level9`. A level-9 Austin tile returned HTTP 200 `image/png` (934 bytes); the WVS snapshot returned HTTP 200, `Data-Present:false`, `Acquisition-Time:2026-10-13` for the requested Austin box. `Data-Present:false` is scoped to that product/date/box and is not proof of dry land or facility operation. NASA LANCE states that cloud shadows can create 1-day false positives and directs comparison with contemporaneous true-colour imagery. GIBS colormap says transparent pixels can represent either No Water or NoData; the rendered layer cannot distinguish those two states. Sources: https://lance.modaps.eosdis.nasa.gov/flood/ and https://gibs.earthdata.nasa.gov/colormaps/v1.3/output/MODIS_Flood.html.
- App `.env` contains nonempty `FIRMS_MAP_KEY` and a Cesium token; no value was printed or copied. `NASA_API_KEY` is absent from that file and current process environment. FIRMS MAP_KEY is distinct from the general NASA developer API key; the tested GIBS tiles/snapshots needed no NASA API key.
- Added an optional Recent Imagery flood source, disabled by default, with daily date candidates, GIBS level-9 URL, a clear classification label/legend, product source URL, date-only readout and caveats. Source toggles persist through the layer-state option codec. In CUA, verified the “SATELLITE FLOOD · 250 m” checkbox and its off/on state, then restored the page to its exact original URL and layer selection. No facility status was inferred; no facility baseline changed. Files: `src/layers/recentImagery/model.js`, `catalog.js`, `index.js`, `src/ui/recentImagery.js`, `src/data/layerState.js`, and matching tests/QA expectation.
- Focused `node --test` across Recent Imagery model/catalog/lifecycle/UI and layer-state tests passed 144/144. `npm run build` succeeded in 55.86 s; existing minified chunks larger than 1.5 MB still warn. The updated four-file app has not had a Windows all-layer p95/frame benchmark; the dev sampler remains available but console access is still unavailable through the current CUA surface. Do not claim a measured FPS improvement.
- Created `docs/CAREGAP-AI-HANDOFF.md` to orient other AIs, index durable sources and record the current state without duplicating the full append-only ledger. The handoff notes that voice/Grokbot history not present in saved files remains unrecovered; it does not claim a complete transcript.
- Next: (1) collect three matched Windows all-layer/motion samples and optimize only measured hot paths; (2) continue country registry and row-level provenance/license review, keeping candidate merges staged and India/Brazil baselines unchanged; (3) continue camera/source freshness and imagery QA; (4) build/validate a real lightning event source before scoring; (5) verify current Sapphire runtime after any needed restart; (6) continue the scheduled hazard refresh only when due and unlocked. Facility status stays unknown absent explicit current provider evidence.

Official country-source follow-up — 2026-10-13 09:01 UTC (read-only)

- Mexico CLUES: the official GOBI archive page displays monthly CLUES releases January–August 2026 and earlier years (https://gobi.salud.gob.mx/Bases_Clues.html). The 2025 Diario Oficial guidelines define the official CLUES catalogue and its governed update/application process (https://dof.gob.mx/nota_detalle_popup.php?codigo=5761090). The pages do not establish a public redistribution license for the listed downloads. Public archive visibility/consultation is not proof of reusable bulk rights. The previously retrieved Hidalgo workbook remains state-only; SIS is not assumed to be a complete national CLUES export.
- Mexico DENUE: INEGI's Terms of Free Use permit copying, publishing, adapting, extracting, and commercial reuse with attribution and disclosure of transformations (https://www.inegi.org.mx/inegi/terminos.html). DENUE is an economic-establishment directory, not the official complete health-facility registry. The official DENUE map and specific CSV download metadata page timed out during this review (https://www.inegi.org.mx/app/mapa/denue/Default.aspx; https://en.www.inegi.org.mx/app/descarga/ficha.html?ag=0&f=csv&tit=2027455); do not claim a current file, exact category scope or row-level coordinates until verified. Source notes flag rural-scope limitations; review metadata before staging.
- China: the Beijing Municipal Health Commission hospital table page reports 15,191 rows, annual update, last updated 2024-11-20, XLSX/CSV, and only organization name in metadata, with no geographic range (https://data.beijing.gov.cn/publish/bjdata/zyml/wnkfsj/5652.htm). Beijing portal terms allow free, non-exclusive reuse with attribution to the Beijing Public Data Open Platform, but registration is required to obtain data; this is a city-level names list, not a national geocoded layer. The national NHC lookup remains query-only; no national bulk export was verified.
- Russia: the Ministry FRMO page, updated 2025-11-14, describes a national register of medical/pharmaceutical organizations and structural units with profiles and territorial location, but offers no public bulk or coordinate download and no reuse license was found (https://minzdrav.gov.ru/special/ministry/web-site/informatsionnye-sistemy-minzdrava-rossii/katalog-podsistem-egisz/federalnyy-reestr-meditsinskih-organizatsiy). Treat as a registry-existence lead only.
- Central Asia: Kazakhstan Ashyq Data surfaces regional organization spreadsheets (reported 2025-02-20); address-only, dated, and license-unclear (https://ashyq.data.gov.kz/dataset/magda-ds-9d26ef07-e415-4db5-8742-ec4eb9498f74). The separate eGov medical-organizations dataset page reports stale freshness metadata and requires an API key (https://data.egov.kz/datasets/view?index=medical_organizations). Kyrgyz official statistics show aggregate counts for 2012–2016 under CC BY-NC-SA 4.0; no facility rows/geometry (https://www.stat.gov.kg/kg/opendata/category/251/). Uzbekistan's surfaced private register is old and has no verified geometry/reuse terms (https://olddata.gov.uz/ru/datasets/3484). Tajikistan's 2024 health digest is aggregate statistics, and no facility-level geocoded Turkmen source was verified.
- No candidate files were fetched, geocoded, normalized, or activated in this source check. Do not change current country ratings or any national baseline. Next: resolve the exact applicable CLUES bulk/reuse conditions; check the current DENUE resource metadata and file; keep Beijing/Russia/Kazakhstan/Central Asia leads staged until geometry, vintage and reuse terms are verified.

Facility-status source audit — 2026-10-13 (read-only)

- No active or staged registry record supplies a current, explicit per-facility closure/operational-status field that is suitable for live availability display.
- Active Overture sample properties inspected: `name`, `category`, `confidence`, `iso2`, `cell_count`, `source`; no typed status. Raw text such as “Closed” in a name must not be parsed as status; the existing Overture source review documents category noise, duplicate/closed POIs.
- Staged Italy HSP/equipment join records `facility_status: unknown`, `available_beds: null`; activity source year 2022 and equipment-coordinate snapshot 2026-10-10. Candidate is `STAGED_NOT_ACTIVATED`.
- Staged Scotland GP records also keep status unknown; source date 2026-07-01, retrieval 2026-10-12, and published patient-list size do not establish current operation or capacity. Candidate is staged.
- The consolidated sidecar audit still has incomplete per-record source_date (474,674 missing) and no dedicated source_url/download_url fields. This reinforces that the global candidate does not support a live availability indicator.
- Current safe state: do not mark sites open/closed from these records, camera images, satellite imagery or nearby hazards. A future source integration needs an explicit authority-reported per-record status, source URL, observed/updated date, and a documented freshness window; otherwise retain `unknown`.

NASA flood satellite expansion and status-field review — 2026-10-13 09:16 UTC

- Extended the optional Recent Imagery flood group to include both LANCE/GIBS `MODIS_Combined_Flood_1-Day` and `VIIRS_Combined_Flood_1-Day`, sharing the NASA class legend and no-data caveats. Official LANCE describes the products as global, daily, near-real-time, about 250 m; VIIRS was released in 2025 as the MODIS successor as Terra/Aqua are expected to retire in 2026–27. Source: https://lance.modaps.eosdis.nasa.gov/flood/.
- Rechecked current GIBS WMTS capabilities: MODIS flood default date 2026-10-13 and VIIRS flood default date 2026-10-12, both `GoogleMapsCompatible_Level9`. One sample tile per source returned HTTP 200 `image/png`; the VIIRS sample was a 2026-10-12 Austin tile (37,159 bytes). The earlier WVS check for Austin/MODIS/2026-10-13 returned `Data-Present:false`; no classified pixels for that query, not proof of dry land or facility condition.
- Flood group remains off by default in Recent Imagery. UI explains transparent No Water/NoData ambiguity and NASA's cloud-shadow false-positive warning; source provider URL and product date are shown. Toggle was verified through CUA; the page was restored to its original URL and CareGap layer selection.
- After adding both products, focused Recent Imagery/layer-state/UI tests passed 144/144. Production build succeeded in 17.34 s; the pre-existing >1.5 MB chunk warning remains. No facility, operation, capacity or national-baseline fields changed.
- Active/staged registry status audit found no typed current closure/open field suitable for dynamic medical availability. Overture sample has no status property; Italy and Scotland staged rows say `unknown`. Status remains unknown unless a future source provides an explicit record-level status, source and timestamp under a verified freshness rule.
- Remaining priority: obtain and validate explicit current status feeds before displaying availability; continue registry provenance/licence work, run the due locked hazard refresh (next 10:28 BST), collect three matched Windows all-layer/motion samples, and implement/validate a real global lightning event source. Keep source-derived satellite/hazard context separate from operational status.

Cross-platform performance and data-tool interoperability update - 2026-10-13 10:12 UTC

- Official Apple guidance emphasizes actual-device memory profiling and notes iOS/iPadOS limits vary; there is no single safe memory ceiling for all devices. Safari/WebKit needs Safari Web Inspector/device validation; iOS Safari and macOS Safari are not interchangeable. Sources: https://developer.apple.com/documentation/xcode/identifying-high-memory-use-with-jetsam-event-reports, https://developer.apple.com/documentation/xcode/improving-your-app-s-performance/, https://developer.apple.com/documentation/webkit/optimizing-your-website-for-safari.
- Cesium's official API docs explain `cacheBytes` and `maximumCacheOverflowBytes` as GPU tile-cache budgets; memory pressure can adjust tile screen-space error. The app currently configures 1,536 MiB + 1,024 MiB for both Google 3D routes in `src/maps/google3d.js`. This is an allowed budget, not measured allocation or a proven startup cause; reducing it may increase tile eviction/detail loss and needs device measurement before changing defaults. Source: https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html.
- Source inspection found selected/default layer restoration fans out registry work through one `Promise.allSettled` in `src/data/layerStateCoordinator.js`. Multiple large enabled layers can overlap fetch/parse/primitive creation. This is a measured-benchmark candidate; no behavior changed yet because concurrency caps can trade memory for startup time and affect cancellation/interleaving.
- The five Sapphire CLI modes are Amass, SpiderFoot, Shodan certificate-only, Masscan historical corpus, and Nmap historical corpus. There is still no scheduler or God's Eye map bridge. The reports have no validated facility coordinates, so spatially attaching them would be speculative. Corrected Shodan routing so explicit `--asn` adds separate public RIR autnum metadata; certificate rows still have null ports/products. Added a synthetic test and README clarifications. Sapphire public-data tool tests pass 18/18; no live API request or active network probe was run.
- The existing global PeeringDB context layer is a separate city-aggregate source, not a facility network scan. Its panel previously hardcoded date `-`, source, and license. `data/global/build_netctx.py` now derives `source_snapshot_at` from the PeeringDB dump's embedded `meta.generated`, and exports source/license/join-grain/disclaimer metadata. The verified dump timestamps are 2026-10-11T20:30:26.307033Z (facilities) and 2026-10-11T20:29:26.177232Z (exchanges). Re-running the builder left `network-context-global.geojsonl` byte-identical (SHA-256 unchanged); refreshed global and UI summary copies match exactly. `caregapPanel.js` now reads this actual metadata instead of hardcoded values. Focused CareGap panel tests pass 8/8.
- The user-approved Windows app performance benchmark and direct visual inspection remain blocked by the saved browser permission for `http://localhost:4173`; no alternate browser/CDP path was used. No live frame-time or Safari/iOS measurement and no performance gain is claimed. Next: implement/validate a bounded non-spatial report import contract for five-tool outputs; capture cross-platform performance only on authorized actual targets; continue candidate-source/license audits and the hourly hazard job. Existing national baselines remain unchanged; lightning remains unscored.

Five-tool report bridge and recurring automation update - 2026-10-13 10:18 UTC

- Added `scripts/import_public_tool_report.py` and a metadata-only section in the CareGap panel. It accepts exactly the five known modes, rejects reports unless `active_scans:false`, omits row-level domains/IPs and raw evidence URLs, and stores per-tool status, counts, provider hosts, source-fetch/cache state and times when present, observed-date range, corpus date/license, limitations and issue count. It labels reports non-spatial and never creates map features or facility links. Bridge tests pass 4/4; panel tests pass 9/9.
- Imported the newest saved report already available for each mode (no new live query): Amass 223/PARTIAL, SpiderFoot 223/PARTIAL, Shodan 222/PARTIAL, Masscan 72/COMPLETE and Nmap 17/COMPLETE. Amass/SpiderFoot/Shodan reports were generated 2026-10-12 around 12:34-12:35Z; earlier evidence lacks `fetched_at`, so the panel shows cache state without inventing a fetch time. Masscan/Nmap corpus date is 2020-08; COMPLETE applies only to each supplied corpus query, not current internet coverage. The tools now attach `fetched_at` to future cache/network evidence. Sapphire tests pass 18/18. No live API request or active network probe ran during this import.
- Updated the active hourly heartbeat to check report freshness and use the local bridge, refresh published CT/RDAP only when its cache TTL is due, keep static baseline files distinct from dynamic overlays, continue satellite/camera/cross-layer work under their evidence and metadata-only constraints, and resume locally when the PC is available. Existing hourly cadence and quiet-when-unchanged behavior are preserved.
- Rebuilt production after bridge/UI changes; `npm run build` succeeds in 19.41 s and bundles the public-tool summary asset. Existing >1.5 MB chunk warning remains. The full GEV suite was not rerun this turn; focused bridge/panel tests and build passed. Imports and tests did not alter national baselines or network-context GeoJSONL (pre/post SHA-256 identical); global and UI summary copies match.
- Parallel GPT-6 Luna research/reviews confirm cross-platform performance needs actual Safari/iOS, macOS and Windows device measurements; Apple publishes no universal safe memory cap. The 2.5 GiB configured Cesium tile-cache allowance and restoration fan-out remain candidates, not proven causes; no default changed. Static snapshots, dynamic feeds and camera catalogues must remain clearly distinguished by date, geometry and meaning.
- Direct app/browser visual QA remains blocked by the saved permission for `http://localhost:4173`. No alternate surface was used. The project remains active/incomplete; no performance, universal compatibility or live facility-status claim is made. Next: review the bridge independently, run full GEV tests outside the due hazard refresh, inspect the live panel only after that exact saved permission changes, and continue source/licence and all-layer device audits.

Independent bridge review and data-meaning corrections - 2026-10-13 10:28 UTC

- Two independent read-only GPT-6 Luna reviewers inspected the bridge and app source. Their actionable findings were fixed: (1) expose PeeringDB city-aggregate grain and its no-facility-connectivity caveat in both the panel and clicked-feature popup; (2) field-specific source/evidence/license/limitation sanitization so arbitrary report input cannot put seed domains, IPs, credentials, or untrusted strings in the bundled summary; (3) CT certificate `not_before` is now `certificate_valid_from`, not `observed_at`, including migration of older saved report rows; (4) Masscan reports port-histogram bin count separately from historical service observation count.
- Re-imported the latest saved result for all five tools. An explicit local check confirms all five report keys exist and the old `who.int` seed string is absent from the sanitized bundle. Current counts remain Amass 223, SpiderFoot 223, Shodan 222, Masscan 72 bins / 1,015 observations, and Nmap 17 historical observations. CT certificate dates are presented as validity starts; the 2020-08 snapshot is explicitly labelled for the corpus tools.
- Verification after corrections: Sapphire tests **18/18**; bridge importer tests **6/6**; CareGap panel/popup/render tests **11/11**; production build succeeds (**17.13 s**). The >1.5 MB bundle warning persists. Full GEV test suite has not yet been run because the scheduled hazard refresh has started.
- The hourly task started at 11:28:32 BST (10:28:32Z). A Python process created at that time is present, the scheduler has advanced to its next hourly slot, and the OS lock timestamp matches the run start; do not run another refresh. Wait for this scheduled run's completion, then verify source timestamps and hashes before recording its outcome.
- All previous national facility baselines remain untouched; the PeeringDB city-layer GeoJSONL remains byte-identical across its metadata update. Static registry baselines remain separate from timestamped live hazard/satellite and other dynamic feeds. Camera matching remains approved metadata-only. No visual performance benchmark was collected; saved browser permission is still the blocker.

Scheduled hazard refresh verification - 2026-10-13 10:29:30 UTC

- The existing hourly `CareGap-Hazard-Refresh` ran at 10:28:32Z and exited 0. It generated the core summary at 10:29:30Z for 1,573,781 facilities: 9,347 modeled exposure records, 9,116 at severity >=0.35, 9,057 storm/flood-inside, 616 quake-radius, and 0 fire within 25 km. USGS/NHC were live; FIRMS timestamp 10:28:35Z; GDACS footprint timestamp 10:29:05Z. Lightning is still not scored because the available nowCOAST feed is regional raster density, not global point events.
- Active-core and served-UI copies match by SHA-256: summary `2425432977edc5eb49e1cf91c781dfb0e506b5056b96327b86577dde49fb41fc`; GeoJSONL `3b1c3cb873ff73cba16be8bc28b88898ea97abeda31ea6842c5171c126ac6865`. The `people_at_risk_total` of 32,440,083 remains an exposure-weighted heuristic, not casualties or verified people in danger.
- Rebuilt `alerts/caregap-research-briefing.json` from that exact summary at 10:32:55Z: 10 records, `mode=research_only`, `verification_state=pending`; facility authority status is false for all records. It remains a research queue, not an operational alert.
- Confirmed the refresh process ended, Task Scheduler result is 0, and the OS lock can be acquired/released, so it is free. Next scheduled refresh is 12:28 BST. No duplicate run was started. Facility national baselines remain unchanged.

Full GEV verification after data-bridge fixes - 2026-10-13 10:45 UTC

- `npm test` completed with exit code 0 on the complete unit runner after the importer/panel/camera-context fixes. The separately serialized all-live overlay allocation probe passed **13/13 profiles**, including 5,000-observation detection and all registered shared-host cohorts; the wall-clock and allocation gates passed. The allocation phase took 201.45 seconds. No layer baseline or data changed during tests.
- Focused tests remain green: CareGap panel/popup/render **11/11**, bridge importer **6/6**, Sapphire public tools **18/18**. The latest production build passed after UI/source changes; bundle-size warning persists.
- Scheduled hazard refresh remains the latest output at 10:29:30Z; evidence and hash verification are in the preceding ledger entry. The hourly job is active for the next 12:28 BST run; no manual refresh is needed before then.
- Live visual inspection and an actual cross-browser all-layer FPS/memory comparison remain outstanding because the saved browser permission blocks the localhost app. Do not route around it. Static source/bundle review and full allocation gates do not substitute for device-level WebGL/iOS testing.

Peru RENIPRESS official source and staged candidate - 2026-10-13 11:02 UTC

- The Peru national SUSALUD RENIPRESS catalog reports a monthly official register of public, private and mixed health establishments, fields including `COD_IPRESS`, category, registry `ESTADO`, `NORTE`/`ESTE` coordinates, and September 2026 availability. The resource is `RENIPRESS_30-09-2026.csv`, 19,852,149 bytes, dated 2026-09-30. The catalog declares ODC-By 1.0; attribution and individual-content rights still need care. Source links and exact checksums are in `data/global/registries/raw/PER/SOURCE.md`.
- Downloaded the CSV and dictionary into `data/global/registries/raw/PER/`, SHA-256 CSV `89040c55e9c53398465975171fb348109fd11b787d238970161a243115070823`; dictionary `730f2fa2ac1510a6fd5f38471ed05b97cd0a8262f446e5f5f2dad7280b8e6bab`. Actual parser found 36,128 rows/unique codes. Staging normalization yielded 22,947 mapped candidate points; exclusions: 13,154 no coordinates, 20 missing identity, 7 outside the rough Peru bounds; no duplicate RENIPRESS codes. The mapped candidate contains 19,970 `authorized_in_registry`, 2,953 `not_authorized_in_registry`, and 24 `unknown_registry_state` records. In raw source, `ACTIVO` is 26,972; `CIERRE TEMPORAL DE PARTE` 29; a strict crosswalk leaves this label unmapped. No beds, opening hours, live operation, or availability is inferred.
- The 2021 SUSALUD regulation defines ACTIVO as authorization to provide services and closure/baja categories as not authorized; Resolution 033-2022-SUSALUD/S, published 2022-04-05, corrects/updates Articles 10, 18 and 19, including BAJA PROVISIONAL DE OFICIO. These remain dated registry-authorization states, not real-time operations. `facility_status` remains `unknown`; registry labels are separate. Sources: https://www.leyes.congreso.gob.pe/Documentos/2016_2021/Boletin_de_Normas_Legales/NL20210122.pdf and https://www.leyes.congreso.gob.pe/Documentos/2021_2026/Boletin_de_Normas_Legales/2022/NL20220405.pdf.
- Coordinate review found a material field-dictionary conflict: the dictionary text labels `LONGITUD_NORTE` as longitude and `LONGITUD_ESTE` as latitude, while the actual CSV fields `NORTE` values and April official preview rows align with latitude, and `ESTE` with longitude; the observed ranges also match Peru. The staged normalizer uses that observed mapping but records a blocker to confirm it with SUSALUD before activation. No third-party contact was made.
- Compared with the existing broad Overture Peru subset (38,129 rows from two sources), 20,296 candidate points have an Overture nearest point within 250 m and 5,756 of those nearest pairs also have the same normalized name. Direct RENIPRESS-code joining is unavailable because the baseline has no such code field. These are review counts only; no rows were removed or merged. Audit at `data/global/registries/staged/PER/RENIPRESS_2026-09/overlap-audit.json`.
- Candidate GeoJSONL and summary are under `data/global/registries/staged/PER/RENIPRESS_2026-09/`; state is `staged_candidate_needs_review_not_activated`. Normalizer and four synthetic tests are `data/global/registries/normalize_per_renipress.py` and `test_normalize_per_renipress.py` (4/4 passed). The existing national baseline files and global output were not changed.

South American registry expansion - 2026-10-13 11:15 UTC

- Chile's official DEIS `Establecimientos de Salud Vigentes` dataset is licensed CC0 in the national portal. Staged the 2026-09-10 CSV (portal metadata updated 2026-10-06) plus source dictionary. It has 5,782 unique establishment codes; 5,412 staged coordinates, 370 without valid coordinates. Its source-reported states include 5,354 habitual-operation entries and 428 `Cerrado`, but the snapshot date is not real time. The normalizer keeps these under `registry_state_*` and retains `facility_status: unknown`; service capacity/availability is not inferred. Baseline overlap: 22,238 existing broad Overture points for Chile; 4,007 staged candidates have a nearest Overture point within 250 m, 272 same normalized name. No merge or deduplication.
- Uruguay's official ASSE dataset has a 2026-09-29 monthly snapshot and Uruguay's DAG license. Staged 944 public ASSE units; CSV and GeoJSON OIDs and coordinates matched exactly. The source includes 35 SI/NO service-system declarations, which remain dated registry attributes, not real-time availability. It covers the ASSE public network only, not all public/private providers. Baseline overlap: 2,623 Overture points; 260 candidates within 250 m, 21 same normalized name. No merge or deduplication.
- Peru RENIPRESS, Chile DEIS and Uruguay ASSE now have raw source files, license/dictionary notes, normalizers and separate overlap summaries under `data/global/registries/`. Tests: Peru 4/4, Chile 4/4, Uruguay 3/3. All candidate summaries say not activated; all country baselines remain unchanged. Automation now checks these feeds at monthly/source-metadata cadence and stages only newer releases. See `caregap-global-facility-sources.md` and each raw `SOURCE.md` for source links and checksums.
- Candidate status fields are intentionally labelled registry states, not verified live facility operation. Chile's source date differs from portal update date; Peru has coordinate-axis/status-label review blockers; Uruguay is an ASSE-only subset. Do not present these staged records as current all-country coverage.

Official-source freshness automation and Chile catalog recheck - 2026-10-13 11:26 UTC

- Read-only audit found that the hourly Windows `CareGap-Hazard-Refresh` task covers only the hazard runner. Added `data/global/registries/check_source_metadata.py`, a bounded HTTPS allowlist monitor for the Overture STAC release and Peru, Chile, and Uruguay official catalogs. It records pinned/current metadata, catalog timestamps, licenses, and newer-version review actions; it never downloads registry rows, changes a baseline, or activates a candidate. The current machine-readable result is `data/global/registries/source-watch/latest.json`.
- Live source check at `2026-10-13T11:25:30Z` succeeded for all four catalogs. Overture remains `2026-09-23.1`; Peru RENIPRESS remains `2026-09-30`; Uruguay ASSE remains `2026-09-29`. Chile DEIS catalog now lists `establecimientos_20261006.csv`, modified `2026-10-07`, license `cc-zero`. The new URL was downloaded to a separate raw file and its SHA-256 exactly matches the prior 2026-09-10 CSV (`244426f9201ecfaa4f8dc964d3ee7479a65eef565c37b9ddf05d22cac31343a6`), so the publisher metadata/filename advanced but the data bytes did not. No redundant candidate was rebuilt, no source baseline changed, and the October file is retained with its exact source URL and hash in `data/global/registries/raw/CHL/SOURCE.md`.
- Registered a separate Windows `CareGap-Registry-Metadata-Check` task for the first day of each month at 09:00, `StartWhenAvailable`, network-required, current interactive user, with a five-minute limit and duplicate-run suppression. `schtasks /Query` confirms next run `2026-11-01 09:00`; the task has not run yet. The hourly hazard task remains distinct and unchanged.
- Validation: source watcher + Peru/Chile/Uruguay normalizer suites pass **16/16**; Sapphire five-tool suite passes **18/18**. The full God's Eye suite previously passed **npm test**, including 13/13 allocation profiles; no code in those paths changed. Static facility snapshots remain distinct from dynamic hazard feeds, daily imagery and provider-camera catalogs. CT/RDAP are TTL-cached public records; Nmap/Masscan remain historical 2020-08 corpora. The currently imported tool reports still have null source-fetch timestamps until a fresh report contains them; do not infer them from report/import time.
- Dynamic source limits remain: hourly hazard scoring uses pinned global facility/access inputs; a new registry or Overture source release only creates a review candidate and does not automatically replace those inputs. NASA imagery is source-date based/on-demand; cameras refresh their catalogs/frames by provider cadence, while the approved route matcher remains offline metadata-only and does not classify frames or claim route/facility status. Country completeness and current facility operation are not guaranteed by global map coverage.
- Scheduled hazard run at 12:28 BST (11:28 UTC) completed at `2026-10-13T11:29:27Z` in 55.3 s, exit 0. Source status: USGS/NHC live; FIRMS `11:28:36Z`; storm footprints `11:29:03Z`; 1,573,781 core-profile facilities, 9,447 modeled exposure records, 9,116 at severity >=0.35, 9,057 storm/flood-inside and 749 quake-radius; lightning remains unscored. Active/UI summary SHA-256 matches (`c34c92ec7e141179eab002d4abd68da9c585134dbf106f3805bc990343938d40`) and GeoJSONL matches (`7c7c5663898c38a48c3aaf4174c4035d4d7615d288fd02212bd4ed7ae6925c6b`). The ten-record briefing was rebuilt from this exact generated timestamp; all remain pending and non-authoritative. Process ended and the lock is free; next refresh is 13:28 BST.
- Next: keep Peru/Chile/Uruguay and Overture candidate generation gated on source/version review; integrate the source-watch metadata into the CareGap panel only with clear “catalog freshness, not data activation” wording; continue all-layer profiling. Actual Windows browser visual QA remains blocked by the saved localhost permission, and the next source-watch task is due Nov 1.

Five-tool cache-timestamp integration - 2026-10-13 11:32 UTC

- Ran Amass, SpiderFoot and Shodan in explicit offline mode against their existing `who.int` CT/RDAP cache, producing 223, 223 and 222 `PARTIAL` rows. No API request, DNS lookup, target connection or active scan occurred. The reports retain the actual cache fetch times (2026-10-12 07:19 BST) with TTL state `fresh`, rather than using generation/import time as a substitute.
- Imported the three sanitized summaries into the God's Eye panel bundle. The resulting summary contains all five modes, `active_scans=false` for every mode, zero missing `fetched_at` entries, and no raw hostnames/IPs. Masscan remains a 2020-08 historical corpus histogram (72 bins/1,015 observations); Nmap remains 17 historical observations from the same corpus. Only metadata was copied into the panel; nothing was geolocated or linked to a care facility.
- Verification: bridge tests **6/6** and Sapphire tool tests **18/18** pass. The detailed offline run is recorded in `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\VERIFICATION.md`. The five tool modes now have auditable source timing in the UI summary; historical modes remain correctly labeled as historical.

Source freshness panel and full regression - 2026-10-13 11:44 UTC

- The monthly source watcher now atomically writes both its durable audit at `data/global/registries/source-watch/latest.json` and a local-served copy at `src/data/local_data/hospitals/global/caregap-registry-source-watch.summary.json`. The CareGap panel displays the four publisher catalog states with check time and an explicit note that metadata checks do not refresh or activate facility data. It re-fetches local summaries every 15 minutes only while the page is visible; hiding the page skips polling and teardown clears the timer.
- The current watched state is Overture 2026-09-23.1, Peru 2026-09-30, Chile 2026-10-06 (catalog filename update, bytes identical to Sept 10), Uruguay 2026-09-29. All candidates and active national baselines remain unchanged. Local Vite HTTP checks returned 200 for both the transformed panel module and the served source-watch JSON. This is a data-path check, not visual confirmation.
- Validation after the panel integration: full `npm test` exited 0, including all **13/13** serialized all-live allocation profiles; production `npm run build` succeeded in **19.39 s** with 809 modules transformed. Existing >1.5 MB chunk warning remains. Source watcher/country registry suites pass **17/17**; CareGap panel/popup/marker tests pass **12/12**; Sapphire public-data tools pass **18/18**; report bridge tests pass **6/6**.
- Browser visual QA remains blocked by the saved localhost permission. The source summary is served and tested, but no screenshot or visual performance result is claimed. Next: use an authorized browser session to visually inspect the panel, collect three matched Windows all-layer/motion samples, and continue reviewing candidate sources and global coverage. The next hazard run is 13:28 BST; next monthly catalog check is Nov 1 at 09:00.

Brazil CNES official-catalog freshness and license review - 2026-10-13 12:12 UTC

- The Ministry of Health's current Portal de Dados Abertos do SUS lists the official CNES dataset (package id `40a0d093-b12f-44a4-bdc7-bae8eb54dd04`) as daily updated. Its CSV resource is `78b91d79-bb6d-43ad-bda5-f015e3575a84`, with a published resource modification date of 2026-10-13 and direct S3 ZIP URL recorded in the source-watch JSON. This is catalog metadata only; no archive rows were downloaded, normalized or staged. Existing 157,133-record Brazil baseline remains on the June 2025 source and is unchanged.
- The official dataset package reports `license_id=cc-by` / Creative Commons Attribution, while the same portal footer declares CC BY-ND 3.0. The watcher records both claims and sets `license_conflict=true`. The current archive schema/coordinate fields are not verified. The API Swagger's MIT license belongs to API software, not the dataset. Do not download, merge or redistribute derivatives until source schema/coordinates and dataset rights are resolved.
- Extended `check_source_metadata.py` to monitor Brazil's official CNES package page, parse its embedded Next.js metadata, and report the newer resource timestamp plus license conflict without downloading CSV rows. The monthly Windows task remains the same; its next scheduled run is November 1 at 09:00. The current check at `2026-10-13T12:12:03Z` succeeded across Overture, Peru, Chile, Uruguay and Brazil and refreshed both the durable source-watch JSON and local-served panel summary.
- Official source: https://dadosabertos.saude.gov.br/dataset/cnes-cadastro-nacional-de-estabelecimentos-de-saude. Resource/API reference: https://apidadosabertos.saude.gov.br/v1/#/CNES/get_cnes_estabelecimentos. The exact source metadata and conflicting license are preserved in `data/global/registries/source-watch/latest.json`.

Measured local-bulk LOD optimization and follow-up verification - 2026-10-13 12:20 UTC

- The approved performance work now includes an opt-in fixture benchmark at `scripts/qa-local-bulk-activation.mjs` and reports under `data/global/performance/`. It records JSONL parse/build, activation, first LOD, camera-move reselection, primitive/entity counts and Node heap estimates at 6k/25k/50k records. Reports state that the mock viewer does not measure GPU, browser FPS or real-device memory; the current report includes Node/platform, Git head and SHA-256 fingerprints for the measured code and benchmark.
- The same Windows/Node fixture run measured median selector-only cost against a full-sort reference at 6k/25k/50k: full sort 5.58/18.05/40.62 ms versus bounded top-K 2.71/7.92/19.53 ms (51.4%/56.1%/51.9% faster), with exact selected-ID equality. At 50k, the full fixture's median first LOD pass changed from 98.94 to 80.02 ms, camera-move reselection from 53.89 to 43.09 ms; activation stayed about 461-464 ms and heap delta about 100.3 MB. This is synthetic Node timing; it does not establish a GPU/FPS improvement or all-layer success. The earlier baseline report did not capture a source hash; the new paired selector comparison gives same-process full-sort vs top-K measurements with source hashes recorded.
- `selectInfraLod` now uses a bounded worst-first heap to retain the exact top K instead of sorting all unique candidates, preserving score, distance and ID tie order, duplicate-ID handling, incumbent behavior, in-view filtering and zoom budgets. The randomized deterministic reference test compares 12,000 candidates with duplicates/ties/occlusion across all three camera-height budgets. Focused local GeoJSON/LOD tests pass **73/73**; the full `npm test` passed earlier in this turn with **6,227 passed, 10 skipped**, and **13/13** serialized all-live allocation profiles. The current panel, Brazil watcher and local LOD focused suites pass **14/14**, **17/17**, and **87/87** respectively; Sapphire tool and bridge suites remain **18/18** and **6/6**.
- Production build passes after the current UI/data changes: 809 modules, 17.56 s; existing >1.5 MB bundle warning remains. The build fallback includes the Oct 13 Brazil catalog state and license conflict. The running Vite development app serves the live source-watch JSON at `/src/data/local_data/hospitals/global/caregap-registry-source-watch.summary.json`, which the panel now tries before the bundled fallback. A static preview/deployment still uses the build-time snapshot and must be rebuilt/redeployed for later metadata changes; the hourly/monthly local tasks do not publish externally.
- Browser visual QA and three-run hardware all-layer performance remain unverified due the saved localhost permission. The next scheduled hazard refresh is 13:28 BST; before it, check the task process and OS lock. Brazil remains metadata-only until the package/footer license conflict and current CSV schema/coordinates are resolved. The source-watch task runs monthly on Nov 1; no country baseline has changed.

CareGap hazard-popup provenance and Sapphire caveat fixes - 2026-10-13 12:32 UTC

- Hazard feature popups now display the actual matched hazard and event label, modeled severity and distance when present. Event attribution is tied to the per-record hazard type (USGS, NASA FIRMS, GDACS, or NOAA NHC); facility inventory provenance is explicitly absent from this feature, and operation/capacity/route safety remain unknown. Empty/malformed distance values no longer become a false 0 km.
- The Sapphire public-data panel previously truncated limitations after three entries, hiding Shodan's CERTIFICATE_ONLY warning. It now renders the full already-sanitized limitations list. Regression test verifies the warning that no port/product dataset was supplied and those fields remain null.
- Verification: CareGap panel/popup tests 18/18 passed; `git diff --check` passed (only pre-existing CRLF normalization warnings in unrelated dirty files). `npm run build` exited 0, 809 modules, 50.08 seconds; the existing >1.5 MB chunk warning persists. No national baseline was modified.
- Independent coverage audit: the active global POI layer is a coarse sampled overview, not full facility rows. Current summary says 230 represented country codes while direct sample scan counted 231 distinct iso2 values; reconcile that counter before presenting it as exact. Staged Peru, Chile and Uruguay official candidates remain unwired to the globe; zero sampled overview points in a country/city does not imply no mapped care. Italy/Rome also lacks a complete current validated national clinical layer. Brazil CNES is still metadata-only due CC-BY vs portal CC-BY-ND conflict and unverified archive schema/coordinates; Mexico CLUES reuse/scope remains unresolved. Existing national baselines remain unchanged.
- Static baselines, timestamped dynamic feeds and source-watch metadata continue as separate products; metadata freshness is not facility-data activation. Live browser visual QA and real-device all-layer FPS remain blocked/unverified; no such performance claim is made. A synthetic multi-layer warm-restore experiment is queued to run only after the currently active scheduled hazard refresh releases its lock.
- At ledger update time the 13:28 BST scheduled hazard refresh was still active; no duplicate/manual run was started. Next: verify scheduled output and active/UI summary plus GeoJSONL hashes, then allow the synthetic layer benchmark to proceed; continue country source/license resolution and browser QA when the authorized local browser path is available.

Scheduled hazard refresh and output verification - 2026-10-13 12:33 UTC

- The scheduled CareGap-Hazard-Refresh ran once at 2026-10-13 12:28:36Z and completed successfully at 12:31:28Z (LastTaskResult=0); no duplicate was started. It used live USGS/NHC, FIRMS snapshot 12:28:39Z, GDACS footprints 12:29:37Z; generated the core profile from 1,573,781 facilities. Output: 9,469 modeled exposures, 9,140 severity >=0.35, 9,081 storm/flood-inside, 749 quake-radius, 0 fire within 25 km. Lightning remains unscored. These are model exposure counts, not verified damage or closures.
- Active-core and UI summary files match by SHA-256; active-core and UI hazard GeoJSONL files also match. The updated summary is 2026-10-13T12:31:28Z. The existing lock file remains on disk by design, but the Python worker exited and the OS file lock was released; next scheduled run is 14:28:31 BST. A synthetic cached-restore benchmark is now clear to proceed.
- Correction to the preceding entry: its “scheduled refresh was still active at ledger update time” line was based on an earlier poll. The job actually finished at 12:31:28Z, before that ledger append. This entry records the verified result.

Overture sampled-country counter audit - 2026-10-13 12:34 UTC

- Resolved the apparent 230/231 country-count discrepancy without changing data. The shipped GeoJSONL has 38,238 rows, 230 distinct non-null ISO2 codes, and 3 rows with `iso2: null`; a set count that includes null reports 231. The summary's `overview_country_codes:230` and `overview_unknown_country_points:3` are correct. The generator's `XX` bucket represents unknown codes, and it is excluded from the known-country count. No baseline or data output changed.
- Separate source-coverage limitation remains: the displayed Overture layer is sampled, and official Peru/Chile/Uruguay registry candidates are staged but not wired to the map. Zero points in a sampled city or country still does not establish absence of care.

Counterbalanced multi-layer restore benchmark and full regression - 2026-10-13 12:46 UTC

- Added `scripts/qa-local-layer-restore.mjs` and the paired report `data/global/performance/local-layer-restore-20261013T123557Z.json`. Seven measured repetitions plus one warmup; deterministic seeded order covered all six permutations of 1/3/5 layers before repeating. Total candidates were fixed at 30,000 (30k/10k/6k per layer); all layers used the production bulk point-primitive path.
- Median cold activation was 293.33/270.07/310.48 ms for 1/3/5 layers; cached restore was 201.03/160.24/175.87 ms. Five-layer restore range was 138.73–244.02 ms, overlapping the one- and three-layer ranges. Every run restored exactly 30,000 points and expected layer IDs/counts; cold fetch happened once per layer and restore refetched zero times. Result does not establish a material layer-count penalty or real browser performance, so no production change was justified. This is synthetic Node/mock-viewer timing, not GPU/FPS or network latency.
- Report fingerprints match current `localGeojsonCore.js`, `localGeojsonLod.js` and the harness; all three summary groups pass exact-count, cold-fetch and no-refetch checks. `node --check`, benchmark report checks and `git diff --check` pass. National/hazard baselines and production code were not changed by this benchmark.
- Full `npm test` completed with exit 0, including all 13/13 serialized all-live allocation profiles. CareGap panel/popup targeted tests passed 18/18; `npm run build` succeeded with 809 modules in 50.08 s, retaining the pre-existing >1.5 MB chunk warning.
- Next: actual browser/WebGL visual and all-layer performance QA remains necessary; saved localhost browser access remains the blocker. Keep static national records distinct from timestamped hazard/satellite feeds and catalog-only watcher metadata. Next scheduled hazard refresh is 14:28:31 BST; check process and OS lock before any run.

Daily registry-catalog metadata watch enabled - 2026-10-13 12:50 UTC

- Changed the existing `CareGap-Registry-Metadata-Check` task from monthly to daily at 09:00 because Brazil CNES publishes daily metadata. Existing task action/principal and safeguards remain: metadata-only Python watcher, HTTPS allowlist, no registry-row downloads, `StartWhenAvailable`, network required, 5-minute execution limit, and `IgnoreNew` overlap behavior. Task Scheduler confirms next run 2026-10-14 09:00 BST. No second task was created.
- Ran the existing watcher once after confirming no `check_source_metadata.py` worker was active. It completed successfully at `2026-10-13T12:49:39Z`: Overture current; Peru 2026-09-30; Chile catalog 2026-10-06 with bytes matching the pinned September file; Uruguay 2026-09-29; Brazil CNES metadata 2026-10-13 with the CC-BY/CC-BY-ND conflict still unresolved. Both durable and UI source-watch JSON copies match by SHA-256. Watcher reports `baseline_files_changed:false`; no registry dataset rows were downloaded and no national baseline changed.
- Validation: metadata watcher and Peru/Chile/Uruguay normalizer tests passed 17/17. The hourly hazard task remains separate and next due 14:28:31 BST; task configuration still reports success for its previous run.
- This improves metadata awareness only. It does not refresh or activate registry records or establish facility status. Resolve the Brazil license/schema and Peru coordinate/status questions before staging new versions; daily metadata must remain separate from healthcare data activation.

Peru RENIPRESS coordinate/status evidence update - 2026-10-13 12:58 UTC

- Independent audit of the preserved September 2026 CSV, publisher dictionary, official April preview and 2021/2022 SUSALUD rules found a reproducible axis result. The normalizer now records 22,954 finite coordinate pairs: 22,947 fall inside Peru bounds with `NORTE=latitude`, `ESTE=longitude`; 0 fall inside with axes reversed. Exact publisher column-level confirmation is still absent, and the dictionary translation conflicts, so this remains an explicit limitation rather than an unqualified claim.
- Regenerated only the staged candidate summary through the existing normalizer. Its 22,947-row GeoJSONL SHA-256 is unchanged; the candidate remains `staged_candidate_needs_review_not_activated`, and `national_baseline_changed=false`. 20,296 near-Overture pairs remain review indicators only; no deduplication or merge occurred.
- The audit confirms six canonical registry authorization labels against official rules. The 29 raw `CIERRE TEMPORAL DE PARTE` rows are not silently mapped to the legally named `CIERRE TEMPORAL A SOLICITUD DE PARTE`; 24 mapped rows retain `unknown_registry_state`. All Peru feature `facility_status` values remain unknown.
- Updated the normalizer and tests to persist direct-vs-reversed bounds counts and the evidence strength/confirmation gap. Peru normalizer tests pass 4/4; combined source watcher + Peru/Chile/Uruguay normalizer suite passes 17/17. `git diff --check` passes except pre-existing line-ending warnings in unrelated dirty files.

Brazil CNES license-scope re-review - 2026-10-13 12:58 UTC

- Read-only official-source review confirms the catalog's structured dataset package says CC-BY, but the CSV resource itself has a null resource-level license and the Ministry portal footer says all site content is CC-BY-ND 3.0. The page does not explicitly say the downloadable dataset is excluded from the footer licence. The conflict remains unresolved; no archive or registry rows were fetched. Keep Brazil metadata-only and the June 2025 baseline unchanged pending explicit dataset-level rights/schema confirmation.
- Daily source-watch task is enabled for 09:00 local; the live metadata check succeeded at `2026-10-13T12:49:39Z` across five allowlisted sources. The daily task remains metadata-only and is not a data-activation pipeline.

Sapphire public tools and REA artifact recheck - 2026-10-13 12:58 UTC

- Re-ran `python -m unittest -v` for Sapphire public-data tools: 18/18 pass with synthetic fixtures; no API request or target probe. The five-mode result bridge still exposes the sanitized limitations in the GEV panel.
- Recomputed SHA-256 of the installed `rea-windows-x64.node`; it matches the existing focused Ghidra evidence artifact exactly (`c4fd9f377e567bcf15ba3fec3e0b0ed965d82b765a2adcdac49e46f14524b6d5`). Existing REA/Ghidra findings remain anchored to this exact binary; no duplicate decompilation was needed. This validates only the focused REA native helper, not a reverse engineering of the whole web application.
- Rebuilt the local production bundle after refreshing the metadata JSON: 809 modules, build passed in 16.64 s, existing >1.5 MB chunk warning remains. No publish occurred. Next scheduled hazard refresh remains 14:28:31 BST; check the worker and OS lock before any run.

Sapphire report bridge verification - 2026-10-13 13:00 UTC

- Re-ran the metadata-only Sapphire report bridge suite: 6/6 passed. The current GEV summary contains all five modes (`amass`, `masscan`, `nmap`, `shodan`, `spiderfoot`), all `active_scans:false`, and no missing CT/RDAP `fetched_at` values. Shodan visibly retains the certificate-only/no-ports-or-products limitation; Masscan/Nmap remain explicitly dated to 2020-08. No new API query, DNS lookup, active scan, or target probe occurred.

Mexico DENUE and Italy/Rome source re-audit - 2026-10-13 13:05 UTC

- INEGI's official mass-download catalog lists DENUE 05/2026 for all Mexico, including the health/social-assistance category (listed 25.7 MB CSV / 52.4 MB DBF). INEGI terms allow attributed adaptation/extraction, but the specific file ficha currently reports unavailable; exact object URL/checksum/schema and row contents remain unverified. Sector 62 mixes clinical and social-assistance categories; coordinates can be approximate/shared, and very small rural localities are excluded. No rows were downloaded or staged. Keep this as a promising separately attributed supplement, not complete facility coverage. Next: capture the exact official health-sector object/schema metadata, then stage only a dated, source-filtered candidate with code-level clinical/social separation.
- Italy/Rome remains medium/partial. The Ministry equipment page is IODL v2.0 and catalog metadata changed 2026-10-12, but the saved coordinate points are from 2026-10-10 and represent structures with equipment, not a facility census. The 2022 ordinary-inpatient HSP subset and strict equipment-coordinate join remain staged; wider current hospital workbook coordinates were not verified. No new rows were downloaded or activated.
- Browser visual QA was attempted in the existing Edge tab, but CUA refused `http://localhost:4173` because the saved user permission blocks that origin. The tool explicitly prohibits indirect browser/CDP workarounds; no screenshot or visual/FPS claim is made. Visual QA remains blocked until that saved setting changes. Other source and test work continued.

Route-camera regression and coverage follow-up - 2026-10-13 13:06 UTC

- Re-ran the approved offline metadata-only route-camera matcher suite: 21/21 passed, including 200m route threshold, 1km care-site exclusion, dateline handling, provenance, timestamp, license, atomic output and no-network/no-media invariants. No real route candidate run was possible: no saved route geometry or allowlisted camera snapshots are present in the workspace, and the matcher does not fetch them.
- Coverage research now identifies INEGI DENUE 05/2026 as a reusable Mexico supplement; no establishment rows were downloaded. Exact health-sector file URL/schema remain unverified; broad sector 62 includes social assistance, and location coverage is approximate with rural omissions. Italy remains medium/partial; current catalog freshness is for an equipment inventory, not a complete current care-site list.
- CUA visual QA remains blocked by a saved browser permission: the authorized Edge action to open `http://localhost:4173/` was explicitly rejected. No indirect browser/CDP workaround was attempted. All-layer GPU/FPS and visible CareGap glyph/loading-orb QA remain unverified; a user-side saved permission change is required before that specific visual work can proceed.

Africa and lightning source audit - 2026-10-13 13:12 UTC

- Official-only Africa review found no new national dataset meeting current, geocoded, explicitly reusable requirements. Western Cape DoH has daily-updated provincial public-facility coordinates but no explicit reuse license; Kenya KMHFR has current coordinates but no explicit reuse terms, while Kenya's CC0 file is 2007; Ghana has a 4,445-site primary-healthcare program subset with no coordinates; WHO AFRO eSURV is not a confirmed reusable bulk registry. No files, records, or baselines changed.
- EUMETSAT MTG LI is still a promising broad satellite lightning-event source. Official distribution documentation supports 10-second event chunks and 10-minute product cycles; an accumulated flash product lists >80% Earth coverage, which is visible-disc coverage and not uniform detection. The official collection listing says `EO:EUM:DAT:0690`/NoConditions, but direct page access returned 404 in this session. EUMETSAT's official client documentation requires personal API keys; none appeared in the checked project environment files or current process environment. No data were fetched; lightning remains missing from the hazard scorer until access, file schema, quality, latency, and coverage are validated.
- Next: identify a supported authorized EUMETSAT access path or a public regional GLM-only integration with explicit coverage; keep regional lightning density from being represented as worldwide events. Continue waiting for and verifying the scheduled 14:28 BST hazard task under its existing lock.

Western Cape official facility-layer lead - 2026-10-13 13:14 UTC

- A read-only query of the official Western Cape DoH ArcGIS REST metadata confirmed the `All Health Facilities Search` layer is WGS84 points and says its underlying Sinjani view is updated daily. It filters to rows with coordinates, `STATUS = 'A'`, government authority, and selected health classifications. Fields include stable code/UID, facility name, status/category, and latitude/longitude. REST metadata names Department of Health, CGIS as copyright holder but supplies no explicit reuse license. This is provincial public-government coverage only; keep it out of CareGap candidate data pending rights and status-semantics review. No rows were requested, downloaded, or staged.

Registry metadata task cadence reconciled - 2026-10-13 13:20 UTC

- Re-registered the existing `CareGap-Registry-Metadata-Check` as monthly on day 1 at 09:00, matching the active scheduled-task instruction. The task remains a single metadata-only watcher over Overture, Peru, Chile, Uruguay and Brazil; no registry rows are downloaded or activated. Task Scheduler verifies next run 2026-11-01 09:00 BST, `StartWhenAvailable`, network required, 5-minute limit, and `IgnoreNew` overlap policy. The prior 12:49:39Z metadata check remains the latest completed report; no duplicate run was started.
- This supersedes the prior daily cadence entry. Existing national baselines and watcher output are unchanged.

God's Eye CareGap layer activation and marker fix - 2026-10-13 13:41 UTC

- Source inspection confirmed the overview renderer discarded its existing CareGap SVG glyph and showed plain colored 6px points until close-up entities were materialized. CareGap and health overview layers now use the existing cached category glyphs in a single Cesium billboard collection through 40,000 records; larger synthetic stress layers retain the batched point-primitive path. Underlying source rows, layer controls, selection IDs, and national baselines are unchanged.
- Local JSONL parsing and bulk map construction now yield in 1,500-record batches. Layer metadata exposes the active parsing/build phase, and a local data request that does not return within 30 seconds is aborted and surfaced as an unavailable dataset instead of staying in ENABLING indefinitely.
- Validation: focused local-GeoJSON, marker, and layer-panel tests passed 52/52; production Vite build passed with 809 modules in 41.90 seconds. Existing >1.5 MB chunk warning remains. Synthetic Node/mock-viewer benchmark (not browser/GPU/FPS) reported 30k glyph activation 430-535 ms (median 449 ms), 40k glyph activation 699-1,004 ms (median 843 ms), and 50k point-primitive activation 945-1,348 ms (median 1,330 ms); results are recorded in `docs/performance/caregap-bulk-current-2026-10-13.json`. These timings do not verify hardware rendering or all-layer frame rate.
- Visual/browser QA is still blocked by the CUA connector's saved localhost permission for `http://localhost:4173/`; it explicitly refused access. No alternate browser, raw CDP, or bypass was used. The actual color/orb appearance and GPU impact remain to be checked after that exact local-page permission is available. Hazard refresh recovery is recorded in the following entry.

Hourly hazard refresh retry verified - 2026-10-13 13:46 UTC

- The scheduled 14:28 BST attempt ended with `3221225786` and `^C`. Confirmed there was no Python hazard worker, the `refresh.lock` OS byte lock was free, and the existing Vite server was listening on `127.0.0.1:4173`; one canonical retry then succeeded. Start `2026-10-13T13:44:19Z`, generated `2026-10-13T13:45:19Z`, elapsed 61.9 s. Stages: FIRMS 3.2 s, storm footprints 27.7 s, scoring 30.8 s.
- Inputs: 1,573,781 core facilities, live USGS and NHC, FIRMS at `13:44:22Z`, footprint mtime `13:44:50Z`. Output: 9,468 modeled exposure records, 9,140 at severity >=0.35, 9,081 storm/flood-inside, 748 quake-radius, and 0 fire-within-25-km. Lightning remains not used/scored.
- Active/UI GeoJSONL copies match (SHA-256 `83fcda8393a0526fd9165a060e6055dfa0c134cef94ddf3db651118cb5750885`); active/UI summary copies match (`1716ede3f5dee97018451353e78f4b3e3249688151a1c797c63ec5f4e674d17f`); active/index copies match (`989a0341e66409da5b3949d0d7aa5cf930a5ba426613fda3ac27cde92ead7413`). Rebuilt the 10-record research-only briefing; every record remains pending and its `input_generated_at` exactly matches `2026-10-13T13:45:19Z`. Next scheduled run: 15:28:31 BST; check process and the OS lock first.

God's Eye local dev server restored - 2026-10-13 15:48 UTC

- User reported the existing Edge page said it could not be reached. Process and listener checks found no Vite server on port 4173. Started the documented local dev command in a hidden process; Vite 6.4.3 became ready in 1.805 s, PID 44384, listening only on `127.0.0.1:4173`. TCP checks succeeded for both `localhost:4173` and `127.0.0.1:4173`; no browser content was fetched or rendered from shell.
- Retried the existing Edge tab through CUA after server start. The connector again rejected `http://localhost:4173/` because its saved user permission blocks that origin, and explicitly prohibited raw CDP or alternate-browser workarounds. No CDP was used. The server is available for the user's Edge tab to reload; rendered visual QA remains pending until CUA's saved permission is changed.
- Startup logged one upstream catalog message, `Ontario 511 camera download failed: 400`; this did not stop Vite startup and no camera frames were requested. Inspect that source only if it remains visible as an app error after reload. National baselines were not changed.
- Rebuilt after the latest generated hazard snapshot changed: `npm run build` passed with 809 modules in 19.84 s and included the current hazard summary/GeoJSONL assets. The existing >1.5 MB chunk warning remains; this is compile verification, not rendered-page verification.

Hourly hazard refresh and briefing re-aligned - 2026-10-13 15:52 UTC

- Scheduled 16:28 BST `CareGap-Hazard-Refresh` completed with exit 0. Before acting, verified no Python refresh process and proved the OS byte lock free; no duplicate run was started. Run began `2026-10-13T15:28:32Z` and generated `2026-10-13T15:29:32Z` in 60.9 s (FIRMS 3.0 s, storms 32.7 s, scoring 25.2 s).
- Inputs: live USGS/NHC, FIRMS `15:28:35Z`, footprint mtime `15:29:08Z`, 1,573,781 core-profile facilities. Counts: 10,771 modeled exposures, 10,311 severity >=0.35, 10,384 storm/flood-inside, 748 quake-radius, 0 fire-within-25-km. Lightning remains missing/unscored.
- Active/UI GeoJSONL copies match (`c675979333226138525b1eb830369a01da62645b825204063facf92eb57df65b`), summaries match (`bf4ed65d669f92b91d9fd31b3b85fddef6dfa78c27e55c24d873ace8711ab0cf`), and index copies match (`86c3d0f2622df30af856bde73912f43b37bf13d78c9566df20f926239fa4bb6d`). The scheduled refresh had left the research briefing on the previous timestamp; rebuilt it from the current summary and verified 10 records, `research_only`, all pending, with exact matching `input_generated_at=2026-10-13T15:29:32Z`.
- Next scheduled run: 17:28:31 BST. Check the worker and OS byte lock before any action.

Mexico DENUE official metadata recheck - 2026-10-13 15:56 UTC

- INEGI's national DENUE 05/2026 health/social-assistance entry is identified as `MEX-INEGI.EEC2.05-DENUE-2026`; its catalogue lists 25.7 MB CSV / 52.4 MB DBF, while its specific CSV ficha (`tit=3615691`) currently reports that the file is unavailable or not in the open-data standard. The official API documentation lists longitude/latitude and SCIAN fields, but the API requires a registered token. No token was used and no establishment rows were requested.
- INEGI free-use terms allow copying/adaptation/extraction with attribution, retained metadata, and transformation disclosure. The official correction note says the 05/2026 edition was corrected on May 29 and July 1, 2026 for 13 records, without changing the data structure or coverage universe.
- DENUE is a broad economic-establishment supplement, not a complete clinical-care registry. Sector 62 mixes clinical services with social assistance; the source emphasizes larger establishments, excludes very small rural localities, and can contain approximate/shared coordinates. Keep it out of the map and national baseline until the actual file or authorized API access, schema, geometry and SCIAN filtering are verified. The candidate is still metadata-only; no country rating or baseline changed. Source inventory now records the exact ficha ID and access limitation.

Ontario 511 camera catalog auth correction - 2026-10-13 16:00 UTC

- The startup HTTP 400 was traced to a stale “keyless” assumption. Ontario 511's official GET Cameras documentation marks the developer key required; the developer resources say API use requires account registration/key and applies a 10-calls-per-60-second throttle. The official Ontario open-data record lists a KML traffic-camera catalog under Open Government Licence - Ontario, but fetching that KML from the MTO host failed with a TLS connection reset. No API key is configured in checked process/repository environments. No key was transmitted and no camera frames were fetched.
- Updated the server provider to skip the API request when `ONTARIO_511_API_KEY` is absent, and to include a configured key only in the upstream query string without logging it. The cached camera still-image URL remains metadata only. Added fixtures for the no-key/no-fetch path, configured-key catalog path, and error redaction: 3/3 pass. Production build passes with 809 modules in 18.08 s; existing large-chunk warning remains.
- Restarted the existing loopback dev server so the provider change is loaded; Vite is ready on `127.0.0.1:4173` (PID 50504). CUA still denies visual access to this origin, so no rendered screenshot or frame/FPS check is claimed. Ontario 511 catalog coverage remains unavailable until the user supplies/configures an authorized developer key or the public KML metadata source becomes retrievable. No country baseline or facility data changed.

Spain regional registry-source recheck - 2026-10-13 16:17 UTC

- Found two current regional supplements: Euskadi's official catalog describes public health centers, outpatient clinics, consultorios and hospitals with GPS coordinates; it reports weekly updates through 2026-10-11. Its publisher page links a 389.58 KB GeoJSON; Datos.gob.es reports CC-BY 4.0, but the Euskadi publisher's per-dataset legal terms were not accessible in the source review. Madrid's catalog describes public/private authorized sanitary centers and reports an 2026-10-08 update; its CSV is 7.52 MB, JSON 31.85 MB, and Datos.gob.es reports CC-BY 4.0.
- No source rows were retrieved: the Euskadi GeoJSON URL returned 404 through the web fetcher and Python's direct request failed certificate-chain verification; Madrid's CSV fetch timed out / returned an unsupported binary response through web fetch, and the local HTTPS request hit the same environment certificate-chain issue. No TLS verification was disabled. Actual row schema, point counts, coordinate quality, administrative fields and overlaps therefore remain unverified.
- The national CSIC WFS lead is only a metadata catalog reference with no verified reuse license or accessible dataset page; it is not treated as an active national source. Do not stage either regional dataset until raw bytes, exact publisher terms, schema, point geometry, source vintage, and Overture overlap can be validated. No national baseline or rating changed.
- The current full `npm test` attempt did not yield a final result before its process handle disappeared; process inspection found no remaining test worker and the redirected log ended mid-suite. Do not count it as a pass. The focused Ontario 511 tests (3/3) and production build (809 modules, 18.08 s) are verified; a complete suite rerun remains open after the scheduled hazard run.

``````


## Appendix 11: GEV-LAYER-INVENTORY.md

Source: `D:\Tools\repos\gods-eye-view\docs\GEV-LAYER-INVENTORY.md`

SHA-256: `aa93db4b491a9b6b1ccae21fc4ae3e6f9691a80598ab03b3f4b8081a3631280d`

``````text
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

``````


## Appendix 12: caregap-bulk-after-2026-10-13.json

Source: `D:\Tools\repos\gods-eye-view\docs\performance\caregap-bulk-after-2026-10-13.json`

SHA-256: `e02782768fa2068b19a907cc6ed1215bea7a266aa20d4e55c11e750a6c47f8be`

``````text
{
  "schema": "gev-local-bulk-activation-benchmark/1",
  "generatedAt": "2026-10-13T13:35:26.650Z",
  "scope": "Node fixture timing with real Cesium values and a mock viewer; no GPU/browser/FPS claim.",
  "environment": {
    "platform": "win32",
    "architecture": "x64",
    "node": "v24.18.1",
    "cpuModel": "AMD Ryzen 5 3500U with Radeon Vega Mobile Gfx  ",
    "logicalCpuCount": 8,
    "totalMemoryBytes": 19261304832,
    "gcExposed": true
  },
  "sourceFingerprint": {
    "gitHead": "591f299d11f38a612629a274463196d57ae3862e",
    "localGeojsonCoreSha256": "fcc3f4d84e45f9f7c801989af78862cb05b7e023a0c63e2150e2a78f6911ff60",
    "localGeojsonLodSha256": "579487049db58f92676f5d704e76849876cf1dd3884912f52fa2e7c75dc6144c",
    "benchmarkScriptSha256": "19e60949bb4fbbb8883e61e63f2d8317f589d06042ee8817d63d7015cc7869ef",
    "selector": "bounded-worst-first-heap-top-k/1"
  },
  "featureSizes": [
    6000,
    30000,
    50000
  ],
  "repetitions": 3,
  "warmupsPerSize": 1,
  "selectorComparison": [
    {
      "candidateCount": 6000,
      "inViewCount": 4000,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 9.85,
      "fullSortP95Ms": 13.49,
      "boundedTopKMedianMs": 4.74,
      "boundedTopKP95Ms": 14,
      "medianSpeedupPercent": 51.9,
      "exactSelectedIdsMatch": true
    },
    {
      "candidateCount": 30000,
      "inViewCount": 20000,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 42.23,
      "fullSortP95Ms": 51.26,
      "boundedTopKMedianMs": 15.56,
      "boundedTopKP95Ms": 20.34,
      "medianSpeedupPercent": 63.2,
      "exactSelectedIdsMatch": true
    },
    {
      "candidateCount": 50000,
      "inViewCount": 33333,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 60.27,
      "fullSortP95Ms": 119.24,
      "boundedTopKMedianMs": 26.23,
      "boundedTopKP95Ms": 64.65,
      "medianSpeedupPercent": 56.5,
      "exactSelectedIdsMatch": true
    }
  ],
  "summaries": [
    {
      "featureCount": 6000,
      "repetitions": 3,
      "activationMs": {
        "min": 142.45,
        "median": 144.18,
        "max": 211.43
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 25,
        "median": 27,
        "max": 31
      },
      "buildMs": {
        "min": 101,
        "median": 108,
        "max": 175
      },
      "firstLodSelectionMs": {
        "min": 60.5,
        "median": 67.3,
        "max": 70.24
      },
      "moveReselectionMs": {
        "min": 13.39,
        "median": 14.73,
        "max": 26.36
      },
      "firstLodCandidateScanMs": {
        "min": 5.25,
        "median": 5.48,
        "max": 9.18
      },
      "firstLodSelectionPhaseMs": {
        "min": 7.51,
        "median": 9.35,
        "max": 17.21
      },
      "firstLodPublishPhaseMs": {
        "min": 4.8,
        "median": 6.79,
        "max": 7.93
      },
      "moveCandidateScanMs": {
        "min": 1.93,
        "median": 2.63,
        "max": 6.1
      },
      "moveSelectionPhaseMs": {
        "min": 2.18,
        "median": 7.37,
        "max": 13.27
      },
      "movePublishPhaseMs": {
        "min": 1.96,
        "median": 2.07,
        "max": 4.02
      },
      "heapDeltaBytes": {
        "min": 8286552,
        "median": 8295072,
        "max": 8330696
      },
      "primitivePointCount": 6000,
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        6000,
        6000,
        6000
      ]
    },
    {
      "featureCount": 30000,
      "repetitions": 3,
      "activationMs": {
        "min": 878.89,
        "median": 945.69,
        "max": 1010.05
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 183,
        "median": 199,
        "max": 226
      },
      "buildMs": {
        "min": 637,
        "median": 719,
        "max": 739
      },
      "firstLodSelectionMs": {
        "min": 151.42,
        "median": 161.51,
        "max": 182.29
      },
      "moveReselectionMs": {
        "min": 62.49,
        "median": 74.3,
        "max": 97.49
      },
      "firstLodCandidateScanMs": {
        "min": 35.1,
        "median": 41.43,
        "max": 45
      },
      "firstLodSelectionPhaseMs": {
        "min": 36.26,
        "median": 45.63,
        "max": 49.7
      },
      "firstLodPublishPhaseMs": {
        "min": 15.81,
        "median": 22.32,
        "max": 33.34
      },
      "moveCandidateScanMs": {
        "min": 15.49,
        "median": 16.59,
        "max": 25.82
      },
      "moveSelectionPhaseMs": {
        "min": 30.02,
        "median": 35.02,
        "max": 40.56
      },
      "movePublishPhaseMs": {
        "min": 10.74,
        "median": 16.4,
        "max": 20.85
      },
      "heapDeltaBytes": {
        "min": 40413720,
        "median": 40733944,
        "max": 40741200
      },
      "primitivePointCount": 30000,
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        30000,
        30000,
        30000
      ]
    },
    {
      "featureCount": 50000,
      "repetitions": 3,
      "activationMs": {
        "min": 841.02,
        "median": 1705.46,
        "max": 2231.02
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 142,
        "median": 174,
        "max": 423
      },
      "buildMs": {
        "min": 651,
        "median": 1466,
        "max": 1719
      },
      "firstLodSelectionMs": {
        "min": 127.83,
        "median": 194.2,
        "max": 254.52
      },
      "moveReselectionMs": {
        "min": 59.07,
        "median": 95.27,
        "max": 162.95
      },
      "firstLodCandidateScanMs": {
        "min": 39.02,
        "median": 63.34,
        "max": 76.95
      },
      "firstLodSelectionPhaseMs": {
        "min": 42.44,
        "median": 62.26,
        "max": 69.18
      },
      "firstLodPublishPhaseMs": {
        "min": 23.79,
        "median": 33.16,
        "max": 45.64
      },
      "moveCandidateScanMs": {
        "min": 17.73,
        "median": 18.9,
        "max": 55.71
      },
      "moveSelectionPhaseMs": {
        "min": 25.91,
        "median": 53.53,
        "max": 72.36
      },
      "movePublishPhaseMs": {
        "min": 11.63,
        "median": 17.21,
        "max": 30.1
      },
      "heapDeltaBytes": {
        "min": 67280472,
        "median": 67291688,
        "max": 67367024
      },
      "primitivePointCount": 50000,
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        50000,
        50000,
        50000
      ]
    }
  ],
  "runs": [
    {
      "featureCount": 6000,
      "repetition": 1,
      "fixtureBytes": 1088927,
      "activationMs": 211.43,
      "buildPhases": {
        "totalMs": 200,
        "fetchMs": 0,
        "parseMs": 25,
        "buildMs": 175,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "primitivePointCount": 6000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 67.3,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 9.175300000000789,
          "selection": 9.352600000000166,
          "publish": 7.930000000000291,
          "total": 26.457900000001246
        }
      },
      "moveReselectionMs": 14.73,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 1.934900000000198,
          "selection": 7.372499999999491,
          "publish": 1.9588000000003376,
          "total": 11.266200000000026
        }
      },
      "heapAfterActivationBytes": 62607424,
      "heapDeltaBytes": 8286552,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 6000,
      "repetition": 2,
      "fixtureBytes": 1088927,
      "activationMs": 144.18,
      "buildPhases": {
        "totalMs": 135,
        "fetchMs": 0,
        "parseMs": 27,
        "buildMs": 108,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "primitivePointCount": 6000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 70.24,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 5.249300000001313,
          "selection": 17.214500000000044,
          "publish": 6.794299999999566,
          "total": 29.258100000000923
        }
      },
      "moveReselectionMs": 26.36,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 6.0965999999989435,
          "selection": 13.272600000000239,
          "publish": 2.0693000000010215,
          "total": 21.438500000000204
        }
      },
      "heapAfterActivationBytes": 62650464,
      "heapDeltaBytes": 8330696,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 6000,
      "repetition": 3,
      "fixtureBytes": 1088927,
      "activationMs": 142.45,
      "buildPhases": {
        "totalMs": 132,
        "fetchMs": 0,
        "parseMs": 31,
        "buildMs": 101,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "primitivePointCount": 6000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 60.5,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 5.480299999999261,
          "selection": 7.51390000000174,
          "publish": 4.800899999998364,
          "total": 17.795099999999366
        }
      },
      "moveReselectionMs": 13.39,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 2.6340000000000146,
          "selection": 2.1802999999999884,
          "publish": 4.020300000000134,
          "total": 8.834600000000137
        }
      },
      "heapAfterActivationBytes": 62700936,
      "heapDeltaBytes": 8295072,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 30000,
      "repetition": 1,
      "fixtureBytes": 5504019,
      "activationMs": 1010.05,
      "buildPhases": {
        "totalMs": 965,
        "fetchMs": 0,
        "parseMs": 226,
        "buildMs": 739,
        "loggedFeatureCount": 30000
      },
      "primitiveCount": 1,
      "primitivePointCount": 30000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 161.51,
      "firstLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 44.995099999998274,
          "selection": 36.257000000001426,
          "publish": 33.33590000000004,
          "total": 114.58799999999974
        }
      },
      "moveReselectionMs": 97.49,
      "moveLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 25.820300000001225,
          "selection": 40.560999999999694,
          "publish": 20.851999999998952,
          "total": 87.23329999999987
        }
      },
      "heapAfterActivationBytes": 144378392,
      "heapDeltaBytes": 40733944,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 30000,
      "repetition": 2,
      "fixtureBytes": 5504019,
      "activationMs": 945.69,
      "buildPhases": {
        "totalMs": 902,
        "fetchMs": 0,
        "parseMs": 183,
        "buildMs": 719,
        "loggedFeatureCount": 30000
      },
      "primitiveCount": 1,
      "primitivePointCount": 30000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 151.42,
      "firstLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 41.43080000000009,
          "selection": 45.63270000000011,
          "publish": 22.32419999999911,
          "total": 109.38769999999931
        }
      },
      "moveReselectionMs": 62.49,
      "moveLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 16.594199999999546,
          "selection": 30.023199999999633,
          "publish": 10.741500000000087,
          "total": 57.35889999999927
        }
      },
      "heapAfterActivationBytes": 144071200,
      "heapDeltaBytes": 40413720,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 30000,
      "repetition": 3,
      "fixtureBytes": 5504019,
      "activationMs": 878.89,
      "buildPhases": {
        "totalMs": 836,
        "fetchMs": 0,
        "parseMs": 199,
        "buildMs": 637,
        "loggedFeatureCount": 30000
      },
      "primitiveCount": 1,
      "primitivePointCount": 30000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 182.29,
      "firstLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 35.09690000000046,
          "selection": 49.70349999999962,
          "publish": 15.812200000000303,
          "total": 100.61260000000038
        }
      },
      "moveReselectionMs": 74.3,
      "moveLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 15.490900000000693,
          "selection": 35.02429999999913,
          "publish": 16.40430000000015,
          "total": 66.91949999999997
        }
      },
      "heapAfterActivationBytes": 144427456,
      "heapDeltaBytes": 40741200,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 1,
      "fixtureBytes": 9188679,
      "activationMs": 841.02,
      "buildPhases": {
        "totalMs": 793,
        "fetchMs": 0,
        "parseMs": 142,
        "buildMs": 651,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "primitivePointCount": 50000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 127.83,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 39.02000000000044,
          "selection": 42.44250000000102,
          "publish": 23.787399999997433,
          "total": 105.24989999999889
        }
      },
      "moveReselectionMs": 59.07,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 17.72689999999784,
          "selection": 25.913700000000972,
          "publish": 11.63130000000092,
          "total": 55.27189999999973
        }
      },
      "heapAfterActivationBytes": 212010120,
      "heapDeltaBytes": 67291688,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 2,
      "fixtureBytes": 9188679,
      "activationMs": 1705.46,
      "buildPhases": {
        "totalMs": 1640,
        "fetchMs": 0,
        "parseMs": 174,
        "buildMs": 1466,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "primitivePointCount": 50000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 254.52,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 76.95369999999821,
          "selection": 69.1810000000005,
          "publish": 45.63560000000143,
          "total": 191.77030000000013
        }
      },
      "moveReselectionMs": 162.95,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 55.710800000000745,
          "selection": 72.36390000000029,
          "publish": 30.095699999998033,
          "total": 158.17039999999906
        }
      },
      "heapAfterActivationBytes": 212041048,
      "heapDeltaBytes": 67367024,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 3,
      "fixtureBytes": 9188679,
      "activationMs": 2231.02,
      "buildPhases": {
        "totalMs": 2142,
        "fetchMs": 0,
        "parseMs": 423,
        "buildMs": 1719,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "primitivePointCount": 50000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 194.2,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 63.34429999999702,
          "selection": 62.25840000000244,
          "publish": 33.15910000000076,
          "total": 158.76180000000022
        }
      },
      "moveReselectionMs": 95.27,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 18.898000000001048,
          "selection": 53.530800000000454,
          "publish": 17.214399999997113,
          "total": 89.64319999999861
        }
      },
      "heapAfterActivationBytes": 212017032,
      "heapDeltaBytes": 67280472,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    }
  ],
  "limitations": [
    "Synthetic point fixtures do not include live upstream latency, browser rendering, GPU work or production data parsing costs beyond JSONL parsing.",
    "Heap deltas are Node-process estimates and do not include browser/GPU/native Cesium allocations.",
    "Use the approved browser sampler for hardware-rendered all-layer FPS and WebGL measurements."
  ]
}

``````


## Appendix 13: caregap-bulk-before-2026-10-13.json

Source: `D:\Tools\repos\gods-eye-view\docs\performance\caregap-bulk-before-2026-10-13.json`

SHA-256: `186b1db8543a445e96e20d09b3a7391eba59a69924d2dfce7ba78bac5d40c4ba`

``````text
{
  "schema": "gev-local-bulk-activation-benchmark/1",
  "generatedAt": "2026-10-13T13:32:40.434Z",
  "scope": "Node fixture timing with real Cesium values and a mock viewer; no GPU/browser/FPS claim.",
  "environment": {
    "platform": "win32",
    "architecture": "x64",
    "node": "v24.18.1",
    "cpuModel": "AMD Ryzen 5 3500U with Radeon Vega Mobile Gfx  ",
    "logicalCpuCount": 8,
    "totalMemoryBytes": 19261304832,
    "gcExposed": true
  },
  "sourceFingerprint": {
    "gitHead": "591f299d11f38a612629a274463196d57ae3862e",
    "localGeojsonCoreSha256": "0032931d99ece9aee891bc98f0eb5c8622f1250b4a93745c9329d1bde2d64d58",
    "localGeojsonLodSha256": "579487049db58f92676f5d704e76849876cf1dd3884912f52fa2e7c75dc6144c",
    "benchmarkScriptSha256": "19e60949bb4fbbb8883e61e63f2d8317f589d06042ee8817d63d7015cc7869ef",
    "selector": "bounded-worst-first-heap-top-k/1"
  },
  "featureSizes": [
    6000,
    30000,
    50000
  ],
  "repetitions": 3,
  "warmupsPerSize": 1,
  "selectorComparison": [
    {
      "candidateCount": 6000,
      "inViewCount": 4000,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 6.3,
      "fullSortP95Ms": 10.83,
      "boundedTopKMedianMs": 4.06,
      "boundedTopKP95Ms": 9.93,
      "medianSpeedupPercent": 35.6,
      "exactSelectedIdsMatch": true
    },
    {
      "candidateCount": 30000,
      "inViewCount": 20000,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 29.1,
      "fullSortP95Ms": 45.67,
      "boundedTopKMedianMs": 9.38,
      "boundedTopKP95Ms": 13.76,
      "medianSpeedupPercent": 67.8,
      "exactSelectedIdsMatch": true
    },
    {
      "candidateCount": 50000,
      "inViewCount": 33333,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 64.69,
      "fullSortP95Ms": 125.01,
      "boundedTopKMedianMs": 28.6,
      "boundedTopKP95Ms": 50.84,
      "medianSpeedupPercent": 55.8,
      "exactSelectedIdsMatch": true
    }
  ],
  "summaries": [
    {
      "featureCount": 6000,
      "repetitions": 3,
      "activationMs": {
        "min": 208.54,
        "median": 258.78,
        "max": 667.46
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 45,
        "median": 69,
        "max": 75
      },
      "buildMs": {
        "min": 138,
        "median": 213,
        "max": 592
      },
      "firstLodSelectionMs": {
        "min": 83.02,
        "median": 95.13,
        "max": 243.19
      },
      "moveReselectionMs": {
        "min": 17.53,
        "median": 28.59,
        "max": 34.51
      },
      "firstLodCandidateScanMs": {
        "min": 6.32,
        "median": 7.74,
        "max": 41.87
      },
      "firstLodSelectionPhaseMs": {
        "min": 11.55,
        "median": 21.06,
        "max": 53.64
      },
      "firstLodPublishPhaseMs": {
        "min": 6.37,
        "median": 7.8,
        "max": 17.05
      },
      "moveCandidateScanMs": {
        "min": 2.75,
        "median": 4.41,
        "max": 6.23
      },
      "moveSelectionPhaseMs": {
        "min": 3.08,
        "median": 9.06,
        "max": 14.7
      },
      "movePublishPhaseMs": {
        "min": 4.99,
        "median": 5.83,
        "max": 6.73
      },
      "heapDeltaBytes": {
        "min": 12219920,
        "median": 12220360,
        "max": 12247480
      },
      "primitivePointCount": 6000,
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        6000,
        6000,
        6000
      ]
    },
    {
      "featureCount": 30000,
      "repetitions": 3,
      "activationMs": {
        "min": 770.01,
        "median": 982.97,
        "max": 1125.37
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 229,
        "median": 283,
        "max": 300
      },
      "buildMs": {
        "min": 541,
        "median": 699,
        "max": 824
      },
      "firstLodSelectionMs": {
        "min": 104.03,
        "median": 187.18,
        "max": 190
      },
      "moveReselectionMs": {
        "min": 49.87,
        "median": 84.6,
        "max": 88.18
      },
      "firstLodCandidateScanMs": {
        "min": 29.82,
        "median": 41,
        "max": 46.82
      },
      "firstLodSelectionPhaseMs": {
        "min": 26.67,
        "median": 49.03,
        "max": 49.41
      },
      "firstLodPublishPhaseMs": {
        "min": 18.26,
        "median": 32.74,
        "max": 33.31
      },
      "moveCandidateScanMs": {
        "min": 11.82,
        "median": 18.91,
        "max": 19.42
      },
      "moveSelectionPhaseMs": {
        "min": 21.42,
        "median": 30.95,
        "max": 37.22
      },
      "movePublishPhaseMs": {
        "min": 13.19,
        "median": 19.84,
        "max": 23.15
      },
      "heapDeltaBytes": {
        "min": 60126536,
        "median": 60131744,
        "max": 60191552
      },
      "primitivePointCount": 30000,
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        30000,
        30000,
        30000
      ]
    },
    {
      "featureCount": 50000,
      "repetitions": 3,
      "activationMs": {
        "min": 480.02,
        "median": 520.23,
        "max": 557.57
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 113,
        "median": 123,
        "max": 137
      },
      "buildMs": {
        "min": 366,
        "median": 396,
        "max": 421
      },
      "firstLodSelectionMs": {
        "min": 83.12,
        "median": 90.72,
        "max": 134.69
      },
      "moveReselectionMs": {
        "min": 45.93,
        "median": 56.3,
        "max": 61.49
      },
      "firstLodCandidateScanMs": {
        "min": 22.2,
        "median": 23.11,
        "max": 47.74
      },
      "firstLodSelectionPhaseMs": {
        "min": 26.34,
        "median": 28.88,
        "max": 36.09
      },
      "firstLodPublishPhaseMs": {
        "min": 16.67,
        "median": 22.1,
        "max": 24.89
      },
      "moveCandidateScanMs": {
        "min": 10.68,
        "median": 10.94,
        "max": 13.51
      },
      "moveSelectionPhaseMs": {
        "min": 20.23,
        "median": 30.49,
        "max": 31.32
      },
      "movePublishPhaseMs": {
        "min": 11.25,
        "median": 12.5,
        "max": 13.32
      },
      "heapDeltaBytes": {
        "min": 100217424,
        "median": 100226232,
        "max": 100303640
      },
      "primitivePointCount": 50000,
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        50000,
        50000,
        50000
      ]
    }
  ],
  "runs": [
    {
      "featureCount": 6000,
      "repetition": 1,
      "fixtureBytes": 1088927,
      "activationMs": 667.46,
      "buildPhases": {
        "totalMs": 667,
        "fetchMs": 0,
        "parseMs": 75,
        "buildMs": 592,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "primitivePointCount": 6000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 243.19,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 41.8658000000014,
          "selection": 53.64480000000003,
          "publish": 17.05369999999857,
          "total": 112.5643
        }
      },
      "moveReselectionMs": 28.59,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 4.412800000000061,
          "selection": 9.05659999999989,
          "publish": 6.729499999999462,
          "total": 20.198899999999412
        }
      },
      "heapAfterActivationBytes": 55207640,
      "heapDeltaBytes": 12220360,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 6000,
      "repetition": 2,
      "fixtureBytes": 1088927,
      "activationMs": 258.78,
      "buildPhases": {
        "totalMs": 258,
        "fetchMs": 0,
        "parseMs": 45,
        "buildMs": 213,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "primitivePointCount": 6000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 95.13,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 7.735599999999977,
          "selection": 21.05829999999878,
          "publish": 7.798800000000483,
          "total": 36.59269999999924
        }
      },
      "moveReselectionMs": 34.51,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 6.225099999999657,
          "selection": 14.697200000000521,
          "publish": 5.829999999999927,
          "total": 26.752300000000105
        }
      },
      "heapAfterActivationBytes": 55206536,
      "heapDeltaBytes": 12219920,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 6000,
      "repetition": 3,
      "fixtureBytes": 1088927,
      "activationMs": 208.54,
      "buildPhases": {
        "totalMs": 208,
        "fetchMs": 0,
        "parseMs": 69,
        "buildMs": 138,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "primitivePointCount": 6000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 83.02,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 6.32129999999961,
          "selection": 11.548000000000684,
          "publish": 6.374699999998484,
          "total": 24.243999999998778
        }
      },
      "moveReselectionMs": 17.53,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 2.747799999999188,
          "selection": 3.0838000000003376,
          "publish": 4.985399999999572,
          "total": 10.816999999999098
        }
      },
      "heapAfterActivationBytes": 55244080,
      "heapDeltaBytes": 12247480,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 30000,
      "repetition": 1,
      "fixtureBytes": 5504019,
      "activationMs": 1125.37,
      "buildPhases": {
        "totalMs": 1124,
        "fetchMs": 0,
        "parseMs": 300,
        "buildMs": 824,
        "loggedFeatureCount": 30000
      },
      "primitiveCount": 1,
      "primitivePointCount": 30000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 190,
      "firstLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 46.82170000000042,
          "selection": 49.41029999999955,
          "publish": 33.313099999999395,
          "total": 129.54509999999937
        }
      },
      "moveReselectionMs": 84.6,
      "moveLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 18.91439999999784,
          "selection": 37.22240000000238,
          "publish": 19.835399999999936,
          "total": 75.97220000000016
        }
      },
      "heapAfterActivationBytes": 107590672,
      "heapDeltaBytes": 60126536,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 30000,
      "repetition": 2,
      "fixtureBytes": 5504019,
      "activationMs": 982.97,
      "buildPhases": {
        "totalMs": 982,
        "fetchMs": 0,
        "parseMs": 283,
        "buildMs": 699,
        "loggedFeatureCount": 30000
      },
      "primitiveCount": 1,
      "primitivePointCount": 30000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 187.18,
      "firstLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 41.004500000002736,
          "selection": 49.02729999999792,
          "publish": 32.73619999999937,
          "total": 122.76800000000003
        }
      },
      "moveReselectionMs": 88.18,
      "moveLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 19.417499999999563,
          "selection": 30.95209999999861,
          "publish": 23.154900000001362,
          "total": 73.52449999999953
        }
      },
      "heapAfterActivationBytes": 107661208,
      "heapDeltaBytes": 60191552,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 30000,
      "repetition": 3,
      "fixtureBytes": 5504019,
      "activationMs": 770.01,
      "buildPhases": {
        "totalMs": 770,
        "fetchMs": 0,
        "parseMs": 229,
        "buildMs": 541,
        "loggedFeatureCount": 30000
      },
      "primitiveCount": 1,
      "primitivePointCount": 30000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 104.03,
      "firstLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 29.82050000000163,
          "selection": 26.66939999999886,
          "publish": 18.2570999999989,
          "total": 74.74699999999939
        }
      },
      "moveReselectionMs": 49.87,
      "moveLod": {
        "total": 30000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 11.816899999997986,
          "selection": 21.42320000000109,
          "publish": 13.193999999999505,
          "total": 46.43409999999858
        }
      },
      "heapAfterActivationBytes": 107631264,
      "heapDeltaBytes": 60131744,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 1,
      "fixtureBytes": 9188679,
      "activationMs": 480.02,
      "buildPhases": {
        "totalMs": 480,
        "fetchMs": 0,
        "parseMs": 113,
        "buildMs": 366,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "primitivePointCount": 50000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 83.12,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 23.107899999999063,
          "selection": 26.339500000001863,
          "publish": 16.67160000000149,
          "total": 66.11900000000242
        }
      },
      "moveReselectionMs": 45.93,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 10.938999999998487,
          "selection": 20.229699999999866,
          "publish": 12.499700000000303,
          "total": 43.668399999998655
        }
      },
      "heapAfterActivationBytes": 151488928,
      "heapDeltaBytes": 100226232,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 2,
      "fixtureBytes": 9188679,
      "activationMs": 520.23,
      "buildPhases": {
        "totalMs": 520,
        "fetchMs": 0,
        "parseMs": 123,
        "buildMs": 396,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "primitivePointCount": 50000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 90.72,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 22.20339999999851,
          "selection": 28.88249999999971,
          "publish": 22.102200000001176,
          "total": 73.1880999999994
        }
      },
      "moveReselectionMs": 56.3,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 10.681400000001304,
          "selection": 31.32140000000072,
          "publish": 11.247799999997369,
          "total": 53.250599999999395
        }
      },
      "heapAfterActivationBytes": 151544816,
      "heapDeltaBytes": 100303640,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 3,
      "fixtureBytes": 9188679,
      "activationMs": 557.57,
      "buildPhases": {
        "totalMs": 557,
        "fetchMs": 0,
        "parseMs": 137,
        "buildMs": 421,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "primitivePointCount": 50000,
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 134.69,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 47.73730000000069,
          "selection": 36.09240000000136,
          "publish": 24.88669999999911,
          "total": 108.71640000000116
        }
      },
      "moveReselectionMs": 61.49,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 13.512599999998201,
          "selection": 30.493500000000495,
          "publish": 13.32129999999961,
          "total": 57.327399999998306
        }
      },
      "heapAfterActivationBytes": 151499720,
      "heapDeltaBytes": 100217424,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    }
  ],
  "limitations": [
    "Synthetic point fixtures do not include live upstream latency, browser rendering, GPU work or production data parsing costs beyond JSONL parsing.",
    "Heap deltas are Node-process estimates and do not include browser/GPU/native Cesium allocations.",
    "Use the approved browser sampler for hardware-rendered all-layer FPS and WebGL measurements."
  ]
}

``````


## Appendix 14: caregap-bulk-current-2026-10-13.json

Source: `D:\Tools\repos\gods-eye-view\docs\performance\caregap-bulk-current-2026-10-13.json`

SHA-256: `6e196a85fd321de731972693bf71d6a72b713a537f13b35ed97ff0f092bb1219`

``````text
{
  "schema": "gev-local-bulk-activation-benchmark/1",
  "generatedAt": "2026-10-13T16:49:37.437Z",
  "scope": "Node fixture timing with real Cesium values and a mock viewer; no GPU/browser/FPS claim.",
  "environment": {
    "platform": "win32",
    "architecture": "x64",
    "node": "v24.18.1",
    "cpuModel": "AMD Ryzen 5 3500U with Radeon Vega Mobile Gfx  ",
    "logicalCpuCount": 8,
    "totalMemoryBytes": 19261304832,
    "gcExposed": true
  },
  "sourceFingerprint": {
    "gitHead": "591f299d11f38a612629a274463196d57ae3862e",
    "localGeojsonCoreSha256": "ea76502792795a46b28565f0f0d645b7ff5533199512ead91795aca269de2966",
    "localGeojsonLodSha256": "579487049db58f92676f5d704e76849876cf1dd3884912f52fa2e7c75dc6144c",
    "benchmarkScriptSha256": "f9098e007c60dd8682b0f1c211852f9f32bfcea1b26c2877b437f0b870c6a6f2",
    "selector": "bounded-worst-first-heap-top-k/1"
  },
  "featureSizes": [
    6000,
    25000,
    50000
  ],
  "repetitions": 3,
  "warmupsPerSize": 1,
  "selectorComparison": [
    {
      "candidateCount": 6000,
      "inViewCount": 4000,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 5.11,
      "fullSortP95Ms": 6.83,
      "boundedTopKMedianMs": 2.34,
      "boundedTopKP95Ms": 9.45,
      "medianSpeedupPercent": 54.2,
      "exactSelectedIdsMatch": true
    },
    {
      "candidateCount": 25000,
      "inViewCount": 16666,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 20,
      "fullSortP95Ms": 30.59,
      "boundedTopKMedianMs": 6.74,
      "boundedTopKP95Ms": 12.12,
      "medianSpeedupPercent": 66.3,
      "exactSelectedIdsMatch": true
    },
    {
      "candidateCount": 50000,
      "inViewCount": 33333,
      "cameraHeightM": 1000000,
      "activeBudget": 200,
      "warmups": 3,
      "repetitions": 12,
      "fullSortMedianMs": 38.08,
      "fullSortP95Ms": 69.36,
      "boundedTopKMedianMs": 18.03,
      "boundedTopKP95Ms": 28.86,
      "medianSpeedupPercent": 52.7,
      "exactSelectedIdsMatch": true
    }
  ],
  "summaries": [
    {
      "featureCount": 6000,
      "repetitions": 3,
      "activationMs": {
        "min": 96.13,
        "median": 107.99,
        "max": 108.22
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 22,
        "median": 23,
        "max": 26
      },
      "buildMs": {
        "min": 69,
        "median": 80,
        "max": 82
      },
      "firstLodSelectionMs": {
        "min": 23.56,
        "median": 31.47,
        "max": 39.15
      },
      "moveReselectionMs": {
        "min": 6.91,
        "median": 13.92,
        "max": 15.97
      },
      "firstLodCandidateScanMs": {
        "min": 3.21,
        "median": 5.05,
        "max": 5.42
      },
      "firstLodSelectionPhaseMs": {
        "min": 3.68,
        "median": 5.78,
        "max": 7.7
      },
      "firstLodPublishPhaseMs": {
        "min": 3.08,
        "median": 3.61,
        "max": 3.78
      },
      "moveCandidateScanMs": {
        "min": 1.26,
        "median": 2.36,
        "max": 3.06
      },
      "moveSelectionPhaseMs": {
        "min": 1.5,
        "median": 3.92,
        "max": 6.74
      },
      "movePublishPhaseMs": {
        "min": 2.36,
        "median": 3.35,
        "max": 3.82
      },
      "heapDeltaBytes": {
        "min": 16470072,
        "median": 16518560,
        "max": 16529968
      },
      "bulkMarkerCount": 6000,
      "bulkMarkerKind": "billboard-glyph",
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        6000,
        6000,
        6000
      ]
    },
    {
      "featureCount": 25000,
      "repetitions": 3,
      "activationMs": {
        "min": 350.42,
        "median": 351.29,
        "max": 387.8
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 77,
        "median": 84,
        "max": 92
      },
      "buildMs": {
        "min": 258,
        "median": 266,
        "max": 310
      },
      "firstLodSelectionMs": {
        "min": 45.44,
        "median": 53.01,
        "max": 56.41
      },
      "moveReselectionMs": {
        "min": 23.36,
        "median": 23.44,
        "max": 27.54
      },
      "firstLodCandidateScanMs": {
        "min": 10.96,
        "median": 12.03,
        "max": 13.98
      },
      "firstLodSelectionPhaseMs": {
        "min": 11.12,
        "median": 13.44,
        "max": 15.01
      },
      "firstLodPublishPhaseMs": {
        "min": 9.72,
        "median": 10.98,
        "max": 12.48
      },
      "moveCandidateScanMs": {
        "min": 4.74,
        "median": 5.33,
        "max": 5.79
      },
      "moveSelectionPhaseMs": {
        "min": 7.34,
        "median": 7.53,
        "max": 11
      },
      "movePublishPhaseMs": {
        "min": 7.82,
        "median": 8.17,
        "max": 8.19
      },
      "heapDeltaBytes": {
        "min": 67925320,
        "median": 67954120,
        "max": 68157064
      },
      "bulkMarkerCount": 25000,
      "bulkMarkerKind": "billboard-glyph",
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        25000,
        25000,
        25000
      ]
    },
    {
      "featureCount": 50000,
      "repetitions": 3,
      "activationMs": {
        "min": 618.11,
        "median": 630.98,
        "max": 656.05
      },
      "fetchMs": {
        "min": 0,
        "median": 0,
        "max": 0
      },
      "parseMs": {
        "min": 170,
        "median": 180,
        "max": 195
      },
      "buildMs": {
        "min": 438,
        "median": 460,
        "max": 460
      },
      "firstLodSelectionMs": {
        "min": 107.05,
        "median": 116.01,
        "max": 128.13
      },
      "moveReselectionMs": {
        "min": 38.28,
        "median": 40.77,
        "max": 53.04
      },
      "firstLodCandidateScanMs": {
        "min": 32.48,
        "median": 42.02,
        "max": 43.31
      },
      "firstLodSelectionPhaseMs": {
        "min": 32.96,
        "median": 37.17,
        "max": 40.82
      },
      "firstLodPublishPhaseMs": {
        "min": 21.49,
        "median": 21.92,
        "max": 25
      },
      "moveCandidateScanMs": {
        "min": 11.34,
        "median": 12.06,
        "max": 12.15
      },
      "moveSelectionPhaseMs": {
        "min": 16.65,
        "median": 17.11,
        "max": 26.02
      },
      "movePublishPhaseMs": {
        "min": 8.51,
        "median": 8.91,
        "max": 12.4
      },
      "heapDeltaBytes": {
        "min": 103856912,
        "median": 103863144,
        "max": 103936112
      },
      "bulkMarkerCount": 50000,
      "bulkMarkerKind": "point-primitive",
      "materializedEntitiesAfterLod": [
        200,
        200,
        200
      ],
      "lodWalked": [
        200,
        200,
        200
      ],
      "lodTotal": [
        50000,
        50000,
        50000
      ]
    }
  ],
  "runs": [
    {
      "featureCount": 6000,
      "repetition": 1,
      "fixtureBytes": 1088927,
      "activationMs": 108.22,
      "buildPhases": {
        "totalMs": 104,
        "fetchMs": 0,
        "parseMs": 22,
        "buildMs": 82,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 6000,
      "bulkMarkerKind": "billboard-glyph",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 39.15,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 5.4187999999994645,
          "selection": 7.698800000000119,
          "publish": 3.7842000000000553,
          "total": 16.90179999999964
        }
      },
      "moveReselectionMs": 13.92,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 2.358299999999872,
          "selection": 3.91570000000047,
          "publish": 3.8195999999998094,
          "total": 10.093600000000151
        }
      },
      "heapAfterActivationBytes": 59653680,
      "heapDeltaBytes": 16470072,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 6000,
      "repetition": 2,
      "fixtureBytes": 1088927,
      "activationMs": 107.99,
      "buildPhases": {
        "totalMs": 104,
        "fetchMs": 0,
        "parseMs": 23,
        "buildMs": 80,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 6000,
      "bulkMarkerKind": "billboard-glyph",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 31.47,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 5.053999999999178,
          "selection": 5.779300000000148,
          "publish": 3.076100000000224,
          "total": 13.90939999999955
        }
      },
      "moveReselectionMs": 15.97,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 3.063600000000406,
          "selection": 6.741399999999885,
          "publish": 3.352100000000064,
          "total": 13.157100000000355
        }
      },
      "heapAfterActivationBytes": 59698752,
      "heapDeltaBytes": 16518560,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 6000,
      "repetition": 3,
      "fixtureBytes": 1088927,
      "activationMs": 96.13,
      "buildPhases": {
        "totalMs": 95,
        "fetchMs": 0,
        "parseMs": 26,
        "buildMs": 69,
        "loggedFeatureCount": 6000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 6000,
      "bulkMarkerKind": "billboard-glyph",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 23.56,
      "firstLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 3.2088000000003376,
          "selection": 3.6841000000003987,
          "publish": 3.611499999999978,
          "total": 10.504400000000714
        }
      },
      "moveReselectionMs": 6.91,
      "moveLod": {
        "total": 6000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 1.2595000000001164,
          "selection": 1.4951000000000931,
          "publish": 2.3618999999998778,
          "total": 5.116500000000087
        }
      },
      "heapAfterActivationBytes": 59755240,
      "heapDeltaBytes": 16529968,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 25000,
      "repetition": 1,
      "fixtureBytes": 4579854,
      "activationMs": 350.42,
      "buildPhases": {
        "totalMs": 350,
        "fetchMs": 0,
        "parseMs": 92,
        "buildMs": 258,
        "loggedFeatureCount": 25000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 25000,
      "bulkMarkerKind": "billboard-glyph",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 56.41,
      "firstLod": {
        "total": 25000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 13.97569999999996,
          "selection": 15.007800000000316,
          "publish": 10.980599999999868,
          "total": 39.964100000000144
        }
      },
      "moveReselectionMs": 27.54,
      "moveLod": {
        "total": 25000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 5.794100000000071,
          "selection": 10.996600000000399,
          "publish": 8.174399999999878,
          "total": 24.965100000000348
        }
      },
      "heapAfterActivationBytes": 114730392,
      "heapDeltaBytes": 67925320,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 25000,
      "repetition": 2,
      "fixtureBytes": 4579854,
      "activationMs": 387.8,
      "buildPhases": {
        "totalMs": 387,
        "fetchMs": 0,
        "parseMs": 77,
        "buildMs": 310,
        "loggedFeatureCount": 25000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 25000,
      "bulkMarkerKind": "billboard-glyph",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 53.01,
      "firstLod": {
        "total": 25000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 12.029500000000553,
          "selection": 13.438099999999395,
          "publish": 12.477900000000773,
          "total": 37.94550000000072
        }
      },
      "moveReselectionMs": 23.36,
      "moveLod": {
        "total": 25000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 5.333499999999731,
          "selection": 7.529400000000351,
          "publish": 7.82339999999931,
          "total": 20.68629999999939
        }
      },
      "heapAfterActivationBytes": 114768968,
      "heapDeltaBytes": 67954120,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 25000,
      "repetition": 3,
      "fixtureBytes": 4579854,
      "activationMs": 351.29,
      "buildPhases": {
        "totalMs": 350,
        "fetchMs": 0,
        "parseMs": 84,
        "buildMs": 266,
        "loggedFeatureCount": 25000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 25000,
      "bulkMarkerKind": "billboard-glyph",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 45.44,
      "firstLod": {
        "total": 25000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 10.959400000000642,
          "selection": 11.118999999999687,
          "publish": 9.720099999999547,
          "total": 31.798499999999876
        }
      },
      "moveReselectionMs": 23.44,
      "moveLod": {
        "total": 25000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 4.74080000000049,
          "selection": 7.3431000000000495,
          "publish": 8.194899999999507,
          "total": 20.278800000000047
        }
      },
      "heapAfterActivationBytes": 115009832,
      "heapDeltaBytes": 68157064,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 1,
      "fixtureBytes": 9188679,
      "activationMs": 656.05,
      "buildPhases": {
        "totalMs": 656,
        "fetchMs": 0,
        "parseMs": 195,
        "buildMs": 460,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 50000,
      "bulkMarkerKind": "point-primitive",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 128.13,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 43.31209999999919,
          "selection": 40.82040000000052,
          "publish": 25.004100000000108,
          "total": 109.13659999999982
        }
      },
      "moveReselectionMs": 53.04,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 12.059500000001208,
          "selection": 26.01929999999993,
          "publish": 12.403399999999237,
          "total": 50.482200000000375
        }
      },
      "heapAfterActivationBytes": 155387936,
      "heapDeltaBytes": 103863144,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 2,
      "fixtureBytes": 9188679,
      "activationMs": 630.98,
      "buildPhases": {
        "totalMs": 631,
        "fetchMs": 0,
        "parseMs": 170,
        "buildMs": 460,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 50000,
      "bulkMarkerKind": "point-primitive",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 116.01,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 42.019500000000335,
          "selection": 32.96169999999984,
          "publish": 21.91569999999956,
          "total": 96.89689999999973
        }
      },
      "moveReselectionMs": 38.28,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 11.340299999999843,
          "selection": 16.65269999999873,
          "publish": 8.511599999999817,
          "total": 36.50459999999839
        }
      },
      "heapAfterActivationBytes": 155440616,
      "heapDeltaBytes": 103936112,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    },
    {
      "featureCount": 50000,
      "repetition": 3,
      "fixtureBytes": 9188679,
      "activationMs": 618.11,
      "buildPhases": {
        "totalMs": 618,
        "fetchMs": 0,
        "parseMs": 180,
        "buildMs": 438,
        "loggedFeatureCount": 50000
      },
      "primitiveCount": 1,
      "bulkMarkerCount": 50000,
      "bulkMarkerKind": "point-primitive",
      "entityCountBeforeLod": 0,
      "materializedEntities": 200,
      "firstLodSelectionMs": 107.05,
      "firstLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 32.47609999999986,
          "selection": 37.174699999999575,
          "publish": 21.488100000000486,
          "total": 91.13889999999992
        }
      },
      "moveReselectionMs": 40.77,
      "moveLod": {
        "total": 50000,
        "active": 200,
        "budgetLimit": 200,
        "computed": true,
        "walked": 200,
        "phaseTimesMs": {
          "candidateScan": 12.154300000000148,
          "selection": 17.11110000000008,
          "publish": 8.90979999999945,
          "total": 38.17519999999968
        }
      },
      "heapAfterActivationBytes": 155399296,
      "heapDeltaBytes": 103856912,
      "gcAvailable": true,
      "selectedEntityCount": 200,
      "clickHandlerRegistered": true
    }
  ],
  "limitations": [
    "Synthetic point fixtures do not include live upstream latency, browser rendering, GPU work or production data parsing costs beyond JSONL parsing.",
    "Heap deltas are Node-process estimates and do not include browser/GPU/native Cesium allocations.",
    "Use the approved browser sampler for hardware-rendered all-layer FPS and WebGL measurements."
  ]
}

``````


## Appendix 15: 2026-10-12-caregap-public-road-camera-matching-design.md

Source: `D:\Tools\repos\gods-eye-view\docs\superpowers\specs\2026-10-12-caregap-public-road-camera-matching-design.md`

SHA-256: `b87465ebc4de87a2fbb9c15d9528efcfbe5cee7831eca50ebd70ea007907f932`

``````text
# CareGap public-road camera matching

Status: approved and implemented as an offline research tool on 2026-10-12.

## Goal

Produce a research-only list of publicly documented transport-agency cameras that may help a human review a specified road route during a CareGap scenario. The list records spatial proximity and source freshness only. It does not establish road safety, facility operation, or clinical access.

## Inputs and scope

- An already available route geometry (ordered longitude/latitude line coordinates) with route source and retrieval time. The utility does not request a route or contact a routing service.
- Camera records only from an explicit allowlist of public transport/DOT catalogs. Each record must carry a stable identifier, coordinates, provider, a per-record `catalog_source_url` matching the allowlisted provider host/path, license label, and any publisher-provided frame time. A known catalog snapshot retrieval time may be attached to the snapshot or record; otherwise it stays `unknown`. The current `/api/cctv/sources` response does not include catalog URLs or timestamps, so offline input snapshots must add the source URL explicitly and only record a timestamp when known. Private cameras, ALPR, unverified catalogs, and general CCTV providers are excluded.
- A locally available facility-point snapshot for the route area, with its source/date and coverage limits. No facility status, services, beds, or capacity are inferred.

## Selection and exclusions

- Retain a camera only when its point is at most 200 metres from the supplied route geometry.
- Exclude cameras at or within 1 kilometre of any documented care-site point in the supplied facility snapshot.
- Reject missing or invalid coordinates, missing provider/source provenance, and sources outside the allowlist. Missing timestamps remain explicitly unknown; they are not filled with generation time.
- Label every retained item `pending_human_review`. Report the facility snapshot and its omissions so the exclusion is not presented as proof that no other care site is nearby.

## Output

Write an offline JSON candidate list containing route identifier/source/time, camera identifier/provider/source URL and source license label, distance from camera to route, nearest route position, catalog retrieval time, publisher frame time when supplied, facility-exclusion radius and facility snapshot provenance, and a freshness/uncertainty note. A catalog timestamp describes the saved input snapshot; it is not treated as publisher data freshness unless the source documents that meaning. Do not fetch, store, display, or classify image/video content. Do not generate alerts, dispatch, contact people, or label routes passable or safe.

## Acceptance checks

1. Cameras just inside 200 metres are included; cameras outside are excluded.
2. A camera within 1 kilometre of a documented facility is excluded even if it is closer to the route.
3. Private, ALPR, unknown-provider, malformed-coordinate, and provenance-free cameras are excluded.
4. Unknown capture time stays unknown; catalog retrieval time is not substituted for frame time.
5. Output is marked pending human review, and source limitations remain visible.
6. The implementation has no network, image, dispatch, or facility-status update path.
7. Tests cover dateline/segment-distance edge cases and preserve the “not proof of safety” language.

## Alternatives considered

- Metadata-only candidates: recommended; bounded, offline, auditable, and consistent with the current access-evidence contract.
- Human image-review UI: deferred; adds media handling and browser work beyond the immediate two-day route-matching task.
- No camera work: leaves the existing project plan's route-camera gap unresolved.

## Limits

Public camera catalogs and facility snapshots may be incomplete, stale, or imprecisely located. Source license labels are preserved as supplied and are not legal reuse determinations. Route proximity does not prove a camera sees the road segment, and a visible frame cannot verify closures, passability, care-site operation, or safety. Human review and independent authoritative access reports remain necessary.

``````


## Appendix 16: 2026-10-13-gods-eye-all-layer-performance-and-caregap-visuals-design.md

Source: `D:\Tools\repos\gods-eye-view\docs\superpowers\specs\2026-10-13-gods-eye-all-layer-performance-and-caregap-visuals-design.md`

SHA-256: `7688429a26a6dc6616920e5ee59d2efee3d558664cba7b1ef7d40ce93c9f5ce5`

``````text
# God’s Eye all-layer performance and CareGap visual system

**Status:** Written spec approved by the user on 2026-10-13; phased implementation is underway.

## Problem

God’s Eye combines many dynamic and local data layers. Its CareGap medical layers currently use generic point/orb styling that is hard to distinguish from one another, while activating many layers together can lower frame rate and increase memory use. The existing benchmark report records a combined static scene at 57.6/60 FPS with 872.2 MiB of JS heap and more than 48,000 text draws, and a combined operational scene at 39.9/43.1 FPS. Those measurements were captured on an Apple M5 in Chrome in August 2026, not on the user’s Windows machine; the operational sample also lacked live aircraft and traffic rows. They are evidence of risk, not a Windows baseline.

The implementation must make the full layer stack measurably more usable without hiding or silently disabling layers, while making the medical layer family visually distinctive and source-faithful.

## Goals

- Produce repeatable, hardware-rendered performance measurements for the current Windows target and for a reproducible fixture-backed stress scene.
- Measure the complete registered God’s Eye layer inventory, individually and in combined scenarios, including layer activation, memory and text/overlay load.
- Improve measured all-layer frame-time and activation bottlenecks without breaking layer lifecycle, source coverage, feature selection, or user-selected layer state.
- Replace generic CareGap orbs with distinct, polished symbols for documented facilities, access-gap/population cells, travel-time cells, network-context points and hazard-exposure estimates.
- Make CareGap visuals feel coherent with existing earthquake rings, camera markers, nameplates and the loading-screen orb.
- Preserve provenance, uncertainty, licensing notes and unknown facility operation/capacity. Colors and symbols must not imply verified safety, service availability, facility status, severity or capacity where the source does not establish it.
- Retain the current idle-render governor and ensure decorative motion does not force the entire globe into continuous rendering.
- Keep national facility baselines and existing layer data unchanged.

## Non-goals

- Guaranteeing a fixed FPS or zero frame loss on every GPU, viewport, browser, live-data population or hardware configuration.
- Rewriting every layer renderer before profiling shows that it is necessary.
- Automatically disabling layers, suppressing their data, or silently lowering source coverage to meet a frame target.
- Treating missing live-feed rows as evidence that a layer is cheap or that an event is absent.
- Inferring current facility operation, capacity, safety, or emergency readiness from map appearance.
- Publishing externally, contacting third parties, or claiming that the integrated project is unprecedented without separate comparative research.

## Existing architecture and evidence

- `src/renderGovernor.js` moves Cesium between continuous rendering while a real animation hold exists and request-render mode while idle. Diagnostics expose active hold owners. Any new visual animation must register and release its hold only for its actual animation lifetime.
- `src/data/localGeojsonCore.js` already batches large point layers through `PointPrimitiveCollection` and materializes only a limited LOD-active set as entities. The bulk path currently gives points a shared base style, which contributes to the generic-orb appearance.
- Earthquake rings are static geometry and earthquake overlays use a bounded collision cohort; this is preferable to per-frame re-tessellation.
- CCTV markers and nameplates use the shared screen-space overlay/collision system. The old benchmark’s largest single-layer cold activation was CCTV at about 19.6 seconds.
- `docs/PERFORMANCE.md` is a historical Apple M5 reference and explicitly says it does not establish Windows performance or provide a runnable benchmark.
- The GEV page has returned HTTP 200 locally, but the saved browser permission has blocked visual inspection. No alternate browser/CDP route may be used to bypass that block. Runtime visual/frame claims require an authorized browser session or another explicitly supported test path.

## Design

### 1. Reproducible performance baseline

Add an opt-in developer/QA benchmark that drives the existing app’s layer manager and renderer diagnostics without changing normal product behavior. It must derive layer IDs from the live registry rather than a hand-maintained partial list.

Measure these scenarios:

1. Idle globe, no optional layers.
2. Each registered layer cold-enabled alone, recording actual loaded feature/observation counts.
3. CareGap medical layers together.
4. Earthquakes, CCTV, labels/nameplates and CareGap together.
5. All static/local layers together.
6. All currently available live layers together, with each upstream’s returned row count and unavailable/missing-key state recorded.
7. A deterministic fixture-backed all-layer stress case, so performance remains comparable if public feeds change or are empty.

For each scenario, capture three repetitions after a consistent warm-up. Record OS, GPU renderer, browser/version, viewport, device-pixel ratio, foreground/focus state, cache state, frame interval distribution (median and p95), effective FPS, cold activation duration, JS heap where supported, entity/primitive/overlay/label counts, active render-governor holds, and source row counts. Keep scripted movement and rest windows separate. A run with empty or unavailable feeds is marked incomplete for that feed and is not used to claim the full operational case passed.

### 2. Profile-led optimization

Compare the Windows baseline with controlled scenario deltas and identify the largest contributors before editing renderers. Use the render-governor hold diagnostics, local GeoJSON bulk/LOD statistics, overlay collision/text counts, activation timings and browser frame timings to distinguish continuous-render cost, CPU work, GPU draw/overdraw and memory/parse cost.

Tune only demonstrated hot paths, in this order:

1. Remove unnecessary continuous-render holds and per-frame work; keep true motion correct.
2. Reduce text/label density at wide zoom with stable collision/priority rules; preserve detail on zoom, selection and accessible lookup.
3. Improve large point/overlay activation and batching, reusing current primitive collections or adding bounded LOD/cluster representations only where measurements justify them.
4. Reduce redundant CCTV/catalog setup and overlay work while retaining the same returned sources and user controls.
5. Re-run the same benchmark matrix after every optimization and compare live-source row counts to avoid false wins from missing data.

The app must leave all layers independently selectable and all source data intact. Any LOD or clustering is a display representation only; selecting or zooming into a cluster must expose its underlying records.

### 3. CareGap visual language

Use a shared visual token set with distinct symbol shapes and outline/halo behavior by data class:

- Documented health facilities: a clear clinical cross/medical glyph with source/category distinction; never a bed, open/closed or emergency-capability symbol unless that fact is explicitly sourced.
- Access-gap and population cells: a cell/density treatment that communicates the published gap/population field rather than pretending each cell is a facility.
- Travel-time cells: a separate time/access encoding with units and source vintage in the legend or detail panel.
- Network-context points: a separate infrastructure-context glyph, clearly not a medical service marker.
- Hazard-exposure estimates: a restrained hazard ring or edge treatment labelled as modeled exposure; no presentation as confirmed damage or facility outage.

Keep color-blind readable distinctions through shape, stroke and pattern in addition to color. Keep base markers static at broad scales. Apply brief, low-amplitude animation only to the loading orb, significant event markers, or selected/hovered items. Respect `prefers-reduced-motion`, visibility suspension and the existing render-governor lifecycle. Do not apply a continuous glow/pulse to every point in a large layer.

The loading-screen orb should be a CSS-composited orbital treatment around the existing God's Eye logo, with understated rings and a single focal glow. Status copy must reflect actual loading phases and must not invent percentage progress. Reduced-motion mode uses a static glow and status change without looping motion.

Earthquake rings, CCTV symbols, nameplates and CareGap symbols should share spacing, edge contrast, typography and selection-state tokens while retaining category-specific shapes. Do not alter the meaning of existing third-party layer data to make it look more dramatic.
### 4. Using God’s Eye data to improve CareGap

Use the full God's Eye registry and its documented public/local sources to find possible cross-layer context (for example, earthquakes, storms/fires, camera catalogs, dams, access/travel-time, and network context). The benchmark includes all registered layers, but a layer is incorporated into a medical analysis only after its source, retrieval time, scope, reuse terms, uncertainty and semantic meaning are recorded and reviewed. A camera frame or map marker alone is never proof of route safety or facility operation. Preserve existing India and Brazil baselines and all other national baselines.

## Acceptance checks

- The benchmark enumerates every registered layer and reports skipped, failed, empty and missing-key layers distinctly.
- It produces repeatable same-machine baselines with raw scenario metadata and three-run summaries; no result is called all-layer success when a required feed is absent.
- On the same Windows browser/GPU configuration and matched feature counts, the optimized combined all-layer case shows a measured improvement in p95 frame interval. The report also records activation and heap changes, and shows no material regression in idle or single-layer controls. If hardware or an upstream feed prevents the target, the result is reported as incomplete rather than passed. The report states exact changes and hardware limits rather than promising a universal FPS.
- Existing layer lifecycle, enable/disable, selection, source row counts, and current CareGap data remain correct. No layer is automatically disabled and no source rows are dropped without an explicit documented display LOD policy.
- CareGap symbols distinguish data classes by shape as well as color; every numeric encoding has a readable legend and source-vintage/provenance detail.
- Reduced-motion and hidden-tab behavior stop decorative animation; all render holds release after their owning animation ends.
- Focused tests and the production build pass. Visual QA is reported as blocked if saved browser access remains unavailable; it must not be claimed from source review alone.

## Rollout

Treat the work as two reviewable phases: first the benchmark and measured performance corrections, then the CareGap visual system and cross-layer styling. Keep the feature flag/QA entry point out of default user workflows until the first before/after run is recorded. Do not activate new national facility candidates or overwrite baseline files as part of visual work.

## Risks and mitigations

- Live source populations change: record row counts and use fixture-backed runs for controlled comparisons.
- Attractive color could imply unsupported clinical meaning: define semantics and legend text before styling; preserve unknown status/capacity.
- Animation could reintroduce continuous rendering: restrict motion to small visible cohorts and enforce render-governor ownership tests.
- Browser visual permission remains blocked: do not bypass it; continue unit/build checks and mark visual frame verification unresolved until access is available.
- Performance differs across machines: report results for the tested Windows hardware and retain the historical Apple M5 report as a separate reference, not a guarantee.

``````


## Appendix 17: FULL-PROJECT-REPORT-2026-10-11.md

Source: `D:\Tools\repos\sapphire\user\caregap-research\FULL-PROJECT-REPORT-2026-10-11.md`

SHA-256: `12f40f17bb717968dc461df0dbcc60598551717214c06bdbb5cf8c1f91311d19`

``````text
# CareGap + God's Eye + Sapphire: Full Project Report (start to 2026-10-11)
Compiled 2026-10-11, about 14:00 BST, for Big25cococo / Flying Sikh. No commits were made.
Sources I read: box `/workspace/caregap/{facility-accelerators.md, integration-scoping.md, STATUS.md, STATUS-tail.txt}`; on the PC (APEXAPE-BVQP7NG) `gods-eye-view\docs\caregap-integration-plan.md`, `src\data\local_data\hospitals\STATUS.md`, `caregap-alerts\caregap-quake-alerts.json`, listings of `scripts\caregap*` and `user_backups\caregap-*`, and a live process and disk check.
Items marked **[memory]** come from earlier session context and were not re-verified against a file in this run.

---
## 1. DONE

### 1.1 CareGap: Nepal and SSA baseline
- **Nepal pop layer** "Care Gaps (pop)" (`local-caregap-pop`, token 5) is wired into the God's Eye UI (11:58 BST).
  - `caregap-deserts-NPL-pop.geojsonl`: 1,553 points (gap 1,052, desert 501).
  - `access-gap-NPL-pop`: 5,413 cells, 28.8M people, 3.84% in gap+desert.
  - The `caregap-nepal-access` recipe is updated.
- **SSA population weighting covers all 49 ISOs.**
  - Population: 1,105.7M total. Gap (10–20 km) 100.5M, desert (≥20 km) 63.9M, combined 14.87%.
  - Highest shares: SDN 76.9%, GNB 61.9%, SOM 56.5%.
  - Largest absolute numbers: SDN 33.3M, COD 16.3M, ETH 14.6M.
  - `caregap-deserts-SSA-pop.geojsonl` has 139,167 points (40.5 MB, research only). The top-5,000 file covers 60.8M people.
- **Combined UI file:** `caregap-deserts-pop.geojsonl` has **11,553 cells** (NPL 1,553 + SSA-top 5,000 + LMIC-top 5,000), per the integration plan.

### 1.2 LMIC tranche, wave 1 (14 countries)
- The 14 countries are IND, IDN, BGD, PAK, PHL, BRA, MEX, EGY, AFG, YEM, VNM, THA, COL and PER. Each has HOT OSM geometry plus a WorldPop pop-join (`lmic-tranche/PROGRESS.json`: 14/14).
- LMIC headline: 2.85B people, 275M in the gap band and 241M in the desert band, **18.1% combined**.
- `caregap-deserts-LMIC-pop` has 523,794 points, with a top-5,000 file.

### 1.3 Overture Places gap-fill (release 2026-09-23.1, all 14 countries)
Every tranche country now has `access-gap-<ISO>-overture-merged` grids.

| ISO | Overture | HOT | New | Merged | Median km |
|---|---:|---:|---:|---:|---:|
| IDN | 35,070 | 4,303 | +33,680 | 37,983 | 15.29 |
| BGD | 7,349 | 2,880 | +6,705 | 9,585 | 4.9 |
| PAK | 7,341 | 3,118 | +6,728 | 9,846 | 21.07 |
| PHL | 21,219 | 3,531 | +20,041 | 23,572 | 6.43 |
| MEX | 48,061 | 6,242 | +46,649 | 52,891 | 17.96 |
| EGY | 12,891 | 747 | +12,741 | 13,488 | 47.37 |
| YEM | 475 | 3,166 | +429 | 3,595 | 15.12 |
| THA | 49,283 | 2,684 | +47,670 | 50,354 | 3.16 |
| COL | 9,565 | 2,068 | +9,135 | 11,203 | 27.61 |
| PER | 8,205 | 7,299 | +7,771 | 15,070 | 12.28 |

IND Overture geometry: 214,369 facilities, 111,416 cells, median 4.16 km, 5,670 desert cells.

**Overture-merged WorldPop pop-joins** (% of population in gap+desert, then population-weighted median distance):

| ISO | Gap+desert | Pop-weighted median |
|---|---:|---:|
| VNM | 52.03% → **5.65%** | 1.88 km |
| AFG | 70.63% → **62.44%** | 18.52 km |
| BGD | 3.137% | 2.98 km |
| PHL | 5.088% | 1.56 km |
| PAK | 21.561% | 4.34 km |
| IDN | 9.444% | 1.83 km |
| YEM | 4.387% | 2.35 km |
| THA | 0.538% | 1.22 km |
| COL | 15.117% | 1.92 km |
| EGY | 2.094% | 1.68 km |
| PER | 5.371% | 1.24 km |
| MEX | 6.047% | 1.03 km |

HOT-only `-pop` files were not overwritten. Merged layers may be ODbL derivatives.

### 1.4 Government registries
- **BRA CNES** (opendatasus bulk, 2025-06-11 snapshot):
  - 574,006 rows, of which 456,122 are active and geocoded.
  - Hospital plus PHC: 62,613 (8,047 hospitals, 54,566 PHC).
  - Deduplicated against HOT+Overture (101,481): 6,961 matched, 55,652 new, giving **157,133** facilities.
  - Grid `access-gap-BRA-cnes-merged`: median 17.76 km (overture-merged was 28.29 km). Population 205.3M, 2.798% in gap+desert, population-weighted median 0.85 km.
- **IND NIN 2025 + NHP:**
  - NIN 165,548 plus NHP 10,672, minus 50 duplicates, gives 176,170 government facilities.
  - Against OSM+Overture (215,531): 11,755 matched, 164,415 new, giving **379,946** facilities.
  - Grid `access-gap-IND-gov-merged`: median 2.3 km. Population 1,365.4M, 0.337% in gap+desert, population-weighted median 1.34 km.
- **Preferred grids:** BRA = cnes-merged, IND = gov-merged.
- **HAPI:** there is no health-facility endpoint. HDX has HOT data only for 13 of the 14 countries (`HAPI-COVERAGE.md`).

### 1.5 SSA accelerators (CC BY: GRID3 COD v9.0, GRID3 NGA v3.0, 3iS ETH, WHO SSD MFL Apr 2025)
New `access-gap-<ISO>-accel-*` files. They are not wired into the UI.

| ISO | Facilities after merge | % pop in gap+desert (old → new) |
|---|---:|---|
| COD | 49,203 | 18.81% → 4.66% |
| NGA | 48,620 | 2.58% → 1.03% |
| ETH | 45,545 | 12.74% → 4.50% |
| SSD | 2,684 | 40.40% → 35.06% |

Caveats: the NGA source covers only 24 of 37 states, and the ETH data may still contain duplicates.

### 1.6 Research and scoping docs
- `facility-accelerators.md` reviews Overture, HDX/WHO MFLs, Healthsites, national MoH registries, geocoding policy, Open Buildings, and follow-up national MFLs.
- `integration-scoping.md` covers:
  - routing engines (recommends Valhalla on WSL2)
  - Geofabrik PBF sizes for 25 countries (~11.8 GB total)
  - the MAP/Weiss travel-time baseline
  - Sentinel-2/GIBS/Wayback imagery QA
  - HydroRIVERS/GRanD/GOODD dams. Recommended order: MAP baseline, then dams, then S2 QA, then Valhalla.
- `docs\caregap-integration-plan.md` (God's Eye) inventories 32 layers, ranks 7 combinations (quake, cyclone, fires, OSRM, imagery, road cams, dams), and sets ethics guardrails: no network or Shodan mapping of facilities, no surveillance, aggregate outputs only, human review required.

### 1.7 God's Eye alert modules
- **Token ledger fixed.** `layerStateTokenLedger.test.mjs` went from 2/8 to ledger+layerState+infrastructure **77/77 pass**, with published tokens 3, 4 and 5.
- **Quake module** (`scripts\caregap\quake.mjs`, `lib.mjs`, `data.mjs`, `fires.mjs`, `dams.mjs`, `caregap.test.mjs` plus fixtures):
  - `caregap-alerts\caregap-quake-alerts.json` was generated 2026-10-11 13:39 BST.
  - It found **6 quakes of M5.5+**: Panama M7.7/6.6/6.0/5.8, Vanuatu M6.3 and Alaska M5.5.
  - **All 6 are outside coverage, so 0 alerts.** Status is pending_human_review and `latest_recipe` is null.
- **Fires:** the cycle was skipped because there is no FIRMS key **[memory]**.
- **Storms:** `scripts\caregap-storms.mjs` (12,092 B) exists. **[memory]** It found 15 GDACS + 3 NHC storms, 3 with exposure, status pending_human_review, 8 tests passing. **No storm alert JSON was found under `local_data`.** The `local_data\alerts\` folder does not exist; only `caregap-alerts\` does.

### 1.8 Sapphire and twin skills [memory]
- Sapphire runs the "One God" persona on Azure plus free providers, with 37/37 tools.
- Twin skills: Amass, SpiderFoot, Shodan and Masscan PASS; **Nmap FAILS**. The earlier integration plan said no SKILL files were found, so this result came after the plan. The ethics guardrails still forbid using these against facility hosts.
- The AMD $100 credits form was submitted.

---
## 2. IN FLIGHT
- The quake and storm alerts are waiting for human review.
- The AMD credits confirmation email is still pending **[memory]**.
- The UI `caregap-deserts-pop` merge still uses the HOT-era LMIC/SSA/NPL tops. A refresh that uses the Overture, CNES, gov and accel data is optional and not done.
- At check time, 10 python, 12 node and 9 Grok Bot processes were running on the PC. I could not tell from the process list whether a CNES pull or a grid build was still active.

## 3. BLOCKED
- **India ABDM HFR and Indonesia SATUSEHAT** need credentials.
- **FIRMS** fires need a key **[memory]**.
- **Philippines NHFR** returns 403. **Kenya KMHFL** and **Nigeria NHFR** are unreachable from the box.
- **Nmap twin skill** fails.
- **RAM:** IND/BRA-scale pop-joins needed more than 6–8 GB free; about 4.4–5 GB was free earlier.

## 4. NOT STARTED
- MAP/Weiss travel-time sampling of the top-5,000 desert cells.
- Dams × downstream facilities (HydroRIVERS + GDW).
- Sentinel-2 STAC chip QA and the review UI.
- Self-hosted Valhalla/OSRM (no PBFs downloaded) and Photon geocoder.
- Mexico CLUES.
- KEMRI SSA list and HOT packs for the next 16 SSA countries.
- MIMU Myanmar.
- The 15-minute scheduled alert runner.
- Road-cam access routes.
- UI wiring of the SSA, LMIC-Overture and accel layers.
- A visual browser check of the UI.
- Review or quarantine of `facility-network-context-NPL-dryrun` and the `SKILL-caregap-health-network-context` file, as the ethics section asks.

## 5. DISK / BACKUPS
- **Free space (live, 14:00 BST):** C: 3.9 GB, D: 68.94 GB, E: 10.18 GB, F: 43.23 GB. C: is critically low.
- **Grok home:** `C:\APEX\.grok` (confirmed by the PC shell banner).
- **Backups** are in `D:\Tools\repos\sapphire\user\user_backups\`. There are 19 entries:
  - 110015, 112342, 113956, 114904, 115212, 121015, 121453, 122250, 122551, 122551-status, 122619, 124202, 125054
  - 1300, 1310, 131520, 132125, 133937, 134007
  - The latest was written at 13:49 BST.

## 6. PROCESS / UI STATUS
- **Processes:** see section 2.
- **UI:** layer tokens 3, 4 and 5 are published and `local-caregap-pop` is live in code. Tests passed 77/77 after the ledger fix. Not visually verified this run.

## 7. Standing caveats
- Distances are straight-line km, not travel time.
- `facility_status` is unknown unless MoH-validated.
- Licences and attribution: WorldPop CC BY 4.0; OSM/merged data ODbL; Overture CDLA/Apache/CC0; GRID3/3iS/WHO CC BY.
- No invented facilities or population figures.

``````


## Appendix 18: README.md

Source: `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\README.md`

SHA-256: `f368b9f33bceb701e819c34a212938918710ed8742962150877d9fbc585bcdf9`

``````text
# Public data tools

Runnable Python 3.10+ standard-library replacements for the five passive recipes. They read published APIs or supplied historical datasets. They never run scanner binaries, resolve target addresses, or connect to target hosts. `PARTIAL` and `DATA_UNAVAILABLE` are normal results, not test failures.

## Run

```powershell
python public_data_tools.py amass --seed who.int --max-pages 2 --output results/amass-who.json
python public_data_tools.py spiderfoot --seed who.int --offline --max-pages 2 --output results/spiderfoot-who.json
python public_data_tools.py shodan --seed who.int --offline --max-pages 2 --output results/shodan-who.json
python public_data_tools.py masscan --corpus observations.jsonl --manifest corpus-manifest.json --output results/masscan.json
python public_data_tools.py nmap --ip 192.0.2.1 --corpus observations.jsonl --manifest corpus-manifest.json --output results/nmap.json
python public_data_tools.py nmap --ip 192.0.2.1 --output results/nmap-unavailable.json
python -m unittest -v
```

Amass/SpiderFoot use Cert Spotter CT pagination and domain RDAP. Explicit known ASNs can be enriched from published RIR RDAP with `--asn AS28810` (repeatable) in Amass, SpiderFoot, and Shodan mode. Optional cached CAIDA as2org enrichment uses `--as2org file.txt.gz --organization "Massachusetts Institute of Technology" --manifest caida-manifest.json`. That produces organization-name matches, not proof that a hostname belongs to an ASN. SpiderFoot additionally emits a domain/hostname graph. Shodan mode is explicitly certificate-only: `port` and `product` stay null; optional ASN rows are separate published registry metadata. No Shodan account/API is queried.

Nmap performs an explicit-IP historical corpus lookup. Absence is `DATA_UNAVAILABLE`, not evidence of closed ports. Masscan streams normalized CSV/JSONL (optionally gzipped) into port and ASN/port **observation** histograms. It does not claim distinct host counts or representative internet-wide coverage. Raw LZR formats are not accepted directly: supply normalized data with its actual provenance/license.

## Corpus contract

Manifest is required for every local corpus, including CAIDA:

```json
{"source":"actual source URL or publisher","dataset_date":"actual snapshot date","license":"actual applicable terms; no inferred license"}
```

Normalized service rows require `ip`, integer `port` 1..65535; optional `protocol` (`tcp` default or `udp`), `asn`, `product`, `organization`, `observed_at`, `is_service`, `defense`. Set `is_service=false` for non-service fingerprints. All unknown fields are preserved in per-host results. Defense exclusions depend on supplied labels/org text and are explicitly incomplete. Inputs are locally supplied licensed data; the CLI does not infer permission to redistribute. Counts from synthetic tests are never presented as real-world coverage.

## Cache and limits

Cache uses URL-hash JSON files, atomic replacement, 1 request/second, 20-second request timeout, three attempts for retryable failures, and stale-data fallback with visible evidence. Evidence records source fetch time and whether it came from the network, fresh/stale cache, or offline fixture. CT TTL is 7 days; domain RDAP 30 days; RIR autnum 14 days; CAIDA snapshot policy is 90 days (supplied file is not downloaded or automatically refreshed). Default CT budget is three pages; completion requires an empty pagination page. API response cap is 200 MiB. No giant corpus downloads are performed. `--offline` permits cached reads only. Every observation includes source, collected time, observed time where known, and an honest unverified-license note for public API data.

## Prior cloud reports versus PC implementation

The prior cloud `/workspace/...` tools and output datasets have not been recovered onto this PC. Existing local FAT-BACKUP tests remained PENDING; their claims are not copied into this package. This implementation has independent synthetic unit tests and a separately recorded bounded public-API demonstration. A fixture test pass proves behavior, not global dataset completeness. Nmap without an appropriate corpus remains unavailable. The optional local God's Eye report bridge below imports metadata summaries only; these records have no validated facility coordinates and are never spatially joined to CareGap sites.

## Optional local God's Eye report bridge

After producing one of the five JSON reports, import its sanitized summary into the local God's Eye CareGap panel:

```powershell
python D:\Tools\repos\gods-eye-view\scripts\import_public_tool_report.py D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\results\shodan-who.json
```

The importer accepts only the five known modes and reports with `active_scans: false`. It stores the latest metadata-only summary per tool (status, counts, dates, sources, license notes, limitations) in the local God’s Eye data tree; it does not copy domains, IPs, row details, or credentials. The panel labels these as **non-spatial public-data reports**. It does not geocode or associate a host, ASN, historical observation, camera, or network city with a medical facility. CT/RDAP refreshes remain explicit runs; Masscan/Nmap remain historical-corpus analysis. Refresh or re-import only when a new report has been produced.

``````


## Appendix 19: VERIFICATION.md

Source: `D:\Tools\repos\sapphire\user\caregap-research\public_data_tools\VERIFICATION.md`

SHA-256: `48db17eae397c9d7783491b4b0ff2b5dac2078f3af98417e106a578851281d81`

``````text
# PC package verification

2026-10-13: Re-ran Amass, SpiderFoot and Shodan with `--offline` against the existing explicit `who.int` public-record cache; no network request or target probe. Results remain PARTIAL: 223, 223 and 222 rows. The existing cache's actual CT fetch times are preserved in the new reports (2026-10-12 07:19 +01); CT/RDAP entries are marked fresh by their configured TTLs. Imported the three reports into God's Eye using the metadata-only bridge. The bundled summary now has all five modes, all `active_scans=false`, and zero null `fetched_at` entries; raw hostnames/IPs remain absent. Masscan/Nmap retain the 2020-08 corpus vintage and prior observation counts. Bridge tests: 6 PASS.

2026-10-13: `python -m unittest -v` - **18 tests PASS** using synthetic fixtures. Added checks for explicit ASN enrichment in Shodan mode and cached source-fetch timestamps. CT certificate `not_before` is now reported as certificate validity start, not observation time. No live API request or target probe was run for this update.

2026-10-12: `python -m unittest -v` — **17 tests PASS** using synthetic fixtures. Tests cover all five tool modes, CT pagination and duplicate/domain filtering, RIR autnum validation, CAIDA name lookup and defense exclusion, cache stale/offline fallback, error handling, atomic rollback, historical corpus validation, JSONL and gzipped CSV, Nmap missing coverage/dedup/result caps, and Masscan service/ASN histograms.

Historical child-sandbox attempt: `python public_data_tools.py amass --seed who.int --max-pages 2 --output results/amass-who.json` returned **DATA_UNAVAILABLE** because that child process's network sandbox denied outbound sockets (Windows error 10013). No certificate or RDAP rows were fabricated.

Parent-host follow-up on 2026-10-12 used a fresh cache for the bounded public CT/RDAP run and local offline checks for the remaining modes. Amass returned **PARTIAL** with 223 rows and 3 evidence records at the two-page cap; SpiderFoot offline returned **PARTIAL** with 223 cached certificate-name records; Shodan offline returned **PARTIAL** with 222 certificate-only records and no ports/products; Masscan completed over the supplied LZR prefix with 1,015 historical service observations and 72 ASN/port histogram rows; Nmap completed with 17 historical observations for one corpus-covered explicit IP. All five outputs report `active_scans=false`. These are bounded demonstrations, not completeness claims or current host status. The LZR-derived local output remains subject to the publisher's non-commercial terms; no raw output is redistributed.

Current dataset coverage:

- Amass/SpiderFoot: implementation tested; parent performed a fresh bounded CT/RDAP run and an offline cached SpiderFoot run; both returned honest PARTIAL results at the two-page cap.
- Shodan: certificate-only capability; no port/product corpus; always labels that limitation.
- Masscan: normalized historical corpus aggregation tested and run locally against the available non-commercial LZR prefix (1,015 service observations); output is partial, port/order biased and not current.
- Nmap: normalized historical explicit-IP lookup tested and completed for one corpus-covered IP (17 historical observations); without a covered IP/corpus it returns DATA_UNAVAILABLE. It does not resolve WHO addresses or synthesize services.
- CAIDA/RIR: fixture-tested parsers; no new CAIDA download and no real RIR response verified in this child run.

No scans, live target probes, giant downloads, schedulers, or global map edits performed. Prior local skill backup checklists were left untouched: they remain PENDING. Prior cloud reported test statuses are historical evidence, not the status of this new implementation.

``````


## Appendix 20: STATUS.md

Source: `D:\Tools\repos\sapphire\user\caregap-research\STATUS.md`

SHA-256: `db75424787e45e7c0a4c3c2bd72b88760f209a4355957c5a224dd3dfc20542ee`

``````text


## 2026-10-12 03:26 BST — OSM Overpass clinical merge SWZ/STP (no HDX Healthsites package)

### Inventory finding
- All high-gap SSA Maina countries with HDX Healthsites packages already have PASS evidence (47/49 ssa-by-country).
- Candidates GHA/CMR/MWI/RWA/TGO/BEN/SLE/ZWE already merged earlier this session.
- Remaining without HDX Healthsites package: **SWZ, STP** (live package_show 404 for eswatini/swaziland/sao-tome* slugs; org:healthsites search count 0).

### Done this run
- OSM Overpass clinical amenities (hospital/clinic/doctors/health_post/healthcare; pharmacy excluded) merged into Maina for **SWZ, STP** (ODbL + Maina CC0); access-gap rebuilt cell_deg=0.05; WorldPop pop-join; SSA deserts + UI caregap-deserts-pop preferred rebuild.
- Evidence: `D:\Tools\repos\sapphire\user\caregap-research\{ISO}_HEALTHSITES_EVIDENCE.json`
- facility_status remains **unknown** (not invented).
- Nepal untouched.

### Metrics (fac file lines; %pop gap+desert; pop-wt median km; new merged; cell_deg)
| ISO | fac before->after | %pop gap+desert | pop-wt med km | merged | cell |
|-----|-------------------|-----------------|---------------|--------|------|
| SWZ | 132 -> 198 | 4.462 -> 4.274 | 4.14 -> 3.78 | 66 | 0.05 |
| STP | 50 -> 77 | 0.579 -> 0.579 | 1.22 -> 1.22 | 27 | 0.05 |

### Paths / licenses
- Backups under `D:\Tools\repos\sapphire\user\user_backups\caregap-*` (per-ISO + UI `D:\Tools\repos\sapphire\user\user_backups\caregap-20261012-032600`)
- UI deserts-pop: 11551 feats / 3627468 bytes
- Nepal: hospitals=7301; %pop gap+desert=3.792 (PASS untouched)
- C free ~ 13.23 GB (rule ≥10 GB)
- Licenses: OSM ODbL; Maina CC0; WorldPop CC BY 4.0

### NEXT
- No further SSA Maina countries lack open Healthsites/OSM clinical merge path for HDX packages.
- Keep BRA/IND HOT-only grids as baselines; optional PeeringDB/travel-time UI if FreeRAM allows.
- Do not invent facility_status without MoH registry.


## 2026-10-12 03:43 BST — OSM Overpass clinical merge VNM (no HDX Healthsites package)

### Inventory finding
- Nepal re-verify PASS: hospitals=7301; access-gap-NPL-pop cells=5413; %pop gap+desert=3.792; sha match LATEST evidence.
- EGY/MEX already had Healthsites PASS evidence; BRA/IND kept as HOT-only baselines (no Healthsites merge).
- Remaining LMIC overture-merged without Healthsites evidence: **VNM** (prior SKIP_NO_HDX_PACKAGE).

### Done this run
- OSM Overpass clinical amenities (hospital/clinic/doctors/health_post/healthcare; pharmacy/dentist/lab/veterinary excluded) merged into overture/HOT facilities for **VNM** (ODbL); access-gap rebuilt cell_deg=0.05; WorldPop pop-join (lowmem); UI caregap-deserts-pop preferred rebuild=yes.
- Evidence: `D:\Tools\repos\sapphire\user\caregap-research\VNM_HEALTHSITES_EVIDENCE.json`
- facility_status remains **unknown** (not invented).
- Nepal untouched. BRA/IND HOT-only untouched.

### Metrics (fac file lines; %pop gap+desert; pop-wt median km; new merged; cell_deg)
| ISO | fac before->after | %pop gap+desert | pop-wt med km | merged | cell |
|-----|-------------------|-----------------|---------------|--------|------|
| VNM | 17875 -> 18853 | 5.647 -> 5.133 | 1.88 -> 1.81 | 978 | 0.05 |

### Paths / licenses
- Backup: `D:\Tools\repos\sapphire\user\user_backups\caregap-20261012-034352`
- Facilities: `D:\Tools\repos\sapphire\user\caregap-research\lmic-tranche\overture\facilities-VNM-merged.geojsonl`
- Access-gap-pop: `D:\Tools\repos\gods-eye-view\src\data\local_data\hospitals\access-gap-VNM-overture-merged-pop.geojsonl`
- UI deserts-pop: 11551 feats / 3627452 bytes (before UI=11551)
- Nepal: hospitals=7301; %pop gap+desert=3.792 (PASS untouched)
- C free ~ 13.24 GB (rule ≥10 GB)
- Licenses: OSM ODbL; prior Overture/HOT ODbL; WorldPop CC BY 4.0

### NEXT
- No remaining LMIC overture-merged countries lack Healthsites/OSM-clinical evidence except intentional BRA/IND HOT-only baselines.
- Optional: PeeringDB/travel-time UI if FreeRAM allows; do not invent facility_status without MoH registry.


## 2026-10-12 04:01 BST - PeeringDB network-context expansion PAK/SDN/SOM (beyond NPL)

### Inventory finding
- Priority A closed: only BRA/IND HOT-only baselines lack Healthsites evidence (NPL has own verify PASS).
- Nepal re-verify PASS: hospitals=7301; access-gap-NPL-pop cells=5413; sha match LATEST; %pop gap+desert=3.792 untouched.
- Priority B: expand PeeringDB city/admin network-context for high-gap CareGap countries with PeeringDB fac/ix.

### Done this run
- Passive PeeringDB API cache fac/ix for AF/SD/SO/PK/ET/YE/CG/SS/NG/CD (AFG=0 fac skipped).
- Built facility-network-context + access-gap-network-context for **PAK, SDN, SOM** (city/admin/country join; disclaimer on every feature).
- Refreshed global/network-context-global.geojsonl city points for PAK/SDN/SOM; removed legacy PK/SD/SO iso2 rows.
- facility_status remains **unknown** (not invented). No hospital scanning.
- Nepal untouched.

### Metrics
| ISO | fac netctx feats | city-hit facs | matched cities | gap netctx feats | PeeringDB fac/ix |
|-----|------------------|---------------|----------------|------------------|------------------|
| PAK | 11428 | 1170 | karachi/lahore/islamabad/multan/gujranwala/bhalwal | 2500 | 19/3 |
| SDN | 262 | 80 | khartoum/port sudan | 2500 | 3/1 |
| SOM | 840 | 107 | mogadishu/berbera | 2500 | 2/1 |

### Paths / licenses
- Backup: D:\Tools\repos\sapphire\user\user_backups\caregap-20261012-040030
- Evidence: D:\Tools\repos\sapphire\user\caregap-research\PEERINGDB_NETCTX_EVIDENCE_LATEST.json
- Outputs under D:\Tools\repos\gods-eye-view\src\data\local_data\hospitals\facility-network-context-{PAK,SDN,SOM}.geojsonl
- Sidecars: D:\Tools\repos\sapphire\user\caregap-research\peeringdb-city-sidecar-{PAK,SDN,SOM}.json
- Nepal: hospitals=7301; %pop gap+desert=3.792 (PASS untouched)
- C free ~ 14.20 GB (rule >=10 GB)
- Licenses: PeeringDB AUP/data terms (attribution; no scrape abuse); Maina CC0 (SDN/SOM fac); Overture/HOT ODbL (PAK fac)

### NEXT
- Optional: PeeringDB for more high-gap ISOs (ETH/COG/COD/NGA/YEM/SSD already cached).
- Do not invent facility_status without MoH registry.
- Keep BRA/IND HOT-only baselines.

``````

## Google Maps integration continuation - 2026-10-13

- Added on-demand global corroboration for selected Nepal and sampled worldwide Overture health-facility points. No separate comparison screen, bulk prefetch, marker-coordinate replacement or persistent Google content cache was added.
- Added POST /api/google/health-site-check using the existing server-only Google key resolver, same-site gate and shared Google request limiter. Matching requires healthcare category, distinctive source-name agreement and proximity within 250 m; ambiguous or unmatched results remain unknown.
- Google Places fields include business closure status, current openNow, weekly hours, address, contact, website and reported wheelchair entrance access. All Google content appears with Google Maps attribution in the existing detail panel, separately from source/field evidence.
- Google Routes checks driving access to the matched Place ID when Directions A exists. Missing origin means not checked; routing failure means unknown; no route returned does not imply no facility. Source coordinates and existing OSRM map routes remain unchanged. Directions A changes, clear and swap update the check.
- Street View metadata checks nearby outdoor panorama availability within 50 m, preserves actual capture date and copyright, and never claims that panorama availability proves the clinic is in view or currently operating. No image was automatically interpreted as physical verification.
- Google has no guaranteed global six-month imagery refresh. Google Street View and satellite/aerial basemaps are historical, not real-time: https://www.google.com/streetview/policy/ and https://support.google.com/earth/answer/6327779/how-images-are-collected?hl=en
- Live local endpoint answered HTTP 200 with status not_configured: no usable Google server key is currently configured. Activation requires GOOGLE_MAPS_SERVER_API_KEY (or existing shared GOOGLE_MAPS_API_KEY fallback) with Places API (New), Routes API and Street View Static API enabled. No credential values were read into this note; no live facility verification is claimed.
- Validation: 49 combined focused tests passed, then 7/7 Google-specific tests passed including the added historical Street View case. Production build passed (811 modules, 26.70 seconds); existing large-chunk warning remains. HTTP 200 confirms the new client module is served by localhost:4173. Live Google results are still untested because the API key is absent.

## Independent working-state check - 2026-10-13

- User requested a current check of all recent health-site, marker, Directions and Google integration work.
- Independent review found two shared-panel lifecycle bugs: disabling an unrelated health layer hid the active site panel, and delayed Google/imagery updates reopened a panel explicitly closed by the user. Both fixed using owner/site identity and explicit reselection, with display:none overriding inline flex; a focused regression test covers both. Independent re-review passed with no further actionable findings in the scoped review.
- Latest focused suites: 46/46 passed (Google checks, panel lifecycle, local bulk points/camera selection, evidence and Directions). Independent panel/Google suites: 8/8 passed. Production build: PASS, 811 modules, 39.64 seconds. Existing large chunk warning remains.
- Live localhost:4173 website HTTP 200. OSM Directions returned a real driving route near the Nepal test view: 1,194 m / 105 seconds, route geometry and maneuver steps present.
- Live NASA CMR HLS metadata query returned seven actual Sentinel-2/Landsat acquisition days for the Nepal test box, no catalog errors. Newest actual HLS acquisition returned: Sentinel-2 S30 2026-10-06; Landsat L30 2026-10-04. Automatically generated daily overview candidates were not counted as proof of actual acquisitions. Thumbnail/image content and facility condition were not verified by this metadata check.
- Live public CCTV catalog returned 3,724 records. This is catalog availability, not confirmation of each live camera frame.
- Google setup API confirms GOOGLE MAPS set:false. Live health-site-check endpoint still returns not_configured, route not_requested. No live Google Places/Routes/Street View verification is operational until a usable server key is configured with the corresponding APIs.
- Chrome URL is at roll=0 / top-down Nepal view. Native observation succeeded once, but later interaction was interrupted by minimization/user input; browser extension inspection still timed out. No live marker-click/visual pass is claimed. The application cannot yet be described as working 100 percent.

## Google Cloud activation completed - 2026-10-14
User approved enabling Places API (New), Routes API and Street View Static API, creating a dedicated key restricted to those APIs, saving it only in server configuration, and a few live tests. Live console confirmed all three services enabled in plasma-galaxy-511521-h7. Created Gods Eye facility checks server with exactly these three API restrictions; application restriction remains None (no fixed server egress IP configured). Existing Agent Platform credential unchanged.
Saved GOOGLE_MAPS_SERVER_API_KEY through loopback /api/setup/keys; success HTTP 200, server restarted. Credential value is not recorded here. .env remains ignored by Git.
Live end-to-end endpoint results: Janapriya Hospital original record was not matched; Street View metadata available within 15 m, capture May 2025, copyright nepal home search. Sishuwa Hospital original spelling did not pass strict name matching. A separate provider-name test using Shishuwa Hospital monsun marga at the same coordinates matched the listing (0 m), returned operational/open-now, phone, weekly hours and accessible entrance; Google Routes returned 823 m, 137 s. Street View at that hospital unavailable. These are provider-listed observations, not physical inspection or proof of current clinical operation. No dataset alias was silently added; unmatched source records stay unconfirmed.
Configuration proof screenshot saved at C:/Users/jasde/Documents/Codex/2026-10-13/can-you-access/outputs/google-server-key-restricted.png, without key value. No bulk globe scan performed. Existing 46 focused tests and production build passed before credential activation; actual Google Places, Routes and Street View metadata now tested successfully. Interactive map marker/camera-flip visual verification remains outstanding from the prior browser-control limitation.

## Global evidence / vehicle-access continuation - 2026-10-14
User requested global unmatched-location completion and combining all evidence with routing/vehicle access (clarified explicitly). Proposed bounded on-demand design pending approval under brainstorming skill; no bulk paid scan performed. Audit: Nepal 7301 records, 393 without source names, zero attached verification_evidence. Global overview 38238 records, 231 country codes, zero attached verification_evidence, all missing property-level IDs. Field-report current fallback therefore risks sharing an empty key among overview records; proposed deterministic site identity fix. Upstream summary 5202717 rows/238 codes is not equivalent to full overview display or verification. Proposal saved in docs/superpowers/specs/2026-10-14-global-medical-evidence-and-vehicle-access-design.md.
Chrome agent-created localhost tab 1698116079 loaded the app and 7301 Nepal records. UI coordinate-search attempt and subsequent screenshot/AX observations hit CDP Emulation.setFocusEmulationEnabled timeout. No live marker-click or map-stability pass claimed. No security/browser warning bypass used.

## Approved global on-demand checks implemented - 2026-10-14
User approved the on-demand design, then clarified candidate information should be shown as what each source reports, without blanket unchecked wording. Implemented ID-less site report identity from layer, source point coordinates (6 decimals) and source name; source IDs retained; legacy empty-ID reports are never silently reassigned. Global sampled points now isolate reports. Route button places original source location as Directions B, enables existing layer, and prompts for A. Google checks follow car/foot/bike modes; mode changes trigger refreshed checks. Google source summaries show distance and travel minutes, preserve traffic-unaware semantics, and do not infer ambulance/vehicle clearance or road safety.
Nearby Search now filters medical types. Places and Street View metadata requests run concurrently. Strict matching remains internal, while up to three nearby compatible medical listings show their own Google-reported business/open status, phone, address, website, hours and wheelchair entrance data under each listing name. Removed blanket unknown/unchecked wording from those provider rows; no candidate status is silently assigned to a different facility. Source-record status remains source attributed. Satellite/camera/field evidence continues in the same panel; imagery remains dated context.
Live test at original Sishuwa Hospital coordinates returned Shishuwa Hospital monsun marga (0 m), Google operational/open, phone +977 61-560004, weekly hours and accessible entrance; url shishuwa (86 m), Google operational/open, phone +977 985-6013598 and weekly hours. Original geometry unchanged. 49 focused tests passed; production build passed (812 modules, 43.66 s), existing large-chunk warning. Additional candidate contact/hours/accessibility regression checks passed. Chrome loaded the updated local app but Page.getFrameTree timed out on the live observation; marker-click visual verification is still incomplete. No globe-wide physical verification or bulk paid scan performed. Global layer remains a sampled overview (38238 points, 231 codes), not every medical location on Earth.

## Optimization continuation checkpoint - 2026-10-14

### User request and scope
User prioritized fast startup, lower RAM use, and loading all layers; authorized focused optimization/reengineering while preserving source coverage. Work follows the already approved 2026-10-13 all-layer performance design. User then requested this checkpoint before continuing. No global physical verification, bulk Google scan, universal FPS guarantee or full live all-layer pass is claimed.

### Changes now saved in source
1. src/data/localgeojsonCore.js: bulk overview records defer tip Cartesian objects, scratch tip and double-buffer stem arrays until detail is visible/selected. Added ensureLocalStemGeometry.
2. Added _builtBulkRecords tracking. LOD eviction removes off-cohort detail entities, popup copy, geometry buffers and their contexts instead of accumulating them as the map is explored. Selected detail survives; every source overview marker remains. Disable/destroy clear resources.
3. Mixed-geometry batching: actual Nepal dataset has 7301 features (6487 Point, 811 Polygon, 1 LineString, 2 MultiPolygon). Its mixture previously excluded the entire layer from bulk rendering. Point features now use the bulk collection when their count qualifies; original polygons/lines are parsed with Cesium, moved into the same source, and retain geometry, styling, selection contexts and analytical records. Full source count retained. Shape contexts survive bulk-detail eviction.
4. Fixed cancellation ownership during pending mixed shape parsing and bulk build yields. A finally block removes the unpublished source and any pending primitive if destroy occurs before source commit.
5. src/maps/startupChoice.js: valid shared OSM/Esri/Bing views no longer wait for an unused initial Google3D tileset. Default and explicitly photoreal views preserve previous startup choice. Bing still requires its credential. Invalid links do not activate a bypass.
6. src/maps/defaultSources.js and src/app/scene.js: lazy Google3D factory keeps that map selectable and acquires it when requested. It guards cancellation, retains normal controller resource ownership, and enables collision on acquired tilesets.
7. src/maps/imageryHost.js adds followImageryHost; src/app/tools.js subscribes Recent Imagery to the current map tileset with teardown. This fixes late Google3D draping. Weather already obtains the live host dynamically.
8. src/app/startupChrome.js: after map/control construction, a 2000 ms cap hides the blocking startup cover while slow shared-camera/layer restoration continues. No restore promise is falsely settled or cancelled. Welcome still waits for actual restoration; timers/listeners are cleaned on shutdown.
9. Updated focused regressions in src/data/localGeojsonBulk.test.mjs, src/maps/startupChoice.test.mjs, src/maps/controller.test.mjs, src/maps/imageryHost.test.mjs, src/standalone/startupChrome.test.mjs. Corrected preexisting localGeojson diagnostics expectation to include overlayEntryCount=150.

### Measured evidence
Fresh Node fixture benchmark (real Cesium value objects, mock viewer; no browser/GPU/FPS measurement):
- docs/performance/optimization-baseline-2026-10-14.json
- docs/performance/optimization-lazy-geometry-2026-10-14.json
- docs/performance/optimization-final-2026-10-14.json
Three measured repetitions and one warmup per size. Baseline vs final lazy-detail phase:
6000 points: activation median 88.90 -> 139.13 ms; retained heap 12.64 -> 10.45 MiB; first LOD 49.18 -> 65.14 ms. Small-case timing regressed/varied; do not claim universal acceleration.
25000 points: activation 352.61 -> 335.39 ms; retained heap 52.54 -> 43.38 MiB; first LOD 58.25 -> 57.55 ms.
50000 points: activation 1029.87 -> 514.13 ms; retained heap 74.44 -> 56.13 MiB; first LOD 181.35 -> 86.85 ms. Roughly 50% faster activation and 25% less retained heap in this fixture.
All point markers retained, with 200 detail entities in those fixture views. These files predate the subsequent mixed-geometry/cancellation additions; rerun latest-source benchmarks before presenting them as final-version measurements. They exclude browser/GPU/native memory and live upstream latency.

### Validation and independent review
- 155 broader local/LOD/startup/maps/application/source-composition tests passed before the last host/cover/mixed changes; registry test retains all 40 catalog layers.
- 48 imagery-host/Recent Imagery tests passed after the late-host fix.
- 14 cover/host/bulk tests passed after the cover timeout; independent cover review also passed 5/5.
- 51 local/mixed/evidence tests passed after mixed batching, before the final cancellation regression.
- Latest src/data/localGeojsonBulk.test.mjs: 6/6 passed, including actual Cesium polygon preservation, all 6001 analytical records, shape context retention, selected point survival and destroy while shape parsing is deferred.
- Latest completed production build before mixed/cancellation additions: 813 modules, 46.29 s, existing >1500 kB chunk warning. Latest mixed/cancellation source still needs final production build and combined regression run.
- Independent optimization reviewer initially found late imagery-host/collision gaps: fixed and reviewed PASS. Then found an unpublished-source orphan on destroy during shape parsing: fixed with finally cleanup and delayed-parse regression; independent re-review of this last fix remains pending.
- Chrome existing tab1698116084 was inspected through supported CUA. AX showed the cover still saying Restoring shared view, motivating bounded cover release. Reload and screenshot attempts later timed out on supported CDP calls. No alternate automation bypass used. Live marker interaction, hardware FPS, browser RAM and all-layer load completion are NOT verified.

### Exact next work
1. Re-review latest mixed-source rollback/cancellation with optimization_review agent; do not let agents edit shared source.
2. Run the combined meaningful local/LOD/maps/startup/source registry/imagery tests and production build on the final source.
3. Rerun CPU/heap benchmark isolated from concurrent tests/builds. Investigate small-case timing rather than promising every workload improved.
4. If useful, benchmark actual Nepal mixed geometry with clearly documented Node rendering limitations; do not substitute synthetic timing for real browser performance.
5. Through authorized supported Chrome control, verify cover release, source counts, marker selection, polygon/line preservation and late Google3D imagery hosting. Capture hardware browser startup/frame/memory data and all registered layer outcomes when browser control works.
6. Further optimizations should follow measured bottlenecks (source acquisition, parsing, GPU geometry/caches, layer concurrency). Keep unavailable/missing-key feeds distinct from empty/success, preserve all layers and user selection.

All changes are local working-tree files. No commit, push or deployment claimed. Existing unrelated dirty/staged files preserved. Server-only Google key remains outside history/source; no credential value recorded here.

## Independent parallel evidence verification - 2026-10-14T07:15:34.8211030Z

- Austin metadata-only route matching is now reproducible from saved inputs. Imported D:/Tools/repos/sapphire/user/caregap-research/route_camera_match.py and reran select_route_cameras in memory with socket creation replaced by an exception; the result equals austin-route-camera-candidates.json deeply after removing only generated_at. Verified 1,009 camera metadata records, 502 route coordinates, 360 valid care points, 10 candidates, 31 near-care exclusions and 968 outside-route exclusions. Thresholds: 200 m route proximity and 1,000 m care-site exclusion. No network requests or media fetched by this reproduction; each candidate remains pending_human_review. This supersedes the earlier blanket statement that all camera inputs are absent; wider coverage, field of view, permission review and route safety remain unvalidated.
- Camera artifact generated_at=2026-10-14T07:00:48.782769+00:00; SHA256 7a11079799de5cc64c38bb19badb655b714de9111b6c8505cf3972b6e66029ca. Saved camera catalog retrieval 2026-10-14T07:00:38.901Z, route retrieval 2026-10-14T06:59:17.047Z (OSRM driving profile over OpenStreetMap), care snapshot label 2026-10-13. These are retained input timestamps, not independent validation of publisher freshness or route condition. Official Austin catalog URL retained: https://data.austintexas.gov/api/views/b4k4-adkb/rows.json. License label Public Domain / City of Austin Open Data Terms of Use is input metadata only; rights not independently reviewed. Route/care license and publisher update/acquisition dates are not established by these files. Care subset excludes office clinics and unrecorded care sites; proximity screening is limited to its 360 supplied records.
- Input SHA256: cameras 3bfa1d1da296d5d2e7f30ee42055090d01d8f9a37ccd3bbecbeee94c52b3d5f6; corridor route 1df6dbfb5b9d49c527b9407e79b34dcc75db07afe4a1fba6a9bc08b21ff1a7b6; hospital points 48c1d76a13b4c23888cd9dc04e1f28cd5553a49c4bdd10cde52420c837e233e6; facility-meta-hospitals.json 78e231b5dd58adf8344b0953c848a381c23950b44622231a238ee43a4c9724bf; matcher f3700f7f0a91de10dcf0457776d68ca4ca1bc2d976a5c741a190c772759448c7.
- Current optimization-final-2026-10-14.json bytes SHA256 80b6abd78b5d6ebb790e75bb618072039b970e63927801a9796232e817cd9b90, generatedAt=2026-10-14T06:53:24.601Z. Its actual three-run activation medians are 101.91/591.23/1566.64 ms at 6k/25k/50k; first LOD medians 55.33/130.04/219.56 ms; heap medians 10,966,168/45,493,664/58,851,664 bytes. These supersede earlier ledger values associated with a different set of file bytes. Node v24.18.1, real Cesium value objects/mock viewer, GC exposed; no GPU/browser/FPS or forty-layer smoothness claim. Artifact label alone does not establish isolation from other processes.
- Final benchmark fingerprint is stale for localGeojsonCore.js: recorded ebb4184f7f0609d4ae2191227fec7cf7274c3e6e8f015b7f48e445321aa52bd4 versus verified current 69586e876711ced9ff72c85d43156ff9f44a22b18ec13a586a4dcfbc98fa330c. LOD SHA256 579487049db58f92676f5d704e76849876cf1dd3884912f52fa2e7c75dc6144c, benchmark script f9098e007c60dd8682b0f1c211852f9f32bfcea1b26c2877b437f0b870c6a6f2 and Git HEAD 591f299d11f38a612629a274463196d57ae3862e match the artifact. This file cannot certify latest cancellation-source timings; a fresh current-source benchmark remains necessary.
- Independently recounted src/data/local_data/hospitals/hospitals.geojsonl: 7,301 features, 6,487 Point, 811 Polygon, one LineString, two MultiPolygon; SHA256 61c3db25a97cf218037bf7756c23a3f2c722ed5a5299a2366c2e3d80514b2b90. There are 814 non-point features; the claimed 818 parsed shape entities can differ from feature counts but were not reproduced here. No supporting saved benchmark for Nepal 474.17 ms activation / 101.69 ms first LOD / 87.42 MiB was found in the narrowly searched performance/research files; these timings remain unverified rather than adopted as evidence.
- Parent independently verified existing recovered hazard output: exact generated_at and research_only briefing input_generated_at=2026-10-14T06:51:59Z; ten pending briefing records; 1,573,781 core facilities, 16,876 modeled exposures, 16,568 severity >=0.35. Active/UI summary a72ce9bc0e4849919191251f7af221bf4baa52e2364fb122a6fa142a146406f5 and GeoJSONL 7196ebbabe4e8513282ea489ad45614635b626a4fc9ab192174bf3b8f7e7a84c match; active/hazard index ce344ddff8856080745fba5306982a186768620a712e89492e8647db13a402fb matches. No worker remains; OS byte lock free; existing Vite/watchdog retained, no duplicate recovery. Next scheduled hazard refresh 2026-10-14 08:28:31 BST (07:28:31 UTC). USGS/NHC live; FIRMS source fetch 06:49:50Z/raw zero remains completeness-blocked, not fire clearance; storm footprints 06:50:43Z. Lightning missing/unscored. CT/RDAP/RIR four caches remain within TTL; thirteen reports active_scans=false. No current operations, capacity, beds, closures, route safety, damage, casualty or dispatch claim established. National baselines preserved; no frames, probes, browser workarounds, external publication or third-party messages.

Run time UTC: 2026-10-14T07:15:34.8211030Z

## Parallel review and provenance queue corroborated - 2026-10-14T07:18:32.3013810Z
- Independent optimization review: docs/performance/independent-optimization-review-2026-10-14.json reports PASS; 47/47 local bulk/lifecycle/LOD tests, with a nonempty late-polygon cancellation regression asserting no copied entities, retained contexts, scene sources or primitives after destroy. Production source unchanged by review; focused test improvements only. npm run build PASS exit 0, 813 modules, 1m48s; existing >1500 kB minified chunk warning. This verifies the latest cancellation source for these focused checks, not the previously claimed broader 138/18/32 suites.
- Fresh matching-source benchmark docs/performance/independent-optimization-bulk-2026-10-14.json generated 2026-10-14T07:14:19.239Z, SHA256 bea8cb0f18be5c08ce1940636166753103e64114497a30759c38aacf8f6c1841. Current core/LOD/script/HEAD fingerprints match. Three-run activation medians 85.38/307.64/511.81 ms, first LOD 34.42/46.40/77.80 ms and heap medians 10,948,000/45,491,232/58,853,672 bytes at 6k/25k/50k. Node/mock-viewer evidence only. Google3D cache 1536 MiB plus overflow 1024 MiB matches installed SDK defaults; this is not measured process RAM or a whole-app ceiling. Concurrent restore and disabled-layer parsed-feature retention were inspected, but no forty-layer/GPU/live-browser memory or FPS claim was verified. Tuning waits for actual retained-memory and authorized browser measurements.
- Registry audit docs/registry-provenance-audit-2026-10-14.json SHA256 c73e16bdc62db31e9ab21122cf8816214ce9edacbe11eccd5da3387d705c73b0; companion .md d2bbfbbd505cc8a9a98019a655969435f53fbc46df9d904922536a81967bdcee. Agent independently reproduced Peru overlap exactly: 22,947 candidates versus 38,129 baseline points; 20,296 candidate nearest points within 250 m, of which 5,756 same normalized name and 14,540 without that name match, plus 2,651 beyond 250 m. This is not a unique duplicate-pair count or merge key. 19,970 mapped authorized, 2,953 not authorized, 24 held unknown CIERRE TEMPORAL DE PARTE; raw source has 29 such rows (five outside mapped candidate). Status equivalence and publisher coordinate confirmation remain unresolved. Input hashes unchanged after audit; no baseline/candidate rows merged or removed.
- Mexico queue advanced to conditional SCIAN predicates with missing actual DENUE schema/edition and exact six-digit allowlist held unresolved; 621 requires service typing, 622 hospital candidates, 623/624 separately typed context. No newly acquired dataset. India resource-specific rights/archive/schema gates and Brazil CC-BY versus CC-BY-ND/current archive/coordinate gates remain. Brazil stays catalog-freshness-only with June 2025 baseline intact; no download, stage, activation or redistribution. Monthly watcher retained, not rerun. Registry audit is a dated review artifact, not current operations evidence.
Run time UTC: 2026-10-14T07:18:32.3013810Z


## Sapphire (Gemini 4 Argon) + GPT-6.1 Sol Parallel Engineering & Hardware-GPU Checkpoint — 2026-10-14T08:59:00Z

### 1. Permanent Fix for Post-Reboot Proxy / Provider Collision (`:8748` vs `:8749`)
- **Root cause of post-reboot 400 error (`The 'google/gemini-4-argon' model is not supported when using Codex with a ChatGPT account`):** Prior to reboot, `gcp_argon` and `chatgpt_astra` shared port `8748`, and `"chatgpt_astra"` was listed first in `LLM_FALLBACK_ORDER` while `LLM_PRIMARY` was `"auto"`. When `astra-shim.py` bound `:8748` on startup, requests carrying `"model": "google/gemini-4-argon"` were forwarded to `chatgpt.com/backend-api/codex/responses`.
- **Permanent fixes applied:**
  1. `gcp_argon` runs on dedicated port `http://127.0.0.1:8749/v1` (`gcp-agent-proxy.py`), while `astra-shim.py` remains on `http://127.0.0.1:8748/v1`.
  2. Reordered `llm.LLM_FALLBACK_ORDER` in `D:/Tools/repos/sapphire/user/settings.json` so `"gcp_argon"` is first (`['gcp_argon', 'chatgpt_astra', 'deepseek_flash', ...]`).
  3. Added a defensive model-name guard in `C:/Users/jasde/alexandra/tools/astra-shim.py` (`build_payload`): if a request ever reaches `:8748` with `model` starting with `"google/"` or containing `"gemini"`, it automatically normalizes `model` to `"gpt-6-astra"` so the Codex backend can never reject it with HTTP 400.

### 2. `src/data/localGeojsonCore.js` Performance Re-Engineering & Cancellation Hardening
- **File SHA256:** `23d22bebc0a4cbbc1a8e6afc43f88ff215dc61aea8edf97cee918f8c3199e468` (`src/data/localGeojsonLod.js` SHA256: `579487049db58f92676f5d704e76849876cf1dd3884912f52fa2e7c75dc6144c`).
- **Mixed-geometry cancellation hardening:** Added immediate `if (_destroyed) { parsed?.entities?.removeAll?.(); return; }` after `Cesium.GeoJsonDataSource.load`, plus `removeEntityContextsForLayer(id)` and `_count = 0` in the `finally` cleanup block. Verified by `src/data/localGeojsonBulk.test.mjs` (`6/6` pass) and independent optimization review (`docs/performance/independent-optimization-review-2026-10-14.json`, `47/47` pass).
- **12 ms frame-budget time-slicing:** Updated `parseGeojsonLinesYielding` and the bulk point build loop in `src/data/localGeojsonCore.js` to yield only when `>= 12 ms` has elapsed in the current slice (while preserving custom `yieldControl`/`batchSize` test contracts), eliminating unnecessary `setTimeout(0)` timer overhead on 6k–50k datasets.
- **In-view LOD candidate pre-filtering & O(active) eviction:** Filtered `_stemRecords` by `occluder.isPointVisible(record.base)` before allocating candidate objects or computing `Cesium.Cartesian3.distance`, and changed post-selection entity hiding to iterate `priorActive` instead of re-walking all `_stemRecords`.
- **CareGap bulk threshold & GPU readback stall elimination:**
  - Lowered the bulk point threshold for CareGap layers (`isCaregapLayer(id) ? 500 : LOCAL_BULK_POINT_THRESHOLD`) so `local-caregap-netctx` (`3,660` features) uses batched `BillboardCollection` primitives instead of materializing `3,660` permanent `Cesium.Entity` instances on startup.
  - Disabled synchronous `viewer.scene.sampleHeight` GPU depth readbacks (`gl.readPixels`) on bulk point records (`record.index != null`), while preserving full `sampleHeight` behavior for non-bulk infrastructure layers (`local-datacenters`, `local-dams`).
- **Fresh Node/mock-viewer CPU & heap benchmark (`docs/performance/optimization-final-2026-10-14.json`, SHA256 `52044122a265d38e7d4d50f2bf198b2ec7530c3ee6c0cac8ebaed84787bf97f2`):**
  - **6,000 features:** activation median **`84.42 ms`** (min `80.33 ms`), first LOD **`43.25 ms`**, move reselection **`11.81 ms`**, heap delta **`10,973,080 B`**.
  - **25,000 features:** activation median **`348.70 ms`** (min `318.32 ms`), first LOD **`64.46 ms`**, move reselection **`22.08 ms`**, heap delta **`45,490,856 B`**.
  - **50,000 features:** activation median **`587.27 ms`** (min `579.96 ms`), first LOD **`135.72 ms`**, move reselection **`63.33 ms`**, heap delta **`58,862,048 B`**.
- **Real Nepal mixed-geometry benchmark (`docs/performance/nepal-mixed-benchmark-2026-10-14.json`, SHA256 `ece8047c1b5bd9ea2b0bf0af0efa65990b178d3591522232966c29afca8ba41c`):**
  - Dataset `src/data/local_data/hospitals/hospitals.geojsonl` (`7,301` features: `6,487` Point + `811` Polygon + `2` MultiPolygon + `1` LineString; Cesium expands the `814` non-point features into `818` shape entities).
  - 3-run activation `499.01–574.16 ms`, first LOD `67.89–103.17 ms`, post-LOD total entities `1,238` (`818` shapes + `420` active point stems), all `7,301` analytical records preserved.

### 3. Hardware-GPU Browser Verification (`AMD Radeon Vega 8 Graphics Direct3D11`)
- Executed `scripts/qa-overlay-baseline.mjs --hardware-gpu` against `http://127.0.0.1:4173` on `Chrome/155` (`ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics (0x000015D8) Direct3D11 vs_5_0 ps_5_0, D3D11)`):
  - **`caregap-austin` (`docs/performance/browser-webgl-qa-2026-10-14.json`, SHA256 `5f356a7682cb71db7156615795b8907b2cac90490f22ca479f5637782a7c492e`):** All 9 pure-point CareGap layers (`local-caregap`, `local-caregap-pop`, `local-caregap-traveltime`, `local-caregap-dam-downstream`, `local-caregap-netctx`, `local-caregap-fac-netctx`, `local-overture-healthcare`, `local-caregap-hazard`, `local-caregap-ind-overture`) add `0` upfront entities on toggle; total scene entities dropped from **`4,463` -> `310–830`** (`0` `LabelGraphics`, `0` primitive labels). In single-scene hardware-GPU measurement after eliminating `local-caregap-netctx` entity bloat and `sampleHeight` readbacks, `caregap-austin` reached **`16.779 ms` mean motion (`p50=16.7 ms`, `n=297` frames in `5.0 s`, ~60 FPS)** and **`16.835 ms` mean rest (`p50=16.7 ms`, `n=297`)**.
  - **`caregap-globe` (`docs/performance/browser-webgl-globe-2026-10-14.json`, SHA256 `be229d9eb0c8ad72ded3d80b1a91d40af7160f65704e031782a502dca6e6fa1e`):** Total scene entities **`943`** (`80` active LOD stems per global layer + `380` NPL fac-netctx), `201,115` batched billboards across `9` `BillboardCollection` instances, `0` errors.
  - **Next WebGL shader/primitive optimization identified for `caregap-globe`:** Because `DEFAULT_ON_LAYER_IDS` enables all 10 CareGap layers on startup (`201,115` SVG billboards across 9 `BillboardCollection`s, each running 2 passes `OPAQUE_AND_TRANSLUCENT` = `1.6M` vertex evaluations/frame), full-globe framing on integrated Vega 8 spends ~`156–294 ms`/frame in `BillboardCollection` vertex/fragment passes. Setting `blendOption: Cesium.BlendOption.TRANSLUCENT` on `BillboardCollection` / `PointPrimitiveCollection` cuts draw commands and vertex shader executions in half (`2x` speedup documented in Cesium's `BillboardCollection.js` line 119).

### 4. Hourly Hazard Refresh & NASA FIRMS `/world/2` Fix Verified
- **Root cause of `raw: 0` FIRMS wildfire count after `00:00 UTC`:** `data/global/hazard/fetch_firms.py` queried `/world/1` (current UTC day only), while NASA FIRMS `VIIRS_SNPP_NRT` and `VIIRS_NOAA20_NRT` tables lag by several hours across the UTC day boundary and `live_impact.py` requires `>= 2` acquisition dates (`len(ds) >= 2`) for its persistent industrial heat filter.
- **Fix & verification:** Updated `data/global/hazard/fetch_firms.py` (SHA256 `78086723cf33492f53389a55810114c85fa3ff9da3fb7460993cb494b3e8c8af`) to query `/world/2`.
- Both our manual canonical run (`generated_at=2026-10-14T07:38:56Z`) and the subsequent scheduled hourly run (`generated_at=2026-10-14T08:50:26Z`, summary SHA256 `313243cce05e9e0e82f1d87fa52c08b9983ea0a3fbf51cef6e758d61f612776e`) succeeded with **live USGS, live NHC, and live FIRMS (`81,928` raw fires -> `81,583` kept after volcano/urban/persistent filters)**, scoring **`119,496` modeled exposed core facilities** (`23,668` with `severity >= 0.35`).
- Rebuilt `alerts/caregap-research-briefing.json` (SHA256 `80dd4aa16bc4d87a73cc899461a1ca2e1c69b12d1f245eaccbeb24c72ab9388f`) matching `input_generated_at=2026-10-14T08:50:26Z` (`10` records, `mode=research_only`).

### 5. Offline Metadata-Only Austin Route-Camera Candidate Artifact
- Artifact `data/global/camera-route-snapshots/austin-route-camera-candidates.json` (SHA256 `7a11079799de5cc64c38bb19badb655b714de9111b6c8505cf3972b6e66029ca`) verified by both Sapphire and GPT-6.1 Sol (`1,009` Austin cameras, `502` route coordinates, `360` care sites -> `10` candidates within `200 m` of route and `> 1,000 m` from care sites, `31` excluded near care sites, `968` outside route corridor, `media_fetched=false`).

## C-drive space investigation - 2026-10-17
User reported free space falling from about 28 GB despite no downloads; clarified large files should be moved to D:, not map rendering code. Current C: free space 2.809 GiB. Existing relocations remain junctions: user .cache and .local target D:/UserMoved/jasde; npm-cache targets D:/Relocated-C/Users/jasde/AppData/Local/npm-cache. God Eye project/data remain on D:. Current source still enables mixed-geometry bulk points.
Confirmed culprit: an Apple/iTunes MobileSync/Backup device Snapshot .upload file on C: has length AND Windows GetCompressedFileSize allocated size 25,035,276,288 bytes (23.316 GiB). Created 2026-10-17 07:54 UK time; last write 08:11:36 UK. Another snapshot file is 1,521,620,228 bytes. No junction is present at Apple Computer, MobileSync or Backup. Initial directory scan saw smaller size while backup was being populated; later scan measured about26GiB apparent contents. Measured C: free space2.809GiB and unchanged file size at08:21:14 and08:21:33 UK.
AppleMobileBackup.exe PID26436 and iTunes.exe PID24372 running; sampled write/data rates zero. Windows Restart Manager returned no listed process locking the large file at that moment; this does not prove the overall backup is complete. No backup deleted, stopped or moved. Pending user approval specifically to interrupt/close iTunes and its backup process before verified relocation to D: with original path preserved. This is an active-backup integrity question, not re-requesting permission to move ordinary large files. Cache scans were read-only. Map bulk rendering is RAM behavior, not the cause of this23GiB C: file.

## Apple backup deleted with explicit user authorization - 2026-10-17
User explicitly requested closing the unwanted Apple backup and deleting it (instead of relocating it). Verified the exact identified device-backup directory was beneath the intended MobileSync/Backup root and that ancestors/contents had no reparse redirects. Closed iTunes and stopped AppleMobileBackup; verified both exited before recursive deletion. Deleted only the identified backup directory. Follow-up check confirmed backup root empty and AppleMobileBackup not running. C: free space recovered from approximately2.805GiB before stopping backup to28.779GiB after cleanup (about25.97GiB overall). The final delete command alone reported2.658GiB because stopping the backup had already released its large temporary upload. No God Eye data, project files, other application data, or unrelated Apple services deleted. No permanent change to iTunes backup preferences claimed.

## Grok Build TUI connecting repair - 2026-10-17
User requested repair of installed Alexandra Grok Build TUI, separate from OpenCode. Diagnosed successful personal authentication followed by a selected offline localhost8745 backend, then unsupported reasoning max on Grok4.7. Corrected saved default to xhigh, removed unsupported Grok4.7 max menu entry, and updated normal product launchers/model/explicit effort. Existing credentials retained; no API key added. Isolated no-tools tests with explicit high and subsequently saved-default effort both returned CONNECTION_OK (exit0). PowerShell launcher syntax verified. Running TUI itself still requires reopening; it was not killed, and its screen was not visually verified. Details: C:/Users/jasde/Documents/Codex/2026-10-13/can-you-access/outputs/grok-connecting-repair-2026-10-17.md. C: remains about28.77GiB free after prior authorized Apple-backup deletion.

## Grok dual-route correction after voice clarification - 2026-10-17
The previous route-profile fix was incomplete and briefly hid local-gateway choices. User clarified gateway Chat Completions is intentional alongside product/Responses. Restored all six affected profile sections and visibility from backup. Started existing canonical localhost8745 gateway. Fixed both Alexandra gateway starter wrappers: named parameter splatting replaces broken positional array (-Port string interpreted as integer). Verified wrapper parsing and idempotent start; healthok and127.0.0.1-only listener. Live no-tools probes: alex-46-public Chat Completions through gateway -> CONNECTION_OK/exit0; Grok4.7/xhigh product Responses -> CONNECTION_OK/exit0. Existing sign-in/credentials left unchanged, no API key added. No verified assertion about plans, billing differences or content-policy differences. Details in outputs/grok-connecting-repair-2026-10-17.md in original Codex task workspace.
