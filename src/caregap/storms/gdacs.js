// GDACS public API (no key): https://www.gdacs.org/gdacsapi/swagger/index.html
import { normalizeAlertLevel } from './stormExposure.js';

export const GDACS_SEARCH_URL =
  'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC;FL&alertlevel=green;orange;red';
export const GDACS_GEOMETRY_URL = 'https://www.gdacs.org/gdacsapi/api/polygons/getgeometry';

/** Parse the GDACS SEARCH FeatureCollection into current TC/FL events. */
export function parseGdacsEvents(payload, { currentOnly = true, minLevel = 'Green' } = {}) {
  const rank = { Green: 1, Orange: 2, Red: 3 };
  const features = Array.isArray(payload?.features) ? payload.features : [];
  const out = [];
  const seen = new Set();
  for (const f of features) {
    const p = f?.properties || {};
    if (p.eventtype !== 'TC' && p.eventtype !== 'FL') continue;
    if (currentOnly && String(p.iscurrent).toLowerCase() !== 'true') continue;
    const eventId = Number(p.eventid);
    const episodeId = Number(p.episodeid);
    if (!Number.isInteger(eventId) || !Number.isInteger(episodeId)) continue;
    const id = `GDACS-${p.eventtype}-${eventId}`;
    if (seen.has(id)) continue;
    const alertLevel = normalizeAlertLevel(p.alertlevel);
    if (rank[alertLevel] < rank[minLevel]) continue;
    seen.add(id);
    const countries = [
      ...new Set(
        [p.iso3, ...(Array.isArray(p.affectedcountries) ? p.affectedcountries.map((c) => c?.iso3) : [])]
          .filter((c) => typeof c === 'string' && /^[A-Z]{3}$/.test(c)),
      ),
    ];
    const centroid = f?.geometry?.type === 'Point' ? f.geometry.coordinates.slice(0, 2).map(Number) : null;
    out.push({
      id,
      source: 'GDACS',
      type: p.eventtype,
      eventId,
      episodeId,
      name: typeof p.name === 'string' ? p.name.slice(0, 120) : null,
      alertLevel,
      countries,
      centroid,
      props: { eventtype: p.eventtype, fromdate: p.fromdate, todate: p.todate },
      reportUrl: `https://www.gdacs.org/report.aspx?eventid=${eventId}&episodeid=${episodeId}&eventtype=${p.eventtype}`,
      geometryUrl: `${GDACS_GEOMETRY_URL}?eventtype=${p.eventtype}&eventid=${eventId}&episodeid=${episodeId}`,
    });
  }
  return out;
}
