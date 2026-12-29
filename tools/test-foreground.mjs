import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Vector4} from 'three';
import {RAPIER as R,physicsComing} from '../src/figure/physics.js';
import {cameraSolids,permeableToCamera,narrowProp,frameSubject,foreground} from '../src/figure/foreground.js';

const uniforms=()=>Object.fromEntries(['uSightDir','uSightRight','uSightUp'].map(k=>[k,{value:new Vector4()}]));
test('an offset shoulder orbit points through the subject at any zoom and preserves width',()=>{
  const u=uniforms(),p=new Vector3(-24.68,.37,35);
  for(const ride of [false,true])for(const range of [2.8,6.7,13])for(const pitch of [-.21,.1,.74,1.2]){
    for(let i=0;i<42;i++){
      const eye=new Vector3(Math.cos(i)*Math.cos(pitch),Math.sin(pitch),Math.sin(i)*Math.cos(pitch));
      eye.multiplyScalar(range).add(p).add(new Vector3(.4,1.35,.085));
      frameSubject(u,eye,p,true,ride);
      const {uSightDir:{value:f},uSightRight:{value:r},uSightUp:{value:v}}=u;
      const d=new Vector3().copy(f),right=new Vector3().copy(r),up=new Vector3().copy(v);
      assert.ok(eye.addScaledVector(d,f.w).distanceTo(new Vector3(p.x,p.y+(ride?.984:.957),p.z))<1e-9);
      for(const a of [d,right,up])assert.ok(Math.abs(a.length()-1)<1e-9);
      assert.ok(Math.max(Math.abs(d.dot(right)),Math.abs(d.dot(up)),Math.abs(right.dot(up)))<1e-9);
      assert.equal(r.w,p.y);
      assert.equal(v.w>.6,ride);
    }
  }
});

test('first person, head squeeze, drone and detached shots release a previous mask',()=>{
  const u=uniforms(),p={x:0,y:0,z:0},eye={x:0,y:1.61,z:2.8};
  for(const [camera,enabled] of [[eye,false],[{...eye,z:0},true],[{...eye,z:31},true],[{...eye,z:.51},true]]){
    frameSubject(u,eye,p,true);
    assert.ok(u.uSightDir.value.w>2.8);
    frameSubject(u,camera,p,enabled);
    assert.equal(u.uSightDir.value.w,0);
  }
});

test('the camera passes through a trunk but the same movement sweep still hits it, and a wall stops both',async()=>{
  await physicsComing;
  const world=new R.World({x:0,y:-9.81,z:0});
  try{
    const trunk=world.createCollider(R.ColliderDesc.cylinder(3,.198).setTranslation(0,2,-1.4).setCollisionGroups(permeableToCamera));
    const wall=world.createCollider(R.ColliderDesc.cuboid(5,2,.16).setTranslation(0,1.2,-3));
    world.step();
    const sweep=groups=>world.castShape({x:0,y:1,z:0},{x:0,y:0,z:0,w:1},{x:0,y:0,z:-1},new R.Ball(.2),0,6,true,undefined,groups);
    assert.equal(sweep().collider.handle,trunk.handle);
    assert.equal(sweep(cameraSolids).collider.handle,wall.handle);
    assert.equal(sweep(0xffffffff).collider.handle,trunk.handle);
  }finally{world.free();}
});

test('keep solid walls, paving and ramps intact while allowing fences and posts to fade',()=>{
  assert.ok(narrowProp({radius:.23,high:7}));
  assert.ok(narrowProp({wide:32,deep:.107,high:1.2}));
  assert.ok(!narrowProp({wide:8,deep:.22,high:3.8}));
  assert.ok(!narrowProp({wide:2,deep:.28,high:.51,lowEnd:.43}));
  assert.ok(!narrowProp({wide:.64,deep:.22,high:.3}));
  const f=foreground('in vec3 vWorld; void main(void){if(vWorld.x<0.)return;}');
  assert.equal(f.match(/void main\(/g)?.length,1);
  assert.ok(f.indexOf('surfaceColour();')<f.indexOf('discard;'));
  assert.throws(()=>foreground('void main(){}'),/world coordinates/);
});
