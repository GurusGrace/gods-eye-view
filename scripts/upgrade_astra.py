import pathlib

p = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\caregapPanel.js')
txt = p.read_text(encoding='utf-8').replace('\r\n', '\n')

if 'searchInput' not in txt:
    old_block = """    let activeTriageTab = 'all';
    const tabBar = el(doc, 'div', null, {
      position: 'sticky', top: '0', zIndex: '5', background: 'rgba(15,23,42,0.98)',
      display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px',
      padding: '6px 0 5px', borderBottom: '1px solid rgba(255,255,255,0.12)',
    });
    const listContainer = el(doc, 'div', null, {});"""

    new_block = """    let activeTriageTab = 'all';
    let searchQuery = '';
    const trustStrip = el(doc, 'div', '🟢 LIVE TELEMETRY · 192k Clinics · 151k VIIRS Fires · 10 Sat Constellations · Advisory Triage (80–90% Source Acc)', {
      fontSize: '9.5px', color: '#a7f3d0', background: 'rgba(16,185,129,0.12)',
      border: '1px solid rgba(16,185,129,0.3)', borderRadius: '4px', padding: '3px 6px', marginBottom: '5px', fontWeight: '600',
    });
    const searchRow = el(doc, 'div', null, { display: 'flex', gap: '4px', marginBottom: '5px' });
    const searchInput = el(doc, 'input', null, {
      flex: '1', fontSize: '10.5px', padding: '3px 7px', borderRadius: '4px',
      border: '1px solid rgba(148,163,184,0.35)', background: 'rgba(15,23,42,0.9)', color: '#f8fafc',
    });
    if (searchInput.setAttribute) {
      searchInput.setAttribute('type', 'search');
      searchInput.setAttribute('placeholder', '🔍 Filter hospital, country (US, IN, CN, NP…), or hazard…');
      searchInput.setAttribute('aria-label', 'Filter triage corridors');
    }
    const tourBtn = el(doc, 'button', '▶ Auto-Tour', {
      cursor: 'pointer', fontSize: '10px', fontWeight: '700', padding: '3px 8px',
      borderRadius: '4px', border: '1px solid #38bdf8', background: 'rgba(56,189,248,0.2)', color: '#e0f2fe', whiteSpace: 'nowrap',
    });
    let tourTimer = null;
    let tourIdx = 0;
    tourBtn.addEventListener('click', () => {
      if (tourTimer) {
        clearInterval(tourTimer);
        tourTimer = null;
        tourBtn.textContent = '▶ Auto-Tour';
        return;
      }
      tourBtn.textContent = '⏹ Stop Tour';
      const step = () => {
        const btns = listContainer.children ? Array.from(listContainer.children) : [];
        if (!btns.length) return;
        const card = btns[tourIdx % btns.length];
        tourIdx += 1;
        const fly = card?.children?.[2]?.children?.[0];
        fly?.click?.();
      };
      step();
      tourTimer = setInterval(step, 9000);
    });
    searchRow.append(searchInput, tourBtn);
    const tabBar = el(doc, 'div', null, {
      position: 'sticky', top: '0', zIndex: '5', background: 'rgba(15,23,42,0.98)',
      display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px',
      padding: '6px 0 5px', borderBottom: '1px solid rgba(255,255,255,0.12)',
    });
    const listContainer = el(doc, 'div', null, {});
    searchInput.addEventListener('input', () => {
      searchQuery = String(searchInput.value || '').trim().toLowerCase();
      renderTriageList();
    });"""

    txt = txt.replace(old_block, new_block, 1)
    txt = txt.replace(
        "const activeGroup = TRIAGE_TABS.find((t) => t.key === activeTriageTab) || TRIAGE_TABS[0];\n        if (activeGroup.items?.length) {\n          for (const item of activeGroup.items) {",
        "const activeGroup = TRIAGE_TABS.find((t) => t.key === activeTriageTab) || TRIAGE_TABS[0];\n        const filteredItems = (activeGroup.items || []).filter((it) => !searchQuery || `${it.name} ${it.iso2} ${it.hazard} ${it.event}`.toLowerCase().includes(searchQuery));\n        if (filteredItems.length) {\n          for (const item of filteredItems) {",
        1
    )
    txt = txt.replace(
        "triageTray.append(tabBar, listContainer);",
        "triageTray.append(trustStrip, searchRow, tabBar, listContainer);",
        1
    )
    p.write_text(txt, encoding='utf-8')
    print('Added Astra-recommended Trust Strip, Instant Search Filter, and 1-Click Auto-Tour!')
