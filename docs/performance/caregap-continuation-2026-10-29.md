# CareGap performance and integration evidence — 29 October 2026

## Verified repairs

- Navigation-quality provider startup now returns no post-start callback.
  Returning the Connect application had stopped Vite during startup. Four
  source/proxy tests pass, including a regression for that return value.
- The local layer-data cache registers before Vite's default static handlers,
  without returning the Connect application. Raw/gzip delivery, ETag/304,
  traversal rejection, and middleware registration tests pass. The running
  application answered the actual Overture overview HEAD request with HTTP
  200, the intended GeoJSON-sequence content type, ETag and encoding variation.
- Wheel easing now uses elapsed wall time after a delayed frame rather than
  limiting every interval to 64 ms. A 600 ms delayed-frame regression failed
  before this change and passed afterward. Ten wheel, resolution and render
  pump checks pass. This addresses a prolonged camera tail, not low FPS itself.
- Nearby source coordinates remain separate instead of being rounded into an
  approximately 11 m co-location grid. Existing bulk regression preserves
  those points, original polygons, picking, selection and cleanup.

## Discarded experiment

Reusing one horizon test per record and hoisting the candidate distance limit
passed 39 selection/lifecycle tests, but the timing comparison did not show
consistent gains. That experiment was removed. The core source hash returned
exactly to the baseline fingerprint.

Node/mock-viewer candidate-scan medians, milliseconds:

| Source records | Baseline | Experiment |
|---:|---:|---:|
| 6,000 | 284.43 | 375.72 |
| 25,000 | 852.44 | 1,236.33 |
| 50,000 | 238.71 | 267.38 |

Each artifact contains three repetitions and source fingerprints. Runs were
separate and the machine had competing load; this is not a controlled causal
speed estimate. Evidence:

- `work/caregap-smoothness-2026-10-29.json`
- `work/caregap-smoothness-horizon-2026-10-29.json`

## Live browser observations

Two six-second wheel samples retained six enabled layers. They recorded large
frame gaps around one second and sample averages of 3.17 and 2.33 rendered
frames per second, including deliberate idle portions. Measured renderer/main
thread work accounted for substantially less than the complete sample window.
Native foreground validation timed out; foreground/occlusion scheduling and
system contention remain unresolved. These results do not establish the
continuous-motion FPS, all-layer performance, or an iOS-equivalent experience.

Windows reported total CPU use of 100% and 4.27 GiB free RAM out of 17.94 GiB.
ChatGPT, Voice Access, Edge and OpenCode were active. No running user service
was terminated to improve the benchmark.

Evidence:

- `work/browser-smoothness-2026-10-29.json`
- `work/browser-smoothness-visible-2026-10-29.json`

## Navigation quality and geographic evidence

The live regional endpoint and opt-in CareGap control are present. A browser
check rendered 79 regional cells and displayed the source observation time,
STALE status, and unknown interference, receiver coverage and route safety.
This is a regional aircraft-reported accuracy context layer, with no facility
joins, individual aircraft output, interference attribution or dispatch claim.
Missing/zero accuracy fields remain unspecified rather than jamming evidence.

Source: https://www.adsb.lol/docs/privacy-license
Schema: https://github.com/wiedehopf/readsb/blob/dev/README-json.md
Data license: ODbL 1.0. Shadowbroker was reviewed as a reference; its AGPL
application code was not copied into this independently implemented adapter.

## OpenCode handoff and unfinished work

The owner reports OpenCode is creating a realistic globe and additional 3D
terrain. No completed, georeferenced artifact handoff has yet been verified in
this checkout. Existing globe assets were preserved. Acceptance requirements
are in `docs/caregap-globe-integration-contract.md`.

Hardware smoothness, continuous icon/light transitions, complementary imagery,
historical observation playback, full asset integration and the customized
GitHub release remain unfinished. Existing national baselines, source dates,
unknown operational facts, Brazil's activation block, disabled lightning
scoring and all original camera/probe restrictions remain unchanged.
