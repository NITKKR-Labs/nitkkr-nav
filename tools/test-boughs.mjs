import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh} from 'three';
import {PaintedFaces} from '../src/campus/things/paint-mesh.js';
import {storeArchitecture} from '../src/campus/mesh-storage.js';
import {foldedLeaf,shoot,dress} from '../src/campus/architecture/sprig.js';
import {mulberry} from '../src/lib/noise.js';
import {createBoughs} from '../src/nature/plant-flex.js';
import {maxOpenings} from '../src/nature/plant-breaks.js';
import {flexibleHedges} from '../src/nature/hedge-sections.js';
import {createBrushPatch,softPlants} from '../src/nature/soft-plants.js';

test('Both halves of each leaf reconstruct one hinge after rotation and mesh compression',()=>{
  const faces=new PaintedFaces(),original=[],rng=mulberry(4617);
  for(let j=0;j<80;j++){
    const yaw=rng()*6.28,soil=.36*rng();
    const T={c:Math.cos(yaw),s:Math.sin(yaw),x:1646*rng()-823,z:1696*rng()-848};
    const m={finish:5,glow:-24-soil,face(pts,n,anchor){
      for(const p of pts)original.push({p,soil,
        x:Math.round(1024*(T.x+anchor[0]*T.c+anchor[2]*T.s)),
        z:Math.round(1024*(T.z-anchor[0]*T.s+anchor[2]*T.c)),y:anchor[1]});
      faces.face(T,this,pts,n,anchor);
    }};
    const root=[rng()*13,soil+.13+rng()*1.54,rng()*9],tone=[.16,.32,.056];
    foldedLeaf(m,root,yaw,.57,.22,.074,.031,tone);
    shoot(m,root,yaw-.41,.816,.47,tone,rng);
    dress(m,[[0,.1,0],[.49,.1,0],[.49,.474,0],[0,.474,0]],tone,rng);
  }
  const mesh=new Mesh(faces.build());
  storeArchitecture(mesh);
  const {position:p,aAt:at,aMark:mark}=mesh.geometry.attributes;
  assert.equal(p.count,original.length);
  assert.ok(mark.isFloat16BufferAttribute);
  for(let i=0;i<p.count;i++){
    const v=original[i],code=-32-mark.getZ(i);
    const x=Math.round(at.getX(i)/4),z=Math.round(at.getY(i)/4);
    assert.equal(x+Math.floor(p.getX(i)*1024+.5),v.x);
    assert.equal(z+Math.floor(p.getZ(i)*1024+.5),v.z);
    assert.ok(Math.abs(at.getX(i)-4*x-v.p[3])<.00024);
    assert.ok(Math.abs(at.getY(i)-4*z-v.p[4])<.00024);
    assert.ok(Math.abs((Math.floor(code/64)-2)/64-v.soil)<.008);
    assert.equal(code%64,Math.max(0,Math.round((v.y-v.soil)*32)));
  }
  mesh.geometry.dispose();mesh.material.dispose();
});

test('A recovering branch can be brushed again without snapping back to full pressure',()=>{
  const run=[-23,0,36,0],u={},patch=createBrushPatch(u),hit={};
  const resistance=softPlants([run]);
  function frame(z,v=0){
    const p={x:2,y:0,z,vx:0,vz:v};
    return patch.step(1/60,p,resistance(2,z,0,.59,hit),false,false,hit);
  }
  const cut=frame(-.39,5);
  for(let j=0;j<12;j++)frame(0);
  for(let j=0;j<221;j++)frame(1.31);
  const open=cut.open;
  assert.ok(open<.3&&open>0);
  assert.equal(frame(.364,-5),undefined);
  assert.equal(cut.open,open);
  for(let j=0;j<12;j++)frame(0);
  assert.equal(cut.open,1);
  assert.equal(u.uBoughCount.value,1);
  assert.equal(u.uBoughs.value[3],1);
  assert.ok(u.uBoughBounds.value[0]<2&&u.uBoughBounds.value[2]>2);
  for(let j=0;j<300;j++)frame(1.42);
  assert.equal(u.uBoughCount.value,0);
  assert.deepEqual([...u.uBoughBounds.value],[0,0,0,0]);
});

test('Long rows gain local bending sections on contact and return to the original draw budget',()=>{
  const run=[0,0,103,0],length=run[2],pos=[],at=[],nor=[],rig=createBoughs({});
  // Six longitudinal planes, then four end caps. The first side has
  // reversed winding relative to its planted centre line.
  for(let k=0;k<10;k++){
    for(const [u,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const x=(k<3?1-u:u)*length;
      pos.push(x,y,k);at.push(x,y,0);nor.push(0,1,0);
    }
  }
  const g=flexibleHedges(pos,nor,at,[run],rig);
  const rest=g.drawRange.count,index=g.index.array;
  assert.equal(rest,60);
  const hit=x=>({x,z:0,dx:0,dz:1,radius:.527,plant:{run},open:.97,
    weight:1,crush:.8,front:1,base:0,top:.85});
  const one=hit(45);
  rig.update([one]);
  const live=g.drawRange.count,rev=g.index.version;
  assert.ok(live>rest&&live<=rest+36*23);
  const {position:p,aAt:uv}=g.attributes;
  for(let i=rest;i<live;i++){
    const j=index[i];
    assert.equal(p.getX(j),uv.getX(j));
    if(j>=rest)assert.ok(Math.abs(p.getX(j)-one.x)<1.56);
  }
  // The wake can move in place without uploading or remaking geometry.
  one.open=.33;rig.update([one]);assert.equal(g.index.version,rev);
  rig.update([one,hit(45.07)]);assert.ok(g.drawRange.count<2*live-rest);
  rig.update(Array.from({length:maxOpenings},(_,i)=>hit(1.5+3.17*i)));
  assert.ok(g.drawRange.count<=index.length);
  for(let i=0;i<g.drawRange.count;i++)assert.ok(index[i]<p.count);
  rig.update([]);
  assert.equal(g.drawRange.count,rest);
  assert.equal(g.index.array,index);
  for(let i=0;i<rest;i++)assert.equal(index[i],i);
  g.dispose();
});

test('An angled strike on a short, offset flower bed uses its actual centre and keeps its neighbours intact',()=>{
  const group=new Group();
  group.position.set(33,.068,-9);group.rotation.y=.89;
  group.userData.plantRoots=[[0,.01,0,1,0,1.12,1.09,.636,'flower']];
  const contact={},resistance=softPlants([],[],[group]);
  const patch=createBrushPatch({}),p={x:33,z:-9.54,y:.07,vx:0,vz:6.85};
  const hit=patch.step(.016,p,resistance(p.x,p.z,p.y,.59,contact),false,false,contact);
  assert.ok(hit.round&&hit.crush>.95);
  assert.ok(Math.abs(hit.x-33)<.023&&Math.abs(hit.z+9)<.023);
  assert.equal(resistance(34.72,-9),0);
  patch.clear();
  assert.equal(hit.plant.cuts,null);
});

test('A pot prevents the step assist only on approach to the rim',()=>{
  const group=new Group();
  group.userData.plantRoots=[
    [0,.353,0,1,0,.474,.456,.47,'pot'],[3,.353,0,1,0,.474,.456,.47,'shrub'],
    [6,.87,0,1,0,.474,.456,.47,'pot']
  ];
  const {meetsPot}=softPlants([],[],[group]);
  const pos={x:-.63,y:0,z:0},d={x:.23,z:0};
  assert.ok(meetsPot(pos,d,.28));
  assert.ok(!meetsPot(pos,{x:-.23,z:0},.28));
  assert.ok(!meetsPot(pos,{x:0,z:.22},.28));
  assert.ok(!meetsPot({...pos,z:.63},d,.28));
  assert.ok(!meetsPot({...pos,y:.39},d,.28));
  assert.ok(!meetsPot({...pos,x:2.37},d,.28));
  assert.ok(!meetsPot({...pos,x:5.37},d,.28));
});
