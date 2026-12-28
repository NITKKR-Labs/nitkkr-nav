// Sample between authored frames, including both sides of the loop join.
// These are acceptance limits for the campus rig, in metres and degrees.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AnimationMixer,Quaternion,Vector3} from 'three';
import {campusSkeleton,loadMan,rootAt} from '../src/figure/man.js';
import {GAITS} from '../src/figure/strides.js';
import {Animator} from '../src/figure/animator.js';
import {Player} from '../src/figure/player.js';
import {RAPIER,physicsComing} from '../src/figure/physics.js';

const library=await loadMan();
const sides=['l','r'],deg=180/Math.PI;
const legs=sides.flatMap(s=>['thigh','calf','foot','ball'].map(k=>k+'_'+s));
const joints=['pelvis','spine_03','Head',...legs,
  ...sides.flatMap(s=>['clavicle','upperarm','lowerarm','hand'].map(k=>k+'_'+s))];
const flat=()=>({normal:new Vector3(0,1,0),y:0});
const mm=d=>(1000*d).toFixed(3)+' mm';

test('Interpolated strides hold the supporting shoe, balance the shoulders and cross the seam smoothly',t=>{
  const man={...library,...campusSkeleton()},b=man.bones;
  const mixer=new AnimationMixer(man.object),anim=new Animator(man);
  const at=name=>new Vector3().setFromMatrixPosition(b[name].matrixWorld);
  const forward=name=>new Vector3(0,0,1).transformDirection(b[name].matrixWorld);
  const flex=(a,m,c)=>at(m).sub(at(a)).angleTo(at(c).sub(at(m)))*deg;
  let loops=0,drift=0,rise=0,elbow=0,wrist=0,knee=0,seam=0,step=0,snap=0;
  for(const [name,info] of Object.entries(man.info)){
    if(!info.stance)continue;
    loops++;
    const clip=man.raw[name],action=mixer.clipAction(clip).play();
    const frames=Math.ceil(240*clip.duration),stride=rootAt(clip,clip.duration);
    const held={},prior={},velocity={};
    let lean=0,cross=0,hips=0,torso=0,head=0;
    for(let i=0;i<=frames+1;i++){
      const phase=(i%frames)/frames;
      action.time=clip.duration*phase;
      mixer.update(0);
      man.object.updateMatrixWorld(true);
      for(const id of joints){
        const q=b[id].quaternion.clone().normalize(),last=prior[id];
        if(last){
          step=Math.max(step,q.angleTo(last)*deg);
          const delta=q.clone().multiply(last.invert()).normalize();
          if(velocity[id]){
            const change=delta.angleTo(velocity[id])*deg;
            snap=Math.max(snap,change);
            if(i>=frames)seam=Math.max(seam,change);
          }
          velocity[id]=delta;
        }
        prior[id]=q;
      }
      if(i>=frames)continue;
      const p=forward('pelvis'),c=forward('spine_03');
      lean+=Math.atan2(-c.y,c.z);
      cross+=p.x*c.x;
      hips+=p.x*p.x;
      torso+=c.x*c.x;
      head+=forward('Head').x**2;
      for(const s of sides){
        elbow=Math.max(elbow,flex('upperarm_'+s,'lowerarm_'+s,'hand_'+s));
        knee=Math.max(knee,flex('thigh_'+s,'calf_'+s,'foot_'+s));
        // Neutral hand and forearm axes agree. Total local rotation also
        // bounds the radial and ulnar components of the wrist deflection.
        const hand=b['hand_'+s].quaternion.clone().normalize();
        wrist=Math.max(wrist,2*Math.acos(Math.abs(hand.w))*deg);
        const cycle=phase+(s==='r'?.5:0);
        if(cycle%1>=info.stance)continue;
        const shoe=anim.measureShoe(s,flat,0,1);
        const pin=shoe.pin.setY(0).addScaledVector(stride,-Math.floor(cycle));
        held[s]??=pin;
        drift=Math.max(drift,pin.distanceTo(held[s]));
        rise=Math.max(rise,Math.abs(shoe.lift));
      }
    }
    action.stop();
    assert.ok(held.l&&held.r,name+' missed a support phase');
    assert.ok(Math.abs(lean/frames-info.lean)<.035,name+' trunk lean');
    if(GAITS[name]){
      assert.ok(cross<-.65*Math.sqrt(hips*torso),name+' lost its hip and shoulder counter-rotation');
      assert.ok(head<.25*torso,name+' head follows the shoulder swing');
      assert.ok(Math.abs(info.cadence-120/clip.duration)<.1,name+' cadence');
    }
  }
  assert.ok(loops>=Object.keys(GAITS).length);
  assert.ok(elbow<138&&knee<148&&wrist<20,'joint peaks in degrees '+JSON.stringify({elbow,knee,wrist}));
  assert.ok(step<9&&snap<6&&seam<3,'angular steps at 240 Hz '+JSON.stringify({step,snap,seam}));
  assert.ok(drift<.0015&&rise<.0015,'support movement '+mm(drift)+' and lift '+mm(rise));
  t.diagnostic(loops+' gaits, '+mm(drift)+' support drift, '+mm(rise)+' height error, '+
    seam.toFixed(2)+'° peak change in angular step across the loop join');
});

test('An extended foot meeting a wall cannot lift the knee or cut the stride in one frame',async t=>{
  await physicsComing;
  const dt=1/60;
  let shift=0,step=0;
  // Change the wall offset to meet a different part of each stride.
  for(const [gait,z] of [['Walk',8.003],['Run',5.715],['Sprint',6.43],['Sprint',7.431]]){
    const man={...library,...campusSkeleton()},anim=new Animator(man);
    const world=new RAPIER.World(new Vector3(0,-9.81,0));
    try{
      world.createCollider(RAPIER.ColliderDesc.cuboid(50,.25,52).setTranslation(0,-.25,0));
      world.createCollider(RAPIER.ColliderDesc.cuboid(6,2,.1).setTranslation(0,2,z));
      const p=new Player({RAPIER,world,man,animator:anim,spawn:new Vector3()});
      world.step();
      const idle={move:{x:0,y:0}},move={move:{x:0,y:1},walk:gait==='Walk',sprint:gait==='Sprint'};
      const ground=(x,z,from)=>p.ground(x,z,from,1.4),prior={};
      let contact=0;
      for(let i=0;i<(2+z/GAITS[gait].speed)/dt;i++){
        p.update(dt,i<21?idle:move,0);
        const root=p.visualRoot(dt);
        man.object.position.copy(root);
        man.object.rotation.y=p.yaw;
        anim.update(dt,{speed:p.mode==='move'?p.speed:Math.hypot(p.vel.x,p.vel.z),
          travelSpeed:p.travelSpeed,moveAngle:p.moveAngle,grounded:p.grounded});
        anim.placeFeet(dt,ground,root.y,p.grounded?1:0);
        if(p.wallTime)contact++;
        for(const s of sides)shift=Math.max(shift,anim.feetInfo[s].ground);
        for(const id of legs){
          const q=man.bones[id].quaternion.clone().normalize();
          if(contact)step=Math.max(step,q.angleTo(prior[id])*deg);
          prior[id]=q;
        }
        if(contact>=24)break;
      }
      assert.ok(contact>=12&&Math.abs(p.feet.z-z+.4)<.05,gait+' did not settle at the wall');
    }finally{
      world.free();
    }
  }
  assert.ok(shift<.075,'foot solver mistook the wall for a step of '+mm(shift));
  assert.ok(step<25,'leg snapped '+step.toFixed(2)+'° during the wall blend');
  t.diagnostic(step.toFixed(2)+'° peak leg rotation per 60 Hz impact frame');
});
