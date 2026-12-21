// Inspect the actual scene pass, including close shots and contact shadows.
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';

const output=process.env.OUT||'/tmp/nit-social/light';
await mkdir(output,{recursive:true});
const server=await createServer({cacheDir:output+'/cache',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
  const mobile=!!process.env.MOBILE;
  const tab=await start({url,query:'step&nopad&dpr=1&quality='+(mobile?'low':'medium'),
    width:mobile?390:1280,height:mobile?844:800,mobile});
  browser=tab.browser;
  const {page,errors}=tab;
  await page.evaluate(()=>{
    const a=window.__tg;
    document.body.classList.add('playing');
    a.social.setCrowd(false);
    a.places.goTo('main-gate');a.tick(.033);
    window.sceneTiming=(crowd,frames)=>{
      const gl=a.renderer.getContext(),tap=new Uint8Array(4);
      const finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,tap);
      a.climate.theme('native');
      a.social.setCrowd(crowd);
      for(let k=0;k<5;k++)a.tick(1/30);
      finish();
      const t=performance.now();
      for(let k=0;k<frames;k++)a.tick(1/30);
      finish();
      const elapsed=performance.now()-t;
      const info=a.social.stats();
      const begin=performance.now();
      for(let i=0;i<110;i++)a.social.update(1/60,{visible:true,speed:0,yaw:a.walker.yaw});
      const cpu=(performance.now()-begin)/110;
      a.social.setCrowd(false);
      return {frame:elapsed/frames,update:cpu,people:info.visible,close:info.close,ambient:info.ambient,error:gl.getError()};
    };
    window.shoot=(theme,look,bearing,dist,level,height)=>{
      a.social.setLook(look);
      a.social.setColor(look.color);
      a.climate.theme(theme);
      for(let i=0;i<3;i++)a.tick(.05);
      const {x,y,z}=a.player;
      const yaw=a.walker.yaw;
      a.camera.position.set(x+Math.sin(yaw+bearing)*dist,y+height,z+Math.cos(yaw+bearing)*dist);
      a.camera.lookAt(x,y+level,z);
      a.camera.updateMatrixWorld();
      a.field.update(1/60,a.camera,false);
      a.frame.update(1/60,a.camera);
      a.social.update(1/60,{visible:true,yaw,speed:0});
      a.frame.render(a.scene,a.camera);
      return a.social.stats();
    };
  });
  if(process.env.TIMING){
    for(const crowd of [true,false,true]){
      const sample=await page.evaluate(flag=>window.sceneTiming(flag,18),crowd);
      console.log('Scene',crowd,sample);
      assert.equal(sample.error,0);
    }
  }
  const outfits=[
    {body:0,hair:3,skin:2,shirt:6,pants:1,bottom:3,color:'#eadcc0',pack:true,glasses:false},
    {body:1,hair:7,skin:3,shirt:7,pants:0,bottom:1,color:'#7a8962',pack:false,glasses:false}
  ];
  const shots=[
    ['body','native',.416,2.13,.954,1.458],['face','native',.45,.441,1.659,1.686],
    ['trainers','native',-.717,.713,.286,.291],['reverse','native',2.94,1.956,1.045,1.596],
    ['rain','monsoon',.531,1.952,.978,1.394],['sunset','gold',-.434,.875,1.532,1.656],
    ['night','night',-.634,1.687,1.21,1.517],
    ['collar','native',-.31,.656,1.374,1.465],
    ['ground','native',.18,1.347,.018,2.173]
  ];
  for(const [i,look] of outfits.entries())for(const [label,theme,...pose] of shots){
    const stats=await page.evaluate(args=>window.shoot(...args),[theme,look,...pose]);
    assert.equal(stats.visible,1);
    await page.screenshot({path:output+'/'+label+'-'+i+'.jpg',type:'jpeg',quality:96});
  }
  console.log('Rendered',outfits.length*shots.length,'game views');
  assert.equal(errors.length,0);
}finally{
  await browser?.close();
  await server.close();
}

