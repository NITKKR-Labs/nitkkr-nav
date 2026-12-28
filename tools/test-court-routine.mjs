// Exercise the live pose solver and the game clock with the same
// joint data as the renderer.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {man,rig,anchor,surfaceProbe} from './student-fixture.mjs';
import {COURTS,courtPoint} from '../src/campus/architecture/sports-layout.js';
import {eveningCourt} from '../src/social/evening-court.js';
import {courtHours} from '../src/social/timetable.js';
import {courtLights} from '../src/social/court-light.js';
import {performer,sampleRoutine,period} from '../src/social/routine.js';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {shoeContact} from '../src/social/soles.js';
import {createFootball,footballKits} from '../src/activities/football.js';

const pitch=COURTS.football,court=COURTS.basketball;
const clear={id:'clear',rain:0};

test('The open court follows the campus clock and the same weather limits as practice',()=>{
  for(const h of [0,18.9999,21,21.88,23.999])assert.equal(courtHours(h,clear),false);
  for(const h of [19,19.5,20,20.999]){
    assert.equal(courtHours(h,clear),true);
    assert.equal(courtHours(h,{id:'overcast',rain:.1}),true);
    for(const w of [{id:'storm'},{id:'snow'},{rain:.55}])assert.equal(courtHours(h,w),false);
  }
});

test('The right side stays active opposite a local or remote game and follows crowd and practice settings',()=>{
  const camera=new T.PerspectiveCamera(),scene=new T.Scene(),sky={weather:clear,hour:19};
  const state={peers:[]},people=[];
  let id=null;
  const visit=eveningCourt({camera,scene,field:{uniforms:{}},climate:{state:()=>sky},activity:()=>id});
  const update=(enabled=true,dt=1/60)=>{
    people.length=0;visit.update(dt,enabled,state,people);return people.length;
  };
  try {
    camera.position.set(court.x,1.6,court.z);
    assert.equal(update(),1);
    const actor=people[0];
    assert.equal(actor.name,undefined);
    assert.equal(actor.id,undefined);
    assert.equal(actor.look.pack,undefined);
    const t=actor.routine.time;
    const pack=scene.getObjectByName('daypack');
    assert.ok(pack.visible);
    const courtyard=pack.position.clone();
    assert.equal(update(true,0),1);
    assert.equal(actor.routine.time,t);
    for(const id of ['position','normal','aDye'])assert.ok(pack.geometry.attributes[id].array.every(Number.isFinite));
    id='basketball';assert.equal(update(),1);
    for(let i=0;i<period*24;i++){
      assert.equal(update(true,1/24),1);
      const spot=courtPoint(court,actor.x,actor.z);
      assert.ok(spot.x< -1&&spot.z>4&&spot.x>1-court.width/2&&spot.z<court.length/2-2);
      const edge=Math.hypot(spot.x,spot.z-8.2)-1.8;
      assert.ok(Math.abs(edge)<.46&&spot.z<8.2,'footwork stays beside the green semicircle');
      assert.ok(Math.hypot(spot.x,spot.z-court.rimZ)<6.75);
    }
    id='first-touch';assert.equal(update(),0);
    id=null;
    state.peers=[{courtPose:{sport:'basketball'}}];assert.equal(update(),1);
    state.peers=[{courtPose:{sport:'basketball'},indoor:1}];assert.equal(update(),1);
    state.peers=[];
    assert.equal(update(false),0);assert.ok(!pack.visible);
    sky.hour=18.5;assert.equal(update(),0);
    camera.position.set(pitch.x,1.6,pitch.z);
    assert.equal(update(),0);assert.ok(pack.visible);
    assert.ok(pack.position.distanceTo(courtyard)>100);
    assert.equal(scene.getObjectsByProperty('name','daypack').length,1);
    sky.hour=19.1;assert.equal(update(),0);assert.ok(!pack.visible);
    camera.position.set(700,10,510);assert.equal(update(),0);assert.ok(!pack.visible);
    camera.position.set(court.x,1.6,court.z);
    sky.hour=21;assert.equal(update(),0);assert.ok(!pack.visible);
  } finally {visit.dispose();}
  assert.equal(scene.children.length,0);
});

test('Practice has twelve distinct shirt numbers through the evening changeover',()=>{
  const sky={hour:18,weather:clear},camera=new T.PerspectiveCamera();
  camera.position.set(pitch.x,1.6,pitch.z);
  let players;
  const game=createFootball({
    field:{uniforms:{uWet:{value:0}}},camera,player:{},climate:{state:()=>sky},isThird:()=>true,
    teamGear:()=>({display(){},hide(){},dispose(){}}),
    social:{getState:()=>({crowd:true,peers:[]}),setFootball:p=>players=p},sound(){},
  });
  try {
    for(const h of [18,18.99,19,19.99,18.7,19.24]){
      sky.hour=h;game.update(1/60,false,false);
      assert.equal(players.length,12);
      assert.equal(new Set(players.map(p=>p.number)).size,12);
      const uniforms=footballKits.map(k=>h>=19&&k.relief?k.relief:k);
      assert.deepEqual(players.map(p=>p.number),uniforms.map(k=>k.number));
      for(const [i,p] of players.entries()){
        const kit=uniforms[i];
        assert.deepEqual(p.look,kit.look);
        assert.equal(p.fit,kit.fit);
        assert.equal(p.band,!!kit.band);
        assert.equal(p.look.pack,false);
        assert.ok(!p.name);
      }
    }
    sky.hour=20;game.update(1/60,false,false);assert.equal(players,null);
  }finally{game.dispose();}
});

test('Forty-second routine closes at the same pose and never snaps, slides or enters the hoop',()=>{
  const person=performer(),data=new Float32Array(rig.rowSize);
  const hz=60,begin=new Float32Array(data.length),prior=new Map();
  const stage=new T.Vector3(),local=new T.Matrix4();
  const keys=['Head','pelvis','hand_l','hand_r','lowerarm_l','lowerarm_r','foot_l','foot_r'];
  const axes=['r','l'];
  let plants=0,lowest=2,highest=0;
  assert.equal(period,40);
  for(let i=0;i<=period*hz;i++){
    const t=i/hz;
    sampleRoutine(person,t);
    const pose=person.routine.pose;
    assert.ok(person.routine.flow.every(Number.isFinite));
    rig.write(person,t,data,0);
    if(!i)begin.set(data);
    assert.ok(data.every(Number.isFinite));
    const pt=courtPoint(court,person.x,person.z);
    assert.ok(Math.abs(pt.x)<court.width/2-1.4&&Math.abs(pt.z)<court.rimZ-1.4);
    local.fromArray(data,rig.index.spine_03*16).invert();
    stage.set(pose[0]*.01,0,pose[1]*.01);
    for(const key of keys){
      const p=anchor(data,key).add(stage);
      if(i)assert.ok(prior.get(key).distanceTo(p)*hz<10.9,key+' at '+t);
      prior.set(key,p);
    }
    lowest=Math.min(lowest,prior.get('pelvis').y);
    highest=Math.max(highest,prior.get('pelvis').y);
    for(let j=0;j<2;j++){
      const start=10+j*5;
      const foot=prior.get('foot_'+axes[j]);
      if(pose[start+2]===0&&pose[start+4]===0){
        assert.ok(Math.hypot(foot.x-pose[start]*.01,foot.z-pose[start+1]*.01,foot.y-.09)<.002);
        plants++;
      }
      // The whole forearm, including the fingertips, must clear the shirt
      // during a cross-body sweep. All samples are in chest coordinates.
      const a=anchor(data,'hand_'+axes[j]).applyMatrix4(local);
      const b=anchor(data,'lowerarm_'+axes[j]).applyMatrix4(local);
      for(let k=0;k<=6;k++){
        const p=a.clone().lerp(b,k/6);
        if(p.y>1.16&&p.y<1.52)assert.ok(Math.hypot(p.x/.202,p.z/.154)>.999,'arm at '+t);
      }
      for(const name of ['middle_01','middle_04_leaf','index_04_leaf']){
        const p=anchor(data,name+'_'+axes[j]).applyMatrix4(local);
        if(p.y>1.16&&p.y<1.52)assert.ok(Math.hypot(p.x/.173,p.z/.131)>1.04,'finger at '+t);
      }
    }
  }
  assert.ok(plants>2200&&highest-lowest>.19);
  assert.deepEqual(data,begin);
});

test('The handmade trainers meet the court on planted steps',()=>{
  const person=performer(),body=studentGeometry(man,rig.index,true);
  const settle=shoeContact(man,rig,body);
  const data=new Float32Array(rig.rowSize);
  const soles=[-1,1].map(s=>surfaceProbe(body,(part,x,y)=>
    (part===PART.SHOE||part===PART.TRIM)&&x*s>0&&y<=.0135));
  assert.ok(soles.every(s=>s.vertices.length>38));
  for(let i=0;i<period*10;i++){
    sampleRoutine(person,i/10);rig.write(person,i/10,data,0);
    settle(data,0,person.look.scale,0,true);
    for(const [side,sole] of soles.entries()){
      if(person.routine.pose[12+side*5]>0)continue;
      sole.pose(data);
      let low=Infinity;
      for(const i of sole.vertices)low=Math.min(low,sole.points[i].y);
      assert.ok(Math.abs(low-.0014)<.0001,'planted sole height '+low);
    }
  }
  body.dispose();
});

test('Floodlight projections fall away from both sidelines and fade outside the court',()=>{
  const bank=[{},{}];
  assert.ok(courtLights(court.x,court.z,bank));
  assert.ok(bank[0].x>0&&bank[1].x<0&&bank.every(b=>b.strength>0&&b.strength<.3));
  assert.ok(!courtLights(court.x+17,court.z+2,bank));
});

test('Runtime armatures contain only bones and preserve independent neutral binds',async()=>{
  const {campusSkeleton}=await import('../src/figure/man.js');
  const {object,skeleton}=campusSkeleton();
  const ref=man.skeleton;
  assert.equal(ref.bones.length,65);
  object.traverse(o=>assert.ok(!o.isMesh));
  assert.equal(skeleton.bones.length,ref.bones.length);
  for(const [i,bone] of skeleton.bones.entries()){
    assert.notEqual(bone,ref.bones[i]);
    assert.deepEqual(bone.quaternion.toArray(),[0,0,0,1]);
    assert.equal(bone.name,ref.bones[i].name);
    assert.equal(rig.index[bone.name],i);
    assert.equal(bone.parent.name,ref.bones[i].parent.name);
    const original=ref.boneInverses[i].elements;
    assert.ok(skeleton.boneInverses[i].elements.every((n,j)=>Math.abs(n-original[j])<1e-6));
  }
});
