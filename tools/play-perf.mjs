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
const places=(process.env.SCENES||'gate bridge rain football').split(/\s+/);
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
    const row=await page.evaluate(async({place,seconds,avenue})=>{
      const a=window.__tg,c=a.climate,p=a.player,keys=a.input.keys;
      keys.clear();
      const bridge=place==='bridge',rain=place==='rain',field=place==='football';
      const leaves=place==='avenue';
      c.art(bridge||field||leaves?'anime':'real',1);
      c.portal({date:'2026-06-10',theme:leaves?'autumn':'native',
        weather:leaves?'leaves':rain?'rain':place==='gate'?'after':'clear',
        hour:field?18.4:bridge?16.4:rain?18.75:17.76});
      if(leaves)a.arriveAt(avenue.x,avenue.z,avenue.face,0,false,avenue.lookUp);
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
      let primary=0,submitted=0,peak=0;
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
      if(!field){keys.add('KeyW');keys.add('ShiftLeft');}
      while(elapsed<seconds*1000){
        // Follow a road or turn in place toward an active playing field.
        if(field)a.follow.yaw=yaw+.91*Math.sin(elapsed*.00139);
        if(rain)a.follow.yaw=yaw+.136*Math.sin(elapsed*.00152);
        const now=await raf();
        if(document.hidden||a.ui.paused)throw Error('Interrupted run');
        times.push(now-last);last=now;elapsed=last-start;
        const stats=a.frame.stats;
        const total=stats.totalTriangles??stats.triangles;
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
        below45:times.filter(ms=>ms>1000/45).length,
        over50:times.filter(ms=>ms>50).length,draws:Math.round(avg(draws)),scale:round(avg(ratios)),buffers,tiers,
        detail:detail&&{bytes:detail.resident,peak:detail.peak,uploads:detail.uploads-starts,releases:detail.releases-evictions},
        gpuError:a.renderer.getContext().getError(),intervals:times.map(round)};
    },{place,seconds,avenue});
    if(place!=='football')assert.ok(row.moved>1,place+' failed to move');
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
