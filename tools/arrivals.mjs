// Contact views for the map, using the game's own walking cameras.
// Optional candidate rows are [label,x,z,face,lookUpDegrees,first].
import {mkdirSync,writeFileSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import assert from 'node:assert/strict';
const e=process.env,mobile=!!e.MOBILE,out=e.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const {page,browser,errors}=await start({mobile,
  width:+e.WIDTH||(mobile?390:780),height:+e.HEIGHT||(mobile?844:445),
  query:'step&quality='+(e.QUALITY||'medium')+'&dpr=1&nopad'});
try{
 const init=await page.evaluate(async()=>{
   const a=window.__tg;
   await a.field.materialsReady;
   a.climate.theme('native');a.climate.calendar('2026-04-27');a.climate.hour(15.75);
   const entries=a.buildings.children.flatMap(b=>(b.userData.entrances||[]).map(({x,z,y,destination})=>
      [destination,+x.toFixed(3),+z.toFixed(3),y]));
   return {entries,ids:a.places.list.map(p=>p.id)};
 });
 console.log('entries',init.entries);
 const rows=e.CANDIDATES?JSON.parse(e.CANDIDATES):(e.PLACES?.split(',')||init.ids).map(id=>[id]);
 const checks=[];
 for(const [i,row] of rows.entries()){
   const shot=await page.evaluate(({row,capture,eye})=>{
     const [id,x,z,face,up,first]=row;
     const a=window.__tg;
     a.setThird(first==null?!eye:!first);
     if(x==null)a.places.goTo(id);
     else{
       a.arriveAt(x,z,face,0,false,up);
     }
     for(let k=0;k<8;k++)a.tick(.033);
     const canvas=a.renderer.domElement,cam=a.camera.position;
     const distance=Math.hypot(cam.x-a.player.x,cam.z-a.player.z);
     // A 2.8 m arm projects to less than 2.8 m on the ground when
     // looking up at a building. Check the actual arm and clear line
     // of sight independently of the horizontal shoulder offset.
     const follow=a.follow;
     const expected=Math.hypot(follow.want*Math.cos(follow.pitch),
       follow.side*follow.lean*Math.min(1,follow.want/6.4));
     const obstructed=a.isThird()&&(Math.abs(follow.want-2.8)>.001||
       follow.near<.99||Math.abs(distance-expected)>.035);
     return {id,x:a.player.x,z:a.player.z,stand:a.canStand(a.player.x,a.player.z),
       obstructed,arm:follow.want,clearance:follow.near,
       eye:a.eyeAmong(),dist:+distance.toFixed(2),
       camera:cam.toArray().map(t=>+t.toFixed(2)),yaw:a.player.yaw,camPitch:a.camera.rotation.x,
       data:capture?canvas.toDataURL('image/jpeg',.94).split(',')[1]:null};
   },{row,capture:!!out,eye:!!e.FIRST});
   const {data,...metrics}=shot;checks.push(metrics);
   if(out)writeFileSync(out+'/'+String(i).padStart(2,'0')+'-'+row[0]+'.jpg',Buffer.from(data,'base64'));
 }
 const trimmed=checks.filter(r=>r.eye||!r.stand||r.obstructed);
 console.log('total',checks.length,'close',trimmed.map(r=>[r.id,r.eye,r.stand,r.dist]));
 if(out)writeFileSync(out+'/results.json',JSON.stringify(checks,null,2));
 if(!e.CANDIDATES)assert.deepEqual(trimmed,[],'Unusable arrival or obstructed camera');
 await checkContext(page,'arrivals');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}

