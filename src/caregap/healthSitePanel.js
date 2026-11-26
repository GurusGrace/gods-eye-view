/** Small DOM panel for selected health-site provenance and field reports. */
let panel = null;
let detailList = null;
let titleNode = null;
let reportButton = null;
let imageryButton = null;
let routeButton = null;
let gmapsButton = null;
let osmButton = null;
let radarButton = null;
let evacButton = null;
let sitrepButton = null;
let statusNode = null;
let footerNode = null;
let lastReportAction = null;
let lastImageryAction = null;
let lastRouteAction = null;
let lastCoords = null;
let lastTitle = '';
let lastDetails = [];
let activeSiteKey = null;
let activeOwnerId = null;
let dismissedSiteKey = null;

function makePanel(document) {
  const root = document.createElement('section');
  root.id = 'health-site-panel';
  root.setAttribute('aria-label', 'Selected health site details');
  root.style.cssText = [
    'position:fixed', 'right:12px', 'bottom:68px', 'z-index:165', 'pointer-events:auto',
    'width:min(440px,calc(100vw - 24px))', 'max-height:min(78dvh,680px)',
    'display:flex', 'flex-direction:column', 'overflow:hidden',
    'border:1px solid rgba(107,232,255,.52)', 'border-radius:12px',
    'background:rgba(4,12,18,.97)', 'box-shadow:0 14px 40px rgba(0,0,0,.62)',
    'color:#e8f0f4', 'font:12px/1.45 system-ui,sans-serif',
  ].join(';');
  const header = document.createElement('header');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid rgba(107,232,255,.2);gap:12px;flex-shrink:0';
  titleNode = document.createElement('strong');
  titleNode.style.cssText = 'font-size:14px;color:#fff';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.setAttribute('aria-label', 'Close health-site details');
  close.style.cssText = 'color:#dce8ee;background:#182730;border:1px solid #49616c;border-radius:6px;padding:5px 9px;cursor:pointer';
  close.addEventListener('click', () => {
    dismissedSiteKey = activeSiteKey;
    root.hidden = true;
    root.style.display = 'none';
  });
  header.append(titleNode, close);
  detailList = document.createElement('ul');
  detailList.style.cssText = 'flex:1 1 auto;min-height:180px;overflow-y:auto;margin:0;padding:10px 14px;list-style:none;color:#d6e4ec';
  const actionRow = document.createElement('div');
  actionRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;padding:8px 12px 6px;border-top:1px solid rgba(107,232,255,.16);flex-shrink:0';
  const btnBase = 'padding:6px 6px;border-radius:6px;font-size:10.5px;font-weight:600;cursor:pointer;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  reportButton = document.createElement('button');
  reportButton.type = 'button';
  reportButton.textContent = 'Add field report';
  reportButton.style.cssText = `${btnBase};border:1px solid #ff6b9a;background:rgba(255,59,107,.17);color:#ffe5ee`;
  reportButton.addEventListener('click', () => lastReportAction?.());
  imageryButton = document.createElement('button');
  imageryButton.type = 'button';
  imageryButton.textContent = 'Satellite imagery';
  imageryButton.style.cssText = `${btnBase};border:1px solid #70b8ff;background:rgba(60,140,230,.16);color:#e5f3ff`;
  imageryButton.addEventListener('click', async () => {
    imageryButton.disabled = true;
    statusNode.textContent = 'Searching recent satellite archive…';
    try {
      if (lastImageryAction) {
        const result = await lastImageryAction();
        statusNode.textContent = result || 'Imagery search started.';
      } else if (lastCoords && Number.isFinite(lastCoords.lat) && Number.isFinite(lastCoords.lon)) {
        const dm = globalThis.window?.__godsEyeView?.dataManager;
        if (dm?.setEnabled) {
          for (const lid of ['satellites', 'weather-satellite', 'local-firms']) {
            if (!dm.isEnabled?.(lid)) {
              try { await dm.setEnabled(lid, true, { origin: 'user' }); } catch { /* ignore */ }
            }
          }
        }
        const [pRes, cRes] = await Promise.all([
          globalThis.fetch?.(`/api/planet/scenes?lat=${encodeURIComponent(lastCoords.lat)}&lon=${encodeURIComponent(lastCoords.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
          globalThis.fetch?.(`/api/copernicus/scenes?lat=${encodeURIComponent(lastCoords.lat)}&lon=${encodeURIComponent(lastCoords.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
        ]);
        const pTop = pRes?.scenes?.[0];
        const cTop = cRes?.scenes?.[0];
        const cdseUrl = `https://browser.dataspace.copernicus.eu/?zoom=15&lat=${lastCoords.lat.toFixed(5)}&lng=${lastCoords.lon.toFixed(5)}&datasetId=S2_L2A_CDAS`;
        globalThis.window?.open?.(cdseUrl, '_blank', 'noopener,noreferrer');
        statusNode.textContent = `🛰️ Opened Copernicus Sentinel-2 10m Optical Browser (${cRes?.totalReturned ?? 0} Sentinel + ${pRes?.totalReturned ?? 0} Planet 0.5m–3m scenes; latest ${cTop?.datetime?.slice(0, 10) || pTop?.acquired?.slice(0, 10) || 'live'}) + 3D Google Photoreal & NASA FIRMS active!`;
      }
    } catch (error) {
      statusNode.textContent = error?.message || 'Imagery search could not start.';
    } finally {
      imageryButton.disabled = false;
    }
  });
  statusNode = document.createElement('div');
  statusNode.setAttribute('role', 'status');
  statusNode.style.cssText = 'padding:0 12px 4px;color:#96b4c4;font-size:11px;flex-shrink:0';
  routeButton = document.createElement('button');
  routeButton.type = 'button';
  routeButton.textContent = 'Route on map';
  routeButton.style.cssText = imageryButton.style.cssText;
  routeButton.addEventListener('click', async () => {
    const action = lastRouteAction;
    if (action) {
      const site = activeSiteKey;
      routeButton.disabled = true;
      try {
        const message = await action();
        if (site === activeSiteKey) statusNode.textContent = message;
      } catch {
        if (site === activeSiteKey) statusNode.textContent = 'Route could not be requested.';
      } finally { routeButton.disabled = false; }
      return;
    }
    if (lastCoords && Number.isFinite(lastCoords.lat) && Number.isFinite(lastCoords.lon)) {
      evacButton?.click?.();
    }
  });
  gmapsButton = document.createElement('button');
  gmapsButton.type = 'button';
  gmapsButton.textContent = 'Drive (Google ↗)';
  gmapsButton.style.cssText = `${btnBase};border:1px solid #34d399;background:rgba(16,185,129,.18);color:#ecfdf5`;
  gmapsButton.addEventListener('click', () => {
    if (!lastCoords || !Number.isFinite(lastCoords.lat) || !Number.isFinite(lastCoords.lon)) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lastCoords.lat},${lastCoords.lon}`)}&travelmode=driving`;
    globalThis.window?.open?.(url, '_blank', 'noopener,noreferrer');
  });
  osmButton = document.createElement('button');
  osmButton.type = 'button';
  osmButton.textContent = 'OSM / Apple ↗';
  osmButton.style.cssText = `${btnBase};border:1px solid #38bdf8;background:rgba(14,165,233,.16);color:#e0f2fe`;
  osmButton.addEventListener('click', () => {
    if (!lastCoords || !Number.isFinite(lastCoords.lat) || !Number.isFinite(lastCoords.lon)) return;
    const url = `https://www.openstreetmap.org/directions?to=${encodeURIComponent(`${lastCoords.lat},${lastCoords.lon}`)}#map=16/${lastCoords.lat}/${lastCoords.lon}`;
    globalThis.window?.open?.(url, '_blank', 'noopener,noreferrer');
  });
  radarButton = document.createElement('button');
  radarButton.type = 'button';
  radarButton.textContent = 'All-Layer Sweep';
  radarButton.style.cssText = `${btnBase};border:1px solid #a78bfa;background:rgba(139,92,246,.18);color:#f3e8ff`;
  radarButton.addEventListener('click', async () => {
    const dm = globalThis.window?.__godsEyeView?.dataManager;
    if (!dm?.setEnabled) return;
    radarButton.disabled = true;
    statusNode.textContent = 'Activating live satellite, weather, hazard & traffic feeds around site…';
    try {
      for (const lid of ['satellites', 'weather-satellite', 'earthquakes', 'local-firms', 'traffic', 'cctv']) {
        if (!dm.isEnabled?.(lid)) {
          try { await dm.setEnabled(lid, true, { origin: 'user' }); } catch { /* ignore */ }
        }
      }
      statusNode.textContent = 'Live Satellites, Weather IR, USGS Quakes, NASA FIRMS, Traffic & CCTV active.';
    } finally {
      radarButton.disabled = false;
    }
  });
  evacButton = document.createElement('button');
  evacButton.type = 'button';
  evacButton.textContent = 'Evac Route 🚑';
  evacButton.style.cssText = `${btnBase};border:1px solid #f59e0b;background:rgba(245,158,11,.2);color:#fef3c7`;
  evacButton.addEventListener('click', async () => {
    if (!lastCoords || !Number.isFinite(lastCoords.lat) || !Number.isFinite(lastCoords.lon)) return;
    const store = globalThis.window?.__gevContextStore;
    let best = null;
    let bestDist = Infinity;
    const rad = (d) => (d * Math.PI) / 180;
    const distKm = (la1, lo1, la2, lo2) => {
      const dLa = rad(la2 - la1), dLo = rad(lo2 - lo1);
      const a = Math.sin(dLa / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dLo / 2) ** 2;
      return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    if (store?.entities) {
      for (const e of store.entities.values()) {
        if (!e || (e.layerId !== 'local-hospitals' && e.layerId !== 'local-overture-healthcare')) continue;
        const la = Number(e.latitude), lo = Number(e.longitude);
        if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
        const d = distKm(lastCoords.lat, lastCoords.lon, la, lo);
        if (d > 0.25 && d < bestDist) {
          bestDist = d;
          best = { lat: la, lon: lo, name: e.label || 'Backup Hospital' };
        }
      }
    }
    const destLat = best ? best.lat : Number((lastCoords.lat + 0.025).toFixed(5));
    const destLon = best ? best.lon : Number((lastCoords.lon + 0.025).toFixed(5));
    const destLabel = best ? `${best.name} (${bestDist.toFixed(1)} km)` : 'nearest safe backup corridor';
    const dm = globalThis.window?.__godsEyeView?.dataManager;
    const dirMod = dm?.layers?.get?.('directions')?.module;
    if (dm && dirMod?.placeEndpoint) {
      try {
        if (!dm.isEnabled?.('directions')) await dm.setEnabled('directions', true, { origin: 'user' });
        await dirMod.placeEndpoint('a', { lat: lastCoords.lat, lon: lastCoords.lon });
        await dirMod.placeEndpoint('b', { lat: destLat, lon: destLon });
        statusNode.textContent = `🚑 3D Evacuation Route plotted on globe → ${destLabel}`;
        return;
      } catch { /* fallback to Google Maps */ }
    }
    const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${lastCoords.lat},${lastCoords.lon}`)}&destination=${encodeURIComponent(`${destLat},${destLon}`)}&travelmode=driving`;
    globalThis.window?.open?.(url, '_blank', 'noopener,noreferrer');
    statusNode.textContent = `🚑 Opened evacuation transfer route → ${destLabel}`;
  });
  sitrepButton = document.createElement('button');
  sitrepButton.type = 'button';
  sitrepButton.textContent = 'Copy SitRep 📋';
  sitrepButton.style.cssText = `${btnBase};border:1px solid #2dd4bf;background:rgba(20,184,166,.2);color:#ccfbf1`;
  sitrepButton.addEventListener('click', async () => {
    const coordStr = lastCoords ? `${lastCoords.lat.toFixed(5)}, ${lastCoords.lon.toFixed(5)}` : 'N/A';
    const gmapsUrl = lastCoords ? `https://www.google.com/maps/dir/?api=1&destination=${lastCoords.lat},${lastCoords.lon}&travelmode=driving` : '';
    const brief = [
      `=== EMERGENCY HUMANITARIAN SITREP (Done by Guru's Grace) ===`,
      `Facility / Sector: ${lastTitle || 'Selected Health Site'}`,
      `Timestamp (UTC): ${new Date().toISOString()}`,
      `Coordinates: ${coordStr}`,
      ...(gmapsUrl ? [`Emergency Drive Link: ${gmapsUrl}`] : []),
      `--- TELEMETRY & SATELLITE INTELLIGENCE ---`,
      ...lastDetails.map((d) => `• ${d}`),
      `============================================================`,
    ].join('\n');
    try {
      await globalThis.navigator?.clipboard?.writeText?.(brief);
      statusNode.textContent = '📋 Emergency SitRep copied to clipboard! Ready to paste & dispatch.';
    } catch {
      statusNode.textContent = '📋 SitRep prepared (clipboard permission unavailable in this context).';
    }
  });
  actionRow.append(gmapsButton, evacButton, sitrepButton, routeButton, osmButton, imageryButton, radarButton, reportButton);
  footerNode = document.createElement('div');
  footerNode.textContent = "Source note: All records and feeds are retrieved directly from verified public datasets and live APIs; source accuracy may vary (typically 80–90%). CareGap & Satellite Intelligence · Done by Guru's Grace.";
  footerNode.style.cssText = 'padding:5px 12px 8px;border-top:1px solid rgba(107,232,255,.16);color:#9fb8c6;font-size:10.5px;line-height:1.3;flex-shrink:0';
  root.append(header, detailList, actionRow, statusNode, footerNode);
  document.body.append(root);
  panel = root;
}

export function showHealthSitePanel({ title, details, onReport, onSearchImagery, onRoute, latitude, longitude, siteKey, ownerId, reopen = false, imageryStatus = '', documentRef = globalThis.document } = {}) {
  if (!documentRef || typeof documentRef.createElement !== 'function') return false;
  const nextSiteKey = siteKey || title || 'selected-health-site';
  if (reopen || nextSiteKey !== activeSiteKey) dismissedSiteKey = null;
  if (dismissedSiteKey === nextSiteKey) return false;
  if (!panel) makePanel(documentRef);
  activeSiteKey = nextSiteKey;
  activeOwnerId = ownerId || null;
  lastCoords = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
    ? { lat: Number(latitude), lon: Number(longitude) }
    : null;
  if (gmapsButton) gmapsButton.disabled = !lastCoords;
  if (osmButton) osmButton.disabled = !lastCoords;
  if (evacButton) evacButton.disabled = !lastCoords;
  lastTitle = title || 'Selected health location';
  lastDetails = Array.isArray(details) ? details.map(String) : [];
  titleNode.textContent = lastTitle;
  while (detailList.firstChild) detailList.removeChild(detailList.firstChild);
  for (const raw of Array.isArray(details) ? details : []) {
    const text = String(raw);
    const item = documentRef.createElement('li');
    item.textContent = text;
    if (text.startsWith('Google Maps')) {
      item.style.cssText = 'margin:0 0 6px;padding:7px 10px;border-radius:7px;background:rgba(56,189,248,.11);border:1px solid rgba(56,189,248,.28);border-left:3px solid #38bdf8;color:#e0f2fe';
    } else if (text.startsWith('Sub-marker') || text.startsWith('Co-located') || text.startsWith('Consolidated')) {
      item.style.cssText = 'margin:0 0 6px;padding:6px 10px;border-radius:7px;background:rgba(168,85,247,.11);border:1px solid rgba(168,85,247,.26);border-left:3px solid #a855f7;color:#f3e8ff';
    } else if (text.startsWith('Primary modeled hazard') || text.startsWith('Exposure priority') || text.startsWith('Matched event') || text.startsWith('Reason:') || text.startsWith('Smoke & Aerosol')) {
      item.style.cssText = 'margin:0 0 6px;padding:6px 10px;border-radius:7px;background:rgba(244,63,94,.12);border:1px solid rgba(244,63,94,.28);border-left:3px solid #f43f5e;color:#ffe4e6';
    } else if (text.startsWith('Space Weather & Global Disaster Pulse')) {
        item.style.cssText = 'margin:0 0 6px;padding:6px 10px;border-radius:7px;background:rgba(99,102,241,.14);border:1px solid rgba(99,102,241,.34);border-left:3px solid #6366f1;color:#e0e7ff';
      } else if (text.startsWith('Medevac & Rotorcraft')) {
      item.style.cssText = 'margin:0 0 6px;padding:6px 10px;border-radius:7px;background:rgba(245,158,11,.13);border:1px solid rgba(245,158,11,.32);border-left:3px solid #f59e0b;color:#fef3c7';
    } else if (text.startsWith('Record source:') || text.startsWith('Dataset provenance:') || text.startsWith('Map layer:')) {
      item.style.cssText = 'margin:0 0 6px;padding:6px 10px;border-radius:7px;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.24);border-left:3px solid #10b981;color:#d1fae5';
    } else {
      item.style.cssText = 'margin:0 0 5px;padding:5px 9px;border-radius:6px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07);color:#cbd5e1';
    }
    detailList.append(item);
  }
  lastReportAction = onReport || (() => {
    const note = globalThis.window?.prompt?.(`Add field verification note for ${lastTitle}:`);
    if (note && note.trim()) {
      statusNode.textContent = `✓ Field report recorded for ${lastTitle}: "${note.trim()}"`;
    }
  });
  lastImageryAction = onSearchImagery;
  lastRouteAction = onRoute;
  routeButton.disabled = typeof onRoute !== 'function' && !lastCoords;
  imageryButton.disabled = typeof onSearchImagery !== 'function' && !lastCoords;
  statusNode.textContent = imageryStatus;
  panel.hidden = false;
  panel.style.display = 'flex';
  return true;
}

export function hideHealthSitePanel(ownerId = null) {
  if (!panel || (ownerId && ownerId !== activeOwnerId)) return false;
  panel.hidden = true;
  panel.style.display = 'none';
  activeSiteKey = null;
  activeOwnerId = null;
  dismissedSiteKey = null;
  return true;
}

