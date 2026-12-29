import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {lawnTrim} from '../src/campus/lawn-trim.js';
import {clearPaving} from '../src/campus/paving.js';

// Decode the two lookups used by the vertex shader, in millimetres.
function top({data,width:n},x,z) {
  const k=4*(Math.floor(x/8)+Math.floor(z/8)*n);
  const slot=(data[k]|data[k+1]<<8)-1;
  if(slot<0)return 0;
  const u=Math.floor(x*16)%128,v=Math.floor(z*16)%128;
  const across=Math.floor(n/32);
  const px=(slot%across)*32+(u>>2);
  const py=n+Math.floor(slot/across)*32+(v>>2);
  const i=4*(px+py*n);
  const visible=(data[i]|data[i+1]<<8)&(1<<((u%4)+4*(v%4)));
  return visible?data[i+2]:0;
}

test('Subcell trim clips even diagonal slivers without paving the rest of a lawn',()=>{
  const t=lawnTrim(64,0,0,x=>x<9);
  t.raster(0,0,11,0,11,4,.019);
  t.raster(0,0,0,4,11,4,.019);
  t.raster(1.31,0,1.68,0,1.68,4,0);
  t.raster(1.31,0,1.31,4,1.68,4,0);
  t.raster(2,0,2.08,0,6,4,0);
  const trim=t.finish();
  assert.equal(trim.count,2);
  for(const z of [.031,.095,.157,.219,.381,.844,1.711,3.729]){
    for(const x of [1.316,1.552,1.67,2+z+.001,9.1,19])assert.equal(top(trim,x,z),0);
    for(const x of [.03,1.203,1.78,7.99,8.01,8.92])assert.equal(top(trim,x,z),19);
  }
});

test('Final floor transforms clip grass independent of traversal order',()=>{
  function slab(offset,width,y,finish){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute([0,y,0,width,y,0,width,y,5,0,y,5],3));
    g.setAttribute('aMark',new Float32BufferAttribute([finish,finish,finish,finish],1));
    g.setIndex([0,1,2,0,2,3]);
    const mesh=new Mesh(g);
    mesh.position.set(offset,0,1);
    return mesh;
  }
  const lawn=slab(0,11,.041,38),path=slab(7.93,.16,.05,1);
  for(const groups of [[lawn,path],[path,lawn]]){
    let trim;
    const field={uniforms:{
      tMap:{value:{image:{data:new Uint8Array(64*64*4),width:64}}},
      uExtentMin:{value:{x:-2,y:0}}
    },blades:{setTrim:t=>{trim=t;}}};
    const {stats,surfaceAt}=clearPaving(field,groups);
    assert.equal(stats.tested,4);
    assert.equal(stats.floors,4);
    assert.ok(Math.abs(surfaceAt(8,3)-.05)<1e-6);
    assert.equal(top(trim,8+2,3),0);
    assert.equal(top(trim,7.773+2,3),41);
    assert.equal(top(trim,8.19+2,3),41);
  }
});
