// One-shot poses layered over the current stride, seat or standing pose.
// All timing is relative to the room gesture's start, including late frames.
import {MathUtils,Matrix4,Quaternion,Vector3} from 'three';

const {sin,cos,PI}=Math, smooth=MathUtils.smoothstep;
const V=(...v)=>new Vector3(...v);
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);

export function createGestures({index:J,pair,world,move,spin,aim,matrices}){
  const [left,right]=pair;
  const turn=new Quaternion(),start=new Quaternion(),end=new Quaternion();
  const basis=new Matrix4();
  const neutral=new Quaternion().setFromRotationMatrix(basis.makeBasis(Z,Y,V(-1,0,0)));
  const offset=V(),chest=V(),wrist=V(),pole=V(),toe=V(),a=V(),b=V();
  const direction=V(),across=V(),normal=V(),target=V();
  const origin=V(),hinge=V(),axis=V(),line=V();
  const digits=['l','r'].map(side=>['index','middle','ring','pinky','thumb'].map(name=>
    ['01','02','03','04_leaf'].map(n=>J[name+'_'+n+'_'+side])));
  let weight,stance,restTwist;
  const tilt=(joint,axis,angle)=>spin(joint,turn.setFromAxisAngle(axis,angle*weight));

  // The walker's terrain solver and interpolated clips can differ slightly
  // from bind length. Solve at the current lengths so a planted shoe stays
  // exactly in place, easing the elbow pole out of the current arm swing.
  function bend(root,mid,tip,goal,bias){
    world(root,origin);
    world(mid,hinge).sub(origin);
    world(tip,line).sub(origin);
    const upper=hinge.length(),lower=line.distanceTo(hinge);
    const d=MathUtils.clamp(axis.subVectors(goal,origin).length(),Math.abs(upper-lower)+.0001,upper+lower-.0001);
    const along=(upper*upper+d*d-lower*lower)/(2*d);
    axis.normalize();
    line.normalize();
    hinge.projectOnPlane(line).normalize().applyQuaternion(turn.setFromUnitVectors(line,axis));
    pole.projectOnPlane(axis).normalize();
    hinge.lerp(pole,bias).normalize().multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(axis,along);
    aim(root,mid,hinge.x,hinge.y,hinge.z);
    line.subVectors(goal,world(mid,origin));
    aim(mid,tip,line.x,line.y,line.z);
  }
  // Let the knees take a small weight transfer on the spot. Preserve the
  // live foot anchors and toe pitch, even when standing on a sloping path.
  function shift(x,y,z){
    if(!stance)return;
    offset.set(x,y,z).multiplyScalar(stance*weight);
    for(const p of pair){
      world(p.foot,target);
      world(p.toes,toe).sub(target);
      pole.set(.17*p.sign,0,1);
      bend(p.thigh,p.shin,p.foot,target.sub(offset),.22*weight*stance);
      aim(p.foot,p.toes,toe.x,toe.y,toe.z);
    }
    move(offset.x,offset.y,offset.z);
  }
  function body(lean,yaw,bank,nod,look,roll){
    tilt(J.spine_01,X,lean);
    tilt(J.spine_02,Y,yaw);
    tilt(J.spine_02,Z,bank);
    tilt(J.neck_01,X,nod*.42);
    tilt(J.Head,X,nod*.58);
    tilt(J.Head,Y,look);
    tilt(J.Head,Z,roll);
    world(J.spine_03,chest);
  }
  function handFrame(p,out){
    world(p.knuckle,a).sub(world(p.hand,target)).normalize();
    world(p.pointer,b).sub(world(p.little,target));
    b.addScaledVector(a,-a.dot(b)).normalize();
    return out.setFromRotationMatrix(basis.makeBasis(a,b,target.crossVectors(a,b)));
  }
  function forearmTwist(p,d,thumb){
    world(p.hand,pole).sub(world(p.fore,target)).normalize();
    const side=line.copy(Z).transformDirection(matrices[p.fore]);
    const aim=axis.copy(thumb).applyQuaternion(turn.setFromUnitVectors(d,pole));
    return Math.atan2(pole.dot(target.crossVectors(side,aim)),side.dot(aim));
  }
  // An arc out from the hip gives the elbow room to unfold without
  // crossing the ribs on the way to/from a two-handed or overhead pose.
  function arm(p,x,y,z,width=.09){
    handFrame(p,start);
    restTwist=forearmTwist(p,a,b);
    const arc=4*weight*(1-weight);
    b.set(p.sign*.263,-.358,.058).add(chest);
    wrist.lerp(world(p.hand,a).lerp(b,smooth(weight,0,.53)),1-weight);
    wrist.x+=p.sign*width*arc;
    wrist.z+=.15*arc;
    pole.set(.38*p.sign,-.34,-1).lerp(b.set(x,y,z),smooth(weight,.16,.72));
    bend(p.arm,p.fore,p.hand,wrist,smooth(weight,0,.66));
  }
  // Specify a direction along the fingers and a palm facing. The roll
  // around the wrist matters most for the greeting, V and high five.
  function hand(p,x,y,z,nx,ny,nz,spread,curl,peace=false){
    const w=smooth(weight,.08,.93);
    direction.set(x,y,z).normalize();
    across.crossVectors(normal.set(nx,ny,nz),direction).normalize().multiplyScalar(p.sign);
    // Ease through a thumb-up wrist so even the down-to-up turn is
    // unambiguous. Carry the twist up the forearm to avoid a pinched wrist.
    end.setFromRotationMatrix(basis.makeBasis(direction,across,normal.crossVectors(direction,across)));
    start.slerp(neutral,w).slerp(turn.copy(neutral).slerp(end,w),w);
    direction.copy(X).applyQuaternion(start);
    across.copy(Y).applyQuaternion(start);
    const roll=forearmTwist(p,direction,across)-(1-w)*restTwist;
    spin(p.fore,turn.setFromAxisAngle(pole,roll));
    spin(p.hand,start.multiply(handFrame(p,end).invert()));
    normal.crossVectors(direction,across).multiplyScalar(p.sign);
    const fingers=digits[p.sign>0?0:1];
    for(let i=0;i<5;i++){
      const finger=fingers[i];
      const fan=peace?(i===0?.27:i===1?-.29:0):(1.42-i)*spread;
      const bend=peace?(i<2?.048:3.64):curl*(1+.054*i);
      for(let k=0;k<3;k++){
        if(i===4){
          // Tuck the thumb across the ring and little fingers for a V.
          target.copy(direction).multiplyScalar(peace?.76-.32*k:1)
            .addScaledVector(across,peace?-.29-.48*k:.21+spread*2.7-.11*k)
            .addScaledVector(normal,peace?.94-.49*k:.07+.14*curl);
        }else{
          const angle=bend*(.36+.32*k);
          target.copy(direction).multiplyScalar(cos(angle)).addScaledVector(normal,sin(angle)).addScaledVector(across,fan);
        }
        aim(finger[k],finger[k+1],target.x,target.y,target.z,w);
      }
    }
  }
  function namaste(t){
    // Palms meet before the bow. Lift the chin before releasing them.
    const bow=smooth(t,.54,1.31)*(1-smooth(t,1.84,2.73));
    shift(0,-.018*bow,-.024*bow);
    body(.242*bow,0,0,.244*bow+.038,0,0);
    for(const p of pair){
      const s=p.sign;
      wrist.set(s*.023,-.073-.021*bow,.236+.03*bow).add(chest);
      arm(p,s*.87,-.86,-.21);
      hand(p,-s*.056,1,.082,-s,0,0,.008,.059);
    }
  }
  function highfive(t){
    // Raise an open palm, then offer it on the centre line. Two friends
    // facing each other about a metre apart can meet without a shared clock.
    const tap=smooth(t,.54,.92)*(1-smooth(t,2.32,2.74));
    const bounce=sin(PI*smooth(t,.86,1.19));
    shift(-.029+.027*tap,-.012-.012*bounce,.026*tap);
    body(.096*tap,.235*tap,.045*(1-tap),-.115-.032*bounce,-.19*tap,.044);
    tilt(J.clavicle_r,Z,-.125);
    wrist.set(chest.x-.339,chest.y+.302,chest.z+.239);
    wrist.lerp(a.set(0,chest.y+.389,.488-.026*bounce),tap);
    arm(right,-.9,-.68,-.36,.18);
    hand(right,-.21*(1-tap),1,.062-.084*tap,0,0,1,.168,.087);
  }
  function beckon(t){
    // Three palm-up sweeps. Fingers close slightly ahead of the wrist.
    const cycle=(t-.46)*PI*2/.683;
    const pull=.5-.5*cos(cycle);
    const close=.5-.5*cos(cycle+.53);
    shift(-.021,-.01-.007*pull,.014*(1-pull));
    body(.082-.06*pull,.149,.033,.102*pull,-.133,0);
    wrist.set(-.25+.054*pull,-.066+.171*pull,.525-.208*pull).add(chest);
    arm(right,-.45,-1,-.41);
    hand(right,.048,.18+.817*pull,1-.86*pull,0,1,-.64,.079, .148+2.52*close);
  }
  function peace(t){
    const rock=sin(t*4.3);
    shift(.044,-.016,0);
    body(-.035,.126,.104,-.038,-.119,.118+.027*rock);
    wrist.set(-.226,-.064+.014*rock,.173).add(world(J.Head,a));
    arm(right,-.864,-1,-.288,.153);
    hand(right,-.123+.124*rock,1,.117,0,0,1,.1,0,true);
  }
  function laugh(t){
    // A quick breath in, a burst of laughter, then a smaller afterbeat.
    const breath=smooth(t,.09,.49)*(1-smooth(t,.54,.94));
    const burst=smooth(t,.43,.79)*(1-smooth(t,1.74,2.24));
    const echo=sin(PI*smooth(t,2.24,2.91));
    const pulse=burst*(.7+.3*cos(16.7*t))+.68*echo;
    shift(.032,-.008-.042*pulse,-.026*pulse);
    body(.246*pulse-.11*breath,-.085,-.076,.095*pulse-.181*breath-.083,.082,.05);
    tilt(J.clavicle_r,Z,-.092*pulse);
    tilt(J.clavicle_l,Z,.074*pulse);
    wrist.set(.119,-.21,.189).add(chest);
    arm(left,.822,-1,-.3);
    hand(left,-1,-.122,.11,0,0,-1,.043,.57);
    wrist.set(-.131,1.572,.188).applyMatrix4(matrices[J.Head]);
    arm(right,-.623,-1,-.267);
    hand(right,.885,.551,.081,0,0,-1,.061,.48);
  }
  function stretch(t){
    const side=smooth(t,.89,1.72)-2*smooth(t,2.05,3.57)+smooth(t,3.89,4.71);
    const inhale=sin(PI*smooth(t,.51,4.99));
    shift(.044*side,-.018+.013*inhale,-.012);
    body(-.062*inhale,.061*side,.247*side,-.133*inhale,-.096*side,-.134*side);
    for(const p of pair){
      const s=p.sign;
      tilt(s>0?J.clavicle_l:J.clavicle_r,Z,s*(.214+.056*inhale));
      wrist.set(s*.026-.118*side,.488+.025*inhale,.086).add(world(p.arm,a));
      arm(p,s,0,-.375,.438);
      hand(p,-.146*side+.126*s,1,.122,-.481*s,0,1,.113,.237);
    }
  }
  const moves={namaste,highfive,beckon,peace,laugh,stretch};
  return (person,g,age)=>{
    const play=moves[g.id];
    if(!play)return false;
    if(person.sport||person.team||person.keeper||person.meal||age<=0)return true;
    const overhead=play===stretch;
    weight=smooth(age,0,overhead?.98:.51)*(1-smooth(age,g.seconds-(overhead?.98:.57),g.seconds));
    stance=person.seat||!person.ground?0:1-smooth(person.speed??0,.023,.37);
    play(age);
    return true;
  };
}
