// Isolate map geometry generation from GPU compilation. Run against npm run dev.
// Optional REPORT and COMPARE paths allow a bytewise check across revisions.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--disable-gpu','--disable-dev-shm-usage']});
try{
  const url=process.env.URL||'http://127.0.0.1:5189/';
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e.message));
  await page.routeWebSocket(/.*/,()=>{}); // skip the live-reload socket while hashing
  // Supply an empty same-origin document without booting the game.
  const shell=new URL('mesh-profile.html',url).href;
  await page.route(shell,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Geometry</title>'}));
  await page.goto(shell);
  await page.evaluate(async()=>{
    const [{BUILDINGS},{createBuildings},{createThings},{storeArchitecture}]=await Promise.all(
      ['/src/campus/map.js','/src/campus/buildings/index.js','/src/campus/things/index.js','/src/campus/mesh-storage.js'].map(p=>import(p)));
    window.profileMeshes=async ({hash,raw})=>{
      const field={uniforms:{}};
      const all=[],timings={},types={},checksums={},start=performance.now();
      const mark=(id,before)=>timings[id]=(timings[id]||0)+(performance.now()-before);
      const pack=o=>{
        if(raw)return;
        const t=performance.now();
        storeArchitecture(o);
        mark('store',t);
      };
      for(const b of BUILDINGS){
        const t=performance.now(),obj=createBuildings(field,[b]).children[0];
        mark(b.kind||'plain',t);
        pack(obj);
        all.push(obj);
      }
      const t=performance.now(),props=createThings(field);
      mark('props',t);
      pack(props.group);
      all.push(props.group);
      const elapsed=performance.now()-start;
      const meshes=[];
      for(const o of all)o.traverse(m=>{if(m.geometry)meshes.push(m.geometry)});
      let bytes=0;
      for(const [i,g] of meshes.entries()){
        const signature=Object.keys(g.attributes).join(',');
        const layout=types[signature]??={count:0,vertices:0,bytes:0};
        layout.count++;
        layout.vertices+=g.attributes.position.count;
        const attributes=g.index?{index:g.index,...g.attributes}:g.attributes;
        if(hash){
          // Compare raw vertex streams for the newly indexed hostel shells.
          const check=g.attributes.aPart&&g.index?g.toNonIndexed().attributes:attributes;
          const arrays=Object.values(check).map(a=>new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength));
          const buffer=new Uint8Array(arrays.reduce((v,a)=>v+a.length,0));
          let ofs=0;
          for(const a of arrays){buffer.set(a,ofs);ofs+=a.length}
          const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
          checksums[i]=Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
        }
        for(const a of Object.values(attributes)){layout.bytes+=a.array.byteLength;bytes+=a.array.byteLength}
      }
      return {elapsed:Math.round(elapsed),timings:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,Math.round(v)])),types,bytes,checksums};
    };
  });
  const cdp=await page.context().newCDPSession(page);
  if(process.env.TRACE){
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval',{interval:500});
    await cdp.send('Profiler.start');
  }
  const runs=Number(process.env.RUNS||3);
  for(let i=0;i<runs;i++){
    const hash=i===runs-1&&!!(process.env.REPORT||process.env.COMPARE);
    const r=await page.evaluate(options=>window.profileMeshes(options),{hash,raw:!!process.env.RAW});
    console.log('ms',r.elapsed,'MiB',(r.bytes/1048576).toFixed(2),
      Object.entries(r.timings).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+' '+v).join(' · '));
    if(!i)console.log('batches',Object.entries(r.types).sort((a,b)=>b[1].bytes-a[1].bytes).map(([k,v])=>[k,v.count,v.vertices,(v.bytes/1048576).toFixed(2)]).slice(0,10));
    if(hash){
      if(process.env.COMPARE)assert.deepEqual(r.checksums,JSON.parse(readFileSync(process.env.COMPARE,'utf8')).checksums);
      if(process.env.REPORT)writeFileSync(process.env.REPORT,JSON.stringify(r));
      console.log(Object.keys(r.checksums).length,'mesh digests OK');
    }
  }
  if(process.env.TRACE){
    const {profile}=await cdp.send('Profiler.stop');
    const times={};
    for(const n of profile.nodes){
      const f=n.callFrame,id=f.url.split('/').pop()+':'+(f.lineNumber+1)+' '+f.functionName;
      times[id]=(times[id]||0)+n.hitCount;
    }
    console.log(Object.entries(times).sort((a,b)=>b[1]-a[1]).slice(0,25));
  }
}finally{await browser.close()}
