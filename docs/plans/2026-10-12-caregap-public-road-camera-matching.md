# CareGap Public Road-Camera Matching Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Generate an offline, human-reviewable list of explicitly public transport-agency cameras within 200 m of a supplied road route, excluding cameras within 1 km of documented care sites.

**Architecture:** Add a standard-library Python research tool in Sapphire that accepts saved route, camera-catalog, facility-snapshot and provenance metadata. It uses an allowlist derived from God's Eye's existing public camera packs, requires per-camera source URLs that match provider host/path rules, computes great-circle route proximity, screens candidate cameras against a spatially indexed facility snapshot, and writes an atomic JSON queue without fetching media or changing the live app. Because the existing camera catalog endpoint omits source URLs and retrieval times, the saved input must add them explicitly or preserve them as `unknown`.

**Tech Stack:** Python 3, GeoJSON/JSONL, `unittest`; existing God's Eye camera catalog metadata and CareGap provenance conventions.

---

### Task 1: Define and test the public camera-source allowlist

**Files:**
- Create: `D:/Tools/repos/sapphire/user/caregap-research/route_camera_match.py`
- Create: `D:/Tools/repos/sapphire/user/caregap-research/test_route_camera_match.py`
- Create: `D:/Tools/repos/sapphire/user/caregap-research/public_road_camera_catalogs.json`
- Read: `D:/Tools/repos/gods-eye-view/server/providers/cctv/sources.js`
- Read: `D:/Tools/repos/gods-eye-view/server/providers/cctv/constants.js`

**Step 1: Write failing tests** for each approved `sourceKind`/provider pair and reject unknown, custom, ALPR and Warendorf municipal-webcam sources.

**Step 2: Run the focused test file** and confirm the allowlist tests fail before implementation.

**Step 3: Add the explicit pack allowlist** with provider label, allowed catalog HTTPS host/path, and source license label for approved traffic/transport packs. Require stable ID, finite coordinates, per-record catalog source URL and matching pack/source-kind/provider tuple.

**Step 4: Re-run focused tests** and confirm accepted and rejected source cases pass.

### Task 2: Implement route distance, nearest-route projection and care-site exclusion

**Files:**
- Modify: `D:/Tools/repos/sapphire/user/caregap-research/route_camera_match.py`
- Modify: `D:/Tools/repos/sapphire/user/caregap-research/test_route_camera_match.py`

**Step 1: Write failing tests** for a camera at 199 m, one at 201 m, a route endpoint, dateline crossing, a facility at 999 m and a facility at 1001 m.

**Step 2: Run the focused tests** and verify the route and exclusion cases fail.

**Step 3: Implement spherical segment distance and nearest-route projection.** Use a bounded spatial bucket index over the supplied facility snapshot so only facilities near route-matched camera candidates are retained for exclusion checks.

**Step 4: Re-run tests** and verify exact threshold behavior, dateline handling and facility exclusion.

### Task 3: Add offline input/output and provenance validation

**Files:**
- Modify: `D:/Tools/repos/sapphire/user/caregap-research/route_camera_match.py`
- Modify: `D:/Tools/repos/sapphire/user/caregap-research/test_route_camera_match.py`
- Read: `D:/Tools/repos/sapphire/user/caregap-research/RESCUE_BRIEFING_REQUIREMENTS.md`

**Step 1: Write failing tests** for missing route/facility provenance, unknown timestamps, duplicate camera IDs and atomic output behavior.

**Step 2: Add a CLI** that reads saved GeoJSON/JSON and facility JSONL only. Missing catalog/frame timestamps remain `unknown`; generation time is stored separately.

**Step 3: Emit an atomic `pending_human_review` JSON queue** containing route provenance, camera provider/source, route distance and nearest route point, catalog/frame time, facility snapshot provenance and limitations. Omit image URLs and never label route safety or facility status.

**Step 4: Re-run the complete focused test file** and validate a synthetic fixture end-to-end.

### Task 4: Record the verified implementation and limits

**Files:**
- Modify: `D:/Tools/repos/gods-eye-view/docs/caregap-work-status.md`
- Modify: `D:/Tools/repos/gods-eye-view/docs/caregap-integration-plan.md`

Record the exact allowed source packs, thresholds, test result, sample output path and remaining coverage/license limits. Do not activate map layers or fetch images.
