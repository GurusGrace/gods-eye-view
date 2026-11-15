# Medical-site evidence and satellite options (13 October 2026)

## What the map can establish today

The health-location detail panel now separates record provenance, mapped position, user field reports, camera-catalog/feed health, surface imagery, weather imagery, and operational status. It queries God’s Eye’s existing NASA Recent Imagery layer around a selected site (10 km square): NASA CMR/GIBS HLS Sentinel-2 and Landsat scenes at 30 m, plus optional VIIRS/MODIS products at 250 m. The panel displays the catalog readout (acquisition date, sensor/resolution, cloud estimate when available). This is imagery context for a human reviewer; it cannot alone prove a clinic’s identity, physical accessibility, or current operation.

The app’s live NOAA nowCOAST weather-satellite layer reports observed imagery time and staleness when enabled. It is regional weather/cloud context, not clinic-scale inspection. The satellite tracking layer reports orbital-object catalog status and is not an Earth-imaging source. The map’s photorealistic aerial/satellite basemap does not expose a site-specific capture date through the current app interface.

I counted the current bundled point rows on 13 October 2026: Nepal `hospitals.geojsonl` has 7,301 rows, zero per-row verification-evidence records, 1,108 phone values, 105 websites, 34 source-date fields, and all 7,301 facility-status values are `unknown`. The sampled Overture overview has 38,238 rows and zero per-row verification evidence, contact values, or operating/status values. Therefore the details panel can expose supplied contact/status when present but cannot truthfully mark any existing row physically verified or currently operating from these files alone.

Nearby public-camera catalog matches are displayed with approximate distance and the publisher’s health status/time when available. They indicate that a camera/feed is present near the coordinates. They do not establish that the camera points at the selected building, that the building is the named clinic, or that the facility is open.

## Appropriate purpose-built sources

| Evidence question | Best-fit source | What it can support | Access / limitation |
|---|---|---|---|
| Is this an officially recognized health facility? | National Ministry of Health Health Facility Master List; WHO Geolocated Health Facilities Data directory as it becomes available | Official identifier, name, type, coordinates | Country-maintained and not globally complete; WHO says its public directory is forthcoming. |
| Is it functioning and what services are available in a crisis? | WHO HeRAMS | Facility-level functionality, service availability and resources, updated through country/workspace reporting | Strongest operational-status source found. Workspace access and edits are controlled; integration needs a country/WHO data-sharing arrangement. |
| Is a structure visible or damaged after a disaster? | Existing NASA CMR/GIBS imagery for routine context; Copernicus Emergency Management Service for emergency analysis; very-high-resolution tasking such as Maxar when authorized and funded | Dated imagery, visible building/roof change, area damage and access context | Sentinel/HLS resolution and clouds limit small-building interpretation. Copernicus EMS is activation-based and its VHR field-hospital assessment is an analyst product, not an unattended API verdict. Maxar is commercial/tasking. |
| Is there a live view nearby? | God’s Eye’s existing public CCTV layer | Camera location, catalog/feed health, and where allowed a current camera view | Must be labelled a nearby camera observation; camera aim and view may not include the facility. |
| Did someone visit and assess it? | Attributed field report or official partner assessment | Directly observed presence, access, damage, services and operational status at a time | Keep author, role/affiliation, visit time, exact claim, note, source, review state and update age. The new local report control is browser-local and unaudited; it is a prototype, not a shared registry. |

## Commercial high-cadence alternatives (researched 13 October 2026)

| Provider / constellation | Live-data capability | Integration and operational constraints | Fit for God's Eye |
|---|---|---|---|
| **Planet SkySat** | 50 cm orthorectified still imagery; Planet documents up to 10 revisits/day; SkySatVideo is a 30–120 second clip at nominal 30 fps. | High-resolution Tasking API requires a Planet API key and tasking entitlement/contract. Orders are scheduled, captured, processed, then delivered; this is not an always-on live stream. A point task expands to a 5 × 5 km collection area. | Best match if the requirement specifically includes short satellite video or repeated high-resolution looks. Pilot only on a small, authorized crisis AOI. Video may show visible movement/activity, but cannot certify a clinic's identity or services. |
| **BlackSky Gen-3 / Spectra** | Company reports 35 cm high-resolution imagery and operational global customer availability in 2026. | Product access is through the BlackSky commercial service; public self-serve per-facility API/price terms were not found in the reviewed official material. | Potential rapid collection/analytics partner; seek an authorized demo and written freshness/delivery SLA before designing an adapter. |
| **Airbus Pléiades Neo / OneAtlas** | 30 cm native optical imagery; Airbus advertises intraday revisit and pay-per-order tasking. | API requires an account, configured contract, API key/access token; order feasibility and quote precede tasking, with AOI minimums (24.5 km² for some automatic offers; invoiced minimums may be 100 km²). No full-motion video product identified in the reviewed docs. | Strong high-resolution still-image archive/tasking, but relatively coarse minimum request area for one clinic and not continuous live surveillance. |
| **Maxar / WorldView Tasking** | 30 cm-class optical tasking and commercial radar tasking are available through the WorldView API. | Authenticated account/credits, quote and scheduled collection. Documented minimum AOI is 50 km²; no continuous live feed or facility-open signal. | Good targeted high-detail still imagery / disaster assessment, not an all-locations live verification layer. |

“Live” here has three distinct meanings: (1) satellite positions on an orbit map are live tracking but do not image the ground; (2) weather satellites publish frequent, broad-area clouds/weather imagery but cannot resolve a clinic; (3) commercial tasking can collect high-resolution ground imagery during a selected window, but the satellite must pass, collection must be scheduled, and the product must be processed/delivered. Planet SkySat is the closest match to short video, yet it remains a tasking product, not continuous live television.

For conflict and emergency use, do not publish high-resolution live imagery or tasking details for sensitive care sites by default. Prefer authorized responder access, delayed/restricted evidence, audit trails, and broad weather/damage summaries for public display. Exact medical-site coordinates and fresh imagery should be shared only under an agreed humanitarian data-governance policy.

## Recommended evidence states

Do not compress evidence into one green “verified” tick. Store separate claims: `recorded_in_registry`, `building_visible`, `site_identity_confirmed`, `physical_visit_reported`, `operating_reported`, `services_available`, `damage_observed`, and `access_route_observed`. Each evidence item should retain its method, source URL or imagery/catalog identifier, observation and retrieval time, spatial match/radius, claim scope, author/reviewer, confidence, and freshness/expiry. A satellite observation can support `building_visible` or `damage_observed`; only a trusted registry/field/HeRAMS report should support medical identity or operational status.

The current local field-report action records a display name, timestamp and note in the browser profile. It explicitly marks the report “user report; not independently audited.” Before treating those reports as globally shared evidence, the product needs authenticated identities, server-side storage, edit history, corroboration/moderation and privacy/security policy.

## Decision

Keep NASA CMR/GIBS as the free, broad-coverage historical baseline already in the app. For the requested near-live, high-resolution angle, Planet SkySat is the strongest match found because it supports short 30–120 second, 30 fps video clips and frequent revisits. It is still scheduled commercial collection with asynchronous delivery, API-key/contract access, and no public global live stream. The next practical path is a small authorized pilot over a limited set of facilities, with human review and private access for sensitive/conflict-area collections; first obtain a Planet tasking demo, API entitlement, and written price/delivery SLA. For operational status, prioritize WHO HeRAMS / national facility master lists. Use Copernicus EMS for activated disaster assessments. No satellite-only provider can certify that a visible building is a clinic and currently open.

## Sources

- WHO Geolocated Health Facilities Data initiative: https://www.who.int/data/GIS/GHFD
- WHO Health Resources and Services Availability Monitoring System: https://www.who.int/initiatives/herams
- HeRAMS documentation (role-managed workspaces and facility updates): https://docs.herams.org/en/latest/
- WHO GIS and satellite imagery support: https://www.who.int/data/gis
- Copernicus Emergency Management Service: https://www.copernicus.eu/en/copernicus-services/emergency
- Copernicus Field Hospital Assessment: https://sesa.security.copernicus.eu/services/use-cases/field-hospital-assessment
- Copernicus Data Space Sentinel Hub APIs and authentication: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview.html and https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/Authentication.html
- Maxar WorldView tasking: https://developers.maxar.com/docs/tasking/
- Planet SkySat resolution, revisit, and video product: https://docs.planet.com/data/imagery/skysat/
- Planet SkySat tasking API authentication and contract access: https://docs.planet.com/develop/apis/tasking/
- Planet tasking API and capture lifecycle: https://docs.planet.com/develop/apis/tasking/
- BlackSky Gen-3 general availability announcement: https://blacksky.com/press-releases/blacksky-successfully-commissions-gen-3-in-less-than-one-week-opening-gen-3-general-availability-for-global-customer-base/
- Airbus OneAtlas API services and tasking access: https://api.oneatlas.airbus.com/getting-started/apis-overview/ and https://api.oneatlas.airbus.com/api-catalog-v2/oad-ppo-tasking/tutorials/
- Maxar WorldView tasking API: https://developers.maxar.com/docs/tasking/guides/tasking-guide
