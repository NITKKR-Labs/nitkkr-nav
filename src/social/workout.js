// Cyclic, full-body activities in the campus actor's metre-scale local frame.
// Floor at y=0 for floor exercises, bar at y=0 for pullups, water at y=0
// in the pool. The caller places the entire figure at its world anchor.
import * as T from 'three';
import {ballHeight} from './recreation.js';
import {batFrame,bowlerRelease,fielderContact} from './cricket.js';

const {PI,sin,cos}=Math, TAU=2*PI;
const smooth=T.MathUtils.smoothstep;
const V=(...v)=>new T.Vector3(...v);

// Right boot targets. Each key stores cycle time, ankle Y and Z, pitch
// and the derivatives of those three values. A kick passes through the
// ball at speed while a trap arrives above it and gives a little on touch.
const strikeFoot=[
  [0,.096,-.075,.459,0,0,0],
  [.293,.401,-.513,1.322,0,0,0],
  [.5,.161,.0525,.581,.047,4.18,-1.43],
  [.706,.44,.485,.21,0,0,0],
  [.843,.214,.214,.289,-1.8,-2.7,.81],
  [1,.096,-.075,.459,0,0,0],
];
const trapFoot=[
  [0,.096,-.075,.459,0,0,0],
  [.179,.307,.011,.294,1.1,1.132,-.62],
  [.366,.378,.269,.35,-.136,.085,.2],
  [.5,.31405,.25,.461,-.038,-.282,.202],
  [.63,.343,.204,.481,.49,-.42,-.341],
  [.789,.28,.11,.182,-1.61,-1.52,-.16],
  [1,.096,-.075,.459,0,0,0],
];
function playBoot(keys,phase,goal){
  let i=1;
  while(phase>keys[i][0])i++;
  const a=keys[i-1],b=keys[i],dt=b[0]-a[0],u=(phase-a[0])/dt;
  const h=u*u*(3.-2.*u),start=dt*u*(1.-u)*(1.-u),end=-dt*u*u*(1.-u);
  goal.set(-.145,
    a[1]+h*(b[1]-a[1])+start*a[4]+end*b[4],
    a[2]+h*(b[2]-a[2])+start*a[5]+end*b[5]);
  return a[3]+h*(b[3]-a[3])+start*a[6]+end*b[6];
}

// Timed contacts in pitch metres from the bowler's starting position.
// Each row is heel-strike, toe-off, world Z and clearance for the next
// step. Before the front leg braces at release the right foot hops onto
// itself and the opposite knee drives up.
const runUp=[
  [[0,.034,-.069,.181],[.18,.238,1.604,.376],[.562,.689,4.961,.254],[.845,1,6.743,0]],
  [[0,0,-.312,.141],[.067,.13,.716,.196],[.298,.365,2.589,.174],
    [.486,.548,4.113,.252],[.717,.806,5.889,.141],[.964,1,6.5,0]],
];
function deliveryFoot(f,lead,goal){
  const keys=runUp[lead?0:1];
  const travelled=4.842*Math.min(1,f/.6)+1.97*smooth(f,.6,.92);
  let i=0;
  while(i<keys.length-1&&f>keys[i][1])i++;
  const k=keys[i];
  let y=.098,z=k[2],roll=0;
  if(i&&f<k[0]){
    const back=keys[i-1];
    const t=(f-back[1])/(k[0]-back[1]);
    const lift=sin(PI*t),fall=cos(PI*t);
    const air=back[3]*lift*(1.+.237*fall);
    const advance=smooth(t,0,1);
    y+=air;
    z=back[2]+(z-back[2])*advance;
    roll=lift*(.212+.646*fall);
  }
  goal.set(lead?.124:-.121,y,z-travelled);
  return roll;
}

// Wrist and elbow-pole curves are relative to each shoulder. The entry,
// underwater catch, push past the hip and high-elbow recovery each span
// several keys. The other hand follows the same path half a cycle later.
const stroke=[
  [ .016,-.018, .519, .24, .52, .18],
  [ .016,-.072, .516, .46, .77, .14],
  [ .042,-.218, .429, .63, .86, .19],
  [ .061,-.348, .271, .79, .93, .32],
  [-.034,-.413, .074, .95, .68, .45],
  [-.071,-.387,-.124, .99, .38, .47],
  [-.027,-.289,-.337, .97, .28, .00],
  [ .015,-.162,-.482, .78, .68,-.32],
  [ .028,-.041,-.526, .45, .95,-.34],
  [ .067, .021,-.453, .42, .96,-.42],
  [ .154, .048,-.304, .41, .96,-.37],
  [ .233, .056,-.114, .43, .97,-.36],
  [ .255, .067, .096, .47, .95,-.31],
  [ .196, .091, .275, .44, .95,-.22],
  [ .099, .095, .437, .35, .98,-.16],
  [ .037, .045, .507, .21, .78, .15],
];
const spline=(a,b,c,d,f)=>b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
function sweep(phase,hand,pole){
  const q=phase*stroke.length,i=Math.floor(q),f=q-i;
  const a=stroke[(i+15)%16],b=stroke[i%16],c=stroke[(i+1)%16],d=stroke[(i+2)%16];
  for(let j=0;j<6;j++){
    const value=spline(a[j],b[j],c[j],d[j],f);
    if(j<3)hand.setComponent(j,value);
    else pole.setComponent(j-3,value);
  }
}

export function createWorkout({index:J,pair,matrices,animate,move,world,spin,reach,aim}){
  const X=V(1,0,0), Y=V(0,1,0), Z=V(0,0,1);
  const turn=new T.Quaternion(),hip=V(),target=V(),pole=V(),origin=V(),axis=V(),u=V(),v=V(),w=V();
  const tilt=(joint,axis,radians)=>spin(joint,turn.setFromAxisAngle(axis,radians));
  const place=(y,z)=>{
    world(J.pelvis,hip);
    move(-hip.x,y-hip.y,z-hip.z);
  };
  function pointHand(p,x,y,z,across,vertical,depth){
    // Align the knuckles across the bar or scull with an open palm.
    aim(p.hand,p.knuckle,x,y,z);
    axis.set(x,y,z).normalize();
    world(p.pointer,u).sub(world(p.little,v));
    u.addScaledVector(axis,-u.dot(axis)).normalize();
    w.set(across,vertical,depth);
    w.addScaledVector(axis,-w.dot(axis)).normalize();
    const a=Math.atan2(axis.dot(v.crossVectors(u,w)),u.dot(w));
    tilt(p.hand,axis,a);
  }

  function squats(phase){
    const t=phase*TAU;
    const bend=.5-.5*cos(t);
    // Shift the pelvis back as both knees flex. A small chest lift just
    // before the ascent keeps the spine ahead of the hips on the way up.
    const back=.615*bend-.042*sin(t)*bend;
    const y=.978-.449*bend;
    place(y,-.043-.231*bend);
    tilt(J.spine_01,X,back*.76);
    tilt(J.spine_02,X,back*.24);
    tilt(J.neck_01,X,-back*.48);
    tilt(J.Head,X,-back*.284);
    for(const p of pair){
      const s=p.sign;
      reach(p.thigh,p.shin,p.foot,target.set(s*.201,.105,.02),pole.set(s*.24,0,1));
      aim(p.foot,p.toes,s*.245,-.482,1);
      // Arms rise ahead of the descent and level at full depth.
      const lift=smooth(bend,0,.815);
      reach(p.arm,p.fore,p.hand,target.set(s*(.214-.103*lift),y+.055+.403*lift,.148+.341*lift),
        pole.set(s*.494,-1,-.29));
      pointHand(p,-s*.18,-.84+.958*lift,.34+.614*lift,0,.81,1.-lift);
    }
  }
  function lunge(phase,lead){
    // Plant the advancing heel before lowering the hips. The rear ankle
    // pivots around the planted ball of the foot, then rolls back on exit.
    const f=1.-Math.abs(phase*2-1);
    const stride=smooth(f,.054,.641),depth=smooth(f,.476,.963);
    const flight=Math.sin(PI*stride);
    const shift=smooth(f,.079,.769);
    const roll=.379*shift+.478*depth;
    const y=.969-.145*stride-.298*depth;
    place(y,-.052+.284*stride+.084*depth);
    const lean=.12*shift+.094*depth;
    tilt(J.spine_01,X,lean);
    tilt(J.spine_02,Y,-lead*.162*shift);
    tilt(J.neck_01,X,-lean*.64);
    tilt(J.Head,Y,lead*.139*shift);
    for(const p of pair){
      const s=p.sign,front=s===lead;
      const ankleY=front?.096+.114*flight:.03+.066*cos(roll)+.132*sin(roll);
      const ankleZ=front?-.043+.862*stride:.089-.132*cos(roll)+.066*sin(roll);
      reach(p.thigh,p.shin,p.foot,target.set(.125*s,ankleY,ankleZ),pole.set(.05*s,0,1));
      const angle=.464+(front?-.153*flight:roll);
      aim(p.foot,p.toes,.023*s,-sin(angle),cos(angle));
      if(!front)tilt(p.toes,X,-roll);
      const swing=shift*(front?-1:1);
      reach(p.arm,p.fore,p.hand,target.set(s*(.244-.062*shift),y+.181+.188*Math.max(0,swing),
        -.021+.292*stride+.084*depth+.307*swing+.089*shift),pole.set(.292*s,-1,-.64));
      // Keep the wrists in line with the counter-swinging forearms even
      // at full extension, with a relaxed, lightly closed hand.
      axis.subVectors(world(p.hand,u),world(p.fore,v)).normalize();
      aim(p.hand,p.knuckle,axis.x-.091*s,axis.y+.048,axis.z);
    }
  }
  // Solve the complete forearm and hand out to the middle knuckle.
  // Shortening the target by the palm before bending the elbow would
  // leave the wrist at a sharp angle whenever the elbow flexes.
  function reachGrip(p,tx,ty,tz){
    const palm=world(p.knuckle,u).distanceTo(world(p.hand,v));
    world(p.arm,origin);
    const upper=world(p.fore,w).distanceTo(origin),lower=w.distanceTo(v)+palm;
    axis.subVectors(target,origin);
    const d=T.MathUtils.clamp(axis.length(),lower-upper+.001,upper+lower-.001);
    axis.normalize();
    pole.addScaledVector(axis,-axis.dot(pole)).normalize();
    const h=(upper*upper+d*d-lower*lower)/(2*d);
    u.copy(axis).multiplyScalar(h).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-h*h)));
    aim(p.arm,p.fore,u.x,u.y,u.z);
    axis.subVectors(target,world(p.fore,u)).normalize();
    aim(p.fore,p.hand,axis.x,axis.y,axis.z);
    pointHand(p,axis.x,axis.y,axis.z,tx,ty,tz);
  }
  function bat(phase,line){
    const blade=batFrame(phase,line);
    // Side-on guard. The front leg steps out as the hands lift, and the
    // shoulders uncoil a fraction after the lead heel has met the pitch.
    const reset=1-smooth(phase,.78,.994);
    const stride=smooth(phase,.158,.438)*reset;
    const downswing=smooth(phase,.299,.638)*reset;
    const follow=smooth(phase,.474,.744)*reset;
    const load=smooth(phase,.039,.263)*(1-smooth(phase,.282,.461));
    const through=smooth(phase,.288,.499)*(1-smooth(phase,.531,.709));
    const y=.868-.042*load-.068*through+.012*follow;
    const z=-.205-.054*load+.086*stride+.033*downswing;
    place(y,z);
    const twist=-.815-.181*load+.869*downswing+.164*follow;
    const lean=.026+.102*through+.096*downswing;
    tilt(J.spine_01,Y,twist*.542);
    tilt(J.spine_02,Y,twist*.458);
    tilt(J.spine_01,X,lean);
    tilt(J.spine_01,Z,.164-.125*downswing);
    tilt(J.neck_01,X,-.421*lean);
    tilt(J.neck_01,Y,-.49*twist);
    tilt(J.Head,Y,-.478*twist-.073*through);
    tilt(J.Head,Z,-.128*(1-downswing));
    tilt(J.Head,X,.187*through-.105*follow);
    for(const p of pair){
      const s=p.sign,front=s>0;
      const flight=sin(PI*stride);
      const roll=.447*downswing;
      reach(p.thigh,p.shin,p.foot,target.set(front?.134:-.169,
        front?.099+.104*flight:.033+.066*cos(roll)+.132*sin(roll),
        front?-.035+.253*stride:-.234-.132*cos(roll)+.066*sin(roll)),
        pole.set(front?-.233+.384*stride:-.606,0,1));
      const angle=.464+(front?-.138*flight:roll);
      aim(p.foot,p.toes,front?-.513+.636*stride:-.556,-sin(angle),cos(angle));
      if(!front)tilt(p.toes,X,-roll);
      // The left glove sits nearest the knob. Use the measured length of
      // each palm to solve the wrist first, then wrap the hand on the grip.
      const along=-.053*s;
      target.set(blade.gripX+along*blade.dx,blade.gripY+along*blade.dy,blade.gripZ+along*blade.dz);
      pole.set(s*.729,-.654,.004+.276*s);
      reachGrip(p,-blade.dx,-blade.dy,-blade.dz);
    }
  }
  const fieldHands=pair.map(p=>{
    const suffix=p.sign>0?'_l':'_r';
    const fingers=['index','middle','ring','pinky'].map(name=>
      ['01','02','03','04_leaf'].map(segment=>J[name+'_'+segment+suffix]));
    return {p,fingers};
  });
  function field(phase,kind){
    const contact=fielderContact(kind);
    const down=kind==='pickup';
    const ready=kind==='ready';
    const rock=ready?.016*sin(phase*TAU):0;
    const extend=ready?0:smooth(phase,.012,.5)*(1-smooth(phase,.5,.984));
    const fold=down?extend:0;
    const brace=kind==='catch'?extend:0;
    const tuck=ready?0:smooth(phase,.513,.719)*(1-smooth(phase,.719,.986));
    const h=.829-.444*fold+.064*brace+rock;
    const lean=.249+1.161*fold-.143*brace;
    place(h,-.162-.022*fold+.064*brace);
    tilt(J.spine_01,X,lean*.64);
    tilt(J.spine_02,X,lean*.36);
    tilt(J.neck_01,X,-lean*.39+.305*fold);
    tilt(J.Head,X,-.241*lean+.439*fold);
    for(const {p,fingers} of fieldHands){
      const s=p.sign;
      reach(p.thigh,p.shin,p.foot,target.set(s*.271,.099,s*.109),
        pole.set(.397*s-.283*fold,0,1));
      aim(p.foot,p.toes,.246*s,-.478,1);
      // Round the shoulders forward as the hands close under a low ball.
      // This keeps the grab inside reach without stretching the arm bones.
      if(down)tilt(s>0?J.clavicle_l:J.clavicle_r,Z,-s*.224*fold);
      const startY=.932+rock,startZ=.347-.012*s;
      const curl=.127*tuck;
      const y=startY+extend*((contact?.y??startY)-startY)+(down?.19:-.04)*tuck;
      const z=startZ+extend*((contact?.z??startZ)-startZ)-curl;
      target.set(s*(.218-.18*extend-.041*tuck),y,z);
      pole.set(s*.83,-.68,-.453);
      reachGrip(p,-s*.084,.913-.79*fold,.264+.63*fold);
      // Offer the open fingers first. Cup the pads around the outside
      // of the ball, turning the tips up on a ground pickup.
      const cup=smooth(extend,.37,.96);
      if(cup>0){
        for(let i=0;i<fingers.length;i++){
          const [base,mid,last,tip]=fingers[i],fan=1.5-i;
          const edge=i===3?fold:0;
          aim(base,mid,s*(.147+.018*fan+.328*edge),.048*fan-.625*fold,1-.241*fold,cup);
          aim(mid,last,-s*(.454-.014*fan-.294*edge),.018*fan-.105*fold,.894,cup);
          aim(last,tip,-s*(.572-.021*fan-.311*edge),-.073+.276*fold,.793,cup);
        }
      }
    }
  }
  const release=bowlerRelease();
  function bowl(phase){
    const reset=1-smooth(phase,.838,.998);
    const bound=smooth(phase,.19,.42)*(1-smooth(phase,.42,.561));
    const stride=smooth(phase,.287,.534)*reset;
    const load=smooth(phase,.033,.373)*(1-smooth(phase,.42,.589));
    const deliver=smooth(phase,.506,.606)*reset;
    const follow=smooth(phase,.599,.824)*reset;
    const releaseLift=smooth(phase,.482,.6)*(1-smooth(phase,.603,.721));
    const run=smooth(phase,0,.043)*(1-smooth(phase,.284,.368));
    const pump=TAU*(phase-.094)/.231;
    const settle=smooth(phase,.427,.49)*(1-smooth(phase,.504,.579));
    const y=.932-.055*load+.142*bound-.094*follow-.016*releaseLift
      -.048*settle-run*(.019+.036*cos(2*pump));
    const z=-.145-.072*load+.156*stride+.039*deliver+.161*follow;
    place(y,z);
    const twist=-.621*load+.521*follow+.167*run*cos(pump);
    const lean=.064-.201*load+.48*follow+.192*run;
    tilt(J.spine_01,Y,twist);
    tilt(J.spine_01,X,lean);
    tilt(J.spine_02,Z,.072*load-.069*releaseLift-.164*follow);
    // Lift the bowling shoulder as the elbow straightens for release.
    tilt(J.clavicle_r,Z,-.137*releaseLift);
    tilt(J.neck_01,Y,-twist*.617);
    tilt(J.Head,Y,-twist*.321);
    tilt(J.Head,X,-lean*.826);
    for(const p of pair){
      const s=p.sign,front=s>0;
      const roll=deliveryFoot(phase,front,target);
      reach(p.thigh,p.shin,p.foot,target,pole.set(.062*s,0,1));
      const angle=.464+roll;
      aim(p.foot,p.toes,.04*s,-sin(angle),cos(angle));
      if(roll>0)tilt(p.toes,X,-roll*.451);
      world(p.arm,origin);
      if(front){
        const rise=smooth(phase,.09,.382)*(1-smooth(phase,.397,.626));
        const a=.183+2.446*rise-.764*follow+.631*run*cos(pump);
        target.set(.11-.259*deliver,-.486*cos(a),.472*sin(a));
        target.lerp(u.set(-.104,-.321+.224*cos(pump),.219+.176*cos(pump)),run*(1-rise));
        target.add(origin);
        reach(p.arm,p.fore,p.hand,target,pole.set(.561,-.684,-.522));
        pointHand(p,-.174,-cos(a),sin(a),-1,0,0);
      }else{
        // The bowling arm passes behind the torso and circles through
        // vertical before the wrist snaps over the planted front foot.
        axis.set(release.x,release.y,release.z).sub(origin).normalize();
        // Accelerate through release, matching the incoming and outgoing
        // angular speed so the bowling arm never freezes above the head.
        const from=T.MathUtils.clamp((phase-.22)/.38,0,1);
        const to=T.MathUtils.clamp((.84-phase)/.24,0,1);
        const back=PI*(1.-.23*from*from-.77*from**5.6);
        const forward=PI*(1-to**(4.772*.24/.38));
        axis.applyAxisAngle(X,-back+forward);
        axis.x+=.267*follow;
        axis.normalize();
        const carry=1.-smooth(phase,.168,.312)+smooth(phase,.844,.998);
        const r=.495+.038*releaseLift;
        target.copy(origin).addScaledVector(axis,r);
        target.lerp(u.set(.099,-.242-.159*run*cos(pump),.317-.176*run*cos(pump)).add(origin),carry);
        reach(p.arm,p.fore,p.hand,target,pole.set(-.643,-.069,-.675));
        axis.lerp(u.subVectors(world(p.hand,v),world(p.fore,w)).normalize(),carry);
        aim(p.hand,p.knuckle,axis.x,axis.y,axis.z);
      }
    }
  }
  function jumping(phase){
    // Each repetition has two flights. The feet separate only in the air
    // and remain firmly planted for a little while at both landings.
    const f=phase*2%1;
    const air=T.MathUtils.clamp((f-.09)/.82,0,1);
    const lift=4*air*(1-air);
    const open=phase<.5?smooth(f,.09,.91):1-smooth(f,.09,.91);
    const contact=1-smooth(Math.abs(f-.5),.354,.498);
    place(.917+.054*contact-.059*open+.109*lift,-.021);
    const raised=.5-.5*cos(phase*TAU);
    const sweep=.153+3.194*raised;
    for(const p of pair){
      const s=p.sign;
      reach(p.thigh,p.shin,p.foot,target.set(s*(.114+.331*open),.105+.123*lift,.024),pole.set(s*.147,0,1));
      aim(p.foot,p.toes,s*(.092+.18*open),-.482-.45*lift,1);
      const x=s*sin(sweep),y=-cos(sweep);
      const r=.492+.025*sin(raised*PI);
      world(p.arm,target);
      target.x+=x*r;target.y+=y*r;target.z+=.051+.024*raised;
      reach(p.arm,p.fore,p.hand,target,pole.set(s*.33,-.22,-.92));
      pointHand(p,x,y,.1,-s*.45,0,1);
    }
  }
  function pullups(phase){
    const t=phase*TAU,top=.5-.5*cos(t);
    // This remains in bar space. Chin clears the bar at full contraction,
    // knees hang beneath the hips and heels trail back on the descent.
    const y=-1.106+.515*top;
    place(y,-.249-.065*top+.017*sin(t));
    tilt(J.spine_01,X,.066+.083*top);
    tilt(J.spine_02,X,-.052);
    tilt(J.Head,X,-.264+.082*top);
    for(const p of pair){
      const s=p.sign;
      reach(p.arm,p.fore,p.hand,target.set(s*.302,-.076,-.063),pole.set(s*.43,-1,-.428));
      pointHand(p,0,.901,.436,-s,0,0);
      const sway=.052*sin(t-.42);
      reach(p.thigh,p.shin,p.foot,target.set(s*.065,y-.827+.06*top,-.453+s*.042+sway),pole.set(.04*s,0,1));
      aim(p.foot,p.toes,s*.124,-1,.37);
    }
  }
  function tread(phase){
    const t=phase*TAU;
    const wave=sin(t*2+.2);
    place(-.559+.025*wave,-.092);
    tilt(J.spine_01,X,-.116);
    tilt(J.spine_02,Y,.148*sin(t));
    tilt(J.neck_01,X,.189);
    tilt(J.Head,Y,.203*cos(t));
    for(const p of pair){
      const s=p.sign,k=t+(s<0?PI:0);
      const fan=sin(t+.24*s);
      // Opposite eggbeater kicks give each leg a different recovery.
      reach(p.thigh,p.shin,p.foot,target.set(s*(.207+.152*sin(k)),-1.197+.145*cos(k),-.093+.229*sin(k+.79)),
        pole.set(s*.47,0,1));
      aim(p.foot,p.toes,s*(.467+.276*cos(k)),-.72,.769);
      reach(p.arm,p.fore,p.hand,target.set(s*(.402+.168*fan),-.166-.052*cos(t*2),.196+.138*cos(t+.24*s)),
        pole.set(s*.73,-1,-.66));
      pointHand(p,s*.713*fan,-.121-.173*cos(t),1,-s,.59*cos(t),.21);
    }
  }
  function freestyle(phase){
    const t=phase*TAU;
    const breath=smooth(-sin(t),.28,.973);
    const roll=-.541*sin(t+.16);
    place(-.134+.016*sin(2*t+.28)+.045*breath,-.015);
    // Rotate the whole rig from feet-down to prone, then roll about the
    // swimming axis. The jaw comes clear of the surface on recovery.
    tilt(J.pelvis,X,PI/2-.154);
    tilt(J.pelvis,Z,roll*.499);
    tilt(J.spine_01,Z,roll*.501);
    tilt(J.spine_02,X,-.077-.092*breath);
    tilt(J.neck_01,X,-.191);
    tilt(J.Head,X,-.187+.221*breath);
    tilt(J.Head,Z,1.009*breath-roll*.53*(1-breath));
    for(const p of pair){
      const s=p.sign,q=(phase+(s<0?.5:0))%1,k=q*TAU;
      const flick=k*3+.21;
      reach(p.thigh,p.shin,p.foot,
        target.set(s*.106,-.24+.149*sin(flick),-.906+.036*sin(flick-.65)),pole.set(s*.099,-1,-.05));
      aim(p.foot,p.toes,s*.096,-.17+.314*sin(flick-.94),-1);
      sweep(q,target,pole);
      target.x*=s;pole.x*=s;
      world(p.arm,origin);
      target.add(origin);
      reach(p.arm,p.fore,p.hand,target,pole);
      const pull=smooth(q,.082,.372),recover=smooth(q,.52,.769);
      const angle=PI*(pull-recover);
      const dip=.487*smooth(q,.56,.679)*(1.-smooth(q,.737,.91));
      // A flexed wrist at the catch points the fingertips down. During
      // recovery the fingertips lead the relaxed hand back into the water.
      pointHand(p,-s*.132,-sin(angle)-.079-dip,cos(angle),-s,0,0);
    }
  }

  const heel=new T.Quaternion();
  function halfCourt(r){
    const h=r.hand,high=smooth(h.y,1.42,2.13)*h.grip;
    const drive=h.one*(1-smooth(h.y,.14,.958));
    const step=r.feet[0].y-r.feet[1].y;
    const pulse=.011*sin(TAU*8*r.phase);
    const lean=.142+.157*h.one+.066*drive+.157*r.load-.092*high;
    const back=-.103-.061*r.load-.038*drive+.044*high;
    const sway=.202*step+.026*r.side*h.one;
    // Reachable hip height changes with the separation of the two
    // planted marks. Flight of the jump shot shifts all targets equally.
    let y=.911+pulse-.031*h.one-.047*drive-.141*r.load+.042*high+.22*Math.abs(step);
    for(let i=0;i<2;i++){
      const f=r.feet[i],dx=f.x-sway-.113*pair[i].sign,dz=f.z-back-.05;
      y=Math.min(y,.076+f.y+Math.sqrt(Math.max(.09,.901**2-dx*dx-dz*dz)));
    }
    place(y+r.jump,back);
    move(sway,0,0);
    tilt(J.spine_01,X,lean*.67);
    tilt(J.spine_02,X,lean*.33);
    tilt(J.spine_02,Y,.073*r.side*h.one-.52*step);
    // Spot the rim through the release, then follow the rebound.
    const gaze=Math.atan2(r.ball.x,Math.max(.43,r.ball.z));
    const pitch=Math.atan2(1.61-r.ball.y,Math.max(2.6,Math.hypot(r.ball.x,r.ball.z)));
    tilt(J.neck_01,X,-lean*.62-.14*high);
    tilt(J.Head,X,-lean*.31+pitch*.67-.152*high);
    tilt(J.Head,Y,.51*gaze*(1-h.grip));
    for(let i=0;i<2;i++){
      const p=pair[i],s=p.sign,f=r.feet[i];
      reach(p.thigh,p.shin,p.foot,target.set(f.x,.09246+f.y+r.jump,f.z),
        pole.set(.119*s+sin(f.yaw*.54),.09,cos(f.yaw*.54)));
      heel.setFromRotationMatrix(matrices[p.foot]).normalize().invert();
      spin(p.foot,heel.premultiply(turn.setFromAxisAngle(Y,f.yaw)));
      const tap=r.side===s?h.one:0;
      const grip=h.grip*(r.side===s?1:1-h.one);
      const pump=Math.tanh((r.feet[1-i].z-f.z)*2.8);
      const shield=(1-grip)*h.one;
      tilt(s>0?J.clavicle_l:J.clavicle_r,Y,-s*(.129+.223*grip+.218*high));
      tilt(s>0?J.clavicle_l:J.clavicle_r,Z,s*.177*high);
      target.set(.291*s+.129*s*shield,1.11+.086*pump+pulse,.227+.129*pump+.065*shield);
      const arc=PI*.5*tap,turnover=sin(PI*tap);
      const dx=s*(.163+.026*turnover)*cos(arc);
      // The free hand shields a dribble. The working palm tracks the
      // crown until the elbow extends, then waits for the ball to rise.
      const free=tap*(1-smooth(h.y,.57,.926));
      const gripY=h.y-(.029+.065*high)*(1-tap)+(.171+.028*turnover)*sin(arc);
      const depth=h.z-.116+.02*tap;
      target.lerp(axis.set(h.x+dx,Math.max(.947,gripY),depth+(.262-depth)*free),grip);
      world(p.arm,origin);
      const span=u.subVectors(target,origin).length();
      if(span>.471)target.copy(origin).addScaledVector(u,(.471+.049*Math.tanh((span-.471)/.049))/span);
      reach(p.arm,p.fore,p.hand,target,pole.set(s*.776,-.739,-.651));
      pointHand(p,s*(.397*shield-.129+.127*tap),(-.477+.147*pump)*(1-grip)
        +(.186+.501*high)*grip*(1-tap)-.129*tap-.416*free-.669*r.follow,
        1,-s*(tap+.46*shield),1-tap,.462*(1-grip)-.366*high);
      // The shielding hand stays partly open. Let the fingers curl
      // progressively from index to little finger between catches.
      if(grip<1){
        const digits=fieldHands[i].fingers;
        for(let j=0;j<digits.length;j++){
          const [first,mid,last]=digits[j];
          const curl=(1-grip)*(.145+.058*j)*(1-.29*shield);
          world(first,origin);
          axis.subVectors(world(mid,u),origin);
          aim(first,mid,axis.x-s*.016*curl,axis.y-.017*curl,axis.z);
          world(mid,origin);
          axis.subVectors(world(last,u),origin);
          aim(mid,last,axis.x-s*.029*curl,axis.y-.028*curl,axis.z);
        }
      }
      world(p.hand,origin);
      u.subVectors(origin,world(p.fore,v));
      const bend=u.angleTo(world(p.knuckle,v).sub(origin));
      if(bend>.81)aim(p.hand,p.knuckle,u.x,u.y,u.z,1-(.81+.146*Math.tanh((bend-.81)/.146))/bend);
    }
  }

  function dribble(routine){
    const {phase}=routine;
    const y=ballHeight(routine);
    const lean=.5+.5*cos(phase*TAU);
    place(.885-.052*lean,-.127);
    tilt(J.spine_01,X,.232+.174*lean);
    tilt(J.spine_02,Y,-.105);
    tilt(J.Head,X,.194);
    for(const p of pair){
      const s=p.sign;
      reach(p.thigh,p.shin,p.foot,target.set(s*.254,.105,.011+s*.116),pole.set(s*.239,0,1));
      aim(p.foot,p.toes,.116*s,-.483,1);
      if(s===-1){
        // Palm falls with the ball until the elbow unbends, then waits
        // above the rebound. The centre of the ball is 122 mm below it.
        const grip=Math.max(.875,y+.155);
        reach(p.arm,p.fore,p.hand,target.set(-.394,grip,.251),pole.set(-.627,-.194,-1));
        pointHand(p,.039,-.074-.185*lean,1,1,.068,0);
      }else{
        reach(p.arm,p.fore,p.hand,target.set(.425,1.128-.082*lean,.356),pole.set(1,-1,-.068));
        pointHand(p,-.16,-.39,1,-1,0,0);
      }
    }
  }

  function juggle(phase){
    const tap=cos(TAU*phase),lift=.5+.5*tap;
    place(.953+.019*lift,-.067);
    tilt(J.spine_01,X,-.071+.047*lift);
    tilt(J.spine_02,Z,-.086);
    tilt(J.neck_01,X,.271);
    tilt(J.Head,X,.272);
    for(const p of pair){
      const s=p.sign;
      if(s<0){
        // Keep one foot planted and lift the instep into the falling ball.
        reach(p.thigh,p.shin,p.foot,target.set(-.139,.132+.041*lift,.105+.097*lift),pole.set(-.079,0,1));
        aim(p.foot,p.toes,.016,-.43+.171*lift,1);
      }else{
        reach(p.thigh,p.shin,p.foot,target.set(.132,.095,-.013),pole.set(.066,0,1));
        aim(p.foot,p.toes,.131,-.481,1);
      }
      reach(p.arm,p.fore,p.hand,target.set(.523*s,1.17+.053*tap,.133+.037*s),pole.set(s*.69,-1,-.568));
      pointHand(p,s*.63,-.49,.32,-s,.21,1);
    }
  }
  function pass(phase,stop,fit){
    // Transfer the weight onto the planted left leg. The shoulders
    // counter-rotate while the ankle swings out of the backswing.
    const support=smooth(phase,.007,.255)*(1.-smooth(phase,.769,.994));
    const wind=stop?0:smooth(phase,0,.312)*(1.-smooth(phase,.321,.626));
    const drive=stop?0:smooth(phase,.334,.661)*(1.-smooth(phase,.724,.984));
    const turn=.227*drive-.217*wind;
    place(.947-.047*support+.026*drive,-.048+.077*drive-.036*wind);
    move(.083*support,0,0);
    tilt(J.pelvis,Y,turn);
    tilt(J.spine_01,Y,-turn*1.46);
    tilt(J.spine_01,X,.097+.167*support-.117*drive);
    tilt(J.spine_02,Z,-.149*support);
    tilt(J.neck_01,X,.18+.043*support);
    tilt(J.Head,X,.213*support-.219*drive);
    tilt(J.Head,Y,turn*.537-.089*support);
    for(const p of pair){
      const s=p.sign;
      if(s<0){
        const pitch=playBoot(stop?trapFoot:strikeFoot,phase,target);
        // The ball stays at a fixed point in world space even for the
        // smaller kit. Adjust the ankle target before solving the knee.
        const contact=smooth(phase,.24,.483)*(1-smooth(phase,.591,.766));
        if(fit){
          target.x+=contact*target.x*(1/(fit.width*fit.scale)-1);
          const reach=contact*(1/fit.scale-1);
          // Preserve the toe strike and the flat tread's contact patch
          // at the same world-space point on the 11 cm practice ball.
          target.y+=reach*(stop?.2235:.086);
          target.z+=reach*(stop?.111:.2565);
        }
        reach(p.thigh,p.shin,p.foot,target,pole.set(-.154,0,1));
        aim(p.foot,p.toes,.004,-sin(pitch),cos(pitch));
      }else{
        reach(p.thigh,p.shin,p.foot,target.set(.132,.096,-.019),pole.set(.119,0,1));
        aim(p.foot,p.toes,.133,-.481,1);
      }
      const open=s>0?wind:drive;
      const swing=s*(wind-drive);
      // Keep the elbow pole outside the line from shoulder to wrist even
      // on the backswing. A bent lead arm counterbalances the planted leg.
      const lead=s>0?(stop?support:drive):wind;
      reach(p.arm,p.fore,p.hand,target.set(.083*support+s*(.271+.148*support+.149*open-.042*lead),
        1.003+.158*support+.137*open+.069*lead,.104+.239*swing+(stop?.108:.051)*lead),
        pole.set(.4*s,-.25,-1));
      axis.subVectors(world(p.hand,u),world(p.fore,v)).normalize();
      pointHand(p,axis.x,axis.y-.048,axis.z,-s,.31,1);
    }
  }
  const openHands=fieldHands.map(({fingers})=>fingers.flat());
  const neutral=new T.Quaternion();
  const thumbs=['l','r'].map(side=>['01','02','03','04_leaf'].map(k=>J['thumb_'+k+'_'+side]));
  function parry({phase:f,lateral:x,height:y,depth:z,plantX=0,plantZ=0,shuffle=0,
    stride=0,strideX=0,strideZ=0}){
    // Ball centre is in keeper coordinates before the rebound. A split
    // step preloads the legs, the near boot moves to cover the line and
    // the wrists yield after contact. The recovery trails the hands.
    const load=smooth(f,.005,.188)*(1-smooth(f,.202,.416));
    const drive=smooth(f,.121,.44)*(1-smooth(f,.553,.919));
    const extend=smooth(f,.144,.44)*(1-smooth(f,.524,.827));
    const recoil=smooth(f,.44,.564)*(1-smooth(f,.575,.752));
    const step=smooth(f,.069,.352)*(1-smooth(f,.696,.963));
    const lift=sin(PI*step);
    const low=1-smooth(y,.38,1.39);
    const footSave=1-smooth(y,.282,.349);
    const blockBoot=1-smooth(y,.321,.422);
    const wide=Math.abs(x);
    const lead=x<0?-1:1;
    const gatherLow=(1-footSave)*(1-smooth(y,.355,.61))*(1-smooth(wide,.149,.451));
    const walking=(1-smooth(f,.024,.222))*Math.hypot(strideX,strideZ);
    const hipY=.84-.071*load+drive*(.077-.451*low+.209*footSave-.094*wide)-.047*recoil
      +walking*.038*cos(stride*TAU*4);
    const hipZ=-.11-.043*load-drive*(.113*low-.047*footSave+.138*wide-.065*gatherLow)-.043*recoil;
    const shift=x*(.452*drive+.048*recoil);
    place(hipY,hipZ);
    move(shift,0,0);
    const lean=.206+.072*load+drive*(-.134+.58*low-.213*footSave+.093*gatherLow)-.068*recoil;
    const bank=-x*(.486*drive+.089*recoil);
    tilt(J.pelvis,Y,-x*.23*drive);
    tilt(J.spine_01,X,lean*.65);
    tilt(J.spine_02,X,lean*.35);
    tilt(J.spine_01,Z,bank);
    tilt(J.spine_02,Y,x*.37*drive);
    tilt(J.neck_01,Z,-bank*.526);
    tilt(J.neck_01,X,-lean*.463);
    const track=.125+.35*(1-smooth(y,.26,1.60));
    tilt(J.Head,X,-lean*.334+(.324*low-.12+track)*drive+.114*recoil);
    tilt(J.Head,Y,x*(.692*drive+.483*recoil));
    if(drive>0){
      // Follow a falling ball with the chin as the trunk leans. Limit
      // the correction for close stops and hand over to the eyes.
      origin.set(0,1.734,.101).applyMatrix4(matrices[J.Head]);
      target.set(x,y,Math.max(.33,z)).sub(origin).normalize();
      axis.copy(Z).transformDirection(matrices[J.Head]);
      const follow=Math.min(.703,.439/Math.max(.01,axis.angleTo(target)))*drive;
      spin(J.Head,turn.setFromUnitVectors(axis,target).slerp(neutral,1-follow));
    }
    // High balls meet the spread fingers above the wrists. At waist
    // height the hands turn under to scoop. Keep the palms facing the
    // incoming ball while turning them, with the thumbs on the inside.
    const scoop=(1-smooth(y,.751,1.507))*PI;
    const angle=.33+(scoop-.33)*extend;
    const bx=sin(angle),by=cos(angle);
    for(const p of pair){
      const s=p.sign,near=s===lead;
      // Two short steps per running stride. Only the returning foot
      // lifts while the opposite boot carries the weight.
      const gait=(2*stride+(s>0?0:.5))%1;
      const walk=(.5-2*gait+2*smooth(gait,.5,1))*(1-smooth(f,.024,.222));
      const arc=gait>.5?sin((gait-.5)*TAU)*walking:0;
      const block=near?blockBoot*drive:0;
      const advance=near?.071+.257*wide:0;
      const planted=near?step:0;
      const ankle=s*(.229+advance*step)+plantX*planted;
      const px=ankle+(x-ankle)*block;
      const gather=near?0:shuffle*smooth(f,.338,.445)*(1-smooth(f,.483,.652));
      const py=.096+(near?.086*lift:.089*gather)+Math.max(0,y-.11)*block;
      const pz=-.041+(near?.108*step+plantZ*planted:-.072*gather);
      const toe=.466-(near?.131*lift:-.293*gather);
      reach(p.thigh,p.shin,p.foot,target.set(px+strideX*walk,py+.165*arc,pz+(z-.311-pz)*block+strideZ*walk),
        pole.set(s*(.358+.359*drive)-.24*shift,0,1));
      aim(p.foot,p.toes,s*.163*(1.-block),-sin(toe),cos(toe));
      const sweep=near?smooth(wide,.22,.496)*bx*bx:0;
      const spread=.085+.038*bx+.031*sweep;
      const knuckleX=x+s*(spread+.199*footSave);
      const knuckleY=y+.012*by+(.415+.068*s*lead)*footSave;
      // In a side-on scoop the fingertips lead the palm. Give them
      // clearance as the wrists rotate around the ball's near surface.
      // Hands under the ball meet it on the fingertips. As they turn
      // over at chest height the heel of the palm becomes the contact.
      const scoopReach=.028*(1-smooth(y,.552,.82))
        +.018*smooth(y,.54,.76)*(1-smooth(y,.91,1.05))*(1-2*smooth(wide,.075,.46))
        -.016*smooth(y,1.01,1.18)*(1-smooth(y,1.31,1.46))*(1-1.5*smooth(wide,.20,.43));
      const knuckleZ=Math.max(.086,z-.134+.017*bx+scoopReach-.039*sweep-.033*bx*bx*by)-.049*recoil;
      // Subtract the actual hand length to solve a reachable wrist
      // target. The elbow and shoulder solver keeps limb lengths fixed.
      const hx=-s*bx,hy=by,hz=.105+.069*recoil;
      const palm=world(p.knuckle,u).distanceTo(world(p.hand,v));
      target.set(knuckleX,knuckleY,knuckleZ)
        .addScaledVector(axis.set(hx,hy,hz).normalize(),-palm);
      const readyX=s*(.314+.069*load+.054*recoil);
      const readyY=1.04-.104*load+.059*recoil;
      target.lerp(u.set(readyX,readyY,.293-.059*load),1-extend);
      reach(p.arm,p.fore,p.hand,target,pole.set(.841*s,-.792+.477*low*extend,-.096));
      // Line up the waiting palms with the forearm, then extend at
      // the wrist. Avoid overextending a hand on a glancing shot.
      axis.subVectors(world(p.hand,u),world(p.fore,v)).normalize();
      w.set(hx,hy,hz).normalize();
      const radians=axis.angleTo(w);
      if(radians>.00001)axis.applyAxisAngle(v.crossVectors(axis,w).normalize(),Math.min(1.26,extend*radians));
      pointHand(p,axis.x,axis.y,axis.z,-s*by,-bx,.23);
      for(const j of openHands[s>0?0:1])matrices[j].copy(matrices[p.hand]);
      const normal=u.crossVectors(axis,w).normalize();
      tilt(p.pointer,normal,.086+.039*extend);
      tilt(p.little,normal,-.093-.081*extend);
      tilt(s>0?J.ring_01_l:J.ring_01_r,normal,-.059);
      // Uncurl the thumb out of the idle grip. On a high shot the two
      // thumbs form a W beneath the spread index fingers.
      const thumb=thumbs[s>0?0:1];
      v.copy(w).addScaledVector(axis,.36);
      aim(thumb[0],thumb[1],v.x,v.y,v.z);
      v.copy(axis).addScaledVector(w,.417);
      aim(thumb[1],thumb[2],v.x,v.y,v.z);
      v.copy(axis).addScaledVector(w,-.136);
      aim(thumb[2],thumb[3],v.x,v.y,v.z);
    }
  }
  function huddle(kind,phase){
    const coach=kind==='coach',applause=kind==='applaud';
    const signal=kind==='beckon',listener=kind==='listen';
    const t=phase*TAU,gesture=.5-.5*cos(t);
    const cue=coach?smooth(gesture,.016,.656):0;
    // A short burst of three claps with one nod. The shoulders take
    // a lighter recoil on each beat.
    const clap=applause?smooth(.5-.5*cos(t*3),.061,.946):0;
    const shift=.039*sin(t)-.019*cue;
    const ready=listener?.5+.5*sin(t-.46):0;
    place(.961+.006*cos(t)-(applause?.014*gesture+.005*clap:0)-.019*ready,-.031+.014*clap-.047*ready);
    move(shift,0,0);
    tilt(J.spine_01,Y,.291*cue-.069*sin(t));
    tilt(J.spine_02,Z,.027*cos(t));
    tilt(J.spine_02,X,.037+.093*ready+(applause?.052*gesture+.012*clap:0));
    tilt(J.Head,Y,.409*cue+.136*sin(t));
    tilt(J.Head,X,.018+.084*gesture+(applause?.069*gesture+.012*clap:0)
      +(listener?.072*sin(2*t)*gesture:0));
    for(const p of pair){
      const s=p.sign;
      reach(p.thigh,p.shin,p.foot,target.set(.181*s,s>0?.096:.098,.064*s-.048),pole.set(.21*s,0,1));
      aim(p.foot,p.toes,s*.211,-.482,1);
      if(applause){
        // Bring the elbows forward with the palms. Most of the draw
        // comes from the shoulder, not a sideways hinge at the wrist.
        const spread=.021+.175*(1.-clap);
        reach(p.arm,p.fore,p.hand,target.set(shift+spread*s,1.29+.051*clap+.013*s,
          .303+.054*clap-.017*s),pole.set(s*.61,-1,-.31));
        pointHand(p,-s*(.012+.416*(1.-clap)),.427+.209*clap-.089*s,.933-.106*clap+.092*s,0,.81,-.59);
        // Relaxed idle fingers curl into each other. Open the four
        // fingers into the palm plane before the two hands meet.
        for(const j of openHands[s>0?0:1])matrices[j].copy(matrices[p.hand]);
      }else if(signal&&s<0){
        // Signal the passer with the palm facing them, wrist moving
        // independently of the elbow. Keep the fingers open.
        tilt(J.clavicle_r,Z,-.154-.087*gesture);
        tilt(J.clavicle_r,Y,.071+.019*sin(t));
        reach(p.arm,p.fore,p.hand,target.set(-.419+.071*sin(t)+shift,
          1.827+.102*gesture,.207+.073*sin(t)),pole.set(-.996,.206,-.183));
        pointHand(p,.276*sin(t+.42),1.,.124+.12*cos(t),-1.,.13,.655+.232*sin(t));
        for(const j of openHands[1])matrices[j].copy(matrices[p.hand]);
      }else if(coach&&s>0){
        // Absorb the last few centimetres of a point before a full
        // extension. A hard reach limit snaps the elbow into a lock.
        target.set(.274+.373*cue+shift,1.077+.433*cue+.028*sin(2*t),.136+.189*cue);
        world(p.arm,origin);
        const span=u.subVectors(target,origin).length();
        if(span>.46)target.copy(origin).addScaledVector(u,(.46+.069*Math.tanh((span-.46)/.069))/span);
        reach(p.arm,p.fore,p.hand,target,pole.set(.341,-.71,-1));
        const x=.291+.604*cue,y=-.792+.833*cue,z=.318+.196*cue;
        pointHand(p,x,y,z,-.305,.863,-.315);
        aim(p.pointer,J.index_02_l,x,y,z);
        aim(J.index_02_l,J.index_03_l,x,y,z);
        aim(J.index_03_l,J.index_04_leaf_l,x,y,z);
      }else if(listener||signal){
        // The arm above the weight-bearing leg lies closer to the
        // shorts. The other shoulder rolls forward and the elbow bends.
        const load=.5+.5*s*sin(t+.91);
        const bend=.19+.71*(1-load);
        tilt(s>0?J.clavicle_l:J.clavicle_r,Y,-s*(.049+.096*bend));
        reach(p.arm,p.fore,p.hand,target.set((.221+.019*bend)*s+shift,
          1.003+.064*bend+.006*cos(t),.019+.131*bend),
          pole.set(s*(.31+.14*bend),-.43,-.973));
        pointHand(p,-s*(.038+.087*bend),-.973,.18+.393*bend,.131*s,.7,.59);
      }else{
        // The other two roles have their hands braced against the hips.
        reach(p.arm,p.fore,p.hand,target.set(.231*s+shift,1.121+.016*cos(t),.008-.061*cue*s),
          pole.set(s*.812,-.61,-.448));
        pointHand(p,-.179*s,-.726,.621,.173*s,.784,.555);
      }
    }
  }
  function write(routine,fit){
    const {kind}=routine,phase=routine.phase-Math.floor(routine.phase);
    if(kind==='chase'&&routine.weight<1){
      animate('AM_Idle',.41);
      field(0,'ready');
      animate('Run',phase,smooth(routine.weight,0,1));
    }else if(kind==='jog'||kind==='chase'){
      animate('Run',phase);
    }else if(kind==='half-court'){
      for(const m of matrices)m.identity();
      halfCourt(routine);
    }else if(kind==='tread'||kind==='freestyle'){
      // Flat fingers and a neutral wrist from the bind pose let the
      // swimmer pull water with an open hand.
      for(const m of matrices)m.identity();
      if(kind==='tread')tread(phase);else freestyle(phase);
    }else{
      animate(kind==='pullup'||kind==='lunge'||kind==='bat'||kind==='coach'?'Grip':'AM_Idle',.41);
      if(kind==='squat')squats(phase);
      else if(kind==='lunge')lunge(phase,routine.side??1);
      else if(kind==='bat')bat(phase,routine.aim??0);
      else if(kind==='bowl')bowl(phase);
      else if(kind==='ready'||kind==='catch'||kind==='pickup')field(phase,kind);
      else if(kind==='pullup')pullups(phase);
      else if(kind==='dribble')dribble(routine);
      else if(kind==='juggle')juggle(phase);
      else if(kind==='instep'||kind==='trap')pass(phase,kind==='trap',fit);
      else if(kind==='parry')parry(routine);
      else if(kind==='coach'||kind==='watch'||kind==='listen'||kind==='beckon'||kind==='applaud')huddle(kind,phase);
      else jumping(phase);
    }
  }
  return write;
}
