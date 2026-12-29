import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompanion} from '../src/nature/fauna/companion.js';
import {animal,HABITATS} from '../src/nature/fauna/routes.js';
import {dogPose,dogSkin} from '../src/nature/fauna/dog.js';
import {Vector3} from 'three';

function setup(hz=60,solid=()=>false,water=()=>false){
  const dog=animal(['route',0,0,1.2,.3,0,.93,4,.25,15,0]);
  const bird=animal(HABITATS.find(t=>t[0]==='peahen'));
  const {s}=dog;
  const player={x:s.x-.11,z:s.z+1.4,y:0,yaw:0,vx:0,vz:0,onGround:true};
  const w={player,ui:{},cycle:{},indoor:{},walker:{
    castBall(p,v,radius,r){
      const count=Math.ceil(radius/.032);
      for(let i=0;i<=count;i++){
        const d=radius*i/count;
        if(solid(p.x+v.x*d,p.z+v.z*d,r))return d;
      }
      return null;
    }
  }};
  const c=createCompanion(w,[bird,dog],water);
  const distance=()=>Math.hypot(s.x-player.x,s.z-player.z);
  function tick(time,vx=0,vz=0){
    Object.assign(player,{vx,vz});
    const frames=Math.round(time*hz);
    for(let i=0;i<frames;i++){
      player.x+=vx/hz;player.z+=vz/hz;
      const x=s.x,z=s.z;
      c.update(1/hz,0,0);
      assert.ok(Number.isFinite(s.y+s.x+s.z+s.heading+s.yaw));
      assert.ok(Math.hypot(s.x-x,s.z-z)<8.34/hz+.025);
      assert.ok(!solid(s.x,s.z,.228));
      assert.ok(!water(s.x,s.z));
    }
  }
  return {c,dog,s,w,player,distance,tick};
}
test('Only a reachable dog can take a treat, and walking, waiting and leaving use the same interaction',()=>{
  const {c,s,player,tick,distance,w,dog}=setup();
  assert.equal(c.nearby(),dog);
  player.yaw=Math.PI;
  assert.equal(c.nearby(),null);
  player.yaw=0;
  w.cycle.active=true;assert.equal(c.nearby(),null);w.cycle.active=false;
  assert.ok(c.greet()&&c.choose('feed'));assert.equal(c.mode,'walk');
  tick(1.8);assert.ok(s.eat>.85&&c.bite>.69);assert.ok(distance()<1);
  tick(1.6);assert.ok(c.choose('pat'));tick(.8);assert.ok(s.pat>.84);
  tick(2);assert.ok(c.choose('wait'));tick(1.82);assert.ok(s.sit>.94);
  assert.ok(c.greet());tick(.14);assert.ok(s.sit>.94);
  const x=s.x,z=s.z;
  tick(1,1,0);assert.equal(s.x,x);assert.equal(s.z,z);
  tick(1,-1,0);tick(.1);assert.ok(c.choose('walk'));
  tick(1,0,-4);tick(.8);assert.ok(distance()<1.43&&s.sit<.02);
  assert.ok(c.choose('leave'));assert.equal(c.pose,null);
  tick(7);assert.equal(c.controls(dog),false);
});
test('Water, solids and high steps interrupt the approach',()=>{
  const barrier=(x,z,r=0)=>Math.abs(z-.95)<.09+r;
  const wall=setup(30,barrier),ford=setup(30,undefined,barrier),step=setup();
  step.w.paving={surfaceAt:(x,z)=>barrier(x,z,.12)?.65:0};
  assert.equal(wall.c.greet(),false);assert.equal(ford.c.greet(),false);assert.equal(step.c.greet(),false);
});
test('A quick turn towards the dog does not put its feet between the player’s shoes',()=>{
  for(const hz of [20,60,120])for(const degree of [60,72,75,82,90,120,155]){
    const {c,player,tick,distance}=setup(hz);
    c.greet();c.choose('feed');tick(4.4);
    player.yaw=-Math.PI*degree/180;
    for(let i=0;i<hz;i++){
      const speed=Math.min(5.3,Math.max(0,(i/hz-.03)*10.63));
      tick(1/hz,-Math.sin(player.yaw)*speed,-Math.cos(player.yaw)*speed);
      assert.ok(distance()>.62,degree+'° at '+hz+' Hz');
    }
  }
});
for(const hz of [20,30,60,120])test('Follow a narrow turn and retrace it without cutting the wall at '+hz+' Hz',()=>{
  const {c,s,dog,player,distance,tick}=setup(hz,(x,z,r)=>x>1.11-r&&x<5.42+r&&z>2.66-r&&z<6.62+r);
  assert.ok(c.greet()&&c.choose('feed'));
  tick(3.4);
  tick(2,0,3.3);
  tick(2,3.55,0);
  tick(2,0,-3.45);
  tick(2);
  assert.equal(c.mode,'walk');
  assert.ok(distance()<1.52,'lag '+distance());
  assert.ok(c.choose('leave'));tick(18);
  assert.equal(c.controls(dog),false,'route stalled at '+[s.x,s.z]);
});
test('Pausing and fast travel never relocate a dog to the player',()=>{
  const {c,w,s,player,dog,tick}=setup();
  c.greet();c.choose('feed');tick(3);tick(2,2.5,0);tick(.4);
  const before={...s};
  w.ui.paused=true;tick(1);assert.equal(s.time,before.time);assert.equal(c.mode,'walk');
  w.ui.paused=false;player.x+=775;tick(.1);
  assert.equal(c.mode,undefined);assert.ok(Math.abs(s.x-before.x)<.247);
  tick(6);assert.equal(c.controls(dog),false);
});
test('The feeding muzzle, seated paws and happy ear folds remain finite above the ground',()=>{
  const {s}=setup();
  const g=dogSkin(),pose=dogPose(),q=new Vector3(),r=new Vector3();
  const {position,aSkin}=g.attributes;
  for(const key of ['sit','eat','pat']){
    for(let i=0;i<=24;i++){
      s.happy=.72;s.walk=0;s.pitch=.26;s.time=i*.221;s[key]=i/24;
      pose.move(s);
      let floor=1;
      for(let k=0;k<position.count;k++){
        q.fromBufferAttribute(position,k);
        r.copy(q).applyMatrix4(pose.r.m[aSkin.getY(k)]);
        q.applyMatrix4(pose.r.m[aSkin.getX(k)]).lerp(r,aSkin.getZ(k));
        floor=Math.min(floor,q.y);
      }
      assert.ok(floor>-.008,key+' below grade '+floor);
    }
    s[key]=0;
  }
  g.dispose();
});
