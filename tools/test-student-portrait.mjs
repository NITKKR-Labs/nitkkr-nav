// Assembly and expression checks on the actual student rig, without WebGL.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {man,rig} from './student-fixture.mjs';
import {createStudents} from '../src/social/students.js';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {footballExpression} from '../src/social/face.js';
import {DEFAULT_LOOK} from '../src/social/appearance.js';

const joints=rig.index;

test('Neck normals face outwards and assembly preserves the neutral rig',()=>{
  const binds=man.skeleton.boneInverses.map(m=>m.clone());
  const g=studentGeometry(man,joints,true);
  const before=g.attributes.normal.array.slice();
  const {position,normal,aPart}=g.attributes;
  const n=new T.Vector3(),p=new T.Vector3();
  let count=0;
  for(let i=0;i<position.count;i++){
    if(aPart.getX(i)!==PART.SKIN)continue;
    p.fromBufferAttribute(position,i);
    if(p.y<1.55||p.y>1.63||Math.abs(p.x)>.08)continue;
    n.fromBufferAttribute(normal,i);
    assert.ok(Math.abs(n.length()-1)<1e-5);
    p.y=0;p.z+=.0225;
    assert.ok(n.dot(p.normalize())>.86,'Inward collar normal at '+i);
    count++;
  }
  assert.ok(count>=48);
  const next=studentGeometry(man,joints,true);
  assert.deepEqual(normal.array,before);
  assert.deepEqual(next.attributes.normal.array,before);
  assert.deepEqual(man.skeleton.boneInverses,binds);
  next.dispose();
  g.dispose();
});

for(const cut of ['TAIL','BRAID'])test(cut+' follows the head and the long tips follow the back',()=>{
  const g=studentGeometry(man,joints,true);
  const {position,normal,aPart,aJoints,aWeights}=g.attributes;
  const n=new T.Vector3();
  let head=0,tips=0;
  for(let i=0;i<position.count;i++){
    if(aPart.getX(i)!==PART[cut])continue;
    assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5);
    if(position.getY(i)>1.703){
      assert.equal(aJoints.getX(i),joints.Head);
      assert.equal(aWeights.getX(i),1);
      head++;
    }else if(position.getY(i)<1.555){
      assert.equal(aJoints.getY(i),joints.neck_01);
      assert.equal(aJoints.getZ(i),joints.spine_03);
      assert.ok(aWeights.getZ(i)>.5);
      tips++;
    }
  }
  assert.ok(head>20&&tips>10);
  g.dispose();
});

test('Football expressions settle between gestures and reach both player instances',()=>{
  const neutral=footballExpression(null);
  for(const kind of ['watch','coach','beckon','listen','applaud','parry','instep','trap']){
    let last=neutral;
    for(let i=0;i<=120;i++){
      const mood=footballExpression({kind,phase:i/120});
      assert.ok(mood>=0&&mood<=1);
      assert.ok(Math.abs(last-mood)<.05);
      if(!i||i===120)assert.equal(mood,neutral);
      last=mood;
    }
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.02,140);
  camera.position.y=1.45;
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const actors=createStudents({scene,camera,field,player:{x:0,y:0,z:0,yaw:0},wanderer:{man},phone:true});
  const players=[0,1].map(body=>({x:body?-.7:.7,y:0,z:-3,yaw:0,speed:0,number:body+8,
    ground:true,color:'#2471ea',look:{...DEFAULT_LOOK,body,shirt:2,hair:body?2:3,pack:false}}));
  actors.setFootball(players);
  const near=actors.group.children[0],{aFace,aTone}=near.geometry.attributes;
  function sample(left,right,t){
    players[0].workout=Object.freeze({kind:left,phase:.5});
    players[1].workout=Object.freeze({kind:right,phase:.5});
    actors.update(.016,{visible:false,hideNames:true},{student:true,peers:[],look:DEFAULT_LOOK},[],t);
    assert.equal(near.count,2);
    const values=[];
    for(let i=0;i<near.count;i++){
      const body=Math.floor(aTone.getW(i))-8;
      values[body]=aFace.getY(i);
      assert.ok(Math.abs(values[body]-footballExpression(players[body].workout))<1e-6);
    }
    return values;
  }
  const [coach,trap]=sample('coach','trap',1);
  const [beckon,applause]=sample('beckon','applaud',2);
  assert.ok(applause>beckon&&beckon>neutral&&coach>neutral&&trap<neutral);
  assert.deepEqual(sample('coach','trap',12),[coach,trap]);
  actors.dispose();
});
