// The north-end passing station and the small-sided game share a pitch,
// never a ball. All coordinates are in the football ground's local metres.
// The two captains and the learners are fictional students.
import {crowdStride} from '../figure/strides.js';
import {PASSING_NUMBERS} from './kit-numbers.js';
export const LESSON = Object.freeze({
  from:18,to:20,rounds:6,
  points:[{x:6.8,z:-14.7},{x:1.76,z:-21.4},{x:11.87,z:-21.44},{x:6.9,z:-26.3}],
  // Same order as the positions above and the kit assignment below.
  numbers:PASSING_NUMBERS,
  // Short versions of the demonstration cues for people watching on foot.
  tips:['Plant your other foot','Softer on short passes','Look up before kicking',
    'Turn towards the receiver','Aim for the far foot','Through the gate'],
});
const clamp=x=>Math.max(0,Math.min(1,x));
const blend=x=>(x=clamp(x),x*x*(3-2*x));
const mix=(a,b,t)=>a+(b-a)*t;
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const aim=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const step=1/120;
export const practiceHour=hour=>hour>=LESSON.from&&hour<LESSON.to;
export function eveningSession(hour,weather){
  return practiceHour(hour)&&!['storm','snow'].includes(weather?.id)&&!(weather?.rain>.54);
}

export const shirt=id=>'#'+LESSON.numbers[id];
const cues=[
  'Watch the first pass. Plant your other foot beside the ball.',
  'A shorter pass now. Ease off the power.',
  'Look up. Find '+shirt(3)+' in the middle.',
  'Turn towards '+shirt(2)+'. Keep it low.',
  'Aim for the far foot. Give '+shirt(1)+' space.',
  'Through the gate to '+shirt(3)+'.',
];
const targets=[1,2,3,2,1,3];
const adjusted=[0,1.65,.28,-1.42,-1.82,-.48];
const placement=(id,yaw,at)=>{
  // Boot at (-.145, .367) in the player's local horizontal plane.
  const c=Math.cos(yaw),s=Math.sin(yaw);
  id.x=at.x+.145*c-.367*s;
  id.z=at.z-.145*s-.367*c;
};
export function bootOf(p){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:p.x-.145*c+.367*s,z:p.z+.145*s+.367*c};
}

// Return passes slow on turf. Compute launch speed at a chosen distance,
// then sample the decelerating roll. Both contacts use the same final
// position. An underhit pass draws the partner out to meet it.
export function createLesson({interactive=false,wet=0,onEvent=()=>{}}={}){
  const pts=LESSON.points.map(p=>({...p}));
  const players=pts.map((p,i)=>({id:i,x:0,z:0,speed:0,phase:i*.21,
    yaw:aim(p,pts[i===1?3:1]),workout:null}));
  const ball={...pts[1],y:.11,vx:0,vy:0,vz:0};
  const s={players,ball,phase:interactive?'ready':'turn',time:0,owner:1,to:3,
    shot:0,round:0,score:0,clean:0,total:LESSON.rounds,streak:0,
    power:0,target:0,tolerance:.133,feedback:'',cue:cues[0],coach:1,caller:3};
  let remain=0,age=0,flight=null,planned=null,turnTime=1.28,prev=2;
  let error=0,pressed=false,lastAction=0,applause=-1,extraTouch=0;
  const decel=1.73-.46*clamp(wet);
  const begin=phase=>{s.phase=phase;age=0;};
  function plan(receiver){
    s.to=s.caller=receiver;
    const goal=LESSON.points[receiver];
    const adjust=s.owner===0?adjusted[s.round]:0;
    const dx=receiver===3?-.12:receiver===1?.36:-.36;
    // Take a few steps to show for the pass. The move begins before
    // the kick and finishes with time to settle on the standing foot.
    const spot={x:goal.x+adjust*dx,z:goal.z+adjust};
    const d=distance(pts[s.owner],spot);
    const angle=aim(pts[s.owner],spot);
    const start=pts[receiver];
    turnTime=Math.max(.847,Math.abs(wrap(angle-players[s.owner].yaw))*.294,
      distance(start,spot)/1.58)+(s.shot===0?.53:0);
    planned={angle,spot,from:{...start},length:d};
    if(s.owner===0){
      // The captain demonstrating is free to gesture. The player being
      // addressed steps into space and calls with one hand instead.
      s.coach=receiver===1?2:receiver===2?1:s.round%2?2:1;
      s.cue=cues[s.round];
      s.target=clamp(.121+.0475*d-.045*clamp(wet));
      s.tolerance=.138-s.round*.009;
      s.power=0;
    }
    begin('turn');
  }
  function launch(){
    const a={...pts[s.owner]},b=planned.spot,d=planned.length;
    const offset=error*1.86;
    const len=d+offset;
    const speed=Math.max(4.22,5.1+.318*d+error*3.9);
    const duration=2*len/(speed+Math.sqrt(speed*speed-2*decel*len));
    const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d;
    const dest={x:a.x+dx*len,z:a.z+dz*len};
    flight={a,dx,dz,dest,len,duration,speed};
    s.shot++;
    begin('roll');
    onEvent({type:'kick',x:a.x,z:a.z,player:s.owner,speed});
  }
  function receive(){
    const who=s.owner;
    Object.assign(ball,flight.dest,{vx:0,vy:0,vz:0,y:.11});
    Object.assign(pts[s.to],flight.dest);
    prev=who;
    s.owner=s.to;
    if(!who){
      const off=Math.abs(error);
      const clean=off<=s.tolerance;
      const perfect=off<.046;
      const points=perfect?3:clean?2:off<.221?1:0;
      s.clean+=Number(clean);
      s.round++;
      s.streak=clean?s.streak+1:0;
      s.score+=points;
      s.feedback=perfect?'Right on the instep · +3':clean?'Good weight · +2':
        (error<0?'A bit short. Use more power.':'Too firm. Ease off sooner.')+(points?' +1':'');
      if(clean){applause=s.coach;lastAction=s.time;}
      onEvent({type:'feedback',player:who,points,round:s.round,x:ball.x,z:ball.z});
    }else onEvent({type:'trap',player:s.owner,x:ball.x,z:ball.z});
    begin('trap');
  }
  function decide(){
    if(s.round===s.total){
      if(interactive){
        begin('done');
        onEvent({type:'done',score:s.score});
        return;
      }
      s.round=0;s.score=0;s.streak=0;s.clean=0;
    }
    if(!s.owner){plan(targets[s.round]);return;}
    // A demonstration across the triangle, then short wall passes and
    // occasional changes of side so both captains get a turn teaching.
    if(s.shot===1){plan(2);return;}
    if(!prev&&(s.round===2||s.round===4)&&!extraTouch){
      extraTouch=1;plan(s.owner===2?1:2);return;
    }
    extraTouch=0;
    plan(0);
  }
  function pass(){
    if(s.phase!=='charge'&&s.phase!=='weight')return false;
    pressed=false;
    error=s.power-s.target;
    s.power=0;s.target=0;
    begin('strike');
    return true;
  }
  function press(){
    if(s.phase==='ready'){plan(3);return true;}
    if(s.phase!=='weight')return false;
    pressed=true;begin('charge');return true;
  }
  function motion(){
    const t=s.time;
    for(const p of players){
      const i=p.id,k=pts[i],owner=s.owner===i,receiver=!owner&&s.to===i;
      const passMove=s.phase==='roll',turn=s.phase==='turn';
      const gate=s.phase==='trap'||s.phase==='done';
      const oldX=p.x,oldZ=p.z;
      let to=aim(k,pts[owner?(s.phase==='ready'?3:s.to===i?prev:s.to):s.owner]);
      let kind=i===0||i===3?'listen':'watch',u=(p.id*.253+t*.139)%1;
      let jog=false;
      if(owner){
        if(s.phase==='trap'){
          kind='trap';u=.5+.499*clamp(age/.294);
        }
        if(turn)to=planned.angle;
        if(s.phase==='strike'){kind='instep';u=.5*clamp(age/.258);}
        if(passMove&&age<.258){kind='instep';u=.5+.499*age/.258;}
        if(!gate&&(passMove||s.phase==='strike'||s.phase==='weight'||s.phase==='charge')){
          p.yaw=planned.angle;to=p.yaw;
        }
      }else if(receiver){
        if(turn){
          const progress=blend(age/(turnTime*.77));
          k.x=mix(planned.from.x,planned.spot.x,progress);
          k.z=mix(planned.from.z,planned.spot.z,progress);
          jog=age<turnTime*.77;
        }
        if(passMove){
          const progress=blend(age/(flight.duration-.292));
          k.x=mix(planned.spot.x,flight.dest.x,progress);
          k.z=mix(planned.spot.z,flight.dest.z,progress);
          const before=flight.duration-age;
          if(before<.26){kind='trap';u=.5*clamp(1-before/.26);}
          else jog=true;
        }
      }
      if(i===applause&&t-lastAction<1.44&&!owner&&!receiver){
        kind='applaud';u=(t-lastAction)/1.44;
      }else if(i===s.coach&&!owner&&!receiver&&s.owner===0&&!gate&&!passMove){
        kind='coach';u=(.17+t*.37+i*.21)%1;
        to=aim(k,pts[0]);
      }else if(receiver&&i!==0&&!gate&&!passMove&&s.phase!=='ready'){
        // Settle before the ball leaves the learner's foot. The receiving
        // hand drops as the trap begins. Never interrupt a running step.
        kind='beckon';u=(t*.68+i*.27)%1;
      }else if(!owner&&!receiver&&(passMove||turn)){
        // Spectators look across the triangle as the pass travels.
        to=passMove?aim(k,ball):to;
      }
      const diff=wrap(to-p.yaw);
      p.yaw+=Math.sign(diff)*Math.min(Math.abs(diff),step*5.21);
      placement(p,p.yaw,k);
      if(!owner&&!receiver&&s.phase!=='trap'&&s.phase!=='done'){
        // Off the ball, shift weight a few centimetres while listening.
        const lean=.015*Math.sin(t*1.58+i)*blend(age*4);
        p.x+=lean*Math.cos(p.yaw);p.z-=lean*Math.sin(p.yaw);
      }
      p.speed=Math.min(3.9,Math.hypot(p.x-oldX,p.z-oldZ)/step);
      if(jog&&p.speed>.385){
        p.phase=(p.phase+step*p.speed/crowdStride(p.speed))%1;
        p.workout=null;
      }else{
        p.workout??={};
        p.workout.kind=kind;p.workout.phase=clamp(u);
      }
    }
  }
  function tick(){
    s.time+=step;age+=step;
    if(s.phase==='done'||s.phase==='ready'){motion();return;}
    if(s.phase==='turn'&&age>=turnTime){
      if(!s.owner&&interactive)begin('weight');
      else {error=s.owner?.007*Math.sin(s.shot):.046*Math.sin(s.shot*1.17);begin('strike');}
    }else if(s.phase==='charge'){
      s.power=clamp(age/1.31);
      if(s.power>=1)pass();
    }else if(s.phase==='strike'&&age>=.258)launch();
    else if(s.phase==='roll'){
      const {a,dx,dz,speed,duration}=flight;
      const travel=age*(speed-.5*decel*age);
      const v=speed-decel*age;
      ball.x=a.x+travel*dx;ball.z=a.z+travel*dz;
      ball.y=.11+.007*Math.abs(Math.sin(travel*2.5))*Math.sin(Math.PI*age/duration);
      ball.vx=v*dx;ball.vz=v*dz;
      if(age>=duration)receive();
    }else if(s.phase==='trap'&&age>=.298)decide();
    motion();
  }
  for(const p of players)placement(p,p.yaw,pts[p.id]);
  if(!interactive)plan(3);
  motion();
  return {state:s,press,release:()=>pressed&&pass(),advance(dt){
    remain+=Math.max(0,Math.min(dt,1));
    while(remain>=step-1e-10){tick();remain-=step;}
  }};
}
