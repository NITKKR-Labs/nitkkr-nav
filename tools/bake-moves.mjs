// Fit motion to this game's actual pivots and trainers. All source motion and
// the intermediate pose table stay in local caches. Vite embeds only the
// sampled joint channels inside the playable game.
import {Vector3 as V,Quaternion as Q,MathUtils,AnimationMixer,LoopOnce} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mkdir,writeFile,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sourceClip,cache} from './move-sources.mjs';
import {STEPS,chain,frames,rate,channels} from '../src/social/steps.js';
import {campusSkeleton} from '../src/figure/man.js';
import {studentGeometry,PART} from '../src/social/outfit.js';
import {createArmFrames} from '../src/social/arm-frames.js';

const {clamp,smoothstep}=MathUtils;
const sides=['l','r'],side=s=>s==='l'?'Left':'Right',sign=s=>s==='l'?1:-1;
const source=['Hips','Spine','Spine1','Spine2','Neck','Head',
  ...sides.flatMap(s=>['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'].map(k=>side(s)+k))];
const rig=campusSkeleton(),bones=rig.skeleton.bones;
const index=Object.fromEntries(bones.map((b,i)=>[b.name,i]));
const bind=Object.fromEntries(bones.map(b=>[b.name,b.getWorldPosition(new V())]));
const parent=Object.fromEntries(bones.map(b=>[b.name,b.parent.name]));
const child=(b)=>rig.bones[b].position;
const sub=(a,b)=>a.clone().sub(b);
const rotated=(v,q)=>v.clone().applyQuaternion(q);
const pivot=new V().lerpVectors(child('thigh_l'),child('thigh_r'),.5);
const upper=child('calf_l').length(),lower=child('foot_l').length();
const L=upper+lower;
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const to=(v,u,q)=>new Q().setFromUnitVectors(rotated(v,q).normalize(),u.normalize()).multiply(q);
const turn=(angle)=>new Q().setFromAxisAngle(Y,angle);
const mix=(a,b,t)=>a+(b-a)*t;
const avg=(a,f)=>a.reduce((n,p)=>n+f(p),0)/a.length;
const byId=Object.fromEntries(chain.map((name,i)=>[name,source[i]]));

// All vertices along the bottom rail, including the curved toe caps. Store
// the skinned contributions in ankle space once, not once per sample.
function trainers(){
  createArmFrames(index,bones.map(b=>bind[b.name]),[]);
  const geom=studentGeometry(rig,index,true);
  const {position,aPart,aJoints,aWeights}=geom.attributes;
  const pads={l:[],r:[]};
  for(let i=0;i<position.count;i++){
    const p=new V().fromBufferAttribute(position,i);
    if(p.y>.0135||![PART.SHOE,PART.TRIM].includes(aPart.getX(i)))continue;
    const s=p.x<0?'r':'l',foot='foot_'+s,ball='ball_'+s;
    const a=new V(),b=new V();
    for(let j=0;j<4;j++){
      const w=aWeights.getComponent(i,j);
      if(!w)continue;
      const k=bones[aJoints.getComponent(i,j)].name;
      if(k===foot)a.addScaledVector(sub(p,bind[foot]),w);
      else if(k===ball){a.addScaledVector(child(ball),w);b.addScaledVector(sub(p,bind[ball]),w);}
      else throw Error('Unexpected trainer joint '+k);
    }
    pads[s].push([a,b]);
  }
  geom.dispose();
  return pads;
}
const pads=trainers();
function height(s,rot){
  const a=rot['foot_'+s],b=rot['ball_'+s];
  const v=new V();
  let low=1;
  for(const [p,q] of pads[s])low=Math.min(low,v.copy(p).applyQuaternion(a).y+v.copy(q).applyQuaternion(b).y);
  return -low;
}
function sample(scene,clip,first){
  scene.updateMatrixWorld(true);
  const nodes={};
  scene.traverse(b=>nodes[b.name.replace(/^mixamorig:?/,'')]=b);
  const pos=name=>nodes[name].getWorldPosition(new V());
  const rotation=name=>nodes[name].getWorldQuaternion(new Q());
  const rest=Object.fromEntries(source.map(name=>[name,rotation(name).invert()]));
  const ankle=pos('LeftFoot'),toe=pos('LeftToeBase'),tip=pos('LeftToe_End');
  const heelOff=new V(0,-ankle.y,-.066),toeOff=new V(0,-toe.y,0),tipOff=new V(0,-tip.y,0);
  const length=pos('LeftUpLeg').distanceTo(pos('LeftLeg'))+pos('LeftLeg').distanceTo(ankle);
  const factor=L/length;
  const width=bind.thigh_l.x-pos('LeftUpLeg').x*factor;
  const player=new AnimationMixer(scene),action=player.clipAction(clip);
  action.setLoop(LoopOnce,1).play();action.clampWhenFinished=true;
  const count=Math.round(clip.duration*rate);
  const list=[];
  for(let frame=0;frame<frames;frame++){
    player.setTime(((frame+first)%count)/rate);
    scene.updateMatrixWorld(true);
    const rotations=Object.fromEntries(chain.map(k=>[k,rotation(byId[k]).multiply(rest[byId[k]])]));
    const pelvis=pos('LeftUpLeg').lerp(pos('RightUpLeg'),.5);
    const samples={};
    for(const s of sides){
      const id=side(s),foot=pos(id+'Foot'),ball=pos(id+'ToeBase'),end=pos(id+'Toe_End');
      const shoe=rotations['foot_'+s],front=rotations['ball_'+s];
      // The reference toe helper sometimes rolls by a quarter turn in one
      // sample. The rubber forefoot only flexes around its transverse axis.
      const endDir=rotated(Z,shoe.clone().invert().multiply(front));
      front.copy(shoe).multiply(new Q().setFromAxisAngle(X,clamp(Math.atan2(-endDir.y,endDir.z),-1.21,.13)));
      // Sample the spin on the weight-bearing contact. A heel rock should
      // carry the ankle in an arc, not push the sole into the floor.
      const heel=foot.clone().add(rotated(heelOff,shoe));
      const base=ball.clone().add(rotated(toeOff,front)),out=end.clone().add(rotated(tipOff,front));
      const floor=Math.min(heel.y,base.y,out.y);
      const lift=height(s,rotations);
      const y=lift+Math.max(0,floor-.006)*factor*smoothstep(floor,.006,.026);
      const toeLoad=1-smoothstep(base.y-heel.y,-.022,.018);
      const frontLoad=1-smoothstep(out.y-base.y,-.014,.015);
      const footPivot=new V(0,-.09246,-.0725).applyQuaternion(shoe);
      const ballPivot=rotated(child('ball_'+s),shoe).add(rotated(new V(0,-.02623,0),front));
      const tipPivot=ballPivot.clone().add(rotated(new V(0,0,.073),front));
      const from=heel.lerp(base.lerp(out,frontLoad),toeLoad);
      const offset=footPivot.lerp(ballPivot.lerp(tipPivot,frontLoad),toeLoad);
      const target=from.multiplyScalar(factor).sub(offset).lerp(foot.clone().multiplyScalar(factor),.72).setY(y);
      target.x+=sign(s)*width;
      const pole=sub(pos(id+'Leg'),pos(id+'UpLeg'));
      const knuckle=pos(id+'HandMiddle1'),finger=pos(id+'HandMiddle2'),last=pos(id+'HandMiddle3');
      const grip=smoothstep(sub(finger,knuckle).angleTo(sub(last,finger)),.08,1.47);
      samples[s]={target,pole,grip,lift};
    }
    const centre=pelvis.multiplyScalar(factor);
    centre.y+=bind.foot_l.y-ankle.y*factor;
    list.push({rotations,centre,...samples});
  }
  player.uncacheRoot(scene);
  return list;
}

function filter(list){
  // Preserve the timing of sharp accents with a centred filter. Smooth
  // isolated one-frame reversals more strongly than sustained movement.
  for(const name of chain){
    const poses=list.map(k=>k.rotations[name]);
    for(let pass=0;pass<2;pass++){
      const before=poses.slice();
      for(let i=1;i<poses.length-1;i++){
        const mid=before[i-1].clone().slerp(before[i+1],.5);
        const error=mid.angleTo(before[i]);
        const amount=.22+.49*smoothstep(error,.024,.26);
        poses[i]=before[i].clone().slerp(mid,amount);
      }
    }
    for(let i=0;i<list.length;i++)list[i].rotations[name]=poses[i];
  }
  for(const s of sides){
    const targets=list.map(k=>k[s].target.clone().setY(k[s].target.y-k[s].lift));
    for(let i=0;i<list.length;i++){
      const f=list[i],ref=f[s];
      const mid=targets[Math.max(0,i-1)].clone().lerp(targets[Math.min(i+1,list.length-1)],.5);
      ref.lift=height(s,f.rotations);
      ref.target.copy(targets[i]).lerp(mid,.42);
      ref.target.y+=ref.lift;
    }
  }
}

// Suppress small capture drift on the supporting foot, but keep the slides
// and fast pivots. Only a slowly moving patch which is actually loaded sticks.
function anchors(list,s){
  const feet=list.map(f=>f[s]);
  let start=-1;
  function release(end){
    if(start>=0&&end-start>=4){
      const held=feet.slice(start,end);
      const x=avg(held,p=>p.target.x),z=avg(held,p=>p.target.z);
      for(let i=start;i<end;i++){
        const f=feet[i],w=smoothstep(Math.min(i-start+1,end-i),0,3);
        f.target.x=mix(f.target.x,x,w);f.target.z=mix(f.target.z,z,w);
      }
    }
    start=-1;
  }
  for(let i=0;i<feet.length;i++){
    const f=feet[i],p=f.target;
    if(p.y-f.lift>.007||p.y>.113){release(i);continue;}
    if(start>=0){
      const last=feet[i-1].target,first=feet[start].target;
      if(Math.hypot(p.x-last.x,p.z-last.z)>.0055||Math.hypot(p.x-first.x,p.z-first.z)>.028)release(i);
    }
    if(start<0)start=i;
  }
  release(feet.length);
}
function fit(list){
  const facing=turn(-Math.atan2(avg(list,k=>rotated(Z,k.rotations.spine_03).x),avg(list,k=>rotated(Z,k.rotations.spine_03).z)));
  const center=new V(avg(list,k=>k.centre.x),0,avg(list,k=>k.centre.z));
  for(const s of sides)anchors(list,s);
  for(const f of list){
    const rot=f.rotations;
    for(const key of chain)rot[key].premultiply(facing);
    f.root=f.centre.sub(center).applyQuaternion(facing).sub(rotated(pivot,rot.pelvis));
    for(const s of sides){
      const leg=f[s],q=rot.pelvis;
      const goal=leg.target.sub(center).applyQuaternion(facing);
      leg.pole.applyQuaternion(facing);
      const from=f.root.clone().add(rotated(child('thigh_'+s),q));
      const dx=goal.x-from.x,dz=goal.z-from.z;
      const reach=Math.sqrt(Math.max(0,(L-.00175)**2-dx*dx-dz*dz));
      // A tilted pelvis has two different reach limits. Both knees must
      // keep a little flexion even on the longest step.
      f.root.y-=Math.max(0,from.y-goal.y-reach);
    }
  }
  const heights=list.map(f=>f.root.y);
  for(let i=0;i<list.length;i++){
    const f=list[i],rot=f.rotations;
    const height=k=>heights[clamp(i+k,0,list.length-1)];
    f.root.y=Math.min(f.root.y,(height(-2)+3*height(-1)+6*height(0)+3*height(1)+height(2))/14);
    for(const s of sides){
      const thigh='thigh_'+s,shin='calf_'+s,foot='foot_'+s;
      const h=rotated(child(thigh),rot.pelvis).add(f.root);
      const goal=sub(f[s].target,h),len=goal.length(),dir=goal.clone().normalize();
      const along=(len*len+upper*upper-lower*lower)/(2*len);
      const perpendicular=Math.sqrt(Math.max(0,upper*upper-along*along));
      const hint=f[s].pole.projectOnPlane(dir);
      const forward=rotated(Z,rot[thigh]).projectOnPlane(dir).normalize();
      if(hint.dot(forward)<0)hint.negate();
      const across=forward.lerp(hint.clone().normalize(),smoothstep(hint.length(),.024,.094)).normalize();
      const knee=dir.multiplyScalar(along).addScaledVector(across,perpendicular);
      rot[thigh]=to(child(shin),knee.clone(),rot[thigh]);
      rot[shin]=to(child(foot),goal.sub(knee),rot[shin]);
      // Distribute axial roll over the forearm, cap wrist bend separately.
      const hand='hand_'+s,fore=rot['lowerarm_'+s];
      const local=fore.clone().invert().multiply(rot[hand]).normalize();
      const twist=new Q(local.x,0,0,local.w).normalize();
      const bend=local.multiply(twist.clone().invert());
      const cap=(q,angle)=>new Q().rotateTowards(q,angle);
      rot[hand]=fore.clone().multiply(cap(bend,.91)).multiply(cap(twist,1.53));
    }
  }
}
function pack(list,table,offset){
  const prev=new Map();
  for(const f of list){
    let col=offset;
    const put=(v,m)=>{
      if(!Number.isFinite(v)||Math.abs(v*m)>32767.5)throw new Error('Pose value out of range: '+v);
      table[col++]=Math.round(v*m);
    };
    for(const x of f.root.toArray())put(x,10000);
    for(const s of sides)put(f[s].grip,4096);
    for(const key of chain){
      const base=f.rotations[parent[key]];
      const q=(base?base.clone().invert():new Q()).multiply(f.rotations[key]).normalize();
      // Keep signs continuous for fast normalized interpolation. Temporal
      // differences also compress much better than absolute components.
      if(prev.has(key)&&q.dot(prev.get(key))<0)q.set(-q.x,-q.y,-q.z,-q.w);
      prev.set(key,q);
      for(const x of q.toArray())put(x,16384);
    }
    if(col!==offset+channels)throw Error('Mismatched pose width');
    offset=col;
  }
}
export async function bake(){
  const table=new Int16Array(STEPS.length*frames*channels);
  for(const {id,slot} of STEPS){
    const {first,bytes}=await sourceClip(id);
    const {animations:[clip],scene}=await new GLTFLoader().parseAsync(bytes,'');
    const list=sample(scene,clip,first);
    filter(list);fit(list);pack(list,table,slot*frames*channels);
    console.log('Fitted '+id+' · '+list.length+' poses');
  }
  // Channel-major, first differences, separate the low and high bytes.
  const blob=Buffer.alloc(table.byteLength);
  for(let c=0;c<channels;c++){
    let old=0;
    for(let i=0;i<frames*STEPS.length;i++){
      const value=table[i*channels+c],d=value-old,k=c*frames*STEPS.length+i;
      blob[k]=d&255;blob[k+table.length]=(d>>8)&255;old=value;
    }
  }
  await mkdir(dirname(cache),{recursive:true});
  const tmp=cache+'.'+process.pid;
  await writeFile(tmp,blob);await rename(tmp,cache);
  return blob;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await bake();
