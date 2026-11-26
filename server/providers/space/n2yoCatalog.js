/**
 * N2YO public category catalog and pure payload builder.
 *
 * N2YO's "above" endpoint accepts one category id per request. Category 0 means
 * "all categories" and is the only supported way to observe the complete sky in
 * one call; querying every category id separately would multiply requests
 * without adding satellites. The curated set stays because it provides the
 * named disaster/rescue/navigation groups the site panel displays.
 *
 * Category ids/labels below are the ones N2YO documents on its API page. Ids
 * without a documented label are intentionally omitted rather than guessed.
 */

export const N2YO_CATEGORIES = Object.freeze([
  Object.freeze({ id: 1, label: 'Brightest' }),
  Object.freeze({ id: 2, label: 'ISS' }),
  Object.freeze({ id: 3, label: 'Weather' }),
  Object.freeze({ id: 4, label: 'NOAA' }),
  Object.freeze({ id: 5, label: 'GOES' }),
  Object.freeze({ id: 6, label: 'Earth resources' }),
  Object.freeze({ id: 7, label: 'Search & rescue (SARSAT)' }),
  Object.freeze({ id: 8, label: 'Disaster monitoring' }),
  Object.freeze({ id: 9, label: 'Tracking and Data Relay Satellite System' }),
  Object.freeze({ id: 10, label: 'Geostationary' }),
  Object.freeze({ id: 11, label: 'Intelsat' }),
  Object.freeze({ id: 12, label: 'Gorizont' }),
  Object.freeze({ id: 13, label: 'Raduga' }),
  Object.freeze({ id: 14, label: 'Molniya' }),
  Object.freeze({ id: 15, label: 'Iridium' }),
  Object.freeze({ id: 16, label: 'Orbcomm' }),
  Object.freeze({ id: 17, label: 'Globalstar' }),
  Object.freeze({ id: 18, label: 'Amateur radio' }),
  Object.freeze({ id: 19, label: 'Experimental' }),
  Object.freeze({ id: 20, label: 'GPS operational' }),
  Object.freeze({ id: 21, label: 'Glonass operational' }),
  Object.freeze({ id: 22, label: 'Galileo' }),
  Object.freeze({ id: 23, label: 'Satellite-based augmentation system' }),
  Object.freeze({ id: 24, label: 'Navy Navigation Satellite System' }),
  Object.freeze({ id: 25, label: 'Russian LEO navigation' }),
  Object.freeze({ id: 26, label: 'Space & Earth science' }),
  Object.freeze({ id: 27, label: 'Geodetic' }),
  Object.freeze({ id: 28, label: 'Engineering' }),
  Object.freeze({ id: 29, label: 'Education' }),
  Object.freeze({ id: 30, label: 'Military' }),
  Object.freeze({ id: 31, label: 'Radar calibration' }),
  Object.freeze({ id: 32, label: 'CubeSats' }),
  Object.freeze({ id: 33, label: 'XM and Sirius' }),
  Object.freeze({ id: 34, label: 'TV' }),
  Object.freeze({ id: 35, label: 'Beidou Navigation System' }),
  Object.freeze({ id: 36, label: 'Yaogan' }),
  Object.freeze({ id: 37, label: 'Westford Needles' }),
  Object.freeze({ id: 38, label: 'Parus' }),
  Object.freeze({ id: 39, label: 'Strela' }),
  Object.freeze({ id: 40, label: 'Gonets' }),
  Object.freeze({ id: 41, label: 'Tsiklon' }),
  Object.freeze({ id: 42, label: 'Tsikada' }),
  Object.freeze({ id: 43, label: 'O3B Networks' }),
  Object.freeze({ id: 44, label: 'Tselina' }),
  Object.freeze({ id: 45, label: 'Celestis' }),
  Object.freeze({ id: 46, label: 'IRNSS' }),
  Object.freeze({ id: 47, label: 'QZSS' }),
  Object.freeze({ id: 48, label: 'Flock' }),
  Object.freeze({ id: 49, label: 'Lemur' }),
  Object.freeze({ id: 50, label: 'GPS constellation' }),
  Object.freeze({ id: 51, label: 'Glonass constellation' }),
  Object.freeze({ id: 52, label: 'Starlink' }),
  Object.freeze({ id: 53, label: 'OneWeb' }),
  Object.freeze({ id: 54, label: 'Chinese Space Station' }),
  Object.freeze({ id: 55, label: 'Qianfan' }),
  Object.freeze({ id: 56, label: 'LEO' }),
  Object.freeze({ id: 57, label: 'GeeSAT' }),
]);

/** Named groups shown in the site panel, in operator-priority order. */
export const N2YO_CURATED_IDS = Object.freeze([
  8, 7, 6, 3, 52, 15, 17, 35, 22, 54,
]);

const MAX_FULL_SKY_NAMES = 24;

function trimSatellite(row) {
  const rawName = String(row?.name || row?.satname || '');
  return {
    satid: row?.satid ?? null,
    name: rawName,
    altKm: Number.isFinite(Number(row?.satalt))
      ? Math.round(Number(row?.satalt))
      : null,
  };
}

/**
 * Merge N2YO's all-categories response with named category responses.
 *
 * The headline count must come from the all-categories request: summing named
 * groups double-counts satellites listed in more than one group and misses
 * every group that was not queried. Named rows remain for the panel's
 * human-readable breakdown.
 *
 * @param {{
 *   checkedAt?: string,
 *   fullSky?: Array<object>|null,
 *   categories?: Array<{id:number,label:string,list:Array<object>}>,
 * }} input
 * @returns {{
 *   status: 'ok', checkedAt: string, totalAbove: number,
 *   fullCatalog: boolean, categoryCatalogSize: number,
 *   fullSky: {count: number, satellites: Array<object>},
 *   categories: Array<{id:number, category:string, count:number, satellites: Array<object>}>,
 * }}
 */
export function buildN2yoAbovePayload({
  checkedAt = new Date().toISOString(),
  fullSky = null,
  categories = [],
} = {}) {
  const full = Array.isArray(fullSky) ? fullSky : null;
  const rows = (Array.isArray(categories) ? categories : [])
    .filter((row) => row && Array.isArray(row.list))
    .map((row) => ({
      id: row.id,
      category: String(row.label || `Category ${row.id}`),
      count: row.list.length,
      satellites: row.list.slice(0, 6).map(trimSatellite),
    }));

  // Fall back to a de-duplicated union only when the all-categories request
  // failed; never present the sum of overlapping groups as the sky total.
  const uniqueIds = new Set();
  if (!full) {
    for (const row of rows) {
      for (const sat of row.satellites) {
        if (sat.satid !== null) uniqueIds.add(String(sat.satid));
      }
    }
  }

  return {
    status: 'ok',
    checkedAt,
    totalAbove: full ? full.length : uniqueIds.size,
    fullCatalog: Boolean(full),
    categoryCatalogSize: N2YO_CATEGORIES.length,
    fullSky: {
      count: full ? full.length : uniqueIds.size,
      satellites: (full || []).slice(0, MAX_FULL_SKY_NAMES).map(trimSatellite),
    },
    categories: rows,
  };
}
