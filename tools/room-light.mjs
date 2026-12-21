import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='/tmp/nit-recon/inside';
mkdirSync(dir,{recursive:true});
const {page,browser,errors}=await start({width:1200,height:700,query:'step&quality=medium&view=first'});
try{
await page.evaluate(async()=>{
 const a=window.__tg;
 const [{createDirectory,groups},{buildWing},{BUILDINGS},{roomTextures}]=await Promise.all([import('/src/indoors/directory.js'),import('/src/indoors/wing.js'),import('/src/campus/map.js'),import('/src/indoors/kit.js')]);
 a.classes={createDirectory,groups,buildWing};
 a.directory=createDirectory({buildings:BUILDINGS,places:a.places,canStand:a.canStand});
 await roomTextures(a.field).ready.value;
 for(const c of a.scene.children)c.visible=c===a.sky.mesh;
 a.scene.onBeforeRender=()=>{};
 a.frame.indoors=1;
 a.frame.ev=.3;
});
for(const [id,hour,n,level] of [['h6',17.8,164,0],['h1',17,1,0],['h8',18.62,5,1],['h10',9.5,33,0],['gh3',7.9,2,0],['gh4',22,2,0]]){
 const result=await page.evaluate(([id,hour,n,level])=>{
  const a=window.__tg;
  a.kit?.dispose();
  const entry=a.directory.find(id),sections=a.classes.groups(entry),section=sections.find(g=>g.level===level);
  a.setHour(hour);
  const t=performance.now();
  const k=a.kit=a.classes.buildWing({...a,key:id,entry,sections,section,chooser:()=>{},change:()=>{},leave:()=>{}});
  const dt=performance.now()-t;
  const snap=pos=>{
    Object.assign(a.player,pos);
    const {x,z,yaw,pitch}=pos;
    a.camera.position.set(x,1.6,z);a.camera.rotation.set(pitch,yaw,0);
    a.camera.updateMatrixWorld(true);
    a.field.uniforms.uCamPos.value.copy(a.camera.position);
    a.frame.exposure=a.sky.exposure*1.27;
    a.field.uniforms.uEye.value=a.frame.exposure;
    a.sky.update(1/15,a.camera);
    for(let i=0;i<9;i++)k.update(.05,a.player);
    a.frame.render(a.scene,a.camera);
    return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
  };
  return [snap(k.start),snap(k.aimFor(n>=section.start&&n<=section.end?n:section.start)),dt,a.frame.stats];
 },[id,hour,n,level]);
 for(let j=0;j<2;j++)writeFileSync(dir+'/'+id+j+'.jpg',Buffer.from(result[j],'base64'));
 console.log(id,result[2],result[3].calls,result[3].triangles);
}
}finally{await browser.close();}
if(errors.length)process.exitCode=1;
