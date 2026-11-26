f = 'D:/Tools/repos/gods-eye-view/src/caregap/caregapPanel.js'
with open(f, 'r', encoding='utf-8') as fp:
    lines = fp.readlines()

start_idx = next(i for i, l in enumerate(lines) if 'function render(model) {' in l)
end_idx = next(i for i, l in enumerate(lines) if 'body.replaceChildren();' in l and i > start_idx)

new_block = """  function render(model) {
    statsLine.textContent = caregapGlobalStatsLine(model);
    triageTray.replaceChildren();
    let activeTriageTab = 'all';
    const tabBar = el(doc, 'div', null, { display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' });
    const listContainer = el(doc, 'div', null, {});
    const TRIAGE_TABS = [
      { key: 'all', label: '🔥 Top Facilities', color: '#f43f5e', items: model.topCorridors || [] },
      { key: 'quake', label: '🌎 Earthquakes', color: '#f59e0b', items: model.topQuakeZones || [] },
      { key: 'flood', label: '🌊 Cyclones/Floods', color: '#38bdf8', items: model.topFloodStormZones || [] },
    ];
    function renderTriageList() {
      listContainer.replaceChildren();
      const activeGroup = TRIAGE_TABS.find((t) => t.key === activeTriageTab) || TRIAGE_TABS[0];
      if (activeGroup.items?.length) {
        for (const item of activeGroup.items) {
          const card = el(doc, 'div', null, {
            padding: '5px 6px', marginBottom: '5px', borderRadius: '5px',
            background: 'rgba(244,63,94,0.09)', borderLeft: `3px solid ${activeGroup.color}`,
            display: 'flex', flexDirection: 'column', gap: '3px',
          });
          const topRow = el(doc, 'div', `#${item.rank} ${item.name} (${item.iso2}) · ${item.hazard}`, {
            fontWeight: '700', color: '#ffe4e6', fontSize: '11px',
          });
          const metaRow = el(doc, 'div', `Catchment ~${item.catchmentPop} · ${item.event || 'active hazard'} · Nearest alt ${Number.isFinite(item.altFacilityKm) ? `${item.altFacilityKm.toFixed(1)} km` : '—'}`, {
            fontSize: '10.5px', color: '#cbd5e1',
          });
          const actRow = el(doc, 'div', null, { display: 'flex', gap: '5px', marginTop: '2px' });
          const flyBtn = el(doc, 'button', 'Fly & Inspect', {
            cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
            borderRadius: '4px', border: '1px solid #38bdf8', background: 'rgba(14,165,233,0.2)', color: '#e0f2fe',
          });
          flyBtn.addEventListener('click', async () => {
            const viewer = globalThis.window?.__godsEyeView?.viewer;
            const dm = globalThis.window?.__godsEyeView?.dataManager;
            if (dm?.setEnabled) {
              for (const lid of ['local-caregap-hazard', 'earthquakes', 'satellites']) {
                if (!dm.isEnabled?.(lid)) {
                  try { await dm.setEnabled(lid, true, { origin: 'user' }); } catch { /* ignore */ }
                }
              }
            }
            if (viewer?.camera) {
              try {
                const target = Cesium.Cartesian3.fromDegrees(item.lon, item.lat, 0);
                viewer.camera.cancelFlight?.();
                viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, 40), {
                  offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-45), item.hazard === 'earthquake' ? 18000 : 1800),
                  duration: 1.5,
                });
              } catch { /* ignore */ }
            }
            const baseDetails = [
              "Map layer: Golden-Hour Multi-Hazard Triage (Guru's Grace)",
              `Record source: CareGap Live Multi-Hazard Engine (${item.hazard})`,
              `Primary modeled hazard: ${item.hazard}`,
              `Matched event: ${item.event || 'Active hazard exposure'}`,
              `Catchment / impact scope: ${item.catchmentPop}`,
              ...(Number.isFinite(item.altFacilityKm) ? [`Nearest lower-exposure backup facility / radius: ${item.altFacilityKm.toFixed(1)} km`] : []),
              `Mapped coordinates: ${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}`,
              'Satellite tracking · Querying live N2YO (35,541 satellites), Planet Labs (0.5m–3m) & Copernicus Sentinel overhead…',
            ];
            showHealthSitePanel({
              siteKey: `triage:${item.id}`,
              ownerId: 'local-caregap-hazard',
              reopen: true,
              title: `${item.name} (${item.iso2})`,
              details: baseDetails,
              latitude: item.lat,
              longitude: item.lon,
              imageryStatus: 'Live N2YO, Planet Labs 0.5m–3m & Copernicus Sentinel sweep active for this triage corridor.',
            });
            try {
              const [n2yoRes, planetRes] = await Promise.all([
                globalThis.fetch?.(`/api/n2yo/above?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
                globalThis.fetch?.(`/api/planet/scenes?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
              ]);
              const enriched = baseDetails.slice(0, -1);
              if (n2yoRes?.status === 'ok') {
                enriched.push(`Next live satellite overpass · N2YO Live (Guru's Grace): ${n2yoRes.totalAbove} disaster/rescue/comms satellites in 45° sky cone right now`);
                for (const cat of n2yoRes.categories || []) {
                  if (cat.count > 0) {
                    const names = cat.satellites?.length ? ` (${cat.satellites.map((s) => s.name).join(', ')})` : '';
                    enriched.push(`Satellite tracking · ${cat.category}: ${cat.count} overhead${names}`);
                  }
                }
              }
              if (planetRes?.status === 'ok' && planetRes.scenes?.length) {
                const top = planetRes.scenes[0];
                const bestRes = Math.min(...planetRes.scenes.map((s) => Number(s.pixelResolutionM) || 3));
                const acq = top.acquired ? `${top.acquired.slice(0, 16).replace('T', ' ')} UTC` : 'recent';
                enriched.push(`Satellite tracking · Planet Labs ${bestRes}m–3m Optical (Guru's Grace): ${planetRes.totalReturned} scenes at this site · latest ${acq} · ${top.pixelResolutionM}m res (${top.itemType}) · ${top.cloudCover ?? 0}% cloud`);
              }
              showHealthSitePanel({
                siteKey: `triage:${item.id}`,
                ownerId: 'local-caregap-hazard',
                reopen: false,
                title: `${item.name} (${item.iso2})`,
                details: enriched,
                latitude: item.lat,
                longitude: item.lon,
                imageryStatus: 'Live N2YO & Planet Labs 0.5m–3m satellite telemetry loaded.',
              });
            } catch { /* ignore */ }
          });
          const driveBtn = el(doc, 'button', 'Drive ↗', {
            cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
            borderRadius: '4px', border: '1px solid #34d399', background: 'rgba(16,185,129,0.2)', color: '#d1fae5',
          });
          driveBtn.addEventListener('click', () => {
            const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.lat},${item.lon}`)}&travelmode=driving`;
            globalThis.window?.open?.(url, '_blank', 'noopener,noreferrer');
          });
          actRow.append(flyBtn, driveBtn);
          card.append(topRow, metaRow, actRow);
          listContainer.append(card);
        }
      } else {
        listContainer.append(el(doc, 'div', 'No active hazard triage corridors loaded.', { fontSize: '11px', color: '#94a3b8' }));
      }
    }
    for (const tab of TRIAGE_TABS) {
      const b = el(doc, 'button', tab.label, {
        cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
        borderRadius: '999px', border: `1px solid ${tab.color}`,
        background: tab.key === activeTriageTab ? tab.color : 'rgba(15,23,42,0.8)', color: '#fff',
      });
      b.addEventListener('click', () => {
        activeTriageTab = tab.key;
        for (const child of tabBar.children || []) {
          const match = TRIAGE_TABS.find((t) => t.label === child.textContent);
          child.style.background = child === b ? (match?.color || '#f43f5e') : 'rgba(15,23,42,0.8)';
        }
        renderTriageList();
      });
      tabBar.append(b);
    }
    triageTray.append(tabBar, listContainer);
    renderTriageList();
"""

lines[start_idx:end_idx] = [new_block]
with open(f, 'w', encoding='utf-8') as fp:
    fp.writelines(lines)
print('PATCHED_CAREGAP_PANEL_OK')
