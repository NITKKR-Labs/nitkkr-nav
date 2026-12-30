// CPU checks independent of browser, GPU, reference media and network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBlades } from '../src/lib/blades.js';
import { createFlowers } from '../src/lib/flowers.js';
import { crownGeometry } from '../src/nature/crowns.js';
import { leafMesh } from '../src/nature/batch.js';
import { createFarLand } from '../src/h8/farland.js';

function landscape(plant,options={}) {
  const width=240;
  const data=new Uint8Array(width*width*4);
  for(let i=0;i<width*width;i++) {
    const [grass,flower]=plant(i%width-width/2,Math.floor(i/width)-width/2);
    data[4*i+1]=grass;
    data[4*i+3]=flower;
  }
  const shared={
    tMap:{value:{image:{data,width}}},
    uExtentMin:{value:new THREE.Vector2(-width/2,-width/2)},
    uExtentInv:{value:1/width},
    uCamPos:{value:new THREE.Vector3(0,1.6,0)},
  };
  const blades=createBlades(shared,{density:.38,...options},()=>0);
  const flowers=createFlowers(shared,options,()=>0);
  blades.init();
  function go(x,z,y=1.6) {
    shared.uCamPos.value.set(x,y,z);
    blades.follow(x,z);
    flowers.follow(x,z);
  }
  go(0,0);
  return {blades,flowers,go};
}
const shown=group=>group.children.filter(mesh=>mesh.visible);
const count=group=>shown(group).reduce((n,mesh)=>n+mesh.geometry.instanceCount,0);
const positions=group=>group.children.map(mesh=>[mesh.position.x,mesh.position.z].join(','));
const snapshot=group=>shown(group).map(({position,geometry:g})=>[
  position.x,position.z,g.instanceCount,g.attributes.aCell.array.slice(0,g.instanceCount*2),
]);

test('Bare ground skips both grass and flowers even under a bloom mask',()=>{
  const {blades,flowers,go}=landscape(()=>[0,255]);
  for(const [x,z] of [[-9,4],[1.6,-12.8],[0,0],[411,92]]) {
    go(x,z);
    assert.equal(count(blades.group),0);
    assert.equal(count(flowers.group),0);
  }
});

test('Crossing a tile boundary recycles one column, then restores the same plants',()=>{
  const {blades,flowers,go}=landscape(()=>[255,13]);
  const first=snapshot(flowers.group);
  const positions0=positions(flowers.group);
  const near=blades.rings[0];
  const prior=near.tiles.map(tile=>tile.mapX);
  assert.ok(count(flowers.group)>0 && count(flowers.group)<36*900*.3);
  go(3.1,0);
  assert.equal(near.tiles.filter((t,i)=>t.mapX!==prior[i]).length,near.ring.tiles);
  go(12.1,0);
  const positions1=positions(flowers.group);
  assert.equal(positions1.filter((p,i)=>p!==positions0[i]).length,8);
  assert.equal(new Set(positions1).size,64);
  for(const [x,z] of [[29.7,-41],[-700,1240],[.3,-.1],[0,0]]) go(x,z);
  assert.deepEqual(snapshot(flowers.group),first);
});

test('An isolated green texel keeps every neighbouring bilinear candidate',()=>{
  const {blades}=landscape((x,z)=>[x===-1&&z===0?255:0,0],{density:1});
  for(const ring of blades.rings.filter(r=>r.compact)) {
    const source=ring.geometry.attributes.aCell.array;
    let expected=0;
    for(const tile of ring.tiles) {
      let n=0;
      for(let i=0;i<ring.geometry.instanceCount;i++) {
        const x=tile.mapX+source[2*i]*ring.ring.cell;
        const z=tile.mapZ+source[2*i+1]*ring.ring.cell;
        if(x>=.5||z>=1.5||x+ring.ring.cell<=-1.5||z+ring.ring.cell<=-.5) continue;
        n++;
      }
      if(n) {
        assert.ok(tile.alive);
        assert.ok(tile.mesh.geometry.instanceCount>=n);
      }
      expected+=n;
    }
    assert.ok(expected>0);
  }
});

test('Density changes repack in place and high views skip local geometry',()=>{
  const {blades,flowers,go}=landscape(()=>[255,255],{reach:34});
  assert.deepEqual(blades.rings.map(r=>r.ring.name),['near','mid','wide']);
  assert.ok(shown(flowers.group).every(mesh=>mesh.geometry.instanceCount===900));
  go(11.99,0);
  assert.ok(shown(flowers.group).some(mesh=>mesh.position.x===36));
  go(0,0);
  const before=count(blades.group);
  blades.setDensity(.08);
  go(0,0);
  assert.ok(count(blades.group)<before*.3);
  go(0,0,124);
  assert.ok(!blades.group.visible&&!flowers.group.visible);
  go(0,0);
  assert.ok(blades.group.visible&&flowers.group.visible);
});

test('Distant trees preserve trunk, lower branches and crown coordinates',()=>{
  const c=new THREE.Vector3(2,7,1);
  const o={girth:.3};
  const clumps=[{c,r:1.1,open:.8,phase:.331,limb:true}];
  const g=crownGeometry({clumps,top:new THREE.Vector3(0,5,0),o,crownY:7,seed:2});
  assert.equal(g.index.count,24);
  for(const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
  assert.deepEqual(Array.from(g.attributes.position.array.slice(-3)),c.toArray());
});

test('Far groves stay outside the 2048 m survey square',()=>{
  const far=createFarLand({uniforms:{}});
  const groves=far.children[1].geometry.attributes.position;
  assert.ok(groves.count>0);
  for(let i=0;i<groves.count;i++) {
    const x=Math.abs(groves.getX(i)),z=Math.abs(groves.getZ(i));
    assert.ok(Math.max(x,z)*4>=1024,'Procedural trees entered the survey');
  }
});

test('Folded twig and ground leaf have finite normals and no collapsed faces',()=>{
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  for(const twig of [false,true]) {
    const geometry=leafMesh(twig);
    const idx=geometry.index.array,p=geometry.attributes.position;
    assert.equal(idx.length/3,twig?162:12,'Close foliage triangle budget');
    for(const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
    for(let i=0;i<idx.length;i+=3) {
      a.fromBufferAttribute(p,idx[i]);
      b.fromBufferAttribute(p,idx[i+1]);
      c.fromBufferAttribute(p,idx[i+2]);
      assert.ok(a.sub(b).cross(c.sub(b)).lengthSq()>1e-10);
    }
  }
});
