import { drawMarkerObject, markerObjectShapes } from './markerObjectArtwork.js';
import { hazardRasterKind, markerRasterSprite } from './markerRasterAssets.js';
const GLYPHS = Object.freeze({
  facility:
    '<path d="M9 24V12h14v12M7 24h18M13 12V7h6v5M16 8v3m-1.5-1.5h3M14 24v-5h4v5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><path d="M11 15h2m6 0h2m-10 3h2m6 0h2" stroke="#ffffff" stroke-width="1.6"/>',
  gap: '<path d="m16 7.4 8.6 8.6-8.6 8.6-8.6-8.6 8.6-8.6Z" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.8" fill="#ffffff"/>',
  population:
    '<circle cx="16" cy="11" r="3" fill="#ffffff"/><path d="M10.2 22.8c.5-3.4 2.5-5.2 5.8-5.2s5.3 1.8 5.8 5.2Z" fill="#ffffff"/><circle cx="9.2" cy="12.8" r="2.1" fill="#ffffff"/><path d="M5.8 21.6c.3-2.1 1.4-3.4 3.4-3.7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><circle cx="22.8" cy="12.8" r="2.1" fill="#ffffff"/><path d="M26.2 21.6c-.3-2.1-1.4-3.4-3.4-3.7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>',
  travel:
    '<circle cx="16" cy="16" r="7.6" fill="none" stroke="#ffffff" stroke-width="2.5"/><path d="M16 10.8v5.2l3.8 2.4M16 5v2M27 16h-2" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>',
  water:
    '<path d="M8.2 18.2c2.6-2.6 5.2-2.6 7.8 0s5.2 2.6 7.8 0M8.2 22.4c2.6-2.6 5.2-2.6 7.8 0s5.2 2.6 7.8 0M16 8.2v6.8m-3.4-3.4 3.4 3.4 3.4-3.4" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  network:
    '<circle cx="16" cy="18" r="2.5" fill="#ffffff"/><path d="M16 20v3.6M13 23.6h6" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round"/><path d="M11.6 14a6 6 0 0 1 8.8 0M9 11a9.6 9.6 0 0 1 14 0" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round"/>',
  hazard:
    '<path d="m16 7 9 15.8H7L16 7Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 12v5m0 3.2h.01" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>',
  polar:
    '<path d="M16 6.4v3.2M16 22.4v3.2M6.4 16h3.2M22.4 16h3.2" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/><circle cx="16" cy="16" r="7" fill="none" stroke="#ffffff" stroke-width="2.4"/><path d="M10.4 12.2c1.4-1.6 2.6-1.6 4 0s2.6 1.6 4 0M10.4 16.4c1.4-1.6 2.6-1.6 4 0s2.6 1.6 4 0M10.4 20.6c1.4-1.6 2.6-1.6 4 0s2.6 1.6 4 0" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>',
  censor:
    '<circle cx="16" cy="16" r="9.2" fill="none" stroke="#ffffff" stroke-width="2.5"/><path d="M6.2 6.2 25.8 25.8" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/><path d="M16 4.6v3.6M16 23.8v3.6M4.6 16h3.6M23.8 16h3.6" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>',
  flame:
    '<path d="M16 6.2c2.2 3.3 5.8 5.9 5.8 10.3a5.8 5.8 0 0 1-11.6 0c0-2.9 1.6-5.3 3.3-7.2-.2 1.8.8 2.9 2 3.2-.6-2.1 0-4.3.5-6.3Z" fill="#ffffff"/>',
});

const LAYER_GLYPHS = Object.freeze({
  'local-hospitals': 'facility',
  'local-overture-healthcare': 'facility',
  'local-caregap': 'gap',
  'local-caregap-pop': 'population',
  'local-caregap-traveltime': 'travel',
  'local-caregap-dam-downstream': 'water',
  'local-caregap-netctx': 'network',
  'local-caregap-fac-netctx': 'network',
  'local-caregap-hazard': 'hazard',
  'local-firms': 'flame',
  'local-caregap-ind-overture': 'gap',
  'local-antarctic-censored': 'censor',
});

const ACCESS_BAND_COLORS = Object.freeze({
  served: '#3fb950',
  limited: '#d29922',
  gap: '#f0883e',
  desert: '#f85149',
});
const ACCESS_BAND_LAYERS = new Set([
  'local-caregap',
  'local-caregap-pop',
  'local-caregap-traveltime',
  'local-caregap-ind-overture',
]);

const imageCache = new Map();
const SAFE_ACCENT = /^#[0-9a-f]{6}$/i;

/** Use the published straight-line access band or WFIGS-style hazard severity ramp where provided. */
export function caregapLayerMarkerColor(layerId, properties = {}, fallback) {
  const band = String(properties?.access_band || '')
    .trim()
    .toLowerCase();
  if (ACCESS_BAND_LAYERS.has(layerId) && ACCESS_BAND_COLORS[band])
    return ACCESS_BAND_COLORS[band];
  if (layerId === 'local-caregap-hazard') {
    const risk = String(properties?.risk_band || '').trim().toLowerCase();
    const sev = Number(properties?.severity);
    const hasSev = Number.isFinite(sev) && properties?.severity !== '' && properties?.severity !== null;
    if (risk === 'high' || (hasSev && sev >= 0.45)) return '#ff3b30'; // Red: High priority / Uncontained Wildfire (<5 km)
    if (risk === 'medium' || (hasSev && sev >= 0.25)) return '#ff7a00'; // Orange: Medium priority / Partial containment / Brush-Crop fire
    if (risk === 'low') {
      if (hasSev && sev < 0.08) return '#8bc34a'; // Lime-Green: Contained / Minor stationary roof-HVAC thermal source
      return '#ffb300'; // Yellow-Amber: Low priority / 50-99% contained / Factory-Industrial heat
    }
    if (hasSev) {
      if (sev >= 0.12) return '#ffb300';
      return '#8bc34a';
    }
  }
  return SAFE_ACCENT.test(String(fallback)) ? fallback : '#55d6ff';
}

function hexToRgb(hex) {
  const n = Number.parseInt(String(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const rgbHex = ([r, g, b]) =>
  `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;

/**
 * Volume heat ramp for marker colour, low to high. No black anywhere:
 * green -> lime -> yellow -> orange -> red. The artwork is a photoreal material
 * render, so the colour lives in the light pool and the pin instead of being
 * painted onto the object; that keeps the marker readable on any satellite skin
 * without flattening it back into a 2D sticker.
 */
const HEAT_STOPS = [
  [0, [86, 214, 122]],
  [3, [166, 226, 68]],
  [8, [250, 205, 56]],
  [18, [251, 146, 60]],
  [40, [250, 106, 74]],
  [110, [239, 62, 45]],
];
export function markerHeatColor(count) {
  const n = Math.max(0, Number(count) || 0);
  let a = HEAT_STOPS[0];
  let b = HEAT_STOPS[HEAT_STOPS.length - 1];
  for (let i = 0; i < HEAT_STOPS.length - 1; i++) {
    if (n >= HEAT_STOPS[i][0] && n <= HEAT_STOPS[i + 1][0]) {
      a = HEAT_STOPS[i];
      b = HEAT_STOPS[i + 1];
      break;
    }
  }
  if (n >= b[0]) return rgbHex(b[1]);
  const t = (n - a[0]) / Math.max(1, b[0] - a[0]);
  return rgbHex([
    Math.round(a[1][0] + (b[1][0] - a[1][0]) * t),
    Math.round(a[1][1] + (b[1][1] - a[1][1]) * t),
    Math.round(a[1][2] + (b[1][2] - a[1][2]) * t),
  ]);
}

function drawCanvasGlyph(ctx, kind) {
  ctx.save();
  ctx.scale(2, 2); // 32x32 logical coordinate space -> 64x64 pixel canvas
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'facility') {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(9, 24); ctx.lineTo(9, 12); ctx.lineTo(23, 12); ctx.lineTo(23, 24);
    ctx.moveTo(7, 24); ctx.lineTo(25, 24);
    ctx.moveTo(13, 12); ctx.lineTo(13, 7); ctx.lineTo(19, 7); ctx.lineTo(19, 12);
    ctx.moveTo(16, 8); ctx.lineTo(16, 11);
    ctx.moveTo(14.5, 9.5); ctx.lineTo(17.5, 9.5);
    ctx.moveTo(14, 24); ctx.lineTo(14, 19); ctx.lineTo(18, 19); ctx.lineTo(18, 24);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const y of [15, 18]) {
      ctx.moveTo(11, y); ctx.lineTo(13, y);
      ctx.moveTo(19, y); ctx.lineTo(21, y);
    }
    ctx.stroke();
  } else if (kind === 'hazard') {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, 7.6);
    ctx.lineTo(24.2, 22);
    ctx.lineTo(7.8, 22);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, 12.4);
    ctx.lineTo(16, 16.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, 19.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'gap') {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, 7.8);
    ctx.lineTo(24.2, 16);
    ctx.lineTo(16, 24.2);
    ctx.lineTo(7.8, 16);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, 16, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'population') {
    ctx.beginPath();
    ctx.arc(16, 11.4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, 22.4, 5.4, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'travel') {
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(16, 16, 7.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, 11.4);
    ctx.lineTo(16, 16);
    ctx.lineTo(19.6, 18.2);
    ctx.stroke();
  } else if (kind === 'water') {
    ctx.lineWidth = 2.3;
    for (const y of [13.6, 18.2]) {
      ctx.beginPath();
      ctx.moveTo(8.6, y);
      ctx.bezierCurveTo(11, y - 2.5, 13.5, y - 2.5, 16, y);
      ctx.bezierCurveTo(18.5, y + 2.5, 21, y + 2.5, 23.4, y);
      ctx.stroke();
    }
  } else if (kind === 'network') {
    ctx.beginPath();
    ctx.arc(16, 18.6, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(16, 18.6, 5.6, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, 18.6, 9, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  } else if (kind === 'flame') {
    ctx.beginPath();
    ctx.moveTo(16, 7.0);
    ctx.bezierCurveTo(19.5, 10.6, 22.0, 13.6, 22.0, 17.2);
    ctx.arc(16, 17.2, 6.0, 0, Math.PI, false);
    ctx.bezierCurveTo(10.0, 14.0, 12.2, 11.2, 14.2, 9.2);
    ctx.bezierCurveTo(13.8, 11.2, 14.8, 12.6, 16.0, 13.0);
    ctx.bezierCurveTo(15.2, 10.8, 15.4, 8.8, 16, 7.0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(16, 16, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10.2, 10.2);
    ctx.lineTo(21.8, 21.8);
    ctx.stroke();
  }
  ctx.restore();
}

// Glossy enamel map badge: accent halo, turned-metal rim, domed enamel with a
// top-left key light, white embossed symbol and a physical location tip.
// Everything is authored in the shared 64-unit space (already 4x supersampled)
// so the two-stage downsample keeps the rim and the symbol perfectly smooth.
// Photoreal 3D icon marker: accent light pool, grounded contact shadow, then
// the artwork itself. The art already carries its own materials and lighting,
// so it is placed straight, never inside the enamel dome.
function drawRasterMarker(ctx, color, raster) {
  const [r, g, b] = hexToRgb(color);
  const ink = (a) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const w = raster.width;
  const h = raster.height;
  const ratio = Math.min(56 / w, 51 / h);
  const dw = w * ratio;
  const dh = h * ratio;
  const dx = 32 - dw / 2;
  const dy = 58 - dh;

  // Golden sun-pool under the artwork (the King's light), warm at the core and
  // falling through the layer's own accent so the glow still reads as this
  // layer's colour at the fringe. Elliptical: wider than tall, so it sits on the
  // ground instead of ringing the object like a disc.
  ctx.save();
  ctx.translate(32, 41);
  ctx.scale(1, 0.82);
  const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  pool.addColorStop(0, 'rgba(255, 249, 226, 0.8)');
  pool.addColorStop(0.13, `rgba(${r}, ${g}, ${b}, 0.62)`);
  pool.addColorStop(0.34, `rgba(${r}, ${g}, ${b}, 0.34)`);
  pool.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.15)`);
  pool.addColorStop(0.85, `rgba(${r}, ${g}, ${b}, 0.045)`);
  pool.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = pool;
  ctx.fill();
  ctx.restore();

  // Ground contact: a tight dark core so the object is planted, not pasted.
  ctx.save();
  ctx.translate(32, 53);
  ctx.scale(1, 0.34);
  const contact = ctx.createRadialGradient(0, 0, 1, 0, 0, 17);
  contact.addColorStop(0, 'rgba(4, 12, 20, 0.5)');
  contact.addColorStop(0.55, 'rgba(4, 12, 20, 0.22)');
  contact.addColorStop(1, 'rgba(4, 12, 20, 0)');
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fillStyle = contact;
  ctx.fill();
  ctx.restore();

  // Warm bounce on the body, then the art itself once more on top.
  ctx.save();
  ctx.shadowColor = 'rgba(255, 206, 118, 0.85)';
  ctx.shadowBlur = 3.4;
  ctx.drawImage(raster, dx, dy, dw, dh);
  ctx.restore();

  ctx.save();
  ctx.shadowColor = 'rgba(4, 12, 20, 0.45)';
  ctx.shadowBlur = 1.8;
  ctx.shadowOffsetY = 1.2;
  ctx.drawImage(raster, dx, dy, dw, dh);
  ctx.restore();
}

function drawEnamelBadge(ctx, kind, color) {
  const [r, g, b] = hexToRgb(color);
  const ink = (a) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const CX = 30;
  const CY = 28;
  const RIM = 18.8;
  const DOME = 16.2;
  const TIP_Y = 57.6;

  // Coloured light pool so the badge detaches from any terrain underneath.
  const halo = ctx.createRadialGradient(CX, CY, DOME * 0.72, CX, CY, 34);
  halo.addColorStop(0, ink(0.52));
  halo.addColorStop(0.4, ink(0.2));
  halo.addColorStop(1, ink(0));
  ctx.beginPath();
  ctx.arc(CX, CY, 34, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();

  const metalPath = () => {
    ctx.beginPath();
    ctx.arc(CX, CY, RIM, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(CX - 6.6, CY + RIM - 3.6);
    ctx.lineTo(CX, TIP_Y);
    ctx.lineTo(CX + 6.6, CY + RIM - 3.6);
    ctx.closePath();
    ctx.fill();
  };

  // Cast shadow + chrome body.
  const metal = ctx.createLinearGradient(CX - RIM, CY - RIM, CX + RIM, CY + RIM);
  metal.addColorStop(0, '#ffffff');
  metal.addColorStop(0.3, '#eef4f9');
  metal.addColorStop(0.52, '#c4d1dc');
  metal.addColorStop(0.72, '#f7fafc');
  metal.addColorStop(1, '#9dadbb');
  ctx.save();
  ctx.shadowColor = 'rgba(5, 13, 22, 0.45)';
  ctx.shadowBlur = 3.4;
  ctx.shadowOffsetY = 2.4;
  ctx.fillStyle = metal;
  metalPath();
  ctx.restore();
  ctx.fillStyle = metal;
  metalPath();
  ctx.beginPath();
  ctx.arc(CX, CY, RIM, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(9, 19, 29, 0.34)';
  ctx.lineWidth = 0.55;
  ctx.stroke();

  // Polished inner bevel reading as a real machined ring.
  ctx.beginPath();
  ctx.arc(CX, CY, DOME + 1.2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, DOME + 2.3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(11, 22, 33, 0.16)';
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // Enamel dome.
  const dome = ctx.createLinearGradient(CX - 13, CY - 16, CX + 13, CY + 15);
  dome.addColorStop(0, `rgb(${Math.round(r + (255 - r) * 0.46)},${Math.round(g + (255 - g) * 0.46)},${Math.round(b + (255 - b) * 0.46)})`);
  dome.addColorStop(0.46, color);
  dome.addColorStop(1, `rgb(${Math.round(r * 0.5)},${Math.round(g * 0.5)},${Math.round(b * 0.5)})`);
  ctx.beginPath();
  ctx.arc(CX, CY, DOME, 0, Math.PI * 2);
  ctx.fillStyle = dome;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, DOME, 0, Math.PI * 2);
  ctx.clip();
  // Depth at the bottom of the dome.
  const depth = ctx.createRadialGradient(CX, CY + 10, 3, CX, CY + 8, 20);
  depth.addColorStop(0, 'rgba(6, 14, 24, 0.30)');
  depth.addColorStop(1, 'rgba(6, 14, 24, 0)');
  ctx.fillStyle = depth;
  ctx.fillRect(CX - DOME, CY - DOME, DOME * 2, DOME * 2);
  // Specular sweep, always top-left.
  ctx.translate(CX - 3.6, CY - 7.4);
  ctx.rotate(-0.34);
  const gloss = ctx.createRadialGradient(0, 0, 0, 0, 0, 11.6);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.46)');
  gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.ellipse(0, 0, 11.6, 7.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = gloss;
  ctx.fill();
  ctx.setTransform(4, 0, 0, 4, 0, 0);
  // Bounced light along the lower inner lip.
  ctx.beginPath();
  ctx.arc(CX, CY, DOME - 1.1, Math.PI * 0.22, Math.PI * 0.78);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Embossed white symbol: contact shadow first, then the raised face.
  const glyph = () => {
    ctx.save();
    ctx.translate(CX, CY - 0.7);
    ctx.scale(0.46, 0.46);
    ctx.translate(-16, -16);
    drawCanvasGlyph(ctx, kind);
    ctx.restore();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(4, 12, 20, 0.52)';
  ctx.shadowBlur = 1.1;
  ctx.shadowOffsetY = 0.85;
  glyph();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.translate(-0.22, -0.3);
  glyph();
  ctx.restore();
  glyph();
}

/**
 * A cached marker shared by overview and detail representations.
 * Browser sprites use neutral recognition silhouettes, material shading and
 * high-contrast source-class symbols. Supersampling keeps edges legible at map size.
 */
let _sharedHiCanvas = null;
let _sharedMidCanvas = null;
let _sharedOutCanvas = null;
let _overviewHi = null;
let _overviewOut = null;
let _outlineMask = null;
let _outlinePicture = null;

// Bake a two-tone silhouette edge once per cached sprite. This separates the
// actual object from both bright roofs and dark terrain without a circular badge.
function highlightMarkerSilhouette(ctx) {
  if (typeof ctx.getImageData !== 'function') return;
  _outlineMask ||= document.createElement('canvas');
  _outlinePicture ||= document.createElement('canvas');
  _outlineMask.width = _outlinePicture.width = 256;
  _outlineMask.height = _outlinePicture.height = 256;
  const maskCtx = _outlineMask.getContext('2d', { willReadFrequently: true });
  const pictureCtx = _outlinePicture.getContext('2d', { willReadFrequently: true });
  if (!maskCtx || !pictureCtx) return;
  const pixels = ctx.getImageData(0, 0, 256, 256);
  pictureCtx.putImageData(pixels, 0, 0);
  // Ignore broad soft shadows in generated art; edge only the physical object.
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
    pixels.data[i + 3] = pixels.data[i + 3] >= 192 ? 255 : 0;
  }
  maskCtx.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, 256, 256);
  // An anisotropic luminous falloff avoids a hard theatrical cone.
  ctx.save();
  ctx.translate(128,108);ctx.scale(.68,1.35);
  const plume = ctx.createRadialGradient(0, 0, 3, 0, 0, 88);
  plume.addColorStop(0, 'rgba(255, 242, 210, .85)');
  plume.addColorStop(.22, 'rgba(255, 216, 153, .52)');
  plume.addColorStop(.6, 'rgba(238, 181, 105, .12)');
  plume.addColorStop(1, 'rgba(238, 181, 105, 0)');
  ctx.fillStyle = plume;
  ctx.beginPath();
  ctx.arc(0,0,88,0,Math.PI*2);ctx.fill();
  ctx.restore();
  const offsets = [[-1,0],[1,0],[0,-1],[0,1],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]];
  maskCtx.globalCompositeOperation = 'source-in';
  const glow = '#ffdda3';
  maskCtx.fillStyle = glow;
  maskCtx.fillRect(0, 0, 256, 256);
  ctx.globalAlpha = .72;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 34;
  ctx.drawImage(_outlineMask,0,0);
  ctx.globalAlpha = 1;
  maskCtx.fillStyle = '#071522';
  maskCtx.fillRect(0, 0, 256, 256);
  ctx.shadowColor = 'rgba(3, 12, 20, .65)';
  ctx.shadowBlur = 7;
  for (const [x,y] of offsets) ctx.drawImage(_outlineMask, x * 5, y * 5);
  ctx.shadowBlur = 0;
  maskCtx.fillStyle = '#f4f9fc';
  maskCtx.fillRect(0, 0, 256, 256);
  for (const [x,y] of offsets) ctx.drawImage(_outlineMask, x * 2.6, y * 2.6);
  ctx.drawImage(_outlinePicture, 0, 0);
  ctx.restore();
}

export function caregapLayerMarkerImage(layerId, accent, clusterCount = 1, properties = null) {
  const kind = LAYER_GLYPHS[layerId];
  const glyph = GLYPHS[kind];
  if (!glyph) return null;
  const artKind = layerId === 'local-caregap-hazard' ? hazardRasterKind(properties || {}) : kind;
  const count = Math.max(1, Math.floor(Number(clusterCount) || 1));
  // Volume colour, never black: a dense cluster burns from yellow to red, while
  // a lone marker keeps its own layer/severity accent.
  const color =
    count > 1 ? markerHeatColor(count) : caregapLayerMarkerColor(layerId, {}, accent);
  const pillLabel =
    count > 99
      ? '99+'
      : count > 50
        ? '50+'
        : count > 25
          ? '25+'
          : count > 10
            ? '10+'
            : count > 1
              ? String(count)
              : '';
  const hasCanvas =
    typeof document !== 'undefined' &&
    typeof document.createElement === 'function';
  const raster = hasCanvas ? markerRasterSprite(artKind) : null;
  const key = `${layerId}:${artKind}:${color.toLowerCase()}:${pillLabel}:${hasCanvas ? (raster ? 'png512-real3d-v23' : 'png256-object-gold-v13') : 'svg'}`;
  if (imageCache.has(key)) return imageCache.get(key);

  if (hasCanvas) {
    if (!_sharedHiCanvas) {
      _sharedHiCanvas = document.createElement('canvas');
      _sharedHiCanvas.width = 256;
      _sharedHiCanvas.height = 256;
    }
    const hiCanvas = _sharedHiCanvas;
    const hiCtx = hiCanvas.getContext?.('2d');
    if (hiCtx && typeof hiCtx.clearRect === 'function') {
      hiCtx.setTransform?.(1, 0, 0, 1, 0, 0);
      hiCtx.clearRect(0, 0, 256, 256);
    }
    if (hiCtx && typeof hiCtx.createRadialGradient === 'function') {
      hiCtx.scale(4, 4);
      // Smooth downsample: the 512px source is drawn into 256 device px and a
      // high-quality smooth reduction is what keeps numbers and icon edges
      // clean instead of pixelated at distance (owner ruling 2026-11-04).
      hiCtx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in hiCtx) hiCtx.imageSmoothingQuality = 'high';
      if (raster) drawRasterMarker(hiCtx, color, raster);
      else drawEnamelBadge(hiCtx, kind, color);

      // The old heat pill (green -> red round balloon with a count) is retired
      // for good. The King asked for it removed, not restored. The count is
      // still reported in the popup.
      if (false && pillLabel) {
        // Heat-coloured enamel pill so the count matches the pool colour: low
        // counts sit green, heavy ones burn red. Never black.
        const hr = hexToRgb(color);
        const pillGrad = hiCtx.createLinearGradient(36, 1, 36, 19);
        pillGrad.addColorStop(0, `rgb(${Math.min(255, hr[0] + 62)}, ${Math.min(255, hr[1] + 58)}, ${Math.min(255, hr[2] + 44)})`);
        pillGrad.addColorStop(0.58, color);
        pillGrad.addColorStop(1, `rgb(${Math.round(hr[0] * 0.72)}, ${Math.round(hr[1] * 0.72)}, ${Math.round(hr[2] * 0.72)})`);
        hiCtx.save();
        hiCtx.shadowColor = 'rgba(255, 236, 196, 0.55)';
        hiCtx.shadowBlur = 2.4;
        hiCtx.shadowOffsetY = 1.1;
        hiCtx.beginPath();
        hiCtx.roundRect(36, 1, 27, 18, 9);
        hiCtx.fillStyle = pillGrad;
        hiCtx.fill();
        hiCtx.restore();
        hiCtx.beginPath();
        hiCtx.roundRect(36, 1, 27, 18, 9);
        hiCtx.lineWidth = 1.4;
        hiCtx.strokeStyle = 'rgba(255, 248, 226, 0.92)';
        hiCtx.stroke();
        hiCtx.textAlign = 'center';
        hiCtx.textBaseline = 'middle';
        hiCtx.font = '800 12px system-ui, -apple-system, "Segoe UI", sans-serif';
        hiCtx.lineJoin = 'round';
        hiCtx.lineWidth = 2;
        hiCtx.strokeStyle = 'rgba(38, 20, 4, 0.55)';
        hiCtx.strokeText(pillLabel, 49.5, 10.6);
        hiCtx.fillStyle = '#fffdf6';
        hiCtx.fillText(pillLabel, 49.5, 10.6);
      }

        // Keep a 128px texture for 48-66 CSS-pixel markers on high-DPI screens.
        // Downsampling again to 64px would force magnification at DPR > 1.
        if (!_sharedMidCanvas) {
          _sharedMidCanvas = document.createElement('canvas');
          _sharedMidCanvas.width = 128;
          _sharedMidCanvas.height = 128;
        }
        if (!_sharedOutCanvas) {
          _sharedOutCanvas = document.createElement('canvas');
          _sharedOutCanvas.width = 64;
          _sharedOutCanvas.height = 64;
        }
        const midCanvas = _sharedMidCanvas;
        const midCtx = midCanvas.getContext?.('2d');
        const outCanvas = _sharedOutCanvas;
        const outCtx = outCanvas.getContext?.('2d');
        let targetCanvas = hiCanvas;
        if (midCtx && outCtx) {
          midCtx.clearRect?.(0, 0, 128, 128);
          midCtx.imageSmoothingEnabled = true;
          midCtx.imageSmoothingQuality = 'high';
          midCtx.drawImage(hiCanvas, 0, 0, 128, 128);
          outCtx.clearRect?.(0, 0, 64, 64);
          outCtx.imageSmoothingEnabled = true;
          outCtx.imageSmoothingQuality = 'high';
          outCtx.drawImage(midCanvas, 0, 0, 64, 64);
          targetCanvas = outCanvas;
        }
        // Return the 128px stage: ~2x the on-screen 56-64 px size. A 256px texture
        // minified 4-5x by the GPU (no mipmaps) is what made icons and numbers
        // look soft/aliased at distance.
        const dataUrl = (targetCanvas === outCanvas ? midCanvas : hiCanvas).toDataURL('image/png');
      if (dataUrl && dataUrl.startsWith('data:image/png')) {
        imageCache.set(key, dataUrl);
        return dataUrl;
      }
    }
  }

  const pill = pillLabel
    ? `<rect x="36" y="1" width="27" height="18" rx="9" fill="#243449" stroke="#f1f5f9" stroke-width="1.5"/><text x="49.5" y="13" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="11" font-weight="700">${pillLabel}</text>`
    : '';
  const artwork = markerObjectShapes(kind, color).map(({d, fill, stroke, width}) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${artwork}${pill}</svg>`;
  const image = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  imageCache.set(key, image);
  return image;
}

/** Decorative golden light, independent of source-class colors. Cached once. */
export function caregapLayerOverviewImage(layerId, accent, clusterCount=1, lightOnly=false, properties=null) {
  const kind=LAYER_GLYPHS[layerId];
  if (!kind) return null;
  const artKind = layerId === 'local-caregap-hazard' ? hazardRasterKind(properties || {}) : kind;
  const count=Math.max(1,Math.floor(Number(clusterCount)||1));
  const color=(count>1)?markerHeatColor(count):caregapLayerMarkerColor(layerId,{},accent);
  const raster=typeof document!=='undefined'?markerRasterSprite(artKind):null;
  const label=count>99?'99+':count>50?'50+':count>25?'25+':count>10?'10+':count>1?String(count):'';
  const key=lightOnly?`overview-gold-field-v8:${artKind}:${color}:${label}`:`overview-gold-object-v11:${artKind}:${color}:${Boolean(raster)}:${label}`;
  if(imageCache.has(key))return imageCache.get(key);
  const pill=label?`<rect x="82" y="7" width="42" height="30" rx="15" fill="#a76516" fill-opacity=".95" stroke="#fff1c4" stroke-width="2"/><text x="103" y="29" text-anchor="middle" fill="#ffffff" stroke="#3a1f00" stroke-width="3" paint-order="stroke" stroke-linejoin="round" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="25" font-weight="800" text-rendering="geometricPrecision">${label}</text>`:'';
  // Baked canvas: 128 logical grid at 4x, reduced once to 256. Applies to the
  // glow-only field badge too, so the numbers out at orbital range are the same
  // 3D enamel pins as the icons instead of flat rectangles.
  if(typeof document!=='undefined'&&typeof document.createElement==='function'){
    if(!_overviewHi){_overviewHi=document.createElement('canvas');_overviewHi.width=512;_overviewHi.height=512;_overviewOut=document.createElement('canvas');_overviewOut.width=256;_overviewOut.height=256;}
    const hi=_overviewHi.getContext('2d', { willReadFrequently: true });
    const out=_overviewOut.getContext('2d', { willReadFrequently: true });
    if(hi&&out){
      hi.setTransform(1,0,0,1,0,0);
      hi.clearRect(0,0,512,512);
      hi.imageSmoothingEnabled=true;
      if('imageSmoothingQuality' in hi)hi.imageSmoothingQuality='high';
      hi.scale(4,4);
      drawOverviewMarker(hi,color,raster,kind,label,lightOnly);
      out.clearRect(0,0,256,256);
      out.imageSmoothingEnabled=true;
      if('imageSmoothingQuality' in out)out.imageSmoothingQuality='high';
      out.drawImage(_overviewHi,0,0,256,256);
      const image=out.canvas.toDataURL('image/png');
      if(image&&image.startsWith('data:image/png')){imageCache.set(key,image);return image;}
    }
  }
  if(lightOnly){
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 128 128"><defs><radialGradient id="gold"><stop stop-color="#fff9e9" stop-opacity="1"/><stop offset=".06" stop-color="#ffe8bd" stop-opacity=".98"/><stop offset=".16" stop-color="#ffd18a" stop-opacity=".72"/><stop offset=".4" stop-color="#ffd18a" stop-opacity=".32"/><stop offset=".66" stop-color="#ffd18a" stop-opacity=".14"/><stop offset=".88" stop-color="#ffd18a" stop-opacity=".045"/><stop offset="1" stop-color="#ffd18a" stop-opacity="0"/></radialGradient></defs><circle cx="64" cy="64" r="63" fill="url(#gold)"/>${pill}</svg>`;
    const image=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    imageCache.set(key,image);return image;
  }
  const artwork=raster?`<image x="31" y="49" width="66" height="66" href="${raster.toDataURL('image/png')}"/>`:`<g transform="translate(31 49) scale(1.03)">${markerObjectShapes(kind,color).map(({d,fill,stroke,width})=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`).join('')}</g>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 128 128"><defs><radialGradient id="light"><stop offset="0" stop-color="#fff9e9" stop-opacity=".8"/><stop offset=".30" stop-color="#ffc65c" stop-opacity=".24"/><stop offset=".65" stop-color="#eaa43b" stop-opacity=".055"/><stop offset="1" stop-color="#eaa43b" stop-opacity="0"/></radialGradient><linearGradient id="plume" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#ffe3a1" stop-opacity=".8"/><stop offset=".55" stop-color="#ffc65c" stop-opacity=".22"/><stop offset="1" stop-color="#ffc65c" stop-opacity="0"/></linearGradient><filter id="soft"><feGaussianBlur stdDeviation="4"/></filter></defs><ellipse cx="64" cy="76" rx="63" ry="49" fill="url(#light)"/><path d="M58 86C53 66 34 45 22 10C42 2 86 2 106 10C94 45 75 66 70 86Z" fill="url(#plume)" filter="url(#soft)"/>${artwork}${pill}</svg>`;
  const image=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  imageCache.set(key,image);return image;
}

/**
 * Orbital badge: the same photoreal art and the same golden pool as the detail
 * marker, but drawn at 4x and reduced once, so the count pill stays a real
 * piece of jewellery at globe distance instead of a flat SVG rectangle.
 * Logical grid is 128; the baked texture is 256 after a high-quality reduction.
 */
function drawOverviewMarker(ctx, color, raster, kind, label, lightOnly) {
  const [r, g, b] = hexToRgb(color);
  const ink = (a) => `rgba(${r}, ${g}, ${b}, ${a})`;

  // Ground pool in the marker's heat colour, warm-cored, wide soft falloff.
  ctx.save();
  if (lightOnly) {
    ctx.translate(64, 66);
    ctx.scale(1, 0.94);
  } else {
    ctx.translate(64, 82);
    ctx.scale(1, 0.78);
  }
  const pr0 = lightOnly ? 62 : 68;
  const pool = ctx.createRadialGradient(0, 0, lightOnly ? 6 : 2, 0, 0, pr0);
  pool.addColorStop(0, lightOnly ? 'rgba(255, 250, 234, 0.72)' : 'rgba(255, 249, 232, 0.6)');
  pool.addColorStop(0.11, ink(lightOnly ? 0.56 : 0.5));
  pool.addColorStop(0.3, ink(0.3));
  pool.addColorStop(0.55, ink(0.14));
  pool.addColorStop(0.78, ink(0.05));
  pool.addColorStop(1, ink(0));
  ctx.beginPath();
  ctx.arc(0, 0, pr0, 0, Math.PI * 2);
  ctx.fillStyle = pool;
  ctx.fill();
  ctx.restore();

  if (!lightOnly) {

  // Upward plume: a soft ellipse over the pool, no hard polygon edge.
  ctx.save();
  ctx.translate(62, 52);
  ctx.scale(0.62, 1.15);
  const plume = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
  plume.addColorStop(0, 'rgba(255, 240, 204, 0.3)');
  plume.addColorStop(0.4, ink(0.12));
  plume.addColorStop(0.75, ink(0.045));
  plume.addColorStop(1, ink(0));
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fillStyle = plume;
  ctx.fill();
  ctx.restore();

  // Contact shadow, then the art with a warm bounce under it.
  ctx.save();
  ctx.translate(64, 113);
  ctx.scale(1, 0.3);
  const contact = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  contact.addColorStop(0, 'rgba(4, 12, 20, 0.44)');
  contact.addColorStop(0.6, 'rgba(4, 12, 20, 0.17)');
  contact.addColorStop(1, 'rgba(4, 12, 20, 0)');
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = contact;
  ctx.fill();
  ctx.restore();

  if (raster) {
    const ratio = Math.min(76 / raster.width, 68 / raster.height);
    const dw = raster.width * ratio;
    const dh = raster.height * ratio;
    const dx = 64 - dw / 2;
    const dy = 112 - dh;
    ctx.save();
    ctx.shadowColor = ink(0.95);
    ctx.shadowBlur = 7;
    ctx.drawImage(raster, dx, dy, dw, dh);
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(4, 12, 20, 0.45)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
    ctx.drawImage(raster, dx, dy, dw, dh);
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(31, 49);
    ctx.scale(1.03, 1.03);
    drawCanvasGlyph(ctx, kind);
    ctx.restore();
  }
  }

  if (!label) return;

  // ---- count pill: enamel, turned gold rim, specular sweep, embossed digits --
  // Hugs the icon's top-right shoulder: longer labels grow leftwards so the
  // right edge never leaves the artwork, instead of floating in empty space.
  const ph = 30;
  const pw = label.length > 2 ? 50 : label.length > 1 ? 42 : 32;
  const px = (label.length > 2 ? 74 : label.length > 1 ? 82 : 91);
  const py = 7;
  const pr = 15;
  const pill = () => {
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, pr);
  };

  ctx.save();
  ctx.shadowColor = ink(0.8);
  ctx.shadowBlur = 9;
  pill();
  ctx.fillStyle = ink(0.9);
  ctx.fill();
  ctx.restore();

  const enamel = ctx.createLinearGradient(px, py, px, py + ph);
  enamel.addColorStop(0, `rgb(${Math.min(255, r + 74)}, ${Math.min(255, g + 62)}, ${Math.min(255, b + 46)})`);
  enamel.addColorStop(0.26, color);
  enamel.addColorStop(0.64, `rgb(${Math.round(r * 0.82)}, ${Math.round(g * 0.82)}, ${Math.round(b * 0.82)})`);
  enamel.addColorStop(1, `rgb(${Math.round(r * 0.6)}, ${Math.round(g * 0.6)}, ${Math.round(b * 0.6)})`);
  pill();
  ctx.fillStyle = enamel;
  ctx.fill();

  // Turned metallic rim: bright on the key-light side, dark opposite.
  const rim = ctx.createLinearGradient(px, py, px + 8, py + ph);
  rim.addColorStop(0, '#fffaf0');
  rim.addColorStop(0.42, `rgb(${Math.min(255, r + 52)}, ${Math.min(255, g + 60)}, ${Math.min(255, b + 52)})`);
  rim.addColorStop(0.72, `rgb(${Math.round(r * 0.72)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.72)})`);
  rim.addColorStop(1, `rgb(${Math.round(r * 0.5)}, ${Math.round(g * 0.5)}, ${Math.round(b * 0.5)})`);
  pill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = rim;
  ctx.stroke();

  // Domed specular sweep across the upper third.
  ctx.save();
  pill();
  ctx.clip();
  const spec = ctx.createLinearGradient(px, py, px + pw * 0.5, py + ph * 0.5);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  spec.addColorStop(0.42, 'rgba(255, 255, 255, 0.16)');
  spec.addColorStop(0.62, 'rgba(255, 255, 255, 0.02)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec;
  ctx.fillRect(px, py, pw, ph);
  ctx.restore();

  // Embossed digits: dark cut below, white face, hairline highlight above.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${label.length > 2 ? 18 : 21}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.lineJoin = 'round';
  const tx = px + pw / 2;
  const ty = py + ph / 2 + 0.5;
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(58, 28, 0, 0.9)';
  ctx.strokeText(label, tx, ty);
  ctx.fillStyle = 'rgba(64, 30, 0, 0.55)';
  ctx.fillText(label, tx, ty + 0.9);
  ctx.fillStyle = '#fffdf4';
  ctx.fillText(label, tx, ty);
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.65)';
  ctx.strokeText(label, tx, ty - 0.7);
}
