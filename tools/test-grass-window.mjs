import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector2,Vector3} from 'three';
import {createBlades} from '../src/lib/blades.js';

test('Partial uploads preserve the ordered grass buffer through turns and stationary edits',()=>{
  const width=400,data=new Uint8Array(4*width*width);
  // Disconnected strips leave empty columns and gaps within each patch.
  for(let z=0;z<width;z++)for(let x=0;x<width;x++){
    if((x+z)%17<5&&x%11<7)data[4*(z*width+x)+1]=255;
  }
  const shared={tMap:{value:{image:{width,data}}},uPaving:{value:true},
    uCamPos:{value:new Vector3()},uExtentMin:{value:new Vector2(-200,-200)},
    uExtentInv:{value:1/width},uRealism:{value:0}};
  const grass=createBlades(shared,{density:.8,height:.3,seed:5},()=>0);
  const camera=new PerspectiveCamera(52,1.6,.12,40000);
  grass.init();
  const copies=new Map();
  let partial=0;
  function draw(x,z,yaw){
    camera.position.set(x,1.74,z);
    camera.rotation.set(-.27,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    shared.uCamPos.value.copy(camera.position);
    grass.follow(x,z);
    grass.see(camera);
    let total=0;
    for(const {batch} of grass.rings){
      const {attributes:{aCell},instanceCount}=batch.geometry;
      const length=2*instanceCount;
      total+=instanceCount;
      // Mirror a renderer which receives only dirty ranges after its first upload.
      let copy=copies.get(batch);
      if(copy?.attribute!==aCell){
        copy={attribute:aCell,data:aCell.array.slice()};
        copies.set(batch,copy);
      }else if(copy.version!==aCell.version){
        for(const {start,count} of aCell.updateRanges){
          if(count<length)partial++;
          copy.data.set(aCell.array.subarray(start,start+count),start);
        }
      }
      copy.version=aCell.version;
      aCell.clearUpdateRanges();
      assert.deepEqual(copy.data.subarray(0,length),aCell.array.subarray(0,length));
    }
    return total;
  }
  const first=draw(2.91,-7.23,.4);
  grass.setHeight(.58);
  assert.ok(draw(2.91,-7.23,.4)>first);
  grass.setHeight(.3);
  assert.equal(draw(2.91,-7.23,.4),first);
  for(let i=0;i<80;i++)draw(2.91+i*.15,-7.23+i*.073,.4+i*.087);
  assert.ok(partial>0);
  grass.setDensity(.2);
  assert.ok(draw(2.91,-7.23,.4)<first);
  grass.setDensity(.8);
  assert.equal(draw(2.91,-7.23,.4),first);
  const snapshots=()=>grass.rings.map(r=>[r.revision,r.batch.geometry.attributes.aCell.version]);
  const still=snapshots();
  let transforms=0;
  for(const r of grass.rings)for(const {mesh} of r.tiles){
    const original=mesh.updateMatrix;
    mesh.updateMatrix=function(){transforms++;original.call(this);};
  }
  for(let i=0;i<6;i++)assert.equal(draw(2.91,-7.23,.4),first);
  assert.deepEqual(snapshots(),still);
  grass.setDensity(.27,true);
  const frames=Math.max(...grass.rings.map(r=>r.tiles.length));
  let sparse;
  for(let i=0;i<=frames;i++)sparse=draw(2.91,-7.23,.4);
  assert.ok(sparse<first);
  grass.setDensity(.27);
  assert.equal(draw(2.91,-7.23,.4),sparse);
  assert.equal(transforms,0);
  draw(3.17,-7.23,.5);
  draw(10,-7.23,.5);
  assert.ok(transforms>0&&transforms<grass.rings.reduce((n,r)=>n+r.tiles.length,0));
});
