// Real Rapier movement tests without a browser, renderer or device sensors.
import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationClip,Matrix4,PerspectiveCamera,Vector3,Scene} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFile} from 'node:fs/promises';
import {RAPIER as R,physicsComing} from '../src/figure/physics.js';
import {Player} from '../src/figure/player.js';
import {Follow} from '../src/figure/camera.js';
import {createCycling} from '../src/experience/cycling.js';
import {angle,poseOf} from '../src/social/protocol.js';
import {cycleGeometry} from '../src/social/outfit.js';
import {slalomCourse} from '../src/social/slalom.js';
import {createMotion} from '../src/social/motion.js';

await physicsComing;
const near=(a,b,tolerance=.015)=>assert(Math.abs(a-b)<tolerance,a+' differs from '+b);
const command=({x=0,y=1,sprint=false,jump=false,look=0,device='keyboard'}={})=>({
  move:{x,y},sprint,jump,look:{x:look,y:0},zoom:0,device
});

function ride(t,options={}){
  const world=new R.World({x:0,y:-9.81,z:0});
  t.after(()=>world.free());
  const box=(x,y,z,w,h,d)=>world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z));
  if(options.scene){
    for(let k=0;k<10;k++)box(0,-.1,k*32,80,.2,32);
  }else box(0,-.1,0,160,.2,190);
  if(options.wall)box(0,1.5,options.wall,15,3,.08);
  if(options.kerb)box(0,.069,5,15,.138,3.8);
  const animator={state:{kind:'loco'},locoState:()=>({kind:'loco'}),enter(s){this.state=s;}};
  const walker=new Player({RAPIER:R,world,animator,spawn:new Vector3(),yaw:0});
  world.step();
  const field={uniforms:{uWet:{value:0},uSnow:{value:0},uEye:{value:1}}};
  const player={x:0,y:0,z:0,vx:0,vz:0,yaw:-Math.PI,pitch:0,onGround:true};
  const camera=new PerspectiveCamera(68,16/9,.02,400);
  const follow=new Follow(camera);
  follow.solid=(p,d,n)=>walker.castBall(p,d,n,.2);
  const notices=[],changes=[];
  function arrive(x,z,bearing){
    walker.body.setTranslation({x,y:walker.t.radius+walker.halfHeight()+.05,z},true);
    world.propagateModifiedBodyPositionsToColliders();
    walker.feet.set(x,0,z);
    walker.prevFeet.copy(walker.feet);
    walker.visualY=0;
    walker.grounded=true;
    Object.assign(player,{x,z,y:0,yaw:-bearing*Math.PI/180,onGround:true});
  }
  const controller=createCycling({player,walker,follow,camera,field,arrive,...options,
    notify:m=>notices.push(m),onChange:s=>changes.push(s.active)});
  function go(seconds,keys={},view={},hz=60){
    for(let i=0;i<Math.round(seconds*hz);i++) {
      if(!controller.update(1/hz,command(keys),view))return false;
      if(view.third===false)controller.cameraFirst();
      assert(controller.active);
      assert(poseOf({...player,ground:player.onGround,speed:walker.speed,bike:player.bikePose}));
    }
    return true;
  }
  return {notices,changes,walker,field,player,camera,follow,go,...controller};
}

test('accelerate, coast with stationary cranks, sprint, brake, dismount at the current tyre position',t=>{
  let held=false;
  const r=ride(t,{brakeHeld:()=>held});
  assert(r.mount());
  r.go(.5);assert(r.state.speed>1 && r.state.speed<2);
  r.go(2.8);near(r.state.speed,6.82);
  assert(r.state.distance>11);
  near(r.player.z,r.state.distance);
  near(r.player.bikePose.wheel,angle(r.state.distance/.34));
  r.go(.7,{y:0});
  const k={...r.player.bikePose};
  r.go(.34,{y:0});
  near(r.player.bikePose.crank,k.crank);
  assert(Math.abs(angle(k.wheel-r.player.bikePose.wheel))>0.1);
  assert(r.state.speed>2 && r.state.speed<6.6);
  r.go(3,{sprint:true});near(r.state.speed,10.15);
  near(r.state.kmh,10.15*3.6);
  r.brake(true);r.go(.5);
  assert(r.state.braking && r.state.speed<7);
  r.go(1.3);assert.equal(r.state.speed,0);
  r.brake(false);held=true;r.go(.3);assert.equal(r.state.speed,0);
  held=false;r.go(.3);assert(r.state.speed>0);
  const z=r.player.z;
  assert(r.dismount());assert(!r.dismount());
  assert(!r.player.bikePose);near(r.walker.feet.z,z);
  assert.equal(r.walker.speed,0);assert.equal(r.player.vz,0);
  assert.deepEqual(r.changes,[true,false]);
});

test('steering, eye control and bank follow the bike in both viewpoints',t=>{
  const r=ride(t);
  r.mount();r.go(1.8);const initial=r.state.speed;
  r.go(.5,{x:1});
  assert(r.player.x<-.15 && r.player.bikePose.yaw<-.24);
  assert(r.player.bikePose.lean>0 && r.player.bikePose.lean<.37);
  assert(r.player.bikePose.steer<-.05);
  const yaw=r.player.bikePose.yaw;
  r.go(.3,{look:.018},{third:false});
  assert(r.state.speed>=initial*.7);
  assert(r.player.bikePose.first);
  assert(Math.abs(angle(r.player.yaw+Math.PI-yaw))>.4);
  r.go(2.9,{},{third:false});
  near(angle(r.player.yaw+Math.PI-r.player.bikePose.yaw),0,.05);
  assert(r.camera.position.y>1.43 && r.camera.position.y<1.8);
  assert(r.camera.position.distanceTo(r.walker.feet)<1.7);
  r.go(.15);assert(!r.player.bikePose.first);
  assert(r.camera.position.distanceTo(r.walker.feet)>3);
  r.go(.1,{jump:true});r.go(1.2,{y:0});near(r.state.speed,0);
});

test('swept frame stops before a thin wall at 16 and 60 Hz and turns away',t=>{
  for(const hz of [16,60]){
    const r=ride(t,{wall:21});
    r.mount();r.go(5,{sprint:true},{},hz);
    assert(r.state.blocked);
    assert(r.player.z<=20 && r.player.z>19.2);
    near(r.state.speed,0);
    const x=r.player.x;
    r.go(1.59,{y:0,x:1},{},hz);r.go(1,{},{},hz);
    assert(r.player.x<x-.5,JSON.stringify(r.player.bikePose));
  }
});

test('water boundaries, raised kerbs, surface drag and steering at low analogue input',t=>{
  const lake=ride(t,{canRide:(x,z)=>z<9});
  lake.mount();lake.go(4);
  assert(lake.state.blocked && lake.player.z<8.05);
  const kerb=ride(t,{kerb:true});
  kerb.mount();kerb.go(1.9);
  assert(kerb.player.y>.08 && kerb.player.z>3);
  kerb.go(1.1);assert(kerb.player.y<.05 && kerb.player.z>8);
  const rough=ride(t,{roadEdge:()=>7});
  rough.field.uniforms.uWet.value=1;
  rough.mount();rough.go(3.7);
  assert(rough.state.speed<5.2 && rough.state.speed>3.5);
  rough.go(2,{device:'pad',y:.45,x:-.22});
  assert(rough.state.speed<2.7 && rough.player.x>.2);
});

test('teleport, blocked modes and pause never drift, restore stale coordinates or call a new session',t=>{
  let blocked='Stop GPS';
  const r=ride(t,{allowed:()=>blocked});
  assert(!r.mount());assert.deepEqual(r.notices,['Stop GPS']);
  blocked=null;
  assert(r.mount());
  r.go(1.3);const z=r.player.z;
  r.go(1,{}, {paused:true});near(r.player.z,z);near(r.state.speed,0);
  r.player.x=-18;
  assert(!r.go(.5));
  assert.equal(r.player.x,-18);
  assert(!r.state.active);
  r.player.x=0;r.mount();blocked='Start indoor game';
  assert(!r.go(1));assert(!r.state.active);
  const wall=ride(t,{wall:.78});assert(!wall.mount());
  const air=ride(t);air.walker.grounded=false;assert(!air.mount());
});

test('cycle geometry has a separate steering assembly, two tyre hubs and level pedals',()=>{
  const g=cycleGeometry(),pos=g.attributes.position,part=g.attributes.aPart,fork=g.attributes.aFork;
  assert.equal(fork.count,pos.count);assert(g.index.count/3<4000);
  let front=0,back=0,pedals=0;
  for(let i=0;i<pos.count;i++){
    if(part.getX(i)===20){
      if(pos.getZ(i)>0){assert.equal(fork.getX(i),1);front++;}
      else {assert.equal(fork.getX(i),0);back++;}
    }
    if(part.getX(i)===23)pedals++;
  }
  assert(front===back&&front>0&&pedals>0);
  g.dispose();
});

test('the marked avenue uses the mapped polyline and leaves both STOP boards clear',async()=>{
  const load=async id=>JSON.parse(await readFile(new URL('../src/campus/data/'+id+'.json',import.meta.url),'utf8'));
  const main=(await load('overrides'))['way/258374580'];
  const points=main.centre_line??(await load('campus')).roads.find(r=>r.id==='way/258374580').centre_line;
  const gates=slalomCourse({x:545.629,z:6.2374,bearing:-81.38,road:{pts:points}});
  assert.equal(gates.length,12);
  const signs=(await load('things')).things.filter(t=>t.kind==='barricade'&&t.x>400);
  assert.equal(signs.length,2);
  for(const board of signs){
    const nearest=gates.find(g=>Math.abs((board.x-g.x)*g.dx+(board.z-g.z)*g.dz)<.16);
    assert(nearest);
    assert(Math.abs((board.x-nearest.x)*nearest.dz-(board.z-nearest.z)*nearest.dx)>3.68);
  }
  const last=gates.at(-1);
  assert.equal(last.s,280);
  assert(last.x>268 && last.x<270 && last.z< -36 && last.z> -37);
});

test('the rendered skeleton grips both rotating handles and reaches the pedals',async()=>{
  const glb=async name=>{
    const raw=await readFile(new URL('../public/figure/'+name+'.glb',import.meta.url));
    return new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  };
  const model=await glb('starter-man'),clips=await glb('starter-man-clips');
  const man={object:model.scene,meshes:[],clips:{}};
  man.object.traverse(o=>{if(o.isSkinnedMesh)man.meshes.push(o);});
  for(const clip of clips.animations){
    man.clips[clip.name]=new AnimationClip(clip.name,clip.duration,clip.tracks.filter(t=>!t.name.startsWith('root.')));
  }
  const rig=createMotion(man),row=new Float32Array(rig.rowSize);
  const joint=name=>{
    const index=rig.index[name],rest=man.meshes[0].skeleton.boneInverses[index];
    return new Vector3().setFromMatrixPosition(rest.clone().invert()).applyMatrix4(new Matrix4().fromArray(row,16*index));
  };
  const pivot=new Vector3(0,.34,.622),axis=new Vector3(0,.53,-.132).normalize();
  for(const steer of [-.5,0,.5])for(let i=0;i<=16;i++){
    const crank=i*Math.PI/8,speed=i<16?5:0;
    rig.write({bike:{steer,crank},speed},0,row,0);
    for(const s of [-1,1]){
      const side=s>0?'_l':'_r';
      const grip=name=>joint(name+side).sub(pivot).applyAxisAngle(axis,-steer).add(pivot);
      const first=grip('index_01'),last=grip('pinky_01');
      near(first.y,1.134);near(last.y,1.136);
      assert((last.x-first.x)*s>.05);
      assert(grip('middle_03').y<1.111);
      if(speed>0){
        const foot=joint('foot'+side);
        near(foot.y,.409+s*.163*Math.cos(crank),.025);
        near(foot.z,-.059+s*.163*Math.sin(crank),.025);
      }
    }
  }
});

test('a timed slalom scores line crossings, penalties, local best, retry, pause and cleanup',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),memory=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)}});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  const scene=new Scene(),start={x:0,z:0,bearing:180},gates=slalomCourse(start);
  const r=ride(t,{scene,start});
  assert(r.startSlalom());assert.equal(scene.children.length,1);
  const s=r.state.slalom;
  r.go(1,{y:0});assert.equal(s.elapsed,0);assert.equal(s.phase,'ready');
  r.go(1);assert.equal(s.phase,'riding');near(s.elapsed,1);
  r.go(1,{}, {paused:true});near(s.elapsed,1);
  r.go(41,{sprint:true},{},30);
  assert.equal(s.phase,'result');assert.equal(s.index,s.total);
  assert.equal(s.missed,11);assert.equal(s.passed,1);
  near(s.time-s.elapsed,s.missed*3);
  assert.equal(s.best,s.time);assert(s.newBest);
  assert.equal(memory.size,1);assert.equal(Number([...memory.values()][0]),s.best);
  assert.equal(r.state.speed,0);
  const stopped=r.player.z;
  r.go(1);near(r.player.z,stopped);
  assert(r.startSlalom());assert.equal(scene.children.length,1);
  const next=r.state.slalom;
  near(next.best,s.time);
  for(let i=0;next.phase!=='result'&&i<1600;i++){
    const g=gates[next.index];
    const desired=Math.atan2(g.x-r.player.x,g.z-r.player.z);
    const error=angle(r.player.bikePose.yaw-desired);
    r.go(1/30,{device:'pad',x:3.6*error,sprint:true},{},30);
  }
  assert.equal(next.phase,'result',JSON.stringify(next));
  assert.equal(next.passed,12);assert.equal(next.missed,0);
  assert(next.newBest&&next.best<s.best);
  assert(r.dismount());assert.equal(r.state.slalom,null);
  assert.equal(scene.children.length,0);
});
