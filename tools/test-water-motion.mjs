import assert from 'node:assert/strict';
import test from 'node:test';
import {waveTank} from '../src/nature/wave-tank.js';
import {wetSole} from '../src/nature/immersion.js';
import {parkBasin as basin,jetCount,plumeCount,nozzle,streamPoint,gravity} from '../src/campus/architecture/fountain-layout.js';
import {closeLens} from '../src/nature/water-view.js';
import {PerspectiveCamera} from 'three';
import {senateWater} from '../src/campus/architecture/senate-layout.js';
import {gardenFooting,parkFloor,wetBed,gardenDepth,pondMargin} from '../src/campus/architecture/wading.js';
import {COURTS} from '../src/campus/architecture/sports-layout.js';
import {contactSites,waterTouch} from '../src/nature/water-contact.js';
import {aeWorld,gardenPools,waterLine,bridge} from '../src/campus/architecture/ae-layout.js';

test('every falling parcel meets the water surface inside the basin, even in gusts',()=>{
  const p={},out={};
  for(const bank of [-1,0,1])for(let i=0;i<jetCount+plumeCount;i++){
    const jet=nozzle(bank,i);
    for(let time=0;time<32;time+=.341){
      const x=8*Math.cos(time),z=8*Math.sin(time);
      assert.equal(streamPoint(jet,0,time,x,z,p),p);
      assert.equal(p.y,basin.lip);
      streamPoint(jet,1,time+jet.duration,x,z,out);
      assert.ok(Math.abs(out.y-basin.level)<1e-10);
      assert.ok(Math.abs(out.x)<basin.rx&&Math.abs(out.z)<basin.rz);
      const middle=streamPoint(jet,.5,time+.5*jet.duration,x,z,p);
      // Compare one parcel at equal elapsed time, rather than a snapshot
      // of the arc, where parcels leave at slightly different pressures.
      const speed=1+.057*Math.sin(2.07*time+bank*.53)+.028*Math.sin(5.27*time+jet.phase);
      const v=jet.lift*speed;
      const dt=(v+Math.sqrt(v*v+2*gravity*(basin.lip-basin.level)))/(2*gravity);
      assert.ok(Math.abs(middle.y-basin.lip-dt*(v-.5*gravity*dt))<1e-9);
    }
  }
});

test('each AE bed has a margin of exposed tile inside the coping',()=>{
  const {sites,park}=contactSites();
  for(const [i,b] of gardenPools.entries()){
    const centre=[(b.x0+b.x1)/2,(b.z0+b.z1)/2];
    assert.equal(sites[i].y,waterLine);
    assert.ok(sites[i].contains(...aeWorld(...centre)));
    assert.ok(!sites[i].contains(...aeWorld(b.x0+.31,centre[1])));
    assert.ok(!sites[1-i].contains(...aeWorld(...centre)));
  }
  assert.ok(park.contains(basin.x,basin.z));
  assert.equal(park.y,basin.level);
});

for(const lite of [true,false]){
  const quality=lite?'small':'full';
  const body={contains:(x,z)=>x>-.5&&x<6&&Math.abs(z)<4,speed:1.91};
  test(quality+' steps push an elongated bow across the toe, while landings are radial',()=>{
    const a=waveTank(lite),b=waveTank(lite),c=waveTank(lite);
    a.strike(body,0,0,.83,0,1.33);
    b.strike(body,0,0,.83,Math.PI/2,1.33);
    c.strike(body,0,0,.83);
    assert.ok(a.height(a.dx,0)<a.height(0,a.dx));
    assert.equal(a.height(a.dx,0),b.height(0,b.dx));
    assert.equal(a.height(0,a.dx),b.height(b.dx,0));
    assert.equal(c.height(c.dx,0),c.height(0,c.dx));
    // The shape must remain oriented after subframe interpolation.
    for(const t of [a,b,c])t.update(1/90);
    const height=(w,i,j)=>w.pixels[(w.n/2*(1+w.n)+i+j*w.n)*4+2];
    assert.ok(height(a,1,0)<height(a,0,1));
    assert.equal(height(a,1,0),height(b,0,1));
  });
  test(quality+' wave patch conserves world coordinates and clips waves at the bank',()=>{
    const a=waveTank(lite);
    assert.equal(a.update(.045),false);
    assert.ok(!a.strike(body,NaN,0,1));
    assert.ok(!a.strike(body,-.6,0));
    assert.ok(!a.strike(body,0,0,0));
    assert.equal(a.stats.uploads,0);
    assert.ok(a.strike(body,0,0,1));
    assert.ok(a.height(0,0)<-.01);
    for(let i=0;i<5;i++)a.update(.041);
    const before=a.height(.29,.1);
    assert.ok(Math.abs(before)>1e-5);
    a.strike(body,4,.5,.5);
    assert.equal(a.stats.moves,2);
    assert.equal(a.height(.29,.1),before);
    for(let i=0;i<32;i++){
      a.update(1/31);
      assert.equal(a.height(-.69,.2),0);
      assert.ok(Number.isFinite(a.height(.78,.23)));
    }
    assert.equal(a.update(6),false);
    const uploads=a.stats.uploads;
    assert.equal(a.active,false);
    assert.equal(a.height(4,.5),0);
    assert.equal(a.update(1/60),false);
    assert.equal(a.stats.uploads,uploads);
    assert.ok(a.strike(body,2,.14,.4));
    assert.ok(a.strike({...body},1,.1,.7));
    assert.equal(a.height(2,.14),0);
  });
  test(quality+' wave speed is independent of rendering cadence',()=>{
    let ticks,sample;
    for(const hz of [24,60,144]){
      const a=waveTank(lite);
      a.strike(body,.8,.52,.91);
      for(let i=0;i<hz/2;i++)a.update(1/hz);
      ticks??=a.stats.ticks;
      sample??=a.height(1.47,.11);
      assert.ok(Math.abs(sample)>1e-6);
      assert.equal(a.stats.ticks,ticks);
      assert.equal(a.height(1.47,.11),sample);
      assert.ok(a.pixels.byteLength<=93*1024);
    }
  });
}

const fountain=()=>{
  const field={uniforms:{uSenateFlow:{value:0},uWet:{value:0}}};
  const pond=senateWater({id:'traced/pond1'});
  const water=waterTouch(field,false,[pond]);
  return {field,water,pond};
};

test('both garden basins have a dry edge, continuous shallow footing and a dry crossing',()=>{
  for(const [i,b] of gardenPools.entries()){
    const v=(b.z0+b.z1)*.5;
    let previous=waterLine+.003;
    for(let dist=.2;dist<3;dist+=.01){
      const p=aeWorld(b.x0+dist,v);
      const bottom=gardenFooting(...p,0);
      assert.ok(bottom<=previous+1e-6&&previous-bottom<.002);
      assert.ok(Math.abs(gardenDepth(...p)-(dist-pondMargin[i]))<1e-7);
      assert.equal(wetBed(...p,0),dist>pondMargin[i]?waterLine:0);
      previous=bottom;
    }
    const centre=aeWorld((b.x0+b.x1)/2,v);
    assert.ok(waterLine-gardenFooting(...centre,0)>.098);
    assert.equal(gardenFooting(...centre,.55),null);
    assert.equal(wetBed(...centre,.55),0);
  }
  for(let x=bridge.x0;x<bridge.x1;x+=.25){
    const p=aeWorld(x,bridge.z);
    assert.equal(gardenFooting(...p,0),null);
    assert.equal(wetBed(...p,0),0);
  }
});

test('steps and landings disturb the correct water surface, never the swimming rig or dry Senate stone',()=>{
  const {water,pond,field}=fountain();
  const strike=(x,z,kind,extras={})=>water.contact({kind,x,z,force:.68,surface:'water',personal:true,...extras});
  for(const [x,z,y,level] of [
    [...aeWorld(-12,6),0,waterLine],[...aeWorld(4,0),0,waterLine],
    [basin.x,basin.z+1,parkFloor,basin.level]
  ]){
    assert.equal(water.level(x,z,y),level);
    assert.equal(water.level(x,z,basin.lip),0);
    for(const kind of ['foot','land','brake']){
      const before=water.stats.strikes;
      strike(x,z,kind);
      assert.equal(water.stats.strikes,before+1);
      assert.deepEqual(water.stats.last,{x,z,y:level});
    }
  }
  assert.equal(water.stats.wades,9);
  const pool=COURTS.swimming;
  strike(pool.x,pool.z,'foot');
  assert.equal(water.level(pool.x,pool.z,0),0);
  const point=aeWorld(-12,7);
  strike(...point,'land',{personal:false});
  strike(...point,'foot',{indoor:true});
  strike(...point,'jump');
  assert.equal(water.stats.wades,9);
  assert.equal(water.level(...pond.centroid,0),0);
  field.uniforms.uSenateFlow.value=.71;
  assert.equal(water.level(...pond.centroid,0),.075);
  strike(...pond.centroid,'foot');
  assert.equal(water.stats.wades,10);
  field.uniforms.uSenateFlow.value=0;
  field.uniforms.uWet.value=1;
  assert.equal(water.level(...pond.centroid,0),.075);
});

test('tap and heel contacts share the same world-space texture and respect dry surfaces',()=>{
  const {water,pond,field}=fountain();
  const camera=new PerspectiveCamera(60,390/844,.05,120);
  function tap(x,z){
    camera.position.set(x,3,z-.13);
    camera.lookAt(x,0,z);
    water.update(.12,camera,false);
    return water.tap(camera,0,0);
  }
  assert.equal(tap(...aeWorld(-12,bridge.z)),false);
  assert.equal(tap(...aeWorld(-19.3,11)),false);
  assert.equal(tap(...pond.centroid),false);
  assert.equal(tap(...aeWorld(-12,10)),true);
  water.update(1/30,camera,false);
  assert.ok(field.uniforms.uWaterPatch.value.z>0);
  water.update(1/30,camera,true);
  assert.equal(field.uniforms.uWaterPatch.value.z,0);
  assert.equal(water.tap(camera,0,0),false);
});

test('the waterline follows each shoe independently and clears on lift, bridge and dry stone',()=>{
  const u={uWetHeel:{value:new Float32Array(8)},uWetToe:{value:new Float32Array(8)},uWet:{value:0}};
  const h=u.uWetHeel.value,t=u.uWetToe.value;
  const step=(id,[x,z],y)=>wetSole(u,id,{x,y,z},{x:x+.17,y:y-.02,z:z+.04},1);
  const p=aeWorld(-14,13),q=aeWorld(4,0);
  step(0,p,-.018);step(1,q,.016);
  assert.equal(h[3],1);assert.equal(h[7],1);
  assert.ok(Math.abs(h[2]-waterLine-.018)<1e-6);
  assert.ok(Math.abs(t[2]-h[2]-.02)<1e-6);
  step(1,q,.22);
  assert.equal(h[7],0);assert.equal(h[3],1);
  step(0,aeWorld(-12,bridge.z),-.04);
  assert.equal(h[3],0);
  step(0,[basin.x,basin.z],parkFloor+.052);
  assert.ok(Math.abs(t[3]-basin.level)<1e-6);assert.equal(h[3],1);
  const point=senateWater({id:'traced/pond1'}).centroid;
  step(0,point,.012);assert.equal(h[3],0);
  u.uWet.value=1;
  step(0,point,.012);assert.equal(h[3],1);
  assert.ok(Math.abs(t[3]-.075)<1e-6);
  step(0,[COURTS.swimming.x,COURTS.swimming.z],.012);
  assert.equal(h[3],0);
});

test('reflection reuse tolerates small changes to a sprint lens but respects orientation and zoom',()=>{
  const camera=new PerspectiveCamera(68,16/9,.12,40000);
  const original=camera.projectionMatrix.clone();
  for(const [fov,aspect,ok] of [[68,16/9,true],[68.9,16/9,true],[68,9/16,false],[74,16/9,false]]){
    camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();
    assert.equal(closeLens(original,camera.projectionMatrix),ok);
  }
  camera.fov=68;camera.near=.25;camera.updateProjectionMatrix();
  assert.equal(closeLens(original,camera.projectionMatrix),false);
});
