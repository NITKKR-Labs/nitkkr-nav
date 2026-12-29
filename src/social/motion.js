import {cycleStem as stem,cycleAxle as axle,saddle} from './cycle-fit.js';
import {createGestures} from './gestures.js';
import {createFreestyle} from './freestyle.js';
import {createArmFrames} from './arm-frames.js';
// One animation sampler, shared by the entire crowd. The hero takes the walker's exact
// IK-corrected matrices. Other students read a loop by distance walked, not by frame count.
// Gestures are applied to a scratch pose only; they never corrupt the source armature.
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {gesture} from './protocol.js';
import {createRoutinePose} from './routine-pose.js';
import {naturalStance} from './stance.js';
import {animalContact} from './animal-contact.js';
import {createWorkout} from './workout.js';
import {bowlerRelease} from './cricket.js';
import {locomotion,gaitAt,crowdStride} from '../figure/strides.js';
import {heelOffset} from '../figure/pose.js';
export {crowdStride};

const TAU = Math.PI * 2;
const saturate = n => Math.min(1, Math.max(n,0));
const ease = n => {n=saturate(n);return n*n*(3-2*n);};
const v = (...a) => new T.Vector3(...a);
const m = () => new T.Matrix4();
const lerp = (x,y,t) => x + (y-x)*t;

function sampleAnimations(man, names, inverses) {
  // A plain rig; no cloned GPU resources or additional model requests.
  const rig = clone(man.object);
  rig.position.set(0,0,0);
  rig.quaternion.identity();
  const nodes = new Map();
  rig.traverse(o=>{if (o.isBone) nodes.set(o.name,o);});
  const joints = names.map(name=>nodes.get(name));
  const mixer = new T.AnimationMixer(rig);
  const data = {};
  const matrix = m();
  // Capture relaxed fingers for idle poses and a closed grip for the handlebars.
  const hands = [];
  for (const [joint,node] of nodes) {
    if (!/^(index|middle|ring|pinky|thumb)_0[123]_[lr]$/.test(joint)) continue;
    const finger = man.clips.Idle.tracks.find(track=>track.name===joint+'.quaternion');
    if (finger) hands.push({node,q:new T.Quaternion().fromArray(finger.values)});
  }
  for (const id of ['Idle','AM_Idle','Grip',...locomotion,'Jump_Loop']) {
    const clip = man.clips[id==='Grip'?'AM_Idle':id];
    const action = mixer.clipAction(clip).play();
    // Fast recoveries need twice as many samples as idle poses.
    const frames=locomotion.includes(id)?48:24;
    const page = new Float32Array(frames * joints.length * 16);
    for (let i=0;i<frames;i++) {
      mixer.setTime(i * clip.duration / frames);
      if(id==='Grip' || id==='AM_Idle') for(const hand of hands) hand.node.quaternion.slerp(hand.q,id==='Grip'?0.86:0.36);
      rig.updateMatrixWorld(true);
      for (let j=0;j<joints.length;j++) {
        matrix.multiplyMatrices(joints[j].matrixWorld, inverses[j]).toArray(page,16*(i*joints.length+j));
      }
    }
    action.stop();
    data[id] = page;
  }
  mixer.uncacheRoot(rig);
  return data;
}

export function createMotion(man) {
  const {bones, boneInverses} = man.skeleton;
  const names = bones.map(b=>b.name);
  const index = Object.fromEntries(names.map((name,i)=>[name,i]));
  const bind = boneInverses.map(inverse=>v().setFromMatrixPosition(m().copy(inverse).invert()));
  const poses = sampleAnimations(man,names,boneInverses);
  const matrices = bones.map(m);
  const arms=createArmFrames(index,bind,matrices);
  const sampleSize=16*matrices.length,rowSize=16*arms.count;
  const indices = new Map(bones.map((bone,i)=>[bone,i]));
  const parents=bones.map(bone=>indices.get(bone.parent));
  const children = bones.map(bone=>{
    const ids=[];
    bone.traverse(b=>{if(indices.has(b)) ids.push(indices.get(b));});
    return ids;
  });
  const inverse = m(), rot = m(), translate = m(), unit = new T.Quaternion(), turn = new T.Quaternion();
  const a = v(), b = v(), pivot = v(), child = v(), next = v();
  const goal = v(), bend = v(), side = v(), axis = v(), hinge = v(), foot = v();
  const pair = ['l','r'].map((s,i)=>({
    sign:i?-1:1, arm:index['upperarm_'+s], fore:index['lowerarm_'+s], hand:index['hand_'+s],
    thigh:index['thigh_'+s], shin:index['calf_'+s], foot:index['foot_'+s], toes:index['ball_'+s],tip:index['ball_leaf_'+s],
    finger:index['middle_03_'+s],knuckle:index['middle_01_'+s],
    pointer:index['index_01_'+s],little:index['pinky_01_'+s],
  }));

  function animate(clip, phase, weight=1) {
    const source = poses[clip];
    const frames=source.length/sampleSize;
    const t = (phase - Math.floor(phase))*frames;
    const f = Math.floor(t);
    let at = sampleSize*f;
    let following = sampleSize*((f+1)%frames);
    for (const matrix of matrices) {
      const s = matrix.elements;
      for (let i=0;i<16;i++) {
        const value = lerp(source[at++],source[following++],t-f);
        s[i] = weight===1 ? value : lerp(s[i],value,weight);
      }
    }
  }

  function world(joint,out) { return out.copy(bind[joint]).applyMatrix4(matrices[joint]); }
  function spin(joint,q) {
    world(joint,pivot);
    rot.makeRotationFromQuaternion(q);
    rot.setPosition(next.copy(pivot).applyMatrix4(rot).sub(pivot).negate());
    for (const i of children[joint]) matrices[i].premultiply(rot);
  }
  function move(x,y,z) {
    translate.makeTranslation(x,y,z);
    for (const matrix of matrices) matrix.premultiply(translate);
  }
  function aim(joint,end,x,y,z,w=1) {
    if (w<=0) return;
    world(joint,pivot);
    world(end,child);
    a.copy(child).sub(pivot).normalize();
    b.set(x,y,z).normalize();
    turn.setFromUnitVectors(a,b);
    if (w<1) turn.slerp(unit,1-w);
    spin(joint,turn);
  }

  // Bend in the given pole-vector plane while keeping the arm or leg at its actual length.
  function reach(root,mid,end,target,pole,w=1) {
    world(root,pivot);
    const upper=bind[mid].distanceTo(bind[root]), lower=bind[end].distanceTo(bind[mid]);
    axis.subVectors(target,pivot);
    const d=T.MathUtils.clamp(axis.length(), Math.abs(upper-lower)+0.001,upper+lower-0.001);
    axis.normalize();
    const h=(upper*upper + d*d - lower*lower)/(2*d);
    side.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize();
    hinge.copy(axis).multiplyScalar(h).addScaledVector(side, Math.sqrt(Math.max(0,upper*upper-h*h)));
    aim(root,mid,hinge.x,hinge.y,hinge.z,w);
    world(mid,child);
    side.subVectors(target,child);
    aim(mid,end,side.x,side.y,side.z,w);
  }

  const right = v(1,0,0), front = v(0,0,1), up = v(0,1,0);
  // The fork and handles pivot about the same tilted head tube as the mesh.
  // Keep all four knuckles parallel to the grip. The direction of the hand
  // alone leaves the thumb on top and the fingers curling through the bar.
  function grip(p,steer,bike=false){
    goal.set(0,-0.10,1).applyAxisAngle(stem,steer);
    aim(p.hand,p.knuckle,goal.x,goal.y,goal.z);
    axis.copy(goal).normalize();
    world(p.pointer,side).sub(world(p.little,hinge));
    side.addScaledVector(axis,-side.dot(axis)).normalize();
    goal.set(-p.sign,0,0).applyAxisAngle(stem,steer);
    const roll=Math.atan2(axis.dot(hinge.crossVectors(side,goal)),side.dot(goal));
    spin(p.hand,turn.setFromAxisAngle(axis,roll));
    if(!bike)return;
    // Curl around the rubber cylinder after the knuckles have reached
    // their marks. The grip axis turns with the handlebar, even at rest.
    axis.copy(right).applyAxisAngle(stem,steer);
    const suffix=p.sign>0?'_l':'_r';
    for(const [finger,bias] of [['index',.072],['middle',0],['ring',-.05],['pinky',.014]]){
      const extra=-.048*p.sign+bias;
      spin(index[finger+'_01'+suffix],turn.setFromAxisAngle(axis,.574+extra));
      spin(index[finger+'_02'+suffix],turn.setFromAxisAngle(axis,.827+extra*.4));
      spin(index[finger+'_03'+suffix],turn.setFromAxisAngle(axis,.436+extra*.3));
    }
    spin(index['thumb_01'+suffix],turn.setFromAxisAngle(axis,.265));
  }
  function ride(person,t) {
    const bike=person.bike;
    const phase=bike.crank??person.crank??0;
    const steer=bike.steer??0,lean=bike.lean??0;
    const footDown=bike.plant??(1-ease((person.speed-.04)/1.04));
    const drive=(bike.effort??1)*(1-footDown);
    const braking=bike.brace??(bike.braking?1:0);
    const power=drive*(.49+.51*ease((person.speed-1.4)/6.3));
    // The downstroke hip travels forward and down a few millimetres. Most
    // of this twist is countered by the shoulders, not passed to the head.
    const push=Math.sin(phase-.21)*power;
    const roll=-.036*push,twist=-.049*push;
    const weight=.009*push+.069*footDown;
    const lift=.004*power*Math.sin(2*phase-.42);
    world(index.pelvis,pivot);
    move(weight-pivot.x,saddle[1]+.088+lift-.137*footDown-pivot.y,
      saddle[2]-.007+.133*footDown-.013*braking-pivot.z);
    spin(index.pelvis,turn.setFromAxisAngle(front,roll));
    spin(index.pelvis,turn.setFromAxisAngle(up,twist));
    const reachForward=.359+.087*power-.078*footDown+.034*braking+.006*Math.sin(t*2.14);
    const shoulder=.025*power*Math.sin(phase-.49)+steer*.16;
    spin(index.spine_01,turn.setFromAxisAngle(front,-1.29*roll-.191*lean));
    spin(index.spine_01,turn.setFromAxisAngle(up,shoulder-twist));
    spin(index.spine_01,turn.setFromAxisAngle(right,reachForward));
    spin(index.Head,turn.setFromAxisAngle(right,.038-reachForward-.61*(bike.pitch??0)));
    spin(index.Head,turn.setFromAxisAngle(front,-.51*lean+.31*roll));
    spin(index.Head,turn.setFromAxisAngle(up,steer*.58-lean*.39-shoulder));
    for (const p of pair) {
      const s=p.sign;
      // Ankle pitch changes the height of the trainer over the platform.
      // Compensate at the ankle to retain contact throughout the upstroke.
      const stroke=s*Math.sin(phase-.22);
      const ankle=.0891-.0028*stroke+.0056*footDown;
      foot.set(s*.138,.324+ankle+s*.163*Math.cos(phase),-.059+s*.163*Math.sin(phase));
      if(s===1&&footDown){
        const y=(.098-.271*Math.sin(lean))/Math.cos(lean);
        foot.lerp(goal.set(.271,y,.103),footDown);
      }
      reach(p.thigh,p.shin,p.foot,foot,bend.set(s*(.043+.027*Math.cos(phase)*s),0,1));
      const angle=-.297+.076*stroke-.009*s;
      aim(p.foot,p.toes,0,s===1?lerp(angle,-.42,footDown):angle,1);
      goal.set(s*.251,1.151,.311).sub(axle).applyAxisAngle(stem,steer).add(axle);
      reach(p.arm,p.fore,p.hand,goal,bend.set(s*(.545+.073*power)-.087*lean,-1,-.4-.134*braking));
      grip(p,steer,true);
    }
  }

  function sitDown(w) {
    world(index.pelvis,pivot);
    move(-pivot.x*w,(0.177-pivot.y)*w,(-0.31-pivot.z)*w);
    spin(index.spine_01,turn.setFromAxisAngle(right,0.13*w));
    for (const p of pair) {
      const s=p.sign;
      reach(p.thigh,p.shin,p.foot,foot.set(s*0.201,0.112,0.438),bend.set(s*0.15,1,0),w);
      aim(p.foot,p.toes,s*0.25,0.92,0.3,w);
      reach(p.arm,p.fore,p.hand,goal.set(s*0.18,0.51,0.127),bend.set(s*0.3,-1,-0.1),w);
      aim(p.hand,p.finger,-s*0.21,-0.82,0.68,w);
    }
  }

  function chair(person,t){
    const breath=Math.sin(t*1.51);
    animate('AM_Idle',person.phase??0);
    animate('Idle',person.phase??0,.22);
    world(index.pelvis,pivot);
    move(-pivot.x,.58-pivot.y,-.047-pivot.z);
    spin(index.spine_01,turn.setFromAxisAngle(right,.119+.009*breath));
    spin(index.Head,turn.setFromAxisAngle(right,-.089));
    for(const p of pair){
      const s=p.sign;
      // The seat top is at 46 cm in this local frame. The pole pushes the
      // knees forward while the heels stay directly under the kneecaps.
      foot.set(.158*s,.094,.506+.035*s);
      reach(p.thigh,p.shin,p.foot,foot,bend.set(s*.065,.8,1));
      aim(p.foot,p.toes,s*.109,-.496,1);
      goal.set(s*.131,.726+.003*breath,.304+s*.021);
      reach(p.arm,p.fore,p.hand,goal,bend.set(s*.64,-1,-.42));
      grip(p,-s*.2);
    }
  }

  const food=v(),mouth=v(),diningWrist=v(),knuckle=v();
  function tableHand(p,x,y,z,across,depth){
    aim(p.hand,p.knuckle,x,y,z);
    axis.set(x,y,z).normalize();
    world(p.pointer,side).sub(world(p.little,hinge));
    side.addScaledVector(axis,-side.dot(axis)).normalize();
    goal.set(across,0,depth);
    goal.addScaledVector(axis,-goal.dot(axis)).normalize();
    const roll=Math.atan2(axis.dot(hinge.crossVectors(side,goal)),side.dot(goal));
    spin(p.hand,turn.setFromAxisAngle(axis,roll));
  }
  const fingerGoal=v(),fingerEnd=v(),fingerPole=v();
  function pinch(hand,start,mid,last,tip,x,y,z,dx,dy,dz,weight){
    fingerGoal.set(x+dx,y+dy,z+dz).applyMatrix4(hand);
    fingerPole.set(-.34,.761,dx>0?1:-.5).transformDirection(hand);
    reach(start,mid,last,fingerGoal,fingerPole,weight);
    fingerEnd.set(x,y,z).applyMatrix4(hand).sub(world(last,goal));
    aim(last,tip,fingerEnd.x,fingerEnd.y,fingerEnd.z,weight);
  }
  function dine(person){
    const {clock:t,bias,dip,lift,talk,plate}=person.meal;
    const listen=Math.sin(t*1.31)*.027+Math.sin(t*.51)*.033;
    const beat=Math.sin(t*4.27);
    const gesture=talk*(.693+.307*beat);
    animate('AM_Idle',.413);
    animate('Grip',.413,.321*dip);
    world(index.pelvis,pivot);
    move(-pivot.x,person.seat.y+.12-pivot.y,-.047-pivot.z);
    const lean=.121+.123*dip+.086*lift+.037*gesture+.016*Math.sin(t*1.86);
    spin(index.spine_01,turn.setFromAxisAngle(right,lean));
    spin(index.spine_02,turn.setFromAxisAngle(up,.071*bias+.038*gesture));
    spin(index.neck_01,turn.setFromAxisAngle(right,.128*dip-.042*lean));
    spin(index.Head,turn.setFromAxisAngle(right,-.114+.141*dip+listen+.041*gesture));
    spin(index.Head,turn.setFromAxisAngle(up,.133*bias+.099*Math.sin(.719*t)));
    mouth.set(0,1.665,.116).applyMatrix4(matrices[index.Head]);
    for(const p of pair){
      const s=p.sign;
      foot.set(.146*s,.096,.431+s*(.028+.079*bias));
      reach(p.thigh,p.shin,p.foot,foot,bend.set(s*.087,.83,1));
      aim(p.foot,p.toes,s*.117,-.48,1);
      if(s>0){
        // Leave room for a glass. The forearm settles on the near edge.
        goal.set(.178+.033*bias,.828+.006*Math.sin(t)+.013*talk,.344+.029*bias);
        reach(p.arm,p.fore,p.hand,goal,bend.set(.61,-.88,-.52));
        tableHand(p,-.337,-.068,1,-1,-.22);
      }else{
        // Reach toward an actual thali only if it was served. During a
        // conversation the same hand rises gently to punctuate a phrase.
        const x=.38+.27*dip+.276*lift,y=.047+.423*gesture+.866*lift,z=1.-1.563*lift;
        const across=1.-.769*lift,depth=.122+.757*lift;
        diningWrist.set(-.178-.071*gesture,.842+.174*gesture,.336+.058*talk);
        const hand=matrices[p.hand];
        if(dip>0){
          // A pinch between the right index finger and thumb follows
          // the roti on this table, then the moving mouth. Solve for
          // the wrist after allowing for hand length and rotation.
          tableHand(p,x,y,z,across,depth);
          knuckle.set(-.845,1.452,-.031).applyMatrix4(hand).sub(world(p.hand,goal));
          food.set(plate.x,plate.y+.048,plate.z-.052);
          mouth.add(goal.set(-.013,-.009,.032));
          food.lerp(mouth,lift).sub(knuckle);
          food.z+=.038*Math.sin(lift*Math.PI);
          diningWrist.lerp(food,dip);
        }
        reach(p.arm,p.fore,p.hand,diningWrist,bend.set(-.644,-1,-.176));
        tableHand(p,x,y,z,across,depth);
        if(dip>0){
          pinch(hand,p.pointer,index.index_02_r,index.index_03_r,index.index_04_leaf_r,
            -.854,1.457,-.035,-.021,.019,.003,dip);
          pinch(hand,index.thumb_01_r,index.thumb_02_r,index.thumb_03_r,index.thumb_04_leaf_r,
            -.836,1.447,-.027,.024,.009,.008,dip);
        }
      }
    }
  }

  function glance(person,t){
    // Offset the rhythm across the crowd. Listening pairs make shorter
    // downward nods while walkers tend to keep their gaze on the path.
    const seed=(person.style??(person.id?person.id.charCodeAt(0)/120:.36))*13.972;
    const moving=person.speed>.19;
    const time=t+seed;
    const interval=person.chat?4.7:8.1;
    const stage=(time%interval)/interval;
    const pulse=ease(stage*11)*ease((.39-stage)*8);
    const social=person.pair!==undefined&&moving&&!person.cover;
    const check=social?(t+person.pair*41+(person.companion?-.87:0))%7.36:0;
    const listening=check>0?ease(check*2.85)*ease((1.815-check)*1.93):0;
    const look=pulse*Math.sin(Math.floor(time/interval)*7.57+seed)*(moving?.17:person.chat?.098:.296)
      +listening*(person.companion?.413:-.413);
    const nod=(person.chat?.068:.027)*Math.sin(time*(person.chat?3.9:1.43));
    spin(index.Head,turn.setFromAxisAngle(up,look));
    spin(index.Head,turn.setFromAxisAngle(right,nod));
    if(!person.seat && !moving){
      spin(index.spine_01,turn.setFromAxisAngle(front,.026*Math.sin(time*1.12)));
      spin(index.spine_02,turn.setFromAxisAngle(up,.19*look));
    }
  }

  function perform(person,t) {
    const g=gesture(person.emote);
    if (!g || person.until<=t) return;
    const duration=g.seconds;
    const age=duration + t - person.until;
    if(g.dance){
      const sample=perform.steps??=createFreestyle({names,bind,parents,matrices});
      sample(person,g,age);
      return;
    }
    const express=perform.express??=createGestures({index,pair,world,move,spin,aim,matrices});
    if(express(person,g,age))return;
    const w=ease(Math.min(age,person.until-t) / (g.id==='sit'?0.63:0.27));
    if (g.id==='sit') {
      if (person.speed<0.18 && person.ground) sitDown(w);
      return;
    }
    const wave = Math.sin(age * TAU * 1.75);
    const beat = Math.sin(age * TAU * 1.25);
    if (g.id==='dance') {
      spin(index.spine_01,turn.setFromAxisAngle(front,0.22*beat*w));
      spin(index.spine_02,turn.setFromAxisAngle(up,0.28*Math.cos(age*TAU*1.25)*w));
      spin(index.Head,turn.setFromAxisAngle(right,0.18*Math.sin(age*TAU*2.5)*w));
    }
    if (g.id==='cheer') spin(index.Head,turn.setFromAxisAngle(right,-0.15*w));
    for (const p of pair) {
      const s=p.sign;
      if (g.id==='wave' && s===-1) {
        spin(index.clavicle_r,turn.setFromAxisAngle(front,-.192*w));
        aim(p.arm,p.fore,-0.8,0.16,0.58,w);
        aim(p.fore,p.hand,0.33*wave,1,0.28,w);
        aim(p.hand,p.finger,0.44*wave,0.95,0.08,w);
      }
      if (g.id==='cheer') {
        spin(index[s>0?'clavicle_l':'clavicle_r'],turn.setFromAxisAngle(front,s*.276*w));
        aim(p.arm,p.fore,0.53*s,0.96+0.12*wave,0.48,w);
        aim(p.fore,p.hand,s*(0.12+0.18*wave),1,-0.23,w);
        aim(p.hand,p.finger,s*0.27,1,0.3,w);
      }
      if (g.id==='clap') {
        const apart=0.055+0.182*Math.abs(Math.sin(7*age));
        reach(p.arm,p.fore,p.hand,goal.set(s*apart,1.367,0.335),bend.set(s*0.7,-0.8,0.2),w);
        aim(p.hand,p.finger,-s*0.22,0.35,0.94,w);
      }
      if (g.id==='point' && s===-1) {
        aim(p.arm,p.fore,-0.14,-0.1,1,w);
        aim(p.fore,p.hand,0.08,0.09,1,w);
        aim(p.hand,p.finger,0,0,1,w);
      }
      if (g.id==='dance') {
        aim(p.arm,p.fore,0.8*s,0.8*s*beat,0.34,w);
        aim(p.fore,p.hand,-0.3*s,0.64+s*beat,0.69,w);
        aim(p.hand,p.finger,0.4*wave,0.6,0.3,w);
      }
    }
  }

  function onCourt(person){
    const t=person.shotAge;
    if(person.sport==='basketball'){
      const lift=ease((t+0.26)/0.26);
      const hold=1-ease((t-0.21)/0.44);
      spin(index.Head,turn.setFromAxisAngle(right,-0.32*hold*lift));
      for(const p of pair){
        const s=p.sign;
        const guide=s>0;
        reach(p.arm,p.fore,p.hand,goal.set(s*(0.12+(guide?0.06:0)*lift),
          1.1+lift*(guide?0.72:0.85),0.394),bend.set(s*0.7,-1,-0.56),hold);
        aim(p.hand,p.finger,-s*0.38,0.38-ease((t+0.025)/0.12),0.88,hold);
      }
    }else{
      const weight=ease((t+0.24)/0.15)*(1-ease((t-0.1)/0.22));
      const sweep=ease((t+0.13)/0.22);
      spin(index.spine_01,turn.setFromAxisAngle(front,-0.14*weight));
      spin(index.spine_02,turn.setFromAxisAngle(up,weight*(sweep-0.4)));
      const p=pair[1];
      reach(p.thigh,p.shin,p.foot,foot.set(-0.1,0.17+1.52*(sweep-0.56)**2,-0.48+1.294*sweep),
        bend.set(-0.11,0.02,1),weight);
      aim(p.foot,p.toes,0,-0.36,1,weight);
      for(const p of pair){
        aim(p.arm,p.fore,p.sign,-0.53,p.sign*(0.5-sweep),weight);
        aim(p.fore,p.hand,p.sign,-0.41,p.sign*(0.5-sweep),weight);
      }
    }
  }

  const dance=createRoutinePose({index,pair,matrices,world,move,spin,reach});
  const relaxed=naturalStance({index,pair,matrices,world,spin,aim,reach,move});
  const care=animalContact({index,pair,matrices,world,spin,reach,move,loosen:relaxed.loosen});
  const exercise=createWorkout({index,pair,matrices,animate,move,world,spin,reach,aim});
  // The camera can ask for the swimmer's eye before recording a frame.
  // Cache that palette so both views agree, even if a portrait rendered
  // between those calls or an exercise just changed.
  const posed=new Float32Array(rowSize),eye=v(),head=m();
  let lastKind,lastPhase,lastRise,lastSide,lastAim,lastWeight,lastFit;
  function prepare(routine,fit=false){
    if(routine.kind!=='parry'&&routine.kind===lastKind&&routine.phase===lastPhase&&routine.rise===lastRise&&
      routine.side===lastSide&&routine.aim===lastAim&&routine.weight===lastWeight&&fit===lastFit)return;
    exercise(routine,fit);
    lastFit=fit;
    relaxed.sideline(routine);
    for(let i=0;i<matrices.length;i++)matrices[i].toArray(posed,16*i);
    arms.write(posed,0);
    lastKind=routine.kind;lastPhase=routine.phase;lastRise=routine.rise;
    lastSide=routine.side;lastAim=routine.aim;lastWeight=routine.weight;
  }
  function workoutEye(routine){
    if(!routine)return null;
    prepare(routine);
    head.fromArray(posed,index.Head*16);
    eye.set(0,1.733,.106).applyMatrix4(head).applyAxisAngle(up,routine.yaw+Math.PI);
    return {x:eye.x+routine.x,y:eye.y+routine.y,z:eye.z+routine.z};
  }
  const launch=bowlerRelease();
  let gripCorrection;
  function palm(out){
    head.fromArray(posed,index.middle_01_r*16);
    out.copy(bind[index.middle_01_r]).applyMatrix4(head);
    const wrist=eye.copy(bind[index.hand_r]).applyMatrix4(head.fromArray(posed,index.hand_r*16));
    return out.addScaledVector(wrist.sub(out),-.259);
  }
  function heldBall(routine,out){
    // Calibrate the curl against the exact hand-off point once. Applying
    // that tiny offset throughout the lift preserves tangential speed
    // through release and keeps the ball touching the glove-free hand.
    if(!gripCorrection){
      prepare({kind:'bowl',phase:.6});
      gripCorrection=v().copy(launch).sub(palm(out));
    }
    prepare(routine);
    return palm(out).addScaledVector(gripCorrection,ease((routine.phase-.385)/.215));
  }
  function write(person,t,buffer,row) {
    if(person.workout){
      prepare(person.workout,person.fit);
      buffer.set(posed,row*rowSize);
      return;
    }
    const casual=!person.sport&&!person.team&&!person.meal&&!person.keeper&&!person.bike&&!person.seat&&
      !person.cover&&!person.routine&&!person.cloak&&person.ground&&person.speed<2.41&&
      !(person.local&&man.offBalance);
    if(person.routine){
      dance(person.routine);
    }else if(person.keeper){
      animate('AM_Idle',person.phase);
      const lean=person.side*person.dive;
      spin(index.spine_01,turn.setFromAxisAngle(front,-0.71*lean));
      spin(index.Head,turn.setFromAxisAngle(front,0.24*lean));
      for(const p of pair) {
        const s=p.sign;
        reach(p.arm,p.fore,p.hand,goal.set(s*0.655+0.23*lean,1.338+person.dive*person.high*0.44,0.162),
          bend.set(s*0.7,-0.8,-0.55));
        aim(p.hand,p.finger,s*0.66,person.high*person.dive+0.27,0.32);
      }
    } else if(person.meal){
      dine(person);
    } else if(person.seat){
      chair(person,t);
    } else if (person.bike) {
      animate('Grip',0.5);
      ride(person,t);
    } else if (person.local && !person.team && (!person.interiorLight||person.cloak)) {
      // Outside, the walker's full-body IK follows the terrain. A streamed
      // floor has its own movement controller, so it uses the sampled clips.
      inverse.copy(man.object.matrixWorld).invert();
      for(let i=0; i<bones.length; i++) matrices[i].multiplyMatrices(inverse,bones[i].matrixWorld).multiply(boneInverses[i]);
    } else if (!person.ground) {
      animate('Jump_Loop',person.phase);
    } else {
      const g=person.speed<.1?-1:gaitAt(person.speed),n=Math.floor(g);
      animate(n<0?'AM_Idle':locomotion[n],person.phase);
      if(n<0){
        animate('Idle',person.phase,.26);
        if(casual&&!person.local)relaxed.balance(person,t);
      }
      const weight=(g-n)*T.MathUtils.smoothstep(person.speed,.1,.2);
      if(weight)changeGait(locomotion[n+1],person.phase,weight);
    }
    if(casual)relaxed.stance(person,t);
    if(!person.routine && !person.sport && !person.team && !person.meal && !person.keeper && !person.bike && !person.emote &&
      !person.seatFirst && (person.seat || !person.local))glance(person,t);
    if (person.cover) {
      const p=pair[1];
      reach(p.arm,p.fore,p.hand,goal.set(-0.249,1.179,0.162),bend.set(-0.6,-1,-0.4));
      aim(p.hand,p.knuckle,0.21,0.11,1);
      aim(p.knuckle,p.finger,0.84,-0.2,0.26);
    }
    if (person.sport) onCourt(person);
    if (person.emote && (!person.bike || person.emote==='wave') &&
      (!person.seat || (person.emote!=='sit'&&person.emote!=='dance'))) perform(person,t);
    if(person.tripod){
      spin(index.neck_01,turn.setFromAxisAngle(up,person.tripod.turn));
      spin(index.Head,turn.setFromAxisAngle(front,person.tripod.tip));
    }
    if(person.local&&!person.team)care(person);
    let offset=row*rowSize;
    for(const mat of matrices) {
      mat.toArray(buffer,offset);
      offset+=16;
    }
    arms.write(buffer,row*rowSize);
  }
  // A switch between a running clip and a planted pose can be most of a
  // stride. Rotate the joints along their shortest arcs and rebuild the
  // chain from the pelvis out, keeping each bone at its original length.
  // Linear matrix interpolation would squash the knees and wrists.
  const from=m(),to=m(),qa=new T.Quaternion(),qb=new T.Quaternion();
  function blendJoints(previous,progress,buffer,offset){
    for(let i=0;i<bones.length;i++){
      const posed=matrices[i],base=bind[i],parent=parents[i];
      from.fromArray(previous,i*16);
      if(buffer)to.fromArray(buffer,offset+i*16);
      else to.copy(posed);
      qa.setFromRotationMatrix(from).normalize();
      qb.setFromRotationMatrix(to).normalize();
      posed.makeRotationFromQuaternion(qa.slerp(qb,progress));
      if(parent===undefined||i===index.pelvis){
        pivot.copy(base).applyMatrix4(from).lerp(next.copy(base).applyMatrix4(to),progress);
      }else pivot.copy(base).applyMatrix4(matrices[parent]);
      posed.setPosition(pivot.sub(next.copy(base).applyMatrix4(posed)));
      if(buffer)posed.toArray(buffer,offset+i*16);
    }
  }
  function blendPose(previous,buffer,row,progress){
    const offset=row*rowSize;
    blendJoints(previous,progress,buffer,offset);
    arms.write(buffer,offset);
  }
  // Interpolating a walk and a jog as matrices can shorten a shin by
  // eight centimetres. Keep rigid body segments and solve the feet back
  // onto the distance-weighted contacts. Only mixed gaits pay for this.
  const outgoing=new Float32Array(sampleSize);
  const groundAt=j=>bind[j].clone().setY(0);
  const soles=pair.map(p=>({
    at:v(),pin:v(),heading:new T.Quaternion(),height:0,plant:0,
    heel:groundAt(p.foot).add(v(0,0,-heelOffset)),ball:groundAt(p.toes),tip:groundAt(p.tip)
  }));
  function clearance(shoe,p) {
    const foot=matrices[p.foot],toe=matrices[p.toes];
    return Math.min(a.copy(shoe.heel).applyMatrix4(foot).y,a.copy(shoe.ball).applyMatrix4(toe).y,
      a.copy(shoe.tip).applyMatrix4(toe).y);
  }
  function changeGait(nextClip,phase,weight){
    for(let j=0;j<matrices.length;j++)matrices[j].toArray(outgoing,16*j);
    for(let i=0;i<2;i++){
      const p=pair[i],shoe=soles[i];
      shoe.height=clearance(shoe,p);
      shoe.pin.copy(shoe.ball).applyMatrix4(matrices[p.toes]);
    }
    animate(nextClip,phase);
    for(let i=0;i<2;i++){
      const p=pair[i],shoe=soles[i];
      shoe.at.copy(bind[p.foot]).applyMatrix4(from.fromArray(outgoing,16*p.foot)).lerp(world(p.foot,a),weight);
      shoe.height=lerp(shoe.height,clearance(shoe,p),weight);
      a.copy(shoe.ball).applyMatrix4(matrices[p.toes]);
      shoe.plant=1-T.MathUtils.smoothstep(Math.max(a.y,shoe.pin.y),0,.01);
      shoe.pin.lerp(a,weight);
    }
    blendJoints(outgoing,weight);
    for(let i=0;i<2;i++){
      const p=pair[i],shoe=soles[i];
      shoe.heading.setFromRotationMatrix(matrices[p.foot]);
      // Contact height is non-linear through a rolling heel. Preserve
      // the lower envelope before correcting the blended ankle.
      // If both take the load on the ball, use that shared point instead
      // of averaging the ankle arcs. Release it gently as the toe rises.
      world(p.foot,b);
      if(shoe.plant>0){
        a.copy(shoe.ball).applyMatrix4(matrices[p.toes]);
        shoe.at.x=lerp(shoe.at.x,b.x+shoe.pin.x-a.x,shoe.plant);
        shoe.at.z=lerp(shoe.at.z,b.z+shoe.pin.z-a.z,shoe.plant);
      }
      shoe.at.y=b.y+shoe.height-clearance(shoe,p);
      // Keep the incoming hinge plane all the way to either end of the
      // blend. A generic knee pole would pop when the blend switches off.
      world(p.shin,bend).sub(world(p.thigh,a));
      reach(p.thigh,p.shin,p.foot,shoe.at,bend);
      qa.setFromRotationMatrix(matrices[p.foot]).invert();
      spin(p.foot,shoe.heading.multiply(qa));
    }
  }
  return {write,blendPose,workoutEye,heldBall,index,rowSize,width:4*arms.count,fitDigits:arms.fitDigits};
}
