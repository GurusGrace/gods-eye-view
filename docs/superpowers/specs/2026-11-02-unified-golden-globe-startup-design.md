# Unified Golden Globe Startup — Design

## Goal

Make the feature-complete God's Eye View at `:4173` the sole canonical globe
experience. Preserve its live layers, CareGap panels/data, Google Photorealistic
3D Tiles, and existing render/LOD machinery. Give it a deliberate opening:
golden Harmandir Sahib cover → explicit entry click → visible loading feedback
while the app initializes → in-scene dawn and icon reveal → smooth camera handoff
to the real 3D Amritsar view.

## Findings informing the change

- The OpenCode Nudge session's `:4192`/`globe3` is a static Cesium page with a
  CareGap icon JSON and proxy feeds, not the full app. The `:4191` `globe2`
  prototype includes Google tiles and experimental satellite/flight code, but
  duplicates the production app and its source credentials. Neither becomes the
  new feature authority.
- The production app already has a first-paint golden cover, a GPU post-process
  dawn, a render governor, Google tiles, CareGap layers, global satellites,
  aircraft/ADS-B layers, and adaptive resolution. Current startup immediately
  launches all work, and controls then set/fly to Austin; the dawn captures that
  as its return view. The intro itself forces continuous rendering while active.
- The prior standalone `:4192` file is not the canonical app and is left
  untouched by this unified startup change; its code/data are not used by `:4173`.

## Sequence and behavior

1. First paint remains the lightweight, compositor-friendly static golden
   cover. App initialization waits for the user to press an accessible
   **Enter live globe** button. The existing More Information link stays
   separate and usable.
2. The click reveals loading status and starts the existing full app exactly
   once. `intro=0` remains a direct-entry escape hatch. Startup failures stay
   visible and actionable instead of exposing a blank globe.
3. After the existing app and its saved layer state initialize, the existing
   Cesium dawn animation runs from Harmandir Sahib. It retains the adaptive
   render budget and hands direct camera input back to the viewer.
4. With no shared camera state, the final camera destination is Harmandir
   Sahib/Amritsar at a regional oblique altitude. Shared links keep their saved
   view. Remove the unrelated forced Austin fly from the normal startup path.
5. Keep the launch cover until the core app is ready; during the final camera
   descent, allow a bounded Google-tiles quality wait. If Google tiles are
   unavailable or late, fade to the genuine globe/satellite fallback and expose
   the existing provider status; never fabricate imagery or live status.
6. CareGap, satellite, flight/GPS, fire, quake, routing, and other layer
   authorities stay in the existing catalog. This change does not auto-enable
   unrelated feeds, alter source data, or claim universal FPS/accuracy.

## Implementation and failure handling

- Add a small, idempotent launch gate with unit tests; wire the existing static
  intro and app startup through it.
- Make the intro's loading status accessible, remove unconditional timed
  dismissal, and retain a bounded fallback when the app cannot prepare the
  final 3D view.
- Use the existing render governor's `globe-intro` hold and release. Wait for
  final-view tile readiness only up to a fixed deadline, then reveal the actual
  available surface.
- Set the default camera only when no shared view is present; handle abort and
  teardown without orphan timers/listeners.
- Keep all pre-existing working-tree edits. No data baselines, API credentials,
  process ownership, or reference globe files are rewritten. Feed/panel code
  surfaces the existing hazard summary but does not turn separate providers on
  automatically; existing layer preferences and user controls remain in charge.

## Verification / acceptance

- Unit tests cover gate idempotency, delayed startup, bypass, intro click
  behavior, default destination/share-state handling, and bounded tile wait.
- Production build passes.
- Live `:4173` serves the full app and `:4192` proxy forwards the existing API
  endpoints. A browser probe confirms startup is idle before entry, begins once
  after click, resolves the intro state, has no uncaught JS errors, and retains
  the complete data-layer catalog plus CareGap UI.
- If this session cannot capture readable visual output or real GPU frame
  pacing, report that limitation rather than calling visual smoothness proven.
