import pathlib
p = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\caregapPanel.js')
lines = p.read_text(encoding='utf-8').splitlines()
if not any('/api/humanitarian/global-pulse' in l for l in lines):
    i1 = [i for i, l in enumerate(lines) if '/api/aviation/medevac' in l][0]
    lines.insert(i1 + 1, "                  globalThis.fetch?.(`/api/humanitarian/global-pulse?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),")
    i2 = [i for i, l in enumerate(lines) if 'showHealthSitePanel({' in l and i > 580][0]
    lines.insert(i2, "                if (pulseRes?.status === 'ok') { const eTop = pulseRes.nearestEonet?.[0]; const eStr = eTop ? ` · Nearest NASA EONET Event: ${eTop.title} (${eTop.category}${eTop.distanceKm != null ? `, ${eTop.distanceKm} km` : ''})` : ''; const rwTop = pulseRes.reliefWebDisasters?.[0]; const rwStr = rwTop ? ` · UN OCHA ReliefWeb: ${rwTop.name}` : ''; enriched.push(`Space Weather & Global Disaster Pulse (NOAA SWPC / NASA EONET / UN OCHA · Guru's Grace): Kp ${pulseRes.kpIndex ?? '—'} (${pulseRes.spaceWeatherStatus})${eStr}${rwStr}`); }")
    p.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print('Wired Global Pulse into caregapPanel.js!')
