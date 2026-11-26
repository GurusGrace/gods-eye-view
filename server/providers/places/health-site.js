import { admitSameSite } from '../common/same-site.js';
import { clientKey } from '../common/rate-limit.js';
import { haversineKm } from '../common/geo.js';
import { validSitePoint, matchGoogleHealthSite, GOOGLE_HEALTH_TYPES, GOOGLE_ROUTE_MODES } from '../../../src/caregap/googleSiteCheck.js';

export function installHealthSiteCheck(middlewares, { resolveApiKey, fetchImpl, rateLimiter }) {
  middlewares.use('/api/google/health-site-check', async (req, res) => {
    if (admitSameSite(req,res)) return;
    const send = (status, body) => { res.statusCode=status; res.setHeader('Content-Type','application/json'); res.setHeader('Cache-Control','no-store'); res.end(JSON.stringify(body)); };
    if (req.method !== 'POST') return send(405,{status:'unavailable',error:'Method not allowed'});
    let site;
    try {
      let body='';
      for await (const chunk of req) { body+=chunk; if (Buffer.byteLength(body)>4096) return send(413,{status:'unavailable',error:'Request too large'}); }
      site=JSON.parse(body);
      if (!validSitePoint(site) || typeof site.name !== 'string' || !site.name.trim() || site.name.length>160 ||
          (site.aliases && (!Array.isArray(site.aliases) || site.aliases.length>4 || site.aliases.some(n=>typeof n!=='string' || n.length>160))) ||
          (site.origin && !validSitePoint(site.origin)) ||
          (site.mode !== undefined && !Object.hasOwn(GOOGLE_ROUTE_MODES, site.mode))) return send(400,{status:'unavailable',error:'Invalid site, origin or travel mode'});
    } catch { return send(400,{status:'unavailable',error:'Invalid JSON'}); }
    const key=resolveApiKey();
    if (!key) return send(200,{status:'not_configured',route:{status:'not_requested'}});
    const limiter=rateLimiter();
    if (limiter && !limiter(clientKey(req))) return send(429,{status:'unavailable',error:'Rate limit exceeded'});
    const headers={'Content-Type':'application/json','X-Goog-Api-Key':key};
    let imagery = Promise.resolve({status:'unknown'});
    try {
      const placesRequest=fetchImpl('https://places.googleapis.com/v1/places:searchNearby',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{...headers,'X-Goog-FieldMask':'places.id,places.displayName,places.location,places.types,places.businessStatus,places.currentOpeningHours.openNow,places.currentOpeningHours.weekdayDescriptions,places.regularOpeningHours.weekdayDescriptions,places.internationalPhoneNumber,places.websiteUri,places.formattedAddress,places.accessibilityOptions'},
        body:JSON.stringify({maxResultCount:20,includedTypes:GOOGLE_HEALTH_TYPES,rankPreference:'DISTANCE',locationRestriction:{circle:{center:{latitude:Number(site.latitude),longitude:Number(site.longitude)},radius:500}}}),
      });
      imagery = (async () => {
        try {
          const params=new URLSearchParams({location:`${Number(site.latitude)},${Number(site.longitude)}`,radius:'50',source:'outdoor',key});
          const metadata=await fetchImpl(`https://maps.googleapis.com/maps/api/streetview/metadata?${params}`,{redirect:'error',signal:AbortSignal.timeout(8000)});
          const data=metadata.ok ? await metadata.json() : {};
          const distance=Number.isFinite(data.location?.lat) && Number.isFinite(data.location?.lng) ? haversineKm(Number(site.latitude),Number(site.longitude),data.location.lat,data.location.lng)*1000 : Infinity;
          if (data.status==='OK' && distance<=50) return {status:'available',capturedAt:data.date || null,distanceM:Math.round(distance),copyright:data.copyright || null};
          if (data.status==='ZERO_RESULTS' || data.status==='NOT_FOUND' || (data.status==='OK' && distance>50)) return {status:'not_available'};
        } catch { /* independent imagery failure */ }
        return {status:'unknown'};
      })();
      const response=await placesRequest;
      if (!response.ok) return send(200,{status:'unavailable',providerStatus:response.status,streetView:await imagery});
      const result=matchGoogleHealthSite(site,(await response.json()).places);
      result.checkedAt=new Date().toISOString();
      result.source='Google Maps';
      result.route={status:'not_requested'};
      if (result.status==='matched' && site.origin) {
        try {
          const routeResponse=await fetchImpl('https://routes.googleapis.com/directions/v2:computeRoutes',{
            method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
            headers:{...headers,'X-Goog-FieldMask':'routes.distanceMeters,routes.duration'},
            body:JSON.stringify({origin:{location:{latLng:{latitude:Number(site.origin.latitude),longitude:Number(site.origin.longitude)}}},destination:{placeId:result.placeId},travelMode:GOOGLE_ROUTE_MODES[site.mode || 'car'],...(site.mode === undefined || site.mode === 'car' ? {routingPreference:'TRAFFIC_UNAWARE'} : {})}),
          });
          const routes=routeResponse.ok ? (await routeResponse.json()).routes : null;
          const route=routes?.[0];
          result.route=routeResponse.ok ? (Number.isFinite(route?.distanceMeters) && typeof route?.duration==='string' ? {status:'route_found',distanceMeters:route.distanceMeters,duration:route.duration} : {status:'no_route'}) : {status:'unknown',providerStatus:routeResponse.status};
        } catch { result.route={status:'unknown'}; }
      }
      result.route.mode=site.mode || 'car';
      result.streetView=await imagery;
      send(200,result);
    } catch { send(200,{status:'unavailable',checkedAt:new Date().toISOString(),streetView:await imagery}); }
  });
}
