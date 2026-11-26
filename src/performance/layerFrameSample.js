const MIN_SAMPLE_MS = 250;
const MAX_SAMPLE_MS = 30_000;
let sampleInProgress = false;

function percentile(sorted, fraction) {
  if (!sorted.length) return null;
  return sorted[
    Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)
  ];
}

export function summarizeFrameTimestamps(timestamps = [], elapsedMs = 0) {
  const finiteTimestamps = timestamps.map(Number).filter(Number.isFinite);
  const intervals = [];
  for (let i = 1; i < finiteTimestamps.length; i++) {
    const interval = finiteTimestamps[i] - finiteTimestamps[i - 1];
    if (Number.isFinite(interval) && interval > 0) intervals.push(interval);
  }
  intervals.sort((a, b) => a - b);
  const elapsed = Number.isFinite(Number(elapsedMs))
    ? Math.max(0, Number(elapsedMs))
    : 0;
  return {
    frames: finiteTimestamps.length,
    fps: elapsed > 0 ? (finiteTimestamps.length * 1000) / elapsed : null,
    medianFrameMs: percentile(intervals, 0.5),
    p95FrameMs: percentile(intervals, 0.95),
    intervals: intervals.length,
  };
}

function layerSnapshot(dataManager) {
  const rows = dataManager?.getAll?.() || dataManager?.layers?.getAll?.() || [];
  return rows.map((layer) => ({
    id: String(layer.id || ''),
    name: String(layer.name || layer.id || 'Layer'),
    enabled: layer.enabled === true,
    lifecycleState: String(layer.lifecycleState || 'unknown'),
    count: Number.isFinite(Number(layer.stats?.count))
      ? Number(layer.stats.count)
      : null,
    status: String(layer.stats?.status || 'unknown'),
    unavailable:
      layer.stats?.unavailable === true || layer.stats?.available === false,
    keyRequired:
      layer.stats?.keyRequired === true || layer.stats?.missingKey === true,
  }));
}

function rendererSnapshot(viewer) {
  try {
    const canvas = viewer?.scene?.canvas;
    const context = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
    if (!context) return { vendor: null, renderer: null, unmasked: false };
    const debug = context.getExtension('WEBGL_debug_renderer_info');
    const vendorKey = debug?.UNMASKED_VENDOR_WEBGL || context.VENDOR;
    const rendererKey = debug?.UNMASKED_RENDERER_WEBGL || context.RENDERER;
    return {
      vendor: context.getParameter(vendorKey) || null,
      renderer: context.getParameter(rendererKey) || null,
      unmasked: Boolean(debug),
    };
  } catch {
    return { vendor: null, renderer: null, unmasked: false };
  }
}

/** Read-only developer probe; it never toggles layers or changes scene state. */
export async function sampleLayerScene({
  viewer,
  dataManager,
  getRenderDiagnostics = () => null,
  durationMs = 5_000,
  sampleLabel = 'manual',
} = {}) {
  const postRender = viewer?.scene?.postRender;
  if (!postRender?.addEventListener)
    throw new TypeError('A live Cesium scene is required');
  if (sampleInProgress)
    throw new Error('A layer frame sample is already running');
  const requestedMs = Number(durationMs);
  const sampleMs = Number.isFinite(requestedMs)
    ? Math.max(MIN_SAMPLE_MS, Math.min(MAX_SAMPLE_MS, requestedMs))
    : 5_000;
  const timestamps = [];
  const layersStart = layerSnapshot(dataManager);
  sampleInProgress = true;
  let remove = null;
  let started = 0;
  let elapsedMs = 0;
  try {
    started = performance.now();
    remove = postRender.addEventListener(() => {
      if (timestamps.length < MAX_SAMPLE_MS) timestamps.push(performance.now());
    });
    await new Promise((resolve) => setTimeout(resolve, sampleMs));
    elapsedMs = performance.now() - started;
  } finally {
    try {
      remove?.();
    } finally {
      sampleInProgress = false;
    }
  }
  const layers = layerSnapshot(dataManager);
  const enabledCount = layers.filter((layer) => layer.enabled).length;
  return {
    sampledAt: new Date().toISOString(),
    sampleLabel: String(sampleLabel || 'manual'),
    requestedMs: sampleMs,
    elapsedMs: Math.round(elapsedMs),
    visibilityState: globalThis.document?.visibilityState || 'unknown',
    browser: globalThis.navigator?.userAgent || null,
    platform:
      globalThis.navigator?.userAgentData?.platform ||
      globalThis.navigator?.platform ||
      null,
    webgl: rendererSnapshot(viewer),
    viewport: {
      width: Number(globalThis.innerWidth) || null,
      height: Number(globalThis.innerHeight) || null,
      devicePixelRatio: Number(globalThis.devicePixelRatio) || 1,
    },
    enabledLayerCount: enabledCount,
    registeredLayerCount: layers.length,
    allRegisteredLayersEnabled:
      layers.length > 0 &&
      enabledCount === layers.length &&
      layersStart.every((layer) => layer.enabled),
    layersStart,
    layers,
    renderGovernor: getRenderDiagnostics(),
    jsHeapBytes: Number(globalThis.performance?.memory?.usedJSHeapSize) || null,
    ...summarizeFrameTimestamps(timestamps, elapsedMs),
  };
}
