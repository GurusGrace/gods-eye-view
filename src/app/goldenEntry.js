import * as Cesium from 'cesium';

/**
 * The golden entry — the sequence the King asked for.
 *
 *   1. the real photograph fills the screen (slow push-in)
 *   2. the whole frame turns to golden light
 *   3. the light lifts and the world underneath is already lit from Harmandir,
 *      the dawn running outward and every icon coming up as it passes
 *   4. the camera settles on the Golden Temple
 *
 * Everything is CSS transform/opacity on two fixed layers: the globe keeps
 * rendering underneath at full rate, so the transition costs no frames.
 *
 * Trigger: `?entry=1` or `#entry=1`. `#entry=0` disables it.
 */
export function wantsGoldenEntry(locationLike = globalThis.window?.location) {
  /* Arriving from the globe (#intro=0) we go straight to the map — the
     animation already played there. Opening the app directly plays it. */
  if (globalThis.window?.__gevNoIntro) return false;
  const s = String(locationLike?.search || '') + String(locationLike?.hash || '');
  if (/entry=0/.test(s)) return false;
  if (/intro=0/.test(s)) return false;
  return true;                       /* default: the app opens with the entry */
}

const CSS = `
#gev-entry{position:fixed;inset:0;z-index:2147483000;pointer-events:none;
  background:#05070c;opacity:1;transition:opacity .9s cubic-bezier(.4,0,.2,1)}
#gev-entry.gone{opacity:0}
#gev-entry .shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
  filter:saturate(1.12) contrast(1.06) brightness(.97);
  transform:scale(1.04);animation:gevPush 9s cubic-bezier(.2,.6,.2,1) forwards}
@keyframes gevPush{to{transform:scale(1.19)}}
#gev-entry .veil{position:absolute;inset:0;
  background:radial-gradient(circle at 50% 54%,rgba(0,0,0,0) 26%,rgba(4,6,10,.6) 74%,rgba(2,3,6,.95) 100%)}
#gev-entry .gold{position:absolute;inset:0;opacity:0;
  background:radial-gradient(circle at 50% 52%,#fffdf2 0%,#ffe9a8 14%,#ffcb5e 30%,#f2a52c 48%,rgba(140,74,6,.94) 70%,rgba(18,9,0,1) 100%);
  transition:opacity .75s ease}
#gev-entry .gold.on{opacity:1}
#gev-entry .cap{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);
  text-align:center;width:min(92vw,900px);color:#fff;opacity:0;animation:gevCap 1.4s .35s forwards}
@keyframes gevCap{to{opacity:1}}
#gev-entry .cap b{display:block;font-size:clamp(22px,3.2vw,36px);letter-spacing:.24em;
  text-transform:uppercase;text-shadow:0 2px 34px rgba(255,190,90,.6)}
#gev-entry .cap span{display:block;margin-top:10px;font-size:10.5px;letter-spacing:.34em;
  text-transform:uppercase;color:#ffd693}
#gev-entry .cap .proj{margin-top:9px;font-size:clamp(14px,2vw,19px);font-weight:700;
  letter-spacing:.4em;color:#fff3d6;text-shadow:0 2px 30px rgba(255,190,90,.6)}
#gev-entry .tap{position:absolute;left:50%;bottom:38px;transform:translateX(-50%);
  font-size:9.5px;letter-spacing:.34em;text-transform:uppercase;color:rgba(255,214,147,.7);
  animation:gevBlink 2.2s infinite}
@keyframes gevBlink{0%,100%{opacity:.35}50%{opacity:.95}}
`;

export function installGoldenEntry(viewer, opts = {}) {
  if (!wantsGoldenEntry()) return null;
  if (typeof document === 'undefined') return null;
  if (document.getElementById('gev-entry')) return null;

  const style = document.createElement('style');
  style.id = 'gev-entry-style';
  style.textContent = CSS;
  document.head.appendChild(style);

  const el = document.createElement('div');
  el.id = 'gev-entry';
  el.innerHTML = `
    <img class="shot" src="/golden-temple.jpg" alt="Sri Harmandir Sahib, Amritsar" />
    <div class="veil"></div>
    <div class="gold"></div>
    <div class="cap">
      <b>Sri Harmandir Sahib</b>
      <span>Done by Guru's Grace</span>
      <span class="proj">Sarbat Da Bhalla</span>
      <span>welfare of all</span>
      <span>the Golden Source &middot; 31.62&deg; N &middot; 74.88&deg; E</span>
    </div>
    <div class="tap">click to enter</div>
  `;
  document.body.appendChild(el);

  const gold = el.querySelector('.gold');
  const timings = { photo: opts.photoMs ?? 3200, gold: opts.goldMs ?? 900, fade: opts.fadeMs ?? 1300 };
  let started = false;

  function advance() {
    if (started) return;
    started = true;

    /* 2 — the whole frame turns to golden light */
    gold.classList.add('on');

    /* 3 — the light lifts and the world is already lit from Harmandir */
    setTimeout(() => {
      el.classList.add('gone');
      /* nudge the live renderer so the reveal is smooth, not a freeze-frame */
      try { viewer?.scene?.requestRender?.(); } catch { /* viewer gone */ }
      setTimeout(() => el.remove(), timings.fade + 200);
    }, timings.gold);
  }

  el.style.pointerEvents = 'auto';
  el.addEventListener('click', advance, { once: true });
  const timer = setTimeout(advance, timings.photo);

  if (typeof window !== 'undefined') {
    window.__gevEntry = {
      advance,
      done: new Promise((resolve) => setTimeout(resolve, timings.photo + timings.gold)),
      timings,
      destroy() { clearTimeout(timer); el.remove(); style.remove(); },
    };
  }

  return {
    el,
    advance,
    destroy() { clearTimeout(timer); el.remove(); style.remove(); },
  };
}
