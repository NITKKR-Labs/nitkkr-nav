// Geometry and contact tests for the authored campus rig, independent of a GPU.
// Pixel and wardrobe checks live in test-social-visual.mjs.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {compactFit} from '../src/social/ensembles.js';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {studentLod} from '../src/social/lod.js';
import {clearPaving} from '../src/campus/paving.js';
import {shadows} from '../src/social/shadows.js';
import {castMaterial} from '../src/social/ink/studio.js';
import {cloth} from '../src/social/ink/cloth.js';
import {gear} from '../src/social/ink/gear.js';
import {ballHeight} from '../src/social/recreation.js';
import {createStudents,lookFor} from '../src/social/students.js';
import {DEFAULT_LOOK,defaultOutfit,decodeLook,clothing} from '../src/social/appearance.js';
import {blankState as initialVisitor} from '../src/social/protocol.js';

test('Visitors start in the berry tee, washed denim, soft waves and glasses, without a bag',()=>{
  const visitor=initialVisitor();
  assert.equal(visitor.color,'#a73861');
  assert.deepEqual(visitor.look,{body:1,pants:0,bottom:1,skin:5,shirt:0,hair:7,glasses:true,pack:false});
  assert.deepEqual(decodeLook(defaultOutfit),visitor.look);
});
import {poseOf} from '../src/social/protocol.js';
import {diningGroup,createDiners,mealService} from '../src/social/diners.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';
import {batFrame,bowlerRelease,fielderContact} from '../src/social/cricket.js';
import {cricketGear} from '../src/social/cricket-props.js';
import {shoeContact} from '../src/social/soles.js';
import {createOver} from '../src/activities/cricket-model.js';

import {rig,man,joints,anchor,surfaceProbe} from './student-fixture.mjs';

const trainers=new Set([PART.SHOE,PART.OVERLAY,PART.TRIM,PART.LACE]);

for(const near of [true,false])test((near?'Close':'Distant')+' costume pieces use complete, finite, single-material triangles',()=>{
  const g=studentGeometry(man,rig.index,near);
  const {position,aJoints,aWeights,aPart}=g.attributes;
  assert(g.index.count/3<(near?52000:1500));
  const ids=new Set(Object.values(PART));
  const parts=new Set(aPart.array);
  for(const part of [PART.SKIN,PART.UNIFORM,PART.SHOE,PART.SLEEVE,PART.TROUSER,PART.PLEAT,PART.HAIR]){
    assert(parts.has(part));
  }
  if(near){
    for(const part of [PART.CARGO,PART.FLAP,PART.LACE,PART.LAPEL,PART.LONG,PART.WAVE,PART.BOB,PART.BRAID,
      PART.EYE,PART.EAR,PART.PARTING,PART.CROP,PART.TUFT,PART.POLO,PART.COLLAR,PART.OVERLAY,PART.TRIM]){
      assert(parts.has(part));
    }
  }
  for(const name of Object.keys(g.attributes)){
    const attr=g.getAttribute(name);
    assert.equal(attr.count,position.count);
    assert(attr.array.every(Number.isFinite),name);
  }
  // In addition to the animation skeleton each arm carries four custom
  // deformation frames. Every vertex must address a real texture slot.
  const frames=new Set(Object.values(rig.index));
  assert.equal(frames.size,joints.length+8);
  assert.equal(rig.rowSize,frames.size*16);
  assert(aJoints.array.every(id=>frames.has(id)&&id*16<rig.rowSize));
  for(let i=0;i<position.count;i++){
    assert(ids.has(aPart.getX(i)));
    const weight=aWeights.getX(i)+aWeights.getY(i)+aWeights.getZ(i)+aWeights.getW(i);
    assert(Math.abs(weight-1)<1e-5);
    if(aPart.getX(i)===PART.PLEAT){
      // Only the rows below the knees receive the bend of the calf.
      // Keep the waistband fixed and the far silhouette inexpensive.
      const hem=near&&position.getY(i)<.51;
      const support=hem?['thigh_l','thigh_r','calf_l','calf_r']:
        near?['pelvis','thigh_l','thigh_r','root']:['pelvis','spine_01','root','root'];
      for(const [k,key] of support.entries()){
        assert.equal(aJoints.getComponent(i,k),rig.index[key]);
        if(key==='root')assert.equal(aWeights.getComponent(i,k),0);
      }
      if(near&&position.getY(i)>1.04)assert.equal(aWeights.getX(i),1);
      if(hem){
        const calf=aWeights.getZ(i)+aWeights.getW(i);
        assert.ok(calf>.1&&calf<.8);
        if(position.getY(i)<.41&&position.getZ(i)<-.17)assert.ok(calf>.61);
        if(position.getY(i)<.41&&position.getZ(i)>.17)assert.ok(calf<.32);
      }
      if(!near&&position.getY(i)<.9)assert.equal(aWeights.getX(i),1);
    }
  }
  // A masked triangle with different part ids could stretch from one
  // hidden wardrobe piece to the opposite corner of the screen.
  const index=g.index.array;
  assert(index.every(i=>i<position.count));
  for(let i=0;i<index.length;i+=3){
    assert.equal(aPart.array[index[i]],aPart.array[index[i+1]]);
    assert.equal(aPart.array[index[i]],aPart.array[index[i+2]]);
  }
  g.dispose();
});

test('Seated characters rest on the same seat surface with grounded feet',()=>{
  const data=new Float32Array(rig.rowSize);
  for(let j=0;j<24;j++){
    rig.write({phase:j/24,seat:{},speed:0,ground:true},j/2,data,0);
    assert(data.every(Number.isFinite));
    assert(anchor(data,'pelvis').distanceTo(new T.Vector3(0,.58,-.047))<.001);
    for(const side of ['l','r']){
      const foot=anchor(data,'foot_'+side),hand=anchor(data,'hand_'+side);
      assert(Math.abs(foot.y-.095)<.01);
      assert(foot.z>.45&&foot.z<.56);
      assert(hand.y>.69&&hand.y<.76&&hand.z>.25&&hand.z<.36);
    }
  }
});

test('Both ankles track moving pedals and wrists stay on the grips through a full turn',()=>{
  const data=new Float32Array(rig.rowSize);
  for(let j=0;j<36;j++){
    const crank=j*Math.PI/18;
    rig.write({phase:0,speed:4,bike:{crank}},j/30,data,0);
    for(const s of [-1,1]){
      const side=s<0?'r':'l';
      const target=new T.Vector3(s*.138,.409+s*.163*Math.cos(crank),-.059+s*.163*Math.sin(crank));
      const grip=new T.Vector3(s*.251,1.151,.315);
      assert(anchor(data,'foot_'+side).distanceTo(target)<.008);
      assert(anchor(data,'hand_'+side).distanceTo(grip)<.008);
    }
  }
});

test('Gesture, jump, cover and walk cycles do not corrupt adjacent actor rows',()=>{
  const data=new Float32Array(rig.rowSize*3).fill(57);
  const actors=[{speed:1.3},{speed:3.2},{speed:6.3},{ground:false},{speed:1.42,cover:true},
    ...['wave','cheer','dance','point','clap','sit'].map(emote=>({emote,until:1.41}))];
  for(const actor of actors)for(let k=0;k<=24;k++){
    rig.write({phase:k/24,ground:true,speed:0,...actor},k/24,data,1);
    assert(data.every(Number.isFinite));
  }
  assert(data.slice(0,rig.rowSize).every(v=>v===57));
  assert(data.slice(rig.rowSize*2).every(v=>v===57));
  assert(data.slice(rig.rowSize,rig.rowSize*2).every(v=>Math.abs(v)<5));
});

test('Indoor mirrors reveal the full walking and exercising avatar only during the reflection',()=>{
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const camera=new T.PerspectiveCamera();
  const scene=new T.Scene();
  const player={x:1,y:0,z:3,yaw:Math.PI};
  const actors=createStudents({scene,camera,field,player,wanderer:{man}});
  const mesh=actors.group.children[0];
  const traits=mesh.geometry.attributes.aTraits;
  const state={student:true,peers:[],color:'#aa66cc',look:DEFAULT_LOOK};
  const update=()=>actors.update(.016,{indoor:'A10-gym:0',visible:false,speed:1.45},state,[],1);
  const render=()=>{
    assert(mesh.visible);
    assert.equal(mesh.count,1);
    assert.equal(traits.getY(0)&256,0);
    return 11;
  };
  update();
  assert.equal(mesh.count,0);
  assert.equal(actors.forMirror(render),11);
  assert.equal(mesh.count,0);
  assert(!mesh.visible);
  assert.equal(actors.stats().visible,0);
  state.workout={kind:'jacks',phase:.367,...player,first:true};
  update();
  assert.equal(traits.getY(0)&256,256);
  assert.equal(actors.forMirror(render),11);
  assert.equal(traits.getY(0)&256,256);
  assert.throws(()=>actors.forMirror(()=>{render();throw Error('test reflection');}),/test reflection/);
  assert.equal(traits.getY(0)&256,256);
  assert.equal(actors.stats().visible,1);
  actors.dispose();
});

test('The intermediate mesh retains separate wardrobe panels and shares the original vertex arrays',()=>{
  const near=studentGeometry(man,rig.index,true);
  const mid=studentLod(near);
  for(const [name,attribute] of Object.entries(near.attributes)){
    assert.equal(mid.attributes[name],attribute);
  }
  assert(mid.index.count<near.index.count*.315);
  const part=mid.attributes.aPart.array;
  const seen=new Set();
  for(let i=0;i<mid.index.count;i+=3){
    const a=mid.index.getX(i),b=mid.index.getX(i+1),c=mid.index.getX(i+2);
    assert(a!==b&&a!==c&&b!==c);
    assert.equal(part[a],part[b]);
    assert.equal(part[b],part[c]);
    seen.add(part[a]);
  }
  for(const id of [PART.SKIN,PART.TROUSER,PART.WAVE,PART.BRAID,PART.HAIR,PART.CARGO,
    PART.GLASSES,PART.SWIMCAP,PART.PLEAT,PART.BALL])assert(seen.has(id));
  mid.dispose();near.dispose();
});

test('Mobile detail follows the two closest people even when their packets arrived last',()=>{
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const camera=new T.PerspectiveCamera(62,1,.02,140);
  camera.position.y=1.4;
  const player={x:0,y:0,z:0,yaw:0};
  const actors=createStudents({scene:new T.Scene(),camera,field,player,wanderer:{man},phone:true});
  const peers=[65,14,5,3,2].map((d,i)=>({
    id:'a'+i,x:0,y:0,z:-d,phase:i*.11,yaw:0,speed:0,ground:true,
    color:'#bb5411',look:DEFAULT_LOOK,indoor:0
  }));
  const pose={visible:false,hideNames:true};
  const state={student:true,peers,color:'#aa66cc',look:DEFAULT_LOOK};
  const near=actors.group.children[0],mid=actors.group.children[1],mat=new T.Matrix4();
  const texture=near.material.uniforms.tPeople.value;
  actors.update(.016,pose,state,[],1);
  assert.equal(actors.stats().full,2);
  assert.equal(actors.stats().medium,2);
  assert.equal(actors.stats().distant,1);
  assert.equal(texture.updateRanges.length,5);
  assert.equal(mid.material.uniforms.tPeople.value,texture);
  near.getMatrixAt(0,mat);assert.equal(mat.elements[14],-2);
  near.getMatrixAt(1,mat);assert.equal(mat.elements[14],-3);
  mid.getMatrixAt(0,mat);assert.equal(mat.elements[14],-5);
  peers.reverse();
  actors.update(.016,pose,state,[],2);
  assert.equal(texture.updateRanges.length,5);
  near.getMatrixAt(0,mat);assert.equal(mat.elements[14],-2);
  actors.update(.016,{...pose,visible:true},state,[],3);
  assert.equal(actors.stats().full,2);
  assert.equal(actors.stats().medium,3);
  near.getMatrixAt(0,mat);assert.equal(mat.elements[14],0);
  actors.dispose();
});

function diningHall(entry={id:'h3',label:'B22'}){
  const seats=[],meals=[];
  for(const x of [-3.228,3.228])for(const z of [-4,-.36,3.34]){
    for(const dx of [-1,0,1])for(const s of [-1,1]){
      const anchor={x:x+dx,y:.477,z:z+s*(.755+.028*dx),yaw:(s<0?Math.PI:0)+.036*dx};
      seats.push({anchor});
      if(dx===1)meals.push({seat:anchor,x:x+dx,y:.765,z:z+.183*s,fed:s===1});
    }
  }
  return {entry,seats,meals};
}

test('Local meal sessions use existing opposite chairs and cede real visitor seats',()=>{
  const room=diningHall(),key='B22-mess:0';
  const untouched=structuredClone(room);
  const player={x:0,y:0,z:7},camera={position:{...player}};
  const state={crowd:true,seat:null,peers:[]};
  assert.deepEqual([5,8,11,13,17,20,23].map(mealService),[0,1,0,2,0,3,0]);
  assert.equal(diningGroup(room,true).length,4);
  const group=diningGroup(room);
  assert.equal(group.length,6);
  assert.equal(group.filter(p=>p.meal.fed).length,3);
  assert.equal(diningGroup(diningHall({id:'guest-house',label:'B16'})).length,0);
  assert.deepEqual(group,diningGroup(room));
  for(let i=0;i<group.length;i+=2){
    const a=group[i],b=group[i+1];
    assert.equal(a.x,b.x);
    assert(Math.abs(a.z-b.z)>1.409&&Math.cos(a.yaw-b.yaw)<-.93);
    for(const student of [a,b]){
      assert(Math.abs(student.meal.plate.x)<.04&&student.meal.plate.z>.54);
      assert(room.seats.some(({anchor})=>anchor.x===student.x&&anchor.z===student.z));
    }
  }
  const run=createDiners({player,camera,low:false});
  const step=(t=.03,hour=8)=>run(t,room,key,state,hour);
  assert.equal(step().length,6);
  state.seat=group[0].seat;
  state.peers=[{seat:group[2].seat,indoor:key},{seat:group[3].seat,indoor:'B3-mess:0'}];
  assert.equal(step().length,4);
  state.seat=null;state.peers=[];
  camera.position={...group[0].seat};
  const wait=step();
  assert.equal(wait.length,5);
  assert(wait.some(p=>p.presence>0&&p.presence<.1));
  camera.position={...player};
  assert.equal(step(1.4).length,6);
  assert.equal(step(.1,11).length,6);
  assert.equal(step(.7,11).length,0);
  state.crowd=false;
  assert.equal(step(1.6,13).length,0);
  state.crowd=true;
  assert.equal(step(1.6,13).length,6);
  assert.equal(run(.1,null,0,state,13).length,0);
  assert.deepEqual(room,untouched);
});

test('Phone dining uses existing instance slots and no new gear, labels or cast shadows',()=>{
  const kit=diningHall(),indoor='B22-mess:0';
  const climate={state:()=>({hour:13.18})};
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const camera=new T.PerspectiveCamera(70,1.74,.02,100);
  camera.position.set(0,1.42,10);
  const player={x:0,y:0,z:8,yaw:0};
  const actors=createStudents({scene:new T.Scene(),camera,field,player,wanderer:{man},
    phone:true,diningRoom:()=>kit,climate});
  const pose={visible:false,hideNames:true,indoor};
  const state={student:true,peers:[],indoor,crowd:true,look:DEFAULT_LOOK};
  const rowCount=actors.group.children.length;
  const diners=diningGroup(kit,true);
  const update=()=>actors.update(1/60,pose,state,[],.413);
  update();
  assert.equal(actors.stats().visible,4);
  assert.equal(actors.stats().diners,4);
  assert.equal(actors.stats().labels,0);
  assert.equal(actors.group.children.length,rowCount);
  const shadow=actors.group.getObjectByName('Student contact shadows');
  for(let i=0;i<shadow.count;i++)assert(shadow.geometry.attributes.aLayer.getY(i)<=0);
  const peer={...player,seat:diners[0].seat,indoor,id:'a1',speed:0,ground:true,color:'#419c84',look:DEFAULT_LOOK};
  state.peers.push(peer);
  update();
  assert.equal(actors.stats().diners,3);
  assert.equal(actors.stats().visible,4);
  state.crowd=false;
  update();
  assert.equal(actors.stats().visible,1);
  assert.equal(actors.stats().diners,0);
  assert.deepEqual(peer.seat,diners[0].seat);
  actors.dispose();
});

test('A served diner pinches from the tray and raises the bite to their mouth',()=>{
  const data=new Float32Array(rig.rowSize);
  const hand=new T.Vector3(),mouth=new T.Vector3(),matrix=new T.Matrix4();
  const room=diningHall({id:'gh3',label:'A5'});
  const group=diningGroup(room),student=group.find(p=>p.meal.fed);
  assert(group.every(p=>((p.look.features>>16)&1)===1));
  const m=student.meal;
  const tray=new T.Vector3(m.plate.x,m.plate.y+.048,m.plate.z-.052);
  let previous;
  for(let i=0;i<=100;i++){
    m.clock=1+i/100;m.dip=1;m.lift=i/100;
    rig.write(student,m.clock,data,0);
    assert(data.every(Number.isFinite));
    hand.set(-.845,1.452,-.031).applyMatrix4(matrix.fromArray(data,rig.index.hand_r*16));
    mouth.set(0,1.665,.116).applyMatrix4(matrix.fromArray(data,rig.index.Head*16));
    if(previous)assert(hand.distanceTo(previous)<.013);
    previous=hand.clone();
    if(!i)assert(hand.distanceTo(tray)<.001);
    if(i===100)assert(hand.distanceTo(mouth)<.04);
    for(const name of ['index_04_leaf_r','thumb_04_leaf_r'])assert(anchor(data,name).distanceTo(hand)<.023);
    assert(Math.abs(anchor(data,'pelvis').y-student.seat.y-.12)<.001);
    assert(Math.abs(anchor(data,'foot_l').y-.096)<.007);
  }
});

test('Simulated facial proportions are stable and stay separate from wardrobe state',()=>{
  const profiles=new Set();
  for(let k=0;k<128;k++){
    const seed=(k+.712)/128;
    const look=lookFor(seed);
    assert(look.profile.length===4&&look.profile.every(x=>x>=-1&&x<=1));
    assert.deepEqual(look.profile,lookFor(seed).profile);
    profiles.add(look.profile.join(','));
  }
  assert.equal(profiles.size,128);
  assert.equal(lookFor(.68,true).profile,undefined);
});

test('Visitors, fallback outfits and simulated walkers carry no backpack by default',()=>{
  assert.equal(DEFAULT_LOOK.pack,false);
  assert.equal(decodeLook(defaultOutfit).pack,false);
  const hidden=8;
  assert.equal(lookFor(.36,true).features&hidden,hidden);
  for(let i=0;i<1024;i++)assert.equal(lookFor((i+.17)/1024).features&hidden,hidden);
  for(const body of [0,1]){
    const look={...DEFAULT_LOOK,body};
    assert.equal(clothing(look).features&hidden,hidden);
    assert.equal(clothing({...look,pack:true}).features&hidden,0);
  }
});

test('Twelve footballers share the mobile batches, hide duplicate room poses and release the pitch',()=>{
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const camera=new T.PerspectiveCamera(66,1,.02,180);
  camera.position.y=1.4;
  const player={x:0,y:0,z:-3,yaw:0};
  const actors=createStudents({scene:new T.Scene(),camera,field,player,wanderer:{man},phone:true});
  const pose={visible:true,hideNames:true};
  const participants=Array.from({length:13},(_,i)=>({
    look:{...DEFAULT_LOOK,body:i%2,shirt:2,pants:2,pack:false},number:i+1,
    x:(i%3-1)*.81,y:0,z:-3-i,ground:true,phase:.412,speed:0,yaw:0,
    local:i===0,peerId:i===1?'four':null,color:i%2?'#e47c1d':'#164f9c',
    workout:{kind:'watch',phase:i/13},
  }));
  const state={student:true,crowd:true,color:'#aa66cc',look:DEFAULT_LOOK,
    peers:[{...participants[1],workout:null,id:'four'}]};
  const crowd=[-2,2].map(x=>({x,y:0,z:-7,yaw:0,ground:true,speed:0,
    workout:{kind:'juggle',rise:.56,phase:.2},look:lookFor(.267)}));
  const model=actors.group.children[0],geometry=model.geometry;
  const mats=geometry.attributes;
  const poseRows=model.material.uniforms.tPeople.value.image.data;
  const update=()=>actors.update(1/60,pose,state,crowd,1);
  const snapshot=structuredClone(participants);
  actors.setFootball(participants);
  update();
  assert.deepEqual(participants,snapshot);
  const {visible,full,football,ambient}=actors.stats();
  assert.deepEqual([visible,full,football,ambient],[12,2,12,0]);
  assert.equal(actors.group.children.filter(o=>o.visible).length,3); // Two body levels + shadows
  for(let i=0;i<2;i++){
    assert.equal(Math.floor(mats.aTone.getW(i)),i+1);
    assert.equal((mats.aTraits.getY(i)>>16)&1,i);
    assert.equal((mats.aTraits.getY(i)>>13)&7,2);
    const color=new T.Color(participants[i].color);
    assert(Math.abs(mats.aTone.getX(i)-color.r)<.00001);
  }
  // An in-place switch eases from the last stance, but even a late
  // packet on the next frame lands the striking boot on time.
  const palm=()=>anchor(poseRows,'hand_l');
  const old=palm();
  participants[0].workout={kind:'instep',phase:.024};update();
  assert(old.distanceTo(palm())<.022);
  participants[0].workout.phase=.5;update();
  const reference=new Float32Array(rig.rowSize);
  rig.write(participants[0],0,reference,0);
  assert(anchor(reference,'foot_r').distanceTo(anchor(poseRows,'foot_r'))<.0001);
  participants[0].hidden=participants[1].hidden=true;
  update();
  assert.equal(actors.stats().visible,10);
  participants[2].z=30;
  update();
  assert.equal(actors.stats().visible,9);
  actors.setFootball(null);update();
  assert.equal(actors.stats().visible,4);
  assert.equal(actors.stats().ambient,2);
  assert.equal(actors.stats().football,0);
  actors.dispose();
});

test('Two fielders, a blade and a bowler use bounded instances with no visible equipment after exit',()=>{
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const camera=new T.PerspectiveCamera(72,1,.02,140);
  camera.position.y=1.4;
  const player={x:0,y:0,z:0,yaw:0};
  const actors=createStudents({scene:new T.Scene(),camera,field,player,wanderer:{man},phone:true});
  const pose={visible:false,hideNames:true};
  const workout={kind:'bat',aim:0,x:0,y:0,z:0,yaw:0,phase:.5,first:true};
  const state={student:true,peers:[],workout,color:'#aa66cc',look:DEFAULT_LOOK};
  const fielding=[-1,1,-1].map(s=>({x:s*9,y:0,z:-24,phase:.5,yaw:Math.PI,kind:'pickup'}));
  const bowler={x:0,y:0,z:-17,yaw:Math.PI,phase:.596};
  actors.setBowler(bowler);
  actors.setFielders(fielding);
  actors.update(.016,pose,state,[],0);
  assert.equal(actors.stats().visible,4);
  const bat=actors.group.getObjectByName('Willow and gloves');
  const ball=actors.group.getObjectByName('Bowling grip');
  assert.equal(bat.count,1);assert.equal(ball.count,1);
  actors.setBowler({...bowler,phase:.6});
  actors.update(.016,pose,state,[],.016);
  assert.equal(ball.count,0);
  assert.equal(actors.stats().visible,4);
  actors.setBowler(null);actors.setFielders(null);state.workout=null;
  actors.update(.016,pose,state,[],.032);
  assert.equal(actors.stats().visible,0);
  assert(actors.group.children.every(m=>!m.visible));
  actors.dispose();
});

test('The base haircut covers the crown and the back of the head',()=>{
  const g=studentGeometry(man,rig.index,true);
  const vertices=g.attributes.position;
  const h=new T.BufferGeometry();
  h.setAttribute('position',g.attributes.position);
  h.setIndex([...g.index.array].filter(i=>g.attributes.aPart.getX(i)===PART.HAIR));
  const hair=new T.Mesh(h,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const ray=new T.Raycaster(),point=new T.Vector3(),direction=new T.Vector3();
  const origin=new T.Vector3(0,1.742,-.01);
  let sampled=0;
  for(let i=0;i<vertices.count;i++){
    if(g.attributes.aPart.getX(i)!==PART.EYE)continue;
    point.fromBufferAttribute(vertices,i);
    const angle=Math.abs(Math.atan2(point.x,point.z-origin.z));
    // Keep the forehead, ears and temples clear of this test.
    if(point.y<1.69)continue;
    if(point.y<1.81&&angle<1.131)continue;
    if(point.y<1.768&&angle<1.915)continue;
    if(point.y<1.732&&angle<2.415)continue;
    direction.subVectors(point,origin);
    const depth=direction.length();
    ray.set(origin,direction.normalize());
    const cover=ray.intersectObject(hair).at(-1);
    assert(cover && cover.distance+.00018>=depth,point.toArray());
    sampled++;
  }
  assert(sampled>300);
  hair.material.dispose();h.dispose();g.dispose();
});

test('The transformed paving index preserves slab edges and the changing height of avenue ramps',()=>{
  const width=32;
  const field={uniforms:{uExtentMin:{value:new T.Vector2(-16,-16)},
    tMap:{value:{image:{width,data:new Uint8Array(width*width*4)}}}}};
  const scene=new T.Group(),group=new T.Group();
  group.position.set(3,0,-2);
  group.rotation.y=.571;
  scene.add(group);
  function slab(x0,z0,x1,z1,y0,y1,finish){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([
      x0,y0,z0,x0,y0,z1,x1,y1,z1,x1,y1,z0
    ],3));
    g.setAttribute('aMark',new T.Float32BufferAttribute([finish,0,0,finish,0,0,finish,0,0,finish,0,0],3));
    g.setIndex([0,1,2,2,3,0]);
    group.add(new T.Mesh(g));
  }
  slab(-5,-7,5,7,.034,.034,31);
  slab(-5,2,5,2.38,.092,.092,3);
  slab(-5,2.38,5,2.76,.184,.184,3);
  slab(-5,2.76,5,4,.276,.276,39);
  slab(-4,-10,-2.5,-8,.017,.05,41);
  slab(6,-4,8,2,.032,.032,38);
  slab(-1,-1,1,1,.303,.303,5);
  const index=clearPaving(field,[scene]);
  const at=(x,z)=>{
    const p=new T.Vector3(x,0,z).applyMatrix4(group.matrixWorld);
    return index.surfaceAt(p.x,p.z);
  };
  assert(Math.abs(at(0,0)-.034)<.00001);
  assert(Math.abs(at(1,1.999)-.034)<.00001);
  assert(Math.abs(at(1,2.001)-.092)<.00001);
  assert(Math.abs(at(0,2.39)-.184)<.00001);
  assert(Math.abs(at(-2.141,2.89)-.276)<.00001);
  for(const t of [.01,.25,.5,.7,.999]){
    assert(Math.abs(at(-4+1.5*t,-9)-(.017+t*.033))<.00001);
  }
  assert.equal(at(9,8),null);
  assert(Math.abs(at(7,0)-.032)<.00001);
  const lawn=new T.Vector3(7,0,0).applyMatrix4(group.matrixWorld);
  assert.equal(index.covered(lawn.x,lawn.z),false,'Raised lawn supports the feet and keeps the blades');
  assert.equal(index.surfaceAt(-400,0),null);
  assert.equal(index.stats.supportFaces,12);
  for(const o of group.children){o.material.dispose();o.geometry.dispose();}
});

test('Ground contact follows the soles and keeps the destination floor through day, night and interiors',()=>{
  const rows=new Float32Array(rig.rowSize*3);
  const group=new T.Group();
  const sun=new T.Vector3(.34,.78,.23).normalize();
  const field={uniforms:{
    uNight:{value:0},tShade:{value:null},uSunDir:{value:sun},uWalker:{value:new T.Vector4(.5,.5,.72,1.7)}
  }};
  const batch=shadows(group,field,3,rig,rows);
  const actor={local:true,x:652,y:0,z:-353,yaw:-.419,phase:.25,ground:true,speed:0};
  const model=new T.Matrix4().makeRotationY(actor.yaw);
  const pose=new T.Matrix4();
  function draw(level,changes={}){
    const p={...actor,...changes,y:level};
    model.setPosition(p.x,level+.015,p.z);
    batch.mesh.count=0;
    rig.write(p,.432,rows,1);
    batch.push(p,level,1,model,true,{scale:1,width:1});
    batch.flush();
    for(let i=0;i<batch.mesh.count;i++){
      batch.mesh.getMatrixAt(i,pose);
      assert(pose.elements.every(Number.isFinite));
      assert(Math.abs(pose.elements[13]-level-.006)<1e-5);
    }
    return batch.mesh.count;
  }
  assert.equal(draw(.15,{local:false}),4);
  assert.equal(field.uniforms.uWalker.value.w,1.7);
  assert.equal(draw(0),4);
  assert.equal(field.uniforms.uWalker.value.w,0);
  const feet=[];
  for(const i of [1,2]){
    batch.mesh.getMatrixAt(i,pose);
    feet.push(new T.Vector3().setFromMatrixPosition(pose));
  }
  assert(feet[0].distanceTo(feet[1])>.11);
  assert.equal(draw(8.2,{interiorLight:1}),3);
  field.uniforms.uNight.value=1;
  assert.equal(draw(.03),3);
  assert.equal(draw(0,{ground:false}),0);
  assert.equal(draw(.09,{workout:{kind:'tread',phase:.12}}),0);
  assert.equal(group.children.length,1);
  batch.mesh.geometry.dispose();batch.mesh.material.dispose();batch.mesh.dispose();
});

test('The studio and campus draw the same procedural seams, nail details and kit',()=>{
  const texture=new T.DataTexture(new Float32Array(rig.rowSize),rig.width,1,T.RGBAFormat,T.FloatType);
  const main=castMaterial({uniforms:{}},texture),portrait=castMaterial(null,texture,true);
  const body=studentGeometry(man,rig.index,true),copy=studentGeometry(man,rig.index,true);
  try{
    assert.equal(main.vertexShader,portrait.vertexShader);
    assert.deepEqual(body.attributes.aInk.array,copy.attributes.aInk.array);
    for(const m of [main,portrait]){
      assert.equal(m.uniforms.tPeople.value,texture);
      assert.ok(m.fragmentShader.includes(cloth)&&m.fragmentShader.includes(gear));
      assert.match(m.fragmentShader,/styleInk\(p,skin,tint,light\)/);
      assert.match(m.vertexShader,/vPen\s*=\s*aInk/);
      assert.ok(!m.uniforms.tCloth);
    }
    assert.match(cloth,/fwidth\(p\)/); // Keep line widths stable under minification.
    const {position,aPart,aInk}=body.attributes;
    const pleats=new Set(),collars=[new Set(),new Set()],nails=[0,0],sleeves=[Infinity,-Infinity];
    let seam=0;
    for(let i=0;i<position.count;i++){
      const part=aPart.getX(i),x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const u=aInk.getX(i),v=aInk.getY(i),w=aInk.getZ(i),side=x>0?1:0;
      if(part===PART.PLEAT)pleats.add(w);
      if(part===PART.POLO)collars[side].add(u+','+v);
      if(part===PART.SKIN&&Math.abs(x)>.745&&Math.abs(u)<.56&&Math.abs(v-.884)<.062&&w>.47)nails[side]++;
      if(part===PART.SLEEVE){
        sleeves[0]=Math.min(sleeves[0],w);
        sleeves[1]=Math.max(sleeves[1],w);
      }
      // The denim side seam uses millimetres in the undeformed garment.
      if(part===PART.TROUSER&&Math.abs(x)>.112&&Math.abs(1000*z+19+11*Math.sin(y*10))<1.77)seam++;
    }
    assert.ok(Math.min(...pleats)<-.19&&Math.max(...pleats)>.01);
    assert.ok(sleeves[0]<347&&sleeves[1]>373);
    assert.ok(nails.every(n=>n>=4)&&seam>0);
    for(const corners of collars)assert.deepEqual(corners,new Set(['0,0','0,1','1,0','1,1']));
  }finally{
    main.dispose();portrait.dispose();body.dispose();copy.dispose();texture.dispose();
  }
});

test('The instep and palm meet the practice balls at opposite ends of their trajectories',()=>{
  const data=new Float32Array(rig.rowSize);
  const juggle={kind:'juggle',phase:0,rise:.649};
  const dribble={kind:'dribble',phase:.5,rise:.861};
  rig.write({workout:juggle},0,data,0);
  const toe=anchor(data,'ball_r');
  const football=new T.Vector3(-.139,ballHeight(juggle),.339);
  assert(Math.abs(football.distanceTo(toe)-.11)<.01);
  rig.write({workout:dribble},0,data,0);
  const palm=anchor(data,'middle_01_r');
  const basketball=new T.Vector3(-.394,ballHeight(dribble),.347);
  assert(Math.abs(basketball.distanceTo(palm)-.122-.023)<.012);
});

test('Exercises and football gestures close their loops without wrist or ankle discontinuities',()=>{
  const data=new Float32Array(rig.rowSize);
  const observed=['pelvis','Head','middle_03_l','middle_03_r','foot_l','foot_r','lowerarm_l','lowerarm_r'];
  for(const kind of ['tread','freestyle','jacks','squat','pullup','jog','lunge',
    'instep','trap','coach','watch','applaud']){
    let prior=null,first,low=Infinity,high=-Infinity;
    for(let i=0;i<=160;i++){
      const workout={kind,phase:i/160,x:11,y:0,z:-41,yaw:-2.79};
      const eye=rig.workoutEye(workout);
      low=Math.min(low,eye.y);high=Math.max(high,eye.y);
      rig.write({workout},0,data,0);
      assert(data.every(Number.isFinite));
      const actual=new T.Vector3(0,1.733,.106)
        .applyMatrix4(new T.Matrix4().fromArray(data,rig.index.Head*16))
        .applyAxisAngle(new T.Vector3(0,1,0),workout.yaw+Math.PI)
        .add(new T.Vector3(workout.x,workout.y,workout.z));
      assert(actual.distanceTo(eye)<.0001);
      if(i===0)first=data.slice();
      const pts=observed.map(name=>anchor(data,name));
      if(prior)for(let j=0;j<pts.length;j++)assert(pts[j].distanceTo(prior[j])<.051,kind+' '+observed[j]+' '+i);
      prior=pts;
      if(kind==='pullup')for(const s of [-1,1]){
        const hand=anchor(data,s<0?'hand_r':'hand_l');
        assert(hand.distanceTo(new T.Vector3(s*.302,-.076,-.063))<.01);
      }
      if(kind==='squat')for(const s of [-1,1]){
        const foot=anchor(data,s<0?'foot_r':'foot_l');
        assert(foot.distanceTo(new T.Vector3(.201*s,.105,.02))<.008);
      }
    }
    assert.deepEqual(data,first);
    if(kind==='freestyle')assert(high>.032&&low<-.058);
    if(kind==='tread')assert(low>.09&&high<.25);
    if(kind==='squat')assert(high-low>.38);
    if(kind==='pullup')assert(high>.11&&low<-.32);
    if(kind==='jacks')assert(high-low>.134);
    if(kind==='jog')assert(high-low>.064 && low>1.2);
    if(kind==='lunge')assert(high-low>.43);
  }
  assert.equal(rig.workoutEye(null),null);
});

test('Football poses are bounded to the rotated pitch and its margin in room updates',()=>{
  const pitch=COURTS.football;
  for(const kind of ['instep','trap','coach','watch','applaud']){
    const workout={kind,phase:.5};
    const packet={...fieldPoint(pitch,pitch.width/2+4.99,pitch.length/2+4.99),
      speed:0,yaw:0,ground:true,y:pitch.surfaceY,workout:{...workout,number:7}};
    assert.deepEqual(poseOf(packet)?.workout,workout);
    for(const changed of [fieldPoint(pitch,pitch.width/2+5.1,0),
      fieldPoint(pitch,0,-pitch.length/2-5.1),{indoor:'A10-gym:0'},{y:1},
      {workout:{kind,phase:NaN}},{workout:{kind,phase:1.02}}]){
      assert.equal(poseOf({...packet,...changed}),null);
    }
  }
});

test('Both player sizes strike and cushion the ball at the same spot with the rendered boots',()=>{
  const model=studentGeometry(man,rig.index,true);
  const settle=shoeContact(man,rig,model),data=new Float32Array(rig.rowSize);
  const centre=new T.Vector3(-.145,.113,.367),hit=new T.Vector3();
  const p=new T.Vector3();
  // Measure the tread faces, including the spaces between rim vertices.
  const right=surfaceProbe(model,(part,x)=>trainers.has(part)&&x<0);
  const support=surfaceProbe(model,(part,x)=>trainers.has(part)&&x>0);
  assert.ok(right.triangles.length>1000&&support.triangles.length>1000);
  for(const fit of [undefined,compactFit]){
    const {scale,width}=fit??{scale:1,width:1};
    function contact(kind,phase){
      rig.write({fit,workout:{kind,phase}},0,data,0);
      settle(data,0,scale,0,true);
      let gap=1,left=1;
      right.pose(data,0,scale,width);
      support.pose(data,0,scale,width);
      for(const i of support.vertices)left=Math.min(left,support.points[i].y);
      for(const triangle of right.triangles){
        triangle.closestPointToPoint(centre,p);
        const d=centre.distanceTo(p)-.11;
        if(d<gap){gap=d;hit.copy(p);}
      }
      assert(left>-.001&&left<.004);
      const planted=anchor(data,'foot_l');
      assert(Math.abs(planted.x-.132)<.001&&Math.abs(planted.z+.019)<.001);
      return gap;
    }
    for(const kind of ['instep','trap']){
      for(const phase of [0,.18,.34,.49])assert(contact(kind,phase)>-.001);
      assert(Math.abs(contact(kind,.5))<.001);
      if(kind==='instep'){
        assert(hit.z<.266&&hit.y<.13);
        assert(contact(kind,.51)<-.028,'Drive travels through contact');
      }else{
        assert(hit.y>.217&&Math.abs(hit.z-centre.z)<.024);
        assert(contact(kind,.57)>-.003,'Cushion keeps the ball below the tread');
      }
    }
  }
  model.dispose();
});

test('The coach points left, players rest their hands on hips and palms close on the clap',()=>{
  const data=new Float32Array(rig.rowSize);
  const pose=(kind,phase=.5)=>rig.write({workout:{kind,phase}},0,data,0);
  pose('coach');
  const finger=anchor(data,'index_04_leaf_l');
  assert(finger.x>.76&&finger.y>1.44&&finger.z>.379);
  assert(finger.x-anchor(data,'index_01_l').x>.061);
  pose('watch');
  for(const side of ['l','r']){
    const wrist=anchor(data,'hand_'+side);
    assert(Math.abs(wrist.y-1.12)<.036&&Math.abs(wrist.z)<.061);
    assert(Math.abs(anchor(data,'lowerarm_'+side).x)>Math.abs(wrist.x)+.088);
  }
  const span=()=>anchor(data,'hand_l').x-anchor(data,'hand_r').x;
  for(const beat of [0,1,2]){
    pose('applaud',beat/3);assert(span()>.36);
    pose('applaud',(beat+.5)/3);assert(span()>.035&&span()<.051);
  }
});

test('A lunge changes leading leg while its rear toe remains planted',()=>{
  const data=new Float32Array(rig.rowSize);
  for(const side of [1,-1]){
    const front=side>0?'l':'r',back=side>0?'r':'l';
    for(let i=0;i<=50;i++){
      rig.write({workout:{kind:'lunge',phase:i/100,side}},0,data,0);
      const toe=anchor(data,'ball_'+back);
      assert(Math.abs(toe.y-.03)<.005);
      assert(Math.abs(toe.z-.089)<.005);
    }
    assert(anchor(data,'foot_'+front).z>.80);
    assert(anchor(data,'foot_'+back).y>.156);
    assert(anchor(data,'calf_'+back).y<.14);
  }
});

test('Actual skinned trainer soles rest on the floor across idle poses and body heights',()=>{
  const model=studentGeometry(man,rig.index,true);
  const settle=shoeContact(man,rig,model),data=new Float32Array(2*rig.rowSize).fill(33);
  const shoes=surfaceProbe(model,part=>trainers.has(part));
  for(const height of [.86,1.02])for(let frame=0;frame<24;frame++){
    rig.write({phase:frame/24,ground:true,speed:0},frame/6,data,1);
    const y=settle(data,1,height,0),low=[Infinity,Infinity];
    shoes.pose(data,1,height);
    for(const i of shoes.vertices){
      const side=model.attributes.position.getX(i)<0?0:1;
      low[side]=Math.min(low[side],y+shoes.points[i].y);
    }
    assert(low.every(v=>v>-.001&&v<.005),low.join(','));
  }
  assert(data.subarray(0,rig.rowSize).every(n=>n===33));
  model.dispose();
});

test('Heel strike and toe-off stay within one millimetre of the floor between keyframes',t=>{
  const model=studentGeometry(man,rig.index,true);
  const soles=[1,-1].map(sign=>surfaceProbe(model,(part,x)=>trainers.has(part)&&x*sign>0));
  const mixer=new T.AnimationMixer(man.object),row=new Float32Array(rig.rowSize);
  t.after(()=>{
    mixer.stopAllAction();
    mixer.uncacheRoot(man.object);
    man.object.updateMatrixWorld(true);
    model.dispose();
  });
  let worst=0,contacts=0;
  for(const gait of ['Walk','Run','Sprint']){
    const clip=man.clips[gait],action=mixer.clipAction(clip).play();
    // Coprime with every cycle length so this also exercises interpolation.
    for(let i=0;i<127;i++){
      const phase=i/127;
      mixer.setTime(phase*clip.duration);
      man.object.updateMatrixWorld(true);
      rig.write({local:true,ground:true,speed:man.motion[gait].speed},0,row,0);
      for(const [side,sole] of soles.entries()){
        if((phase+side*.5)%1>=man.info[gait].stance)continue;
        sole.pose(row);
        let low=Infinity;
        for(const j of sole.vertices)low=Math.min(low,sole.points[j].y);
        worst=Math.max(worst,Math.abs(low));
        assert(Math.abs(low)<.001,gait+' at '+phase+' gave '+low);
        contacts++;
      }
    }
    action.stop();
  }
  assert(contacts>200);
  t.diagnostic(contacts+' rendered foot contacts, worst error '+(1000*worst).toFixed(2)+' mm');
});

test('Both gloves track a rigid willow through backlift, aimed strike and recovery',()=>{
  const gear=cricketGear(new T.Group(),{uniforms:{}},1);
  const root=new T.Matrix4(),bat=new T.Matrix4();
  const data=new Float32Array(rig.rowSize);
  const point=new T.Vector3(),handle=new T.Vector3();
  assert(gear.mesh.geometry.index.count/3<4500);
  for(const a of Object.values(gear.mesh.geometry.attributes))assert(a.array.every(Number.isFinite));
  for(const aim of [-1,-.5,0,.5,1]){
    let previous=null;
    for(let i=0;i<=200;i++){
      const workout={kind:'bat',phase:i/200,aim};
      const f=batFrame(workout.phase,aim);
      rig.write({workout},0,data,0);
      gear.mesh.count=0;
      gear.push(root,workout);
      gear.mesh.getMatrixAt(0,bat);
      assert(Math.abs(bat.determinant()-1)<.00001);
      point.set(0,-.538,0).applyMatrix4(bat);
      assert(point.distanceTo(f)<.00001);
      if(i===100)assert(point.distanceTo({x:-.285+.13*aim,y:.57+.081*aim,z:.645})<.00001);
      if(previous)assert(point.distanceTo(previous)<.18);
      previous=point.clone();
      for(const [side,offset] of [['l',.053],['r',-.053]]){
        handle.set(0,offset,0).applyMatrix4(bat);
        const delta=anchor(data,'middle_01_'+side).distanceTo(handle);
        assert(delta<.004,'Grip error at '+aim+' phase '+i+': '+delta);
      }
    }
  }
  gear.mesh.dispose();gear.mesh.geometry.dispose();gear.mesh.material.dispose();
});

test('Seamed ball follows the bowling hand and hands off at the declared release',()=>{
  const data=new Float32Array(rig.rowSize);
  const ball=new T.Vector3(),previous=ball.clone();
  const over=createOver(),step=over.windup/180;
  over.press();
  for(let i=0;i<=300;i++){
    const workout={kind:'bowl',phase:i/300};
    rig.write({workout},0,data,0);
    assert(data.every(Number.isFinite));
    if(i>180)continue;
    rig.heldBall(workout,ball);
    assert(ball.distanceTo(anchor(data,'middle_01_r'))<.046);
    if(i)over.advance(step);
    const bowler=over.pose().bowler;
    const pos=ball.clone().add(new T.Vector3(bowler.x,0,bowler.z));
    const speed=pos.distanceTo(previous)/step;
    if(i)assert(speed<20);
    if(i===180){
      const b=over.state.delivery;
      assert(pos.distanceTo(b.start)<.0001);
      assert(Math.abs((pos.z-previous.z)/step-b.speed/1.45)<1.4);
    }
    previous.copy(pos);
  }
  assert(ball.distanceTo(bowlerRelease())<1e-7);
});

test('Approach and follow-through place successive feet on fixed pitch marks',()=>{
  const data=new Float32Array(rig.rowSize),over=createOver();
  over.press();
  const start=over.pose().bowler;
  const contacts=[['l',0,.033],['r',.071,.126],['l',.184,.234],['r',.303,.351],
    ['r',.49,.543],['l',.57,.686],['r',.72,.79],['l',.85,1]];
  let last=null;
  for(let i=0;i<=300;i++){
    if(i)over.advance(over.windup/180);
    const {phase,z}=over.pose().bowler;
    rig.write({workout:{kind:'bowl',phase}},0,data,0);
    const hand=anchor(data,'hand_r');
    if(last)assert(last.distanceTo(hand)<.108);
    last=hand;
    for(const stop of contacts){
      const [side,from,to]=stop;
      if(phase<from || phase>to)continue;
      const ankle=anchor(data,'foot_'+side);
      const mark=ankle.z+z-start.z;
      stop[3]??=mark;
      assert(Math.abs(mark-stop[3])<.01,'foot drift '+side+' phase '+phase);
      assert(Math.abs(ankle.y-.098)<.013);
    }
  }
  assert(contacts.every(stop=>Number.isFinite(stop[3])));
});

test('Chase weight blends the starting and stopping frames into a low ready stance',()=>{
  const data=new Float32Array(rig.rowSize);
  const frame=(kind,phase,weight)=>{
    rig.write({workout:{kind,phase,weight}},0,data,0);
    assert(data.every(Number.isFinite));
    return anchor(data,'pelvis');
  };
  const low=frame('ready',0),run=frame('jog',.25);
  assert(low.distanceTo(run)>.09);
  const mid=low.clone().lerp(run,.5);
  for(const [weight,target] of [[0,low],[.5,mid],[1,run]]){
    assert(frame('chase',.25,weight).distanceTo(target)<.0001);
  }
});

test('The receiving hands meet at the agreed fielding targets over grounded feet',()=>{
  const data=new Float32Array(rig.rowSize);
  const model=studentGeometry(man,rig.index,true);
  const hands=[1,-1].map(sign=>surfaceProbe(model,(part,x)=>part===PART.SKIN&&sign*x>.723));
  const closest=new T.Vector3();
  for(const kind of ['catch','pickup']){
    const c=fielderContact(kind);
    let previous;
    for(let i=0;i<=160;i++){
      const phase=i/160;
      rig.write({workout:{kind,phase}},0,data,0);
      const a=anchor(data,'middle_01_l'),b=anchor(data,'middle_01_r');
      if(phase===c.phase){
        assert(Math.abs(a.distanceTo(b)-.076)<.0003);
        assert(a.clone().lerp(b,.5).distanceTo(c)<.0003);
      }
      if(previous)assert(a.distanceTo(previous)<.04);
      previous=a;
      for(const [side,sign] of [['l',1],['r',-1]]){
        assert(anchor(data,'foot_'+side).distanceTo({x:.271*sign,y:.099,z:.109*sign})<.001);
      }
      if(Math.abs(phase-c.phase)>.16)continue;
      // A knuckle target alone misses crossed fingers and ground clipping.
      rig.fitDigits(data,0);
      for(const [k,hand] of hands.entries()){
        hand.pose(data);
        for(const j of hand.vertices){
          const point=hand.points[j];
          assert(point.y>0&&point.x*(k===0?1:-1)>0,'hand clearance '+kind+' '+phase);
        }
        if(phase!==c.phase)continue;
        const centre=new T.Vector3(c.x,c.y,c.z);
        let gap=Infinity;
        for(const face of hand.triangles){
          face.closestPointToPoint(centre,closest);
          gap=Math.min(gap,centre.distanceTo(closest)-.036);
        }
        assert(Math.abs(gap)<.007,'palm contact '+kind+' '+gap);
      }
    }
  }
  model.dispose();
});
