/**
 * CareGap v3.0 — Physics-Level Golden-Hour Triage & Optimization
 * Pure ES module, zero external dependencies (browser + Node.js).
 */

const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;
const KM_PER_DEG_LAT = 111.32;

/**
 * Spherical Haversine distance in kilometers.
 * @param {number} lat1
 * @param {number} lon1
 * @param {number} lat2
 * @param {number} lon2
 * @returns {number}
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return NaN;
  }
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const rLat1 = lat1 * DEG_TO_RAD;
  const rLat2 = lat2 * DEG_TO_RAD;
  const sinDLat = Math.sin(dLat * 0.5);
  const sinDLon = Math.sin(dLon * 0.5);
  const a = sinDLat * sinDLat + Math.cos(rLat1) * Math.cos(rLat2) * sinDLon * sinDLon;
  const clamped = a < 0 ? 0 : a > 1 ? 1 : a;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
}

function normalizeLon(lon) {
  let l = ((lon + 180) % 360 + 360) % 360 - 180;
  if (l === 180) l = -180;
  return l;
}

function bucketLat(lat) {
  const b = Math.floor(lat);
  return b < -90 ? -90 : b > 89 ? 89 : b;
}

function bucketLon(lon) {
  const b = Math.floor(normalizeLon(lon));
  return b < -180 ? -180 : b > 179 ? 179 : b;
}

function cellKey(bLat, bLon) {
  return (bLat + 90) * 360 + (bLon + 180);
}

/**
 * 1-degree bucketed spatial hash storing coordinates in flat TypedArrays
 * with expanding-ring nearest-k lookup.
 */
export class SpatialFacilityGrid {
  constructor(initialCapacity = 1024) {
    const cap = Math.max(16, initialCapacity | 0);
    this._capacity = cap;
    this._count = 0;
    this._lats = new Float64Array(cap);
    this._lons = new Float64Array(cap);
    this._metas = new Array(cap);
    this._buckets = new Map();
  }

  get size() {
    return this._count;
  }

  _grow() {
    const nextCap = this._capacity * 2;
    const nextLats = new Float64Array(nextCap);
    const nextLons = new Float64Array(nextCap);
    nextLats.set(this._lats);
    nextLons.set(this._lons);
    this._lats = nextLats;
    this._lons = nextLons;
    this._metas.length = nextCap;
    this._capacity = nextCap;
  }

  add(lat, lon, meta = null) {
    const la = Number(lat);
    const lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90) {
      return -1;
    }
    if (this._count >= this._capacity) {
      this._grow();
    }
    const idx = this._count++;
    const normLo = normalizeLon(lo);
    this._lats[idx] = la;
    this._lons[idx] = normLo;
    this._metas[idx] = meta;

    const key = cellKey(bucketLat(la), bucketLon(normLo));
    let bucket = this._buckets.get(key);
    if (!bucket) {
      bucket = [];
      this._buckets.set(key, bucket);
    }
    bucket.push(idx);
    return idx;
  }

  nearest(lat, lon, k = 8, maxKm = 250) {
    const la = Number(lat);
    const lo = Number(lon);
    const limit = Math.max(0, k | 0);
    const maxDist = Number(maxKm);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || limit === 0 || !Number.isFinite(maxDist) || maxDist < 0 || this._count === 0) {
      return [];
    }

    const normLo = normalizeLon(lo);
    const cLat = bucketLat(la);
    const cLon = bucketLon(normLo);
    const maxR = Math.ceil(maxDist / 111.0);
    const visited = new Set();
    const candidates = [];

    const scanBucket = (bLat, bLon) => {
      const wrappedLon = ((bLon + 180) % 360 + 360) % 360 - 180;
      const key = cellKey(bLat, wrappedLon);
      if (visited.has(key)) return;
      visited.add(key);

      const bucket = this._buckets.get(key);
      if (!bucket) return;
      for (let i = 0; i < bucket.length; i++) {
        const idx = bucket[i];
        const fLat = this._lats[idx];
        const fLon = this._lons[idx];
        const km = haversineKm(la, normLo, fLat, fLon);
        if (km <= maxDist) {
          candidates.push({ lat: fLat, lon: fLon, km, meta: this._metas[idx] });
        }
      }
    };

    for (let r = 0; r <= maxR; r++) {
      const ringRadiusKm = Math.min(maxDist, (r + 1) * KM_PER_DEG_LAT);
      const latMin = Math.max(-90, cLat - r);
      const latMax = Math.min(89, cLat + r);

      for (let bLat = latMin; bLat <= latMax; bLat++) {
        const worstAbsLat = Math.min(89.5, Math.max(Math.abs(la), Math.abs(bLat), Math.abs(bLat + 1)));
        const cosLat = Math.max(0.01, Math.cos(worstAbsLat * DEG_TO_RAD));
        const lonSpan = Math.min(180, Math.ceil((ringRadiusKm / 111.0) / cosLat) + 2);
        for (let dLon = -lonSpan; dLon <= lonSpan; dLon++) {
          scanBucket(bLat, cLon + dLon);
        }
      }

      if (candidates.length >= limit) {
        candidates.sort((a, b) => a.km - b.km);
        if (candidates.length > limit) candidates.length = limit;
        if (candidates[limit - 1].km <= r * 111.0) {
          break;
        }
      }
    }

    candidates.sort((a, b) => a.km - b.km);
    if (candidates.length > limit) candidates.length = limit;
    return candidates;
  }
}

/**
 * Compute Golden-Hour Care Potential, Redundancy Entropy, and Airbridge Criticality.
 * @param {number} lat
 * @param {number} lon
 * @param {Array<{km?: number, d?: number, exposure?: number}>} nearbyFacilities
 * @param {object} [opts]
 */
export function computeCarePotential(lat, lon, nearbyFacilities = [], opts = {}) {
  const tauMin = Number.isFinite(Number(opts.tauMin)) && Number(opts.tauMin) > 0 ? Number(opts.tauMin) : 60;
  const roadTortuosity = Number.isFinite(Number(opts.roadTortuosity)) ? Number(opts.roadTortuosity) : 1.35;
  const groundKmh = Number.isFinite(Number(opts.groundKmh)) && Number(opts.groundKmh) > 0 ? Number(opts.groundKmh) : 45;
  const heliKmh = Number.isFinite(Number(opts.heliKmh)) && Number(opts.heliKmh) > 0 ? Number(opts.heliKmh) : 220;
  const heliDispatchMin = Number.isFinite(Number(opts.heliDispatchMin)) ? Number(opts.heliDispatchMin) : 12;

  const list = Array.isArray(nearbyFacilities) ? nearbyFacilities : [];
  const contributions = [];
  let phi = 0;
  let nearestKm = null;
  let countWithin60Min = 0;

  for (let i = 0; i < list.length; i++) {
    const f = list[i];
    if (!f) continue;
    const rawKm = Number.isFinite(Number(f.km)) ? Number(f.km) : Number(f.d);
    if (!Number.isFinite(rawKm) || rawKm < 0) continue;

    if (nearestKm === null || rawKm < nearestKm) {
      nearestKm = rawKm;
    }

    const tGround = (rawKm * roadTortuosity / groundKmh) * 60;
    if (tGround <= 60) countWithin60Min++;

    const exposure = Math.max(0, Math.min(1, Number(f.exposure) || 0));
    const w = Math.max(0.1, 1 - 0.85 * exposure);
    const kVal = w * Math.exp(-tGround / tauMin);
    contributions.push(kVal);
    phi += kVal;
  }

  const survivalIndex = 1 - Math.exp(-phi);

  let entropy = 0;
  if (phi > 0 && contributions.length > 1) {
    for (let i = 0; i < contributions.length; i++) {
      const p = contributions[i] / phi;
      if (p > 0) {
        entropy -= p * Math.log(p);
      }
    }
  }

  const singlePointOfFailure = contributions.length > 0 && entropy < 0.35;
  const estGroundMin = nearestKm != null ? (nearestKm * roadTortuosity / groundKmh) * 60 : null;
  const estHeliMin = nearestKm != null ? (nearestKm / heliKmh) * 60 + heliDispatchMin : null;
  const lambdaAir =
    estGroundMin != null && estHeliMin > 0
      ? estGroundMin / estHeliMin
      : nearestKm == null
        ? 9.9
        : 0;

  let phase = 'GROUND_SERVED';
  if (nearestKm == null || nearestKm >= 20 || lambdaAir >= 1.8) {
    phase = 'AIRBRIDGE_CRITICAL';
  } else if (nearestKm >= 5) {
    phase = 'LIMITED';
  }

  return {
    phi,
    survivalIndex,
    entropy,
    singlePointOfFailure,
    nearestKm,
    estGroundMin,
    estHeliMin,
    lambdaAir,
    phase,
    countWithin60Min,
  };
}

/**
 * Weiszfeld's iterative algorithm for the weighted Fermat-Weber geometric median
 * on a local tangent plane with cos(lat) longitude scaling.
 * @param {Array<{lat: number, lon: number, weight?: number, name?: string}>} points
 * @param {number} [maxIter=25]
 */
export function solveOptimalStagingPoint(points, maxIter = 25) {
  if (!Array.isArray(points) || points.length === 0) return null;

  const valid = [];
  let sumW = 0;
  let initLat = 0;
  let initLon = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!p) continue;
    const lat = Number(p.lat);
    const lon = Number(p.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const rawW = Number(p.weight);
    const weight = Number.isFinite(rawW) && rawW > 0 ? rawW : 1;
    valid.push({ lat, lon, weight, name: p.name });
    sumW += weight;
    initLat += lat * weight;
    initLon += lon * weight;
  }

  if (valid.length === 0 || sumW <= 0) return null;

  let lat = initLat / sumW;
  let lon = initLon / sumW;
  const limitIter = Math.max(1, maxIter | 0);
  let iterations = 0;

  if (valid.length > 1) {
    const eps = 1e-6;
    for (let iter = 0; iter < limitIter; iter++) {
      iterations = iter + 1;
      const cosLat = Math.max(0.1, Math.cos(lat * DEG_TO_RAD));
      let numLat = 0;
      let numLon = 0;
      let den = 0;

      for (let i = 0; i < valid.length; i++) {
        const pt = valid[i];
        const dy = pt.lat - lat;
        const dx = (pt.lon - lon) * cosLat;
        const d = Math.max(eps, Math.hypot(dx, dy));
        const inv = pt.weight / d;
        numLat += pt.lat * inv;
        numLon += pt.lon * inv;
        den += inv;
      }

      if (den <= 0) break;
      const nextLat = numLat / den;
      const nextLon = numLon / den;
      const step = Math.hypot((nextLon - lon) * cosLat, nextLat - lat);
      lat = nextLat;
      lon = nextLon;
      if (step < 1e-7) break;
    }
  } else {
    iterations = 1;
  }

  let weightedDistSum = 0;
  let maxDistKm = 0;
  for (let i = 0; i < valid.length; i++) {
    const pt = valid[i];
    const dKm = haversineKm(lat, lon, pt.lat, pt.lon);
    weightedDistSum += pt.weight * dKm;
    if (dKm > maxDistKm) maxDistKm = dKm;
  }

  return {
    lat,
    lon,
    avgWeightedKm: weightedDistSum / sumW,
    maxDistKm,
    servedCount: valid.length,
    iterations,
  };
}
