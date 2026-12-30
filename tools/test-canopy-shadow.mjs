import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Triangle,Vector3} from 'three';
import {canopyShadow,crownTaper,shadowCylinder,shadowCylinders} from '../src/nature/canopy-shadow.js';

test('Every crown bough casts at its own tip within the original shadow budget',()=>{
  // Include every size in the campus survey, including rounding boundaries.
  for(let n=14;n<=37;n++){
    const boughs=Array.from({length:n},(_,i)=>({
      c:new Vector3(10*i,3+i*.071,Math.sin(i)),phase:(i*.618)%1,r:.65+.51*(i%3),
    }));
    const shadow=canopyShadow(boughs);
    const {position:p}=shadow.attributes;
    const index=shadow.index.array;
    // The preceding proxy spent 20 triangles for every complete block
    // of 240 positions in the 42-position indexed crown.
    assert.equal(index.length/3,20*Math.floor(n*42/240));
    const seen=new Set();
    for(let i=0;i<index.length;i+=3){
      const points=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,index[i+k]));
      const id=Math.round(points[0].x/10);
      seen.add(id);
      const {c,r}=boughs[id];
      for(const v of points){
        assert(v.distanceTo(c)<1.32*r,'A shadow face bridges separate boughs');
      }
      const tri=new Triangle(...points);
      assert(tri.getArea()>.1*r*r,'Degenerate canopy proxy');
      assert(Math.abs(tri.getNormal(new Vector3()).y)>.1,'No overhead footprint');
    }
    assert.equal(seen.size,n);
  }
});

test('An empty canopy has no shadow triangles',()=>{
  const geometry=canopyShadow([]);
  assert.equal(geometry.index.count,0);
  assert.equal(geometry.attributes.position.count,0);
});

test('Shadow bounds use the trunk draw range even with a shared branch buffer',()=>{
  const wood=new BufferGeometry()
    .setAttribute('position',new Float32BufferAttribute([0,-1,0, 3,1,-4, 0,3,0, 100,100,100],3))
    .setIndex([0,1,2, 1,2,3]);
  wood.setDrawRange(0,3);
  assert.deepEqual(shadowCylinder(wood,canopyShadow([])),{mid:1,half:2,radius:5});
  wood.setDrawRange(3,0);
  assert.deepEqual(shadowCylinder(wood),{mid:0,half:0,radius:0});
});

test('Both the low sun and the close camera keep the extremes of a leaning tree',()=>{
  const points=[new Vector3(0,-.6,0),new Vector3(3,11,-4),new Vector3(0,22,0),new Vector3(-4,17,3)];
  const shape=new BufferGeometry().setFromPoints(points);
  const m=new Matrix4().makeRotationY(1.8).scale(new Vector3(.83,1.12,.83)).setPosition(392,1.53,-211);
  m.elements[4]=.07;
  m.elements[6]=-.05;
  const cylinder=shadowCylinder(shape);
  const {top,bottom}=crownTaper(cylinder,shape);
  assert.ok(top>0&&bottom>0&&top!==bottom);
  const b=shadowCylinders({count:1,instanceMatrix:{array:m.elements}},cylinder);
  const center=new Vector3().fromArray(b),axis=new Vector3().fromArray(b,3);
  for(const point of points){
    const relative=point.clone().applyMatrix4(m).sub(center);
    for(const lean of [-20,-.8,0,1.5,20]){
      assert(Math.abs(relative.x-lean*relative.y)<=Math.abs(axis.x-lean*axis.y)+b[6]+.001);
      assert(Math.abs(relative.z-lean*relative.y)<=Math.abs(axis.z-lean*axis.y)+b[6]+.001);
      for(let t=0;t<Math.PI*2;t+=.1){
        const n=new Vector3(Math.cos(t),lean,Math.sin(t)).normalize();
        const dot=n.dot(axis),height=Math.abs(dot),radius=b[6]*Math.hypot(n.x,n.z);
        const reach=height+radius-Math.min(height,radius)*(dot>0?top:bottom);
        assert(n.dot(relative)<=reach+.001);
      }
    }
  }
});
