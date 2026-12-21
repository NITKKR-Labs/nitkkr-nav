// Force a real renderer loss, then check that terrain textures, climate,
// opaque geometry and framebuffer data all come back on the next frame.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
const mobile=!!process.env.MOBILE,folder=process.env.SHOTS;
if(folder)mkdirSync(folder,{recursive:true});
const {browser,page,errors}=await start({mobile,width:mobile?390:1200,height:mobile?844:685,
  query:'step&nopad&dpr=1&quality='+(mobile?'low':'high')});
try{
  await page.evaluate(async()=>{
    const a=window.__tg;
    await a.field.materialsReady;
    a.climate.theme('gold');a.climate.weather('after');a.ui.travel('main-gate');
    for(let i=0;i<8;i++)a.tick(1/30);
    // Identify lazy survey textures by descriptor. Don't read their data,
    // which would itself expand a buffer and invalidate this memory test.
    const uploads={};
    const hooks=new Set();
    for(const obj of [a.roads,a.lamps,a.field.ground]){
      for(const [key,u] of Object.entries(obj?.material?.uniforms??obj?.uniforms??{})){
        const t=u.value;
        if(!t?.image||!Object.getOwnPropertyDescriptor(t.image,'data')?.get||hooks.has(t))continue;
        hooks.add(t);
        const fn=t.onUpdate;
        uploads[key]=0;
        t.onUpdate=function(...args){uploads[key]++;return fn.apply(this,args)};
      }
    }
    window.resumeFrame=(after)=>{
      const gl=a.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      for(let i=0;i<4;i++)a.tick(0);
      const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let light=0,sum=0,changed=0;
      for(let i=0;i<pixels.length;i+=4){
        light+=pixels[i+1];
        if(after){
          const gap=Math.max(...[0,1,2].map(k=>Math.abs(pixels[i+k]-window.original[i+k])));
          sum+=gap;
          if(gap>12)changed++;
        }
      }
      if(!after)window.original=pixels;
      const jpg=a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
      return {jpg,light:light/w/h,err:sum/w/h,pct:100*changed/w/h,uploads,calls:a.frame.stats.calls,tris:a.frame.stats.triangles};
    };
  });
  const capture=async key=>{
    const {jpg,...stats}=await page.evaluate(a=>window.resumeFrame(a),key!=='before');
    if(folder)writeFileSync(folder+'/'+key+'.jpg',Buffer.from(jpg,'base64'));
    console.log(key,stats);
    await checkContext(page,key);
    return stats;
  };
  const before=await capture('before');
  for(let i=1;i<=+(process.env.CYCLES||1);i++){
    await page.evaluate(()=>new Promise((resolve,reject)=>{
      const a=window.__tg,canvas=a.renderer.domElement,gl=a.renderer.getContext();
      const extension=gl.getExtension('WEBGL_lose_context');
      if(!extension)throw Error('Missing WEBGL_lose_context');
      const timer=setTimeout(()=>reject(Error('Context restore timed out')),45000);
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>extension.restoreContext(),250)},{once:true});
      canvas.addEventListener('webglcontextrestored',()=>{
        clearTimeout(timer);
        requestAnimationFrame(()=>resolve(true));
      },{once:true});
      extension.loseContext();
    }));
    const after=await capture('restored'+i);
    assert.ok(after.light>10&&after.calls>=before.calls*.96);
    assert.ok(Object.keys(after.uploads).length>=4&&Object.values(after.uploads).every(x=>x>=i),'expected four restored survey textures');
    assert.ok(after.err<2&&after.pct<3,'scene changed after WebGL restore');
  }
  if(errors.length)throw Error(errors.join(', '));
}finally{await browser.close()}
