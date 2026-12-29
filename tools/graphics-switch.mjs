// Force deterministic tier boundaries on the real renderer. The cadence
// tests separately cover when Auto should cross these boundaries.
import assert from 'node:assert/strict';
import {start} from './browser.mjs';

const mobile=!!process.env.MOBILE;
const viewport=mobile?{width:390,height:844}:{width:1280,height:720};
const {page,browser,errors}=await start({...viewport,mobile,
  query:'step&skip=1&nopad&view=third&quality=high&hour=16&weather=clear&dpr='+(mobile?1.35:1)});
try{
  const samples=await page.evaluate(async()=>{
    const a=window.__tg;
    await a.field.materialsReady;
    a.ui.travel('main-gate');
    for(let i=0;i<6;i++)a.tick(.03);
    return a.frame.hdr?a.frame.maxSamples:0;
  });
  const targets=[];
  for(let i=0;i<12;i++){
    if(i===4)await page.setViewportSize(mobile?{width:844,height:390}:{width:1032,height:634});
    if(i===8)await page.setViewportSize(viewport);
    const msaa=i%2?samples:0;
    const row=await page.evaluate(({i,msaa})=>{
      const a=window.__tg,f=a.frame,gl=a.renderer.getContext();
      Object.defineProperty(a.pixels,'samples',{configurable:true,value:msaa});
      if(i===4)a.ui.travel('fountain-bridge');
      if(i===8)a.ui.travel('football-ground');
      for(let j=0;j<4;j++)a.tick(.03);
      const {width,height,depthTexture}=f.rtScene;
      const rgba=new Uint8Array(4);
      gl.readPixels(width>>1,height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      return {msaa:f.msaa,enhanced:f.enhanced,fxaa:f.fxaa,canvas:[a.canvas.width,a.canvas.height],
        scene:[width,height],depth:[depthTexture.image.width,depthTexture.image.height],
        light:f.rtLight.width,far:a.visibility.scale,shadow:a.shade.local.stats.radius,
        colour:rgba[0]+rgba[1]+rgba[2],error:gl.getError(),texture:f.rtScene.texture.uuid};
    },{i,msaa});
    assert.equal(row.error,0);
    assert.ok(row.colour>0);
    assert.deepEqual(row.scene,row.depth);
    assert.deepEqual(row.scene,row.canvas);
    assert.equal(row.msaa,msaa);
    assert.equal(row.enhanced,msaa>0);
    assert.equal(row.fxaa>0,!msaa);
    assert.equal(row.far,mobile?368:532);
    assert.equal(row.light,Math.max(1,Math.round(row.canvas[0]*(msaa?.67:.5))));
    assert.ok(Math.abs(row.shadow-(msaa?34*2048/3072:34))<.01);
    if(i%4<2)targets[i%2]=row.texture;
    else assert.equal(row.texture,targets[i%2]);
  }
  const status=await page.evaluate(()=>{
    const a=window.__tg,f=a.frame,gl=a.renderer.getContext();
    let disposed=0;
    if(f.enhanced){
      const spare=f.rtScene;
      spare.addEventListener('dispose',()=>disposed++);
      f.releaseStandby();
      if(disposed)throw Error('Released active frame');
      f.enhance(0);
      f.releaseStandby();
      f.releaseStandby();
    }
    Object.defineProperty(a.pixels,'samples',{configurable:true,value:0});
    a.climate.art('real',1);
    a.climate.weather('clear');
    a.climate.hour(15);
    a.tick(.03);
    const day=a.lamps.visible;
    const camera=a.camera,dir=a.field.uniforms.uSunDir.value;
    function aim(sign){
      camera.lookAt(camera.position.clone().addScaledVector(dir,sign));
      camera.updateMatrixWorld(true);
      f.render(a.scene,camera);
      return f.stats.sunProbe;
    }
    const sun=[aim(1),aim(-1),aim(1)];
    camera.setViewOffset(1600,900,10,0,450,900);
    sun.push(aim(1));
    camera.clearViewOffset();
    a.climate.hour(23);
    a.tick(.03);
    return {day,night:a.lamps.visible,sun,hdr:f.hdr,late:f.stats.sunProbe,disposed,gl:gl.getError()};
  });
  assert.equal(status.gl,0);
  assert.equal(status.disposed,samples?1:0);
  assert.equal(status.day,false);
  assert.equal(status.night,true);
  assert.equal(status.late,false);
  if(status.hdr)assert.deepEqual(status.sun,[true,false,true,false]);
  assert.deepEqual(errors,[]);
  console.log('Verified 12 transitions and two resizes', {mobile,samples});
}finally{await browser.close();}
