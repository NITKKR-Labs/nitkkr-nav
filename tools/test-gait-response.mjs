import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {Animator} from '../src/figure/animator.js';
import {loadMan} from '../src/figure/man.js';
import {RAPIER,physicsComing} from '../src/figure/physics.js';
import {Player} from '../src/figure/player.js';

const rest={move:{x:0,y:0}}, run={move:{x:0,y:1},sprint:true}, hop={...rest,jump:true};
await physicsComing;
const man=await loadMan();
function route(t,hz,edge=false) {
  const world=new RAPIER.World(new V(0,-9.81,0));
  t.after(()=>world.free());
  const box=(x,y,z,h,d)=>world.createCollider(RAPIER.ColliderDesc.cuboid(x,y,z).setTranslation(0,h,d));
  box(15,.25,15,-.25,edge?-12:0);
  if(edge)box(15,.25,15,-2.25,0);
  else box(5,2,.1,2,7);
  const a=new Animator(man), dt=1/hz;
  const w=new Player({world,RAPIER,man,animator:a,spawn:new V()});
  world.step();
  let stalls=0;
  function frame(input,angle=0) {
    w.update(dt,input,angle);
    const p=w.visualRoot(dt);
    man.object.position.copy(p);
    man.object.rotation.y=w.yaw;
    a.update(dt,{speed:w.speed,moveAngle:w.moveAngle,travelSpeed:w.travelSpeed,grounded:w.grounded});
    if(w.feet.z<6.35&&input===run&&w.speed>3&&w.grounded&&w.travelSpeed<.1)stalls++;
  }
  function play(input,s,angle=0){for(let j=0;j<Math.round(hz*s);j++)frame(input,angle);}
  play(rest,.4);
  return {w,a,frame,play,stalls:()=>stalls};
}

test('Jump, sprint, stop against a wall and reverse at different refresh rates',t=>{
  for(const hz of [24,30,48,60,75,90,100,120,144,165,240]){
    const {w,a,play,frame,stalls}=route(t,hz);
    frame(hop);play(rest,1.2);
    assert.ok(w.grounded&&Math.abs(w.feet.y)<.005,hz+' Hz landing');
    play(run,.3);
    assert.ok(w.feet.z>.56&&w.feet.z<.84,hz+' Hz push off');
    play(run,1.9);
    assert.equal(stalls(),0,hz+' Hz missed a free step');
    assert.ok(Math.abs(w.feet.z-6.6)<.02&&w.speed<.24,hz+' Hz did not stop');
    const phase=a.phase;
    play(run,.4);
    assert.ok(Math.abs(Math.sin((a.phase-phase)*Math.PI))<.04,hz+' Hz still running in place');
    play(run,.45,Math.PI);
    assert.ok(Math.abs(w.yaw-Math.PI)<.06&&w.feet.z<6.57,hz+' Hz reverse response');
    play(run,1.55,Math.PI);
    assert.ok(w.feet.z<-2.9&&w.feet.z>-4.25,hz+' Hz reverse speed');
  }
});

test('Strafing reverses with bounded acceleration and no forward drift',t=>{
  const {w,play,frame}=route(t,60);
  const left={strafe:true,move:{x:-1,y:0}},right={...left,move:{x:1,y:0}};
  play(left,.75);
  assert.ok(w.vel.x>3.5);
  for(let i=0;i<35;i++){
    const before=w.vel.x;
    frame(right);
    assert.ok(Math.abs(before-w.vel.x)<.36);
  }
  assert.ok(w.vel.x< -3.5);
  play(rest,.4);
  assert.ok(w.speed<.005&&Math.abs(w.feet.z)<.02);
});

test('Jump grace allows one press off a ledge and buffers one press before landing',t=>{
  const {w,frame,play}=route(t,60,true);
  for(let i=0;i<75&&w.grounded;i++)frame(run);
  assert.equal(w.grounded,false);
  play(run,.032);
  frame({...run,jump:true});
  assert.ok(w.vel.y>4.8);
  frame(rest);
  const vy=w.vel.y;
  frame(hop);
  assert.ok(w.vel.y<vy,'No second launch in the air');
  for(let i=0;i<58&&w.feet.y>-1.5;i++)frame(rest);
  assert.ok(!w.grounded&&w.vel.y<0);
  play(hop,.15);
  assert.ok(w.vel.y>1&&w.mode==='jump');
  play(hop,1.2);
  assert.ok(w.grounded&&Math.abs(w.feet.y+2)<.01,'No auto-repeat');
});
