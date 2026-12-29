import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createImpressions} from '../src/experience/impressions.js';
import {gameBall} from '../src/activities/art.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';

const pitch=COURTS.football;
function run(phone=false){
  const scene=new T.Scene(),root=new T.Group();
  root.position.set(pitch.x,pitch.surfaceY,pitch.z);
  root.rotation.y=-pitch.yaw*Math.PI/180;
  scene.add(root);
  const eye=new T.Vector3(pitch.x,1.8,pitch.z);
  const field={uniforms:{uCamPos:{value:eye},uSnow:{value:1},uWet:{value:0}}};
  const prints=createImpressions({scene,field,phone});
  const ball=gameBall(root,field,false,.11);
  const show=(x,z,alt=0)=>ball.display({x,z,y:.11+alt},0);
  const move=(x,z,dt=1/60,alt=0)=>{prints.update(dt,false);show(x,z,alt);};
  const tracks=()=>scene.getObjectByName('Pitch tracks');
  return {prints,show,move,ball,field,tracks,eye,root};
}

test('Rolling marks stay in pitch metres across render rates, with one moving tip',()=>{
  const count=new Set();
  for(const rate of [30,45,60,90,144]){
    const {move,prints,tracks}=run();
    for(let i=0;i<=rate;i++)move(0,i*6.33/rate,1/rate);
    count.add(prints.tracks.segments);
    assert.equal(prints.stats.placed,0);
    const g=tracks().geometry,{aMark,aStep,aFit}=g.attributes;
    let d=0;
    for(let i=0;i<g.instanceCount;i++){
      const span=-aFit.getZ(i);
      assert.ok(span>0&&span<=.225001);
      const p=fieldPoint(pitch,0,d+span*.5);
      assert.ok(Math.hypot(p.x-aMark.getX(i),p.z-aMark.getZ(i))<.00003);
      assert.equal(aStep.getW(i),-1);
      d+=span;
    }
    assert.ok(Math.abs(d-6.33)<.0001);
  }
  assert.deepEqual([...count],[29]);
});

test('Trails leave no connecting slice across a loft, replay, pause or jump in position',()=>{
  const {move,prints,tracks,ball}=run();
  move(0,0);move(0,.2);move(0,.38,1/60,.07);move(0,.5);
  move(2,2);ball.display(null);move(2.1,2);
  assert.equal(prints.tracks.segments,1);
  move(2.2,2,.23);
  assert.equal(prints.tracks.segments,1);
  prints.update(0,false,true);move(2.34,2);
  assert.equal(prints.tracks.segments,1);
  move(2.5,2);assert.equal(prints.tracks.segments,2);
  prints.update(.01,false,true,true);
  assert.equal(tracks().visible,false);
  assert.equal(tracks().geometry.instanceCount,0);
  move(3,3);move(3.2,3);prints.update(.03,true);
  assert.equal(tracks().visible,false);
});

test('No dry, distant, outside or basketball marks and no allocation before soft contact',()=>{
  const {prints,move,tracks,field,eye,root}=run();
  field.uniforms.uSnow.value=0;
  move(0,0);move(0,.12);
  field.uniforms.uWet.value=.9;
  move(0,30);move(0,30.2);
  eye.z-=60;
  move(0,-60);move(0,-60.1);
  eye.z+=60;
  const basket=gameBall(root,field,true,.12);
  basket.display({x:0,y:.12,z:0},0);prints.update(.033);
  basket.display({x:0,y:.12,z:.23},0);
  assert.equal(tracks(),undefined);
  move(0,0);move(0,.15);
  assert.equal(tracks().geometry.attributes.aStep.getW(0),-3);
  field.uniforms.uWet.value=0;prints.update(.02);
  assert.equal(tracks().visible,false);
});

test('Concurrent balls cannot join each other or grow the trail cache',()=>{
  const {move,prints,tracks,field,root}=run(true);
  const guest=gameBall(root,field,false,.11);
  for(let i=0;i<480;i++){
    const f=i<240?i:480-i,z=f*.048;
    move(0,z);guest.display({x:2,y:.11,z},0);
  }
  const g=tracks().geometry;
  assert.equal(g.instanceCount,prints.tracks.capacity);
  assert.ok(prints.tracks.segments>g.instanceCount);
  for(let i=0;i<g.instanceCount;i++){
    assert.ok(Math.abs(g.attributes.aStep.getX(i))<.14);
  }
  for(let n=0;n<22;n++)prints.update(.9);
  assert.equal(tracks().visible,false);
  move(0,.1);move(0,.2);
  assert.equal(g.instanceCount,1);
  assert.ok(Math.abs(g.attributes.aMark.getZ(0)-pitch.z)<.2);
  prints.dispose();guest.dispose();
  assert.equal(field.pitchTrace,null);
  assert.equal(tracks(),undefined);
});
