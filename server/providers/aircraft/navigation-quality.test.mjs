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
