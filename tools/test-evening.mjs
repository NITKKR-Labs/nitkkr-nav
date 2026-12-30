import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {eveningLight} from '../src/experience/evening.js';
import {daylight,campusSky} from '../src/experience/ephemeris.js';
import {PORTALS,portalView} from '../src/experience/portals.js';

const light=(date,hour,id='clear',water=0)=>
  eveningLight(new Vector3(),campusSky(date,hour).sun,{id},water);
const dates=['2026-03-20','2026-06-21','2026-09-23','2026-12-21'];

test('Sunset follows campus daylight and never appears at sunrise or midday',()=>{
  for(const date of dates){
    const {rise,noon,set}=daylight(date);
    for(const hour of [0,rise-.25,rise,rise+.58,noon,set-2,set+1])
      assert.equal(light(date,hour).lengthSq(),0,date+' at '+hour);
    assert.ok(light(date,set-.43).x>.99);
    const dusk=light(date,set);
    assert.ok(dusk.x>0&&dusk.z>0);
    assert.ok(light(date,set+.25).z>.95);
  }
});

test('Clouds break after rain, fading smoothly into a clear sunset without tinting snow',()=>{
  for(const date of dates){
    const hour=daylight(date).set-.32;
    const cold=light(date,hour,'after');
    assert.deepEqual(cold.toArray(),[0,1,0]);
    for(const id of ['snow','fog','storm','rain','overcast'])
      assert.equal(light(date,hour,id,1).lengthSq(),0);
    for(const id of ['clear','blossom','leaves']){
      let old=cold;
      for(let i=100;i>=0;i--){
        const next=light(date,hour,id,.01*i);
        assert.ok(next.x>=old.x&&next.y<=old.y&&next.z===0);
        assert.ok(next.distanceTo(old)<.024);
        assert.ok(Math.abs(next.x+next.y-1)<1e-12);
        old=next;
      }
      assert.deepEqual(old.toArray(),[1,0,0]);
    }
  }
});

test('Evening weights stay bounded across the horizon and clear a reused uniform',()=>{
  const out=new Vector3(),prev=new Vector3(),v={x:-.94,y:0};
  for(const id of ['clear','after','gold']){
    for(let i=3000;i>=-1600;i--){
      v.y=i*.0001;
      assert.equal(eveningLight(out,v,{id},.5),out);
      assert.ok(Math.min(out.x,out.y,out.z)>=0&&out.x+out.y+out.z<=1.0000001);
      assert.ok(out.distanceTo(prev)<.004);
      prev.copy(out);
    }
  }
  out.set(1,1,1);
  eveningLight(out,{x:1,y:.01},{id:'after'},1);
  assert.equal(out.lengthSq(),0);
});

test('Lake opens with the chosen golden light and keeps the sun in the portrait crop',()=>{
  const p=PORTALS[0];
  assert.equal(p.id,'lake');
  assert.equal(p.weather,'gold');
  assert.equal(p.walkIn,true);
  const sun=campusSky(p.date,p.hour).sun;
  assert.ok(sun.y>0&&sun.y<.12);
  assert.equal(light(p.date,p.hour,p.weather).lengthSq(),0);
  for(const aspect of [16/9,4/3,1,.5625,390/844,320/760]){
    const v=portalView(p,aspect);
    const halfHorizontal=Math.atan(Math.tan(v.fov*Math.PI/360)*aspect)*180/Math.PI;
    assert.ok(Math.abs(sun.az-v.turn)<halfHorizontal*.74);
    assert.ok(Math.abs(v.pitch-sun.alt)<v.fov*.26);
    assert.ok(Math.hypot(v.x-p.arrive.x,v.z-p.arrive.z)<2.25);
  }
  assert.deepEqual(portalView(p,16/9),p.view);
});
