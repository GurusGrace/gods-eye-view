import pathlib

# 1. layerMarkerGlyph.js (CRLF safe)
p_glyph = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\layerMarkerGlyph.js')
g_lines = p_glyph.read_text(encoding='utf-8').splitlines()
for i, l in enumerate(g_lines):
    if 'const svg = `<svg' in l:
        g_lines[i] = '    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32"><defs><radialGradient id="g" cx="34%" cy="26%" r="72%"><stop offset="0%" stop-color="#ffffff" stop-opacity=".34"/><stop offset="55%" stop-color="${color}" stop-opacity="0"/><stop offset="100%" stop-color="#020611" stop-opacity=".42"/></radialGradient></defs><circle cx="16" cy="16" r="14.6" fill="${color}" fill-opacity=".24"/><circle cx="16" cy="16" r="13.4" fill="#030711" fill-opacity=".74"/><circle cx="16" cy="16" r="12" fill="${color}" stroke="${color}" stroke-width="0.6"/><circle cx="16" cy="16" r="12" fill="url(#g)"/><path d="M8.4 10.2A10 10 0 0 1 23.6 10.2" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".45"/><circle cx="16" cy="16" r="11.6" fill="none" stroke="#ffffff" stroke-width="1.85" stroke-opacity=".96"/><g>${glyph}</g>${pill}</svg>`;'
        print('1. Upgraded layerMarkerGlyph.js to 3D glassmorphic halo!')
p_glyph.write_text('\n'.join(g_lines) + '\n', encoding='utf-8')

# 2. caregapPanel.js (CRLF safe)
p_panel = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\caregapPanel.js')
p_txt = p_panel.read_text(encoding='utf-8').replace('\r\n', '\n')
if '/api/humanitarian/global-pulse' not in p_txt:
    p_txt = p_txt.replace(
        'const [n2yoRes, planetRes, copRes, smokeRes, medevacRes] = await Promise.all([',
        'const [n2yoRes, planetRes, copRes, smokeRes, medevacRes, pulseRes] = await Promise.all(['
    ).replace(
        "globalThis.fetch?.(`/api/aviation/medevac?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),\n                ]);",
        "globalThis.fetch?.(`/api/aviation/medevac?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),\n                  globalThis.fetch?.(`/api/humanitarian/global-pulse?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),\n                ]);"
    ).replace(
        "showHealthSitePanel({\n                  siteKey: `triage:${item.id}`,\n                  ownerId: 'local-caregap-hazard',\n                  reopen: false,",
        "if (pulseRes?.status === 'ok') {\n                  const eTop = pulseRes.nearestEonet?.[0];\n                  const eStr = eTop ? ` · Nearest NASA EONET Event: ${eTop.title} (${eTop.category}${eTop.distanceKm != null ? `, ${eTop.distanceKm} km` : ''})` : '';\n                  const rwTop = pulseRes.reliefWebDisasters?.[0];\n                  const rwStr = rwTop ? ` · UN OCHA ReliefWeb: ${rwTop.name}` : '';\n                  enriched.push(`Space Weather & Global Disaster Pulse (NOAA SWPC / NASA EONET / UN OCHA · Guru's Grace): Kp ${pulseRes.kpIndex ?? '—'} (${pulseRes.spaceWeatherStatus})${eStr}${rwStr}`);\n                }\n                showHealthSitePanel({\n                  siteKey: `triage:${item.id}`,\n                  ownerId: 'local-caregap-hazard',\n                  reopen: false,"
    )
    p_panel.write_text(p_txt, encoding='utf-8')
    print('2. Upgraded caregapPanel.js with Global Pulse telemetry!')

# 3. healthSitePanel.js (CRLF safe)
p_hs = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\healthSitePanel.js')
hs_txt = p_hs.read_text(encoding='utf-8').replace('\r\n', '\n')
if 'Space Weather & Global Disaster Pulse' not in hs_txt:
    hs_txt = hs_txt.replace(
        "} else if (text.startsWith('Medevac & Rotorcraft')) {",
        "} else if (text.startsWith('Space Weather & Global Disaster Pulse')) {\n        item.style.cssText = 'margin:0 0 6px;padding:6px 10px;border-radius:7px;background:rgba(99,102,241,.14);border:1px solid rgba(99,102,241,.34);border-left:3px solid #6366f1;color:#e0e7ff';\n      } else if (text.startsWith('Medevac & Rotorcraft')) {"
    )
    p_hs.write_text(hs_txt, encoding='utf-8')
    print('3. Styled Space Weather & Global Disaster Pulse card in healthSitePanel.js!')
