# Global medical evidence and vehicle access

Status: approved on 2026-10-14; implementation and focused tests completed. Extends the previously approved CareGap design without altering baseline records or claiming universal facility coverage.

## Outcome
Every selectable medical point in the Nepal and global overview layers exposes record provenance, Google identity confidence, dated imagery/camera context, attributed local field reports and a route action. Unknowns remain explicit. Selection preserves the camera position and orientation. No bulk Google scan is authorized by the current configuration/test approval.

## Approaches
1. Recommended: bounded on-demand checks for the selected point. Gives current provider observations while avoiding paid scans and keeping original locations intact.
2. Bulk corroboration: requires an agreed geographic dataset, metered request budget and Google retention/reuse review; does not independently establish physical presence.
3. Manual evidence only: no metered requests, but less timely listing and route data.

## Implementation
- Replace empty-ID field-report fallback with a deterministic identity using layer, source geometry and name. Never assign a report stored under an empty legacy key to an arbitrary site.
- Filter Google Nearby Search to supported medical types. Preserve strict automatic matching; return a bounded list of possible candidates separately when the identity is uncertain. Display candidate operation/hours/contact/accessibility under each candidate name as source-reported information; keep original point identity separate.
- Retain the server-only restricted key, rate limits, abort handling and transient provider responses. Run independent Places and Street View metadata requests concurrently to shorten selection latency. Do not persist raw Google results globally.
- Route controls in the site panel use source coordinates and the existing Directions layer. Respect DRIVE/WALK/BIKE; Google route summary uses the corresponding supported mode and returns distance/time with explicit source. No ambulance/truck clearance inferred. Provider geometry is not rendered on the non-Google map.
- Existing panel combines record evidence, field report dates/attribution, nearby camera health, imagery archive readout and provider checks. Weather/orbit data remains context; panorama availability is historical and does not prove the facility is visible.
- Global overview remains explicitly sampled; detailed country loading is a separate coverage project. Do not rename samples as complete worldwide coverage.

## Evidence and validation
Audit on 2026-10-14: Nepal 7,301 records, 393 missing source names, no attached verification_evidence; global overview 38,238 records across 231 iso2 codes, all missing property IDs, no attached verification_evidence. Upstream summary lists 5,202,717 rows across 238 codes, but those are not all displayed by the overview.

Validate distinct reports on two ID-less global sites; compatible and incompatible medical categories; uncertain candidate isolation; mode changes; stale requests; provider failures; disabled layers; no automatic map flight; meaningful focused tests and production build. Live marker-click visual verification is currently blocked by Chrome CDP timeout; never report it passed from source review alone.

