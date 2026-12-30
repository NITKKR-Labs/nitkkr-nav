import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,BufferGeometry,BufferAttribute,DynamicDrawUsage,Group,Mesh,
  MeshBasicMaterial,PerspectiveCamera,Frustum,Matrix4} from 'three';
import {PaintedFaces} from '../src/campus/things/paint-mesh.js';
import {storeArchitecture} from '../src/campus/mesh-storage.js';
import {depthGeometry} from '../src/campus/depth-geometry.js';
import {splitDetail,detailCache,retainDetail} from '../src/campus/detail.js';

// Include two normals meeting at a corner, coincident material changes,
// half floats, mixed triangles/quads and a final cut across a scratch page.
function example(count=1347){
  const batch=new PaintedFaces(),t={c:1,s:0,x:0,z:0};
  for(let i=0;i<count;i++){
    const size=i%2?.17:2,k=(i>>1)%30;
    const vertices=[[k,0,-4,0,1],[k+size,0,-4,1,1],[k+size,size,-4,1,0],[k,size,-4,0,0]];
    if(i%5===0)vertices.pop();
    const paint={colour:[.61354,(i%9)*.015,.9922],finish:i%43,param:i*.00033,glow:i%8};
    batch.face(t,paint,vertices,i%2?[0,1,0]:[0,0,1]);
  }
  const mesh=new Mesh(batch.build(),new MeshBasicMaterial());
  storeArchitecture(mesh);
  return mesh;
}
function valuesAt(g,name,index){
  const a=g.getAttribute(name),start=index*a.itemSize;
  return Array.from(a.array.subarray(start,start+a.itemSize));
}
test('Transparent sprig corners shade only the inner envelope, even at a shared masonry corner',()=>{
  const square=[[0,0,0,0,0],[0,1,0,0,1],[1,1,0,1,1],[1,0,0,1,0]];
  const normal=[0,0,1],turn={c:1,s:0,x:0,z:0};
  for(const count of [1,120]){
    const batch=new PaintedFaces();
    const m={finish:0,param:0,glow:0,colour:[.15,.26,.23]};
    batch.face(turn,m,square,normal);
    for(let j=0;j<count;j++)batch.face(turn,{...m,finish:5,param:-1.75},square,normal);
    const g=batch.build(),original=g.attributes.position.array.slice(),copy=depthGeometry(g);
    assert.deepEqual(g.attributes.position.array,original);
    const p=copy.attributes.position,index=copy.index;
    const vertex=i=>[p.getX(index.getX(i)),p.getY(index.getX(i))];
    assert.deepEqual(vertex(0),[0,0]);
    assert.deepEqual(vertex(2),[1,1]);
    for(let i=6;i<index.count;i+=6){
      assert.deepEqual(vertex(i),[0,.5]);
      assert.deepEqual(vertex(i+1),[.5,1]);
      assert.deepEqual(vertex(i+2),[1,.5]);
      assert.deepEqual(vertex(i+5),[.5,0]);
    }
    assert.equal(index.count,g.index.count);
    assert.deepEqual(Object.keys(copy.attributes),['position']);
  }
});

test('a sun caster carries only positions, welding identical corners with exact triangle order',()=>{
  const g=example().geometry;
  const sun=depthGeometry(g);
  assert.deepEqual(Object.keys(sun.attributes),['position']);
  assert.ok(sun.attributes.position.count<g.attributes.position.count*.1);
  assert.equal(g.index.count,sun.index.count);
  for(let i=0;i<g.index.count;i++)assert.deepEqual(
    valuesAt(g,'position',g.index.array[i]),valuesAt(sun,'position',sun.index.array[i]));
  const dynamic=new BoxGeometry();
  dynamic.attributes.position.setUsage(DynamicDrawUsage);
  assert.equal(depthGeometry(dynamic),dynamic);
  const simple=new BoxGeometry();
  const copy=depthGeometry(simple);
  assert.notEqual(simple.index,copy.index);
  assert.notEqual(simple.attributes.position,copy.attributes.position);
  assert.equal(simple.attributes.position.array,copy.attributes.position.array);
});
test('far shell and near trim partition complete faces without loss of materials, UVs or normal precision',()=>{
  const g=example().geometry;
  const both=splitDetail(g);
  assert.ok(both&&both.every(x=>x.index.count>1200));
  const cursors=[0,0];
  for(let i=0,j=0;i<g.index.count;j++){
    const side=j%2,part=both[side];
    const n=j%5?6:3;
    for(let k=0;k<n;k++,i++){
      const from=g.index.array[i],to=part.index.array[cursors[side]++];
      for(const [name,a] of Object.entries(g.attributes)){
        const b=part.attributes[name];
        assert.equal(a.normalized,b.normalized);
        assert.equal(a.constructor,b.constructor);
        assert.deepEqual(valuesAt(part,name,to),valuesAt(g,name,from));
      }
    }
  }
  assert.deepEqual(both.map(g=>g.index.count),cursors);
  assert.equal(splitDetail(example(6).geometry),null);
  g.index.array[90]=0;
  assert.equal(splitDetail(g),null);
});
test('travel evicts unused display buffers, keeps nearby turns warm and restores detail through a zoom',()=>{
  const group=new Group(),m=example();
  group.add(m);
  const cache=detailCache(false);
  cache.add(group);
  const cam=new PerspectiveCamera(68,1,.1,6000),f=new Frustum();
  let time=0;
  const paint=()=>{
    group.traverseVisible(o=>{if(o.isMesh&&f.intersectsObject(o))o.onBeforeRender();});
  };
  function go(z,ticks=1,reach=200,lookAway=false){
    cam.position.set(8,1,z);
    cam.rotation.y=lookAway?Math.PI:0;
    cam.updateMatrixWorld(true);
    f.setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    for(let i=0;i<ticks;i++)cache.update(cam,reach,false,time+=1000/60);
  }
  const detail=m.children[0];
  go(330);paint();
  assert.equal(detail.visible,false);
  assert.equal(cache.stats.uploads,1);
  go(175);paint();
  assert.equal(detail.visible,true);
  const max=cache.stats.resident;
  assert.equal(cache.stats.uploads,2);
  go(210);assert.equal(detail.visible,true);
  go(230);assert.equal(detail.visible,false);
  go(10,140,200,true);
  assert.equal(cache.stats.resident,max);
  go(600,2,860);assert.equal(detail.visible,true);
  go(600,24,200,true);
  assert.equal(cache.stats.resident,0);assert.equal(cache.stats.releases,2);
  go(10);paint();
  assert.equal(cache.stats.resident,max);assert.equal(cache.stats.uploads,4);
  const mirror=new Mesh(m.geometry,m.material);
  retainDetail(mirror);
  for(let i=0;i<450;i++){
    go(600,2,200,true);
    mirror.onBeforeRender();
  }
  assert.equal(cache.stats.releases,3);
  assert.ok(cache.stats.resident<max&&cache.stats.resident>0);
  cache.invalidate();
  assert.equal(cache.stats.resident,0);
  go(10);paint();
  assert.equal(cache.stats.resident,max);
});
test('stationary pages expire in bounded batches even after a long orbit',()=>{
  const group=new Group(),cache=detailCache(true);
  for(let i=0;i<6;i++)group.add(example());
  cache.add(group);
  const camera=new PerspectiveCamera();
  camera.position.set(0,1,135);
  cache.update(camera,200,false,0);
  group.traverseVisible(o=>{if(o.isMesh)o.onBeforeRender();});
  assert.equal(cache.stats.uploads,12);
  for(let i=1;i<55;i++){
    camera.rotation.y=i*.1;
    cache.update(camera,200,false,100*i);
  }
  assert.equal(cache.stats.releases,0);
  for(const [time,total] of [[5501,5],[5518,10],[5535,12]]){
    cache.update(camera,200,false,time);
    assert.equal(cache.stats.releases,total);
  }
  assert.equal(cache.stats.resident,0);
  // A page drawn after the last expiry must schedule its own retirement.
  group.children[0].onBeforeRender();
  cache.update(camera,200,false,11100);
  assert.equal(cache.stats.releases,13);
});
test('unknown vertex layouts keep their original geometry',()=>{
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array(6000),3));
  assert.equal(splitDetail(g),null);
  assert.equal(depthGeometry(g),g);
});

test('depth remaps preserve first occurrence, bounds and independent storage across the 16-bit boundary',()=>{
  const n=65538;
  // A subarray catches a weld that reads the start of the backing buffer.
  const positions=new Float32Array(3*n+5).subarray(5);
  const input=new BufferAttribute(Uint32Array.from({length:n},(_,i)=>n-i-1),1);
  const results=[];
  for(const count of [65535,65536]){
    const g=new BufferGeometry().setIndex(input);
    for(let i=0;i<n;i++){
      const v=i%count;
      positions[i*3]=v/32;
      positions[i*3+1]=v%23-11;
      positions[i*3+2]=Math.sin(v*.072);
    }
    g.setAttribute('position',new BufferAttribute(positions,3));
    g.setAttribute('aPaint',new BufferAttribute(new Uint8Array(n),1,true));
    g.setDrawRange(3,n-6);
    const expected=new BufferGeometry().setAttribute('position',g.attributes.position);
    expected.computeBoundingBox();
    expected.computeBoundingSphere();
    const caster=depthGeometry(g);
    assert.deepEqual(caster.drawRange,g.drawRange);
    assert.equal(caster.attributes.position.count,count);
    assert.equal(caster.index.array.constructor,count===65535?Uint16Array:Uint32Array);
    for(const mesh of [g,caster]){
      assert.ok(mesh.boundingBox.equals(expected.boundingBox));
      assert.ok(mesh.boundingSphere.equals(expected.boundingSphere));
    }
    assert.notEqual(caster.boundingBox,g.boundingBox);
    assert.notEqual(caster.boundingSphere,g.boundingSphere);
    results.push(caster);
  }
  // A second weld cannot overwrite any part of the first caster.
  for(const g of results){
    const count=g.attributes.position.count;
    for(let j=0;j<n;j++)assert.equal(g.index.array[j],(n-j-1)%count);
  }
});

test('split batches choose their own index width and retain packed values through long runs',()=>{
  // 16384 quads, then 16383 quads and a triangle. The shorter batch can
  // use the last legal 16-bit index, while the larger one must promote.
  const n=65536+65535;
  const x=new Float32Array(n*3),index=new Uint32Array(32767*6+3);
  const tags=new Uint8Array(n);
  for(let i=0,k=0;i<n;i+=4){
    const width=i<65536?.17:1.5;
    x[i*3+3]=x[i*3+6]=width;
    x[i*3+7]=width;
    index[k++]=i;index[k++]=i+1;index[k++]=i+2;
    if(i+3<n){
      x[i*3+10]=width;
      index[k++]=i;index[k++]=i+2;index[k++]=i+3;
    }
  }
  for(let i=0;i<n;i++)tags[i]=i%251;
  const g=new BufferGeometry().setIndex(new BufferAttribute(index,1));
  g.setAttribute('position',new BufferAttribute(x,3));
  g.setAttribute('aPaint',new BufferAttribute(tags,1,true));
  g.setAttribute('aMark',new BufferAttribute(new Uint16Array(n),1));
  const [far,near]=splitDetail(g);
  assert.ok(far.index.array instanceof Uint16Array);
  assert.ok(near.index.array instanceof Uint32Array);
  assert.equal(near.index.array.at(-1),65535);
  assert.equal(far.index.array.at(-1),65534);
  assert.deepEqual(near.attributes.aPaint.array,tags.subarray(0,65536));
  assert.deepEqual(far.attributes.aPaint.array,tags.subarray(65536));
  assert.deepEqual(near.attributes.position.array,x.subarray(0,65536*3));
  assert.deepEqual(far.attributes.position.array,x.subarray(65536*3));
});
