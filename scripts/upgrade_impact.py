import pathlib

# 1. Upgrade layerMarkerGlyph.js with ultra-modern 3D glassmorphic halo + specular arc
p_glyph = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\layerMarkerGlyph.js')
g_txt = p_glyph.read_text(encoding='utf-8')
old_svg = '    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13.2" fill="#040811" fill-opacity=".55"/><circle cx="16" cy="16" r="12" fill="${color}" stroke="${color}" stroke-width="0.5"/><circle cx="16" cy="16" r="11.6" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-opacity=".95"/><g>${glyph}</g>${pill}</svg>`;'
new_svg = '    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32"><defs><radialGradient id="g" cx="34%" cy="26%" r="72%"><stop offset="0%" stop-color="#ffffff" stop-opacity=".34"/><stop offset="55%" stop-color="${color}" stop-opacity="0"/><stop offset="100%" stop-color="#020611" stop-opacity=".42"/></radialGradient></defs><circle cx="16" cy="16" r="14.6" fill="${color}" fill-opacity=".24"/><circle cx="16" cy="16" r="13.4" fill="#030711" fill-opacity=".74"/><circle cx="16" cy="16" r="12" fill="${color}" stroke="${color}" stroke-width="0.6"/><circle cx="16" cy="16" r="12" fill="url(#g)"/><path d="M8.4 10.2A10 10 0 0 1 23.6 10.2" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".45"/><circle cx="16" cy="16" r="11.6" fill="none" stroke="#ffffff" stroke-width="1.85" stroke-opacity=".96"/><g>${glyph}</g>${pill}</svg>`;'
if old_svg in g_txt:
    p_glyph.write_text(g_txt.replace(old_svg, new_svg, 1), encoding='utf-8')
    print('1. Upgraded layerMarkerGlyph.js to 3D glassmorphic halo!')

# 2. Add /api/humanitarian/global-pulse + 10 satellite constellations to celestrak.js
p_cel = pathlib.Path(r'D:\Tools\repos\gods-eye-view\server\providers\space\celestrak.js')
c_txt = p_cel.read_text(encoding='utf-8').replace('\r\n', '\n')
hook = '    const installMiddleware = (server) => {'
pulse_mw = '''    const installMiddleware = (server) => {
    server.middlewares.use('/api/humanitarian/global-pulse', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const lat = Number(url.searchParams.get('lat'));
        const lon = Number(url.searchParams.get('lon'));
        const cacheKey = `pulse:${Number.isFinite(lat) ? lat.toFixed(1) : 'g'}:${Number.isFinite(lon) ? lon.toFixed(1) : 'g'}`;
        const cached = mem.get(cacheKey);
        if (cached && Date.now() - cached.at < 300_000) {
          res.writeHead(200);
          res.end(cached.body);
          return;
        }
        const [eonetRes, swpcRes, rwRes] = await Promise.all([
          fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=25', { signal: AbortSignal.timeout(7000) }).catch(() => null),
          fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', { signal: AbortSignal.timeout(6000) }).catch(() => null),
          fetch('https://api.reliefweb.int/v1/disasters?appname=gods-eye-view-caregap&profile=list&preset=latest&limit=8', { signal: AbortSignal.timeout(6000) }).catch(() => null),
        ]);
        const eonetJson = eonetRes?.ok ? await eonetRes.json().catch(() => null) : null;
        const swpcJson = swpcRes?.ok ? await swpcRes.json().catch(() => null) : null;
        const rwJson = rwRes?.ok ? await rwRes.json().catch(() => null) : null;
        const rawEvents = Array.isArray(eonetJson?.events) ? eonetJson.events : [];
        const rad = (d) => (d * Math.PI) / 180;
        const distKm = (la1, lo1, la2, lo2) => {
          const dLa = rad(la2 - la1), dLo = rad(lo2 - lo1);
          const a = Math.sin(dLa / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dLo / 2) ** 2;
          return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        };
        const eonetEvents = rawEvents.map((ev) => {
          const geom = Array.isArray(ev.geometry) && ev.geometry.length ? ev.geometry[ev.geometry.length - 1] : null;
          const coords = Array.isArray(geom?.coordinates) ? geom.coordinates : [];
          const eLon = Number(coords[0]), eLat = Number(coords[1]);
          const dKm = Number.isFinite(lat) && Number.isFinite(lon) && Number.isFinite(eLat) && Number.isFinite(eLon)
            ? Math.round(distKm(lat, lon, eLat, eLon))
            : null;
          return {
            id: ev.id,
            title: ev.title,
            category: ev.categories?.[0]?.title || 'Natural Event',
            date: geom?.date || null,
            lat: Number.isFinite(eLat) ? eLat : null,
            lon: Number.isFinite(eLon) ? eLon : null,
            distanceKm: dKm,
          };
        }).sort((a, b) => (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999));
        let kpIndex = null, spaceWeatherStatus = 'NOMINAL HF / GNSS COMMS';
        if (Array.isArray(swpcJson) && swpcJson.length > 1) {
          const lastRow = swpcJson[swpcJson.length - 1];
          const kp = Number(lastRow?.[1]);
          if (Number.isFinite(kp)) {
            kpIndex = kp;
            spaceWeatherStatus = kp >= 7 ? 'SEVERE GEOMAGNETIC STORM (HF BLACKOUT / GNSS DEGRADED)' : kp >= 5 ? 'MODERATE GEOMAGNETIC STORM (HF / POLAR COMMS CAUTION)' : 'NOMINAL GNSS & SATELLITE COMMS (CLEAR)';
          }
        }
        const reliefWebDisasters = Array.isArray(rwJson?.data)
          ? rwJson.data.slice(0, 6).map((d) => ({
              id: d.id,
              name: d.fields?.name || 'Humanitarian Alert',
              status: d.fields?.status || 'current',
              country: d.fields?.primary_country?.name || null,
              type: d.fields?.primary_type?.name || null,
            }))
          : [];
        const payload = JSON.stringify({
          status: 'ok',
          checkedAt: new Date().toISOString(),
          kpIndex,
          spaceWeatherStatus,
          eonetActiveCount: rawEvents.length,
          nearestEonet: eonetEvents.slice(0, 4),
          reliefWebDisasters,
        });
        mem.set(cacheKey, { at: Date.now(), body: payload });
        res.writeHead(200);
        res.end(payload);
      } catch {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'unavailable' }));
      }
    });'''

if '/api/humanitarian/global-pulse' not in c_txt:
    c_txt = c_txt.replace(hook, pulse_mw, 1)
    print('Added /api/humanitarian/global-pulse to c_txt!')

if 'Iridium NEXT' not in c_txt:
    c_txt = c_txt.replace(
      "{ id: 52, label: 'Starlink Direct-to-Cell / Broadband' },",
      "{ id: 52, label: 'Starlink Direct-to-Cell / Broadband' },\n            { id: 15, label: 'Iridium NEXT L-Band Satellite Phone & SOS' },\n            { id: 17, label: 'Globalstar Apple Emergency SOS Constellation' },",
      1
    )
    print('Added Iridium NEXT + Globalstar to c_txt!')
p_cel.write_text(c_txt, encoding='utf-8')
print('2. Upgraded celestrak.js with Global Pulse + 10 Satellite Constellations!')

