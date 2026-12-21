// Render at a fixed pixel ratio so successive runs stay comparable. Timing
// includes the GPU queue and rAF cadence, not just JS draw submission.
import {start} from './browser.mjs';
import {writeFileSync} from 'node:fs';
const mobile=!!process.env.MOBILE;
const quality=process.env.QUALITY||(mobile?'low':'high');
const width=Number(process.env.WIDTH)||(mobile?390:1440);
const height=Number(process.env.HEIGHT)||(mobile?844:900);
const frames=Number(process.env.FRAMES)||90;
const locations=process.env.TESTS?.split(',')||['main-gate','h8','library','golden-jubilee','h11','aerial','monsoon','room','lab'];
const {page,browser,errors}=await start({mobile,width,height,query:'step&dpr=1&nopad&quality='+quality+(process.env.EXTRA||'')});
try{
  const launch=await page.evaluate(async()=>{
    const a=window.__tg;
    await a.field.materialsReady;
    const entries=performance.getEntriesByType('resource');
    const total=entries.reduce((sum,p)=>sum+p.transferSize,0);
    const heap=()=>Math.round((performance.memory?.usedJSHeapSize||0)/1048576);
    const main=entries.find(e=>e.name.includes('/assets/main-'));
    return {date:new Date().toISOString(),gpu:a.renderer.getContext().getParameter(a.renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),timings:a.timings,wall:performance.now(),mb:+(total/1e6).toFixed(2),main:main?.encodedBodySize,heap:heap(),workers:entries.filter(e=>e.name.includes('worker')).map(p=>p.name)};
  });
  console.log('Launch',launch);
  const results=[];
  for(const name of locations){
    const data=await page.evaluate(async({name,frames})=>{
      const a=window.__tg;
      const gl=a.renderer.getContext();
      const turn=dt=>a.tick(Math.min(.05,dt/1000));
      const raf=()=>new Promise(requestAnimationFrame);
      a.view=null;
      if(a.activities.getState().id)a.ui.stopGame();
      if(a.indoor.key)a.indoor.leave();
      a.climate.theme('native');
      if(name==='aerial')a.view={x:485,z:100,y:205,turn:272,pitch:-27,fov:62};
      else if(name==='monsoon'){a.ui.travel('main-gate');a.climate.theme('gold');a.climate.weather('rain');}
      else if(name==='practice'||name==='match'){
        a.climate.calendar('2026-05-06');a.climate.hour(18.25);
        a.ui.travel('football-ground');
        if(name==='match'){a.setThird(true);a.ui.play('fours')}
      }
      else if(name==='room')a.indoor.enter('h7',{room:351});
      else if(name==='lab')a.indoor.enter('B1',{space:'robotics'});
      else a.ui.travel(name);
      for(let i=0;i<16;i++){turn(16);await raf();}
      gl.finish();
      let t=performance.now();
      const gaps=[],scripts=[];
      let draws=0,tris=0;
      for(let i=0;i<frames;i++){
        const start=performance.now();
        turn(gaps.at(-1)||16);
        scripts.push(performance.now()-start);
        draws+=a.frame.stats.calls;tris+=a.frame.stats.triangles;
        await raf();
        const current=performance.now();
        gaps.push(current-t);
        t=current;
      }
      gl.finish();
      const avg=g=>g.reduce((s,v)=>s+v,0)/g.length,at=p=>+gaps[Math.min(gaps.length-1,Math.floor(p*gaps.length))].toFixed(1);
      gaps.sort((a,b)=>a-b);
      return {name,fps:+(1000/avg(gaps)).toFixed(1),median:at(.5),p95:at(.95),script:+avg(scripts).toFixed(2),calls:Math.round(draws/frames),triangles:Math.round(tris/frames),...a.renderer.info.memory};
    },{name,frames});
    results.push(data);
    console.log(name,JSON.stringify(data));
  }
  if(process.env.REPORT)writeFileSync(process.env.REPORT,JSON.stringify({width,height,quality,mobile,frames,launch,results,errors},null,2));
  if(errors.length)process.exitCode=1;
}finally{await browser.close();}

