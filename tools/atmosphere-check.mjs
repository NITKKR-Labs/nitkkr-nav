// Run against the local game server with URL=http://127.0.0.1:5189/.
// QUALITY=low checks that the optional light target stays disabled.
import {start} from './browser.mjs';
import assert from 'node:assert/strict';

const quality=process.env.QUALITY||'medium';
const {page,browser,errors}=await start({
  width:960,height:540,query:'step&skip=1&nopad&dpr=1&quality='+quality
});
try {
  const stats=await page.evaluate(async()=>{
    const a=window.__tg;
    await Promise.all([a.field.materialsReady,a.nature.ready]);
    const {frame,renderer,THREE}=a;
    a.social.setCrowd(false);
    a.climate.art('real',1);
    const gate={x:544,z:14,y:1.65,turn:281,pitch:5,fov:62};
    function set(hour,weather,view=gate){
      a.climate.portal({hour,weather,theme:weather==='gold'?'gold':'native',date:'2026-06-10'});
      a.view=view;
      for(let i=0;i<3;i++)a.tick(1/30);
    }
    set(18.12,'gold');
    if(!frame.features)return {features:false,hdr:frame.hdr,gl:renderer.getContext().getError()};
    // Read only air scattering. Contact shadows and bounce share the same
    // target and could otherwise mask a black or incorrectly lit volume.
    const target=frame.rtLight;
    const data=new Uint16Array(target.width*target.height*4);
    const sample=()=>{
      frame.ao=frame.bounce=0;
      frame.shafts=1;
      frame.render(a.scene,a.camera);
      renderer.readRenderTargetPixels(target,0,0,target.width,target.height,data);
      const values=new Float32Array(data.length/4);
      for(let i=0;i<values.length;i++)values[i]=THREE.DataUtils.fromHalfFloat(data[i*4+1]);
      return values;
    };
    function measure(values){
      let sum=0,peak=0,bad=0;
      for(const v of values){
        if(!Number.isFinite(v)||v<0)bad++;
        else{sum+=v;peak=Math.max(peak,v);}
      }
      return {mean:sum/values.length,peak,bad};
    }
    const sun=sample();
    // Switch off the local, leaf-resolving depth map for a matched control.
    const near=a.field.uniforms.uCloseLight.value,previous=near.x;
    let broad;
    try{
      near.x=0;
      broad=sample();
    }finally{
      near.x=previous;
    }
    let delta=0;
    for(let i=0;i<sun.length;i++)delta+=Math.abs(sun[i]-broad[i]);
    const stats={sun:measure(sun),broad:measure(broad),near:previous,delta:delta/sun.length};
    set(18.12,'gold',{...gate,turn:101});
    stats.away=measure(sample());
    set(16.3,'storm');
    stats.storm=measure(sample());
    set(22,'clear');
    stats.night=measure(sample());
    set(15.2,'clear',{...gate,y:82,pitch:-15});
    stats.aerial=measure(sample());
    return {features:true,hdr:frame.hdr,...stats,gl:renderer.getContext().getError()};
  });
  console.log(JSON.stringify(stats));
  assert.deepEqual(errors,[]);
  assert.equal(stats.gl,0);
  assert.equal(stats.features,stats.hdr&&quality!=='low');
  if(stats.features){
    for(const key of ['sun','broad','away','storm','night','aerial'])assert.equal(stats[key].bad,0,key);
    assert(stats.sun.peak>.01,'The canopy should admit visible sunset light');
    assert(stats.near>0&&stats.delta>.001,'Fine shadow geometry should change the scatter');
    assert(stats.sun.mean>2*stats.away.mean,'The air should brighten toward the sun');
    for(const key of ['storm','night','aerial'])assert.equal(stats[key].peak,0,key);
  }
}finally{
  await browser.close();
}
