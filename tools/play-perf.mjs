// Run against the built game. Unlike the fixed-step rendering stress test,
// this exercises real animation frames, adaptation and normal game input.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createCampusServer} from '../server/index.mjs';
import {reviewPosition} from '../src/experience/view-note.js';
import {start} from './browser.mjs';

const mobile=process.env.MOBILE==='1';
const headed=process.env.HEADED==='1';
// Optional headroom run. This measures throughput, not the refresh
// rate a player will see with normal display synchronisation enabled.
const uncapped=process.env.UNCAPPED==='1';
const width=+process.env.WIDTH||(mobile?390:1440);
const height=+process.env.HEIGHT||(mobile?844:900);
const seconds=Math.max(3,+process.env.SECONDS_PER_SCENE||9);
// SCENES=landscape replays the outdoor comparison in a normal third-person
// session. The lake and the hedge start a few steps before the stills.
const landscape={
  // Start on dry ground, including the particles and first accumulation
  // in the measured section. The hedge is crossed at ordinary walk speed.
  brush:{arrive:[253.158,-68.176,279.465,0,false,-17],hour:15.11,art:'anime'},
  shrub:{arrive:[33.91,-6.119,270,0,false,-17],hour:15.3,art:'real',burst:true},
  powder:{arrive:[550,8,261,0,false,-12],hour:13.8,weather:'snow',art:'anime',startDry:true},
  rainfall:{arrive:[549,7,262,0,false,-8],hour:17.75,weather:'storm',startDry:true,pan:[.21,.003]},
  hedges:{arrive:[65,-73.49,91,0,false,-9],hour:15.11},
  grove:{arrive:[237,-16,202,0,false,-10],hour:14.5,art:'anime'},
  swim:{arrive:[217,-269,355,0,false,-9],hour:15.6,pan:[.26,.0012]},
  lake:{arrive:[-328,596,298,0,false,-6],hour:15.71},
  evening:{arrive:[-318,591,291,0,false,2],hour:19.16,art:'anime',weather:'gold',pan:[.31,.0011]},
};
const places=process.env.SCENES==='landscape'?['hedges','grove','bridge','swim','lake','evening','rain']:
  process.env.SCENES==='interactive'?['brush','shrub','powder','rainfall']:
  (process.env.SCENES||'gate bridge rain football').trim().split(/\s+/);
for(const place of places)assert.ok(Object.hasOwn(landscape,place)||['gate','bridge','rain','football','avenue'].includes(place),'Unknown scene '+place);
const avenue=reviewPosition('127.0.0.1',new URLSearchParams('survey=1&angle=avenue'),{id:'h4'}).arrive;
const quality=process.env.QUALITY;
if(quality)assert.ok(['low','medium','high','balanced','ultra','auto'].includes(quality));
const campus=createCampusServer(resolve(process.env.DIST||'dist'));
await new Promise(r=>campus.server.listen(0,'127.0.0.1',r));
let browser;
try {
  const url='http://127.0.0.1:'+campus.server.address().port+'/';
  const query='skip=1&nopad&place=main-gate&date=2026-06-10&view=third&hour=17.76&art=real&weather=after'+
    (quality?'&quality='+quality:'');
  const run=await start({url,query,mobile,width,height,pixelRatio:mobile?2:1,uncapped,headed,calibrate:!uncapped});
  browser=run.browser;
  const {page,errors}=run;
  const setup=await page.evaluate(async()=>{
    const a=window.__tg;
    await a.field.materialsReady;
    return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,mode:a.graphicsMode,
      quality:a.quality,adaptive:a.pixels.auto,initial:[a.canvas.width,a.canvas.height],
      maxSamples:a.frame.maxSamples??0};
  });
  assert.ok(setup.adaptive,'The benchmark requires a live, adaptive session');
  if(quality)assert.equal(setup.mode,quality);
  setup.uncapped=uncapped;
  setup.headed=headed;
  setup.blankRate=run.blankRate;
  if(run.blankRate&&run.blankRate<45)console.warn('Blank page below 45 FPS. Check display settings or run with HEADED=1.');
  console.log('Device',setup);
  const results=[];
  for(const place of places){
    const scene=landscape[place];
    const row=await page.evaluate(async({place,seconds,avenue,scene})=>{
      const a=window.__tg,c=a.climate,p=a.player,keys=a.input.keys;
      keys.clear();
      const bridge=place==='bridge',rain=place==='rain',field=place==='football';
      const leaves=place==='avenue';
      c.art(scene?.art??(bridge||field||leaves?'anime':'real'),1);
      c.portal({date:'2026-06-10',theme:leaves?'autumn':'native',
        weather:scene?.startDry?'clear':scene?.weather??(leaves?'leaves':rain?'rain':place==='gate'?'after':'clear'),
        hour:scene?.hour??(field?18.4:bridge?16.4:rain?18.75:17.76)});
      if(scene)a.arriveAt(...scene.arrive);
      else if(leaves)a.arriveAt(avenue.x,avenue.z,avenue.face,0,false,avenue.lookUp);
      else if(bridge){
        // Cross the AE footbridge from the Library Road side.
        const r=8.8*Math.PI/180,u=-43.5,v=29.28;
        a.arriveAt(u*Math.cos(r)-v*Math.sin(r),u*Math.sin(r)+v*Math.cos(r),98.8,0,false,-10);
      }else if(rain)a.arriveAt(417,-8,279);
      else a.ui.travel(field?'football-ground':'main-gate');
      const raf=()=>new Promise(requestAnimationFrame);
      const until=performance.now()+1250;
      while(performance.now()<until)await raf();
      if(document.hidden||a.ui.paused)throw Error('Game is not visible and running');
      const times=[],draws=[],ratios=[],buffers=[],tiers=[];
      let primary=0,submitted=0,peak=0,brushPeak=0;
      const initialBreaks=a.response.fx.stats.breaks??0;
      const detail=a.visibility?.stats;
      const starts=detail?.uploads,evictions=detail?.releases;
      const x=p.x,z=p.z,start=await raf(),yaw=a.follow.yaw;
      let last=start,prev='',msaa=-1,elapsed=0;
      function sample(){
        const size=a.canvas.width+'x'+a.canvas.height;
        if(prev!==size){buffers.push([Math.round(elapsed),size]);prev=size;}
        if(msaa!==a.frame.msaa){
          msaa=a.frame.msaa;
          tiers.push({ms:Math.round(elapsed),msaa,lightWidth:a.frame.rtLight.width,
            shadow:a.shade.local?.stats.size,shadowRadius:a.shade.local?.stats.radius,range:a.visibility?.scale});
        }
      }
      sample();
      if(scene?.startDry)c.weather(scene.weather);
      if(!field&&!scene?.pan){
        keys.add('KeyW');
        if(!scene)keys.add('ShiftLeft');
      }
      while(elapsed<seconds*1000){
        if(scene?.burst&&elapsed>869)keys.clear();
        // Keep the pool and the evening reflection visible through the turn.
        if(scene?.pan)a.follow.yaw=yaw+scene.pan[0]*Math.sin(elapsed*scene.pan[1]);
        if(field)a.follow.yaw=yaw+.91*Math.sin(elapsed*.00139);
        if(rain)a.follow.yaw=yaw+.136*Math.sin(elapsed*.00152);
        const now=await raf();
        if(document.hidden||a.ui.paused)throw Error('Interrupted run');
        times.push(now-last);last=now;elapsed=last-start;
        const stats=a.frame.stats;
        const total=stats.totalTriangles??stats.triangles;
        brushPeak=Math.max(brushPeak,a.field.brushPatch?.count??0);
        primary+=stats.triangles;
        submitted+=total;
        peak=Math.max(peak,total);
        draws.push(stats.totalCalls??stats.calls);
        ratios.push(a.pixels.active);sample();
      }
      keys.clear();
      const sorted=times.slice().sort((a,b)=>a-b);
      const percentile=q=>sorted[Math.max(0,Math.ceil(q*sorted.length)-1)];
      const round=n=>Math.round(n*100)/100;
      const avg=values=>values.reduce((a,b)=>a+b,0)/values.length;
      return {place,frames:times.length,moved:round(Math.hypot(p.x-x,p.z-z)),fps:round(times.length*1000/elapsed),
        median:round(percentile(.5)),p95:round(percentile(.95)),p99:round(percentile(.99)),worst:round(sorted.at(-1)),
        triangles:{primary:Math.round(primary/times.length),total:Math.round(submitted/times.length),peak},
        contact:{brushPeak,breaks:(a.response.fx.stats.breaks??0)-initialBreaks,
          active:a.field.brushPatch?.cuts??0,snow:round(c.surface?.snow??0),pond:round(c.surface?.pond??0)},
        below45:times.filter(ms=>ms>1000/45).length,
        over50:times.filter(ms=>ms>50).length,draws:Math.round(avg(draws)),scale:round(avg(ratios)),buffers,tiers,
        detail:detail&&{bytes:detail.resident,peak:detail.peak,uploads:detail.uploads-starts,releases:detail.releases-evictions},
        gpuError:a.renderer.getContext().getError(),intervals:times.map(round)};
    },{place,seconds,avenue,scene});
    if(!scene?.pan&&place!=='football')assert.ok(row.moved>1,place+' failed to move');
    if(place==='brush')assert.ok(row.contact.brushPeak>0,'Missed the hedge crossing');
    if(place==='shrub'){
      assert.equal(row.contact.breaks,1,'Expected one impact while crossing the shrub');
      if(seconds>=7)assert.equal(row.contact.active,0,'Crown did not recover');
    }
    if(place==='powder')assert.ok(row.contact.snow>0,'Snow did not settle');
    if(place==='rainfall')assert.ok(row.contact.pond>0,'Storm did not fill low spots');
    assert.equal(row.gpuError,0);
    assert.ok(row.triangles.primary>0&&row.triangles.total>=row.triangles.primary&&row.triangles.peak>=row.triangles.total);
    console.log(place,row.fps,'fps, p95',row.p95,'ms, over 50 ms',row.over50,'distance',row.moved,'m',row.buffers,
      'MSAA',row.tiers.map(t=>t.msaa+'x at '+t.ms+'ms'));
    results.push(row);
  }
  if(process.env.OUT)await writeFile(process.env.OUT,JSON.stringify({setup,results,errors},null,2));
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  campus.close();
}
