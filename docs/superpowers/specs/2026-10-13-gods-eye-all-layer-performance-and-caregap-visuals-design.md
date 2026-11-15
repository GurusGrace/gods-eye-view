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
