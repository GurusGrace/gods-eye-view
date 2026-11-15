/** Regional ADS-B navigation accuracy context. No individual aircraft output,
 * facility joins, inferred interference, route-safety or dispatch assessment. */
export function aggregateNavigationQuality(payload,{fetchedAt=Date.now()}={}){
  const sourceAt=Number(payload?.now);
  const observedAt=Number.isFinite(sourceAt)&&sourceAt>0?(sourceAt>1e12?sourceAt:sourceAt*1000):null;
  const stale=observedAt===null||fetchedAt-observedAt>120000||observedAt-fetchedAt>30000;
  const unique=new Map();
  for(const a of (Array.isArray(payload?.ac)?payload.ac:[])){
    if(typeof a.hex!=='string'||!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||Math.abs(a.lat)>90||Math.abs(a.lon)>180||a.alt_baro==='ground')continue;
    if(!Number.isFinite(a.seen_pos)||a.seen_pos<0||a.seen_pos>30)continue;
    const prior=unique.get(a.hex);if(!prior||a.seen_pos<prior.seen_pos)unique.set(a.hex,a);
  }
  const cells=new Map();
  for(const a of unique.values()){
    const west=Math.floor(a.lon*2)/2,south=Math.floor(a.lat*2)/2,key=`${west},${south}`;
    let c=cells.get(key);if(!c){c={west,south,samples:0,reported:0,low:0,unspecified:0};cells.set(key,c);}
    c.samples++;
    if(Number.isInteger(a.nac_p)&&a.nac_p>=1&&a.nac_p<=11){c.reported++;if(a.nac_p<=5)c.low++;}
    else c.unspecified++;
  }
  return {type:'FeatureCollection',source:'adsb.lol',license:'ODbL-1.0',fetched_at:new Date(fetchedAt).toISOString(),observed_at:observedAt===null?null:new Date(observedAt).toISOString(),stale,
    interpretation:'Aircraft-reported positioning accuracy only. Interference cause, receiver coverage, route safety and dispatch remain unknown. No detections is not evidence of absence.',
    features:[...cells.values()].map(c=>({type:'Feature',geometry:{type:'Polygon',coordinates:[[[c.west,c.south],[c.west+.5,c.south],[c.west+.5,c.south+.5],[c.west,c.south+.5],[c.west,c.south]]]},properties:{samples:c.samples,reported:c.reported,low_accuracy:c.low,unspecified:c.unspecified,state:stale?'stale':c.reported<3?'insufficient-samples':c.low>0?'low-accuracy-reported':'no-low-accuracy-reported',observed_at:observedAt===null?null:new Date(observedAt).toISOString()}}))};
}

export function navigationQualityProxy({fetchImpl=fetch}={}){
  const cache=new Map(),pending=new Map();
  const install=server=>{server.middlewares.use('/api/caregap/navigation-quality',async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    if(req.method!=='GET')return send(405,{error:'GET required'});
    const query=new URL(req.url||'/','http://localhost').searchParams;
    const lat=Number(query.get('lat')),lon=Number(query.get('lon'));
    if(!query.has('lat')||!query.has('lon')||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return send(400,{error:'Valid map latitude/longitude required'});
    const north=Math.round(lat*2)/2,east=Math.round(lon*2)/2,key=`${north},${east}`;
    try{
      let result=cache.get(key);
      if(!result||Date.now()-result.at>60000){
        if(!pending.has(key))pending.set(key,(async()=>{
          const response=await fetchImpl(`https://api.adsb.lol/v2/point/${north}/${east}/250`,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CareGap-navigation-context/1.0'}});
          if(!response.ok)throw Error(`Aircraft source unavailable (${response.status})`);
          const body=aggregateNavigationQuality(await response.json());
          const entry={at:Date.now(),body};cache.set(key,entry);
          if(cache.size>16)cache.delete(cache.keys().next().value);
          return entry;
        })().finally(()=>pending.delete(key)));
        result=await pending.get(key);
      }
      send(200,result.body);
    }catch{send(503,{error:'Navigation-quality source unavailable',coverage:'unknown',features:[]});}
  });};
  return {name:'caregap-navigation-quality',configureServer:install,configurePreviewServer:install};
}
