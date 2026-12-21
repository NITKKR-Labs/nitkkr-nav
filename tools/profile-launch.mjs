// CPU samples before and through the first interactive frame. Use a
// non-minified Vite build to identify the makers that dominate boot.
import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-webgl','--disable-background-timer-throttling','--mute-audio']});
const mobile=!!process.env.MOBILE;
try{
  const page=await browser.newPage({viewport:{width:mobile?390:1270,height:mobile?844:730},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval',{interval:1500});
  await cdp.send('Profiler.start');
  await page.addInitScript(()=>{
    window.effort=[];
    new PerformanceObserver(records=>{
      for(const r of records.getEntries())window.effort.push([r.startTime|0,r.duration|0]);
    }).observe({type:'longtask'});
  });
  page.on('pageerror',e=>console.log(e.message));
  page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,540));});
  const t=performance.now();
  await page.goto((process.env.URL||'http://127.0.0.1:5196/')+'?step&nopad&quality='+(process.env.QUALITY||'low')+(process.env.EXTRA||''),{timeout:90000});
  await page.waitForFunction(()=>document.body.matches('.ready,.failed'),null,{timeout:160000});
  const elapsed=Math.round(performance.now()-t);
  const {profile}=await cdp.send('Profiler.stop');
  const counters=await page.evaluate(()=>{
    let a=window.__tg;
    if(!a)throw Error('Boot failed');
    const sizes={},all=new Set(),by={};
    const add=(name,data)=>{
      const b=data?.buffer;
      if(!b||all.has(b))return;
      sizes[name]=(sizes[name]||0)+b.byteLength;all.add(b);
    };
    for(const [name,root] of Object.entries({world:a.buildings,props:a.things.group,trees:a.trees.group,hedges:a.hedges,foliage:a.nature.group,total:a.scene})){
      let meshes=0,tri=0;
      root?.traverse(o=>{
        if(!o.geometry)return;
        meshes++;
        add(name,o.instanceMatrix?.array);add(name,o.instanceColor?.array);
        add(name,o.geometry.index?.array);
        for(const g of Object.values(o.geometry.attributes))add(name,g.array);
        tri+=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3;
      });
      by[name]=[meshes,Math.round(tri)];
    }
    for(let u of Object.values(a.field.uniforms))if(u.value?.isTexture)add('fieldTextures',u.value.image?.data);
    for(let b of Object.values(a.field.state))add('fieldState',b);
    const mem=Object.fromEntries(Object.entries(sizes).map(([k,n])=>[k,+(n/1048576).toFixed(2)]));
    const stalls=window.effort.sort((a,b)=>b[1]-a[1]);
    return {timings:a.timings,stalls:stalls.slice(0,10),stallTime:stalls.reduce((s,v)=>s+v[1],0),by,mem,
      gpu:a.renderer.info.memory,texels:a.field.state.N,trees:a.trees.list?.length};
  });
  await cdp.send('HeapProfiler.collectGarbage');
  const info=await cdp.send('Runtime.getHeapUsage');
  const heap=Object.fromEntries(Object.entries(info).map(([k,v])=>[k,Math.round(v/1048576)]));
  const roots=new Map(profile.nodes.map(o=>[o.id,o]));
  for(const p of profile.nodes)for(const id of p.children||[])roots.get(id).from=p.id;
  const own={},deep={};
  let i=0;
  for(const id of profile.samples){
    const dt=profile.timeDeltas[i++]/1000;
    let p=roots.get(id);
    const recorded=new Set();
    for(let n=0;n<36&&p;n++,p=roots.get(p.from)){
      const f=p.callFrame,k=(f.functionName||'[anon]')+' '+f.url.split('/').at(-1).split('?')[0]+':'+(f.lineNumber+1);
      if(recorded.has(k))continue;
      recorded.add(k);
      if(!n)own[k]=(own[k]||0)+dt;
      deep[k]=(deep[k]||0)+dt;
    }
  }
  const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,70).map(([k,v])=>[k,Math.round(v)]);
  const result={elapsed,counters,heap,self:top(own),deep:top(deep)};
  if(process.env.REPORT)writeFileSync(process.env.REPORT,JSON.stringify(result,null,2));
  console.log(elapsed,counters,heap);
  console.log(result.self.slice(0,22),result.deep.slice(0,25));
}finally{await browser.close();}

