/** A shared non-3D view should not wait for an unused Google tileset. */
export function requestedStartupMap(hash = '', { cesiumToken = '' } = {}) {
  const params = new URLSearchParams(String(hash).replace(/^#/, ''));
  if (!params.get('lat') || !params.get('lon') ||
      !Number.isFinite(Number(params.get('lat'))) || !Number.isFinite(Number(params.get('lon'))) ||
      Math.abs(Number(params.get('lat'))) > 90 || Math.abs(Number(params.get('lon'))) > 180) return null;
  const map = params.get('map');
  if (map === 'osm' || map === 'esri-imagery' || map === 'caregap-earth' || map === 'photoreal') return map;
  if ((map === 'bing-aerial' || map === 'bing-labels') && String(cesiumToken).trim()) return map;
  return null;
}
