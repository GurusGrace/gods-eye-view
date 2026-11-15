#!/usr/bin/env node
/**
 * Fixture-only CPU benchmark for the production local GeoJSON bulk path.
 * This uses real Cesium value objects but a mock viewer and synthetic records.
 * It does not fetch live data, toggle product layers, or measure GPU/FPS.
 * Run: node --expose-gc scripts/qa-local-bulk-activation.mjs
 */
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as Cesium from 'cesium';
import { createLocalGeoJsonLayer } from '../src/data/localGeojson.js';
import { infraLodBudget, infraRankScore, selectInfraLod } from '../src/data/localGeojsonLod.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SIZES = [6_000, 25_000, 50_000];
const DEFAULT_REPETITIONS = 3;

class EventLane {
  listeners = new Set();
  addEventListener(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  raise(...args) {
    for (const listener of [...this.listeners]) listener(...args);
  }
}

function parseArgs(argv) {
  const options = { sizes: DEFAULT_SIZES, repetitions: DEFAULT_REPETITIONS, output: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--sizes') options.sizes = argv[++i].split(',').map(Number);
    else if (arg === '--repetitions') options.repetitions = Number(argv[++i]);
    else if (arg === '--output') options.output = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node --expose-gc scripts/qa-local-bulk-activation.mjs [--sizes 6000,25000,50000] [--repetitions 3] [--output path.json]');
      process.exit(0);
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (!options.sizes.length || options.sizes.some((n) => !Number.isSafeInteger(n) || n < 5_000 || n > 100_000)) {
    throw new Error('--sizes must contain integer feature counts from 5000 through 100000');
  }
  if (!Number.isSafeInteger(options.repetitions) || options.repetitions < 3 || options.repetitions > 10) {
    throw new Error('--repetitions must be an integer from 3 through 10');
  }
  return options;
}

function makeFixture(count) {
  const lines = new Array(count);
  for (let i = 0; i < count; i++) {
    const band = ['served', 'limited', 'gap', 'desert'][i % 4];
    const feature = {
      type: 'Feature',
      id: `bench-${i}`,
      properties: { name: `Synthetic cell ${i}`, access_band: band, dist_km: 5 + (i % 40) },
      geometry: {
        type: 'Point',
        coordinates: [-97.8 + (i % 250) * 0.001, 30.1 + (Math.floor(i / 250) % 250) * 0.001],
      },
    };
    lines[i] = JSON.stringify(feature);
  }
  return lines.join('\n');
}

function makeViewer() {
  const primitives = [];
  const dataSources = [];
  const moveEnd = new EventLane();
  const preRender = new EventLane();
  const viewer = {
    selectedEntity: undefined,
    dataSources: {
      add(source) { dataSources.push(source); return source; },
      remove(source) {
        const index = dataSources.indexOf(source);
        if (index < 0) return false;
        dataSources.splice(index, 1);
        return true;
      },
    },
    camera: {
      positionWC: Cesium.Cartesian3.fromDegrees(-97.4, 30.3, 200_000),
      positionCartographic: { height: 200_000 },
      frustum: { fov: Math.PI / 3 },
      moveEnd,
      flyTo() {},
    },
    scene: {
      canvas: { clientWidth: 1280, clientHeight: 800 },
      preRender,
      primitives: {
        add(primitive) { primitives.push(primitive); return primitive; },
        remove(primitive) {
          const index = primitives.indexOf(primitive);
          if (index < 0) return false;
          primitives.splice(index, 1);
          return true;
        },
      },
      sampleHeightSupported: false,
      screenSpaceCameraController: { enableInputs: true },
      pick: () => undefined,
      requestRender() {},
    },
    _diagnostics: { primitives, dataSources, moveEnd, preRender },
  };
  return viewer;
}

function readBuildPhases(messages) {
  const line = messages.find((item) => item.startsWith('[local-geojson] local-caregap-pop ready'));
  const match = line?.match(/ready in (\d+)ms \(fetch (\d+), parse (\d+), build (\d+); (\d+) features/);
  return match ? {
    totalMs: Number(match[1]),
    fetchMs: Number(match[2]),
    parseMs: Number(match[3]),
    buildMs: Number(match[4]),
    loggedFeatureCount: Number(match[5]),
  } : null;
}

async function measureOne(featureCount, repetition) {
  let fixtureText = makeFixture(featureCount);
  const fixtureBytes = Buffer.byteLength(fixtureText);
  const priorFetch = globalThis.fetch;
  const priorWindow = globalThis.window;
  const priorInfo = console.info;
  const messages = [];
  const viewer = makeViewer();
  let clickHandler = null;
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => fixtureText });
  globalThis.window = { dispatchEvent() {} };
  console.info = (...args) => {
    if (String(args[0]).startsWith('[local-geojson] local-caregap-pop ready')) messages.push(String(args[0]));
    else priorInfo(...args);
  };
  const layer = createLocalGeoJsonLayer({
    id: 'local-caregap-pop',
    url: '/synthetic-caregap.geojsonl',
    name: 'Synthetic CareGap activation benchmark',
    color: '#ff6a00',
    overlayHost: { setVisible() {}, setEntries() {}, clearSource() {} },
    projectToWindow: () => ({ x: 640, y: 400 }),
    screenSpaceEventHandlerFactory: () => ({ setInputAction(fn) { clickHandler = fn; }, destroy() {} }),
  });

  try {
    globalThis.gc?.();
    const heapBefore = process.memoryUsage().heapUsed;
    const activationStarted = performance.now();
    await layer.enable(viewer);
    const activationMs = performance.now() - activationStarted;
    const buildPhases = readBuildPhases(messages);
    const primitiveCount = viewer._diagnostics.primitives.length;
    const bulkPrimitive = viewer._diagnostics.primitives[0];
    const bulkMarkerCount = bulkPrimitive?.length ?? 0;
    const bulkMarkerKind = bulkPrimitive instanceof Cesium.BillboardCollection
      ? 'billboard-glyph'
      : 'point-primitive';
    const entityCountBeforeLod = viewer._diagnostics.dataSources[0]?.entities.values.length ?? 0;
    fixtureText = null;
    globalThis.gc?.();
    const heapAfterActivation = process.memoryUsage().heapUsed;

    const firstLodStarted = performance.now();
    viewer._diagnostics.preRender.raise();
    const firstLodSelectionMs = performance.now() - firstLodStarted;
    const afterFirstLod = layer.getLodDiagnostics();
    const materializedEntities = viewer._diagnostics.dataSources[0]?.entities.values.length ?? 0;

    viewer.camera.positionWC = Cesium.Cartesian3.fromDegrees(-96.95, 30.7, 200_000);
    const moveSelectionStarted = performance.now();
    viewer._diagnostics.moveEnd.raise();
    viewer._diagnostics.preRender.raise();
    const moveReselectionMs = performance.now() - moveSelectionStarted;
    const afterMove = layer.getLodDiagnostics();

    return {
      featureCount,
      repetition,
      fixtureBytes,
      activationMs: Number(activationMs.toFixed(2)),
      buildPhases,
      primitiveCount,
      bulkMarkerCount,
      bulkMarkerKind,
      entityCountBeforeLod,
      materializedEntities,
      firstLodSelectionMs: Number(firstLodSelectionMs.toFixed(2)),
      firstLod: afterFirstLod,
      moveReselectionMs: Number(moveReselectionMs.toFixed(2)),
      moveLod: afterMove,
      heapAfterActivationBytes: heapAfterActivation,
      heapDeltaBytes: heapAfterActivation - heapBefore,
      gcAvailable: typeof globalThis.gc === 'function',
      selectedEntityCount: viewer._diagnostics.dataSources[0]?.entities.values.length ?? 0,
      clickHandlerRegistered: typeof clickHandler === 'function',
    };
  } finally {
    try { layer.disable(viewer); } catch { /* benchmark cleanup */ }
    try { layer.destroy(viewer); } catch { /* benchmark cleanup */ }
    globalThis.fetch = priorFetch;
    if (priorWindow === undefined) delete globalThis.window;
    else globalThis.window = priorWindow;
    console.info = priorInfo;
  }
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    min: Number(sorted[0].toFixed(2)),
    median: Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)),
    max: Number(sorted.at(-1).toFixed(2)),
  };
}

function aggregateRuns(runs) {
  const groups = new Map();
  for (const run of runs) {
    if (!groups.has(run.featureCount)) groups.set(run.featureCount, []);
    groups.get(run.featureCount).push(run);
  }
  return [...groups.entries()].map(([featureCount, rows]) => ({
    featureCount,
    repetitions: rows.length,
    activationMs: summarize(rows.map((row) => row.activationMs)),
    fetchMs: summarize(rows.map((row) => row.buildPhases?.fetchMs ?? 0)),
    parseMs: summarize(rows.map((row) => row.buildPhases?.parseMs ?? 0)),
    buildMs: summarize(rows.map((row) => row.buildPhases?.buildMs ?? 0)),
    firstLodSelectionMs: summarize(rows.map((row) => row.firstLodSelectionMs)),
    moveReselectionMs: summarize(rows.map((row) => row.moveReselectionMs)),
    firstLodCandidateScanMs: summarize(rows.map((row) => row.firstLod.phaseTimesMs?.candidateScan ?? 0)),
    firstLodSelectionPhaseMs: summarize(rows.map((row) => row.firstLod.phaseTimesMs?.selection ?? 0)),
    firstLodPublishPhaseMs: summarize(rows.map((row) => row.firstLod.phaseTimesMs?.publish ?? 0)),
    moveCandidateScanMs: summarize(rows.map((row) => row.moveLod.phaseTimesMs?.candidateScan ?? 0)),
    moveSelectionPhaseMs: summarize(rows.map((row) => row.moveLod.phaseTimesMs?.selection ?? 0)),
    movePublishPhaseMs: summarize(rows.map((row) => row.moveLod.phaseTimesMs?.publish ?? 0)),
    heapDeltaBytes: summarize(rows.map((row) => row.heapDeltaBytes)),
    bulkMarkerCount: rows[0].bulkMarkerCount,
    bulkMarkerKind: rows[0].bulkMarkerKind,
    materializedEntitiesAfterLod: rows.map((row) => row.materializedEntities),
    lodWalked: rows.map((row) => row.firstLod.walked),
    lodTotal: rows.map((row) => row.firstLod.total),
  }));
}

function referenceFullSort(candidates, { cameraHeightM, incumbentIds = new Set() } = {}) {
  const byId = new Map();
  for (const candidate of candidates) {
    if (candidate.inView !== true) continue;
    const row = {
      id: candidate.id,
      distanceM: candidate.distanceM,
      score: infraRankScore(candidate.priority, candidate.distanceM, incumbentIds.has(candidate.id)),
    };
    const prior = byId.get(row.id);
    if (!prior || row.score > prior.score || (row.score === prior.score && row.distanceM < prior.distanceM))
      byId.set(row.id, row);
  }
  const sortableDistance = (distance) => Number.isFinite(distance) && distance >= 0 ? distance : Number.MAX_VALUE;
  return [...byId.values()]
    .sort((a, b) => b.score - a.score || sortableDistance(a.distanceM) - sortableDistance(b.distanceM) || a.id.localeCompare(b.id))
    .slice(0, infraLodBudget(cameraHeightM).activeLimit)
    .map((row) => row.id);
}

function makeSelectionCandidates(count) {
  let seed = 0x51ec70;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x1_0000_0000;
  };
  return Array.from({ length: count }, (_, i) => ({
    id: `selection-${i}`,
    priority: [100, 500, 700, 1000][i % 4] + Math.floor(random() * 13),
    distanceM: Math.floor(random() * 20_000_000),
    inView: i % 3 !== 0,
  }));
}

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)].toFixed(2));
}

function benchmarkSelector(count, { warmups = 3, repetitions = 12, cameraHeightM = 1_000_000 } = {}) {
  const candidates = makeSelectionCandidates(count);
  const incumbentIds = new Set(Array.from({ length: Math.floor(count / 100) }, (_, i) => `selection-${i * 100}`));
  const options = { cameraHeightM, incumbentIds };
  const referenceIds = referenceFullSort(candidates, options);
  const boundedIds = selectInfraLod(candidates, options).activeIds;
  if (JSON.stringify(referenceIds) !== JSON.stringify(boundedIds))
    throw new Error(`bounded selector diverged from full-sort reference at ${count} candidates`);

  for (let i = 0; i < warmups; i++) {
    referenceFullSort(candidates, options);
    selectInfraLod(candidates, options);
  }

  const fullSortMs = [];
  const boundedTopKMs = [];
  for (let repetition = 0; repetition < repetitions; repetition++) {
    const measure = (run) => {
      const start = performance.now();
      run();
      return performance.now() - start;
    };
    if (repetition % 2 === 0) {
      fullSortMs.push(measure(() => referenceFullSort(candidates, options)));
      boundedTopKMs.push(measure(() => selectInfraLod(candidates, options)));
    } else {
      boundedTopKMs.push(measure(() => selectInfraLod(candidates, options)));
      fullSortMs.push(measure(() => referenceFullSort(candidates, options)));
    }
    globalThis.gc?.();
  }
  const fullMedian = percentile(fullSortMs, 0.5);
  const topKMedian = percentile(boundedTopKMs, 0.5);
  return {
    candidateCount: count,
    inViewCount: candidates.filter((candidate) => candidate.inView).length,
    cameraHeightM,
    activeBudget: infraLodBudget(cameraHeightM).activeLimit,
    warmups,
    repetitions,
    fullSortMedianMs: fullMedian,
    fullSortP95Ms: percentile(fullSortMs, 0.95),
    boundedTopKMedianMs: topKMedian,
    boundedTopKP95Ms: percentile(boundedTopKMs, 0.95),
    medianSpeedupPercent: Number(((1 - topKMedian / fullMedian) * 100).toFixed(1)),
    exactSelectedIdsMatch: true,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const runs = [];
  for (const featureCount of options.sizes) {
    // One warm-up pass is discarded for each fixture size before measurements.
    await measureOne(featureCount, 'warmup');
    for (let repetition = 1; repetition <= options.repetitions; repetition++) {
      runs.push(await measureOne(featureCount, repetition));
    }
  }
  const report = {
    schema: 'gev-local-bulk-activation-benchmark/1',
    generatedAt: new Date().toISOString(),
    scope: 'Node fixture timing with real Cesium values and a mock viewer; no GPU/browser/FPS claim.',
    environment: {
      platform: process.platform,
      architecture: process.arch,
      node: process.version,
      cpuModel: os.cpus()[0]?.model || null,
      logicalCpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      gcExposed: typeof globalThis.gc === 'function',
    },
    sourceFingerprint: {
      gitHead: (() => {
        try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); }
        catch { return null; }
      })(),
      localGeojsonCoreSha256: createHash('sha256').update(await readFile(path.join(ROOT, 'src/data/localGeojsonCore.js'))).digest('hex'),
      localGeojsonLodSha256: createHash('sha256').update(await readFile(path.join(ROOT, 'src/data/localGeojsonLod.js'))).digest('hex'),
      benchmarkScriptSha256: createHash('sha256').update(await readFile(fileURLToPath(import.meta.url))).digest('hex'),
      selector: 'bounded-worst-first-heap-top-k/1',
    },
    featureSizes: options.sizes,
    repetitions: options.repetitions,
    warmupsPerSize: 1,
    selectorComparison: options.sizes.map((size) => benchmarkSelector(size)),
    summaries: aggregateRuns(runs),
    runs,
    limitations: [
      'Synthetic point fixtures do not include live upstream latency, browser rendering, GPU work or production data parsing costs beyond JSONL parsing.',
      'Heap deltas are Node-process estimates and do not include browser/GPU/native Cesium allocations.',
      'Use the approved browser sampler for hardware-rendered all-layer FPS and WebGL measurements.',
    ],
  };
  const timestamp = report.generatedAt.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const output = options.output ? path.resolve(options.output)
    : path.join(ROOT, 'data', 'global', 'performance', `local-bulk-activation-${timestamp}.json`);
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ output, summaries: report.summaries }, null, 2));
}

main().catch((error) => {
  console.error(error?.stack || error);
  process.exitCode = 1;
});
