/**
 * Launch cinematic - CSS/compositor edition.
 *
 * Every previous attempt drove the animation from JavaScript on a canvas. In a
 * tab that could not animate, or after an HMR reload, that could stall and
 * leave an overlay sitting on the map.
 *
 * This version is pure CSS: one radial-gradient layer scaled by transform, one
 * photograph, one label. CSS transforms and opacity are composited on the GPU,
 * need no frame callback, and therefore always run - 60 fps by construction.
 * A single timer removes the overlay and nothing else can go wrong.
 */

const INTRO_ID = 'gev-intro';

export function installLaunchIntro(viewer, {
  durationMs = 4600,
  fadeMs = 900,
  onEnter = null,
} = {}) {
  if (typeof document === 'undefined') return null;
  if (window.__gevNoIntro || /intro=0/.test(String(window.location?.hash || ''))) {
    document.getElementById(INTRO_ID)?.remove();
    return null;
  }
  // Clear any overlay left by an earlier build or a hot reload.
  for (const id of ['gev-launch-intro', 'gev-launch-bg', 'gev-launch-shade']) {
    document.getElementById(id)?.remove();
  }
  // A static copy ships inside index.html so the opening paints on the first
  // frame; once this module is alive, tidy it out of the DOM.
  const staticIntro = document.getElementById(INTRO_ID);
  if (staticIntro) {
    // Keep the first-paint cover visible while the full application boots.
    // The renderer's own intro takes over the fade after the live scene is ready.
    const core = staticIntro.querySelector('.gev-core');
    const enter = staticIntro.querySelector('.gev-enter');
    const status = staticIntro.querySelector('.gev-loading');
    let launchPending = false;
    let launchStartedAt = 0;
    if (core && enter && typeof onEnter === 'function') {
      const begin = () => {
        if (launchPending) return;
        if (enter.dataset.retry === 'true') {
          window.location.reload();
          return;
        }
        launchPending = true;
        launchStartedAt = Date.now();
        enter.disabled = true;
        enter.textContent = 'Preparing live globe...';
        status.hidden = false;
        status.textContent = 'Loading the 3D world and live layers';
        staticIntro.classList.add('gev-loading');
        window.__gevLaunchRequested = true;
        Promise.resolve()
          .then(onEnter)
          .then(() => new Promise((resolve) => {
            // Never lift the cover onto an empty canvas. The map stack and the
            // 3D tileset replace the globe near the ground, so the first frames
            // can be black; wait for the surface to actually carry pixels.
            const viewer = window.__godsEyeView?.viewer;
            const started = Date.now();
            const tick = () => {
              if (window.__gevTilesReady) return resolve();
              const globe = viewer?.scene?.globe;
              if (globe && globe.tilesLoaded === true) {
                window.__gevTilesReady = true;
                return resolve();
              }
              if (Date.now() - started > 15_000) return resolve();
              setTimeout(tick, 160);
            };
            tick();
          }))
          .then(() => {
            if (status.isConnected)
              status.textContent = 'Live layers ready · revealing Harmandir Sahib';
            staticIntro.classList.add('gev-loading');
            enter.textContent = 'Live globe ready';
          })
          .catch((error) => {
            launchPending = false;
            window.__gevLaunchRequested = false;
            enter.disabled = false;
            enter.dataset.retry = 'true';
            enter.textContent = 'Reload to retry';
            staticIntro.classList.remove('gev-loading');
            if (status.isConnected)
              status.textContent = `Startup failed: ${String(error?.message || error).slice(0, 180)}`;
          });
      };
      enter.addEventListener('click', begin);
      core.addEventListener('click', (event) => {
        if (event.target?.closest?.('a, button')) return;
        begin();
      });
      core.style.pointerEvents = 'auto';
      core.style.cursor = 'pointer';
    }
    // The globe intro (globeIntro.js) lifts this cover the moment the night
    // globe is on screen. Safety net so it can never stick: once the loading
    // screens are gone, give the globe intro 6 s to claim it, else fade out.
    const lift = () => {
      if (!staticIntro.isConnected) return;
      staticIntro.classList.add('gev-out');
      setTimeout(() => staticIntro.remove(), 1000);
    };
    const shown = (id) => {
      const el = document.getElementById(id);
      if (!el || !el.isConnected) return false;
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
    };
    // Say plainly when the 3D world is unavailable and the satellite globe is
    // showing instead, with the one action that fixes it.
    const photorealNote = () => {
      const diagnosis = window.__gevPhotorealDiagnosis;
      return diagnosis ? ` · satellite globe: ${diagnosis.title}` : '';
    };
    let watch = null;
    let safety = null;
    let introReady = () => {};
    const cleanup = () => {
      if (watch !== null) {
        clearInterval(watch);
        watch = null;
      }
      clearTimeout(safety);
      staticIntro.removeEventListener('gev:intro-ready', introReady);
    };
    introReady = () => {
      cleanup();
      lift(500);
    };
    staticIntro.addEventListener('gev:intro-ready', introReady);
    if (core && enter && typeof onEnter === 'function') {
      enter.addEventListener('click', () => {
        watch = setInterval(() => {
          if (!staticIntro.isConnected) return cleanup();
          if (!window.__gevLaunchRequested) {
            if (launchStartedAt) cleanup();
            return;
          }
          const loadersVisible = shown('ios-loader') || shown('loading-screen');
          const state = window.__gevIntroStats?.state;
          const globeReady = window.__gevTilesReady === true && ['running', 'flying', 'done', 'disabled', 'reduced-motion'].includes(state);
          const elapsed = launchStartedAt ? Date.now() - launchStartedAt : 0;
          if (status.isConnected) {
            const message = state === 'flying'
              ? 'Photoreal 3D tiles streaming · finishing the smooth descent'
              : state === 'running'
                ? 'Golden dawn · streaming the real globe and mapped layers'
                : state === 'done'
                  ? 'Live globe ready'
                  : launchPending && elapsed > 45_000
                    ? 'Globe is taking longer than usual · opening the available view'
                    : 'Loading the real 3D world and preparing live layers';
            status.textContent = message + photorealNote();
          }
          if (!loadersVisible && globeReady) introReady();
          else if (!loadersVisible && launchPending && elapsed > 45_000) {
            cleanup();
            lift();
          }
        }, 250);
        safety = setTimeout(() => {
          if (!window.__gevLaunchRequested) return cleanup();
          cleanup();
          lift();
        }, 180_000);
      }, { once: true });
    }
    return null;
  }

  const style = document.createElement('style');
  style.id = `${INTRO_ID}-style`;
  style.textContent = `
  #${INTRO_ID} {
    position: fixed; inset: 0; z-index: 9000; pointer-events: none;
    background: radial-gradient(circle at 50% 50%, #0b1118 0%, #05070c 55%, #020305 100%);
    opacity: 1; transition: opacity ${fadeMs}ms ease;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  }
  #${INTRO_ID}.out { opacity: 0; }
  #${INTRO_ID} .wave {
    position: absolute; left: 50%; top: 50%;
    width: 10vmin; height: 10vmin; margin: -5vmin 0 0 -5vmin;
    border-radius: 50%;
    background: radial-gradient(circle,
      rgba(255,238,196,0.55) 0%,
      rgba(255,205,120,0.22) 42%,
      rgba(255,186,86,0.55) 82%,
      rgba(255,175,70,0) 100%);
    transform: scale(0.02);
    transition: transform ${durationMs}ms cubic-bezier(0.16, 0.84, 0.28, 1);
    will-change: transform;
  }
  #${INTRO_ID}.run .wave { transform: scale(46); }
  #${INTRO_ID} .core {
    position: relative; display: flex; flex-direction: column; align-items: center;
    gap: 14px; animation: gevPulse 3.4s ease-in-out infinite;
  }
  #${INTRO_ID} .temple {
    width: 132px; height: 132px; border-radius: 50%; display: block;
    object-fit: cover; border: 2px solid rgba(255,226,160,0.95);
    box-shadow:
      0 0 26px 10px rgba(255,190,90,0.55),
      0 0 90px 40px rgba(255,170,60,0.28);
  }
  #${INTRO_ID} .stats { font: 400 11.5px/1.4 system-ui, sans-serif; letter-spacing: .3px; color: rgba(255,230,176,.78); max-width: 78vw; text-align: center; }
  #${INTRO_ID} .gev-enter {
    pointer-events: auto; cursor: pointer; border: 1px solid rgba(255,206,120,.62);
    border-radius: 999px; padding: 11px 20px; color: #ffe6b0;
    background: rgba(255,196,95,.12); font: 600 10px/1 system-ui,sans-serif;
    letter-spacing: .18em; text-transform: uppercase;
    transition: background .2s ease, opacity .2s ease, transform .2s ease;
  }
  #${INTRO_ID} .gev-enter:hover:not(:disabled) { background: rgba(255,196,95,.24); transform: translateY(-1px); }
  #${INTRO_ID} .gev-enter:focus-visible { outline: 2px solid #fff1ca; outline-offset: 4px; }
  #${INTRO_ID} .gev-enter:disabled { cursor: wait; opacity: .72; }
  #${INTRO_ID} .gev-loading { min-height: 1.4em; color: #ffe6b0; font: 500 10px/1.4 system-ui,sans-serif; letter-spacing: .1em; }
  #${INTRO_ID}.gev-loading .gev-wave { animation: gevLaunchWave 5s cubic-bezier(.16,.84,.28,1) forwards; }
  @keyframes gevLaunchWave { from { transform: scale(.12); opacity: .65; } to { transform: scale(7); opacity: 0; } }
  #${INTRO_ID} .label {
    font: 600 12px/1 system-ui, -apple-system, 'Segoe UI', sans-serif;
    letter-spacing: 3.2px; color: #ffe6b0;
    text-shadow: 0 0 16px rgba(255,180,70,0.9);
  }
  @keyframes gevPulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.045); }
  }
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = INTRO_ID;
  root.innerHTML = `
    <div class="wave"></div>
    <div class="core">
      <img class="temple" src="/golden-temple-medallion.jpg" alt="Harmandir Sahib" />
      <div class="label">HARMANDIR SAHIB</div>
      <div class="stats">&#x0A32;&#x0A70;&#x0A17;&#x0A30; &middot; Langar: free community meals at Harmandir Sahib, Amritsar</div>
      <button class="gev-enter" type="button">Enter the globe</button>
      <div class="gev-loading" role="status" aria-live="polite" hidden></div>
    </div>
  `;
  document.body.appendChild(root);

  // Start the transition on the next frame so the scale change animates.
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('run')));

  const outAt = setTimeout(() => root.classList.add('out'), durationMs);
  const removeAt = setTimeout(() => {
    root.remove();
    style.remove();
  }, durationMs + fadeMs + 120);

  window.__gevIntroFrames = 1; // marker: the opening ran

  return {
    destroy() {
      clearTimeout(outAt);
      clearTimeout(removeAt);
      root.remove();
      style.remove();
    },
  };
}
