// Inspect the rendered match gear in the full world, without changing the
// score or injecting ball positions. Follow a natural seeded drive on goal.
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';
import {FOURS} from '../src/activities/fours.js';
const output=process.env.SHOTS;
if(output)mkdirSync(output,{recursive:true});
const mobile=!!process.env.MOBILE;
const {page,browser,errors}=await start({mobile,width:mobile?780:1104,height:mobile?360:640,
  query:'step&nopad&dpr=1&quality='+(mobile?'low':process.env.QUALITY||'high')});
const camera=(x,z,y,turn,pitch=0,fov=48)=>({
  ...fieldPoint(COURTS.football,x,z),turn:turn+COURTS.football.yaw,pitch,y,fov,
});
const sight=process.env.ENDLINE?camera(-3.4,-6.24,1.46,215,-9,55):camera(-8.42,-4.83,1.32,111,-7,53);
try{
  await page.evaluate(async view=>{
    const a=window.__tg;
    await a.field.materialsReady;
    a.climate.theme('native');
    a.climate.calendar('2026-05-06');
    a.climate.hour(18.25);
    a.climate.weather('clear');
    a.view=view;
    a.tick(1/120);
    const root=a.scene.getObjectByName('Portable goals and touchline markers');
    const geom=root.children.find(o=>o.geometry?.attributes.aMark?.getX(0)===25).geometry;
    const pos=geom.attributes.position;
    const ball=root.children.find(o=>o.material?.name==='Football');
    const lawn=a.scene.getObjectByName('Football ground · cut grass');
    if(!lawn?.visible)throw Error('Missing close turf');
    window.netReplay={pos,rest:pos.array.slice(),ball,lawn,t:1};
    if(a.activities.football.stats().count!==12)throw Error('Incomplete evening squad');
  },sight);
  // A small floating point difference between engines can change the
  // choice of passing lane. Follow the first drive scored in this browser.
  const drive=await page.evaluate(()=>{
    const a=window.__tg,r=window.netReplay,game=a.activities.football;
    for(let i=0;i<395*60;i++){
      game.update(1/60,0,false);
      if(game.stats().ambient==='goal'&&Math.abs(r.ball.position.z-19)>22){
        const {x,y,z}=r.ball.position;r.t=0;
        return {x,y,z,time:(i+1)/60};
      }
    }
    throw Error('No goal during two evening matches');
  });
  const sign=drive.z<FOURS.z?-1:1;
  const goal=sign<0?FOURS.minZ:FOURS.maxZ;
  const side=drive.x<FOURS.x?-1:1;
  const front=process.env.ENDLINE?
    camera(FOURS.x-.72*side,goal+sign*3.74,1.38,Math.atan2(drive.x-FOURS.x+.72*side,sign*2.7)*180/Math.PI,-7,55):
    camera(FOURS.x+side*4.49,goal+sign*2.24,1.18,Math.atan2(-side*3.23,sign*1.28)*180/Math.PI,-5,52);
  await page.evaluate(view=>{window.__tg.view=view;},front);
  console.log('first goal',drive);
  const samples=[];
  for(const [i,t] of [.0083,.033,.05,.067,.083,.108,.15,.2,.4,1.61].entries()){
    const snap=await page.evaluate(({t,capture,pitch,sign})=>{
      const a=window.__tg,r=window.netReplay;
      const target=Math.round(t*120);
      while(r.t<target-1){
        const n=Math.min(2,target-1-r.t);
        a.activities.football.update(n/120,0,false);
        r.t+=n;
      }
      a.tick(1/120);r.t++;
      const {pos,rest,ball}=r;
      let deflection=0,opposite=0;
      for(let j=0;j<pos.count;j++){
        const dz=Math.hypot(pos.getZ(j)-rest[3*j+2],pos.getX(j)-rest[3*j]);
        if(sign*(rest[3*j+2]-pitch.z)<0)opposite=Math.max(opposite,dz);
        else deflection=Math.max(deflection,dz);
      }
      return {time:r.t/120,state:a.activities.football.stats().ambient,z:ball.position.z,deflection,opposite,
        triangles:r.lawn.geometry.instanceCount*r.lawn.geometry.attributes.position.count/3,
        jpeg:capture?a.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]:null};
    },{t,capture:!!output,pitch:FOURS,sign});
    await checkContext(page,'contact '+i);
    const {jpeg,...sample}=snap;
    if(jpeg)writeFileSync(output+'/'+i+'-shot.jpg',Buffer.from(jpeg,'base64'));
    samples.push(sample);
  }
  console.table(samples);
  assert.equal(samples[0].state,'goal');
  assert.equal(samples.at(-1).deflection,0);
  assert.ok(samples.every(r=>r.opposite===0));
  assert.ok(samples.some(r=>r.deflection>.06&&r.state==='goal'));
  await page.evaluate(()=>{
    const a=window.__tg;
    a.view={x:65,y:20,z:-275,turn:90,pitch:-60};
    a.tick(.025);
    if(window.netReplay.lawn.visible)throw Error('Close pitch detail still drawn at altitude');
    a.places.goTo('main-gate');a.view=null;a.tick(.025);
    if(window.netReplay.lawn.visible)throw Error('Turf followed camera outside field');
  });
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

