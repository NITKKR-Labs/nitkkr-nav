// Assembly and expression checks on the actual student rig, without WebGL.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createStudents} from '../src/social/students.js';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {footballExpression} from '../src/social/face.js';
import {DEFAULT_LOOK} from '../src/social/appearance.js';

async function load(name){
  const bytes=await readFile(new URL('../public/figure/'+name+'.glb',import.meta.url));
  return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'');
}
const [{scene:object},{animations}]=await Promise.all(['starter-man','starter-man-clips'].map(load));
const man={object,meshes:[],clips:{}};
object.updateMatrixWorld(true);
object.traverse(o=>{if(o.isSkinnedMesh)man.meshes.push(o)});
for(const c of animations)man.clips[c.name]=new T.AnimationClip(c.name,c.duration,c.tracks.filter(t=>!t.name.startsWith('root.')));
const joints=Object.fromEntries(man.meshes[0].skeleton.bones.map((b,i)=>[b.name,i]));

test('Neck normals face outwards and the source figure is unchanged',()=>{
  const raw=man.meshes.find(m=>/generic/i.test(m.name)).geometry.attributes.normal.array;
  const before=raw.slice();
  const g=studentGeometry(man,joints,true);
  const {position,normal,aPart}=g.attributes;
  const n=new T.Vector3(),p=new T.Vector3();
  let count=0;
  for(let i=0;i<position.count;i++){
    if(aPart.getX(i)!==PART.SKIN)continue;
    p.fromBufferAttribute(position,i);
    if(p.y<1.544||p.y>1.557||Math.abs(p.x)>.056||p.z<.013)continue;
    n.fromBufferAttribute(normal,i);
    assert.ok(Math.abs(n.length()-1)<1e-5);
    p.y=0;
    assert.ok(n.dot(p.normalize())>.86,'Inward collar normal at '+i);
    count++;
  }
  assert.ok(count>10);
  assert.deepEqual(raw,before);
  g.dispose();
});

test('Tied hair follows the head and the long tips follow the back',()=>{
  const g=studentGeometry(man,joints,true);
  const {position,normal,aPart,aJoints,aWeights}=g.attributes;
  const n=new T.Vector3();
  let head=0,tips=0;
  for(let i=0;i<position.count;i++){
    if(aPart.getX(i)!==PART.TAIL)continue;
    assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5);
    if(position.getY(i)>1.703){
      assert.equal(aJoints.getX(i),joints.Head);
      assert.equal(aWeights.getX(i),1);
      head++;
    }else if(position.getY(i)<1.555){
      assert.equal(aJoints.getY(i),joints.spine_03);
      assert.ok(aWeights.getY(i)>.5);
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
