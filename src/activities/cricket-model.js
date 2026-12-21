// One over at the campus ground. All positions are pitch-local metres.
// A delivery, including its one bounce, is evaluated analytically. Use the
// time of release, rather than the nearest rendered frame, to judge shots.
import {COURTS,fieldPoint,courtPoint} from '../campus/architecture/sports-layout.js';
import {defend,fieldPoses} from './fielders.js';
import {batFrame,bowlerRelease} from '../social/cricket.js';

const c=COURTS.cricket,track=COURTS.track;
const G=9.81;
export const BALL=.036, OVER=6;
export const crease={x:-.285,z:c.wicketZ-.924};
const windup=1.328,downswing=.179,impactWindow=.183;
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
const ease=t=>t*t*(3-2*t);
const centre=courtPoint(c,track.x,track.z);
const angle=c.yaw*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
const rx=track.width*.5-track.laneWidth*track.lanes*.5-1.124;
const rz=track.length*.5-track.laneWidth*track.lanes*.5-1.124;
export function ropeAt(a){
  return {x:centre.x+cos*rx*Math.cos(a)+sin*rz*Math.sin(a),
          z:centre.z-sin*rx*Math.cos(a)+cos*rz*Math.sin(a)};
}
export function overRope(x,z){
  const dx=x-centre.x,dz=z-centre.z;
  return ((dx*cos-dz*sin)/rx)**2+((dx*sin+dz*cos)/rz)**2>=1;
}
export const facing=()=>fieldPoint(c,crease.x,crease.z);
const deliveries=[
  // speed (m/s), bounce before the hitting plane, line, deviation, restitution
  [22.65,4.44,.006,.05,.541],[24.61,4.17,-.052,-.22,.545],
  [20.98,4.51,.061,-.36,.486],[25.27,5.04,.009,.24,.53],
  [23.51,3.74,-.036,.28,.60],[26.55,4.81,.017,-.21,.582],
];
const release=bowlerRelease();
export function delivery(i){
  const [speed,short,line,cut,e]=deliveries[i%OVER];
  // Start just outside the wicket. The hand crosses the white line with
  // the ball in the same position as the rendered bowler's outstretched hand.
  const bowler={x:.694,z:-c.wicketZ+1.162};
  const start={x:bowler.x+release.x,y:release.y,z:bowler.z+release.z};
  const end=crease.z-batFrame(.5).z;
  const bounceZ=end-short;
  const t1=(bounceZ-start.z)/speed,t2=short/(speed*.833);
  const vy=(BALL-start.y)/t1+G*t1/2;
  const vy2=-(vy-G*t1)*e;
  const vx=(line-start.x-cut*t2)/(t1+t2);
  const bounce={x:start.x+vx*t1,y:BALL,z:bounceZ};
  const duration=t1+t2;
  const contactTime=windup+duration*1.45;
  function sample(t){
    const after=t>=t1,s=Math.max(0,after?t-t1:t);
    const p=after?bounce:start;
    return {x:p.x+(after?vx+cut:vx)*s,y:Math.max(BALL,p.y+(after?vy2:vy)*s-.5*G*s*s),
      z:p.z+speed*(after?.833:1)*s};
  }
  const wicketTime=duration+(c.wicketZ-end)/(speed*.833);
  const wicket=sample(wicketTime);
  return {speed,short,line,bowler,start,t1,t2,duration,contactTime,bounce,sample,wicketTime,
    bowled:Math.abs(wicket.x)<.114+BALL&&wicket.y<c.wicketY+BALL,contact:sample(duration)};
}

// Ballistic flight, then short hops and a decelerating roll. Each hop
// loses normal and tangential speed. Wet outfields slow ground strokes.
function path(origin,bearing,speed,lift,wet){
  const vx=Math.sin(bearing),vz=-Math.cos(bearing);
  const pieces=[];
  let t=0,run=0,u=speed*Math.cos(lift),v=speed*Math.sin(lift),h=origin.y-BALL;
  for(let j=0;j<7;j++){
    const drop=Math.sqrt(v*v+2*G*h),dt=(drop+v)/G;
    const drag=.083*(j?2.7:1);
    pieces.push({start:t,base:run,dt,u,v,h,drag});
    run+=u*(-Math.expm1(-drag*dt))/drag;
    t+=dt;
    u*=Math.exp(-drag*dt)*(.783-wet*.105);
    v=drop*(.481-wet*.09);
    h=0;
    if(v<.58)break;
  }
  const friction=3.43+wet*1.58;
  const stop=t+u/friction;
  const landing=pieces[0].dt;
  function sample(elapsed){
    const k=clamp(elapsed,0,stop);
    let d=0,y=BALL;
    if(k<t){
      const p=pieces.find(q=>k<=q.start+q.dt)||pieces.at(-1);
      const a=k-p.start;
      d=p.base+p.u*(-Math.expm1(-p.drag*a))/p.drag;
      y+=Math.max(0,p.h+p.v*a-.5*G*a*a);
    }else{
      const a=k-t;
      d=run+a*(u-.5*friction*a);
    }
    return {x:origin.x+d*vx,z:origin.z+d*vz,y,d};
  }
  const last=sample(stop);
  let cross=Infinity;
  if(overRope(last.x,last.z)){
    // Monotone distance and a convex boundary mean there is one exit.
    let lo=0,hi=stop;
    for(let k=0;k<28;k++){
      const mid=(lo+hi)*.5,p=sample(mid);
      if(overRope(p.x,p.z))hi=mid;
      else lo=mid;
    }
    cross=hi;
  }
  const distance=sample(Math.min(stop,cross)).d;
  return {sample,cross,distance,landing,stop,bounces:pieces.map(p=>p.start+p.dt)};
}

export function stroke(ball,error,aim,charge,wet){
  const fraction=error/impactWindow;
  const contact=ball.contact,target=batFrame(.5,aim);
  const edge=Math.hypot((crease.x-target.x-contact.x)*1.49,(target.y-contact.y)*.69);
  const quality=clamp(1-Math.abs(fraction)**1.46-.52*edge);
  const launch=(4.8+charge*31.3+Math.max(0,-fraction)*8.7)*Math.PI/180;
  const angle=aim*1.206-fraction*.512;
  const speed=(9.7+25.6*quality)*(.907+.111*charge);
  const line=path(contact,angle,speed,launch,wet);
  const runs=line.cross<line.landing?6:isFinite(line.cross)?4:
    line.distance>47?3:line.distance>26?2:line.distance>9?1:0;
  return {...line,runs,quality,error,loft:charge,angle,hit:true,bowled:false,
    style:quality<.38?'Edge':charge>.62?'Lofted drive':Math.abs(aim)>.61?'Cut':'Drive'};
}
function miss(ball,reason){
  const wicket=ball.sample(ball.wicketTime),bowled=ball.bowled;
  const delay=ball.wicketTime-ball.duration;
  const rebound=path(wicket,bowled?Math.PI-.57:Math.PI,bowled?3.3:6,bowled?.25:-.16,0);
  return {style:bowled?'Bowled':reason,reason,hit:false,bowled,runs:0,quality:0,delay,stop:1.21,
    cross:Infinity,landing:delay+rebound.landing,distance:0,
    sample:t=>t<delay?ball.sample(ball.duration+t):rebound.sample(t-delay)};
}

export function createOver({wet=0,sound=()=>{},reaction=1}={}){
  const s={mode:'ready',elapsed:0,clock:0,balls:0,score:0,results:[],target:0,power:0,tolerance:0,
    aim:0,held:false,charge:0,phase:0,swing:null,ball:null,shot:null,delivery:delivery(0),
    completed:false,flight:0,bounced:false,afterBounce:false};
  let heldAt=0,lift=0,prevAim=0;
  function next(){
    if(s.completed)return false;
    const ball=s.delivery=delivery(s.balls);
    s.mode='bowling';
    s.clock=0;s.power=0;s.flight=0;s.bounced=false;s.afterBounce=false;
    s.target=(ball.contactTime-windup-downswing)/(ball.contactTime-windup+.084);
    s.tolerance=.137/(ball.contactTime-windup+.084);
    s.swing=null;s.shot=null;s.ball=null;s.phase=0;s.held=false;s.charge=0;
    s.aim=prevAim;
    return true;
  }
  function press(){
    if(s.mode==='ready'||s.mode==='review')return next();
    if((s.mode!=='bowling'&&s.mode!=='delivery')||s.held||s.swing)return false;
    s.held=true;heldAt=s.clock;return true;
  }
  function release(){
    if(!s.held)return false;
    s.held=false;
    if(s.shot)return false;
    const due=s.delivery.contactTime;
    const error=s.clock+downswing-due;
    const valid=Math.abs(error)<=impactWindow;
    // A forgiving timing window aligns the rendered bat and ball for a
    // registered hit even at low frame rates. Timing still sets the power.
    s.swing={start:s.clock,error,due:valid?due:s.clock+downswing,valid};
    lift=s.phase;
    return true;
  }
  function activeTime(){
    if(!s.swing)return s.held?.28*ease(clamp((s.clock-heldAt)/.327)):0;
    const {start,due}=s.swing;
    if(s.clock<due)return lift+(.5-lift)*ease(clamp((s.clock-start)/(due-start)));
    const elapsed=s.clock-due;
    return elapsed<.289?.5+.286*(1-(1-elapsed/.289)**1.55):.786+.214*ease(clamp((elapsed-.289)/.51));
  }
  function contact(){
    const q=s.swing;
    const shot=s.shot=q?.valid?stroke(s.delivery,q.error,s.aim,s.charge,clamp(wet)):
      miss(s.delivery,q?'Too early':s.held?'Too late':'Left alone');
    shot.fielded=defend(shot);
    if(shot.fielded){
      const f=shot.fielded;
      shot.caught=f.kind==='catch';
      shot.distance=f.d;
      shot.runs=shot.caught?0:f.time>=2.38?2:f.time>=1.367?1:0;
    }
    s.mode='outfield';s.held=false;s.power=0;
    s.results.push(shot);
    s.balls++;
    s.score+=shot.runs;
    if(shot.hit)sound('bat',shot.quality);
  }
  function advance(dt,move=0,look=0){
    if(!(dt>0)||s.completed)return;
    if(!s.shot||s.mode==='review'){
      if(!s.swing||s.mode==='review'){
        s.aim=clamp(s.aim+clamp(move,-1,1)*1.576*dt+look*1.274,-1,1);
        prevAim=s.aim;
      }
    }
    if(s.mode==='ready'||s.mode==='review')return;
    const b=s.delivery;
    const paced=dt*clamp(reaction,.4,1.5);
    const remaining=b.contactTime-s.clock;
    // Resolve the crossing at its exact time, including the fraction of
    // this frame after impact. Realistic travel follows the timing assist.
    const step=remaining>0&&paced>=remaining?remaining+(dt-remaining/clamp(reaction,.4,1.5)):
      remaining<=0?dt:paced;
    s.elapsed+=dt;s.clock+=step;
    if(s.held)s.charge=ease(clamp((s.clock-heldAt)/.49));
    s.phase=activeTime();
    if(s.clock<windup)return;
    if(s.mode==='bowling'){s.mode='delivery';sound('release');}
    if(s.mode==='delivery'){
      const t=(s.clock-windup)/1.45;
      s.ball=b.sample(t);
      if(!s.bounced&&t>=b.t1){s.bounced=true;sound('pitch');}
      s.power=clamp((s.clock-windup)/(b.contactTime-windup+.084));
      if(s.clock+1e-8>=b.contactTime)contact();
    }
    if(s.mode==='outfield'){
      const shot=s.shot;
      const t=Math.max(0,s.clock-b.contactTime);
      // Stay close to real time for the first hop, then follow the ball
      // faster so a six-ball over remains a short campus activity.
      s.flight=t+.58*Math.max(0,t-.64);
      const end=Math.min(shot.stop,shot.cross+.19,5.4);
      s.ball=shot.sample(Math.min(end,s.flight,shot.fielded?.t??Infinity));
      if(shot.fielded&&s.flight>shot.fielded.t+.036)s.ball=null;
      if(!s.afterBounce&&s.flight>=(shot.bowled?shot.delay:shot.landing)){
        s.afterBounce=true;
        if(shot.bowled)sound('wicket');
        else if(shot.landing<shot.cross)sound('bounce');
      }
      if(shot.fielded?t>=shot.fielded.time+.78:s.flight>=end+.48){
        s.completed=s.balls>=OVER;
        s.mode=s.completed?'done':'review';
        s.phase=0;s.ball=null;
        if(shot.runs>=4)sound('boundary');
      }
    }
  }
  function pose(){
    const b=s.delivery;
    const atRest=['ready','review','done'].includes(s.mode);
    const f=atRest?0:clamp(s.clock/windup*.6);
    const travel=clamp(f/.6);
    const z=b.bowler.z-(1-travel)*4.842+1.97*ease(clamp((f-.6)/.32));
    return {bat:{...crease,phase:s.phase,aim:s.aim},bowler:{x:b.bowler.x,z,phase:f},
      fielders:fieldPoses(atRest?null:s.shot,s.clock-b.contactTime)};
  }
  return {state:s,press,release,advance,pose,windup,downswing,impactWindow};
}

