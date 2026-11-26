# CareGap globe integration contract

The owner has assigned realistic globe and additional 3D terrain creation to
OpenCode. This checkout's continuation owns measured performance, preservation
of CareGap evidence, and integration after actual artifacts are available.
This document records acceptance conditions, not completed integration.

## Geographic alignment

- Keep source longitude/latitude and source geometry unchanged. Existing
  medical and hazard calculations remain in their original geographic data.
- Place visual assets through an explicit WGS84/ECEF or local east-north-up
  transform. Record the origin, axes, units, orientation, horizontal CRS,
  vertical datum, scale and bounding footprint. Test known control points.
- Height exaggeration, marker lift, animated glow and camera transitions are
  presentation only. They must not change measured surface distances,
  exposure calculations, selected record identities or facility coordinates.
- Preserve individual nearby coordinates. Merge only identical coordinates;
  an overview sample or aggregate is not a complete set of facility locations.
- A generated street, facade, interior or terrain detail is illustrative
  unless independently validated against geographic observations. It cannot
  establish an access route, damage, closure, capacity or operating status.

## Artifact handoff

For each actual globe, tile set, mesh or splat asset, supply:

1. File/URL and SHA-256 (for local files), format and byte size.
2. Source, license, attribution and permitted use/export conditions.
3. Capture/release date, geographic extent, resolution and missing coverage.
4. Georeferencing transform and control-point validation results.
5. Whether geometry/textures are observed, procedural or AI-generated.
6. Available levels of detail and fallback behavior on slow/offline sources.

Do not replace national facility baselines or activate newer registry data as
part of a visual asset import. Keep static appearances distinct from dynamic,
timestamped observations. Preserve the Brazil non-activation boundary.

## Integration behavior

- Use the same geographic camera and record anchors across zoom levels.
  Preserve current view, selection and enabled layer controls.
- Make level-of-detail and material transitions gradual without moving
  medical or hazard anchors. Keep golden lighting as presentation.
- Keep current providers available; retain a geographically aligned fallback
  while detailed assets load. Do not show fabricated detail as observed data.
- Load optional assets lazily, reuse decoded resources, bound caches and
  cancel/release resources when a view or layer is disposed.
- Return to request-driven rendering after motion settles. Additional asset
  renderers must not install a competing continuous draw timer.

## Validation

- Run coordinate, selection, lifecycle and source-preservation regression
  checks against the integrated tree, then build that exact tree.
- Capture Git revision and SHA-256 fingerprints with benchmark artifacts.
  Node/mock-viewer timings are CPU evidence, not hardware FPS.
- Measure actual visible-browser zoom, pinch, drag, settled sharpness and
  frame delays on this device. Record viewport, pixel ratio, renderer,
  source times, enabled layers, dataset counts and concurrent CPU/RAM load.
- Compare one rendering change at a time. Retain a speed claim only when
  repeated measurements support it. Target responsive frame pacing; do not
  claim universal iOS-level performance or perfect global accuracy.
- Preserve camera/frame/probe restrictions during QA. An all-layer claim
  requires the actual approved layer set and successful measurements;
  missing credentials or forbidden sources remain explicitly unavailable.

## Open items

No completed OpenCode asset handoff has been verified in this checkout.
Smooth marker/light transitions, stable hardware zoom performance,
complementary imagery selection, historical observation playback and the
customized GitHub release remain separate unfinished deliverables.
