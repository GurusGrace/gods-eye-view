import * as Cesium from 'cesium';
import { holdContinuousRender, releaseContinuousRender } from '../renderGovernor.js';

/**
 * The Golden Source.
 *
 * Every CareGap icon already carries its own golden light. This module gives
 * that light a single origin: Harmandir Sahib, Amritsar. From there:
 *
 *   - a steady golden source burns on the globe,
 *   - rings of light travel outward from it, continuously,
 *   - and a golden thread runs from the source to every mapped icon, so the
 *     whole field reads as one connected light rather than scattered dots.
 *
 * Everything is additive and low-alpha so the map stays readable, and it is
 * steady by design: no flicker, no random, one slow breath.
 */

export const GOLDEN_SOURCE = Object.freeze({
  lat: 31.6199,
  lon: 74.8765,
  name: 'Harmandir Sahib',
});

const GOLD = 'rgba(255, 214, 140, 1)';

function goldSprite(size = 256) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128">
  <defs>
    <radialGradient id="g">
      <stop offset="0" stop-color="#fffdf3" stop-opacity="1"/>
      <stop offset="0.05" stop-color="#fff3cf" stop-opacity="0.98"/>
      <stop offset="0.14" stop-color="#ffd98f" stop-opacity="0.80"/>
      <stop offset="0.30" stop-color="#ffc45f" stop-opacity="0.42"/>
      <stop offset="0.55" stop-color="#f0a63a" stop-opacity="0.16"/>
      <stop offset="0.80" stop-color="#d98c25" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#c47c1c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="64" cy="64" r="64" fill="url(#g)"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function goldColor(alpha = 1) {
  return Cesium.Color.fromCssColorString(GOLD).withAlpha(alpha);
}

// Captured at module load, before the app rewrites the URL hash.
const OPEN_CARD_ON_LOAD =
  typeof window !== 'undefined' &&
  (window.__gevWantCard === true ||
    /card=1/.test(String(window.location?.hash || '') + String(window.location?.search || '')));
const DEFAULT_CARD_FACTS = Object.freeze({
  mappedGurdwaras: null,
  exposedFacilities: null,
  catchmentPopulation: null,
  wildfireFacilities: null,
  stormFloodFacilities: null,
  earthquakeFacilities: null,
  generatedAt: null,
  facilityProfile: null,
  earthquakesPast7Days: null,
  firesRolling24h: null,
  gdacsFootprints: null,
  nhcStorms: null,
  usgsStatus: null,
  nhcStatus: null,
  firmsAsOf: null,
  gdacsAsOf: null,
  latestQuake: null,
  caveat: 'Exposure estimates; facility operation, damage, capacity and route safety remain unknown.',
});

const CARD_ID = 'gev-golden-temple-card';

function installCardStyles() {
  if (document.getElementById(`${CARD_ID}-style`)) return;
  const style = document.createElement('style');
  style.id = `${CARD_ID}-style`;
  style.textContent = `
  #${CARD_ID} {
    position: fixed; right: 22px; bottom: 22px; width: min(430px, 46vw);
    max-height: 76vh; overflow-y: auto; z-index: 9999;
    background: linear-gradient(160deg, rgba(26,20,10,0.96), rgba(12,10,6,0.97));
    border: 1px solid rgba(255,206,120,0.45);
    border-radius: 16px; padding: 20px 22px 18px;
    box-shadow: 0 18px 60px rgba(0,0,0,0.65), 0 0 44px rgba(255,190,90,0.16);
    color: #f4ead6; font-family: Georgia, 'Times New Roman', serif;
    line-height: 1.5; letter-spacing: 0.1px;
  }
  #${CARD_ID} h2 {
    margin: 0 0 2px; font-size: 21px; letter-spacing: 0.4px; color: #ffd98f;
    font-weight: 600;
  }
  #${CARD_ID} .sub {
    font-size: 11px; text-transform: uppercase; letter-spacing: 1.6px;
    color: rgba(255,214,140,0.72); margin-bottom: 12px;
    font-family: system-ui, sans-serif;
  }
  #${CARD_ID} ul { margin: 0 0 12px; padding-left: 16px; }
  #${CARD_ID} li { margin: 6px 0; font-size: 13.5px; }
  #${CARD_ID} b { color: #ffe6b0; font-weight: 600; }
  #${CARD_ID} .care {
    margin-top: 12px; padding: 11px 13px; border-radius: 10px;
    background: rgba(255,196,95,0.09);
    border: 1px solid rgba(255,196,95,0.28);
    font-size: 13px; color: #ffe9c4;
  }
  #${CARD_ID} .langar {
    margin: 6px 0 14px; padding: 12px 14px; border-radius: 12px; text-align: center;
    background: rgba(255,196,95,0.10); border: 1px solid rgba(255,206,120,0.34);
  }
  #${CARD_ID} .gurmukhi {
    font-size: 30px; line-height: 1.15; color: #ffe2a6;
    text-shadow: 0 0 18px rgba(255,190,90,0.55); margin-bottom: 2px;
  }
  #${CARD_ID} .langar-en { font-size: 13px; color: #ffe9c4; font-family: system-ui, sans-serif; letter-spacing: 0.2px; }
  #${CARD_ID} .hint { color: rgba(244,234,214,0.55); font-size: 11.5px; }
  #${CARD_ID} .relief {
    margin-top: 12px; padding: 11px 13px; border-radius: 10px;
    background: rgba(255,255,255,0.035); border: 1px solid rgba(255,206,120,0.18);
  }
  #${CARD_ID} .relief-title {
    font-size: 11px; text-transform: uppercase; letter-spacing: 1.3px;
    color: rgba(255,214,140,0.78); margin-bottom: 7px; font-family: system-ui, sans-serif;
  }
  #${CARD_ID} .relief-more { margin-top: 8px; font-size: 12.6px; color: #ffe0a8; }
  #${CARD_ID} .morebtn {
    width: 100%; margin: 12px 0 0; padding: 9px 12px; border-radius: 10px;
    border: 1px solid rgba(255,206,120,0.42); background: rgba(255,196,95,0.10);
    color: #ffe6b0; font: 600 12px system-ui, sans-serif; letter-spacing: 0.6px; cursor: pointer;
  }
  #${CARD_ID} .morebtn:hover { background: rgba(255,196,95,0.20); }
  #${CARD_ID} .more { display: none; }
  #${CARD_ID} .more.open { display: block; }
  #${CARD_ID} .links a, #${CARD_ID} .linkrow {
    display: flex; justify-content: space-between; gap: 10px; align-items: baseline;
    text-decoration: none; color: #eadfc9; font-size: 12.6px; padding: 5px 0;
    border-bottom: 1px dashed rgba(255,206,120,0.12);
  }
  #${CARD_ID} .links a b, #${CARD_ID} .linkrow b { color: #ffe6b0; font-weight: 600; }
  #${CARD_ID} .links a span, #${CARD_ID} .linkrow span { color: rgba(255,214,140,0.72); font-size: 11.5px; white-space: nowrap; }
  #${CARD_ID} .links a:hover b { text-decoration: underline; }  #${CARD_ID} .sec { margin-top: 13px; }
  #${CARD_ID} .sec-title {
    font-size: 11px; text-transform: uppercase; letter-spacing: 1.4px;
    color: rgba(255,214,140,0.82); margin-bottom: 7px; font-family: system-ui, sans-serif;
  }
  #${CARD_ID} .rows { display: flex; flex-direction: column; gap: 4px; }
  #${CARD_ID} .row {
    display: flex; justify-content: space-between; gap: 12px;
    font-size: 12.8px; color: #eadfc9; padding: 3px 0;
    border-bottom: 1px dashed rgba(255,206,120,0.12);
  }
  #${CARD_ID} .row b { color: #ffe6b0; white-space: nowrap; }
  #${CARD_ID} .names { margin-top: 7px; font-size: 12.2px; color: #e6d9c2; line-height: 1.5; }  #${CARD_ID} .relief-list { font-size: 12.6px; line-height: 1.55; color: #eadfc9; }  #${CARD_ID} .peace {
    margin-top: 12px; font-style: italic; font-size: 14px; color: #ffd98f;
    text-align: center; letter-spacing: 0.3px;
  }
  #${CARD_ID} .close {
    position: absolute; top: 10px; right: 12px; background: none; border: 0;
    color: rgba(255,214,140,0.75); font-size: 20px; cursor: pointer;
    line-height: 1; padding: 4px 8px;
  }
  #${CARD_ID} .close:hover { color: #fff3d2; }
  `;
  document.head.appendChild(style);
}

function showTempleCard(facts = DEFAULT_CARD_FACTS) {
  installCardStyles();
  const existing = document.getElementById(CARD_ID);
  if (existing) {
    existing.remove();
    return;
  }
  const card = document.createElement('div');
  card.id = CARD_ID;
  card.innerHTML = `
    <button class="close" aria-label="Close">\u00d7</button>
    <h2>Harmandir Sahib</h2>
    <div class="sub">The Golden Temple \u00b7 Amritsar \u00b7 Origin of this light</div>

    <div class="langar">
      <div class="gurmukhi">\u0a32\u0a70\u0a17\u0a30</div>
      <div class="langar-en"><b>Langar</b> \u2014 a free meal for everyone</div>
    </div>

    <div class="rows">
      <div class="row"><span>Gurdwaras mapped</span><b class="gev-osm-total">Not in the active source set</b></div>
      <div class="row"><span>Free meals, every day</span><b>~100,000 \u00b7 round the clock</b></div>
      <div class="row"><span>Built</span><b>1581\u20131604 \u00b7 Guru Arjan Dev Ji</b></div>
    </div>

    <div class="sec">
      <div class="sec-title">CareGap \u2014 live exposure</div>
      <div class="row"><span>Facilities in modeled exposure</span><b data-caregap-fact="exposedFacilities">Not reported</b></div>
      <div class="row"><span>Exposed catchment population (modeled)</span><b data-caregap-fact="catchmentPopulation">Not reported</b></div>
      <div class="row"><span>Wildfire / biomass exposure</span><b data-caregap-fact="wildfireFacilities">Not reported</b></div>
      <div class="row"><span>Storm &amp; flood exposure</span><b data-caregap-fact="stormFloodFacilities">Not reported</b></div>
      <div class="row"><span>Earthquake exposure</span><b data-caregap-fact="earthquakeFacilities">Not reported</b></div>
      <div class="row"><span>Model updated</span><b data-caregap-fact="generatedAt">Not reported</b></div>
      <div class="row"><span>Facility profile</span><b data-caregap-fact="facilityProfile">Not reported</b></div>
      <div class="hint" data-caregap-fact="caveat">Exposure estimates; facility operation, damage, capacity and route safety remain unknown.</div>
    </div>

    <div class="sec">
      <div class="sec-title">Disaster &amp; medicine</div>
      <div class="row"><span>USGS earthquakes M≥4.5 (7-day input)</span><b data-caregap-fact="earthquakesPast7Days">Not reported</b></div>
      <div class="row"><span>NASA FIRMS detections used by model</span><b data-caregap-fact="firesRolling24h">Not reported</b></div>
      <div class="row"><span>GDACS footprints</span><b data-caregap-fact="gdacsFootprints">Not reported</b></div>
      <div class="row"><span>NHC storms</span><b data-caregap-fact="nhcStorms">Not reported</b></div>
      <div class="row"><span>Feed status (USGS / NHC)</span><b data-caregap-fact="feedStatus">Not reported</b></div>
      <div class="row"><span>FIRMS snapshot</span><b data-caregap-fact="firmsAsOf">Not reported</b></div>
      <div class="row"><span>GDACS snapshot</span><b data-caregap-fact="gdacsAsOf">Not reported</b></div>
      <div class="row"><span>Recent modeled earthquake input</span><b data-caregap-fact="latestQuake">Not reported</b></div>
      <div class="row"><span>Essential medicines</span><b>WHO 24th list (2025)</b></div>
      <div class="row"><span>COPD deaths (2023)</span><b>3.4 M worldwide</b></div>
      <div class="row"><span>TB deaths (2024)</span><b>1.23 M</b></div>
    </div>

    <a class="morebtn" href="/info.html" target="_blank" rel="noopener">More information \u2192</a>

    <div class="hint">Counts by country, history, visiting and funding \u2014 with sources \u2014 on the information page.</div>

    <div class="sec links">
      <div class="sec-title">Sources</div>
      <a href="https://www.openstreetmap.org/way/705233057" target="_blank" rel="noopener noreferrer"><b>OpenStreetMap</b><span>way 705233057</span></a>
      <a href="https://www.google.com/maps/search/?api=1&amp;query=31.619980,74.876480" target="_blank" rel="noopener noreferrer"><b>Google Maps</b><span>31.6200, 74.8765</span></a>
      <a href="https://sgpc.net/sri-harmandir-sahib/" target="_blank" rel="noopener noreferrer"><b>SGPC</b><span>temple management</span></a>
      <a href="https://en.wikipedia.org/wiki/Golden_Temple" target="_blank" rel="noopener noreferrer"><b>Wikipedia</b><span>overview</span></a>
      <a href="/disaster.html" target="_blank" rel="noopener"><b>Disasters</b><span>live hazard record</span></a>
      <a href="/health.html" target="_blank" rel="noopener"><b>Medicines &amp; lung health</b><span>WHO figures</span></a>
    </div>
  `;
  const previousCardHandle = window.__gevShowTempleCard;
  const previousFactsHandle = window.__gevTempleCardFacts;
  const showHandle = () => card;
  const factUpdater = (nextFacts) => {
    const safeFacts = nextFacts && typeof nextFacts === 'object' ? nextFacts : {};
    const values = {
      ...safeFacts,
      feedStatus: safeFacts.usgsStatus || safeFacts.nhcStatus
        ? `${safeFacts.usgsStatus || 'unknown'} / ${safeFacts.nhcStatus || 'unknown'}`
        : null,
    };
    for (const [key, value] of Object.entries(values)) {
      const node = card.querySelector(`[data-caregap-fact="${key}"]`);
      if (!node) continue;
      if (value == null || value === '') node.textContent = 'Not reported';
      else if (key === 'generatedAt') node.textContent = String(value);
      else if (key === 'facilityProfile') node.textContent = String(value);
      else if (key === 'caveat') node.textContent = String(value);
      else if (key === 'firmsAsOf' || key === 'gdacsAsOf' || key === 'feedStatus' || key === 'latestQuake') node.textContent = String(value);
      else node.textContent = Number(value).toLocaleString();
    }
  };
  window.__gevShowTempleCard = showHandle;
  window.__gevTempleCardFacts = factUpdater;
  factUpdater(facts);
  card.querySelector('.close')?.addEventListener('click', () => card.remove());
  document.body.appendChild(card);
  card.querySelector('.close')?.addEventListener('click', () => {
    if (window.__gevShowTempleCard === showHandle) {
      if (previousCardHandle === undefined) delete window.__gevShowTempleCard;
      else window.__gevShowTempleCard = previousCardHandle;
    }
    if (window.__gevTempleCardFacts === factUpdater) {
      if (previousFactsHandle === undefined) delete window.__gevTempleCardFacts;
      else window.__gevTempleCardFacts = previousFactsHandle;
    }
  }, { once: true });
}

// Exposed for testing and for any in-app control that wants to open it.
window.__gevOpenTempleCard = showTempleCard;

// The info page (/info.html, opened in a new tab) can ask an open globe tab to
// fly to a country via BroadcastChannel; a fresh tab gets #flyto=lon,lat.
function installFlyToBridge(viewer) {
  const flyTo = (lon, lat) => {
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || viewer.isDestroyed?.()) return false;
    const go = () => {
      try {
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(lon, lat, 2200000),
          duration: 2.6,
        });
        viewer.scene.requestRender();
      } catch {
        /* camera busy */
      }
    };
    // Wait for the dawn intro to hand the camera back.
    const wait = (n = 0) => {
      const busy = document.body.classList.contains('gev-intro-running') || document.body.classList.contains('gev-intro-flight');
      if (busy && n < 60) setTimeout(() => wait(n + 1), 250);
      else go();
    };
    wait();
    return true;
  };
  let chan = null;
  try {
    chan = new BroadcastChannel('gev-globe');
    chan.onmessage = (event) => {
      const msg = event.data || {};
      if (msg.type === 'flyTo' && flyTo(Number(msg.lon), Number(msg.lat))) {
        chan.postMessage({ type: 'flyTo:ack', iso3: msg.iso3 });
      }
    };
  } catch {
    /* no BroadcastChannel (old Safari) - the #flyto link still works */
  }
  const m = /[#&]flyto=(-?[\d.]+),(-?[\d.]+)/.exec(location.hash || '');
  if (m) setTimeout(() => flyTo(Number(m[1]), Number(m[2])), 1500);
  return () => {
    try { chan?.close(); } catch { /* ignore */ }
  };
}

/**
 * @param {object} viewer Cesium viewer.
 * @param {{maxArcs?: number, arcStride?: number}} [options]
 * @returns {{destroy: () => void, refresh: () => number}}
 */
export function installGoldenSource(viewer, { maxArcs = 260, grade = null, wave = false } = {}) {
  if (!viewer || viewer.isDestroyed?.()) {
    return { destroy() {}, refresh: () => 0 };
  }

  // Deep link for testing: #card=1 opens the temple card on load.
  const owned = [];
  const timers = [];
  const closeFlyBridge = installFlyToBridge(viewer);
  let removed = false;
  let waveRenderHeld = false;

  const sourceCartesian = Cesium.Cartesian3.fromDegrees(
    GOLDEN_SOURCE.lon,
    GOLDEN_SOURCE.lat,
    30,
  );

  // 1. The source itself: a bright core inside a soft halo. A single wide
  // gradient reads as a smudge; a small hot centre plus a wide faint halo
  // reads as light.
  const sourceEntity = viewer.entities.add({
    id: 'golden-source-harmandir-sahib',
    position: sourceCartesian,
    billboard: {
      image: goldSprite(),
      width: 104,
      height: 104,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      color: goldColor(0.85),
      scaleByDistance: new Cesium.NearFarScalar(1_000, 1.05, 20_000_000, 0.9),
    },
  });
  owned.push(sourceEntity);
  const currentFacts = () => viewer.__caregapSummary || DEFAULT_CARD_FACTS;
  if (OPEN_CARD_ON_LOAD) setTimeout(() => showTempleCard(currentFacts()), 2500);
  if (typeof window !== 'undefined' && window.__gevWantCard) {
    setTimeout(() => showTempleCard(currentFacts()), 1200);
  }

  // A small, hot centre - the actual flame.
  const coreEntity = viewer.entities.add({
    position: sourceCartesian,
    billboard: {
      image: goldSprite(),
      width: 22,
      height: 22,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      color: Cesium.Color.fromCssColorString('#fffdf1').withAlpha(1),
      scaleByDistance: new Cesium.NearFarScalar(1_000, 1.0, 20_000_000, 0.95),
    },
  });
  owned.push(coreEntity);

  // 1b. Click the source: the story of what this light stands for.
  let clickHandler = null;
  try {
    clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    clickHandler.setInputAction((movement) => {
      // scene.pick can miss a billboard that sits under the imagery, so also
      // hit-test in screen space around the light itself.
      let near = false;
      try {
        const p = viewer.scene.cartesianToCanvasCoordinates(sourceCartesian);
        if (p) {
          const dx = p.x - movement.position.x;
          const dy = p.y - movement.position.y;
          near = dx * dx + dy * dy <= 46 * 46;
        }
      } catch {
        near = false;
      }
      const picked = viewer.scene.pick(movement.position);
      const pickedId = picked?.id;
      if (near || pickedId === sourceEntity || pickedId?.id === sourceEntity.id) {
        // Clicking the light does two things: tells the story, and draws the
        // golden thread from the source to every icon on the map.
        try {
          drawArcs();
        } catch {
          /* markers may still be streaming */
        }
        showTempleCard(currentFacts());
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  } catch {
    clickHandler = null;
  }

  // 1c. LAUNCH SEQUENCE - light leaves Harmandir Sahib and crosses the world.
  //
  // One expanding ring, radius driven from a single shared variable that the
  // render loop updates once per frame. Both axes read that same number, so
  // they are always equal and Cesium can never throw the semiMajorAxis error
  // that stopped rendering before. The world warms as the wave passes, and the
  // gold threads draw when it lands.
  const WAVE_MS = 6200;
  const WAVE_MAX_M = 20_000_000;
  const waveStart = Date.now();
  let waveRadius = 1;
  if (wave) {
    holdContinuousRender('golden-source-wave');
    waveRenderHeld = true;
  }
  const waveEntity = wave ? viewer.entities.add({
    position: sourceCartesian,
    ellipse: {
      semiMajorAxis: new Cesium.CallbackProperty(() => waveRadius, false),
      semiMinorAxis: new Cesium.CallbackProperty(() => waveRadius, false),
      height: 0,
      material: new Cesium.ColorMaterialProperty(
        new Cesium.CallbackProperty(() => {
          if (removed) return Cesium.Color.TRANSPARENT;
          const t = Math.min(1, (Date.now() - waveStart) / WAVE_MS);
          // A bright travelling edge with a long, fading wake.
          return goldColor(0.42 * Math.pow(1 - t, 1.6) + 0.05);
        }, false),
      ),
      outline: false,
    },
  }) : null;
  if (waveEntity) owned.push(waveEntity);

  const gradeTarget = grade ? 0.42 : 0;
  if (grade) grade.setIntensity(0.05);

  const waveTick = () => {
    if (removed) return;
    const t = Math.min(1, (Date.now() - waveStart) / WAVE_MS);
    waveRadius = Math.max(1, t * WAVE_MAX_M);
    if (grade) grade.setIntensity(0.05 + (gradeTarget - 0.05) * t);
    if (t >= 1) {
      try {
        viewer.entities.remove(waveEntity);
      } catch {
        /* already gone */
      }
      // The wave has landed: light the source, start the rings, draw threads.
      try {
        sourceEntity.billboard.color = goldColor(0.85);
        coreEntity.billboard.color =
          Cesium.Color.fromCssColorString('#fffdf1').withAlpha(1);
      } catch {
        /* entity replaced */
      }
      try {
        drawArcs();
      } catch {
        /* markers still streaming */
      }
      viewer.scene?.requestRender?.();
      if (waveRenderHeld) {
        releaseContinuousRender('golden-source-wave');
        waveRenderHeld = false;
      }
      return;
    }
    requestAnimationFrame(waveTick);
  };
  if (wave) requestAnimationFrame(waveTick);

  if (wave) {
    // Before the wave arrives, the source is only a spark.
    try {
      sourceEntity.billboard.color = goldColor(0.18);
      coreEntity.billboard.color =
        Cesium.Color.fromCssColorString('#fffdf1').withAlpha(0.35);
    } catch {
      /* keep defaults */
    }
  }

  // 2. Rings of light. Geometry is FIXED (three clean circles at increasing
  // radius); only the brightness travels outward. Animating the axis length
  // was unsafe - Cesium evaluates semiMajorAxis and semiMinorAxis separately,
  // so at some instants the minor could exceed the major and the whole render
  // loop threw `semiMajorAxis must be greater than or equal to the
  // semiMinorAxis`. Fixed radii cannot cross over, and the moving light reads
  // exactly the same.
  const RING_PERIOD_MS = 9000;
  const RING_RADII_M = [820_000, 1_900_000, 3_400_000];
  const startTime = Date.now();
  RING_RADII_M.forEach((radius, index) => {
    const phase = index / RING_RADII_M.length;
    const entity = viewer.entities.add({
      position: sourceCartesian,
      ellipse: {
        semiMajorAxis: radius,
        semiMinorAxis: radius,
        height: 0,
        material: new Cesium.ColorMaterialProperty(
          new Cesium.CallbackProperty(() => {
            if (removed) return Cesium.Color.TRANSPARENT;
            const t =
              ((Date.now() - startTime) / RING_PERIOD_MS + phase) % 1;
            // A soft wave: fade in, peak, fade out.
            const wave = Math.sin(Math.PI * t);
            return goldColor(0.10 * wave * wave);
          }, false),
        ),
        outline: false,
      },
    });
    owned.push(entity);
  });

  // 3. Golden threads: the source to every mapped icon, one connected field.
  const arcs = [];
  const linked = new Set();

  function collectMarkerPositions() {
    const positions = [];
    const push = (cartesian) => {
      if (cartesian && positions.length < 8000) positions.push(cartesian);
    };

    // Entity-backed markers (annotation layers).
    const entities = viewer.entities?.values || [];
    for (const entity of entities) {
      if (!entity?.billboard && !entity?.point) continue;
      if (entity.id === sourceEntity.id) continue;
      let cartesian = null;
      try {
        cartesian = entity.position?.getValue?.(Cesium.JulianDate.now());
      } catch {
        cartesian = null;
      }
      push(cartesian);
    }

    // Primitive-backed markers (bulk CareGap billboards / points).
    const primitives = viewer.scene?.primitives;
    const count = primitives?.length ?? 0;
    for (let p = 0; p < count; p += 1) {
      const collection = primitives.get(p);
      const size = collection?.length;
      if (!Number.isFinite(size) || typeof collection.get !== "function") continue;
      for (let i = 0; i < size; i += 1) {
        const item = collection.get(i);
        push(item?.position);
      }
    }

    return positions;
  }

  // Golden THREADS (the rays) are OFF by owner ruling 2026-11-04: after the
  // wave lands, the source must read as a plain glow — not beams shooting out
  // to every icon. Rings + seed glow stay; only the thread polylines go.
  const THREADS_ON = false;
  function drawArcs() {
    if (removed || !THREADS_ON) return 0;
    const all = collectMarkerPositions();
    if (!all.length) return 0;
    // Even spread across the whole set, so every layer is represented.
    const stride = Math.max(1, Math.ceil(all.length / maxArcs));
    let drawn = 0;
    for (let i = 0; i < all.length && drawn < maxArcs; i += stride) {
      const key = `${i}`;
      if (linked.has(key)) continue;
      linked.add(key);
      const arc = viewer.entities.add({
        polyline: {
          positions: [sourceCartesian, all[i]],
          width: 1.1,
          arcType: Cesium.ArcType.GEODESIC,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.18,
            taperPower: 0.6,
            color: goldColor(0.22),
          }),
          clampToGround: false,
        },
      });
      arcs.push(arc);
      drawn += 1;
    }
    return drawn;
  }

  // Layers stream in after startup. Poll on the render loop (cheap: a clock
  // check every 2 s) until the icons exist, then link them and stop.
  let lastPoll = 0;
  let attempts = 0;
  const pollForMarkers = () => {
    if (removed) return;
    // The dawn intro reveals the icons first; threads follow once it ends.
    if (typeof window !== 'undefined' && window.__gevIntroActive) return;
    const now = Date.now();
    if (now - lastPoll < 2000) return;
    lastPoll = now;
    attempts += 1;
    try {
      drawArcs();
    } catch {
      /* a layer may not be ready yet */
    }
    if (arcs.length >= 60 || attempts >= 30) {
      try {
        viewer.scene.postRender.removeEventListener(pollForMarkers);
      } catch {
        /* already gone */
      }
    }
  };
  viewer.scene.postRender.addEventListener(pollForMarkers);
  timers.push(() => {
    try {
      viewer.scene.postRender.removeEventListener(pollForMarkers);
    } catch {
      /* already gone */
    }
  });

  return {
    refresh() {
      try {
        return drawArcs();
      } catch {
        return 0;
      }
    },
    destroy() {
      if (removed) return;
      removed = true;
      closeFlyBridge();
      if (waveRenderHeld) {
        releaseContinuousRender('golden-source-wave');
        waveRenderHeld = false;
      }
      for (const timer of timers) {
        try {
          if (typeof timer === 'function') timer();
          else clearTimeout(timer);
        } catch {
          /* already cleaned up */
        }
      }
      try {
        clickHandler?.destroy?.();
      } catch {
        /* handler already gone */
      }
      for (const entity of [...arcs, ...owned]) {
        try {
          viewer.entities.remove(entity);
        } catch {
          /* already gone */
        }
      }
      arcs.length = 0;
      owned.length = 0;
    },
  };
}












