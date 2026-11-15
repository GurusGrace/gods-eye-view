/** Preserve source IDs; ID-less records need both coordinates and a name. */
export function healthSiteIdentity(layerId, properties = {}, point = properties) {
  const id = properties.osm_id || properties.id || properties.feature_id;
  if (id) return `${layerId}:${id}`;
  const latitude = point?.latitude ?? point?.lat;
  const longitude = point?.longitude ?? point?.lon;
  const name = String(properties.name || properties.name_en || properties.name_latin || '').normalize('NFKC').trim();
  if (!name || latitude == null || longitude == null || latitude === '' || longitude === '' ||
      !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) ||
      Math.abs(Number(latitude)) > 90 || Math.abs(Number(longitude)) > 180) return null;
  return `${layerId}:point:${Number(latitude).toFixed(6)},${Number(longitude).toFixed(6)}:${encodeURIComponent(name)}`;
}
