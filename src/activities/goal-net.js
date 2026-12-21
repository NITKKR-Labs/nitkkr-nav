// Match-time response of the training goals. The ball has already
// crossed the line when it can reach this panel. The score, serve,
// rebound and wire format remain entirely under the match's control.
import {FOURS as field,NET_LEAN,netLimit,integrateBall,insideNet} from './fours.js';

const {x:centre,z:halfway,minZ:north,maxZ:south,goalWidth,goalHeight,
    goalDepth,radius}=field;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const end=side=>side<0?north:south;
export const netDepth=height=>goalDepth-NET_LEAN*height;
const W=goalWidth/2,H=goalHeight;
const life=1.12;

// The rest surface meets both rigid stays, crossbar returns and floor
// cord. The centre has a few centimetres more slack than the corners.
export const cordDepth=(x,y)=>netDepth(y)+.031*(1-x*x/(W*W))*Math.sin(Math.PI*y/H);
export function netPanel(quad,nx=24,ny=12){
  const bottom=.03;
  const point=(col,row)=>{
    const x=-W+goalWidth*col/nx,y=bottom+(H-bottom)*row/ny;
    return [x,y,-cordDepth(x,y)];
  };
  const dh=(H-bottom)*Math.hypot(1,NET_LEAN)/ny;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),i*goalWidth/nx,j*dh);
  }
}

// Use true length for vertical seams. The taper belongs to the frame,
// so every horizontal course ends exactly on the sloping rear stay.
export function sidePanel(draw,x,nx=9,ny=12){
  const point=(col,row)=>{
    const y=.03+(H-.03)*row/ny,d=netDepth(y)*col/nx;
    return [x,y,-d,d,y];
  };
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
    draw([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],[Math.sign(x),0,0]);
}

// A loose net carries a local bulge outward and then a smaller returning
// wave. Nodes on the four stays cannot move, even for a shot in a corner.
export function response(x,y,hit,age){
  if(age<=0||age>=life)return 0;
  const edge=hit.side?Math.min(x,netDepth(y)-x):W-Math.abs(x);
  const anchor=smooth(Math.min(edge,y-.03,H-y)/(hit.side?.21:.335));
  if(!anchor)return 0;
  const r=Math.hypot(x-hit.x,y-hit.y);
  const delay=age-r/9.8;
  if(delay<=0)return 0;
  const envelope=Math.exp(-5.2*delay-1.89*r*r);
  const wave=(Math.sin(21*delay)+.24*Math.sin(35*delay))*envelope;
  return hit.power*wave*anchor*(1-smooth((age-.77)/.35));
}

// A room packet can straddle contact, and a paused or replayed frame can
// be presented more than once. Use simulation time, never wall time.
export function netMotion(){
  let hit=null,flank=null,prev=null,current=null,lateral=null;
  const displacement=(wave,u,y)=>{
    if(!wave||wave.age>=.134)return 0;
    return Math.max(0,response(u,y,wave.hit,wave.age))*(1-smooth((wave.age-.085)/.049));
  };
  function sample({phase,time,ball:b}){
    const sign=b.z<halfway?-1:1,side=b.x<centre?-1:1;
    const depth=sign*(b.z-end(sign));
    const clearance=netLimit(b.y)-depth;
    const speed=sign*b.vz;
    current=lateral=null;
    if(prev&&(time<prev.time||time-prev.time>.36||sign!==prev.sign))reset();
    if(phase!=='goal')hit=flank=null;
    else if(prev&&prev.sign===sign&&time>prev.time){
      const dt=time-prev.time;
      if(!hit&&speed<=.16&&prev.speed>0&&prev.gap<1.5&&clearance<.28){
        // First returning sample after the very low-restitution rebound.
        const t=Math.min(dt,Math.max(0,prev.gap/Math.max(1,prev.speed+NET_LEAN*prev.vy)));
        const k=clamp(t/dt);
        hit={x:prev.x+(b.x-prev.x)*k-centre,y:prev.y+(b.y-prev.y)*k,
          at:prev.time+t,sign,power:.132+.36*clamp(prev.speed/19)};
      }
      const inward=side*prev.vx;
      if(!flank&&depth>.09&&inward>.24&&side*b.vx<=0&&W-Math.abs(b.x-centre)-radius<.29){
        // A cut-back can cross the line and reach only the side curtain.
        const gap=W-radius-side*(prev.x-centre);
        const k=clamp(gap/(inward*dt));
        flank={x:prev.depth+(depth-prev.depth)*k,y:prev.y+(b.y-prev.y)*k,
          at:prev.time+dt*k,sign,side,power:.091+.28*clamp(inward/13)};
      }
    }
    prev={time,x:b.x,y:b.y,depth,gap:clearance,vx:b.vx,vy:b.vy,speed,sign};
    if(hit&&time-hit.at<life)current={hit,age:time-hit.at};
    if(flank&&time-flank.at<life)lateral={hit:flank,age:time-flank.at};
    // Carry the visible ball with the first outward stroke. Subsequent
    // rings cross the net while the ball rolls back onto the ground.
    const dx=displacement(lateral,depth,b.y),dz=displacement(current,b.x-centre,b.y);
    return dx+dz>0?{...b,x:b.x+(flank?.side??0)*dx,z:b.z+sign*dz}:b;
  }
  function reset(){prev=hit=current=flank=lateral=null;}
  return {sample,reset,get active(){return current;},get side(){return lateral;}};
}

// Only upload changed vertices during the response. The eyelets are
// fixed, so the side curtains and canopy share the original draw call.
export function animateNet(position,onEvent){
  const motion=netMotion(),nodes=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)-centre,y=position.getY(i),z=position.getZ(i);
    const sign=z<halfway?-1:1;
    if(y<=.0301||y>=H-1e-4)continue;
    const depth=sign*(z-end(sign));
    if(Math.abs(x)>=W-1e-4){
      if(depth>.0001&&depth<netDepth(y)-.0001)
        nodes.push({i,u:depth,y,rest:position.getX(i),sign,side:Math.sign(x)});
    }else if(Math.abs(depth-cordDepth(x,y))<.0001)
      nodes.push({i,u:x,y,rest:z,sign,side:0});
  }
  let moving=false,updated=-1,lastBack=null,lastSide=null;
  const move=(n,d)=>n.side?position.setX(n.i,n.rest+n.side*d):position.setZ(n.i,n.rest+n.sign*d);
  function release(){
    if(!moving)return;
    for(const n of nodes)move(n,0);
    position.needsUpdate=true;moving=false;
  }
  return {
    reset(){motion.reset();release();updated=-1;lastBack=lastSide=null;},
    display(s){
      const ball=motion.sample(s);
      if(motion.active||motion.side){
        if(updated===s.time)return ball;
        // Each curtain snaps only on its first contact. Paused frames
        // and the decaying ripples never replay the same sound.
        const back=motion.active?.hit,side=motion.side?.hit;
        const hit=back&&back!==lastBack?back:side&&side!==lastSide?side:null;
        if(hit)onEvent?.({type:'net',x:s.ball.x,y:s.ball.y,z:s.ball.z,power:hit.power});
        lastBack=back;lastSide=side;
        for(const n of nodes){
          const wave=n.side?motion.side:motion.active;
          const match=wave&&n.sign===wave.hit.sign&&(!n.side||n.side===wave.hit.side);
          move(n,match?response(n.u,n.y,wave.hit,wave.age):0);
        }
        position.needsUpdate=true;moving=true;updated=s.time;
      }else release();
      return ball;
    },
  };
}

// In 50 ms a driven ball can travel a metre before stopping. Interpolate
// to the curtain, then away, rather than cutting the corner at a rebound.
// Input and output are pitch metres. This never edits the wire records.
export function sampleNetContact(a,b,dt,k,ball){
  if(b.phase!=='goal'||dt<=0||dt>.114||k===0||k===1)return;
  const p=a.ball,q=b.ball,sign=q.z<halfway?-1:1;
  const travel=p.vz*sign;
  if(travel<=0||q.vz*sign>0||netLimit(q.y)-sign*(q.z-end(sign))>.29)return;
  const d=netLimit(p.y)-sign*(p.z-end(sign));
  if(d<-.01||d>dt*(travel+5))return;
  // The side curtain may also have stopped a diagonal ball in this
  // interval. Apply both constraints with the original substep. Correct
  // residuals gradually so the last position matches the room packet
  // after rounding, or after a bounce on turf of unknown dampness.
  const count=Math.max(1,Math.round(dt*240)),target=k*count;
  const pos={...p};
  for(let i=0;i<count;i++){
    const x=pos.x,y=pos.y,z=pos.z;
    integrateBall(pos,1/240,0);
    if(sign*(pos.z-end(sign))>radius)insideNet(pos,end(sign));
    if(i<=target&&target<i+1){
      const t=target-i;
      ball.x=x+(pos.x-x)*t;
      ball.y=y+(pos.y-y)*t;
      ball.z=z+(pos.z-z)*t;
      ball.vx=pos.vx;ball.vy=pos.vy;ball.vz=pos.vz;
    }
  }
  ball.x+=(q.x-pos.x)*k;
  ball.y=Math.max(radius,ball.y+(q.y-pos.y)*k);
  ball.z+=(q.z-pos.z)*k;
}
