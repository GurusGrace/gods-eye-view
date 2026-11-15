/** Map the published CareGap summary schema to compact, explicitly modelled UI facts. */
export function caregapSummaryToTempleFacts(summary) {
  const counts = summary?.counts || {};
  const hazards = summary?.per_hazard || {};
  const quake = (summary?.quakes || [])
    .filter((event) => event && typeof event.place === 'string' && Number.isFinite(Number(event.time_utc ? Date.parse(event.time_utc) : NaN)))
    .sort((left, right) => Date.parse(right.time_utc) - Date.parse(left.time_utc))[0] || null;
  const numeric = (value) => value != null && Number.isFinite(Number(value))
    ? Number(value)
    : null;

  return Object.freeze({
    // The active app does not have a dedicated global gurdwara inventory layer.
    mappedGurdwaras: null,
    exposedFacilities: numeric(counts.facilities_exposed),
    catchmentPopulation: numeric(counts.catchment_pop_exposed),
    wildfireFacilities: numeric(hazards.wildfire?.facilities_exposed),
    stormFloodFacilities: numeric(hazards['GDACS storm/flood']?.facilities_exposed),
    earthquakeFacilities: numeric(hazards.earthquake?.facilities_exposed),
    generatedAt: typeof summary?.generated_at === 'string' ? summary.generated_at : null,
    facilityProfile: typeof summary?.inputs?.facility_profile === 'string'
      ? summary.inputs.facility_profile
      : null,
    earthquakesPast7Days: numeric(summary?.inputs?.quakes_m45_7d),
    firesRolling24h: numeric(summary?.inputs?.source_status?.fire_heat_filter?.kept) ??
      numeric(summary?.inputs?.fires_24h),
    gdacsFootprints: numeric(summary?.inputs?.gdacs_footprints),
    nhcStorms: numeric(summary?.inputs?.nhc_storms),
    usgsStatus: typeof summary?.inputs?.source_status?.usgs === 'string'
      ? summary.inputs.source_status.usgs : null,
    nhcStatus: typeof summary?.inputs?.source_status?.nhc === 'string'
      ? summary.inputs.source_status.nhc : null,
    firmsAsOf: typeof summary?.inputs?.source_status?.firms_at === 'string'
      ? summary.inputs.source_status.firms_at : null,
    gdacsAsOf: typeof summary?.inputs?.source_status?.footprints_mtime === 'string'
      ? summary.inputs.source_status.footprints_mtime : null,
    latestQuake: quake && typeof quake.place === 'string'
      ? `${quake.place} · M${Number(quake.mag).toFixed(1)} · ${quake.time_utc || 'time unknown'} · ${numeric(quake.facilities) ?? 'unknown'} modeled nearby facilities`
      : null,
    caveat: summary?.label
      ? `${summary.label} Facility operation, damage, capacity and route safety remain unknown.`
      : 'Exposure estimates; facility operation, damage, capacity and route safety remain unknown.',
  });
}
