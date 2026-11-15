// Google data is transient evidence for the selected record, never a replacement
// for the source dataset's coordinates or physical/field verification.
const generic = new Set(['hospital', 'clinic', 'pharmacy', 'health', 'medical', 'care', 'centre', 'center', 'unit', 'the', 'and', 'of']);
const normalize = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const tokens = (s) => new Set(normalize(s).split(' ').filter(t => t.length > 1 && !generic.has(t)));
export const GOOGLE_HEALTH_TYPES = Object.freeze(['hospital', 'pharmacy', 'doctor', 'dentist', 'medical_clinic', 'dental_clinic', 'medical_lab', 'physiotherapist']);
export const GOOGLE_ROUTE_MODES = Object.freeze({ car: 'DRIVE', foot: 'WALK', bike: 'BICYCLE' });
function compatibleTypes(category, types) {
  const expected = {
    hospital: ['hospital'], general_hospital: ['hospital'], specialty_hospital: ['hospital'],
    pharmacy: ['pharmacy'], dentist: ['dentist', 'dental_clinic'], dental_clinic: ['dentist', 'dental_clinic'],
    laboratory: ['medical_lab'], diagnostics_imaging_or_lab_service: ['medical_lab'],
    physiotherapist: ['physiotherapist'],
  }[category];
  return !expected || expected.some(t => types.includes(t));
}
export function validSitePoint(point) {
  return point && point.latitude != null && point.longitude != null &&
    point.latitude !== '' && point.longitude !== '' && Number.isFinite(Number(point.latitude)) &&
    Number.isFinite(Number(point.longitude)) && Math.abs(Number(point.latitude)) <= 90 && Math.abs(Number(point.longitude)) <= 180;
}
function distanceM(a, b) {
  const rad = v => v * Math.PI / 180;
  const dlat = rad(b.latitude - a.latitude), dlon = rad(b.longitude - a.longitude);
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dlon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function matchGoogleHealthSite(site, places) {
  if (!validSitePoint(site)) return { status: 'not_matched' };
  const aliases = [site.name, ...(site.aliases || [])].filter(s => typeof s === 'string' && tokens(s).size);
  const candidates = [];
  const nearby = [];
  for (const place of Array.isArray(places) ? places : []) {
    if (!place.id || !validSitePoint(place.location) || !(place.types || []).some(t => GOOGLE_HEALTH_TYPES.includes(t))) continue;
    if (!compatibleTypes(site.category, place.types)) continue;
    const distance = distanceM(site, place.location);
    if (distance > 250) continue;
    const name = place.displayName?.text || '';
    if (name) nearby.push({ name, distanceM: Math.round(distance), location: { latitude: Number(place.location.latitude), longitude: Number(place.location.longitude) }, category: place.types.find(t => GOOGLE_HEALTH_TYPES.includes(t)), businessStatus: place.businessStatus || 'UNKNOWN', openNow: typeof place.currentOpeningHours?.openNow === 'boolean' ? place.currentOpeningHours.openNow : null,
      phone: place.internationalPhoneNumber || null, website: place.websiteUri || null,
      address: place.formattedAddress || null,
      hours: (place.currentOpeningHours?.weekdayDescriptions || place.regularOpeningHours?.weekdayDescriptions || []).slice(0,7),
      accessibleEntrance: typeof place.accessibilityOptions?.wheelchairAccessibleEntrance === 'boolean' ? place.accessibilityOptions.wheelchairAccessibleEntrance : null });
    const pt = tokens(name);
    const score = Math.max(0, ...aliases.map(alias => {
      if (normalize(alias) === normalize(name)) return 1;
      const at = tokens(alias), common = [...at].filter(t => pt.has(t)).length;
      return common / Math.max(at.size, pt.size, 1);
    }));
    if (score < 0.7) continue;
    candidates.push({ place, score, distance });
  }
  candidates.sort((a,b) => b.score - a.score || a.distance - b.distance);
  const suggestions = nearby.sort((a,b) => a.distanceM - b.distanceM).slice(0,3);
  if (!candidates.length) return { status: 'not_matched', candidates: suggestions };
  if (candidates[1] && candidates[0].score - candidates[1].score < 0.1) return { status: 'ambiguous', candidates: suggestions };
  const { place, distance, score } = candidates[0];
  return { status: 'matched', placeId: place.id, distanceM: Math.round(distance), nameScore: score,
    location: { latitude: Number(place.location.latitude), longitude: Number(place.location.longitude) },
    businessStatus: place.businessStatus || 'UNKNOWN',
    openNow: typeof place.currentOpeningHours?.openNow === 'boolean' ? place.currentOpeningHours.openNow : null,
    phone: place.internationalPhoneNumber || null, website: place.websiteUri || null,
    address: place.formattedAddress || null,
    hours: (place.currentOpeningHours?.weekdayDescriptions || place.regularOpeningHours?.weekdayDescriptions || []).slice(0,7),
    accessibleEntrance: typeof place.accessibilityOptions?.wheelchairAccessibleEntrance === 'boolean' ? place.accessibilityOptions.wheelchairAccessibleEntrance : null };
}
export function googleSiteCheckLines(result) {
  if (!result || result.status === 'checking') return ['Google Maps: checking facility listing and hours…'];
  if (result.status !== 'matched') return [
    ...(result.candidates?.length ? [`Google Maps nearby listings · retrieved ${result.checkedAt || 'in this request'}`] : [`Google Maps: ${({not_configured:'server API key required',not_matched:'no nearby matching medical listing returned',ambiguous:'multiple nearby listings returned',unavailable:'provider request unavailable'})[result.status] || 'provider request unavailable'}`]),
    ...(result.candidates || []).flatMap(c => {
      const label = `Google Maps · ${c.name}`;
      const status = {OPERATIONAL:'listed operational',CLOSED_TEMPORARILY:'listed temporarily closed',CLOSED_PERMANENTLY:'listed permanently closed'}[c.businessStatus] || 'business status not supplied';
      return [`${label}: ${c.category} · ${c.distanceM} m from the mapped point · ${status}${c.businessStatus === 'OPERATIONAL' && typeof c.openNow === 'boolean' ? ` · Google Maps reports currently ${c.openNow ? 'open' : 'closed'} according to listed hours` : ''}`,
        ...(c.address ? [`${label} address: ${c.address}`] : []),
        ...(c.phone ? [`${label} contact: ${c.phone}`] : []),
        ...(c.website ? [`${label} website: ${c.website}`] : []),
        ...(c.hours || []).map(hours => `${label} hours: ${hours}`),
        ...(typeof c.accessibleEntrance === 'boolean' ? [`${label}: Google Maps reports wheelchair-accessible entrance ${c.accessibleEntrance ? 'yes' : 'no'}`] : [])];
    }), ...streetViewLines(result.streetView), 'Route button uses the original mapped point. Nearby listings are shown under their own names.'];
  const lines = [`Google Maps: facility listing corroborated · checked ${result.checkedAt}`];
  const status = {OPERATIONAL:'listed operational',CLOSED_TEMPORARILY:'listed temporarily closed',CLOSED_PERMANENTLY:'listed permanently closed'}[result.businessStatus] || 'business status unknown';
  lines.push(`Google Maps business status: ${status}`);
  if (result.businessStatus === 'OPERATIONAL' && typeof result.openNow === 'boolean') lines.push(`Google Maps opening hours: reports currently ${result.openNow ? 'open' : 'closed'} · checked ${result.checkedAt}`);
  if (result.openNow === null) lines.push('Google Maps: current opening hours unavailable');
  if (result.phone) lines.push(`Google Maps contact: ${result.phone}`);
  if (result.website) lines.push(`Google Maps website: ${result.website}`);
  if (result.address) lines.push(`Google Maps address: ${result.address}`);
  for (const hours of result.hours || []) lines.push(`Google Maps hours: ${hours}`);
  if (result.accessibleEntrance !== null && result.accessibleEntrance !== undefined) lines.push(`Google Maps: wheelchair-accessible entrance ${result.accessibleEntrance ? 'reported' : 'not reported as accessible'}`);
  lines.push(...streetViewLines(result.streetView));
  const routeMode = { car: 'driving', foot: 'walking', bike: 'cycling' }[result.route?.mode] || 'driving';
  if (result.route?.status === 'route_found') lines.push(`Google Maps: ${routeMode} route found from Directions A · ${Math.round(result.route.distanceMeters / 100) / 10} km${/^\d+(\.\d+)?s$/.test(result.route.duration || '') ? ` · ${Math.ceil(parseFloat(result.route.duration) / 60)} min` : ''} · road-network estimate`);
  else if (result.route?.status === 'no_route') lines.push(`Google Maps: no ${routeMode} route returned from Directions A`);
  else if (result.route?.status === 'unknown') lines.push('Google Maps: route check unavailable');
  else lines.push('Google Maps: route not checked — set an origin with Directions A');
  return lines;
}
function streetViewLines(view) {
  if (!view) return [];
  if (view.status === 'available') return [`Google Maps Street View: nearby outdoor imagery available · captured ${view.capturedAt || 'date unknown'} · ${view.distanceM} m from source point${view.copyright ? ` · ${view.copyright}` : ''}`];
  return [`Google Maps Street View: ${view.status === 'not_available' ? 'no nearby outdoor panorama returned' : 'metadata unavailable'}`];
}
export async function checkGoogleHealthSite(site, { fetchImpl = globalThis.fetch, signal } = {}) {
  const response = await fetchImpl('/api/google/health-site-check', { method: 'POST',
    headers: { 'Content-Type':'application/json' }, cache:'no-store', signal, body: JSON.stringify(site) });
  const result = await response.json();
  if (!response.ok) throw new Error('Google site check unavailable');
  return result;
}
