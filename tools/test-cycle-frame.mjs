import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Matrix4,Euler} from 'three';
import {rig,man,anchor,surfaceProbe} from './student-fixture.mjs';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {shadows} from '../src/social/shadows.js';
import {cycleStem,cycleAxle} from '../src/social/cycle-fit.js';
import {rideLight} from '../src/social/ride-light.js';

const near=(a,b,tol=.0001)=>assert(Math.abs(a-b)<tol,`${a} differs from ${b}`);
const row=new Float32Array(rig.rowSize);

test('Seated hips follow the power stroke while trainers, wrists and head stay controlled',()=>{
  const mesh=studentGeometry(man,rig.index,true);
  const shoes=[-1,1].map(sign=>surfaceProbe(mesh,(part,x,y)=>
    x*sign>0&&y<.024&&(part===PART.SHOE||part===PART.TRIM)));
  const hips=[],heads=[];
  for(let i=0;i<=32;i++){
    const crank=i*Math.PI/16;
    const lean=.29*Math.sin(crank),steer=-.52*Math.sin(crank);
    rig.write({speed:6.2,bike:{lean,steer,crank}},0,row,0);
    hips.push(anchor(row,'pelvis'));heads.push(anchor(row,'Head'));
    for(const s of [-1,1]){
      const side=s>0?'_l':'_r';
      const wrist=new Vector3(s*.251,1.151,.311).sub(cycleAxle).applyAxisAngle(cycleStem,steer).add(cycleAxle);
      assert(anchor(row,'hand'+side).distanceTo(wrist)<.008);
      // Measure the skinned sole over the actual 91 x 68 mm pedal, not
      // just an ankle landmark somewhere above the crank.
      const shoe=shoes[s>0?1:0];
      shoe.pose(row);
      let gap=Infinity;
      for(const id of shoe.vertices){
        const p=shoe.points[id];
        if(Math.abs(p.x-.115*s)>.0455||Math.abs(p.z-(.022+s*.163*Math.sin(crank)))>.034)continue;
        gap=Math.min(gap,p.y-(.333+s*.163*Math.cos(crank)));
      }
      near(gap,0,.006);
    }
  }
  assert(hips[8].x-hips[24].x>.009);
  assert(hips[0].distanceTo(hips[32])<.00001&&heads[0].distanceTo(heads[32])<.00001);
  assert(Math.max(...heads.map(h=>h.y))-Math.min(...heads.map(h=>h.y))<.036);
  rig.write({speed:0,bike:{crank:1.26,plant:1}},0,row,0);
  shoes[1].pose(row);
  near(Math.min(...shoes[1].vertices.map(i=>shoes[1].points[i].y)),0,.003);
  mesh.dispose();
});

test('One batch covers the turning frame, the projected wheels, deck slope and dismount',()=>{
  const sun=new Vector3(-.75,.58,.31).normalize();
  const group=new Group(),field={uniforms:{uSunDir:{value:sun},uNight:{value:0},tShade:{value:null}}};
  const batch=shadows(group,field,1,rig,row);
  const plane={dx:.14,dz:-.032};
  const person={ground:true,local:true,x:27,z:-43,bike:{},speed:5,yaw:1.18},floor=.481;
  const model=new Matrix4(),matrix=new Matrix4();
  const attrs=batch.mesh.geometry.attributes;
  function draw(crank,steer,lean,deck=plane){
    batch.mesh.count=0;
    person.bike={crank,steer,lean,wheel:crank*2};
    model.makeRotationFromEuler(new Euler(-.11,person.yaw,lean,'YXZ')).setPosition(person.x,floor,person.z);
    rig.write(person,0,row,0);
    batch.push(person,floor,0,model,true,{width:1,scale:1},deck);
    batch.flush();
    for(let i=0;i<batch.mesh.count;i++){
      batch.mesh.getMatrixAt(i,matrix);
      const m=matrix.elements;
      assert(m.every(Number.isFinite));
      near(m[13],floor+.006+(m[12]-person.x)*(deck?.dx??0)+(m[14]-person.z)*(deck?.dz??0));
    }
  }
  draw(0,0,0);
  assert.equal(group.children.length,1);assert.equal(batch.mesh.count,5);
  const i=4;
  assert.equal(attrs.aLayer.getY(i),3);
  const hand=attrs.aHands.getX(i),pedalX=attrs.aHeels.getX(i),pedalZ=attrs.aHeels.getY(i);
  draw(.834,.39,-.25);
  assert(Math.abs(hand-attrs.aHands.getX(i))>.04);
  assert(Math.hypot(pedalX-attrs.aHeels.getX(i),pedalZ-attrs.aHeels.getY(i))>.03);
  for(const a of [attrs.aNeck,attrs.aLeft]){
    near(Math.hypot(a.getX(i),a.getY(i)),1);
    assert(a.getZ(i)>=a.getW(i)&&a.getW(i)>=0);
  }
  sun.set(0,1,0);
  draw(.3,0,0,null);
  near(attrs.aNeck.getW(i),0);
  field.uniforms.uNight.value=1;
  draw(1,.3,-.1);
  assert.equal(batch.mesh.count,3);
  field.roadLamps=[{at:[person.x-4,7,person.z],reach:21}];
  draw(1,.3,-.1);
  assert.equal(batch.mesh.count,5);
  assert.equal(attrs.aLayer.getY(i),3.25);
  person.speed=0;draw(1.26,0,0);
  assert.equal(batch.mesh.count,6);
  person.ground=false;draw(1.26,0,0);
  assert.equal(batch.mesh.count,0);assert(!batch.mesh.visible);
  batch.mesh.geometry.dispose();batch.mesh.material.dispose();batch.mesh.dispose();
});

test('The street light projection crosses a lamp pair without switching sides abruptly',()=>{
  const light=rideLight({roadLamps:[{at:[14,8,0]},{at:[26,8,0]}]});
  const ray={};
  assert.equal(light(18,0,0,0,ray),0);
  let previous;
  for(let x=18;x<=22;x+=.05){
    assert(light(x,0,0,1,ray)>.05);
    if(previous!==undefined)assert(Math.abs(previous-ray.x)<.05);
    previous=ray.x;
  }
  assert.equal(light(95,0,0,1,ray),0);
});
