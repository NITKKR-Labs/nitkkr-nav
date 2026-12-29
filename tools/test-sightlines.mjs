import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,OrthographicCamera,Frustum,Matrix4,Vector2,Vector3} from 'three';
import {createBlades} from '../src/lib/blades.js';
import {reachFor} from '../src/campus/sightlines.js';

test('The whole campus comes into view on climbs and long lenses',()=>{
  const cam=new PerspectiveCamera(72,1.44,.12,40000);
  cam.position.y=1.68;
  assert.equal(reachFor(cam,532),532);
  assert.equal(reachFor(cam,532,true),Infinity);
  cam.position.y=20;
  assert.ok(reachFor(cam,368)>1900);
  cam.position.y=35;
  assert.equal(reachFor(cam,368),Infinity);
  cam.position.y=2;
  cam.fov=12;
  cam.updateProjectionMatrix();
  assert.ok(reachFor(cam,368)>1800);
  assert.equal(reachFor(new OrthographicCamera(),368),Infinity);
});

function lawn(density,reach){
  const width=400,data=new Uint8Array(4*width*width);
  for(let i=1;i<data.length;i+=4)data[i]=255;
  const shared={
    tMap:{value:{image:{width,data}}},uPaving:{value:true},
    uCamPos:{value:new Vector3()},uExtentMin:{value:new Vector2(-200,-200)},uExtentInv:{value:1/width},uRealism:{value:1},
  };
  const grass=createBlades(shared,{height:.3,density,reach,seed:5},()=>0);
  const camera=new PerspectiveCamera(62,16/9,.12,40000),frustum=new Frustum();
  grass.init();
  const draw=(x,z,y,yaw,aspect,lean)=>{
    camera.aspect=aspect;
    camera.position.set(x,y,z);
    camera.rotation.set(lean,yaw,0,'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    shared.uCamPos.value.copy(camera.position);
    grass.follow(x,z);
    grass.see(camera);
    return grass.rings.flatMap(r=>r.tiles.filter(t=>t.mesh.visible&&frustum.intersectsObject(t.mesh)).map(tile=>({r,tile})));
  };
  return {grass,camera,draw,frustum};
}

test('The same world plants survive a full turn, tile recycling and a density change',()=>{
  const {grass,draw}=lawn(.8,Infinity);
  const first=[4.54,-7.199,1.69,0,16/9,-.25];
  const sample=(rows)=>rows.map(({tile:t})=>{
    const g=t.mesh.geometry,a=g.attributes.aCell;
    return [t.mapX,t.mapZ,g.instanceCount,Buffer.from(a.array.subarray(0,g.instanceCount*2))];
  });
  const rows=draw(...first);
  const versions=()=>rows.map(({tile})=>tile.mesh.geometry.attributes.aCell.version);
  const before=versions();
  const state=sample(rows);
  assert.deepEqual(sample(draw(...first)),state);
  assert.deepEqual(versions(),before);
  const size=rows=>rows.reduce((sum,row)=>sum+row[2],0);
  grass.fullDetail(true);
  const all=sample(draw(...first));
  assert.ok(size(state)<.67*size(all));
  grass.fullDetail(false);
  for(const [x,z,yaw] of [[4.54,-7.199,Math.PI],[3,13,5],[81,-27,.19],[-80,22,2]])draw(x,z,1.7,yaw,.54,.1);
  assert.deepEqual(sample(draw(...first)),state);
  grass.setDensity(.14);
  assert.ok(size(sample(draw(...first)))<size(state)*.25);
  grass.setDensity(.8);
  assert.deepEqual(sample(draw(...first)),state);
});

test('The grass window retains all projected roots inside each fade band',()=>{
  for(const [density,reach] of [[.1,34],[.72,Infinity]]){
    const {draw,frustum}=lawn(density,reach);
    let required=0;
    const point=new Vector3();
    for(const [x,z,y,yaw,aspect,lean] of [
      [0,0,1.7,0,1.6,0],[1.455,-3,2,.3,.46,-.11],[-8.1,-33,1.35,2.19,.51,-.71],
      [14.4,28.8,1.58,Math.PI,1.8,.17],[22.3,-8,15,-2.4,2.02,-1.31],
    ]){
      for(const {r,tile:t} of draw(x,z,y,yaw,aspect,lean)){
        const g=t.mesh.geometry;
        const drawn=new Set(t.blocks.target.subarray(0,g.instanceCount));
        assert.equal(drawn.size,g.instanceCount);
        assert.equal(t.pending,false);
        const original=t.blocks.original;
        const bytes=new Uint8Array(original.buffer);
        const {cell,fade}=r.ring;
        for(let i=0;i<t.blocks.cuts[64];i++){
          const wx=t.mapX+(bytes[2*i]+.5)*cell,wz=t.mapZ+(bytes[2*i+1]+.5)*cell;
          const d=(wx-x)**2+(wz-z)**2;
          if(d<Math.max(0,fade[0])**2||d>fade[3]**2||!frustum.containsPoint(point.set(wx,.05,wz)))continue;
          if(!drawn.has(original[i]))assert.fail('Missing '+r.ring.name+' root at '+wx+', '+wz);
          required++;
        }
      }
    }
    assert.ok(required>800);
  }
});

test('one draw per ring preserves every local cell across pans, turns and teleports',()=>{
  for(const [density,reach] of [[1,Infinity],[.1,34]]){
    const {grass,draw}=lawn(density,reach);
    const route=[
      [0,0,1.67,0,1.63,-.25],[0,0,1.67,.076,1.63,-.25],
      [22,-14,18,-.593,2,-1.251],[22,-14,1.65,2.5,.45,.84],
      [-147.21,158,1.7,-1,.59,.14],[150,-133,1.74,1.7,2,-.28],
      [0,0,1.67,0,1.63,-.25],
    ];
    assert.equal(grass.group.children.length,grass.rings.length);
    for(const pose of route){
      const patches=draw(...pose);
      for(const ring of grass.rings){
        const g=ring.batch.geometry;
        const out=g.attributes.aCell;
        assert.ok(g.instanceCount<=out.count);
        assert.equal(ring.batch.visible,g.instanceCount>0);
        let n=0;
        for(const {r,tile} of patches){
          if(r!==ring)continue;
          const patch=tile.mesh.geometry;
          const src=patch.attributes.aCell.array;
          const x=Math.round(tile.mapX/r.ring.cell),z=Math.round(tile.mapZ/r.ring.cell);
          for(let j=0;j<2*patch.instanceCount;j+=2){
            if(out.getX(n)!==x+src[j]||out.getY(n)!==z+src[j+1])
              assert.fail('Displaced '+r.ring.name+' blade '+n);
            n++;
          }
        }
        assert.equal(n,g.instanceCount);
      }
      const versions=()=>grass.rings.map(r=>r.batch.geometry.attributes.aCell.version);
      const since=versions();
      draw(...pose);
      assert.deepEqual(versions(),since);
    }
  }
});
