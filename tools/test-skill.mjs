import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSkill,createImpactClock} from '../src/activities/skill.js';
import {createInertia} from '../src/experience/inertia.js';
import {PerspectiveCamera} from 'three';

test('Only unsecured points are at risk. Rematches, retries and final whistles are isolated.',()=>{
  const saves=[],skill=createSkill({write:(...a)=>saves.push(a),read:()=>32}),s=skill.state;
  const pass=()=>skill.accept({result:'clean',quality:1,label:'Pass'});
  pass();assert.equal(s.pending,0);
  skill.begin('fours',1);
  for(let i=1;i<=6;i++){pass();assert.equal(s.multiplier,Math.min(i,5));}
  assert.equal(s.pending,500);
  assert.equal(s.best,32);
  skill.bank();skill.bank();
  assert.equal(s.total,500);assert.equal(s.multiplier,1);
  pass();pass();skill.accept({result:'miss'});
  assert.equal(s.total,500);assert.equal(s.change,-75);
  skill.accept({result:'clean',quality:.5});
  skill.finish();skill.finish();pass();
  assert.equal(s.total,512);assert.equal(s.longest,6);
  assert.deepEqual(saves,[['fours',500],['fours',512]]);
  skill.begin('fours',2);
  assert.equal(s.total+s.pending+s.longest,0);
});
test('Only local ball flight can pause. It returns elapsed time exactly at 24–180 Hz.',()=>{
  const pause=createImpactClock();
  const contact={stop:true,force:.98,quality:.89};
  for(const id of ['room-football','fours','keep-ups','track','tag','tabletennis']){
    pause.request(id,contact);assert.equal(pause.slice(.02,id),.02);
  }
  for(const id of ['basketball','football','cricket'])for(const fps of [24,30,60,90,120,180]){
    let elapsed=0;
    pause.request(id,contact);
    for(let i=0;i<fps;i++){
      const step=pause.slice(1/fps,id);
      if(!i)assert.ok(step<.003);
      assert.ok(step>=0&&step<=1.121/fps);
      elapsed+=step;
    }
    assert.ok(Math.abs(elapsed-1)<1e-10);
  }
});
test('Motion lens restores the original pose, and cuts leave no shake, zoom or blur',()=>{
  const camera=new PerspectiveCamera(52,1.5,.1,1200),frame={};
  camera.rotation.set(.13,1.9,0,'YXZ');
  const q=camera.quaternion.clone();
  const m=createInertia(camera,frame);
  for(let i=0;i<120;i++)m.apply(1/60,{speed:7,turn:3});
  assert.ok(camera.fov>56.8&&camera.fov<57&&m.stats.shutter>0&&Math.abs(m.stats.roll)<.014);
  m.impulse(.84,.42);
  m.apply(1/60,{speed:0});
  assert.ok(Math.abs(m.stats.pitch)>.002);
  m.apply(1/60,{enabled:false});
  assert.ok(q.equals(camera.quaternion)&&camera.fov===52&&frame.shutter===0);
  m.apply(1/60,{speed:9,travel:false});
  assert.ok(q.equals(camera.quaternion)&&camera.fov===52&&frame.shutter===0);
  const mobile=createInertia(camera,frame,{phone:true});
  mobile.apply(1/60,{speed:7});assert.ok(camera.fov>52&&frame.shutter===0);
  camera.fov=70;
  mobile.restore();assert.equal(camera.fov,70);
});
