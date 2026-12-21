// Render each direction both ways and read back the entire campus. Any
// shadow lost to culling, even a single texel over a distant roof, fails.
import {start} from './browser.mjs';
import assert from 'node:assert/strict';
const quality=process.env.QUALITY||'high';
const {browser,page,errors}=await start({width:800,height:560,mobile:quality==='low',
  query:'step&nopad&dpr=1&quality='+quality+(process.env.BAKE?'&rebake':'')});
try{
  const result=await page.evaluate(()=>{
    const {field,camera,shade,renderer}=window.__tg;
    const gl=renderer.getContext(),{map,stats}=shade,n=map.width;
    const out=new Uint8Array(n*n*4),ref=new Uint8Array(out.length);
    const checks=[];
    for(const [x,y,z] of [[.94,.05,.22],[.2,1,.13],[-.71,.55,-.23],[-.94,.13,.03]]){
      field.uniforms.uSunDir.value.set(x,y,z).normalize();
      const a=performance.now();
      shade.update(camera);
      const submitted=stats.treeSubmissions;
      renderer.readRenderTargetPixels(map,0,0,n,n,out);
      const b=performance.now();
      shade.update(camera,true);
      renderer.readRenderTargetPixels(map,0,0,n,n,ref);
      const c=performance.now();
      let changed=0,shadePixels=0;
      for(let i=0;i<ref.length;i+=4){
        if(ref[i]!==out[i])changed++;
        if(ref[i]>10)shadePixels++;
      }
      checks.push({sun:[x,y,z],changed,shadePixels,submitted,withoutCulling:stats.treeSubmissions,
        ms:[Math.round(b-a),Math.round(c-b)],error:gl.getError()});
    }
    return {n,trees:stats.trees,checks};
  });
  console.log(JSON.stringify(result));
  assert.equal(result.n,({low:2048,medium:3072,high:4096})[quality]);
  assert(result.trees>10000);
  for(const sample of result.checks){
    assert.equal(sample.error,0);
    assert.equal(sample.changed,0);
    assert(sample.shadePixels>15000);
    assert.equal(sample.withoutCulling,4*result.trees);
    assert(sample.submitted<1.45*result.trees);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

