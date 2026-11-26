/* Next-pass times over a ground point for the curated disaster-EO set.
 *
 * Client-side only: SGP4 propagate of cached CelesTrak elements, then a
 * closest-approach test against the published nadir/wide-mode swath.
 * Approximate — not a tasking or planning product. Written fresh. */
import { propagate, eciToGeodetic, gstime } from 'satellite.js';
import { haversineKm } from './disaster-eo-catalog.mjs';

export const DEFAULT_PASS_OPTS = Object.freeze({
  horizonHours: 24,
  stepSec: 60,
  maxPerSat: 2,
  maxListed: 16,
  mergeMinMs: 10 * 60 * 1000,
});

export function formatCoords(lat, lon) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}\u00b0${ns}, ${Math.abs(lon).toFixed(3)}\u00b0${ew}`;
}

export function formatEta(atMs, nowMs) {
  const s = Math.max(0, Math.round((atMs - nowMs) / 1000));
  if (s < 60) return 'in <1 min';
  const m = Math.round(s / 60);
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  return `in ${h}h ${m % 60}m`;
}

export function formatUtc(atMs) {
  return new Date(atMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

export function inSwath(distKm, swathKm) {
  return Number.isFinite(distKm) && Number.isFinite(swathKm) && distKm <= swathKm / 2;
}

export function localMinima(samples, mergeMinMs = DEFAULT_PASS_OPTS.mergeMinMs) {
  const raw = [];
  for (let i = 1; i < samples.length - 1; i++) {
    const d = samples[i].distKm;
    if (d <= samples[i - 1].distKm && d <= samples[i + 1].distKm) raw.push(samples[i]);
  }
  const merged = [];
  for (const m of raw) {
    const prev = merged[merged.length - 1];
    if (prev && m.t - prev.t < mergeMinMs) {
      if (m.distKm < prev.distKm) merged[merged.length - 1] = m;
    } else merged.push(m);
  }
  return merged;
}

export function geoAt(rec, date) {
  const pv = propagate(rec, date);
  if (!pv?.position) return null;
  const g = eciToGeodetic(pv.position, gstime(date));
  return {
    lat: (g.latitude * 180) / Math.PI,
    lon: (g.longitude * 180) / Math.PI,
    altKm: g.height,
  };
}

function distAt(rec, t, lat, lon) {
  const p = geoAt(rec, new Date(t));
  if (!p) return Infinity;
  return haversineKm(lat, lon, p.lat, p.lon);
}

export function refineClosest(rec, tApprox, lat, lon, windowMs = 60_000, iters = 12) {
  let lo = tApprox - windowMs, hi = tApprox + windowMs;
  for (let i = 0; i < iters; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (distAt(rec, m1, lat, lon) < distAt(rec, m2, lat, lon)) hi = m2;
    else lo = m1;
  }
  const t = (lo + hi) / 2;
  return { t, distKm: distAt(rec, t, lat, lon) };
}

export function nextPassesForSat(sat, lat, lon, now = new Date(), opts = {}) {
  const cfg = { ...DEFAULT_PASS_OPTS, ...opts };
  const rec = sat.rec;
  const swath = Number(sat.swathKm);
  const start = now.getTime();
  const end = start + cfg.horizonHours * 3600 * 1000;
  const samples = [];
  for (let t = start; t <= end; t += cfg.stepSec * 1000) {
    const p = geoAt(rec, new Date(t));
    if (!p) continue;
    samples.push({ t, distKm: haversineKm(lat, lon, p.lat, p.lon) });
  }
  const passes = [];
  for (const m of localMinima(samples, cfg.mergeMinMs)) {
    const fine = refineClosest(rec, m.t, lat, lon, cfg.stepSec * 1000);
    if (!inSwath(fine.distKm, swath) || fine.t < start - 1000) continue;
    passes.push({
      norad: sat.id ?? sat.norad,
      name: sat.name,
      kind: sat.kind,
      swathKm: swath,
      t: fine.t,
      distKm: fine.distKm,
    });
    if (passes.length >= cfg.maxPerSat) break;
  }
  return passes;
}

export function nextPassesForList(list, lat, lon, now = new Date(), opts = {}) {
  const cfg = { ...DEFAULT_PASS_OPTS, ...opts };
  const all = [];
  for (const sat of list || []) {
    try { all.push(...nextPassesForSat(sat, lat, lon, now, cfg)); } catch { /* skip */ }
  }
  all.sort((a, b) => a.t - b.t);
  return all.slice(0, cfg.maxListed);
}

export async function nextPassesForListAsync(list, lat, lon, now = new Date(), opts = {}, yieldFn) {
  const cfg = { ...DEFAULT_PASS_OPTS, ...opts };
  const all = [];
  for (const sat of list || []) {
    try { all.push(...nextPassesForSat(sat, lat, lon, now, cfg)); } catch { /* skip */ }
    if (yieldFn) await yieldFn();
  }
  all.sort((a, b) => a.t - b.t);
  return all.slice(0, cfg.maxListed);
}
