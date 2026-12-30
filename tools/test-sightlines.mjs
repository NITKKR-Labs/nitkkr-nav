import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,Mesh,PerspectiveCamera,OrthographicCamera,Frustum,Matrix4,Vector2,Vector3} from 'three';
import {createBlades} from '../src/lib/blades.js';
import {MAX_STEM} from '../src/lib/grass-window.js';
import {sightlines,reachFor,projectedScale} from '../src/campus/sightlines.js';

test('a stationary view reuses building visibility and respects turns, lens shifts and full detail',()=>{
  const buildings=new Group(),item=new Mesh(new BoxGeometry(4,4,4));
  item.position.set(0,0,-90);
  buildings.add(item);
  const view=sightlines({buildings,things:{group:new Group()},trees:{see(){}},quality:'high'});
  let writes=0,visible=true;
  Object.defineProperty(item,'visible',{get(){return visible;},set(v){writes++;visible=v;}});
  const cam=new PerspectiveCamera(66,1.6,.12,40000);
  const draw=()=>{cam.updateMatrixWorld();view.draw(cam,0,900);return visible;};
  assert.ok(draw());
  for(let i=0;i<20;i++)assert.ok(draw());
  assert.equal(writes,1);
  cam.rotation.y=Math.PI;
  assert.equal(draw(),false);
  view.full=true;assert.ok(draw());
  view.full=false;assert.equal(draw(),false);
  cam.rotation.y=0;assert.ok(draw());
  cam.setViewOffset(1600,900,0,0,440,900);
  assert.equal(draw(),false);
  cam.clearViewOffset();assert.ok(draw());
  view.scale=24;assert.equal(draw(),false);
});

test('Foliage and small fixtures follow the lens and physical pixel height with bounded magnification',()=>{
  const cam=new PerspectiveCamera(52,1.6,.12,1000);
  const native=projectedScale(cam,900);
  assert.ok(Math.abs(native-1)<.02);
  assert.ok(projectedScale(cam,500)<native&&projectedScale(cam,1900)>native);
  cam.fov=15;cam.updateProjectionMatrix();
  assert.equal(projectedScale(cam,900),2.65);
  cam.fov=110;cam.updateProjectionMatrix();
  assert.equal(projectedScale(cam,440),.73);
  assert.equal(projectedScale(cam,0),1);
  assert.equal(projectedScale(new OrthographicCamera(),1200),1);
});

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

test('Only the distant meadow uses a single tip with the original fold lighting',()=>{
  const {grass}=lawn(.8,Infinity);
  for(const {geometry:g,ring:{rows,sub}} of grass.rings){
    const points=g.attributes.position;
    const n=rows===3?5:rows*2;
    assert.equal(points.count,n*sub);
    assert.equal(g.index.count,sub*3*(n-2));
    for(let i=0;i<g.index.count;i++)assert.ok(g.index.getX(i)<points.count);
    for(let b=0;b<sub;b++){
      const tip=(b+1)*n-1;
      assert.equal(points.getX(tip),1);
      assert.equal(points.getY(tip),1);
      assert.equal(points.getZ(tip),b);
    }
  }
});

test('A live density change converges to the same roots as a cold start, even at rest',()=>{
  const v=[4.54,-7.199,1.69,0,.49,-.25];
  const a=lawn(.21,34),b=lawn(.36,34);
  const roots=({grass,draw})=>{
    draw(...v);
    return grass.rings.map(({batch})=>{
      const {attributes,instanceCount}=batch.geometry;
      return Buffer.from(attributes.aCell.array.slice(0,instanceCount*2).buffer);
    });
  };
  const original=roots(a),full=roots(b);
  a.grass.setDensity(.36,true);
  assert.notDeepEqual(roots(a),full);
  for(let i=0;i<65;i++)a.draw(...v);
  assert.deepEqual(roots(a),full);
  a.grass.setDensity(.21,true);
  for(let i=0;i<65;i++)a.draw(...v);
  assert.deepEqual(roots(a),original);
});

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

test('Bent tips at a raised lawn edge survive even if the root is outside the shot',()=>{
  const {draw,frustum}=lawn(.38,Infinity);
  const point=new Vector3();
  let tips=0;
  for(const pose of [[0,0,1.6,.3,1.77,-.41],[9,1,.61,2,.45,.27],[-20,0,5,0,1.78,-1.21]]){
    const [x,z]=pose;
    for(const {r,tile:t} of draw(...pose)){
      const drawn=new Set(t.blocks.target.subarray(0,t.mesh.geometry.instanceCount));
      const root=t.blocks.original,bytes=new Uint8Array(root.buffer);
      const {cell,fade}=r.ring;
      for(let i=0;i<t.blocks.cuts[64];i++){
        const px=t.mapX+(bytes[2*i]+.5)*cell,pz=t.mapZ+(bytes[2*i+1]+.5)*cell;
        const d=(px-x)**2+(pz-z)**2;
        if(d<Math.max(0,fade[0])**2||d>fade[3]**2||frustum.containsPoint(point.set(px,0,pz)))continue;
        // Sample a fully stretched seed head leaning along a random
        // compass point, up to the maximum encoded lawn height.
        const a=i*2.399963,reach=r.uniforms.uHeight.value*MAX_STEM;
        point.set(px+.8*reach*Math.cos(a),.255+.6*reach,pz+.8*reach*Math.sin(a));
        if(!frustum.containsPoint(point))continue;
        assert.ok(drawn.has(root[i]),'A tip crosses the frustum without its root');
        tips++;
      }
    }
  }
  assert.ok(tips>100);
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
