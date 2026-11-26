import { createStandaloneApplication } from './standalone/application.js';
import { describeError } from './standalone/errors.js';
import native from './bridge.js';
import { installLoadingScreen } from './iosLoader.js';
import { installLaunchIntro } from './app/launchIntro.js';
import { createLaunchGate } from './app/launchGate.js';
import { caregapSummaryToTempleFacts } from './app/caregapTempleFacts.js';

// Read the deep-link flags before anything rewrites the URL.
try {
  const deep = String(location.search) + String(location.hash);
  if (/card=1/.test(deep)) {
    window.__gevWantCard = true;
  }
  // The golden entry: photograph -> golden light -> the world already lit.
  if (/entry=1/.test(deep) && !/entry=0/.test(deep)) {
    window.__gevWantEntry = true;
  }
  // Arriving from the globe: no opening animation, straight to the temple.
  if (/intro=0/.test(deep)) {
    window.__gevNoIntro = true;
  }
} catch {
  /* ignore */
}

// Preâ€‘load heavy assets (Cesium workers, fonts, icons) before the globe starts.
// This makes the first paint feel instant, like iOS native apps.
async function preloadCriticalAssets() {
  const promises = [];

  // Preload Cesium workers (they are usually lazy-loaded).
  const cesiumWorkers = [
    'cesium/Workers/transferTypedArrayTest.js',
    'cesium/Workers/createTaskProcessorWorker.js',
  ];
  for (const worker of cesiumWorkers) {
    promises.push(fetch(`/${worker}`, { priority: 'high' }).catch(() => {}));
  }

  // (Font prefetch removed: the pinned gstatic URL 404ed; loadFonts.js loads the real stylesheets.)

  // Wait max 800â€¯ms â€“ if assets aren't ready, start anyway (don't block UX)
  await Promise.race([
    Promise.allSettled(promises),
    new Promise((resolve) => setTimeout(resolve, 800)),
  ]);
}

const application = createStandaloneApplication({
  googleApiKey: import.meta.env.GOOGLE_MAPS_API_KEY,
  cesiumToken: import.meta.env.CESIUM_ION_TOKEN,
  allowQaRegistration: import.meta.env.DEV,
});

// Keep the globe and its live feeds asleep under the first-paint golden cover.
// The explicit entry click starts the real application once; `intro=0` remains
// a direct-link escape hatch for automation, sharing, and reduced-motion flows.
const launchGate = createLaunchGate(async () => {
  const loader = installLoadingScreen();
  document.getElementById('ios-loader')?.classList.add('gev-entry-loader');
  loader.updateStatus('Preparing the live globe...');

  try {
    await Promise.all([
      preloadCriticalAssets(),
      application.start().catch((err) => { throw err; }),
    ]);
    window.dispatchEvent(new Event('gev-ready'));

    // CareGap summary is optional. Mount it without making the Harmandir dawn
    // wait on a separate summary fetch before the entry loader can lift.
    let panelReady = null;
    try {
      const { mountCaregapPanel } = await import('./caregap/caregapPanel.js');
      const panel = mountCaregapPanel({
        onSummary: (hazardSummary) => {
          const summary = caregapSummaryToTempleFacts(hazardSummary);
          if (window.__gevViewer) window.__gevViewer.__caregapSummary = summary;
          window.__gevTempleCardFacts?.(summary);
        },
      });
      panelReady = panel?.ready;
      void panelReady?.catch((error) => {
        console.warn('[caregap-panel] summary unavailable', error);
      });
    } catch (error) {
      console.warn('[caregap-panel] summary unavailable', error);
    }

    // The live application and globe intro are ready; summary data may finish
    // afterwards. It continues loading in the background and updates the card.
    loader.updateStatus('Live layers ready. Opening the globe...', 'ok');
    setTimeout(() => loader.hide(), 300);

    // Notify the user (native toast if available) that the app is ready
    if (native.isNative()) {
      native.notify("God's Eye Ready", 'All layers loaded. Smooth sailing.');
    }
  } catch (error) {
    console.error("God's Eye View initialization failed:", error);
    loader.updateStatus(`Error: ${describeError(error)}`, 'bad');
    // Also send a native notification about the failure
    if (native.isNative()) {
      native.notify('Startup Error', describeError(error));
    }
    throw error;
  }
});

const startLiveGlobe = () => launchGate.start();
window.__gevStartApplication = startLiveGlobe;

// Engine choice for what the launch cover hands off to.
//   default        -> the fast MapLibre golden globe (cover already entered here,
//                     so it arrives at ?cover=0 and starts on the dawn)
//   ?engine=cesium -> the full Cesium application, exactly as before
// `?intro=0` skips the cover, so it must also skip the Cesium boot and land on
// the fast globe instead of stalling on an app nobody asked for.
const MAPLIBRE_GLOBE_URL = 'globe-maplibre.html?cover=0';
const engine = /[?&]engine=cesium/.test(String(window.location?.search || ''))
  ? 'cesium'
  : 'maplibre';
window.__gevEngine = engine;
const handToGlobe = () => {
  if (engine === 'cesium') return startLiveGlobe();
  window.location.assign(MAPLIBRE_GLOBE_URL);
  return new Promise(() => {}); // the page is leaving; never lift the cover
};

if (window.__gevNoIntro) {
  try { installLaunchIntro(null); } catch { document.getElementById('gev-intro')?.remove(); }
  void handToGlobe().catch(() => {});
} else {
  try {
    installLaunchIntro(null, { onEnter: handToGlobe });
  } catch (error) {
    console.error('[launch-intro] unavailable; starting the globe directly', error);
    void startLiveGlobe().catch(() => {});
  }
}

export { application };




// Deep link (?card=1 / #card=1): open the temple card as soon as it exists.
(function () {
  try {
    if (!window.__gevWantCard) return;
    window.__gevWantCardPoll = true;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (typeof window.__gevOpenTempleCard === 'function') {
        window.__gevOpenTempleCard();
        clearInterval(timer);
        return;
      }
      if (tries > 80) clearInterval(timer);
    }, 500);
  } catch {
    /* never break the app */
  }
})();
