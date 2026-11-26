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
