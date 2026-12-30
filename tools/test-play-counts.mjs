import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {onRequest} from '../functions/counts.js';
import {ART} from '../src/experience/art.js';
import {WEATHER} from '../src/experience/seasons.js';
import {ACTIVITIES,TABLE_TENNIS} from '../src/activities/index.js';
import {DESTINATIONS,FLAGS,GAME_ORIGIN,GAMES,LIMITS,SKIES,STYLES,dayKey,increments,istDay,maxBody} from '../lib/play-counts.js';
import {installPlayCounts,playMeter} from '../src/experience/play-counts.js';

const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const today=()=>istDay(Date.now());
const fixed=(counts,day=today())=>({day,counts});
const asObject=bag=>({...bag});
function walk(){
  const sent=[],meter=playMeter(data=>sent.push(data),today());
  function sum(){
    meter.flush();
    const all={};
    for(const batch of sent)for(const [k,v] of Object.entries(batch.counts))all[k]=(all[k]||0)+v;
    return all;
  }
  function play(seconds,fps=50){
    for(let i=0;i<seconds*fps;i++){meter.input();meter.frame(1/fps,false);}
  }
  return {sent,meter,sum,play};
}

test('the vocabulary covers exactly the campus catalogue and fits a single bounded request',()=>{
  const ids=items=>items.map(item=>item.id).sort();
  assert.deepEqual([...DESTINATIONS].sort(),ids(JSON.parse(source('src/campus/data/places.json')).places));
  assert.deepEqual([...GAMES].sort(),ids([...ACTIVITIES,TABLE_TENNIS,{id:'slalom'}]));
  assert.deepEqual([...STYLES].sort(),ids(ART));
  assert.deepEqual([...SKIES].sort(),ids(WEATHER));
  const all={...Object.fromEntries(Array.from(FLAGS,k=>[k,1])),...LIMITS};
  assert.ok(JSON.stringify(fixed(all)).length<maxBody);
  assert.deepEqual(asObject(increments(all)),all);
  assert.deepEqual(JSON.parse(source('cloudflare/_routes.json')).include,['/rooms','/counts']);
});

test('queued taps, accidental cancellations, alternate launches and load failures stay separate',()=>{
  const {meter:m,sum}=walk();
  m.explore();m.explore();m.frame(.1,false);
  m.ready(1500,'auto','high');m.ready(33000,'ultra','ultra');m.frame(.1,true);
  assert.deepEqual(sum(),{open:1,explore:1,ready:1,load_fast:1,mode_auto:1,pack_high:1});
  m.frame(.1,false);m.frame(.1,false);m.hidden();m.exit();
  assert.equal(sum().entry,1);
  assert.equal(sum().explored_entry,undefined);
  assert.equal(sum().active,undefined);
  const fail=walk();fail.meter.explore();fail.meter.failed();fail.meter.exit();
  assert.deepEqual(fail.sum(),{open:1,explore:1,load_error:1});
  const bail=walk();bail.meter.exit();bail.meter.exit();
  assert.deepEqual(bail.sum(),{open:1,early_exit:1});
});

test('only gameplay input starts time, idle credit is bounded, menus and suspensions reset it',()=>{
  const {meter:m,sum,play}=walk();
  m.explore();m.launch();m.ready(8000,'balanced','high');m.frame(.016,false);
  for(let i=0;i<126;i++)m.frame(.5,false);
  assert.equal(sum().seconds,undefined);
  m.input();for(let i=0;i<180;i++)m.frame(.5,false);
  assert.equal(sum().seconds,30);
  m.input();m.frame(.2,true);m.frame(.1,false);m.frame(.9,false);
  m.input();m.frame(120,false);m.frame(.1,false);m.frame(.9,false);
  m.input();m.hidden();m.frame(.1,false);m.frame(.9,false);
  assert.equal(sum().seconds,30);
  play(30,4);
  assert.equal(sum().min_1,1);
  assert.equal(sum().active,1);
  assert.equal(sum().explored_entry,1);
  assert.equal(sum().seconds,60);
});

test('long walks cross each milestone once and all reports fit the bounds',()=>{
  const {meter:m,sum,play,sent}=walk();
  m.ready(24000,'ultra','ultra');m.frame(.01,false);play(1880,4);
  assert.equal(sum().seconds,1880);
  for(const n of [1,5,10,20,30])assert.equal(sum()['min_'+n],1);
  assert.equal(sum().fps_under30,376);
  assert.ok(sent.length<=5);
  for(const {counts} of sent)assert.deepEqual(increments(counts),counts);
});

test('frame ranges use active frame intervals, never device specifications',()=>{
  for(const [fps,bin] of [[20,'under30'],[30,'30'],[45,'45'],[58,'45'],[60,'60'],[90,'60']]){
    const {meter:m,sum,play}=walk();
    m.ready(3000,'auto','medium');m.frame(.016,false);play(6,fps);
    assert.equal(sum()['fps_'+bin],1,'rate '+fps);
  }
});

test('room joins, real co-play, voice availability and changes of host stay distinct',()=>{
  const {meter:m,sum,play}=walk();
  m.ready(4000,'auto','high');m.frame(.1,false);
  m.social('connecting',0,false,false);m.social('online',0,true,false);play(5,4);
  assert.equal(sum().shared,undefined);
  m.social('online',1,true,false);play(4,4);
  m.social('online',3,true,true);play(3,4);
  m.social('reconnecting',0,false,false);play(10,4);
  m.social('online',2,false,true);play(7,4);
  m.social('offline',0,false,false);play(4,4);
  for(const k of ['joined','host','shared','voice_joined','party_3','party_4','reconnecting'])assert.equal(sum()[k],1);
  assert.equal(sum().shared_seconds,14);
  assert.equal(sum().seconds,33);
  const guest=walk();guest.meter.social('online',1,false,false);guest.meter.social('online',0,true,false);
  assert.equal(guest.sum().host,undefined);
});

test('repeated places, conditions and games are counted once without player or position data',()=>{
  const {meter:m,sum}=walk();
  m.ready(6000,'balanced','high');m.frame(.02,false);
  for(let i=0;i<4;i++){
    m.scene('real','gold',true,true,'ready');m.scene('anime','snow',false,false,'result');
    m.place('ae-lawns');m.place('waypoint');m.place('not-a-public-place');
    m.game('basketball','ready');m.game('basketball','result');m.game('other','result');
  }
  const bag=sum();
  for(const k of ['place_ae-lawns','game_slalom','finish_slalom','finish_basketball','game_basketball',
    'activity','completed','destination','art_real','art_anime','sky_gold','sky_snow','use_first','use_third'])assert.equal(bag[k],1);
  assert.deepEqual(Object.keys(bag).filter(k=>k.startsWith('place_')),['place_ae-lawns']);
  assert.equal(bag.game_other,undefined);
});

function simulatedWindow(){
  const sent=[],callbacks={},storage=new Map(),timers=[];
  const listen=(k,f)=>{callbacks[k]=f;};
  const win={navigator:{},document:{addEventListener:listen},addEventListener:listen,
    sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)},
    history:{replaceState(_s,_t,url){win.clean=url;}},
    setInterval:(f,ms)=>timers.push({f,ms}),setTimeout:(f,ms)=>timers.push({f,ms}),
    fetch:async(url,opts)=>{sent.push([url,opts]);throw Error('Offline');}};
  return {win,sent,callbacks,storage,timers};
}

test('development, preview, automation and manual rehearsals create no reports even on reload',()=>{
  const {win,sent,callbacks,storage,timers}=simulatedWindow();
  for(const url of ['http://127.0.0.1:5189','https://preview.nitkkr-walk.pages.dev',GAME_ORIGIN+'/?step',
    GAME_ORIGIN+'/?survey=1',GAME_ORIGIN+'/?bench',GAME_ORIGIN+'/#playtest',GAME_ORIGIN+'/'])
    assert.equal(installPlayCounts(win,new URL(url)),undefined);
  assert.equal(storage.size,1);
  assert.equal(win.clean,GAME_ORIGIN+'/');
  storage.clear();win.navigator.webdriver=true;
  assert.equal(installPlayCounts(win,new URL(GAME_ORIGIN)),undefined);
  assert.deepEqual({sent,callbacks,timers},{sent:[],callbacks:{},timers:[]});
});

test('a public share link never reaches reports, and duplicate lifecycle callbacks are harmless',()=>{
  const {win,sent,callbacks,timers,storage}=simulatedWindow();
  const m=installPlayCounts(win,new URL(GAME_ORIGIN+'/?join=EXAMPLE&name=sample&skip=1'));
  m.ready(8000,'auto','high');m.frame(.02,false);
  callbacks.keydown({isTrusted:true});m.frame(.25,false);
  callbacks.error({message:'sample'});callbacks.webglcontextlost({});
  win.document.hidden=true;callbacks.visibilitychange();callbacks.pagehide({persisted:false});
  for(const {f} of timers)f();
  assert.equal(sent.length,1);
  assert.equal(storage.size,0);
  const [url,o]=sent[0];
  assert.equal(url,'/counts');assert.equal(o.credentials,'omit');assert.ok(o.keepalive);
  assert.equal(o.referrerPolicy,'origin');assert.equal(o.mode,'same-origin');
  assert.doesNotMatch(o.body,/sample|EXAMPLE|name|join|URL|cookie|query|message/i);
  assert.equal(JSON.parse(o.body).counts.context_lost,1);
  assert.equal(JSON.parse(o.body).counts.runtime_error,1);
});

function localDb(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const sql=source('cloudflare/totals.sql');db.exec(sql);db.exec(sql);
  return {db,env:{TOTALS:{prepare:q=>({bind:(...params)=>({run:()=>db.prepare(q).run(...params)})})}}};
}
async function submit(env,input,{path=GAME_ORIGIN+'/counts',method='POST',headers={}}={}){
  const body=typeof input==='string'?input:JSON.stringify(input);
  const request=new Request(path,{method,body:method==='GET'?undefined:body,headers:{
    Origin:GAME_ORIGIN,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',
    'Content-Length':String(Buffer.byteLength(body)),...headers}});
  const res=await onRequest({request,env});
  assert.equal(await res.text(),'');
  assert.equal(res.headers.get('cache-control'),'no-store');
  return res.status;
}

test('the function accepts only bounded same-site numeric sums and never exposes results',async t=>{
  const {db,env}=localDb(t);
  const data=fixed({open:1});
  for(const sample of [null,{},[],{...data,code:'example'},fixed({}),fixed({entry:2}),fixed({entry:0}),
    fixed({seconds:-1}),fixed({seconds:1.5}),fixed({seconds:901}),fixed({seconds:'4'}),
    fixed({voice_joined:true}),fixed({shared_seconds:30}),fixed({place_waypoint:1}),fixed({name:'sample'}),
    fixed({origin:1}),fixed({lat:1}),fixed({room:1}),fixed({toString:1}),fixed({constructor:1})])
    assert.equal(await submit(env,sample),400);
  assert.equal(await submit(env,data,{method:'GET'}),404);
  assert.equal(await submit(env,data,{path:GAME_ORIGIN+'/counts?day=1'}),404);
  assert.equal(await submit(env,data,{path:'https://preview.nitkkr-walk.pages.dev/counts'}),404);
  assert.equal(await submit(env,data,{headers:{Origin:'https://example.org'}}),403);
  assert.equal(await submit(env,data,{headers:{'Sec-Fetch-Site':'cross-site'}}),403);
  assert.equal(await submit(env,data,{headers:{'Content-Type':'text/plain'}}),415);
  assert.equal(await submit(env,' '.repeat(maxBody+1)),413);
  assert.equal(await submit({},data),503);
  assert.equal(db.prepare('SELECT count(*) AS n FROM game_days').get().n,0);
});

test('one daily row survives concurrent increments, partial batches, and the IST day boundary',async t=>{
  const {db,env}=localDb(t);
  assert.equal(dayKey(istDay(Date.parse('2026-06-01T18:29:59Z'))),'2026-06-01');
  assert.equal(dayKey(istDay(Date.parse('2026-06-01T18:30:00Z'))),'2026-06-02');
  const responses=await Promise.all(Array.from({length:25},()=>submit(env,fixed({entry:1,'place_ae-lawns':1}))));
  assert.ok(responses.every(n=>n===204));
  assert.equal(await submit(env,fixed({entry:1,seconds:270,shared_seconds:41})),204);
  assert.equal(await submit(env,fixed({open:1},today()-1)),204);
  const rows=db.prepare('SELECT * FROM game_days ORDER BY day').all();
  assert.equal(rows.length,2);
  assert.equal(rows[0].day,dayKey(today()-1));
  assert.equal(rows[1].batches,26);
  assert.deepEqual(JSON.parse(rows[1].counts),{entry:26,'place_ae-lawns':25,seconds:270,shared_seconds:41});
  assert.deepEqual(Object.keys(rows[1]),['day','counts','batches']);
});
