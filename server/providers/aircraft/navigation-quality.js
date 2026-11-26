/** Regional ADS-B navigation accuracy context. No individual aircraft output,
 * facility joins, inferred interference, route-safety or dispatch assessment. */
export function aggregateNavigationQuality(payload,{fetchedAt=Date.now(),cell=0.5,bbox=null,source='adsb.lol'}={}){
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
    if(bbox&&(a.lon<bbox[0]||a.lon>bbox[2]||a.lat<bbox[1]||a.lat>bbox[3]))continue;
    const west=Math.floor(a.lon/cell)*cell,south=Math.floor(a.lat/cell)*cell,key=`${west},${south}`;
    let c=cells.get(key);if(!c){c={west,south,samples:0,reported:0,low:0,unspecified:0,adsb:0,lost:0};cells.set(key,c);}
    c.samples++;
    if(Number.isInteger(a.nac_p)&&a.nac_p>=1&&a.nac_p<=11){c.reported++;if(a.nac_p<=5)c.low++;}
    else c.unspecified++;
    // Integrity loss: an ADS-B (not MLAT) position broadcast with NIC 0 and
    // NACp 0 - what GNSS loss (jamming/spoofing) looks like, but also an
    // avionics fault. Counted separately; never folded into low_accuracy.
    if(typeof a.type==='string'&&a.type.startsWith('adsb')){c.adsb++;if(a.nic===0&&a.nac_p===0)c.lost++;}
  }
  return {type:'FeatureCollection',source,cell_deg:cell,license:'ODbL-1.0',fetched_at:new Date(fetchedAt).toISOString(),observed_at:observedAt===null?null:new Date(observedAt).toISOString(),stale,
    interpretation:'Aircraft-reported positioning accuracy only. Interference cause, receiver coverage, route safety and dispatch remain unknown. No detections is not evidence of absence.',
    features:[...cells.values()].map(c=>({type:'Feature',geometry:{type:'Polygon',coordinates:[[[c.west,c.south],[c.west+cell,c.south],[c.west+cell,c.south+cell],[c.west,c.south+cell],[c.west,c.south]]]},properties:{samples:c.samples,reported:c.reported,low_accuracy:c.low,unspecified:c.unspecified,adsb_samples:c.adsb,integrity_lost:c.lost,state:stale?'stale':(c.lost>=2&&c.lost>=0.1*c.adsb)?'integrity-loss-reported':c.reported<3?'insufficient-samples':c.low>0?'low-accuracy-reported':'no-low-accuracy-reported',observed_at:observedAt===null?null:new Date(observedAt).toISOString()}}))};
}

/* Worldwide mode (?scope=world). adsb.lol only answers 250 nm circles, so
 * the server sweeps anchor points politely (one request every SWEEP_GAP_MS)
 * over every 6-degree bin that currently has aircraft in the OpenSky feed
 * (plus the global military list), keeps each anchor's last answer, and
 * serves the union aggregated into 1-degree (or 0.5-degree inside a bbox)
 * cells. Cells carry their own observed time; anchors older than
 * WORLD_MAX_AGE_MS drop out. The sweep stops when nobody has asked for 10
 * minutes, so it never runs in the background for nothing. */
/* Two open readsb-style feeds answer the same 250 nm point query and both
 * carry NACp: adsb.lol (ODbL) and adsb.fi open data. The sweep alternates
 * between them and leaves one alone for a while when it answers 429. */
const POINT_SOURCES=[
  {name:'adsb.lol',url:(la,lo)=>`https://api.adsb.lol/v2/point/${la}/${lo}/250`},
  {name:'adsb.fi',url:(la,lo)=>`https://opendata.adsb.fi/api/v2/lat/${la}/lon/${lo}/dist/250`}
];
const SWEEP_GAP_MS=1500,WORLD_MAX_AGE_MS=12*60000,WORLD_IDLE_MS=10*60000,BIN=6;
/* Regions with widely reported GNSS interference (Baltic / Kaliningrad,
 * Eastern Europe, Black Sea, Eastern Mediterranean, Levant, Iraq, Gulf,
 * Caucasus). These are only sampling points so each sweep cycle reads them
 * first; every cell state still comes from real adsb.lol NACp reports. */
export const PRIORITY_ANCHORS=[
  {lat:55,lon:20,tag:'Baltic / Kaliningrad'},{lat:59.5,lon:25,tag:'Gulf of Finland'},{lat:57,lon:24,tag:'Baltic states'},
  {lat:53,lon:24,tag:'Poland / Belarus border'},{lat:61,lon:29,tag:'Eastern Finland'},{lat:69,lon:28,tag:'Finnmark'},
  {lat:44,lon:34,tag:'Black Sea / Crimea'},{lat:46,lon:29,tag:'Moldova / Romania'},{lat:50,lon:33,tag:'Ukraine'},
  {lat:34.5,lon:33,tag:'Cyprus / E. Mediterranean'},{lat:32.5,lon:35.5,tag:'Levant'},{lat:36,lon:39,tag:'Syria / SE Turkey'},
  {lat:33,lon:44,tag:'Iraq'},{lat:27,lon:51,tag:'Persian Gulf'},{lat:29.5,lon:48,tag:'Kuwait / N. Gulf'},
  {lat:40.5,lon:45,tag:'Caucasus'},{lat:30,lon:31.5,tag:'Egypt / Sinai'},{lat:15,lon:43,tag:'Red Sea / Yemen'},
  {lat:31,lon:73,tag:'India / Pakistan border'},{lat:38,lon:126.5,tag:'Korean peninsula'}
];
export function worldAnchors(states){
  const bins=new Map();
  for(const s of Array.isArray(states)?states:[]){
    const lon=Number(s?.[5]),lat=Number(s?.[6]);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||s?.[8]===true)continue;
    const key=`${Math.floor(lat/BIN)},${Math.floor(lon/BIN)}`;bins.set(key,(bins.get(key)||0)+1);
  }
  const out=[];
  for(const [key,n] of bins){if(n<2)continue;const [r,c]=key.split(',').map(Number);
    out.push({lat:Math.max(-85,Math.min(85,r*BIN+BIN/2)),lon:c*BIN+BIN/2,n});}
  out.sort((a,b)=>b.n-a.n);
  // Priority regions first; drop density anchors within 3 degrees of one (already covered by its 250 nm circle).
  const pri=PRIORITY_ANCHORS.map(p=>({...p,n:0,priority:true}));
  return [...pri,...out.filter(a=>!pri.some(p=>Math.abs(p.lat-a.lat)<3&&Math.abs(p.lon-a.lon)<3))];
}
function worldSweeper({fetchImpl,flightsUrl}){
  const anchors=new Map();// key -> {at, ac, now}
  let queue=[],running=false,lastAsk=0,cycleStart=0,cycleSize=0,lastError=null,mil={at:0,ac:[],now:0},turn=0;
  const coolUntil=new Map();const bySource={};
  const ua={'User-Agent':'CareGap-navigation-context/1.0'};
  async function plan(){
    let states=[];
    try{const r=await fetchImpl(flightsUrl(),{signal:AbortSignal.timeout(45000)});if(r.ok)states=(await r.json())?.states||[];else lastError='flights feed '+r.status;}catch(e){lastError='flights feed: '+e.message;}
    const list=worldAnchors(states);
    queue=list.map(a=>a);cycleStart=Date.now();cycleSize=list.length;
    try{const r=await fetchImpl('https://api.adsb.lol/v2/mil',{signal:AbortSignal.timeout(12000),headers:ua});if(r.ok){const j=await r.json();mil={at:Date.now(),ac:j.ac||[],now:j.now};}}catch{/* optional */}
  }
  async function loop(){
    if(running)return;running=true;
    try{
      while(Date.now()-lastAsk<WORLD_IDLE_MS){
        if(!queue.length){await plan();if(!queue.length){await new Promise(r=>setTimeout(r,30000));continue;}}
        const a=queue.shift();
        const lat=a.lat.toFixed(1),lon=a.lon.toFixed(1);
        const now0=Date.now();
        const ready=POINT_SOURCES.filter(x=>(coolUntil.get(x.name)||0)<=now0);
        if(!ready.length){queue.unshift(a);await new Promise(res=>setTimeout(res,Math.max(2000,Math.min(...POINT_SOURCES.map(x=>coolUntil.get(x.name)))-now0)));continue;}
        const src=ready[turn++%ready.length];
        try{
          const r=await fetchImpl(src.url(lat,lon),{signal:AbortSignal.timeout(12000),headers:ua});
          if(r.ok){const j=await r.json();anchors.set(`${lat},${lon}`,{at:Date.now(),ac:j.ac||j.aircraft||[],now:j.now,source:src.name});bySource[src.name]=(bySource[src.name]||0)+1;lastError=null;}
          else{lastError=`${src.name} ${r.status}`;if(r.status===429||r.status>=500){coolUntil.set(src.name,Date.now()+60000);queue.unshift(a);}}
        }catch(e){lastError=`${src.name}: ${e.message}`;}
        await new Promise(res=>setTimeout(res,SWEEP_GAP_MS));
      }
    }finally{running=false;}
  }
  function snapshot({cell,bbox}){
    lastAsk=Date.now();loop();
    const now=Date.now(),seen=new Map();let newest=0,oldest=Infinity,used=0;
    const add=(list,ent)=>{for(const x of list){if(typeof x?.hex!=='string')continue;const p=seen.get(x.hex);
      const age=(now-ent.at)/1000+(Number(x.seen_pos)||0);if(!p||age<p._age)seen.set(x.hex,{...x,_age:age,seen_pos:Math.min(Number(x.seen_pos)||0,30)});}};
    for(const ent of anchors.values()){if(now-ent.at>WORLD_MAX_AGE_MS)continue;used++;newest=Math.max(newest,ent.at);oldest=Math.min(oldest,ent.at);add(ent.ac,ent);}
    if(now-mil.at<WORLD_MAX_AGE_MS)add(mil.ac,mil);
    const body=aggregateNavigationQuality({now:(newest||now)/1000,ac:[...seen.values()]},{fetchedAt:now,cell,bbox,source:'adsb.lol + adsb.fi (worldwide sweep)'});
    // A rolling sweep: the newest anchor sets "observed", the oldest is reported too.
    body.stale=used===0;
    body.sweep={anchors_answered:used,anchors_planned:cycleSize,queue:queue.length,cycle_started:cycleStart?new Date(cycleStart).toISOString():null,
      oldest_anchor:Number.isFinite(oldest)?new Date(oldest).toISOString():null,gap_ms:SWEEP_GAP_MS,last_error:lastError,aircraft:seen.size,answers_by_source:{...bySource},priority_regions:PRIORITY_ANCHORS.map(p=>p.tag)};
    body.license='adsb.lol ODbL-1.0; adsb.fi open data';
    body.coverage='Only where adsb.lol / adsb.fi volunteer receivers hear aircraft; oceans and remote areas are largely unknown.';
    if(used===0)for(const f of body.features)f.properties.state='insufficient-samples';
    return body;
  }
  return {snapshot};
}

export function navigationQualityProxy({fetchImpl=fetch,flightsUrl=null}={}){
  const cache=new Map(),pending=new Map();
  let port=4173,world=null;
  const getWorld=()=>world||(world=worldSweeper({fetchImpl,flightsUrl:flightsUrl||(()=>`http://127.0.0.1:${port}/api/flights`)}));
  const install=server=>{server.middlewares.use('/api/caregap/navigation-quality',async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    if(req.method!=='GET')return send(405,{error:'GET required'});
    const query=new URL(req.url||'/','http://localhost').searchParams;
    if(query.get('scope')==='world'){
      try{port=server.config?.server?.port||port;}catch{/* default */}
      const res=query.get('res')==='0.5'?0.5:1;
      const bb=(query.get('bbox')||'').split(',').map(Number);
      const bbox=bb.length===4&&bb.every(Number.isFinite)?bb:null;
      try{return send(200,getWorld().snapshot({cell:bbox?res:1,bbox}));}
      catch{return send(503,{error:'Navigation-quality source unavailable',coverage:'unknown',features:[]});}
    }
    const lat=Number(query.get('lat')),lon=Number(query.get('lon'));
    if(!query.has('lat')||!query.has('lon')||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return send(400,{error:'Valid map latitude/longitude required'});
    const north=Math.round(lat*2)/2,east=Math.round(lon*2)/2,key=`${north},${east}`;
    try{
      let result=cache.get(key);
      if(!result||Date.now()-result.at>60000){
        if(!pending.has(key))pending.set(key,(async()=>{
          let body=null,status=0;
          for(const src of POINT_SOURCES){
            const response=await fetchImpl(src.url(north,east),{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CareGap-navigation-context/1.0'}}).catch(()=>null);
            status=response?.status||0;
            if(!response?.ok)continue;
            const j=await response.json();
            body=aggregateNavigationQuality({now:j.now,ac:j.ac||j.aircraft||[]},{source:src.name});break;
          }
          if(!body)throw Error(`Aircraft source unavailable (${status})`);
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
