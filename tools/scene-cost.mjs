// Draw and memory breakdown of the actual colour pass, including instance
// counts and material groups. Buffer counts refer to retained typed arrays.
// Optional GC makes separate heap readings more comparable.
import {start} from './browser.mjs';
import {writeFileSync} from 'node:fs';
import {checkContext} from './arch-context.mjs';
const mobile=!!process.env.MOBILE,quality=process.env.QUALITY||(mobile?'low':'high');
const {page,browser,errors}=await start({query:'step&dpr=1&nopad&quality='+quality+(process.env.EXTRA||''),mobile,
  width:mobile?390:1440,height:mobile?844:900});
const results={mobile,quality};
try{
  const cdp=await page.context().newCDPSession(page);
  const memory=async()=>{
    await cdp.send('HeapProfiler.collectGarbage');
    return cdp.send('Runtime.getHeapUsage');
  };
  results.start=await memory();
  results.initial=await page.evaluate(async()=>{
    const a=window.__tg;
    await a.field.materialsReady;
    const find=o=>{
      let root=o;
      while(root.parent&&root.parent!==a.scene)root=root.parent;
      const part=root===a.trees.group?'trees':root===a.things.group?'streets':root===a.buildings?'buildings':
        root===a.field.group?'ground':root.name||o.material?.name||o.name||'other';
      while(o.parent&&o.parent!==root&&o.parent!==a.scene)o=o.parent;
      const index=root===a.buildings?root.children.indexOf(o):undefined;
      return [part,index??o.name];
    };
    const stats=()=>({bytes:0,calls:0,tri:0,instances:0,count:0});
    const geometry={},mem={},seen=new Set(),bounds=new a.THREE.Sphere();
    const data=(p,t,bytes=0,instances=0)=>{
      const v=(geometry[p]??=stats());
      v.count++;v.tri+=t;v.bytes+=bytes;v.instances+=instances;
    };
    a.scene.traverse(o=>{
      if(!o.geometry)return;
      const [part]=find(o),g=o.geometry;
      const read=m=>{
        if(!m)return 0;
        const b=(m.data||m).array?.buffer;
        if(!b||seen.has(b))return 0;
        seen.add(b);return b.byteLength;
      };
      const bytes=Object.values(g.attributes).reduce((v,m)=>v+read(m),0)+read(g.index)+read(o.instanceMatrix)+read(o.instanceColor);
      data(part,(g.index||g.attributes.position).count/3,bytes,o.count||0);
      for(const [key,m] of Object.entries(g.attributes))mem[key]=(mem[key]||0)+(m.data||m).array?.byteLength;
    });
    let samples=[];
    const draw=a.renderer.renderBufferDirect;
    a.renderer.renderBufferDirect=function(c,s,g,m,o,group){
      if(s===a.scene&&c===a.camera&&o?.geometry&&o.isMesh){
        const [part,id]=find(o),n=(g.index||g.attributes.position)?.count||0;
        const count=o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?Math.min(g.instanceCount,g._maxInstanceCount??Infinity):1;
        if(!g.boundingSphere)g.computeBoundingSphere();
        bounds.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
        samples.push({part,id,mat:m.name||m.id,name:o.name||o.parent?.name,tri:Math.round(Math.min(n,group?.count??Infinity,g.drawRange.count)*count/3),
          instances:count,distance:Math.round(bounds.distanceToPoint(c.position)),radius:Math.round(bounds.radius),object:o.id});
      }
      return draw.apply(this,arguments);
    };
    window.gather=()=>{
      const summary={},distances={},bands=[0,40,90,140,225,350,600,1000,2000];
      const sum=(part,key,q)=>{
        const p=part[key]??=stats();p.tri+=q.tri;p.calls++;p.instances+=q.instances;
      };
      samples=[];
      a.tick(1/45);
      for(const q of samples){
        sum(summary,q.part,q);
        if(['buildings','streets'].includes(q.part)){
          const d=bands.filter(i=>i<=q.distance).at(-1);sum(distances,d,q);
        }
      }
      return {summary,distances,samples,stats:{...a.frame.stats}};
    };
    return {geometry,mem,timings:a.timings};
  });
  const locations=process.env.TESTS?.split(',')||['main-gate','h8','library','golden-jubilee','football-ground','match','aerial','room'];
  for(const name of locations){
    const result=await page.evaluate(name=>{
      const a=window.__tg;
      a.view=null;
      if(a.activities.getState().id)a.ui.stopGame();
      if(a.indoor.key)a.indoor.leave();
      a.climate.theme('native');
      if(name==='aerial')a.view={x:485,z:100,y:205,turn:272,pitch:-27,fov:62};
      else if(name==='room')a.indoor.enter('h7',{room:351});
      else if(name==='match'){a.climate.hour(18.25);a.ui.travel('football-ground');a.setThird(true);a.ui.play('fours');}
      else{
        a.ui.travel(name);
        if(name==='football-ground')a.climate.hour(18.25);
      }
      for(let i=0;i<6;i++)a.tick(1/45);
      return window.gather();
    },name);
    results[name]=result;
    console.log(name,result.stats.calls,result.stats.triangles,
      Object.entries(result.summary).sort((a,b)=>b[1].tri-a[1].tri).slice(0,6).map(([k,v])=>k+' '+Math.round(v.tri/1000)+'k').join(' '));
  }
  results.end=await memory();
  await checkContext(page);
  console.log(results.start,results.end);
  if(process.env.REPORT)writeFileSync(process.env.REPORT,JSON.stringify(results));
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
