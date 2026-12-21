// Check what a real browser fetched, including the lazily opened room.
import {pitchView} from '../src/experience/pitch-camera.js';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const output=process.env.SHOTS;
if(output)mkdirSync(output,{recursive:true});
const mobile=!!process.env.MOBILE;
const quality=process.env.QUALITY||(mobile?'low':'high');
const {page,browser,errors}=await start({mobile,width:mobile?812:1120,height:mobile?390:628,
  query:'step&nopad&dpr=1&view=first&quality='+quality});
const capture=async name=>{
  const data=await page.evaluate(save=>{
    const a=window.__tg;
    for(let k=0;k<4;k++)a.tick(1/30);
    return save?a.renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]:null;
  },!!output);
  if(output)writeFileSync(output+'/'+name+'.jpg',Buffer.from(data,'base64'));
  await checkContext(page,name);
};
try{
  await page.evaluate(async()=>{
    const a=window.__tg;await a.field.materialsReady;
    a.climate.theme('native');a.climate.weather('clear');
    a.climate.hour(15.4);
    a.view={x:75.8,y:1.7,z:-63,turn:5,pitch:7,fov:62};
  });
  await capture('jubilee');
  await page.evaluate(()=>{window.__tg.view={x:565,y:1.49,z:23,turn:289,pitch:-14,fov:62};});
  await capture('avenue');
  await page.evaluate(view=>{window.__tg.view=view;},pitchView(0.321,-24.0811,0.56,135,-8,55));
  await capture('training');
  await page.evaluate(()=>{
    const a=window.__tg;
    a.view=null;
    if(!a.indoor.enter('gh3',{room:8}))throw Error('missing room');
    a.tick(.03);
  });
  await page.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>/\/(granite|weave|wood|terrazzo)\.jpg/.test(r.name)).length>=4);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await capture('room');
  const fetched=await page.evaluate(()=>{
    const images=performance.getEntriesByType('resource').filter(r=>/\/(textures|world)\//.test(r.name)&&r.name.endsWith('.jpg'));
    return images.map(r=>({path:new URL(r.name).pathname,bytes:r.encodedBodySize}));
  });
  const lite=quality==='low';
  const files=fetched.filter(r=>!r.path.endsWith('rough.jpg'));
  console.table(fetched);
  assert.deepEqual(files.map(r=>r.path.split('/').at(-1)).sort(),[
    'Ground103_Color.jpg','Ground103_NormalGL.jpg','asphalt.jpg','paving.jpg',
    'plaster.jpg','wood.jpg','weave.jpg','terrazzo.jpg','granite.jpg'].sort());
  assert.ok(files.every(r=>r.path.includes('/lite/')===lite&&r.bytes>0));
  const bytes=files.reduce((total,item)=>total+item.bytes,0);
  console.log({mobile,quality,bytes});
  if(lite)assert.ok(bytes<1_500_000);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

