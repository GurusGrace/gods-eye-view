/**
 * iOS‑style loading screen for God's Eye Platform.
 * Replaces the default spinner with a smooth, animated skeleton UI.
 * Drop this file into `engine/gods-eye-view/src/` and import it in `index.html`.
 */

export function installLoadingScreen() {
  // Remove any existing loader if present
  const existing = document.getElementById('ios-loader');
  if (existing) existing.remove();

  // Create the skeleton container
  const container = document.createElement('div');
  container.id = 'ios-loader';
  container.innerHTML = `
    <div class="skeleton-card">
      <div class="skeleton-logo"></div>
      <div class="skeleton-title"></div>
      <div class="skeleton-subtitle"></div>
      <div class="skeleton-bars">
        <div class="skeleton-bar bar-1"></div>
        <div class="skeleton-bar bar-2"></div>
        <div class="skeleton-bar bar-3"></div>
      </div>
      <div class="skeleton-status" id="ios-status">Initializing…</div>
    </div>
  `;

  // Inline styles for instant load (no external CSS dependency)
  const style = document.createElement('style');
  style.textContent = `
    #ios-loader {
      position: fixed;
      inset: 0;
      background: radial-gradient(ellipse at 50% 25%, #142033 0%, #05080c 60%);
      display: grid;
      place-items: center;
      z-index: 9999;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif;
      transition: opacity 0.4s ease, visibility 0.4s ease;
    }
    #ios-loader.gev-entry-loader {
      z-index: 8998;
      background: radial-gradient(ellipse at 50% 50%, rgba(13, 17, 23, 0.28), rgba(5, 7, 12, 0.42) 72%);
      backdrop-filter: blur(2px);
      -webkit-backdrop-filter: blur(2px);
      pointer-events: none;
    }
    #ios-loader.gev-entry-loader .skeleton-card {
      position: absolute;
      left: 50%;
      bottom: max(5vh, 20px);
      width: max-content;
      max-width: calc(100vw - 24px);
      margin: 0;
      padding: 8px 14px;
      transform: translateX(-50%);
      border: 1px solid rgba(255, 206, 120, 0.24);
      border-radius: 999px;
      background: rgba(5, 8, 14, 0.52);
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }
    #ios-loader.gev-entry-loader .skeleton-logo,
    #ios-loader.gev-entry-loader .skeleton-title,
    #ios-loader.gev-entry-loader .skeleton-subtitle,
    #ios-loader.gev-entry-loader .skeleton-bars { display: none !important; }
    #ios-loader.gev-entry-loader .skeleton-status {
      color: #ffe6b0;
      padding: 0;
      border: 0;
      background: transparent;
      white-space: normal;
      text-align: center;
      font-size: 10px;
      letter-spacing: .08em;
    }
    #ios-loader.hidden {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }
    .skeleton-card {
      width: min(420px, 90vw);
      padding: 32px 28px;
      background: rgba(12, 18, 25, 0.92);
      border: 1px solid rgba(26, 39, 51, 0.6);
      border-radius: 20px;
      box-shadow: 0 24px 72px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      text-align: center;
    }
    .skeleton-logo {
      width: 64px;
      height: 64px;
      margin: 0 auto 20px;
      border-radius: 16px;
      background: linear-gradient(90deg, #1a2733 25%, #2a3f55 50%, #1a2733 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s infinite;
    }
    .skeleton-title {
      height: 24px;
      width: 70%;
      margin: 0 auto 10px;
      border-radius: 6px;
      background: linear-gradient(90deg, #1a2733 25%, #2a3f55 50%, #1a2733 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s infinite 0.1s;
    }
    .skeleton-subtitle {
      height: 16px;
      width: 50%;
      margin: 0 auto 24px;
      border-radius: 4px;
      background: linear-gradient(90deg, #1a2733 25%, #2a3f55 50%, #1a2733 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s infinite 0.2s;
    }
    .skeleton-bars {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 20px;
    }
    .skeleton-bar {
      height: 8px;
      border-radius: 4px;
      background: linear-gradient(90deg, #1a2733 25%, #2a3f55 50%, #1a2733 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s infinite;
    }
    .bar-1 { width: 100%; animation-delay: 0.05s; }
    .bar-2 { width: 85%; margin: 0 auto; animation-delay: 0.1s; }
    .bar-3 { width: 60%; margin: 0 auto; animation-delay: 0.15s; }
    .skeleton-status {
      font-size: 12px;
      font-family: 'Cascadia Mono', Consolas, monospace;
      color: #7f93a6;
      padding: 10px 14px;
      border-radius: 8px;
      background: rgba(7, 11, 16, 0.8);
      border: 1px solid rgba(26, 39, 51, 0.6);
      white-space: pre-wrap;
      transition: color 0.3s ease;
    }
    .skeleton-status.ok { color: #3dd68c; }
    .skeleton-status.bad { color: #ff5c5c; }
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(container);

  // Helper to update status text
  const statusEl = document.getElementById('ios-status');
  return {
    updateStatus: (text, state = 'normal') => {
      if (statusEl) {
        statusEl.textContent = text;
        statusEl.className = 'skeleton-status ' + (state === 'ok' ? 'ok' : state === 'bad' ? 'bad' : '');
      }
    },
    hide: () => {
      container.classList.add('hidden');
      // Remove from DOM after transition
      setTimeout(() => container.remove(), 450);
    },
  };
}
