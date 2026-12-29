// With Vite running, node tools/water-pass-check.mjs [--phone]
// Confirm a real draw of the mapped structures, correct mirror selection,
// reused allocation, dormant passes and reprojection during motion.
import { start } from './browser.mjs';
import assert from 'node:assert/strict';

const phone=!!process.env.MOBILE||process.argv.includes('--phone');
const {browser,page,errors}=await start({
  mobile:phone,width:phone?412:1134,height:phone?836:662,
  query:'step&skip=1&nopad&dpr=1&art=anime&quality='+(phone?'low':'high'),
});
try {
  const result=await page.evaluate(async()=>{
    const a=window.__tg,{renderer,camera,field,nature}=a;
    await Promise.all([nature.ready,field.materialsReady]);
    a.climate.calendar('2026-05-06');
    a.climate.art('anime',1);
    a.climate.weather('clear');
    a.climate.hour(16);
    a.setThird(false);
    a.social.setCrowd(false);
    const u=field.uniforms,gl=renderer.getContext();
    const water=nature.group.getObjectByName('Campus ponds and NIT Lake').material.uniforms;
    const lake={x:-325,z:595,y:1.36,turn:329,pitch:-3,fov:53};
    const pool={x:202,z:-300,y:1.6,turn:98,pitch:-5,fov:58};
    const update=()=>a.tick(1/60);
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    const raw=renderer.render,direct=renderer.renderBufferDirect;
    const source=new Set();
    a.buildings.getObjectByName('A17').traverse(m=>{if(m.isMesh)source.add(m.geometry);});
    let current=null,target=null;
    const log=[];
    renderer.renderBufferDirect=function(cam,scene,geometry,material,obj,group){
      if(current){
        if(source.has(geometry))current.rooms=true;
        if(obj.isInstancedMesh&&geometry.hasAttribute('aHead'))current.trees+=obj.count;
        check(!geometry.hasAttribute('court'),'recursive pool draw');
      }
      return direct.call(this,cam,scene,geometry,material,obj,group);
    };
    renderer.render=function(scene,cam){
      if(!['Pool reflection','Lake reflection'].includes(scene.name))return raw.call(this,scene,cam);
      target??=this.getRenderTarget();
      check(target===this.getRenderTarget(),'allocated another mirror');
      check(u.uCamPos.value.distanceTo(cam.position)<1e-7,'wrong virtual eye');
      const before={...this.info.render};
      current={name:scene.name,rooms:false,trees:0,pixels:target.viewport.z*target.viewport.w};
      raw.call(this,scene,cam);
      current.calls=this.info.render.calls-before.calls;
      current.triangles=this.info.render.triangles-before.triangles;
      log.push(current);
      current=null;
    };
    function view(pose){
      const position=u.uCamPos.value;
      const prior=renderer.getRenderTarget();
      const count=log.length;
      a.view={...pose};
      update();
      check(gl.getError()===gl.NO_ERROR,'WebGL error');
      check(position===u.uCamPos.value&&position.distanceTo(camera.position)<1e-6,'eye not restored');
      check(prior===renderer.getRenderTarget(),'target not restored');
      return log.slice(count);
    }
    const first=view(pool)[0];
    check(!u.uPoolBody.value&&!u.tPoolBody.value,'empty pool allocated a body pass');
    check(first?.rooms&&first.trees>0,'poolside building or trees missing');
    check(u.uPoolReflect.value>.99&&!water.uReflect.value,'wrong pool weight');
    const prior=log.length;
    for(let i=0;i<60;i++){
      update();
      await new Promise(requestAnimationFrame);
    }
    const stationary=log.length-prior;
    check(stationary>=7&&stationary<=16,'unexpected mirror pace');
    check(!view({x:196,z:-300,y:1.6,turn:273,pitch:3,fov:58}).length,'pool behind camera');
    check(!u.uPoolReflect.value,'stale pool');
    check(!view({...pool,y:.065}).length,'submerged eye');
    const shore=view(lake)[0];
    check(shore?.trees>0&&shore.name==='Lake reflection','lake pass missing');
    check(!u.uPoolReflect.value&&water.uReflect.value>.99,'stale pool at lake');
    const priorMatrix=water.uReflection.value.clone();
    camera.setViewOffset(1200,800,290,40,760,696);
    nature.update(.001,camera);
    check(!priorMatrix.equals(water.uReflection.value),'lens shift not reflected');
    camera.clearViewOffset();
    nature.update(.001,camera);
    const initial=log.length;
    for(let i=0;i<30;i++){
      a.view.turn+=1.1;
      a.view.x+=.014;
      update();
      await new Promise(requestAnimationFrame);
    }
    check(log.length>initial&&log.length<=initial+15,'invalid pan pacing');
    const pan=log.length-initial;
    a.climate.hour(22);
    check(view(pool)[0]?.rooms,'poolside building lost at night');
    check(!view({x:0,z:0,y:1.6,turn:14,pitch:-6,fov:59}).length,'rendered mirror away from water');
    check(!water.uReflect.value&&!u.uPoolReflect.value,'stale mirror');
    renderer.render=raw;
    renderer.renderBufferDirect=direct;
    return {target:[target.width,target.height],stationary,pan,first,shore};
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.target,phone?[190,304]:[640,400]);
  console.log(result);
}finally{await browser.close();}
