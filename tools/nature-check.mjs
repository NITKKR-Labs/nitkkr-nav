// Headless landscape regression stills, optional synchronised frame timings.
// Start Vite, then node tools/nature-check.mjs road lake dusk --bench --motion
import { start } from './browser.mjs';
import { styleOf } from '../src/experience/art.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const out = process.env.OUT || '/tmp/nit-nature';
const options = process.argv.slice(2);
const flags = new Set(options.filter(s=>s.startsWith('--')));
const mobile = flags.has('--phone');
const width = +(process.env.W || (mobile ? 780 : 1280));
const height = +(process.env.H || (mobile ? 420 : 720));
const views = {
  seasonalLake:{x:-329,z:597,y:1.65,turn:329,pitch:-6,theme:'garden'},
  gold:{rel:true,x:0,z:0,y:1.65,turn:0,pitch:-2,theme:'gold'},
  h8:{x:229.6,z:698.15,y:2.37,turn:19,pitch:-3,fov:60},
  amber:{rel:true,x:0,z:0,y:1.65,turn:0,pitch:0,hour:19.4,season:1},
  cherry:{rel:true,x:0,z:0,y:1.65,turn:0,pitch:2,hour:8.1,season:-1},
  eye:{rel:true,x:0,z:0,y:1.68,turn:0,pitch:-2},
  road:{x:550,z:8,y:6,turn:261,pitch:-9},
  lake:{x:-329,z:597,y:1.65,turn:329,pitch:-6},
  approach:{x:-327,z:599,y:1.65,turn:329,pitch:-8},
  reeds:{x:-310,z:571,y:1.55,turn:30,pitch:-9},
  hedge:{x:435,z:-1,y:1.35,turn:259,pitch:-24},
  water:{x:-326,z:596,y:1.44,turn:329,pitch:-12,fov:54},
  bank:{x:-334,z:592,y:1.68,turn:337,pitch:-9,fov:49},
  geese:{x:-331,z:594,y:1.37,turn:17,pitch:-15,fov:31},
  pool:{x:217,z:-269,y:1.65,turn:355,pitch:-9},
  poolside:{x:200,z:-304,y:1.65,turn:95,pitch:-9},
  jets:{x:114,z:13,y:1.68,turn:55,pitch:-4,theme:"garden"},
  basin:{x:117,z:13,y:1.68,turn:43,pitch:-6},
  sunset:{x:-318,z:591,y:2.01,turn:291,pitch:0,hour:20.08},
  grass:{x:237,z:-16,y:.6,turn:202,pitch:-13},
  ponds:{x:-330,z:420,y:45,turn:225,pitch:-25},
  overview:{x:40,z:120,y:428,turn:318,pitch:-37},
  drone:{x:320,z:410,y:125,turn:322,pitch:-28},
  academic:{x:-20,z:-30,y:1.68,turn:165,pitch:4},
  dusk:{rel:true,x:0,z:0,y:1.6,turn:0,pitch:6,hour:19.7},
  sky:{x:185,z:380,y:32,turn:174,pitch:26},
  rain:{x:-328,z:598,y:1.65,turn:316,pitch:-6,wet:1,cloud:1},
  snow:{x:550,z:8,y:4,turn:261,pitch:-6,snow:1,cloud:.8},
  night:{x:-329,z:597,y:1.65,turn:329,pitch:-6,hour:22.5},
  painted:{rel:true,x:0,z:0,y:1.68,turn:0,pitch:-2,art:'storybook'},
  skyPaint:{x:-329,z:597,y:4.1,turn:137,pitch:31,art:'storybook'},
  anime:{rel:true,x:0,z:0,y:1.68,turn:0,pitch:-2,art:'anime'},
  sunrise:{x:-359,z:566,y:2.4,turn:81,pitch:5,hour:5.2},
  flight:{x:-344,z:577,y:1.54,turn:29,pitch:4,fov:36,track:true},
  skyRain:{x:185,z:380,y:32,turn:174,pitch:26,wet:1},
  high:{x:320,z:410,y:250,turn:322,pitch:-12},
  verge:{x:228,z:695,y:1.56,turn:157,pitch:12},
  shore:{x:-331,z:594,y:1.64,turn:31,pitch:-17,fov:57},
  mulch:{x:-329,z:597,y:.94,turn:315,pitch:-37,fov:49},
  mulchAutumn:{x:-329,z:597,y:.94,turn:315,pitch:-37,fov:49,season:1},
  leaf:{x:229.6,z:698.15,y:2.32,turn:58,pitch:-5,fov:42},
  leafSpring:{x:229.6,z:698.15,y:2.32,turn:58,pitch:-5,fov:42,season:-1},
  bark:{x:237,z:-16,y:1.61,turn:203,pitch:-6,fov:56},
  ...JSON.parse(process.env.VIEWS||'{}')
};
const names=options.filter(s=>!s.startsWith('--'));
if (!names.length) names.push(...Object.keys(views));
mkdirSync(out,{recursive:true});
const query = 'step&nopad&dpr=1&quality='+(process.env.QUALITY||(mobile?'low':'medium'))+(process.env.QUERY||'');
const {browser,page,errors}=await start({width,height,mobile,query});
try {
 await page.waitForFunction(()=>window.__tg.sky.uniforms.uSkyReady?.value===1&&
   window.__tg.sky.uniforms.uEveningReady?.value===1,null,{timeout:8000});
 const loaded=await page.evaluate(async()=>{
   const a=window.__tg;
   await a.nature.ready;
   const ground=a.field.ground.uniforms;
   const {uSkyReady, tSkyDay, tSkyDawn, tSkyDusk, tEvening}=a.sky.uniforms;
   return [uSkyReady.value,...[tSkyDay,tSkyDawn,tSkyDusk,ground.tSoil,ground.tSoilN,
     ground.tDirt,ground.tDirtN,tEvening,a.field.uniforms.tCanopy].map(s=>s.value.image.width)];
 });
 assert.equal(loaded[0],1,'Sky failed to decode');
 assert.ok(loaded.slice(1).every(width=>width>1),'Fallback texture in use');
 const lite=mobile || process.env.QUALITY==='low';
 assert.deepEqual(loaded.slice(4,6),lite?[416,320]:[896,640],'Turf profile');
 assert.equal(loaded.at(-2),lite?1024:2048,'Evening profile');
 assert.equal(loaded.at(-1),lite?512:1024,'Leaf atlas profile');
 console.log('Loaded texture widths',loaded.slice(1).join(' '));
 if(flags.has('--walk')) {
   const walk=await page.evaluate(()=>{
     const a=window.__tg;
     const probe=a.camera.clone(),times=[];
     const near=['Folded leaves','Dry leaves, petals and pebbles'].map(label=>a.nature.group.getObjectByName(label));
     const sample=()=>{
       let hash=0;
       for(const mesh of near) {
         const g=mesh.geometry;
         const data=g.attributes.aStart.data;
         for(let i=0;i<g.instanceCount*data.stride;i++)hash=Math.imul(hash,31)+Math.round(data.array[i]*4096)|0;
       }
       return hash;
     };
     function move(x,z) {
       probe.position.set(x,1.65,z);
       const start=performance.now();
       a.nature.update(0,probe,true);
       times.push(performance.now()-start);
     }
     move(237,-16);
     const start=sample();
     for(let i=0;i<96;i++)move(237+38*Math.sin(i*.11),-16+18*Math.cos(i*.17));
     move(237,-16);
     if(start!==sample()||!start)throw Error('Plant layout changed when returning to the same patch');
     times.sort((a,b)=>a-b);
     return {median:times[49],p95:times[93]};
   });
   console.log('CPU patch checks',walk);
 }
 for (const name of names) {
   const view=views[name];
   if (!view) throw new Error('Unknown view '+name);
   const [result,photo]=await page.evaluate(({view,bench,motion,details})=>{
     const a=window.__tg, {renderer}=a;
     a.view=view;
     const mode=view.theme??(view.season===1?'autumn':view.season===-1?'garden':view.snow?'snow':view.wet?'monsoon':'native');
     a.climate.theme(mode);a.climate.art(view.art??(view.real===0?'storybook':'real'),1);
     if(view.weather) a.climate.weather(view.weather);
     if(view.hour!==undefined || mode==='native') a.setHour(view.hour ?? 14.5);
     const uniforms=a.field.uniforms;
     if(view.track) {
       // The flight position changes with the number of preceding views.
       a.tick(1/60);
       const flock=a.nature.group.getObjectByName('Flights over the campus');
       if(flock.count<3) throw Error('Missing flock');
       const m=new a.THREE.Matrix4();
       flock.getMatrixAt(1,m);
       const p=new a.THREE.Vector3().setFromMatrixPosition(m);
       const a0=Math.atan2(m.elements[2],m.elements[0]);
       a.view={x:p.x-8*Math.sin(a0),z:p.z+8*Math.cos(a0),y:p.y-.7,
         turn:a0*180/Math.PI,pitch:5,fov:view.fov};
     }
     const original=renderer.render;
     let info;
     renderer.render=function(scene,...args){
       original.call(this,scene,...args);
       if(scene===a.scene) info={...renderer.info.render};
     };
     const gl=renderer.getContext(),sample=new Uint8Array(4);
     const finish=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
     for(let i=0;i<4;i++)a.tick(1/60);
     finish();
     const n=bench?20:1;
     const t=performance.now();
     for(let i=0;i<n;i++)a.tick(1/60);
     finish();
     const time=Math.round((performance.now()-t)/n*10)/10;
     renderer.render=original;
     const canvas=renderer.domElement;
     const stats={};
     for (const [key,root] of [['trees',a.trees.group],['grass',a.field.group],['buildings',a.buildings],['things',a.things.group]]){
       let sum=0;
       const frustum = new a.THREE.Frustum().setFromProjectionMatrix(new a.THREE.Matrix4().multiplyMatrices(a.camera.projectionMatrix,a.camera.matrixWorldInverse));
       root.traverseVisible(mesh=>{
         const g=mesh.geometry;
         if(!g || mesh.frustumCulled&&!frustum.intersectsObject(mesh))return;
         sum+=Math.floor((g.index?.count??g.attributes.position.count)/3)*(g.instanceCount??mesh.count??1);
       });
       stats[key]=sum;
     }
     const photo=canvas.toDataURL('image/jpeg',0.955).split(',')[1];
     const group=a.nature.group;
     const pond=group.getObjectByName('Campus ponds and NIT Lake').material.uniforms;
     const lake=pond.uReflect.value,pool=uniforms.uPoolReflect.value;
     if(lake>.5||pool>.5) {
       const mirror=pond.tReflection.value.image;
       if((mirror.height>mirror.width)!==(a.camera.aspect<1))throw Error('Mirror orientation');
     }
     const flying=group.getObjectByName('Flights over the campus');
     const butterflies=group.getObjectByName('Butterflies');
     const spray=group.getObjectByName('Seasonal fountain');
     const near=['Folded leaves','Dry leaves, petals and pebbles'].map(label=>group.getObjectByName(label));
     const patch=near.map(mesh=>mesh.visible&&mesh.parent.visible?mesh.geometry.instanceCount:0);
     const profile=[];
     if(details && near[0].parent.visible) {
       const versions=near.map(mesh=>mesh.geometry.attributes.aStart.data.version);
       for(const mesh of near) {
         const g=mesh.geometry;
         const data=g.attributes.aStart.data;
         if(!data.array.every(Number.isFinite)||g.instanceCount>data.count) throw Error('Patch buffer invalid');
         if(g.attributes.normal&&!g.attributes.normal.array.every(Number.isFinite))throw Error('Invalid leaf normal');
       }
       // Alternate the order to make shader warm-up less influential.
       // Only drawing differs. The update and simulator run either way.
       const masks=near.map(mesh=>mesh.layers.mask);
       for(const enabled of [false,true,true,false]) {
         near.forEach((mesh,i)=>mesh.layers.mask=enabled?masks[i]:0);
         const start=performance.now();
         for(let i=0;i<16;i++)a.tick(1/60);
         finish();
         profile.push(Math.round((performance.now()-start)/16*100)/100);
       }
       near.forEach((mesh,i)=>{
         mesh.layers.mask=masks[i];
         if(mesh.geometry.attributes.aStart.data.version!==versions[i]) throw Error('Static patch re-upload');
       });
     }
     if(motion) {
       const geese=group.getObjectByName('Lake geese');
       a.nature.update(0,a.camera,true);
       if(flying.visible||butterflies.visible||spray.visible) throw Error('Reduced motion');
       const poses=geese.instanceMatrix.array.slice();
       const time=uniforms.uTime.value;
       uniforms.uTime.value+=.001;
       a.nature.update(0,a.camera,true);
       uniforms.uTime.value=time;
       if(poses.some((v,i)=>v!==geese.instanceMatrix.array[i])) throw Error('Reduced motion geese');
       a.nature.update(0,a.camera,false);
       if(!pond.uFlock.value.every(v=>v.toArray().every(Number.isFinite))) throw Error('Wake position');
     }
     const error=gl.getError();
     return [{time,info,stats,real:uniforms.uRealism.value,ink:uniforms.uCastInk.value,sky:a.sky.uniforms.uSkyReady.value,
       lake,pool,error,flock:flying.count,insects:butterflies.count,spray:spray.visible,patch,profile},photo];
   },{view,bench:flags.has('--bench'),motion:flags.has('--motion'),details:flags.has('--details')});
   assert.ok(result.patch[0]<=(lite?64:182) && result.patch[1]<=(lite?425:1450),'Patch capacities');
   if(['overview','drone'].includes(name)) assert.deepEqual(result.patch,[0,0],'Patch visibility');
   assert.equal(result.error,0,'WebGL at '+name);
   assert.ok(result.info.triangles>0 && photo.length>300,'Missing frame '+name);
   if(name==='lake' || name==='water') assert.ok(result.lake>.9 && result.pool===0,'Lake reflection');
   if(name==='pool') assert.ok(result.pool>.9 && result.lake===0,'Pool reflection');
   // Both street-level styles retain fine ground cover. Only Anime
   // layers brush strokes over it. Storybook uses a softer light mix.
   if(['painted','anime'].includes(name)){
     assert.equal(result.real,styleOf(view.art).realism??1,'Palette mix');
     assert.equal(result.ink,name==='anime'?1:0,'Ink on foliage');
     assert.ok(result.patch[1]>0,'Ground cover missing at eye level');
   }
   if(name==='jets' && flags.has('--motion')) assert.equal(result.spray,true,'Spring fountain');
   if(name==='lake' && flags.has('--motion')) assert.ok(result.flock>=3,'Lake wildlife');
   if(['night','rain','snow'].includes(name)) assert.equal(result.flock,0,'Wildlife in adverse weather or darkness');
   console.log(name,result);
   writeFileSync(join(out,(mobile?'phone-':'')+name+'.jpg'),Buffer.from(photo,'base64'));
 }
 if(errors.length)process.exitCode=1;
}finally{await browser.close()}
