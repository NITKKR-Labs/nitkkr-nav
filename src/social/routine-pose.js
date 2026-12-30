// Solve the two legs against floor marks and the arms against a moving
// shoulder frame. All transforms are local to the stage, in metres.
import {Vector3,Quaternion,Euler,MathUtils} from 'three';
import {period,samplePhrase} from './routine.js';

const rad=Math.PI/180;
const {abs,sin,cos,sqrt,max}=Math;
const up=new Vector3(0,1,0),front=new Vector3(0,0,1),outward=new Vector3(1,0,0);
const {smoothstep}=MathUtils;
// Shoulder arcs over the loose trouser leg. Start to open the arm
// before crossing the seam and ease back once the knee passes.
// [centre in seconds, outward angle in degrees, half duration].
const clearance=[
  [[1.16,7,.32],[7.04,9,.42],[13.86,13,.33],[14.65,11,.34],
    [15.85,5,.31],[16.13,3,.24],[16.61,3,.25],[19.36,6,.29],[20.58,9,.29],
    [26.46,13,.33],[27.2,11,.34],[28.23,5,.31],[28.46,3,.24],[28.97,5,.27],
    [31.45,7,.31],[32.61,9,.28],[36.52,5,.3],[38.01,10,.34]],
  [[2.1,3,.3],[2.86,13,.38],[7.1,7,.33],[18.45,14,.42],[19.09,3,.27],
    [30.86,10,.37],[31.82,8,.32],[36.48,5,.32],[39.44,4,.31]]
];
const positive=(x,r)=>x>r?x:x< -r?0:(x+r)**2/(4*r);

export function createRoutinePose({index,pair,world,move,reach,spin,matrices}){
  const e=new Euler(0,0,0,'YXZ');
  const q=new Quaternion(),root=new Quaternion(),head=new Quaternion(),chest=new Quaternion();
  const prev=new Quaternion(),offset=new Quaternion(),tmp=new Quaternion();
  const v=new Vector3(),goal=new Vector3(),pole=new Vector3(),base=new Vector3();
  const d=new Vector3();
  const ankles=pair.map(()=>new Vector3());
  const fingers=['l','r'].map(side=>['index','middle','ring','pinky','thumb'].map(name=>
    [1,2,3].map(i=>index[name+'_0'+i+'_'+side])));
  function face(joint,rot){
    prev.setFromRotationMatrix(matrices[joint]).normalize().invert();
    spin(joint,offset.multiplyQuaternions(rot,prev));
  }
  function hand(p,i,routine,j){
    const shape=routine.pose;
    const s=p.sign;
    const lateral=shape[j]*.01;
    const high=shape[j+1]*.01,lift=shape[j+6];
    // A reaching shoulder rolls with the arm and slightly forward.
    // Rotate in chest space before solving the remaining arm length.
    const rise=.278*smoothstep(high,-.086,.42)+.049*smoothstep(lateral,.293,.66);
    const roll=.094*smoothstep(shape[j+2],13,47);
    d.set(0,-roll,rise);
    const delta=d.length();
    if(delta>.00001)spin(index[i?'clavicle_r':'clavicle_l'],
      q.setFromAxisAngle(d.normalize(),s*delta));
    const across=1-smoothstep(lateral,.051,.349);
    const protect=across*(1-smoothstep(high,.091,.412));
    const clearance=.19+.077*across;
    const z=shape[j+2]*.01;
    let toward=z+positive(clearance-z,.051)*protect;
    // A bent wrist can still carry the fingertips into the shirt. Trace
    // the hand against a padded front to the ribcage, in torso space.
    // Ease the wrist out only for the part of the arc crossing the body.
    d.set(s*.213,-.014,.013).applyQuaternion(routine.hands[i]);
    for(let k=1;k<=3;k++){
      const f=k/3,dx=abs(s*lateral+f*d.x),dy=high+f*d.y;
      const chestBand=smoothstep(dy,-.532,-.346)*(1-smoothstep(dy,.042,.347));
      const front=.181-.033*smoothstep(dx,.039,.21);
      const pad=chestBand*(1-smoothstep(dx,.087,.41));
      toward+=pad*positive(front-f*d.z-toward,.051);
    }
    goal.set(s*lateral,high,toward).add(base);
    // The elbow must retain both a little bend at full extension and
    // room for the forearm as the wrist comes back to the shoulder.
    world(p.arm,v);
    d.subVectors(goal,v);
    const distance=d.length();
    const span=.188+positive(distance-.188,.043)-positive(distance-.53,.045);
    if(distance>1e-6)goal.copy(v).addScaledVector(d,span/distance);
    const through=across*smoothstep(toward,.056,.28);
    // Cross-body moves need a forward elbow pole. A fixed rear-facing
    // pole can flip at a near-straight reach and cut through the rib cage.
    pole.set(s*(1.06+.11*lift),.87*lift-.18,-.39+.858*through).normalize();
    reach(p.arm,p.fore,p.hand,goal,pole);
    // Project the intended direction into the rolled forearm frame. The
    // wrist can flex much more than it can bend sideways. Constrain these
    // separately, with a smooth result even for a backward pointing goal.
    tmp.setFromRotationMatrix(matrices[p.fore]).normalize();
    tmp.multiply(q.setFromAxisAngle(outward,rad*shape[36+i]*.925));
    d.copy(outward).applyQuaternion(routine.hands[i])
      .applyQuaternion(prev.copy(tmp).invert());
    const align=smoothstep(d.x,-.89,.48);
    d.x=.565+.435*smoothstep(d.x,.16,1);
    d.y*=.825+.175*align;
    d.z*=.477+.263*align;
    // +Z points towards the thumb in both bind hands. Keep radial and
    // ulnar deviation in the rolled forearm frame, separate from flexion.
    const spanXY=Math.hypot(d.x,d.y);
    const side=d.z*s>0?.287:.494;
    d.z=spanXY*Math.tan(side*Math.tanh(Math.atan2(d.z,spanXY)/side));
    tmp.multiply(q.setFromUnitVectors(outward,d.normalize()));
    face(p.hand,tmp);
  }
  function poseFingers(p,i,shape,j){
    const s=p.sign,lift=shape[j+6];
    tmp.setFromRotationMatrix(matrices[p.hand]).normalize();
    const grip=shape[38+i];
    const point=smoothstep(-grip,.03,.91),close=smoothstep(grip,.08,1);
    const wristBeat=.5+.5*sin(shape[j+3]*.027+lift*2.6+shape[5]*.116+s*.83);
    for(let f=0;f<5;f++){
      const curl=f===0?close:close+point;
      const rest=.095+.029*f+.156*wristBeat;
      const amount=f===4?.093+.044*wristBeat+.16*curl:
        rest*(1-curl-(f===0?point:0))+curl*(.912+.012*f)+.013*point;
      for(let k=0;k<3;k++){
        q.setFromAxisAngle(front,-s*amount*(k===2?.75:1));
        if(k===0)q.premultiply(prev.setFromAxisAngle(up,-s*[.021,.001,-.022,-.052,-.033][f]));
        tmp.multiply(q);
        face(fingers[i][f][k],tmp);
      }
      tmp.setFromRotationMatrix(matrices[p.hand]).normalize();
    }
  }
  // An exact IK reach can flip the elbow pole very quickly during a
  // cross-body sweep. Filter the *local* rotations instead of skin matrices,
  // then rebuild the chain from the shoulder. The elbow trails the shoulder
  // by a beat fraction, and the wrist carries on for another 16 ms.
  // A short rolling window keeps this independent of playback frame rate,
  // including a seek or a wrapped time. Offscreen poses are skipped.
  const chain=pair.flatMap((p,i)=>[index[i?'clavicle_r':'clavicle_l'],p.arm,p.fore,p.hand]);
  const angles=()=>chain.map(()=>new Quaternion());
  const pose=angles(),samples=Array.from({length:20},()=>({tick:NaN,local:angles()}));
  // Only positions and rolls are needed in this cache. The two grip
  // values use the continuous playhead and never pay for a second solve.
  const armInput={pose:new Float64Array(38),hands:[new Quaternion(),new Quaternion()]};
  const hz=60,cycle=hz*period;
  const delay=[-.018,-.007,.006,.022];
  function cache(tick){
    const row=samples[(tick+samples.length)%samples.length];
    if(row.tick===tick)return row.local;
    row.tick=tick;
    samplePhrase(((tick+cycle)%cycle)/hz,armInput.pose,armInput.hands);
    for(const j of chain)matrices[j].identity();
    matrices[index.spine_03].identity();
    world(index.spine_03,base);
    base.add(v.set(0,.079,.023));
    hand(pair[0],0,armInput,28);
    hand(pair[1],1,armInput,20);
    for(let i=0;i<chain.length;i++){
      const value=row.local[i];
      value.setFromRotationMatrix(matrices[chain[i]]).normalize();
      if(i%4)value.premultiply(prev.setFromRotationMatrix(matrices[chain[i-1]]).normalize().invert());
    }
    return row.local;
  }
  function followThrough(time){
    const centre=Math.round(hz*time);
    const core=cache(centre);
    for(const o of pose)o.set(0,0,0,0);
    for(let k=centre-8;k<=centre+8;k++){
      const sample=cache(k);
      for(let i=0;i<chain.length;i++){
        const t=(time-k/hz-delay[i%4])/.108;
        if(abs(t)>=1)continue;
        const r=sample[i],o=pose[i];
        const w=(1-t*t)**2*(r.dot(core[i])<0?-1:1);
        o.set(o.x+w*r.x,o.y+w*r.y,o.z+w*r.z,o.w+w*r.w);
      }
    }
    for(const o of pose)o.normalize();
  }
  return function dance(routine){
    const a=routine.pose;
    followThrough(routine.time);
    for(const m of matrices)m.identity();
    const heading=a[3]*rad,fold=rad*a[4],roll=rad*a[5],twist=rad*a[6];
    const sway=roll*-.137;
    // A little anterior pelvic rotation carries the waistband into the
    // hinge. Above the hip the back continues the curve independently.
    const hinge=smoothstep(a[4],0,43);
    root.setFromEuler(e.set(.233*hinge,heading,sway));
    spin(index.pelvis,root);
    // The standing leg takes the load. Retain the deeper folds and
    // airborne height while relaxing the knee between accents.
    const straighten=smoothstep(a[2],78,89)*(1-.7*smoothstep(a[2],94,103));
    let centre=a[2]*.01+.026*straighten;
    const hip=world(index.pelvis,base);
    for(let i=0;i<2;i++){
      const j=i===0?15:10,p=pair[i],angle=rad*a[j+4];
      const ankle=ankles[i];
      const rise=max(0,.01*a[j+2]);
      // A tilted trainer needs extra lift through take-off and landing.
      // The nose extends beyond the last toe joint of the bare skeleton.
      const forward=sin(angle),vertical=cos(angle);
      let level=.09;
      if(!rise)level+=.13267*forward-.06623*(1-vertical);
      else{
        // Blend onto the limiting point of the sole. Hard switches
        // between heel, toe and free swing cause a visible knee hitch.
        const radius=.009+.022*smoothstep(rise,0,.042);
        const toe=-.086*forward+positive(.297*forward,.55*radius);
        const sole=.09*vertical+toe+.071*Math.tanh(rise*11);
        level+=rise+positive(sole-.09-rise,radius);
      }
      ankle.set(.01*(a[j]-a[0]),level,.01*(a[j+1]-a[1]));
      world(p.thigh,v).sub(hip);
      const dx=ankle.x-v.x,dz=ankle.z-v.z;
      const limit=ankle.y+sqrt(max(.095,.902**2-dx*dx-dz*dz))-v.y;
      centre-=positive(centre-limit,.04);
    }
    move(-hip.x,centre-hip.y,-hip.z);
    for(let i=0;i<2;i++){
      const j=i===0?15:10,p=pair[i],ankle=ankles[i];
      const yaw=rad*a[j+3],pitch=rad*a[j+4];
      // The knee leads a pickup and the toe can trail it. A swivel about
      // the hip-to-heel line changes the knee plane without sliding the foot.
      const swivel=rad*a[41-i];
      pole.set(p.sign*.105,.11,1).applyAxisAngle(up,heading+swivel+.27*Math.atan2(sin(yaw-heading),cos(yaw-heading)));
      reach(p.thigh,p.shin,p.foot,ankle,pole);
      face(p.foot,q.setFromEuler(e.set(pitch,yaw,0)));
      if(!a[j+2]&&pitch)face(p.toes,q.setFromAxisAngle(up,yaw));
    }
    // Distribute flexion over the lumbar and thoracic spine. Counter-rotate
    // the head independently so it can lead into and spot the turn.
    face(index.spine_01,q.setFromEuler(e.set(fold*.56,heading+twist*.38,roll*.48)));
    face(index.spine_02,q.setFromEuler(e.set(fold*.81,heading+twist*.73,roll*.77)));
    face(index.spine_03,chest.setFromEuler(e.set(fold,heading+twist,roll)));
    head.setFromEuler(e.set(fold*.86+rad*a[8],heading+twist*.63+rad*a[7],roll*.75+rad*a[9]));
    face(index.neck_01,q.copy(chest).slerp(head,.49));
    face(index.Head,head);
    for(let i=0;i<chain.length;i++){
      if(i%4===0)tmp.copy(chest);
      face(chain[i],tmp.multiply(pose[i]));
    }
    poseFingers(pair[0],0,a,28);
    poseFingers(pair[1],1,a,20);
    for(let i=0;i<2;i++){
      let open=0;
      for(const [at,angle,radius] of clearance[i]){
        const x=(routine.time-at)/radius;
        if(abs(x)<1)open+=angle*(1-x*x)**3;
      }
      if(open)spin(pair[i].arm,q.setFromAxisAngle(d.set(sin(heading),0,cos(heading)),pair[i].sign*open*rad));
    }
  };
}
