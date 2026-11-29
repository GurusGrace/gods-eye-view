import test from 'node:test';
import assert from 'node:assert/strict';
import {
  haversineKm,
  SpatialFacilityGrid,
  computeCarePotential,
  solveOptimalStagingPoint,
} from '../../public/maplibre/caregap-physics.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('SpatialFacilityGrid.nearest matches brute-force Haversine on 500 synthetic global points', () => {
  const rng = mulberry32(20261129);
  const grid = new SpatialFacilityGrid(64);
  const pts = [];

  for (let i = 0; i < 500; i++) {
    const lat = -75 + rng() * 150;
    const lon = -180 + rng() * 360;
    const meta = { id: `fac-${i}` };
    pts.push({ lat, lon, meta });
    grid.add(lat, lon, meta);
  }
  assert.equal(grid.size, 500);

  // Query 25 random global points (plus an antimeridian test point)
  const queries = [
    { lat: 0, lon: 179.9 },
    { lat: 0, lon: -179.9 },
  ];
  for (let q = 0; q < 25; q++) {
    queries.push({
      lat: -70 + rng() * 140,
      lon: -180 + rng() * 360,
    });
  }

  for (const q of queries) {
    const maxKm = 2500;
    const k = 8;
    const got = grid.nearest(q.lat, q.lon, k, maxKm);
    const brute = pts
      .map((p) => ({
        lat: p.lat,
        lon: p.lon,
        km: haversineKm(q.lat, q.lon, p.lat, p.lon),
        meta: p.meta,
      }))
      .filter((p) => p.km <= maxKm)
      .sort((a, b) => a.km - b.km)
      .slice(0, k);

    assert.equal(got.length, brute.length);
    for (let i = 0; i < brute.length; i++) {
      assert.ok(
        Math.abs(got[i].km - brute[i].km) < 0.01,
        `distance mismatch at rank ${i}: ${got[i].km} vs ${brute[i].km}`,
      );
    }
  }
});

test('computeCarePotential single vs multi-facility redundancy and airbridge criticality', () => {
  const single = computeCarePotential(31.62, 74.87, [{ km: 3, exposure: 0 }]);
  assert.equal(single.entropy, 0);
  assert.equal(single.singlePointOfFailure, true);
  assert.equal(single.phase, 'GROUND_SERVED');
  assert.equal(single.countWithin60Min, 1);

  const quad = computeCarePotential(31.62, 74.87, [
    { km: 3, exposure: 0 },
    { km: 3, exposure: 0 },
    { km: 3, exposure: 0 },
    { km: 3, exposure: 0 },
  ]);
  assert.ok(quad.entropy > 1.3, `expected entropy > 1.3, got ${quad.entropy}`);
  assert.equal(quad.singlePointOfFailure, false);
  assert.ok(quad.phi > single.phi, `expected quad phi (${quad.phi}) > single phi (${single.phi})`);

  const far = computeCarePotential(31.62, 74.87, [{ km: 35, exposure: 0 }]);
  assert.equal(far.phase, 'AIRBRIDGE_CRITICAL');
  assert.ok(far.lambdaAir >= 1.8, `expected lambdaAir >= 1.8, got ${far.lambdaAir}`);
});

test('solveOptimalStagingPoint converges to centroid on symmetric triangle and shifts toward heavy cluster', () => {
  assert.equal(solveOptimalStagingPoint([]), null);

  // Equilateral triangle near equator so cos(lat) ~ 1
  const tri = [
    { lat: 0, lon: 0, weight: 1, name: 'A' },
    { lat: 0, lon: 1, weight: 1, name: 'B' },
    { lat: Math.sqrt(3) / 2, lon: 0.5, weight: 1, name: 'C' },
  ];
  const expectedLat = Math.sqrt(3) / 6;
  const expectedLon = 0.5;
  const optTri = solveOptimalStagingPoint(tri, 50);
  assert.ok(optTri);
  assert.ok(Math.abs(optTri.lat - expectedLat) < 0.05);
  assert.ok(Math.abs(optTri.lon - expectedLon) < 0.05);
  assert.equal(optTri.servedCount, 3);

  // Heavily weighted cluster near (10.0, 20.0) vs outlier at (12.0, 22.0)
  const cluster = [
    { lat: 10.0, lon: 20.0, weight: 10, name: 'Cluster-1' },
    { lat: 10.05, lon: 20.05, weight: 10, name: 'Cluster-2' },
    { lat: 12.0, lon: 22.0, weight: 1, name: 'Outlier' },
  ];
  const optCluster = solveOptimalStagingPoint(cluster, 50);
  assert.ok(optCluster);
  const unweightedLat = (10.0 + 10.05 + 12.0) / 3;
  const unweightedLon = (20.0 + 20.05 + 22.0) / 3;

  const totalWeightedDist = (lat, lon) =>
    cluster.reduce((s, p) => s + p.weight * haversineKm(lat, lon, p.lat, p.lon), 0);

  assert.ok(
    totalWeightedDist(optCluster.lat, optCluster.lon) <= totalWeightedDist(unweightedLat, unweightedLon),
    'optimal staging point must achieve <= total weighted distance than unweighted centroid',
  );
  assert.ok(optCluster.lat < unweightedLat && optCluster.lon < unweightedLon);
});
