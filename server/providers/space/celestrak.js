import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { celestrakTleUrl } from '../../../src/data/spaceProviderRequests.js';
import {
  N2YO_CATEGORIES,
  N2YO_CURATED_IDS,
  buildN2yoAbovePayload,
} from './n2yoCatalog.js';

/**
 * Vite plugin: CelesTrak TLE proxy + N2YO Live Overhead Satellite proxy
 * + Planet Labs 0.5m–3m proxy + Copernicus Sentinel-2 (10m) & Sentinel-1 SAR proxy.
 *
 * @returns {import('vite').Plugin}
 */
export function celestrakProxy() {
  // CelesTrak refreshes GP elements every 2 h; do not poll more often.
  const GP_TTL_MS = 2 * 3600_000;
  const CACHE_DIR = path.join(process.cwd(), '.gev-cache');
  const mem = new Map(); // group -> { at: epochMs, body: string }
  const inflight = new Map(); // group -> Promise<{at, body}|null>
  // Only these groups are fetched. A looser [a-z0-9-]+ pattern used to let
  // any page invent a group and hit CelesTrak (see upstream #1255).
  const CELESTRAK_GROUPS = new Set([
    'stations',
    'visual',
    'gps-ops',
    'glo-ops',
    'galileo',
    'geo',
    'starlink',
    'active',
    'resource',
    'weather',
    'sar',
  ]);
  // 403/429/503: do not retry upstream until Retry-After (default 15 min, cap 6 h).
  // A 403 is usually IP-wide, so it also sets a global cooldown.
  const failUntil = new Map(); // group -> epochMs
  let globalCoolUntil = 0;

  function retryAfterMs(res) {
    const raw = res.headers.get('Retry-After');
    if (raw) {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(Math.max(seconds * 1000, 1000), 6 * 3600_000);
      }
      const when = Date.parse(raw);
      if (Number.isFinite(when)) {
        return Math.min(Math.max(when - Date.now(), 1000), 6 * 3600_000);
      }
    }
    return 15 * 60_000;
  }

  function stillCool(group) {
    const now = Date.now();
    if (now < globalCoolUntil) return true;
    const until = failUntil.get(group);
    return Boolean(until && now < until);
  }

  function markCool(group, res) {
    const wait = retryAfterMs(res);
    const until = Date.now() + wait;
    failUntil.set(group, until);
    if (res.status === 403 || res.status === 429) globalCoolUntil = Math.max(globalCoolUntil, until);
  }

  let copernicusToken = null;
  let copernicusTokenExp = 0;

  const diskPath = (group) => path.join(CACHE_DIR, `celestrak-${group}.json`);
  const isGpJson = (body) => {
    try {
      const rows = JSON.parse(body);
      return Array.isArray(rows) && rows.length > 0 &&
        rows.every((row) => Number.isFinite(Number(row?.NORAD_CAT_ID)) &&
          typeof row?.EPOCH === 'string' && Number.isFinite(Number(row?.MEAN_MOTION)));
    } catch {
      return false;
    }
  };

  async function readDisk(group) {
    try {
      const parsed = JSON.parse(await fsp.readFile(diskPath(group), 'utf8'));
      if (typeof parsed?.body === 'string' && Number.isFinite(parsed?.at) && isGpJson(parsed.body))
        return parsed;
    } catch {
      /* no disk cache yet */
    }
    return null;
  }

  async function writeDisk(group, entry) {
    try {
      await fsp.mkdir(CACHE_DIR, { recursive: true });
      await fsp.writeFile(diskPath(group), JSON.stringify(entry), 'utf8');
    } catch (err) {
      console.warn('[celestrak-proxy] cache write failed');
    }
  }

  async function fetchUpstream(group) {
    if (stillCool(group)) throw new Error('celestrak cooldown active');
    const url = celestrakTleUrl(group);
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(20000),
      headers: {
        'User-Agent':
          'gods-eye-view-celestrak-proxy/1.0 (+https://github.com/bilawalsidhu/gods-eye-view)',
      },
    });
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      markCool(group, res);
      throw new Error(`HTTP ${res.status}`);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    failUntil.delete(group);
    const body = await res.text();
    if (!isGpJson(body)) throw new Error('no OMM JSON elements in response');
    return { at: Date.now(), body };
  }

  const installMiddleware = (server) => {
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
          fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', { signal: AbortSignal.timeout(12000) }).catch(() => null),
          fetch('https://api.reliefweb.int/v1/disasters?appname=gods-eye-view-caregap&profile=list&preset=latest&limit=8', { signal: AbortSignal.timeout(12000) }).catch(() => null),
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
      });
    server.middlewares.use('/api/aviation/medevac', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const lat = Number(url.searchParams.get('lat'));
        const lon = Number(url.searchParams.get('lon'));
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        ) {
          res.writeHead(400);
          res.end(JSON.stringify({ status: 'invalid_coordinates' }));
          return;
        }
        const cacheKey = `medevac:${lat.toFixed(2)}:${lon.toFixed(2)}`;
        const cached = mem.get(cacheKey);
        if (cached && Date.now() - cached.at < 300_000) {
          res.writeHead(200);
          res.end(cached.body);
          return;
        }
        const [meteoRes, adsbRes] = await Promise.all([
          fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,cloud_cover,precipitation&wind_speed_unit=kn`,
            { signal: AbortSignal.timeout(7000) },
          ).catch(() => null),
          fetch(
            `https://api.adsb.lol/v2/point/${lat.toFixed(4)}/${lon.toFixed(4)}/120`,
            { signal: AbortSignal.timeout(12000) },
          ).catch(() => null),
        ]);
        if (!meteoRes?.ok) {
          res.writeHead(200);
          res.end(
            JSON.stringify({ status: 'unavailable', providerStatus: meteoRes?.status || 503 }),
          );
          return;
        }
        const data = await meteoRes.json();
        const adsbData = adsbRes?.ok ? await adsbRes.json().catch(() => null) : null;
        const rawAc = Array.isArray(adsbData?.ac) ? adsbData.ac : [];
        const rad = (d) => (d * Math.PI) / 180;
        const distKm = (la1, lo1, la2, lo2) => {
          const dLa = rad(la2 - la1), dLo = rad(lo2 - lo1);
          const a = Math.sin(dLa / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dLo / 2) ** 2;
          return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        };
        const bearingDeg = (la1, lo1, la2, lo2) => {
          const y = Math.sin(rad(lo2 - lo1)) * Math.cos(rad(la2));
          const x = Math.cos(rad(la1)) * Math.sin(rad(la2)) - Math.sin(rad(la1)) * Math.cos(rad(la2)) * Math.cos(rad(lo2 - lo1));
          return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
        };
        const rotorTypes = /^(H|R44|R22|R66|EC|AS3|AS5|AW1|B06|B21|B40|B41|B42|B43|B47|S76|S92|UH1|UH6|CH4|MI8|MI1|MI2|KA|A109|A119|A139|A169|MD5|MD6|MD9|BELL)/i;
        const nearbyAirframes = rawAc
          .filter((a) => Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lon)))
          .map((a) => {
            const d = distKm(lat, lon, Number(a.lat), Number(a.lon));
            const brgToSite = bearingDeg(Number(a.lat), Number(a.lon), lat, lon);
            const track = Number(a.track);
            const gs = Number(a.gs) || 110;
            const diff = Number.isFinite(track) ? Math.abs(((track - brgToSite + 540) % 360) - 180) : 90;
            const inbound = diff <= 45;
            const isHeli = a.category === 'A7' || rotorTypes.test(String(a.t || '')) || (Number(a.alt_baro) > 0 && Number(a.alt_baro) < 6500 && gs < 145);
            const etaMin = Math.max(1, Math.round((d / Math.max(gs * 1.852, 60)) * 60));
            return {
              callsign: String(a.flight || a.r || a.hex || 'AIR').trim(),
              type: String(a.t || (isHeli ? 'HELI' : 'ACFT')),
              isHeli,
              distanceKm: Math.round(d * 10) / 10,
              altFt: Number(a.alt_baro) || 0,
              speedKt: Math.round(gs),
              inbound,
              etaMin,
            };
          })
          .sort((a, b) => Number(b.isHeli) - Number(a.isHeli) || a.distanceKm - b.distanceKm);
        const helis = nearbyAirframes.filter((x) => x.isHeli);
        const nearest = helis[0] || nearbyAirframes[0] || null;
        const cur = data?.current || {};
        const windKt = Number(cur.wind_speed_10m);
        const gustsKt = Number(cur.wind_gusts_10m);
        const windDir = Number(cur.wind_direction_10m);
        const visM = Number(cur.visibility);
        const visKm = Number.isFinite(visM) ? Math.round((visM / 1000) * 10) / 10 : null;
        const cloudPct = Number(cur.cloud_cover);
        const precipMm = Number(cur.precipitation);
        const lzStatus = 'UNKNOWN — landing conditions and dispatch not verified';
        const payload = JSON.stringify({
          status: 'ok',
          checkedAt: new Date().toISOString(),
          lzStatus,
          windKt: Number.isFinite(windKt) ? Math.round(windKt * 10) / 10 : null,
          gustsKt: Number.isFinite(gustsKt) ? Math.round(gustsKt * 10) / 10 : null,
          windDirDeg: Number.isFinite(windDir) ? Math.round(windDir) : null,
          visibilityKm: visKm,
          cloudCoverPct: Number.isFinite(cloudPct) ? Math.round(cloudPct) : null,
          precipitationMm: Number.isFinite(precipMm) ? Math.round(precipMm * 10) / 10 : null,
          rotorcraftCount120nm: helis.length,
          aircraftCount120nm: nearbyAirframes.length,
          nearestAirframe: nearest ? {
            callsign: nearest.callsign, type: nearest.type, isHeli: nearest.isHeli,
            distanceKm: nearest.distanceKm, altFt: nearest.altFt, speedKt: nearest.speedKt,
          } : null,
        });
        mem.set(cacheKey, { at: Date.now(), body: payload });
        res.writeHead(200);
        res.end(payload);
      } catch {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'unavailable' }));
      }
    });

    server.middlewares.use('/api/air-quality/smoke', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const lat = Number(url.searchParams.get('lat'));
        const lon = Number(url.searchParams.get('lon'));
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        ) {
          res.writeHead(400);
          res.end(JSON.stringify({ status: 'invalid_coordinates' }));
          return;
        }
        const cacheKey = `smoke:${lat.toFixed(2)}:${lon.toFixed(2)}`;
        const cached = mem.get(cacheKey);
        if (cached && Date.now() - cached.at < 300_000) {
          res.writeHead(200);
          res.end(cached.body);
          return;
        }
        const r = await fetch(
          `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=pm2_5,pm10,carbon_monoxide,dust,aerosol_optical_depth,us_aqi`,
          { signal: AbortSignal.timeout(7000) },
        );
        if (!r.ok) {
          res.writeHead(200);
          res.end(
            JSON.stringify({ status: 'unavailable', providerStatus: r.status }),
          );
          return;
        }
        const data = await r.json();
        const cur = data?.current || {};
        const pm25 = Number(cur.pm2_5);
        const pm10 = Number(cur.pm10);
        const co = Number(cur.carbon_monoxide);
        const aod = Number(cur.aerosol_optical_depth);
        const aqi = Number(cur.us_aqi);
        const plumeLevel =
          pm25 >= 150 || aod >= 0.8 || aqi >= 200
            ? 'SEVERE SMOKE / HAZE PLUME'
            : pm25 >= 55 || aod >= 0.4 || aqi >= 150
              ? 'ELEVATED SMOKE / AEROSOL PLUME'
              : pm25 >= 25 || aod >= 0.25 || aqi >= 100
                ? 'MODERATE AEROSOL / SMOKE'
                : 'CLEAR / LOW SMOKE';
        const payload = JSON.stringify({
          status: 'ok',
          checkedAt: new Date().toISOString(),
          plumeLevel,
          pm25: Number.isFinite(pm25) ? Math.round(pm25 * 10) / 10 : null,
          pm10: Number.isFinite(pm10) ? Math.round(pm10 * 10) / 10 : null,
          carbonMonoxide: Number.isFinite(co) ? Math.round(co) : null,
          aerosolOpticalDepth: Number.isFinite(aod)
            ? Math.round(aod * 100) / 100
            : null,
          usAqi: Number.isFinite(aqi) ? Math.round(aqi) : null,
        });
        mem.set(cacheKey, { at: Date.now(), body: payload });
        res.writeHead(200);
        res.end(payload);
      } catch {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'unavailable' }));
      }
    });

    server.middlewares.use('/api/copernicus/scenes', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      const clientId = String(process.env.COPERNICUS_CLIENT_ID || '').trim();
      const clientSecret = String(
        process.env.COPERNICUS_CLIENT_SECRET || '',
      ).trim();
      if (!clientId || !clientSecret) {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'not_configured', scenes: [] }));
        return;
      }
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const lat = Number(url.searchParams.get('lat'));
        const lon = Number(url.searchParams.get('lon'));
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        ) {
          res.writeHead(400);
          res.end(
            JSON.stringify({ status: 'invalid_coordinates', scenes: [] }),
          );
          return;
        }
        const cacheKey = `copernicus:${lat.toFixed(3)}:${lon.toFixed(3)}`;
        const cached = mem.get(cacheKey);
        if (cached && Date.now() - cached.at < 300_000) {
          res.writeHead(200);
          res.end(cached.body);
          return;
        }
        if (!copernicusToken || Date.now() >= copernicusTokenExp) {
          const tokRes = await fetch(
            'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: clientId,
                client_secret: clientSecret,
              }).toString(),
              signal: AbortSignal.timeout(8000),
            },
          );
          if (!tokRes.ok) {
            res.writeHead(200);
            res.end(
              JSON.stringify({
                status: 'unavailable',
                providerStatus: tokRes.status,
                scenes: [],
              }),
            );
            return;
          }
          const tokJson = await tokRes.json();
          copernicusToken = tokJson.access_token;
          copernicusTokenExp =
            Date.now() + Math.max(60, (tokJson.expires_in || 300) - 30) * 1000;
        }
        const endIso = new Date().toISOString();
        const startIso = new Date(
          Date.now() - 30 * 86400_000,
        ).toISOString();
        const stacRes = await fetch(
          'https://sh.dataspace.copernicus.eu/api/v1/catalog/1.0.0/search',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${copernicusToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              bbox: [lon - 0.05, lat - 0.05, lon + 0.05, lat + 0.05],
              datetime: `${startIso}/${endIso}`,
              collections: ['sentinel-2-l2a'],
              limit: 6,
            }),
            signal: AbortSignal.timeout(8000),
          },
        );
        if (!stacRes.ok) {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              status: 'unavailable',
              providerStatus: stacRes.status,
              scenes: [],
            }),
          );
          return;
        }
        const data = await stacRes.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        const scenes = features.slice(0, 6).map((f) => ({
          id: f.id,
          collection: f.collection || 'sentinel',
          datetime: f.properties?.datetime || null,
          cloudCover: Number.isFinite(Number(f.properties?.['eo:cloud_cover']))
            ? Math.round(Number(f.properties['eo:cloud_cover']))
            : null,
          platform: f.properties?.platform || f.collection || null,
        }));
        const payload = JSON.stringify({
          status: 'ok',
          checkedAt: new Date().toISOString(),
          totalReturned: features.length,
          scenes,
        });
        mem.set(cacheKey, { at: Date.now(), body: payload });
        res.writeHead(200);
        res.end(payload);
      } catch {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'unavailable', scenes: [] }));
      }
    });

    server.middlewares.use('/api/planet/scenes', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      const key = String(process.env.PLANET_API_KEY || '').trim();
      if (!key) {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'not_configured', scenes: [] }));
        return;
      }
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const lat = Number(url.searchParams.get('lat'));
        const lon = Number(url.searchParams.get('lon'));
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        ) {
          res.writeHead(400);
          res.end(
            JSON.stringify({ status: 'invalid_coordinates', scenes: [] }),
          );
          return;
        }
        const cacheKey = `planet:${lat.toFixed(3)}:${lon.toFixed(3)}`;
        const cached = mem.get(cacheKey);
        if (cached && Date.now() - cached.at < 300_000) {
          res.writeHead(200);
          res.end(cached.body);
          return;
        }
        const auth = Buffer.from(`${key}:`).toString('base64');
        const r = await fetch('https://api.planet.com/data/v1/quick-search', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            item_types: ['PSScene', 'SkySatCollect'],
            filter: {
              type: 'GeometryFilter',
              field_name: 'geometry',
              config: {
                type: 'Point',
                coordinates: [Number(lon.toFixed(5)), Number(lat.toFixed(5))],
              },
            },
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              status: 'unavailable',
              providerStatus: r.status,
              scenes: [],
            }),
          );
          return;
        }
        const data = await r.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        const scenes = features.slice(0, 5).map((f) => ({
          id: f.id,
          itemType: f.properties?.item_type || 'PSScene',
          acquired: f.properties?.acquired || null,
          cloudCover: Number.isFinite(Number(f.properties?.cloud_cover))
            ? Math.round(Number(f.properties.cloud_cover) * 100)
            : null,
          pixelResolutionM: f.properties?.pixel_resolution ?? 3,
          satelliteId: f.properties?.satellite_id || null,
          qualityCategory: f.properties?.quality_category || null,
        }));
        const payload = JSON.stringify({
          status: 'ok',
          checkedAt: new Date().toISOString(),
          totalReturned: features.length,
          scenes,
        });
        mem.set(cacheKey, { at: Date.now(), body: payload });
        res.writeHead(200);
        res.end(payload);
      } catch {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'unavailable', scenes: [] }));
      }
    });

    server.middlewares.use('/api/n2yo/above', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      const key = String(process.env.N2YO_API_KEY || '').trim();
      if (!key) {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'not_configured', categories: [] }));
        return;
      }
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const lat = Number(url.searchParams.get('lat'));
        const lon = Number(url.searchParams.get('lon'));
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        ) {
          res.writeHead(400);
          res.end(
            JSON.stringify({ status: 'invalid_coordinates', categories: [] }),
          );
          return;
        }
        const cacheKey = `n2yo:${lat.toFixed(2)}:${lon.toFixed(2)}`;
        const cached = mem.get(cacheKey);
        if (cached && Date.now() - cached.at < 120_000) {
          res.writeHead(200);
          res.end(cached.body);
          return;
        }
        const curated = N2YO_CURATED_IDS.map((id) => ({
          id,
          label: N2YO_CATEGORIES.find((cat) => cat.id === id)?.label || `Category ${id}`,
        }));
        // Category 0 is N2YO's documented "all categories" request. It is the
        // only complete-sky answer; per-category calls are overlapping subsets
        // and must never be summed into a total.
        const requests = [{ id: 0, label: 'All categories' }, ...curated];
        const results = await Promise.all(
          requests.map(async (cat) => {
            try {
              const r = await fetch(
                `https://api.n2yo.com/rest/v1/satellite/above/${lat.toFixed(4)}/${lon.toFixed(4)}/0/45/${cat.id}/&apiKey=${encodeURIComponent(key)}`,
                {
                  signal: AbortSignal.timeout(12000),
                },
              );
              if (!r.ok) return null;
              const d = await r.json();
              const list = Array.isArray(d?.above) ? d.above : [];
              return {
                id: cat.id,
                label: cat.label,
                list: list.map((s) => {
                  const rawName = String(s.satname || '');
                  let tag = '';
                  if (/^(YAOGAN|GAOFEN|GF-|ZY-|JILIN|FENGYUN|FY-|HJ-|CBERS|BEIDOU|SHIJIAN|CHUANGXIN|TIANHUI|SUPERView)/i.test(rawName)) {
                    tag = ' [CN 中国卫星]';
                  } else if (/^(SENTINEL|METEOSAT|GALILEO|CRYOSAT|SMOS|PLEIADES|SPOT|COSMO|TERRASAR|PAZ)/i.test(rawName)) {
                    tag = ' [EU/ESA]';
                  } else if (/^(EOS|CARTOSAT|RESOURCESAT|INSAT|RISAT|OCEANSAT|SARAL)/i.test(rawName)) {
                    tag = ' [ISRO 🇮🇳]';
                  } else if (/^(ALOS|HIMAWARI|GCOM|GOSAT|ASNARO|QZS)/i.test(rawName)) {
                    tag = ' [JAXA 🇯🇵]';
                  }
                  return { satid: s.satid, name: `${rawName}${tag}`, satalt: s.satalt };
                }),
              };
            } catch {
              return null;
            }
          }),
        );
        const valid = results.filter(Boolean);
        const fullSky = valid.find((row) => row.id === 0)?.list || null;
        const payload = JSON.stringify(buildN2yoAbovePayload({
          checkedAt: new Date().toISOString(),
          fullSky,
          categories: valid.filter((row) => row.id !== 0),
        }));
        mem.set(cacheKey, { at: Date.now(), body: payload });
        res.writeHead(200);
        res.end(payload);
      } catch {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'unavailable', categories: [] }));
      }
    });

    server.middlewares.use('/api/celestrak', async (req, res) => {
      const requestPath = String(req.url || '').split('?')[0];
      const group = requestPath
        .replace(/^\//, '')
        .trim();
      if (!CELESTRAK_GROUPS.has(group)) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('invalid group');
        return;
      }
      const send = (status, body, cacheStatus, jsonResponse = group === 'active' || isGpJson(body)) => {
        if (res.headersSent) return;
        res.writeHead(status, {
          'Content-Type': jsonResponse ? 'application/json' : 'text/plain',
          [jsonResponse ? 'x-gp-cache' : 'x-tle-cache']: cacheStatus,
        });
        res.end(body);
      };
      try {
        const now = Date.now();
        let entry = mem.get(group);
        if (!entry) {
          entry = await readDisk(group);
          if (entry) mem.set(group, entry);
        }
        const entryTtl = entry && isGpJson(entry.body) ? GP_TTL_MS : 6 * 3600_000;
        if (entry && now - entry.at < entryTtl) {
          send(200, entry.body, 'HIT');
          return;
        }
        if (!inflight.has(group)) {
          inflight.set(
            group,
            fetchUpstream(group)
              .then(async (fresh) => {
                mem.set(group, fresh);
                await writeDisk(group, fresh);
                return fresh;
              })
              .catch((err) => {
                console.warn(
                  '[celestrak-proxy] refresh failed — serving cache if any',
                );
                return null;
              })
              .finally(() => inflight.delete(group)),
          );
        }
        const fresh = await inflight.get(group);
        if (fresh) {
          send(200, fresh.body, 'MISS');
        } else if (entry) {
          send(200, entry.body, 'STALE-ERROR');
        } else {
          send(502, 'celestrak fetch failed and no cache available', 'NONE');
        }
      } catch (err) {
        console.error('[celestrak-proxy] request failed');
        send(500, 'celestrak proxy error', 'ERROR');
      }
    });
  };
  return {
    name: 'celestrak-proxy',
    configureServer: installMiddleware,
    configurePreviewServer: installMiddleware,
  };
}
