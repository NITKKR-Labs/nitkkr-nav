// Compare renders of the identical simulation instant. The second frame
// restores every long-distance mesh. Count changed pixels before JPEG.
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const {env}=process;
const mobile=!!env.MOBILE, quality=env.QUALITY||(mobile?'low':'high');
const {page,browser,errors}=await start({mobile,width:mobile?390:1280,height:mobile?844:720,
  query:'step&dpr=1&nopad&quality='+quality});
try{
  const cases=['main-gate','h8','football-ground','basketball-court','swimming-pool','library','golden-jubilee','gh4','h11','h3','main-building','lake','nit-post','market','central-park',
    ['drive',{x:526,y:1.65,z:13,turn:282,pitch:1,fov:74}],
    ['drive-high',{x:526,y:13,z:13,turn:282,pitch:0,fov:74}],
    ['drive-zoom',{x:526,y:10,z:13,turn:282,pitch:0,fov:26}],
    ['skyline',{x:140,y:17,z:77,turn:248,pitch:-3,fov:78}],
    ['library-roof',{x:10,y:22,z:-17,turn:8,pitch:-4,fov:68}],
    ['low-pass',{x:355,y:44,z:337,turn:324,pitch:-7,fov:78}],
    ['aerial',{x:485,z:100,y:205,turn:272,pitch:-27,fov:62}]];
  await page.evaluate(()=>window.__tg.field.materialsReady);
  const choices=env.TESTS?.split(','), out={};
  if(env.SHOTS)mkdirSync(env.SHOTS,{recursive:true});
  for(const test of cases){
    const [id,view]=Array.isArray(test)?test:[test];
    if(choices&&!choices.includes(id))continue;
    const data=await page.evaluate(({id,view,shots,scale,mode})=>{
      const a=window.__tg;
      if(!view&&!a.places.list.some(p=>p.id===id))return null;
      a.view=view||null;
      a.climate.theme('native');
      a.climate.calendar('2026-05-06');
      a.climate.weather('clear');
      a.climate.hour(id==='football-ground'?18.25:13);
      if(!view)a.ui.travel(id);
      if(scale)a.visibility.scale=scale;
      for(let i=0;i<5;i++)a.tick(1/30);
      const gl=a.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,n=w*h;
      const samples=[];
      for(const state of [false,true]){
        a.visibility.full=mode==='all'||mode==='horizon'?state:false;
        if(a.field.blades.fullDetail)a.field.blades.fullDetail(mode==='all'||mode==='grass'?state:false);
        a.frame.render(a.scene,a.camera);
        const pixels=new Uint8Array(n*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        samples.push({calls:a.frame.stats.calls,triangles:a.frame.stats.triangles,pixels,
          jpg:shots?a.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]:null});
      }
      const [{pixels:p,calls,triangles,jpg},{pixels:q,calls:c2,triangles:t2,jpg:full}]=samples;
      const min=[w,h],max=[-1,-1];
      let differences=0,changed=0,err=0,peak=0;
      for(let i=0;i<4*n;i+=4){
        const d=Math.max(Math.abs(p[i]-q[i]),Math.abs(p[i+1]-q[i+1]),Math.abs(p[i+2]-q[i+2]));
        if(!d)continue;
        changed++;
        err+=d;
        peak=Math.max(peak,d);
        if(d<10)continue;
        const x=i/4%w,y=h-1-Math.floor(i/4/w);
        min[0]=Math.min(min[0],x);min[1]=Math.min(min[1],y);
        max[0]=Math.max(max[0],x);max[1]=Math.max(max[1],y);
        differences++;
      }
      a.visibility.full=false;
      a.field.blades.fullDetail?.(false);
      return {calls,c2,triangles,t2,changed,differences,pct:+(100*differences/n).toFixed(4),err:+(err/n).toFixed(5),peak,
        region:differences?[...min,...max]:[],jpg,full};
    },{view,id,scale:Number(env.SCALE),shots:!!env.SHOTS,mode:env.MODE||'all'});
    if(!data){console.warn('No stop',id);continue}
    const {jpg,full,...report}=data;
    if(jpg){
      writeFileSync(env.SHOTS+'/'+id+'.jpg',Buffer.from(jpg,'base64'));
      writeFileSync(env.SHOTS+'/'+id+'-ref.jpg',Buffer.from(full,'base64'));
    }
    out[id]=report;
    const {calls,c2,triangles,t2,differences,pct,err,peak}=report;
    console.log(id,calls+' / '+c2,Math.round(triangles/1000)+'k / '+Math.round(t2/1000)+'k',differences,pct+'%',err,peak);
  }
  if(env.REPORT)writeFileSync(env.REPORT,JSON.stringify(out,null,2));
  await checkContext(page);
  if(errors.length||!Object.keys(out).length)throw Error(errors.join(', ')||'No cameras');
  if(Object.values(out).some(x=>x.pct>Number(env.MAX_DIFF??.5)))throw Error('Large camera differences, inspect report');
}finally{await browser.close()}

