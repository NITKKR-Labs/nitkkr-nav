import {test} from 'node:test';
import assert from 'node:assert/strict';
import {brushTrail} from '../src/nature/garden-motion.js';
import {boxwood} from '../src/campus/architecture/boxwood.js';
import {foldedLeaf} from '../src/campus/architecture/sprig.js';

test('Nearby foliage uses one frame-rate independent contact trail per field',()=>{
  for(const frames of [24,30,60,90,144]){
    const contact={x:0,y:.19,z:.1,w:.185};
    const uniforms={uPushers:{value:[contact]},uTime:{value:0}};
    const trail=brushTrail(uniforms);
    assert.equal(trail,brushTrail(uniforms));
    trail.update();
    contact.x=1.2;
    for(let j=1;j<=frames/2;j++){
      uniforms.uTime.value=j/frames;
      trail.update();
      trail.update();
    }
    const [fast,,,,slow]=trail.value;
    assert.ok(fast<1.2&&fast>slow&&slow>1.11);
    assert.ok(Math.abs(fast-1.2*(1-Math.exp(-14.3*.5)))<1e-5);
    assert.ok(Math.abs(slow-1.2*(1-Math.exp(-6.27*.5)))<1e-5);
    contact.x=420;
    uniforms.uTime.value+=1/frames;
    trail.update();
    assert.equal(trail.value[0],420);
    assert.equal(trail.value[4],420);
    contact.w=0;
    trail.update();
    assert.ok(trail.value.every(v=>v===0));
  }
});

test('All four cutouts remain filtered, bounded and use one atlas',()=>{
  const map=boxwood();
  assert.equal(map,boxwood());
  assert.ok(map.generateMipmaps);
  const {data,width,height}=map.image;
  assert.equal(data.byteLength,256*256*4);
  for(let tile=0;tile<4;tile++){
    let opaque=0;
    for(let z=0;z<height/2;z++)for(let x=0;x<width/2;x++){
      const i=4*(x+128*(tile%2)+(z+128*(tile>>1))*width);
      assert.ok(data[i+3]<=data[i+2]);
      if(z===0||x===0||z===127||x===127)assert.equal(data[i+2],0);
      if(data[i+2])opaque++;
    }
    assert.ok(opaque>1600&&opaque<14744);
  }
});

test('Both exposed sides of a leaf use identical roots, vein and tip coordinates',()=>{
  const faces=[];
  const m={face(points,n){faces.push({points,n});}};
  foldedLeaf(m,[46,.731,-2],1.244,.68,.172,.074,.083,[.1,.2,.08]);
  assert.equal(faces.length,2);
  const [a,b]=faces.map(f=>f.points);
  assert.deepEqual(a[0],b[0]);
  assert.equal(a[0][4],0);
  assert.deepEqual(a[3],b[1]);
  assert.equal(a[3][4],1);
  assert.ok(a[1][3]*b[2][3]<0);
  for(const face of faces)assert.ok(face.points.flat().concat(face.n).every(Number.isFinite));
});

test('Only rooted scenery receives a near contact patch at its transformed support height',async()=>{
  const {Group}=await import('three');
  const {rootShade}=await import('../src/nature/garden-contact.js');
  const group=new Group();
  assert.equal(rootShade([group],()=>0),undefined);
  group.position.set(-150,0,121);
  group.rotation.y=Math.PI/2;
  group.userData.plantRoots=[[1,.042,2,1,0,3.75,1.2],[1,1.27,-8,1,0,2,1]];
  group.updateMatrixWorld(true);
  const shadow=rootShade([group],()=>.037);
  assert.ok(shadow.near(-148,120));
  assert.ok(!shadow.near(-77,89));
  assert.equal(shadow.mesh.geometry.index.count,6);
  const p=shadow.mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-.041)<1e-6);
  assert.ok(Math.abs(.5*(p.getX(0)+p.getX(2))+148)<1e-6);
  assert.ok(Math.abs(.5*(p.getZ(0)+p.getZ(2))-120)<1e-6);
  assert.equal(shadow.mesh.material.depthWrite,false);
});
