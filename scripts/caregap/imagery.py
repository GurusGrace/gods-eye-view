"""CareGap item 5: Sentinel-2 L2A imagery QA for flagged desert/gap cells.
Usage: python imagery.py [--limit 50] [--input PATH] [--workers 4]
All I/O on D:. Reads only COG windows via HTTP range (Element84 Earth Search / AWS open data).
Outputs aggregate metrics only; every cell status = pending_human_review. No facility names."""
import os, sys, json, time, argparse, datetime as dt
from concurrent.futures import ThreadPoolExecutor
REPO = r"D:\Tools\repos\gods-eye-view"
HOSP = os.path.join(REPO, r"src\data\local_data\hospitals")
CHIPS = r"D:\caregap-research\imagery"
OUT = os.path.join(REPO, r"src\data\local_data\caregap-alerts")
TMP = r"D:\tmp\caregap-imagery"
for k in ("TEMP", "TMP", "TMPDIR", "CPL_TMPDIR"): os.environ[k] = TMP
os.environ.update(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
                  CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MULTIRANGE="YES",
                  GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES", VSI_CACHE="FALSE", GDAL_CACHEMAX="128")
import numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds
from rasterio.enums import Resampling
from pystac_client import Client
from PIL import Image

STAC = "https://earth-search.aws.element84.com/v1"
HALF_KM = 1.28  # 2.56 km box -> 256 px at 10 m

def load_cells(path, limit):
    rows = []
    with open(path, encoding="utf-8") as f:
        for ln in f:
            ln = ln.strip()
            if not ln: continue
            ft = json.loads(ln); p = ft.get("properties", {})
            if p.get("access_band") not in ("desert", "gap", None): continue
            if ft.get("geometry", {}).get("type") != "Point": continue
            rows.append(ft)
    rows.sort(key=lambda f: -(f["properties"].get("pop") or 0))
    return rows[:limit]

def bbox(lon, lat):
    dlat = HALF_KM / 111.32; dlon = HALF_KM / (111.32 * max(np.cos(np.radians(lat)), 0.1))
    return [lon - dlon, lat - dlat, lon + dlon, lat + dlat]

def read(href, bb, shape=None):
    with rasterio.open(href) as ds:
        b = transform_bounds("EPSG:4326", ds.crs, *bb)
        w = from_bounds(*b, ds.transform).round_offsets().round_lengths()
        kw = dict(window=w, boundless=True, fill_value=0)
        if shape: kw.update(out_shape=shape, resampling=Resampling.bilinear)
        return ds.read(1, **kw).astype("float32")

def stretch(a, valid):
    v = a[valid]
    if v.size == 0: return np.zeros(a.shape, "uint8")
    lo, hi = np.percentile(v, 2), np.percentile(v, 98)
    return (np.clip((a - lo) / max(hi - lo, 1), 0, 1) * 255).astype("uint8")

def ndvi_png(n):
    n = np.nan_to_num(n, nan=-1); t = (np.clip(n, -0.2, 0.8) + 0.2)
    r = (255 * np.clip(1 - t, 0, 1)); g = (255 * np.clip(t, 0, 1))
    return np.dstack([r, g, np.zeros_like(r)]).astype("uint8")

def process(ft, client, dates):
    lon, lat = ft["geometry"]["coordinates"][:2]; p = ft["properties"]
    cid = f"{p.get('iso3','UNK')}_{lat:.3f}_{lon:.3f}".replace("-", "m")
    rec = {"cell_id": cid, "iso3": p.get("iso3"), "lon": lon, "lat": lat, "pop": p.get("pop"),
           "access_band": p.get("access_band"), "dist_km": p.get("dist_km"),
           "motor_min": p.get("motor_min"), "walk_min": p.get("walk_min"),
           "status": "pending_human_review"}
    t0 = time.time(); bb = bbox(lon, lat)
    try:
        items = list(client.search(collections=["sentinel-2-l2a"], bbox=bb, datetime=dates,
                     query={"eo:cloud_cover": {"lt": 20}}, sortby=[{"field": "properties.eo:cloud_cover", "direction": "asc"}],
                     max_items=5).items())
        if not items:
            rec.update(qa="fail", reason="no_scene_cloud_lt20_12mo"); return rec
        it = items[0]; a = it.assets
        red = read(a["red"].href, bb); sh = red.shape
        g = read(a["green"].href, bb, sh); bl = read(a["blue"].href, bb, sh)
        nir = read(a["nir"].href, bb, sh); sw = read(a["swir16"].href, bb, sh)
        scl = read(a["scl"].href, bb, sh) if "scl" in a else None
        valid = (red > 0) & (nir > 0)
        if scl is not None:  # drop cloud/shadow/snow/nodata per SCL
            valid &= ~np.isin(np.rint(scl), [0, 1, 3, 8, 9, 10, 11])
        with np.errstate(divide="ignore", invalid="ignore"):
            ndvi = np.where(valid, (nir - red) / (nir + red), np.nan)
            ndbi = np.where(valid, (sw - nir) / (sw + nir), np.nan)
        vf = float(valid.mean())
        os.makedirs(CHIPS, exist_ok=True)
        rgb = np.dstack([stretch(x, valid) for x in (red, g, bl)])
        Image.fromarray(rgb).save(os.path.join(CHIPS, f"{cid}_rgb.png"), optimize=True)
        Image.fromarray(ndvi_png(ndvi)).save(os.path.join(CHIPS, f"{cid}_ndvi.png"), optimize=True)
        built = valid & (ndbi > 0) & (ndvi < 0.2)
        nv = max(valid.sum(), 1)
        rec.update(scene_id=it.id, scene_date=it.datetime.date().isoformat() if it.datetime else None,
                   scene_cloud_pct=it.properties.get("eo:cloud_cover"), chip_px=list(sh),
                   valid_frac=round(vf, 3),
                   ndvi_mean=round(float(np.nanmean(ndvi)), 3) if valid.any() else None,
                   ndbi_mean=round(float(np.nanmean(ndbi)), 3) if valid.any() else None,
                   builtup_frac=round(float(built.sum() / nv), 4),
                   veg_frac=round(float((valid & (ndvi > 0.4)).sum() / nv), 4),
                   chips={"rgb": f"{cid}_rgb.png", "ndvi": f"{cid}_ndvi.png"})
        ok = vf >= 0.5
        rec["qa"] = "pass" if ok else "fail"
        if not ok: rec["reason"] = "low_valid_fraction"
        # Heuristic hint for reviewers only (not a verdict)
        rec["review_hint"] = ("settlement_signal_present" if rec["builtup_frac"] >= 0.02
                              else "little_builtup_signal_check_population_layer")
    except Exception as e:
        rec.update(qa="fail", reason=f"error:{type(e).__name__}:{str(e)[:160]}")
    rec["secs"] = round(time.time() - t0, 1)
    return rec

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=50)
    ap.add_argument("--workers", type=int, default=4)
    tt = os.path.join(HOSP, "caregap-deserts-pop-traveltime.geojsonl")
    ap.add_argument("--input", default=tt if os.path.exists(tt) else os.path.join(HOSP, "caregap-deserts-pop.geojsonl"))
    ap.add_argument("--out", default=os.path.join(OUT, "caregap-imagery-qa.json"))
    args = ap.parse_args()
    for d in (TMP, CHIPS, OUT): os.makedirs(d, exist_ok=True)
    cells = load_cells(args.input, args.limit)
    end = dt.date.today(); dates = f"{(end - dt.timedelta(days=365)).isoformat()}/{end.isoformat()}"
    client = Client.open(STAC)
    t0 = time.time()
    with ThreadPoolExecutor(args.workers) as ex:
        res = list(ex.map(lambda f: process(f, client, dates), cells))
    for r in res: print(r["cell_id"], r["qa"], r.get("reason", ""), r.get("secs"), flush=True)
    npass = sum(r["qa"] == "pass" for r in res)
    chip_bytes = sum(os.path.getsize(os.path.join(CHIPS, f)) for f in os.listdir(CHIPS))
    summary = {"generated_utc": dt.datetime.utcnow().isoformat() + "Z", "status": "pending_human_review",
               "source": {"stac": STAC, "collection": "sentinel-2-l2a", "filter": "eo:cloud_cover<20",
                          "window": dates, "license": "Copernicus Sentinel data (open)"},
               "input": os.path.basename(args.input), "cells_requested": len(cells),
               "pass": npass, "fail": len(res) - npass,
               "fail_reasons": {k: sum(1 for r in res if r.get("reason", "").split(":")[0] == k)
                                for k in sorted({r.get("reason", "").split(":")[0] for r in res if r["qa"] == "fail"})},
               "by_iso3": {i: sum(1 for r in res if r["iso3"] == i) for i in sorted({r["iso3"] for r in res})},
               "elapsed_s": round(time.time() - t0, 1), "chips_dir": CHIPS, "chips_total_bytes": chip_bytes,
               "note": "Aggregate QA only. No facility names. Heuristic review_hint is not a verdict; all cells require human review.",
               "cells": res}
    with open(args.out, "w", encoding="utf-8") as f: json.dump(summary, f, indent=1)
    print(json.dumps({k: v for k, v in summary.items() if k != "cells"}, indent=1))

if __name__ == "__main__": main()
