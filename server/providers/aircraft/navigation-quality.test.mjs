import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateNavigationQuality,navigationQualityProxy} from './navigation-quality.js';
const now=1_800_000_000_000;
const row=(hex,nac_p,extra={})=>({hex,nac_p,lat:40.1,lon:-100.1,seen_pos:1,...extra});
test('missing and zero accuracy reports remain unspecified, never inferred interference',()=>{
 const d=aggregateNavigationQuality({now:now/1000,ac:[row('a',0),row('b',null),row('c',undefined)]},{fetchedAt:now});
 assert.equal(d.features[0].properties.state,'insufficient-samples');
 assert.equal(d.features[0].properties.low_accuracy,0);
 assert.equal(d.features[0].properties.unspecified,3);
 assert.ok(!JSON.stringify(d).includes('"hex"'));
});
test('deduplicates aircraft, rejects stale positions and preserves negative grid geography',()=>{
 const d=aggregateNavigationQuality({now:now/1000,ac:[row('a',3),row('a',9,{seen_pos:0}),row('b',4),row('c',10),row('d',1,{seen_pos:31}),row('e',1,{alt_baro:'ground'})]},{fetchedAt:now});
 const p=d.features[0].properties;
 assert.equal(p.samples,3);assert.equal(p.low_accuracy,1);assert.equal(p.state,'low-accuracy-reported');
 assert.deepEqual(d.features[0].geometry.coordinates[0][0],[-100.5,40]);
 assert.equal(d.license,'ODbL-1.0');assert.equal(d.stale,false);
});
test('ADS-B integrity loss (NIC 0 and NACp 0) is its own state; MLAT and single cases are not',()=>{
 const z=(hex,extra={})=>row(hex,0,{nic:0,type:'adsb_icao',...extra});
 const d=aggregateNavigationQuality({now:now/1000,ac:[z('a'),z('b'),row('c',9,{nic:8,type:'adsb_icao'}),z('m',{type:'mlat'})]},{fetchedAt:now});
 const p=d.features[0].properties;
 assert.equal(p.integrity_lost,2);assert.equal(p.adsb_samples,3);assert.equal(p.state,'integrity-loss-reported');assert.equal(p.low_accuracy,0);
 const one=aggregateNavigationQuality({now:now/1000,ac:[z('a'),row('c',9,{nic:8,type:'adsb_icao'})]},{fetchedAt:now});
 assert.notEqual(one.features[0].properties.state,'integrity-loss-reported');
});
test('stale and absent source time never masquerade as current',()=>{
 for(const sourceTime of [undefined,(now-180000)/1000]){
 const d=aggregateNavigationQuality({now:sourceTime,ac:[row('a',1)]},{fetchedAt:now});
 assert.equal(d.stale,true);assert.equal(d.features[0].properties.state,'stale');
 }
 assert.equal(aggregateNavigationQuality({now:now/1000,ac:[]},{fetchedAt:now}).features.length,0);
});
test('regional proxy validates inputs and reuses its bounded source cache',async()=>{
 let handler,calls=0;
 const plugin=navigationQualityProxy({fetchImpl:async url=>{calls++;assert.match(url,/^https:\/\/api\.adsb\.lol\/v2\/point\//);return{ok:true,json:async()=>({now:Date.now()/1000,ac:[]})};}});
 const connectApp=()=>{};
 const hookResult=plugin.configureServer({middlewares:{use(_path,fn){handler=fn;return connectApp;}}});
 assert.equal(hookResult,undefined,'Vite must not invoke the Connect app as a post-start callback');
 const run=async url=>{let status,body;await handler({url,method:'GET'},{writeHead(s){status=s;},end(b){body=JSON.parse(b);}});return{status,body};};
 assert.equal((await run('/?lat=bad&lon=1')).status,400);assert.equal(calls,0);
 assert.equal((await run('/?lat=40&lon=-100')).status,200);
 await run('/?lat=40&lon=-100');assert.equal(calls,1);
});
test('world anchors come from occupied 6-degree bins and skip grounded aircraft',async()=>{
 const {worldAnchors}=await import('./navigation-quality.js');
 const st=(lon,lat,ground=false)=>['x','',null,0,0,lon,lat,1000,ground];
 const all=worldAnchors([st(-47.9,-15.8),st(-47.5,-15.6),st(-0.1,51.5),st(10,10,true),st(10.2,10.1,true)]);
 assert.ok(all[0].priority,'known GNSS-interference regions are swept first');
 const a=all.filter(x=>!x.priority);
 assert.equal(a.length,1);assert.deepEqual([a[0].lat,a[0].lon],[-15,-45]);
});
test('world scope aggregates swept anchors into 1-degree cells without a lat/lon',async()=>{
 let handler;const urls=[];
 const plugin=navigationQualityProxy({flightsUrl:()=>'http://local/api/flights',fetchImpl:async url=>{urls.push(url);
  if(url.includes('/api/flights'))return{ok:true,json:async()=>({states:[['a','',null,0,0,74.8,31.6,1000,false],['b','',null,0,0,74.9,31.7,1000,false]]})};
  return{ok:true,json:async()=>({now:Date.now(),ac:[{hex:'h1',lat:31.6,lon:74.8,nac_p:3,seen_pos:1},{hex:'h2',lat:31.7,lon:74.9,nac_p:9,seen_pos:1},{hex:'h3',lat:31.65,lon:74.85,nac_p:10,seen_pos:1}]})};}});
 plugin.configureServer({config:{server:{port:4173}},middlewares:{use(_p,fn){handler=fn;}}});
 const run=async url=>{let status,body;await handler({url,method:'GET'},{writeHead(s){status=s;},end(b){body=JSON.parse(b);}});return{status,body};};
 const first=await run('/?scope=world');assert.equal(first.status,200);assert.equal(first.body.cell_deg,1);
 for(let i=0;i<40&&!urls.some(u=>u.includes('/v2/point/'));i++)await new Promise(r=>setTimeout(r,25));
 await new Promise(r=>setTimeout(r,50));
 const d=(await run('/?scope=world')).body;
 assert.equal(d.features.length,1);assert.equal(d.features[0].properties.state,'low-accuracy-reported');
 assert.deepEqual(d.features[0].geometry.coordinates[0][0],[74,31]);
 assert.ok(!JSON.stringify(d).includes('"hex"'));
 process.exit(0);
});
