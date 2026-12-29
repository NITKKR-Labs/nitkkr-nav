import {Matrix4,Quaternion,Vector3,MathUtils} from 'three';

const up=new Vector3(0,1,0);
const smooth=(a,b,t)=>MathUtils.smoothstep(t,a,b);
const {sin,cos,atan2}=Math;

// An additive pose in the local student's render palette. The walker
// retains both terrain contacts, including the pitch of a planted shoe.
// The activity belongs to this view and never mutates a room snapshot.
export function animalContact({index,pair,matrices,world,spin,reach,move,loosen}){
  const v=()=>new Vector3();
  const inverse=new Matrix4(),rotation=new Quaternion(),back=new Quaternion();
  const align=new Quaternion(),unit=new Quaternion();
  const crown=v(),normal=v(),hand=v(),target=v(),pole=v(),palm=v(),axis=v(),across=v();
  const shoulder=v(),base=v(),line=v(),other=v(),tilt=v(),towards=v(),along=v();
  const shoes=pair.map(()=>({at:v(),heading:new Quaternion()}));
  let amount=0,side=1,toss=false;
  function orient(q,joint,w){
    back.setFromRotationMatrix(matrices[joint]).normalize().invert();
    q.multiply(back);
    if(w<1)q.slerp(unit,1-w);
    spin(joint,q);
  }
  function wrist(p,forward,spread,w){
    world(p.hand,hand);
    axis.copy(forward).normalize();
    line.subVectors(world(p.knuckle,line),hand).normalize();
    rotation.setFromUnitVectors(line,axis);
    world(p.pointer,line).sub(world(p.little,other)).applyQuaternion(rotation);
    line.addScaledVector(axis,-line.dot(axis)).normalize();
    spread.addScaledVector(axis,-spread.dot(axis)).normalize();
    const angle=atan2(axis.dot(other.crossVectors(line,spread)),line.dot(spread));
    rotation.premultiply(align.setFromAxisAngle(axis,angle)).slerp(unit,1-w);
    spin(p.hand,rotation);
  }
  return function contact(person){
    person.bend=0;
    const cue=person.contact;
    if(!cue||cue.idle>=.286||!person.ground||person.speed>2.41){amount=0;return;}
    if(cue.active){
      const t=cue.age;
      inverse.copy(cue.frame).invert();
      crown.copy(cue.crown).applyMatrix4(inverse);
      normal.copy(cue.normal).transformDirection(inverse);
      if(amount<.03||t<.148)side=crown.x<0?-1:1;
      toss=cue.feed;
      amount=smooth(.015,.624,t)*(1-smooth(1.412,2.038,t));
    }
    if(!amount)return;
    const raw=atan2(crown.x,crown.z),turn=MathUtils.clamp(raw,-1.29,1.29);
    const w=amount*(1-smooth(0,.286,cue.idle??0))*(1-smooth(.031,2.24,person.speed))*
      (1-smooth(1.41,2.03,Math.abs(raw)))*(1-smooth(.948,1.36,Math.hypot(crown.x,crown.z)));
    if(w<=.0001)return;
    person.bend=w;
    const fx=sin(turn),fz=cos(turn);
    towards.set(fx,0,fz);tilt.set(fz,0,-fx);
    for(let i=0;i<2;i++){
      const q=shoes[i],p=pair[i];
      world(p.foot,q.at);
      q.heading.setFromRotationMatrix(matrices[p.foot]).normalize();
    }
    world(index.pelvis,base);
    const low=toss?.666:MathUtils.clamp(.618+(crown.y-.61)*.686,.503,.697);
    move((.031*side-base.x)*w,(low-base.y)*w,(-.152-base.z)*w);
    const bow=(joint,pitch,yaw)=>{
      spin(joint,rotation.setFromAxisAngle(up,turn*yaw*w));
      spin(joint,rotation.setFromAxisAngle(tilt,pitch*w));
    };
    bow(index.pelvis,.071,.116);
    bow(index.spine_01,.282,.219);
    bow(index.spine_02,.238,.181);
    bow(index.spine_03,.192,.169);
    bow(index.neck_01,-.041,.15);
    bow(index.Head,.027,.112);

    // Derive the wrist from the location of the soft part of the palm.
    // The hand follows the head tangent as the nose rises for a stroke.
    const active=side>0?0:1,arm=pair[active];
    world(arm.arm,shoulder);
    if(toss){
      const lift=smooth(.657,1.170,cue.age);
      target.set(.321*fx+.082*side,.712+.03*lift,.521*fz+.033-.057*lift);
      along.set(fx*.29,-.453,fz+.41).normalize();
    }else{
      along.subVectors(crown,shoulder).normalize().lerp(towards,.147);
      along.addScaledVector(normal,-along.dot(normal)-.135).normalize();
      target.copy(crown).addScaledVector(normal,.019).addScaledVector(along,-.071);
    }
    line.subVectors(target,shoulder);
    const d=line.length();
    if(d>.498){
      line.multiplyScalar(Math.min(.308,d-.498)*w/d);
      move(line.x,line.y,line.z);
    }
    const elbows=smooth(0,.22,w);
    for(let i=0;i<2;i++){
      const q=shoes[i],p=pair[i],s=p.sign;
      reach(p.thigh,p.shin,p.foot,q.at,pole.set(.271*s+.082*fx,0,1));
      orient(q.heading,p.foot,1);
      if(i===active){
        // Approach along an arc so the fingertips clear both ears.
        world(p.hand,hand);hand.lerp(target,w);hand.y+=(cue.reduced?.081:.197)*sin(Math.PI*w);
        reach(p.arm,p.fore,p.hand,hand,pole.set(s*.17,-.816,-.486),elbows);
        wrist(p,along,across.set(-s*along.z,0,s*along.x),w);
        loosen(p,i,.22,toss?.19*w:.87*w);
        if(toss&&cue.active){
          world(p.hand,hand);
          world(p.knuckle,palm).lerp(hand,.325).applyMatrix4(cue.frame);
          palm.y-=.032;
          cue.hold(palm);
        }
      }else{
        world(p.shin,other);
        other.x+=s*.008;other.y+=.172;other.z-=.102;
        world(p.arm,shoulder);
        other.sub(shoulder).clampLength(0,.511).add(shoulder);
        world(p.hand,hand).lerp(other,w);
        reach(p.arm,p.fore,p.hand,hand,pole.set(s*.79,-.34,-.747),elbows);
        wrist(p,line.set(-s*.076,-.88,.399),across.set(-s,0,-.19),w);
        loosen(p,i,.25,.42*w);
      }
    }
  };
}
