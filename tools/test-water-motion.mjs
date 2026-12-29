import assert from 'node:assert/strict';
import test from 'node:test';
import {waveTank} from '../src/nature/wave-tank.js';
import {parkBasin as basin,jetCount,plumeCount,nozzle,streamPoint,gravity} from '../src/campus/architecture/fountain-layout.js';
import {contactSites} from '../src/nature/water-contact.js';
import {aeWorld,gardenPools,waterLine} from '../src/campus/architecture/ae-layout.js';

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
