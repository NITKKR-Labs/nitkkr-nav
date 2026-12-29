// Compare the scene buffer, before the sky grade, line work and camera
// effects. A post-processing change alone must not pass this test.
import assert from 'node:assert/strict';
import {start} from './browser.mjs';

const mobile=!!process.env.MOBILE;
const {page,browser,errors}=await start({
  width:mobile?390:896,height:mobile?844:504,mobile,
  query:'step&skip=1&nopad&dpr=1&date=2026-06-10&quality='+(mobile?'low':'high')
});
try{
  const samples=await page.evaluate(async()=>{
    const a=window.__tg,f=a.frame,r=a.renderer,t=f.rtScene,gl=r.getContext();
    await a.field.materialsReady;
    const half=t.texture.type===a.THREE.HalfFloatType;
    const BufferType=half?Uint16Array:Uint8Array;
    const side=160, size=side*side;
    function pixels(art,strength){
      a.climate.art(art,strength);
      f.cut();
      f.render(a.scene,a.camera);
      const data=new BufferType(size*4);
      r.readRenderTargetPixels(t,(t.width-side)>>1,(t.height-side)>>1,side,side,data);
      return data;
    }
    function compare(left,right){
      let changed=0;
      for(let i=0;i<left.length;i+=4){
        for(let j=i;j<i+3;j++){
          if(half&&(right[j]&0x7c00)===0x7c00)throw Error('Non-finite colour');
        }
        if(left[i]!==right[i]||left[i+1]!==right[i+1]||left[i+2]!==right[i+2])changed++;
      }
      return changed/size;
    }
    const views=[
      ['Avenue',472,-5.3,276,'after',17.76],
      ['Court',-94,-179,327,'clear',19.6],
      ['Pitch',92.2,-287.3,253,'clear',16.5],
      ['Pool',214,-298,273,'clear',15.5],
      ['Lake',-332,555,70,'rain',17.76],
      ['Footpath',442,-14,277,'clear',14.5]
    ];
    return views.map(([surface,x,z,turn,weather,hour])=>{
      a.view={x,y:1.58,z,turn,pitch:-50,fov:48};
      a.climate.weather(weather);a.climate.hour(hour);
      a.climate.art('real',1);
      for(let i=0;i<10;i++)a.tick(.04);
      const base=pixels('real',1);
      const repeat=compare(base,pixels('real',1));
      const ink=pixels('anime',1),halfway=pixels('anime',.5);
      const changed=compare(base,ink);
      const between=Math.min(compare(base,halfway),compare(ink,halfway));
      const reset=compare(base,pixels('anime',0));
      return {surface,repeat,changed,between,reset,error:gl.getError()};
    });
  });
  console.table(samples);
  assert.deepEqual(errors,[]);
  for(const s of samples){
    assert.equal(s.error,0,s.surface);
    assert.ok(s.repeat<.005,s.surface+' moved during the control render');
    assert.ok(s.changed>.45&&s.between>.4,s.surface+' lost its painted material');
    assert.ok(s.reset<.005,s.surface+' retained pigment at zero strength');
  }
}finally{await browser.close();}
