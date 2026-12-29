import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PerspectiveCamera,Vector3} from 'three';
import {wetLamps} from '../src/experience/wet-lamps.js';

const lamp=(x,y,z,head=2.6)=>({at:[x,y,z],colour:[1,.73,.52],head});
function camera(aspect=16/9){
  const c=new PerspectiveCamera(60,aspect,.05,1000);
  c.position.set(5,1.57,17);
  c.lookAt(6,.8,1);
  c.updateMatrixWorld();
  return c;
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} differs from ${b}`);

test('A wet reflection stays under its physical source for shifted and portrait views',()=>{
  for(const [w,h] of [[1200,670],[390,844]]){
    const c=camera(w/h);
    c.setViewOffset(w,h,18,-22,w,h);
    const lamps=wetLamps(w<h);
    lamps.update(c,[lamp(6.5,6.1,-8)],true);
    const {uRoadCount,uRoadRay,uRoadHead}=lamps.uniforms;
    assert.equal(uRoadCount.value,1);
    // The sprite is ten centimetres below the top of the post.
    const source=new Vector3(6.5,6,-8);
    const uv=source.clone().project(c);
    const head=uRoadHead.value;
    close(head[0],.5+.5*uv.x);
    close(head[1],.5+.5*uv.y);
    close(head[2],-source.clone().applyMatrix4(c.matrixWorldInverse).z);
    const ray=new Vector3().fromArray(uRoadRay.value);
    close(ray.length(),1);
    const hit=c.position.clone().addScaledVector(ray,-c.position.y/ray.y);
    const bounced=ray.reflect(new Vector3(0,1,0));
    close(bounced.dot(source.sub(hit).normalize()),1);
    assert.ok(uRoadRay.value[3]>0);
  }
});

test('Selection is bounded and ties retain light even when the candidate budget is full',()=>{
  for(const lite of [false,true]){
    const c=camera(),lamps=wetLamps(lite);
    const {uRoadRay,uRoadTint,uRoadCount}=lamps.uniforms;
    const rays=uRoadRay.value;
    assert.equal(rays.length,4*lamps.limit);
    const lights=Array.from({length:40},()=>lamp(5,4,0));
    lamps.update(c,lights,true);
    assert.equal(uRoadCount.value,lamps.limit);
    for(let i=0;i<lamps.limit;i++)assert.ok(uRoadTint.value[4*i+3]>0);
    // Late insertion must promote the nearer source ahead of the rest.
    lamps.update(c,[...lights,lamp(6,1.3,8)],true);
    assert.equal(uRoadRay.value,rays);
    assert.ok(rays[0]>0);
    lamps.update(c,[lights[1]],true);
    assert.equal(uRoadCount.value,1);
    close(rays[0],0);
  }
});

test('Dry frames, clipped sources and aerial views clear previously selected lamps',()=>{
  const c=camera(),lamps=wetLamps();
  const active=()=>lamps.uniforms.uRoadCount.value;
  const lights=[lamp(5,2.4,-8)];
  for(const [sources,enabled] of [[lights,false],[null,true],[[],true],[[lamp(5,1,50),lamp(5,3,-110)],true]]){
    lamps.update(c,lights,true);
    assert.equal(active(),1);
    lamps.update(c,sources,enabled);
    assert.equal(active(),0);
  }
  c.position.y=35;
  c.updateMatrixWorld();
  lamps.update(c,lights,true);
  assert.equal(active(),0);
});
