// Read the final animation matrices, including scale and sole correction.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Quaternion,Vector3} from 'three';
import {rig,man,anchor,surfaceProbe} from './student-fixture.mjs';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {performer,period,sampleRoutine} from '../src/social/routine.js';
import {shoeContact} from '../src/social/soles.js';
import {GAITS,crowdStride,gaitAt} from '../src/figure/strides.js';

const row=new Float32Array(rig.rowSize),body=studentGeometry(man,rig.index,true);
const settle=shoeContact(man,rig,body);
after(()=>body.dispose());
const sides=['r','l'],up=new Vector3(0,1,0),deg=180/Math.PI;
const matrix=new Matrix4(),identity=new Quaternion();
const rotation=(id,data=row)=>new Quaternion().setFromRotationMatrix(matrix.fromArray(data,16*rig.index[id])).normalize();
const point=id=>anchor(row,id);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mm=value=>(value*1000).toFixed(3)+' mm';

function jointCheck(){
  const last=new Map();
  const peaks={elbow:0,radial:0,ulnar:0,roll:0,bend:0,step:0,snap:0};
  const names=['Head',...sides.flatMap(s=>['upperarm','lowerarm','hand','thigh','calf','foot'].map(k=>k+'_'+s))];
  function read(){
    for(const s of sides){
      const sign=s==='l'?1:-1;
      const elbow=point('lowerarm_'+s),upper=elbow.clone().sub(point('upperarm_'+s));
      peaks.elbow=Math.max(peaks.elbow,upper.angleTo(point('hand_'+s).sub(elbow))*deg);
      // Isolate the hand from the forearm roll before measuring sideways
      // deviation. The thumb lies towards +Z in both neutral hands.
      const cuff=rotation('cuff_'+s),hand=rotation('hand_'+s);
      peaks.roll=Math.max(peaks.roll,rotation('lowerarm_'+s).angleTo(cuff)*deg);
      const dir=new Vector3(sign,0,0).applyQuaternion(hand).applyQuaternion(cuff.invert());
      const side=Math.asin(dir.z)*deg;
      peaks.radial=Math.max(peaks.radial,side);
      peaks.ulnar=Math.max(peaks.ulnar,-side);
      peaks.bend=Math.max(peaks.bend,Math.acos(Math.min(1,dir.x*sign))*deg);
    }
    for(const name of names){
      const rot=rotation(man.bones[name].parent.name).invert().multiply(rotation(name)).normalize();
      const old=last.get(name);
      const change=old&&rot.clone().multiply(old.rot.invert()).normalize();
      if(change)peaks.step=Math.max(peaks.step,change.angleTo(identity)*deg);
      if(old?.change)peaks.snap=Math.max(peaks.snap,change.angleTo(old.change)*deg);
      last.set(name,{rot,change});
    }
  }
  function check(label,step,snap){
    const limits={elbow:140,radial:20,ulnar:30,roll:91,bend:60,step,snap};
    for(const [joint,angle] of Object.entries(peaks))
      assert.ok(angle<=limits[joint],label+' '+joint+' '+angle.toFixed(2)+'°');
  }
  return {peaks,read,check};
}

test('The solo routine plants the tread, turns on the forefoot and carries through its loop',t=>{
  const actor=performer(),{scale,width}=actor.look;
  const soles=sides.map(s=>surfaceProbe(body,(part,x,y)=>
    (part===PART.SHOE||part===PART.TRIM)&&y<=.0135&&(s==='r'?x<0:x>0)));
  const prior=[[],[]],planted=[[],[]],joints=jointCheck();
  let start,spinning,previousTurn=false,drift=0,creep=0,pivotDrift=0,holds=0,turns=0;
  const at=time=>{
    rig.write(sampleRoutine(actor,time),time,row,0);
    settle(row,0,scale,0,true,actor.routine.pose);
  };
  function onStage(p){
    p.applyAxisAngle(up,actor.yaw);
    p.x+=actor.x;p.z+=actor.z;
    return p;
  }
  for(let frame=0;frame<=period*60;frame++){
    at(frame/60);
    if(frame===0)start=row.slice();
    joints.read();
    const pivot=actor.routine.pivot;
    if(pivot){
      const mark=point('ball_l');
      mark.x*=width;
      onStage(mark.multiplyScalar(scale));
      if(!previousTurn){spinning=mark;turns++;}
      pivotDrift=Math.max(pivotDrift,flat(mark,spinning));
    }
    for(let i=0;i<2;i++){
      const sole=soles[i];
      sole.pose(row,0,scale,width);
      const loaded=actor.routine.pose[12+i*5]===0;
      let low=Infinity;
      for(const id of sole.vertices){
        const p=onStage(sole.points[id]);
        low=Math.min(low,p.y);
        const prev=prior[i][id];
        if(prev&&p.y<.003&&prev.y<.003&&(i!==1||(!pivot&&!previousTurn)))
          drift=Math.max(drift,flat(prev,p));
        // A slowly sliding foot could pass a frame-to-frame check. Keep
        // its first tread position until it unloads or starts a pivot.
        if(loaded&&p.y<.003&&(i!==1||!pivot)){
          planted[i][id]??=p.clone();
          creep=Math.max(creep,flat(planted[i][id],p));
        }else planted[i][id]=null;
        (prior[i][id]??=new Vector3()).copy(p);
      }
      assert.ok(low>-.0005,'tread penetration at '+frame);
      if(loaded){
        assert.ok(low<.003,'floating shoe at '+frame);
        holds++;
      }
    }
    previousTurn=pivot;
  }
  assert.deepEqual(row,start);
  assert.ok(holds>2200&&turns>=2);
  assert.ok(drift<.002,'loaded tread shifted '+mm(drift));
  assert.ok(creep<.001,'tread drifted over an entire hold by '+mm(creep));
  assert.ok(pivotDrift<.0005,'turn centre shifted '+mm(pivotDrift));
  joints.check('court',21,13);
  assert.ok(joints.peaks.elbow>100&&joints.peaks.bend>45);
  // A seek or dropped frame must give exactly the same body pose.
  at(4.137);const reference=row.slice();
  at(31.9);at(39.99);at(4.137);assert.deepEqual(row,reference);
  t.diagnostic(holds+' support frames, '+mm(drift)+' near-ground tread movement per frame, '+
    mm(creep)+' planted drift, '+mm(pivotDrift)+' pivot drift, '+
    joints.peaks.step.toFixed(2)+'° peak local rotation per frame');
});

// Prove a visible gap between the skinned shoes, including on a turn
// where the ankles are separated but the toe boxes could cross.
test('Cross steps keep both trainers clear through the entire phrase',t=>{
  const person=performer();
  const {width,scale}=person.look;
  const parts=new Set([PART.SHOE,PART.TRIM,PART.OVERLAY,PART.LACE]);
  const shoes=[-1,1].map(sign=>surfaceProbe(body,(part,x)=>parts.has(part)&&x*sign>0));
  for(const shoe of shoes)assert.ok(shoe.vertices.length>0);
  const axis=new Vector3(),delta=new Vector3(),shift=new Vector3();
  function support({points,vertices},sign){
    let depth=-Infinity,tip;
    for(const i of vertices){
      const d=points[i].dot(axis)*sign;
      if(d>depth){tip=points[i];depth=d;}
    }
    return tip;
  }
  function separated(){
    // Try the ankle axis first. If the projected intervals overlap,
    // move the axis towards the closest pair of supporting planes.
    for(let i=0;i<96;i++){
      delta.subVectors(support(shoes[1],-1),support(shoes[0],1));
      if(delta.dot(axis)>.001*axis.length())return true;
      shift.subVectors(delta,axis);
      const size=shift.lengthSq();
      if(size<1e-14)break;
      axis.addScaledVector(shift,Math.max(0,Math.min(1,-axis.dot(shift)/size)));
    }
    return false;
  }
  let checks=0;
  for(let frame=0;frame<period*60;frame++){
    const time=frame/60;
    rig.write(sampleRoutine(person,time),time,row,0);
    settle(row,0,scale,0,true,person.routine.pose);
    axis.subVectors(anchor(row,'foot_l'),anchor(row,'foot_r'));
    axis.x*=width;axis.multiplyScalar(scale);
    if(axis.length()>.5)continue;
    for(const shoe of shoes)shoe.pose(row,0,scale,width);
    assert.ok(separated(),'shoes touch at frame '+frame);
    checks++;
  }
  assert.ok(checks>0);
  t.diagnostic(checks+' close foot placements');
});

test('Football passes, signals and sideline claps stay within joint limits and close cleanly',()=>{
  for(const [kind,seconds] of Object.entries({applaud:1.44,beckon:1.47,coach:2.7,watch:3,listen:3,juggle:1,instep:.516,trap:.52})){
    const joints=jointCheck(),frames=Math.ceil(seconds*60);
    let first,plant;
    for(let i=0;i<=frames;i++){
      rig.write({workout:{kind,phase:i/frames}},i/60,row,0);
      joints.read();
      if(i===0){first=row.slice();plant=point('foot_l');}
      assert.ok(flat(plant,point('foot_l'))<.001,kind+' lost its support foot');
    }
    assert.deepEqual(row,first,kind+' loop');
    joints.check(kind,kind==='instep'?28:20,kind==='instep'?16:12);
  }
});

test('NPC distance clocks and mixed gaits agree on stationary forefeet and rigid legs',t=>{
  let worst=0,shortening=0;
  for(const [id,g] of Object.entries(GAITS))
    assert.ok(Math.abs(crowdStride(g.speed)-man.info[id].stride)<1e-6,id+' cadence');
  for(const speed of [.2,.54,.85,1.45,1.85,2.2,2.5,3.6,4.4,5.3,6.17,7]){
    const stride=crowdStride(speed),feet={};
    for(let i=0;i<160;i++){
      const phase=i/160;
      rig.write({ground:true,phase,speed,style:.42,detail:true},stride*phase/speed,row,0);
      for(const s of sides){
        const leg=point('calf_'+s).distanceTo(point('foot_'+s));
        shortening=Math.max(shortening,Math.abs(leg-man.bones['foot_'+s].position.length()));
        // The heel may rise while the forefoot is still taking the load.
        // Compare only the shared support interval of the four gaits.
        const u=phase-(s==='l'?0:.5);
        if(u<.128||u>.198)continue;
        const ball=point('ball_'+s);
        ball.z+=phase*stride;
        feet[s]??=ball;
        worst=Math.max(worst,flat(feet[s],ball));
      }
    }
    assert.ok(feet.l&&feet.r);
  }
  assert.ok(worst<.001,'loaded forefoot shifted '+mm(worst));
  assert.ok(shortening<.003,'shin length changed by '+mm(shortening));
  t.diagnostic(mm(worst)+' maximum mid-stance movement and '+mm(shortening)+' maximum shin error');
});

test('Blending to and from a crowd gait keeps the knee and ankle continuous',t=>{
  // Locate the edges of each single-clip speed range from the stride table.
  // Include the first step from rest, where standing balance used to snap.
  const speeds=[.1],before=row.slice();
  for(let i=1;i<=1000*GAITS.Sprint.speed;i++){
    const speed=i/1000;
    if(Number.isInteger(gaitAt(speed))!==Number.isInteger(gaitAt(speed-.001)))speeds.push(speed-.0005);
  }
  let shift=0,turn=0;
  for(const speed of speeds)for(let frame=0;frame<60;frame++){
    const person={phase:frame/60,speed:speed-.0006,ground:true,detail:true,style:.619};
    rig.write(person,.7,before,0);
    person.speed+=.0012;
    rig.write(person,.7,row,0);
    for(const s of sides)for(const key of ['thigh','calf','foot']){
      const id=key+'_'+s;
      shift=Math.max(shift,anchor(before,id).distanceTo(point(id)));
      turn=Math.max(turn,rotation(id,before).angleTo(rotation(id))*deg);
    }
  }
  assert.ok(shift<.009&&turn<1.5,'gait transition moved '+mm(shift)+' or '+turn.toFixed(2)+'°');
  t.diagnostic(mm(shift)+' peak joint movement across a crowd gait boundary');
});
