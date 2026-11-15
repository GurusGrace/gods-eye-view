import test from 'node:test';
import assert from 'node:assert/strict';
import { matchGoogleHealthSite, googleSiteCheckLines, validSitePoint } from './googleSiteCheck.js';
import { installHealthSiteCheck } from '../../server/providers/places/health-site.js';
import { Readable } from 'node:stream';
const site={name:'Pokhara Sunrise Hospital',latitude:28.2,longitude:84,category:'hospital'};
const place={id:'real-place',displayName:{text:site.name},location:{latitude:28.2001,longitude:84},types:['hospital'],businessStatus:'OPERATIONAL',currentOpeningHours:{openNow:false}};

test('Google corroboration requires close coordinates, distinctive name, compatible type and unambiguous identity',()=>{
  assert.equal(matchGoogleHealthSite(site,[place]).status,'matched');
  assert.equal(matchGoogleHealthSite(site,[{...place,displayName:{text:'Other Hospital'}}]).status,'not_matched');
  assert.equal(matchGoogleHealthSite(site,[{...place,location:{latitude:30,longitude:84}}]).status,'not_matched');
  assert.equal(matchGoogleHealthSite(site,[{...place,types:['pharmacy']}]).status,'not_matched');
  assert.equal(matchGoogleHealthSite(site,[place,{...place,id:'duplicate'}]).status,'ambiguous');
  assert.equal(matchGoogleHealthSite({...site,name:'Hospital'},[{...place,displayName:{text:'Hospital'}}]).status,'not_matched');
  assert.equal(validSitePoint({latitude:null,longitude:84}),false);
});

test('closed now differs from permanently closed, absent hours and physical verification',()=>{
  const result={...matchGoogleHealthSite(site,[place]),checkedAt:'2026-10-13T20:00:00Z',route:{status:'not_requested'}};
  assert.ok(googleSiteCheckLines(result).some(s=>s.includes('reports currently closed')));
  assert.ok(googleSiteCheckLines({...result,businessStatus:'CLOSED_PERMANENTLY',openNow:true}).some(s=>s.includes('listed permanently closed')));
  assert.ok(!googleSiteCheckLines({...result,businessStatus:'CLOSED_PERMANENTLY',openNow:true}).some(s=>s.includes('open now')));
  assert.ok(googleSiteCheckLines({...result,openNow:null}).some(s=>s.includes('current opening hours unavailable')));
  assert.ok(!googleSiteCheckLines(result).some(s=>s.includes('not independently confirmed')));
  assert.ok(googleSiteCheckLines({...result,openNow:true}).some(s=>s.includes('reports currently open')));
});

function invoke(options, body=site) {
  let handler;
  installHealthSiteCheck({use(path,fn){assert.equal(path,'/api/google/health-site-check');handler=fn;}},options);
  return new Promise((resolve,reject)=>{
    const req=Readable.from([JSON.stringify(body)]);req.method='POST';req.url='/';req.headers={host:'localhost:4173'};req.socket={remoteAddress:'127.0.0.1'};
    const headers={};const res={statusCode:200,setHeader(k,v){headers[k]=v;},end(b){resolve({statusCode:this.statusCode,headers,body:JSON.parse(b)});}};
    Promise.resolve(handler(req,res)).catch(reject);
  });
}
test('missing server key is an honest unavailable capability and performs no paid request',async()=>{
  const r=await invoke({resolveApiKey:()=>'',rateLimiter:()=>null,fetchImpl:()=>assert.fail('no key')});
  assert.equal(r.body.status,'not_configured');assert.equal(r.headers['Cache-Control'],'no-store');
});
test('matched facility requests hours and routes to the actual Google place ID',async()=>{
  const calls=[];
  const r=await invoke({resolveApiKey:()=> 'server-secret',rateLimiter:()=>null,fetchImpl:async(url,init)=>{
    calls.push({url,init});return {ok:true,json:async()=>url.includes('places.googleapis')?{places:[place]}:{routes:[{distanceMeters:1400,duration:'120s'}]}};
  }},{...site,origin:{latitude:28.21,longitude:84}});
  assert.equal(calls.length,3);
  assert.match(calls[0].init.headers['X-Goog-FieldMask'],/businessStatus/);
  assert.match(calls[0].init.headers['X-Goog-FieldMask'],/currentOpeningHours.openNow/);
  assert.deepEqual(JSON.parse(calls[2].init.body).destination,{placeId:'real-place'});
  assert.equal(r.body.openNow,false);assert.equal(r.body.route.status,'route_found');
  assert.ok(!JSON.stringify(r.body).includes('server-secret'));
});
test('uncertain match never routes, provider failure never becomes closed, missing route stays separate',async()=>{
  let calls=0;
  const base={resolveApiKey:()=> 'test',rateLimiter:()=>null};
  const a=await invoke({...base,fetchImpl:async()=>{calls++;return {ok:true,json:async()=>({places:[{...place,displayName:{text:'Wrong Hospital'}}]})};}},{...site,origin:{latitude:28.21,longitude:84}});
  assert.equal(a.body.status,'not_matched');assert.equal(calls,2);
  const b=await invoke({...base,fetchImpl:async()=>({ok:false,status:403})});
  assert.equal(b.body.status,'unavailable');assert.equal(b.body.openNow,undefined);
  const c=await invoke({...base,fetchImpl:async url=>({ok:true,json:async()=>url.includes('places.googleapis')?{places:[place]}:{routes:[]}})},{...site,origin:{latitude:28.21,longitude:84}});
  assert.equal(c.body.route.status,'no_route');assert.equal(c.body.status,'matched');
});
test('invalid geometry and request quota refusal stop before Google',async()=>{
  const base={resolveApiKey:()=> 'test',rateLimiter:()=>()=>false,fetchImpl:()=>assert.fail('must not call Google')};
  assert.equal((await invoke(base,{...site,latitude:91})).statusCode,400);
  assert.equal((await invoke(base,{...site,mode:'truck'})).statusCode,400);
  assert.equal((await invoke(base)).statusCode,429);
});

test('nearby alternative names stay candidates without borrowing opening status or routing',()=>{
  const result = matchGoogleHealthSite(site,[{...place,displayName:{text:'Sunrise Medical Centre'},currentOpeningHours:{openNow:true,weekdayDescriptions:['Monday: 09:00–17:00']},internationalPhoneNumber:'+977 61-560004',accessibilityOptions:{wheelchairAccessibleEntrance:true}}]);
  assert.equal(result.status,'not_matched');
  assert.equal(result.candidates.length,1);
  assert.equal(result.openNow,undefined);
  assert.equal(result.placeId,undefined);
  assert.equal(result.candidates[0].openNow,true);
  assert.ok(googleSiteCheckLines({...result,checkedAt:'2026-10-14T06:00:00Z'}).some(line=>line.includes('Sunrise Medical Centre') && line.includes('reports currently open')));
  assert.ok(!googleSiteCheckLines(result).some(line=>line.includes('identity unconfirmed')));
  assert.ok(!googleSiteCheckLines(result).some(line=>line.includes(site.name) && line.includes('reports currently open')));
  assert.ok(googleSiteCheckLines(result).some(line=>line.includes('Sunrise Medical Centre contact: +977 61-560004')));
  assert.ok(googleSiteCheckLines(result).some(line=>line.includes('Sunrise Medical Centre hours: Monday: 09:00–17:00')));
  assert.ok(googleSiteCheckLines(result).some(line=>line.includes('Sunrise Medical Centre') && line.includes('entrance yes')));
  assert.equal(matchGoogleHealthSite({...site,category:'dental_clinic'},[place]).candidates.length,0);
});

test('medical filtering, concurrent metadata, and travel-mode routing are preserved',async()=>{
  let releasePlaces;
  let metadataStarted = false;
  const placesReady = new Promise(resolve => { releasePlaces=resolve; });
  const calls=[];
  const pending=invoke({resolveApiKey:()=> 'test',rateLimiter:()=>null,fetchImpl:async(url,init)=>{
    calls.push({url,init});
    if(url.includes('places.googleapis')) {
      await placesReady;
      assert.equal(metadataStarted,true);
      return {ok:true,json:async()=>({places:[place]})};
    }
    if(url.includes('streetview')) {metadataStarted=true;releasePlaces();return {ok:true,json:async()=>({status:'ZERO_RESULTS'})};}
    return {ok:true,json:async()=>({routes:[{distanceMeters:700,duration:'600s'}]})};
  }},{...site,mode:'foot',origin:{latitude:28.21,longitude:84}});
  const result=await pending;
  assert.ok(JSON.parse(calls[0].init.body).includedTypes.includes('hospital'));
  const route=JSON.parse(calls.find(c=>c.url.includes('computeRoutes')).init.body);
  assert.equal(route.travelMode,'WALK');assert.equal(route.routingPreference,undefined);
  assert.equal(result.body.route.mode,'foot');
  assert.ok(googleSiteCheckLines(result.body).some(line=>line.includes('walking route') && line.includes('10 min')));
});

test('Street View availability retains historical capture date and never claims the clinic is visible',async()=>{
  const r=await invoke({resolveApiKey:()=> 'test',rateLimiter:()=>null,fetchImpl:async url=>({ok:true,json:async()=>url.includes('places.googleapis') ? {places:[place]} : {status:'OK',date:'2018-05',location:{lat:28.2,lng:84},copyright:'Google'}})});
  assert.equal(r.body.streetView.capturedAt,'2018-05');
  assert.equal(r.body.streetView.status,'available');
  assert.ok(googleSiteCheckLines(r.body).some(s=>s.includes('captured 2018-05')));
  assert.ok(googleSiteCheckLines(r.body).some(s=>s.includes('Google Maps Street View: nearby outdoor imagery available')));
});
