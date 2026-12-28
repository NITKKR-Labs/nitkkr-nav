// Two-player catch-and-shoot drill. Work in painted court metres, +z
// towards midcourt. Mirror a whole possession so both wings get a shot.
import {COURTS,fieldPoint,courtPoint} from '../campus/architecture/sports-layout.js';
import {locateSound} from '../experience/pitch-sound.js';

const court=COURTS.basketball;
const rad=Math.PI/180, g=9.81, radius=.122;
const lap=14.8;
export const halfCourtPeriod=2*lap;
const {sin,cos,abs,hypot}=Math;
const mix=(a,b,t)=>a+t*(b-a);
const unit=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{x=unit(x);return x*x*(3-2*x);};
const fraction=(a,b,t)=>unit((t-a)/(b-a));

// Clock, spot, facing from +z. The shooter backpedals out, keeping the
// hoop in view. The passer gets to the far side of the net for the board.
const feed=[
  [0,-4.4,-5.1,102.5],[.31,-4.4,-5.1,102.5],[2.23,-1.84,-5.55,103.6],
  [3.14,-1.84,-5.55,103.6],[3.73,-1.84,-5.55,178.4],
  [6.99,-1.65,-court.rimZ,178.4],[7.66,-1.65,-court.rimZ,90],
  [8.63,-1.65,-court.rimZ,90],[9.33,-1.65,-court.rimZ,-31.9],
  [11.13,-3.81,-8.96,-31.9],[11.81,-3.81,-8.96,64.8],
  [12.1,-3.81,-8.96,64.8],[14.31,-3.79,-6.91,77.5],[lap,-3.79,-6.91,77.5],
];
const wing=[
  [0,3.79,-6.91,-77.5],[2.48,3.79,-6.91,-76.4],
  [3.66,3.79,-6.91,-76.4],[4.24,3.79,-6.91,-145.5],
  [5.54,2.17,-9.27,-145.5],[7.48,2.17,-9.27,-145.5],
  [10.37,4.4,-5.1,-115.2],[12.92,4.4,-5.1,-115.2],
  [14.27,4.4,-5.1,-102.5],[lap,4.4,-5.1,-102.5],
];

function base(route,t,out){
  let i=1;
  while(t>route[i][0])i++;
  const a=route[i-1],b=route[i],u=fraction(a[0],b[0],t);
  // A short acceleration, a long, even stride, then a controlled stop.
  // The ball must stay ahead of the player's knee on a hard drive.
  const ramp=.21;
  const d=Math.min(u,1-u),v=Math.min(1,d/ramp)/(1-ramp);
  const travel=d<ramp?d*v*.5:(d-ramp*.5)*v;
  const h=u<.5?travel:1-travel;
  out.x=mix(a[1],b[1],h);out.z=mix(a[2],b[2],h);
  out.angle=mix(a[3],b[3],smooth(u))*rad;
  out.speed=hypot(a[1]-b[1],a[2]-b[2])*v/(b[0]-a[0]);
  return out;
}

// Plan alternating footfalls rather than playing a run cycle in place.
// Each sole stays on a court mark until the opposite foot takes the load.
function plan(route){
  const tracks=[[],[]];
  const mark=(t,s)=>{
    const {x,z,angle}=base(route,t,{});
    return {x:x+cos(angle)*s*.181-sin(angle)*.047,
      z:z-sin(angle)*s*.181-cos(angle)*.047,yaw:angle+s*.126};
  };
  const prior=[mark(0,1),mark(0,-1)];
  let k=0;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i];
    const d=hypot(a[1]-b[1],a[2]-b[2]),turn=abs(a[3]-b[3]);
    if(d<.001&&turn<2)continue;
    const n=Math.max(2,Math.ceil(d/.48),Math.ceil(turn/29));
    const step=(b[0]-a[0])/n;
    for(let j=0;j<n;j++){
      const t=a[0]+j*step;
      const at=j>=n-2?b[0]:t+1.45*step;
      const end=mark(at,k?-1:1);
      tracks[k].push({t,span:step,from:prior[k],to:end,lift:d<.1?.042:.114});
      prior[k]=end;k=1-k;
    }
  }
  return tracks;
}
const feedFeet=plan(feed),wingFeet=plan(wing);
function step(track,t,p,side,out){
  let i=0;
  while(i+1<track.length&&t>track[i+1].t)i++;
  const {from,to,t:start,span,lift}=track[i],f=unit((t-start)/span);
  const u=smooth(f),x=mix(from.x,to.x,u)-p.x,z=mix(from.z,to.z,u)-p.z;
  out.x=side*(x*cos(p.angle)-z*sin(p.angle));
  out.z=x*sin(p.angle)+z*cos(p.angle);
  out.yaw=side*(mix(from.yaw,to.yaw,u)-p.angle);
  out.y=lift*16*f*f*(1-f)*(1-f);
}

// Four distinct control points on each touch. The hands chase the same
// target as the ball until release, then finish through the pass or shot.
// Time, lateral, height, depth, contact weight, one-hand dribble weight.
const rise=.958-radius,pace=.66;
const hold=[
  [0,0,1.263,.342,1,0],[.36,-.382,.958,.349,1,1],[2.34,-.382,.958,.349,1,1],
  [2.65,0,1.219,.345,1,0],[2.9,0,1.398,.538,1,0],[3.09,0,1.38,.578,1,0],
  [3.44,0,1.188,.366,0,0],[7.82,0,1.188,.366,0,0],
  [8.29,0,1.25,.516,1,0],[8.43,0,1.25,.516,1,0],[8.68,0,1.169,.344,1,0],
  [9.3,-.382,.958,.349,1,1],[11.28,-.382,.958,.349,1,1],
  [11.65,0,1.24,.338,1,0],[11.9,0,1.19,.543,1,0],[12.07,0,1.037,.556,1,0],
  [12.41,0,1.11,.332,0,0],[lap,0,1.18,.366,0,0]
];
const shoot=[
  [0,0,1.18,.366,0,0],[2.84,0,1.18,.366,0,0],[3.44,0,1.33,.513,1,0],
  [3.54,0,1.33,.513,1,0],[3.77,0,1.212,.345,1,0],
  [4.24,.382,.958,.349,1,1],[5.56,.382,.958,.349,1,1],
  [5.96,0,1.112,.351,1,0],[6.16,0,1.535,.378,1,0],[6.35,0,2.187,.342,1,0],
  [6.51,0,2.087,.398,1,0],[6.78,0,1.841,.42,1,0],[7.26,0,1.391,.388,0,0],
  [12.02,0,1.12,.399,0,0],[12.6,0,1.12,.5,1,0],[12.74,0,1.12,.5,1,0],
  [12.95,0,1.198,.317,1,0],[13.31,.382,.958,.349,1,1],[13.97,.382,.958,.349,1,1],
  [14.39,0,1.262,.341,1,0],[lap,0,1.263,.342,1,0]
];

function control(keys,t,out){
  let i=1;
  while(t>keys[i][0])i++;
  const a=keys[i-1],b=keys[i],u=smooth(fraction(a[0],b[0],t));
  out.x=mix(a[1],b[1],u);out.y=mix(a[2],b[2],u);out.z=mix(a[3],b[3],u);
  out.grip=mix(a[4],b[4],u);out.one=mix(a[5],b[5],u);
  return out;
}
function meet(body,hand,out={}){
  const c=cos(body.angle),s=sin(body.angle);
  out.x=body.x+c*hand.x+s*hand.z;
  out.y=hand.y;
  out.z=body.z+c*hand.z-s*hand.x;
  return out;
}
function contact(route,keys,t){
  return meet(base(route,t,{}),control(keys,t,{}));
}
const pass=contact(feed,hold,2.9),catchPass=contact(wing,shoot,3.54);
const jumper=contact(wing,shoot,6.35);
const rim={x:0,y:court.rimY,z:-court.rimZ};
const rebound=contact(feed,hold,8.43);
const outlet=contact(feed,hold,11.9),catchOutlet=contact(wing,shoot,12.74);

function arc(out,a,b,u,time,offsetA=0,offsetB=0){
  out.x=mix(a.x+offsetA,b.x+offsetB,u);
  out.y=mix(a.y,b.y,u)+.5*g*time*time*u*(1-u);
  out.z=mix(a.z,b.z,u);
}
function bounce(out,a,b,t,duration,hit,offsetA,offsetB){
  // One horizontal velocity. Two flights with a new vertical impulse
  // as the ball touches the floor, always one radius above the paint.
  const floor={x:mix(a.x+offsetA,b.x+offsetB,hit/duration),y:radius,z:mix(a.z,b.z,hit/duration)};
  if(t<hit)arc(out,a,floor,t/hit,hit,offsetA);
  else arc(out,floor,b,(t-hit)/(duration-hit),duration-hit,0,offsetB);
}
function dribbles(route,keys,start,n){
  const contacts=[];
  for(let i=0;i<=n;i++)contacts.push(contact(route,keys,start+pace*i));
  return {start,contacts};
}
const plays=[dribbles(feed,hold,.36,3),dribbles(wing,shoot,4.24,2),
  dribbles(feed,hold,9.3,3),dribbles(wing,shoot,13.31,1)];
// Give the shot backspin through the rim. Settle the seams between
// catches instead of rotating the ball through two closed palms.
const spinKeys=[[.36,0],[2.34,1],[2.9,1],[3.54,2],[4.24,2],[5.56,3],
  [6.14,3],[7.56,5],[8.43,6],[9.3,6],[11.28,7],[11.9,7],[12.74,8],[13.31,8],[13.97,9],[lap,9]];
function spin(t){
  let i=1;
  while(t>spinKeys[i][0])i++;
  const [at,a]=spinKeys[i-1],[end,b]=spinKeys[i];
  return mix(a,b,smooth((t-at)/(end-at)));
}
function possession(t,a,b,out){
  for(const {start,contacts} of plays){
    const i=Math.floor((t-start)/pace);
    if(i<0||i>=contacts.length-1)continue;
    const u=(t-start)/pace-i;
    const offset=contacts[i].x<0?a.shift:b.shift;
    bounce(out,contacts[i],contacts[i+1],u*pace,pace,pace*.5,offset,offset);
    return;
  }
  if(t>=2.9&&t<3.54)arc(out,pass,catchPass,(t-2.9)/.64,.64,a.shift,b.shift);
  else if(t>=6.35&&t<7.45)arc(out,jumper,rim,(t-6.35)/1.1,1.1,b.shift);
  else if(t>=7.45&&t<7.55){
    // A descending swish. The net takes away horizontal speed first.
    const u=(t-7.45)*10;
    out.x=-.067*(1-(1-u)**3);out.z=rim.z-.099*(1-(1-u)**3);
    out.y=rim.y-.45*u+.075*u*u;
  }else if(t>=7.55&&t<8.43){
    bounce(out,{x:-.067,y:rim.y-.375,z:rim.z-.099},rebound,t-7.55,.88,.47,0,a.shift);
  }else if(t>=11.9&&t<12.74){
    bounce(out,outlet,catchOutlet,t-11.9,.84,.27,a.shift,b.shift);
  }else{
    const p=t<2.9||t>=8.43&&t<11.9?a:b;
    meet(p,p.hand,out);
    out.x+=p.shift;
  }
}

function yieldLane(dt,p,visitor,state){
  const spot=fieldPoint(court,p.x*p.side,p.z);
  let reach=2.95,guest;
  const check=other=>{
    if(!other||other.indoor||other.y>1.1)return;
    const d=hypot(other.x-spot.x,other.z-spot.z);
    if(d<reach){reach=d;guest=other;}
  };
  check(visitor);
  for(const peer of state?.peers??[])check(peer);
  if(guest){
    const dx=courtPoint(court,guest.x,guest.z).x-p.x*p.side;
    if(!p.avoid)p.avoid=abs(dx)<.28?Math.sign(p.side*p.x):dx<0?1:-1;
  }else p.avoid=0;
  const target=p.avoid*1.15*smooth((2.95-reach)/1.96);
  // Clear a visitor's path in short side steps. Offset each foot only
  // during its recovery, so the planted sole stays on the same mark.
  const delta=Math.max(-.436,Math.min(.436,target-p.offset));
  if(!p.shuffle&&abs(delta)>.024){
    p.shuffle={start:p.offset,delta,elapsed:0,lead:cos(p.angle)*delta>0?0:1};
  }
  const step=p.shuffle;
  if(step){
    const t=unit((step.elapsed+=dt)/.336),shift=step.delta*smooth(t);
    p.offset=step.start+shift;
    for(let i=0;i<2;i++){
      const u=unit(t*2-(i===step.lead?0:1));
      const d=step.delta*smooth(u)-shift;
      const foot=p.actor.workout.feet[i];
      foot.x+=d*cos(p.angle);
      foot.z+=d*sin(p.angle)*p.side;
      foot.y+=Math.min(.073,.211*abs(step.delta))*16*u*u*(1-u)*(1-u);
    }
    if(t===1)p.shuffle=null;
  }
  p.shift=p.offset*p.side;
}

function sample(t,a,b,dir,out,dt,player,state){
  for(const p of [a,b]){
    const first=p===a;
    base(first?feed:wing,t,p);
    p.side=dir;
    control(first?hold:shoot,t,p.hand);
    const w=p.actor.workout,route=first?feedFeet:wingFeet;
    for(let i=0;i<2;i++)step(route[i],t,p,dir,w.feet[dir>0?i:1-i]);
    yieldLane(dt,p,player,state);
    w.jump=first?0:Math.max(0,g*.5*(t-6.19)*(6.57-t));
    w.load=first?0:smooth((t-5.64)/.32)*(1-smooth((t-5.96)/.23))+
      .72*smooth((t-6.57)/.126)*(1-smooth((t-6.696)/.275));
    w.follow=first?0:smooth((t-6.3)/.22)*(1-smooth((t-6.78)/.48));
    w.phase=t/lap;
    w.side=first?-dir:dir;
    w.weight=first?1:0;
    const actor=p.actor;
    const at=fieldPoint(court,(p.x+p.shift)*dir,p.z);
    actor.x=at.x;actor.z=at.z;actor.y=court.surfaceY;
    actor.yaw=p.angle*dir-court.yaw*rad;
    actor.phase=w.phase;actor.speed=p.speed;
  }
  possession(t,a,b,out);
  for(const p of [a,b]){
    const w=p.actor.workout,h=p.hand;
    const x=out.x-p.x-p.shift,z=out.z-p.z,c=cos(p.angle),s=sin(p.angle);
    w.ball.x=(x*c-z*s)*dir;w.ball.y=out.y;w.ball.z=x*s+z*c;
    w.hand.x=h.one===1?w.ball.x:h.x*dir;
    w.hand.y=h.one===1?out.y:h.y;
    w.hand.z=h.one===1?w.ball.z:h.z;
    w.hand.grip=h.grip;w.hand.one=h.one;
    w.spin=spin(t);
  }
}

// Mark the actual contacts rather than thresholding the sampled height.
// Impact strength follows the change of vertical speed through a bounce.
function thump(at,from,to,fall,rise){
  const impulse=(from-radius)/fall+(to-radius)/rise+g*.5*(fall+rise);
  return {at,kind:'bounce',force:Math.min(1,impulse/15)};
}
const touches=plays.flatMap(({start,contacts})=>contacts.slice(1).map((b,i)=>
  thump(start+(i+.5)*pace,contacts[i].y,b.y,pace*.5,pace*.5)));
touches.push({at:7.45,kind:'net',force:.42},
  thump(8.02,rim.y-.375,rebound.y,.47,.41),thump(12.17,outlet.y,catchOutlet.y,.27,.57));

export function createHalfCourt(pair,{camera,ambientSound}={}){
  const players=pair.map(actor=>{
    // One ball in the shared mesh. Both actors can see its continuous
    // position even when neither of them has possession.
    actor.workout={kind:'half-court',rise,phase:0,ball:{},feet:[{},{}],hand:{}};
    return {actor,offset:0,avoid:0,hand:{}};
  });
  const ball={};
  return function play(dt,time,player,state,eye){
    const t=time%halfCourtPeriod;
    const side=t<lap?1:-1,first=side>0?0:1,local=t%lap;
    const passer=players[first],shooter=players[1-first];
    sample(local,passer,shooter,side,ball,dt,player,state);
    // Normally the closest student supplies the ball's LOD. A camera
    // inside that actor hides the body, so use the other instance.
    const a=pair[0].workout,b=pair[1].workout;
    let host=hypot(a.ball.x,a.ball.z)<hypot(b.ball.x,b.ball.z)?0:1;
    const near=pair[host];
    if(eye&&hypot(eye.x-near.x,eye.z-near.z)<.85)host=1-host;
    a.drawBall=host===0;b.drawBall=host===1;
    if(!ambientSound||!camera||dt<=0||dt>.2)return;
    for(const {at,kind,force} of touches){
      const late=local-at+1e-8;
      if(late<0||late>=dt)continue;
      const audio=ambientSound();
      if(!audio?.enabled)return;
      possession(at,passer,shooter,ball);
      const event={...fieldPoint(court,ball.x*side,ball.z),y:court.surfaceY+ball.y,
        kind,surface:'rubber',contact:kind==='net'?'net':'floor',force};
      // Only the local sound bus receives practice impacts. A spectator
      // never scores points or gets camera shake from the other half.
      const sound=locateSound(camera,event,.256);
      if(sound&&sound.gain>.027)audio.contact(event,sound.pan,sound.gain,Math.max(0,sound.delay-late));
    }
  };
}
