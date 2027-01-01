import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRealtime,FEED_KEYS} from '../web/realtime.js';
import {createWorker} from '../worker/index.js';

const feed=t=>({ok:true,fetchedAt:t,data:{header:{timestamp:t},entity:[]}});
const payload=(t=100)=>({fetchedAt:t,feeds:Object.fromEntries(FEED_KEYS.map(k=>[k,feed(t)]))});
const base='https://my-worker.test';
const failed={ok:false,data:null};

test('direct success never downloads the backup',async()=>{
  const urls=[];
  const state=await loadRealtime({base,fetchJson:async url=>{urls.push(url);return payload();}});
  assert.deepEqual(urls,[base+'/api/state']);assert.equal(state.counts.live,5);
});
test('network/HTTP failure falls back to all five snapshot feeds',async()=>{
  const state=await loadRealtime({base,fetchJson:async url=>{if(url.startsWith('https'))throw Error('HTTP 502');return payload();}});
  assert.equal(state.counts.snapshot,5);assert.equal(state.feeds.cer_positions.data.header.timestamp,100);
});
test('partial upstream failure mixes live and snapshot per feed',async()=>{
  const live=payload(200);live.feeds.ld_positions=failed;delete live.feeds.alerts;
  const state=await loadRealtime({base,fetchJson:async url=>url.startsWith('https')?live:payload()});
  assert.equal(state.counts.live,3);assert.equal(state.counts.snapshot,2);
  assert.equal(state.feeds.ld_positions.data.header.timestamp,100);
  assert.equal(state.feeds.cer_positions.data.header.timestamp,200);
});
test('a newer previous payload wins over an older snapshot, but is unconfirmed',async()=>{
  const live=payload(300);live.feeds.ld_positions=failed;
  const state=await loadRealtime({base,previous:payload(200),fetchJson:async url=>url.startsWith('https')?live:payload()});
  assert.equal(state.counts.memory,1);assert.equal(state.feeds.ld_positions.ok,false);
  assert.equal(state.feeds.ld_positions.data.header.timestamp,200);
});
test('a 200 response with no valid feeds falls back',async()=>{
  const live=payload();for(const key of FEED_KEYS)live.feeds[key]=failed;
  const state=await loadRealtime({base,fetchJson:async url=>url.startsWith('https')?live:payload(200)});
  assert.equal(state.counts.snapshot,5);
});
test('bad payload and backup unavailable retains known data as unconfirmed',async()=>{
  const state=await loadRealtime({base,previous:payload(),fetchJson:async()=>({wrong:true})});
  assert.equal(state.counts.memory,5);assert.ok(Object.values(state.feeds).every(f=>!f.ok));
});
test('both sources unavailable without previous payload is an explicit error',async()=>{
  await assert.rejects(loadRealtime({base,fetchJson:async()=>{throw Error('offline');}}),/Sin fuentes disponibles/);
});
test('empty configuration requests snapshot only',async()=>{
  const urls=[];const state=await loadRealtime({fetchJson:async url=>{urls.push(url);return payload();}});
  assert.deepEqual(urls,['data/realtime.json']);assert.equal(state.counts.snapshot,5);
});
test('worker total failure returns 502 with CORS, partial failure returns 200',async()=>{
  const req=new Request('https://my-worker.test/api/state',{headers:{Origin:'https://w2xkqy9yrz-maker.github.io'}});
  const allFail=createWorker({fetcher:async()=>{throw Error('offline');},cacheProvider:()=>null});
  const r=await allFail.fetch(req);assert.equal(r.status,502);assert.equal(r.headers.get('Access-Control-Allow-Origin'),'https://w2xkqy9yrz-maker.github.io');
  const partial=createWorker({cacheProvider:()=>null,fetcher:async url=>{if(url.endsWith('alerts.json'))throw Error('offline');return Response.json({header:{timestamp:1},entity:[]});}});
  const p=await partial.fetch(req);assert.equal(p.status,200);assert.equal((await p.json()).feeds.alerts.ok,false);
});
test('worker caches only a complete state and ignores arbitrary query strings',async()=>{
  let calls=0,stored=null,waits=[];
  const fake={match:async()=>stored?.clone(),put:async(_key,value)=>{stored=value.clone();}};
  const worker=createWorker({cacheProvider:()=>fake,fetcher:async()=>{calls++;return Response.json({header:{timestamp:1},entity:[]});}});
  const ctx={waitUntil:p=>waits.push(p)};
  const first=await worker.fetch(new Request('https://my-worker.test/api/state?x=1'),{},ctx);
  await Promise.all(waits);assert.equal(first.headers.get('Cache-Control'),'no-store');assert.equal(stored.headers.get('Cache-Control'),'public, max-age=20');
  const next=await worker.fetch(new Request('https://my-worker.test/api/state?x=2'),{},ctx);
  assert.equal(next.status,200);assert.equal(calls,5);
});
test('partial responses are never saved in aggregate cache',async()=>{
  let writes=0;
  const worker=createWorker({cacheProvider:()=>({match:async()=>null,put:async()=>{writes++;}}),fetcher:async url=>{
    if(url.endsWith('alerts.json'))throw Error('offline');return Response.json({header:{timestamp:1},entity:[]});
  }});
  const response=await worker.fetch(new Request('https://my-worker.test/api/state'),{},{waitUntil:()=>{}});
  assert.equal(response.status,200);assert.equal(writes,0);
});
