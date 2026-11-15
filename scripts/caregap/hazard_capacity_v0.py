#!/usr/bin/env python3
"""CareGap hazard->facility capacity v0.2 (open data only; no network probes).
Hazard-driven: grid-index facilities, then only facilities near fires or inside storm/flood
footprints (alerts/caregap-storm-footprints.geojson, point-in-polygon / line-buffer) are scored.
Usage: python hazard_capacity_v0.py --iso NGA --facilities F.geojsonl --firms firms.json \
       [--footprints alerts/caregap-storm-footprints.geojson] --out DIR
"""
import argparse, json, math, os, re, time
from collections import defaultdict

BBOX = {"NGA": (2.6, 4.2, 14.7, 13.9), "ETH": (33.0, 3.4, 48.0, 14.9), "COD": (12.2, -13.5, 31.3, 5.4), "NPL": (80.0, 26.3, 88.2, 30.5)}
CELL = 0.1
R_NEAR, R_FAR, R_PEER = 5.0, 25.0, 10.0
LEVEL = {"Red": 3, "Orange": 2, "Green": 1}

def hav(lat1, lon1, lat2, lon2):
    p = math.pi / 180
    a = math.sin((lat2-lat1)*p/2)**2 + math.cos(lat1*p)*math.cos(lat2*p)*math.sin((lon2-lon1)*p/2)**2
    return 12742 * math.asin(min(1.0, math.sqrt(a)))

def key(lat, lon): return (int(math.floor(lat/CELL)), int(math.floor(lon/CELL)))

def near(idx, lat, lon, rkm):
    k = key(lat, lon); n = int(math.ceil(rkm / (111*CELL*max(0.2, math.cos(math.radians(lat)))))) + 1
    for i in range(k[0]-n, k[0]+n+1):
        for j in range(k[1]-n, k[1]+n+1):
            yield from idx.get((i, j), ())

EXCLUDE_RE = re.compile(r"pharmac|drug ?(store|shop|vendor)|chemist|patent medicine|\bppmv\b|pharmacie|d[e?]p[o?]t pharma|optic|laborator|diagnostic cent", re.I)

def capacity_tier(name):
    n = (name or "").lower().strip()
    if EXCLUDE_RE.search(n): return 0, "excluded_pharmacy_or_nonclinical"
    if re.search(r"teaching|federal medical|speciali[sz]ed|specialist|general hospital|referral|university|\bhgr\b|h[o?]pital g[e?]n[e?]ral", n): return 4, "referral_hospital"
    if re.search(r"hospital|h[o?]pital|^h\.? |\bhs\b", n): return 3, "hospital"
    if re.search(r"comprehensive|maternity|cottage|centre de sant[e?] de r[e?]f[e?]rence|\bcsr\b|\bcsdr\b|\bphcc\b|^hc\b|health cent(er|re)|\bcentre de sant|^cs\b|^c\.s\.?\b", n): return 2, "health_centre"
    if re.search(r"health post|poste de sant|^ps\b|^p\.s\.?\b|\bphc\b|primary health|clinic|dispensary|dispensaire|^disp\b|basic health|\bbhc\b|\bhp\b", n): return 1, "primary"
    return 1, "unknown"

def load_volcanoes(path):
    if not path or not os.path.exists(path): return []
    d = json.load(open(path, encoding="utf-8"))
    return [(f["geometry"]["coordinates"][1], f["geometry"]["coordinates"][0], f["properties"].get("Volcano_Name")) for f in d.get("features", []) if f.get("geometry")]

# --- geometry (mirrors src/caregap/storms/stormExposure.js) ---
def ring_contains(ring, x, y):
    inside = False; j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][:2]; xj, yj = ring[j][:2]
        if (yi > y) != (yj > y) and x < (xj-xi)*(y-yi)/((yj-yi) or 1e-12) + xi: inside = not inside
        j = i
    return inside

def poly_contains(rings, x, y):
    return bool(rings) and ring_contains(rings[0], x, y) and not any(ring_contains(h, x, y) for h in rings[1:])

def seg_km(p, a, b):  # equirectangular point-segment distance, like pointSegmentKm
    lat0 = math.radians(p[1]); kx = 111.32*math.cos(lat0); ky = 110.57
    ax, ay = (a[0]-p[0])*kx, (a[1]-p[1])*ky; bx, by = (b[0]-p[0])*kx, (b[1]-p[1])*ky
    dx, dy = bx-ax, by-ay; L = dx*dx + dy*dy
    t = 0 if L == 0 else max(0, min(1, -(ax*dx + ay*dy)/L))
    return math.hypot(ax + t*dx, ay + t*dy)

def shape_contains(f, x, y):
    b = f["properties"].get("bbox")
    if b and not (b[0] <= x <= b[2] and b[1] <= y <= b[3]): return False
    g = f["geometry"]
    if f["properties"].get("kind") == "buffer":
        r = f["properties"]["radius_km"]
        return any(seg_km((x, y), l[i], l[i+1]) <= r for l in g["coordinates"] for i in range(len(l)-1))
    if g["type"] == "Polygon": return poly_contains(g["coordinates"], x, y)
    if g["type"] == "MultiPolygon": return any(poly_contains(p, x, y) for p in g["coordinates"])
    return False

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--iso", default="NGA"); ap.add_argument("--facilities", required=True)
    ap.add_argument("--firms", required=True); ap.add_argument("--footprints"); ap.add_argument("--out", required=True)
    ap.add_argument("--top", type=int, default=50)
    ap.add_argument("--volcanoes"); ap.add_argument("--volcano-km", type=float, default=10.0)
    ap.add_argument("--drop-persistent", action="store_true")
    a = ap.parse_args(); T = {}; t0 = t = time.time(); os.makedirs(a.out, exist_ok=True)
    x0, y0, x1, y1 = BBOX[a.iso]
    firms = json.load(open(a.firms, encoding="utf-8")); firms_at = firms.get("at")
    fires = [f for f in firms.get("fires", []) if x0-0.3 <= f["lon"] <= x1+0.3 and y0-0.3 <= f["lat"] <= y1+0.3]
    del firms
    # heat-source filter 1: Smithsonian GVP Holocene volcanoes (static, thermal anomalies != wildfire)
    vidx = defaultdict(list)
    for v in load_volcanoes(a.volcanoes): vidx[key(v[0], v[1])].append(v)
    kept, dropped_volc, volc_names = [], 0, defaultdict(int)
    for fr in fires:
        vv = next((v for v in near(vidx, fr["lat"], fr["lon"], a.volcano_km) if hav(fr["lat"], fr["lon"], v[0], v[1]) <= a.volcano_km), None)
        if vv: dropped_volc += 1; volc_names[vv[2]] += 1
        else: kept.append(fr)
    fires = kept
    # heat-source filter 2: persistent cluster (same ~1 km cell on >=2 acq dates and >=4 detections) = likely industrial/flare
    pc = defaultdict(lambda: [0, set()])
    for fr in fires:
        c = pc[(round(fr["lat"], 2), round(fr["lon"], 2))]; c[0] += 1; c[1].add(fr.get("acqDate"))
    persistent = {k for k, (n, ds) in pc.items() if n >= 4 and len(ds) >= 2}
    n_persist = sum(1 for fr in fires if (round(fr["lat"], 2), round(fr["lon"], 2)) in persistent)
    if a.drop_persistent: fires = [fr for fr in fires if (round(fr["lat"], 2), round(fr["lon"], 2)) not in persistent]
    heat_filter = {"volcano_km": a.volcano_km, "dropped_near_volcano": dropped_volc, "volcanoes_hit": dict(volc_names),
                   "persistent_cells": len(persistent), "persistent_detections": n_persist, "persistent_dropped": bool(a.drop_persistent),
                   "firms_static_flag": "not present in firms.json (no type field); GVP + cluster heuristic used"}
    T["load_firms"] = time.time()-t; t = time.time()
    shapes = []
    if a.footprints and os.path.exists(a.footprints):
        for f in json.load(open(a.footprints, encoding="utf-8")).get("features", []):
            b = f["properties"].get("bbox")
            if b and b[0] <= x1 and b[2] >= x0 and b[1] <= y1 and b[3] >= y0: shapes.append(f)
    facs = []; pidx = defaultdict(list); n_excluded = 0
    with open(a.facilities, encoding="utf-8") as fh:
        for line in fh:
            if not line.strip(): continue
            g = json.loads(line); lon, lat = g["geometry"]["coordinates"][:2]; p = g["properties"]
            tier, cls = capacity_tier(p.get("name"))
            if tier == 0: n_excluded += 1; continue
            f = {"id": p.get("facility_id"), "name": p.get("name"), "admin1": p.get("admin1"), "lat": lat, "lon": lon, "tier": tier, "cls": cls}
            facs.append(f); pidx[key(lat, lon)].append(f)
    T["load_facilities"] = time.time()-t; t = time.time()
    # hazard-driven candidate set
    hit = {}
    def H(f):
        h = hit.get(id(f))
        if h is None: h = hit[id(f)] = {"f": f, "n5": 0, "n25": 0, "frp": 0.0, "dmin": None, "storm": 0, "events": []}
        return h
    for fr in fires:
        for f in near(pidx, fr["lat"], fr["lon"], R_FAR):
            d = hav(f["lat"], f["lon"], fr["lat"], fr["lon"])
            if d <= R_FAR:
                h = H(f); h["n25"] += 1; h["frp"] += fr.get("frp") or 0
                if d <= R_NEAR: h["n5"] += 1
                h["dmin"] = d if h["dmin"] is None else min(h["dmin"], d)
    T["fire_join"] = time.time()-t; t = time.time()
    for s in shapes:
        b = s["properties"]["bbox"]; lv = LEVEL.get(s["properties"].get("alert_level"), 1)
        if s["properties"].get("type") == "FL": lv += 1  # floods hit facility function directly
        for i in range(int(math.floor(b[1]/CELL)), int(math.floor(b[3]/CELL))+1):
            for j in range(int(math.floor(b[0]/CELL)), int(math.floor(b[2]/CELL))+1):
                for f in pidx.get((i, j), ()):
                    if shape_contains(s, f["lon"], f["lat"]):
                        h = H(f); h["storm"] = max(h["storm"], lv)
                        ev = s["properties"].get("event_id")
                        if ev not in h["events"]: h["events"].append(ev)
    T["storm_pip"] = time.time()-t; t = time.time()
    # peer surge capacity: O(1) 3x3 grid-cell sums (~0.3deg window, about R_PEER..15km); precomputed once
    ccount = {k: len(v) for k, v in pidx.items()}; ctier = {k: sum(q["tier"] for q in v) for k, v in pidx.items()}
    rows = []
    for h in hit.values():
        f = h["f"]; ki, kj = key(f["lat"], f["lon"])
        peers = sum(ccount.get((ki+di, kj+dj), 0) for di in (-1, 0, 1) for dj in (-1, 0, 1)) - 1
        peer_cap = sum(ctier.get((ki+di, kj+dj), 0) for di in (-1, 0, 1) for dj in (-1, 0, 1)) - f["tier"]
        exposure = 3*h["n5"] + h["n25"] + math.log1p(h["frp"]) + 4*h["storm"]
        capacity = f["tier"] + 0.25*peer_cap
        rows.append({"id": f["id"], "name": f["name"], "admin1": f["admin1"], "cls": f["cls"], "tier": f["tier"],
                     "lon": f["lon"], "lat": f["lat"],
                     "fires_5km": h["n5"], "fires_25km": h["n25"], "frp_25km": round(h["frp"], 1),
                     "nearest_fire_km": round(h["dmin"], 2) if h["dmin"] is not None else None,
                     "storm_flood_level": h["storm"], "storm_flood_events": h["events"],
                     "peers_3x3cell": peers, "peer_capacity_3x3cell": peer_cap,
                     "exposure_score": round(exposure, 3), "capacity_proxy": round(capacity, 2),
                     "overwhelm_risk": round(exposure/capacity, 3), "status": "estimate_pending_human_review"})
    rows.sort(key=lambda r: -r["overwhelm_risk"])
    T["score"] = time.time()-t; t = time.time()
    with open(os.path.join(a.out, f"hazard-capacity-{a.iso}.geojsonl"), "w", encoding="utf-8") as fo:
        for r in rows:
            p = {k: v for k, v in r.items() if k not in ("lon", "lat")}
            fo.write(json.dumps({"type": "Feature", "geometry": {"type": "Point", "coordinates": [r["lon"], r["lat"]]}, "properties": p}) + "\n")
    by_admin = defaultdict(int)
    for r in rows: by_admin[r["admin1"]] += 1
    summary = {"schema": "caregap-hazard-capacity/0.2", "iso": a.iso, "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
               "firms_at_ms": firms_at,
               "inputs": {"fires_in_bbox": len(fires), "facilities": len(facs), "footprint_shapes_in_bbox": len(shapes), "facilities_excluded_pharmacy_nonclinical": n_excluded, "heat_filter": heat_filter,
                          "footprint_events": sorted({s["properties"].get("event_id") or "" for s in shapes})},
               "counts": {"facilities_exposed": len(rows), "fire_5km": sum(1 for r in rows if r["fires_5km"]),
                          "fire_25km": sum(1 for r in rows if r["fires_25km"]), "storm_flood_inside": sum(1 for r in rows if r["storm_flood_level"])},
               "exposed_by_admin1": dict(sorted(by_admin.items(), key=lambda kv: -kv[1])),
               "top_overwhelm_risk": rows[:a.top],
               "method": "risk=(3*fires<=5km + fires<=25km + ln(1+FRP25) + 4*storm_flood_level)/(tier + 0.25*sum peer tiers in 3x3 0.1deg cells). storm_flood_level=GDACS alert (G1/O2/R3, +1 for FL) when facility is inside footprint polygon or track buffer. Straight-line, name-inferred tier. ESTIMATE ONLY.",
               "timings_s": {k: round(v, 3) for k, v in T.items()}}
    summary["timings_s"]["write"] = round(time.time()-t, 3); summary["timings_s"]["total"] = round(time.time()-t0, 3)
    json.dump(summary, open(os.path.join(a.out, f"hazard-capacity-{a.iso}-summary.json"), "w", encoding="utf-8"), indent=2)
    print(json.dumps({"iso": a.iso, **summary["counts"], "fires": len(fires), "shapes": len(shapes), "t": summary["timings_s"]}))

if __name__ == "__main__": main()
