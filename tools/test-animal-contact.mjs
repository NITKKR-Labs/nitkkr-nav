import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationMixer,Matrix4,Vector3,Quaternion} from 'three';
import {anchor,man,rig} from './student-fixture.mjs';
import {poseOf} from '../src/social/protocol.js';

const mixer=new AnimationMixer(man.object);
mixer.clipAction(man.clips.AM_Idle).play();
mixer.setTime(.81);
man.object.updateMatrixWorld(true);
const vector=(...args)=>new Vector3(...args);
const actor=()=>({x:12,y:0,z:7,yaw:.32,local:true,speed:0,phase:0,detail:true,ground:true});

test('Both hands reach the moving crown and release a treat while the shoes stay planted',()=>{
  const bones=new Float32Array(rig.rowSize);
  for(const [size,width] of [[.925,.961],[1.086,1.023]])for(const side of [-1,1]){
    const p=actor(),suffix=side===1?'_l':'_r';
    const frame=new Matrix4().compose(vector(p.x,p.y,p.z),
      new Quaternion().setFromAxisAngle(vector(0,1,0),p.yaw),vector(size*width,size,size));
    const joint=name=>anchor(bones,name).applyMatrix4(frame);
    const held=vector();
    const cue=p.contact={active:true,age:0,idle:0,frame,hold:x=>held.copy(x),
      normal:vector(-.14*side,1,-.155).transformDirection(frame),crown:vector()};
    rig.write(p,.5,bones,0);
    const feet=[joint('foot_l'),joint('foot_r')];
    for(const feed of [false,true])for(const height of [.56,.612,.69]){
      cue.feed=feed;cue.age=feed?.618:.92;
      cue.crown.set(.516*side/size,height/size,.387/size).applyMatrix4(frame);
      rig.write(p,.5,bones,0);
      const wrist=joint('hand'+suffix),knuckle=joint('middle_01'+suffix);
      const forearm=vector().subVectors(wrist,joint('lowerarm'+suffix));
      assert.ok(forearm.angleTo(vector().subVectors(knuckle,wrist))<.59);
      if(feed){
        const pinch=knuckle.lerp(wrist,.325);pinch.y-=.032;
        assert.ok(pinch.distanceTo(held)<.004);
      }else{
        const m=new Matrix4().fromArray(bones,16*rig.index['hand'+suffix]);
        const palm=vector(.794*side,1.49,-.075).applyMatrix4(m).applyMatrix4(frame);
        assert.ok(cue.crown.distanceTo(palm)<.012);
      }
      assert.ok(joint('foot_l').distanceTo(feet[0])<.002);
      assert.ok(joint('foot_r').distanceTo(feet[1])<.002);
    }
  }
});

test('A cancelled stroke eases back to idle and never appears on peers or in a room packet',()=>{
  const p=actor(),data=new Float32Array(rig.rowSize),idle=data.slice();
  rig.write(p,0,idle,0);
  const pose=poseOf(p);
  assert.ok(pose);
  const cue=p.contact={active:true,reduced:true,idle:0,age:.8,frame:new Matrix4(),
    normal:vector(0,1,0),crown:vector(.516,.62,.387)};
  rig.write(p,0,data,0);
  assert.ok(p.bend>.99);
  assert.deepEqual(poseOf(p),pose);
  const peer={...p,local:false};
  rig.write(peer,0,data,0);
  const remote=data.slice();
  delete peer.contact;
  rig.write(peer,0,data,0);
  assert.deepEqual(data,remote);
  cue.active=false;cue.idle=.143;
  rig.write(p,0,data,0);
  assert.ok(p.bend>.42&&p.bend<.58);
  cue.idle=.3;
  rig.write(p,0,data,0);
  assert.deepEqual(data,idle);
});
