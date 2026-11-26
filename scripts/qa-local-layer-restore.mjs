#!/usr/bin/env node
/**
 * Synthetic Node/mock-viewer lifecycle benchmark for equal-total local medical layers.
 * Cold activation measures fresh layer instances; restore measures disable then
 * re-enable on the same instances, where production code retains parsed features.
 * This is not a browser, GPU, frame-rate, or live-data benchmark.
 * Run: node --expose-gc scripts/qa-local-layer-restore.mjs
 */
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as Cesium from 'cesium';
import { createLocalGeoJsonLayer } from '../src/data/localGeojson.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_LAYER_COUNTS = [1, 3, 5];
const DEFAULT_TOTAL = 30_000;
const DEFAULT_REPETITIONS = 7;
const CONFIG_ORDER_SEED = 0x5eed1234;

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
  const options = { layerCounts: DEFAULT_LAYER_COUNTS, total: DEFAULT_TOTAL, repetitions: DEFAULT_REPETITIONS, output: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--layers') options.layerCounts = argv[++i].split(',').map(Number);
    else if (arg === '--total') options.total = Number(argv[++i]);
    else if (arg === '--repetitions') options.repetitions = Number(argv[++i]);
    else if (arg === '--output') options.output = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node --expose-gc scripts/qa-local-layer-restore.mjs [--layers 1,3,5] [--total 30000] [--repetitions 7] [--output path.json]');
      process.exit(0);
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (!options.layerCounts.length || options.layerCounts.some((n) => ![1, 3, 5].includes(n)) || new Set(options.layerCounts).size !== options.layerCounts.length)
    throw new Error('--layers must contain unique values from 1,3,5');
  if (!Number.isSafeInteger(options.total) || options.total > 50_000 || options.layerCounts.some((n) => options.total % n !== 0 || options.total / n < 5_000))
    throw new Error('--total must be at most 50000, divisible by every layer count, with at least 5000 candidates per layer to exercise the production bulk path');
  if (!Number.isSafeInteger(options.repetitions) || options.repetitions < 3 || options.repetitions > 10)
    throw new Error('--repetitions must be an integer from 3 through 10');
  return options;
}

function makeFixture(count, globalOffset) {
  const lines = new Array(count);
  for (let i = 0; i < count; i++) {
    const id = globalOffset + i;
    lines[i] = JSON.stringify({
      type: 'Feature',
      id: `synthetic-care-${id}`,
      properties: { name: `Synthetic care point ${id}`, access_band: ['served', 'limited', 'gap', 'desert'][id % 4], dist_km: 5 + (id % 40) },
      geometry: { type: 'Point', coordinates: [-97.8 + (id % 250) * 0.001, 30.1 + (Math.floor(id / 250) % 250) * 0.001] },
    });
  }
  return lines.join('\n');
}

function makeViewer() {
  const primitives = [];
  const dataSources = [];
  const moveEnd = new EventLane();
  const preRender = new EventLane();
  return {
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
      positionWC: Cesium.Cartesian3.fromDegrees(-97.4, 30.3, 1_000_000),
      positionCartographic: { height: 1_000_000 },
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
}

function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (fraction) => sorted[Math.floor((sorted.length - 1) * fraction)];
  const min = sorted[0];
  const p25 = at(0.25);
  const med = at(0.5);
  const p75 = at(0.75);
  const max = sorted.at(-1);
  return {
    minMs: Number(min.toFixed(2)),
    p25Ms: Number(p25.toFixed(2)),
    medianMs: Number(med.toFixed(2)),
    p75Ms: Number(p75.toFixed(2)),
    maxMs: Number(max.toFixed(2)),
    iqrMs: Number((p75 - p25).toFixed(2)),
  };
}

async function runCase(layerCount, totalCount, repetition, configurationOrderPosition = null) {
  globalThis.gc?.();
  const perLayer = totalCount / layerCount;
  const fixtureByUrl = new Map();
  const fetchCounts = new Map();
  const layers = [];
  const viewer = makeViewer();
  const priorFetch = globalThis.fetch;
  const priorWindow = globalThis.window;
  const priorInfo = console.info;
  const readyLogs = [];
  const prefix = `synthetic-care-${layerCount}-${repetition}`;
  for (let index = 0; index < layerCount; index++) {
    const url = `/${prefix}/layer-${index}.geojsonl`;
    fixtureByUrl.set(url, makeFixture(perLayer, index * perLayer));
    fetchCounts.set(url, 0);
    layers.push(createLocalGeoJsonLayer({
      id: `local-caregap-bench-${layerCount}-${index}`,
      url,
      name: `Synthetic CareGap ${index + 1}`,
      color: '#ff6a00',
      overlayHost: { setVisible() {}, setEntries() {}, clearSource() {} },
      projectToWindow: () => ({ x: 640, y: 400 }),
      screenSpaceEventHandlerFactory: () => ({ setInputAction() {}, destroy() {} }),
    }));
  }
  globalThis.fetch = async (url) => {
    const key = String(url);
    if (!fixtureByUrl.has(key)) throw new Error(`Unexpected non-fixture fetch: ${key}`);
    fetchCounts.set(key, fetchCounts.get(key) + 1);
    return { ok: true, status: 200, text: async () => fixtureByUrl.get(key) };
  };
  globalThis.window = { dispatchEvent() {} };
  console.info = (...args) => {
    if (String(args[0]).startsWith('[local-geojson] local-caregap-bench-')) readyLogs.push(String(args[0]));
    else priorInfo(...args);
  };
  const totals = () => layers.reduce((sum, layer) => sum + layer.getLodDiagnostics().total, 0);
  const points = () => viewer._diagnostics.primitives.reduce((sum, primitive) => sum + primitive.length, 0);
  try {
    globalThis.gc?.();
    const coldStart = performance.now();
    await Promise.all(layers.map((layer) => layer.enable(viewer)));
    const coldActivationMs = performance.now() - coldStart;
    const coldFetches = [...fetchCounts.values()].reduce((sum, count) => sum + count, 0);
    const coldPrimitivePoints = points();
    const coldLayerDataCount = totals();
    const coldLayerCounts = layers.map((layer) => ({ layerId: layer.id, candidateCount: layer.getLodDiagnostics().total }));
    const coldFetchCountsByLayer = [...fetchCounts.values()].map((count, index) => ({ layerId: layers[index].id, fetchCount: count }));
    if (coldPrimitivePoints !== totalCount || coldLayerDataCount !== totalCount)
      throw new Error(`Cold activation count mismatch: expected ${totalCount}, got primitive=${coldPrimitivePoints}, layers=${coldLayerDataCount}`);
    if (coldLayerCounts.some((row) => row.candidateCount !== perLayer) || coldFetchCountsByLayer.some((row) => row.fetchCount !== 1))
      throw new Error(`Cold activation per-layer count or fetch mismatch for ${layerCount} layers`);

    const disableStart = performance.now();
    for (const layer of layers) layer.disable(viewer);
    const disableMs = performance.now() - disableStart;
    const disabledPrimitivePoints = points();
    const disabledDataSources = viewer._diagnostics.dataSources.length;
    if (disabledPrimitivePoints !== 0 || disabledDataSources !== 0)
      throw new Error(`Disable did not release scene objects: primitive points=${disabledPrimitivePoints}, data sources=${disabledDataSources}`);

    const restoreStart = performance.now();
    await Promise.all(layers.map((layer) => layer.enable(viewer)));
    const restoreMs = performance.now() - restoreStart;
    const restoredPrimitivePoints = points();
    const restoredLayerDataCount = totals();
    const restoredLayerCounts = layers.map((layer) => ({ layerId: layer.id, candidateCount: layer.getLodDiagnostics().total }));
    const restoreFetchCountsByLayer = [...fetchCounts.values()].map((count, index) => ({ layerId: layers[index].id, fetchCount: count - 1 }));
    const restoredFetches = [...fetchCounts.values()].reduce((sum, count) => sum + count, 0) - coldFetches;
    if (restoredPrimitivePoints !== totalCount || restoredLayerDataCount !== totalCount)
      throw new Error(`Restore count mismatch: expected ${totalCount}, got primitive=${restoredPrimitivePoints}, layers=${restoredLayerDataCount}`);
    if (restoredFetches !== 0) throw new Error(`Restore unexpectedly fetched fixtures ${restoredFetches} additional times`);
    if (restoredLayerCounts.some((row) => row.candidateCount !== perLayer) || restoreFetchCountsByLayer.some((row) => row.fetchCount !== 0))
      throw new Error(`Restore per-layer count or fetch mismatch for ${layerCount} layers`);

    return {
      layerCount,
      totalCandidateCount: totalCount,
      candidatesPerLayer: perLayer,
      repetition,
      configurationOrderPosition,
      coldActivationMs: Number(coldActivationMs.toFixed(2)),
      disableMs: Number(disableMs.toFixed(2)),
      restoreMs: Number(restoreMs.toFixed(2)),
      coldFetches,
      restoreFetches: restoredFetches,
      coldPrimitivePoints,
      disabledPrimitivePoints,
      restoredPrimitivePoints,
      coldLayerDataCount,
      restoredLayerDataCount,
      coldLayerCounts,
      restoredLayerCounts,
      coldFetchCountsByLayer,
      restoreFetchCountsByLayer,
      coldDataSourceCount: layerCount,
      disabledDataSourceCount: disabledDataSources,
      restoredDataSourceCount: viewer._diagnostics.dataSources.length,
      exactPointCountsVerified: true,
      fixtureReadyLogs: readyLogs.length,
    };
  } finally {
    for (const layer of layers) {
      try { layer.disable(viewer); } catch { /* benchmark cleanup */ }
      try { layer.destroy(viewer); } catch { /* benchmark cleanup */ }
    }
    globalThis.fetch = priorFetch;
    if (priorWindow === undefined) delete globalThis.window;
    else globalThis.window = priorWindow;
    console.info = priorInfo;
    globalThis.gc?.();
  }
}

function summarize(rows) {
  return {
    layerCount: rows[0].layerCount,
    totalCandidateCount: rows[0].totalCandidateCount,
    candidatesPerLayer: rows[0].candidatesPerLayer,
    warmupsDiscarded: 1,
    measuredRepetitions: rows.length,
    coldActivationMs: distribution(rows.map((row) => row.coldActivationMs)),
    disableMs: distribution(rows.map((row) => row.disableMs)),
    restoreMs: distribution(rows.map((row) => row.restoreMs)),
    coldActivationCounts: rows.map((row) => row.coldPrimitivePoints),
    restoredCounts: rows.map((row) => row.restoredPrimitivePoints),
    coldFetchCounts: rows.map((row) => row.coldFetches),
    restoreFetchCounts: rows.map((row) => row.restoreFetches),
    exactCountChecksAllPassed: rows.every((row) => row.exactPointCountsVerified
      && row.coldLayerCounts.every((layer) => layer.candidateCount === row.candidatesPerLayer)
      && row.restoredLayerCounts.every((layer) => layer.candidateCount === row.candidatesPerLayer)),
    allColdFetchesExactlyOnce: rows.every((row) => row.coldFetchCountsByLayer.every((layer) => layer.fetchCount === 1)),
    allRestoresAvoidRefetch: rows.every((row) => row.restoreFetchCountsByLayer.every((layer) => layer.fetchCount === 0)),
  };
}

function permutations(values) {
  if (values.length <= 1) return [values.slice()];
  const result = [];
  for (let index = 0; index < values.length; index++) {
    const head = values[index];
    const tail = values.filter((_, candidateIndex) => candidateIndex !== index);
    for (const rest of permutations(tail)) result.push([head, ...rest]);
  }
  return result;
}

function makeConfigurationSchedule(values, repetitions, seed = CONFIG_ORDER_SEED) {
  const orders = permutations(values);
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
  for (let index = orders.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [orders[index], orders[swapIndex]] = [orders[swapIndex], orders[index]];
  }
  return {
    seed: `0x${(seed >>> 0).toString(16)}`,
    exhaustivePermutationCount: orders.length,
    shuffledPermutationCycle: orders,
    repetitions: Array.from({ length: repetitions }, (_, index) => orders[index % orders.length].slice()),
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const runs = [];
  const configurationSchedule = makeConfigurationSchedule(options.layerCounts, options.repetitions);
  const warmupOrder = configurationSchedule.repetitions[0];
  for (const layerCount of warmupOrder) await runCase(layerCount, options.total, 'warmup');
  for (let repetition = 1; repetition <= options.repetitions; repetition++) {
    for (const [position, layerCount] of configurationSchedule.repetitions[repetition - 1].entries())
      runs.push(await runCase(layerCount, options.total, repetition, position + 1));
  }
  const report = {
    schema: 'gev-local-layer-restore-benchmark/2',
    generatedAt: new Date().toISOString(),
    scope: 'Synthetic in-memory Node fixture benchmark using production local GeoJSON layer lifecycle with a mock Cesium viewer; no browser, GPU, network, live data, or FPS claim.',
    environment: {
      platform: process.platform,
      architecture: process.arch,
      node: process.version,
      cpuModel: os.cpus()[0]?.model || null,
      logicalCpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      gcExposed: typeof globalThis.gc === 'function',
    },
    design: {
      totalCandidateCountHeldConstant: options.total,
      layerCounts: options.layerCounts,
      candidatesPerLayerByConfiguration: Object.fromEntries(options.layerCounts.map((count) => [count, options.total / count])),
      minimumCandidatesPerLayer: 5_000,
      renderingPath: 'production PointPrimitiveCollection bulk path (each layer is at or above LOCAL_BULK_POINT_THRESHOLD)',
      coldActivation: 'Fresh layer instances and viewer; mock fetch returns deterministic generated GeoJSONL in memory.',
      disable: 'Disables every instance and verifies that all point primitives and data sources are released.',
      restore: 'Re-enables same instances; verifies parsed-feature cache avoids repeat fetch and exact point count is restored.',
      warmupsDiscardedPerConfiguration: 1,
      measuredRepetitions: options.repetitions,
      configurationOrder: {
        method: 'Deterministic seeded Fisher-Yates shuffle of all layer-count permutations, cycled across repetitions for counterbalanced order and position exposure.',
        seed: configurationSchedule.seed,
        exhaustivePermutationCount: configurationSchedule.exhaustivePermutationCount,
        shuffledPermutationCycle: configurationSchedule.shuffledPermutationCycle,
        warmupOrder,
        perRepetition: configurationSchedule.repetitions.map((order, index) => ({ repetition: index + 1, order })),
      },
    },
    sourceFingerprint: {
      gitHead: (() => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return null; } })(),
      localGeojsonCoreSha256: createHash('sha256').update(await readFile(path.join(ROOT, 'src/data/localGeojsonCore.js'))).digest('hex'),
      localGeojsonLodSha256: createHash('sha256').update(await readFile(path.join(ROOT, 'src/data/localGeojsonLod.js'))).digest('hex'),
      benchmarkScriptSha256: createHash('sha256').update(await readFile(fileURLToPath(import.meta.url))).digest('hex'),
    },
    summaries: options.layerCounts.map((count) => summarize(runs.filter((row) => row.layerCount === count))),
    runs,
    limitations: [
      'All fixtures and responses are synthetic and in-memory; no country baseline or hazard output is read or written.',
      'Node/mock-viewer timings measure layer loading and teardown CPU, not actual Cesium rendering, GPU pressure, browser frame rate, camera motion, or real-world network latency.',
      'The scenario isolates local layer lifecycle cost at equal total points; it does not represent every application layer or all-layer visual performance.',
    ],
  };
  const timestamp = report.generatedAt.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const output = options.output ? path.resolve(options.output)
    : path.join(ROOT, 'data', 'global', 'performance', `local-layer-restore-${timestamp}.json`);
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ output, summaries: report.summaries }, null, 2));
}

main().catch((error) => {
  console.error(error?.stack || error);
  process.exitCode = 1;
});
