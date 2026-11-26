import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

/**
 * Smooth globe.
 *
 * This view exists for one reason: motion. MapLibre renders a GPU-accelerated
 * globe of raster satellite imagery - no 3D tileset LOD churn, no per-tile
 * lighting - so zoom and rotate hold frame rate at orbit scale. The moment you
 * want photoreal buildings, the Google 3D view is one click away.
 */

const GOLDEN_TEMPLE = [74.8765, 31.6199];

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      satellite: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution:
          'Imagery: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#04060a' } },
      {
        id: 'satellite',
        type: 'raster',
        source: 'satellite',
        paint: { 'raster-fade-duration': 120, 'raster-brightness-max': 1 },
      },
    ],
  },
  center: GOLDEN_TEMPLE,
  zoom: 1.9,
  pitch: 0,
  bearing: 0,
  attributionControl: { compact: true },
  fadeDuration: 120,
  renderWorldCopies: false,
  dragRotate: true,
  pitchWithRotate: false,
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({ maxWidth: 120 }), 'bottom-left');

// Straight, smooth wheel zoom - no acceleration curve fighting the user.
map.scrollZoom.setWheelZoomRate(1 / 220);
map.scrollZoom.enable();

// A gentle camera ease like the smooth map apps use.
map.easeTo({ center: GOLDEN_TEMPLE, zoom: 2.1, duration: 2200, essential: true });

// ---- The source: the Golden Temple, as its own photograph ----
const markerEl = document.createElement('button');
markerEl.type = 'button';
markerEl.className = 'temple-marker';
markerEl.title = 'Harmandir Sahib — the Golden Temple';
markerEl.style.backgroundImage = 'url(/golden-temple.jpg)';
markerEl.addEventListener('click', (event) => {
  event.stopPropagation();
  const card = document.getElementById('temple-card');
  card.hidden = !card.hidden;
});

new maplibregl.Marker({ element: markerEl, anchor: 'center' })
  .setLngLat(GOLDEN_TEMPLE)
  .addTo(map);

document.querySelector('#temple-card .x')?.addEventListener('click', () => {
  document.getElementById('temple-card').hidden = true;
});

// ---- Auto-rotate ----
let spinning = false;
let last = 0;
const spinButton = document.getElementById('spin');

const spinLoop = (now) => {
  if (!spinning) return;
  const dt = last ? (now - last) / 1000 : 0;
  last = now;
  map.setBearing(map.getBearing() + dt * 3.2);
  requestAnimationFrame(spinLoop);
};

spinButton?.addEventListener('click', () => {
  spinning = !spinning;
  spinButton.setAttribute('aria-pressed', String(spinning));
  last = 0;
  if (spinning) requestAnimationFrame(spinLoop);
});

map.on('load', () => {
  map.resize();
});
