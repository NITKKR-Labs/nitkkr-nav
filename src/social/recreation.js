// Sports practice uses the same palette, motion sampler, culling, and two
// student batches as walkers. No additional scene objects when off site.
import {crowdStride} from '../figure/strides.js';
import {COURTS,GYM_STATIONS,courtPoint,fieldPoint} from '../campus/architecture/sports-layout.js';
import {clothing} from './appearance.js';
import {COLORS} from './protocol.js';
import {createHalfCourt} from './half-court.js';
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const near=(p,goal,d)=>!!p&&Math.abs(goal.x-p.x)<d&&Math.abs(goal.z-p.z)<d;
const wetWeather=id=>id==='storm'||id==='snow';

function athlete(i){
  const body=i%2;
  const look=clothing({body,hair:[0,2,1,8,6,4,5,7][i%8],glasses:false,pack:false,
    skin:(i+1)%6,shirt:2,pants:2,bottom:2});
  return {ground:true,color:COLORS[[2,1,0,5,11,4,6,9][i%8]],look,style:(i*.233+.073)%1,
    x:0,y:0,z:0,speed:0,yaw:0,phase:0,standoff:0,workout:{kind:null,phase:0}};
}

function warmup(i,court,x,z,yaw,kind){
  const p=athlete(i);
  const spot=fieldPoint(court,x,z);
  Object.assign(p,spot,{y:court.surfaceY,yaw:yaw-court.yaw*Math.PI/180});
  p.workout.kind=kind;
  // Free flight between contacts under gravity. Vary the apex a little
  // between athletes, and match the cycle length to it.
  p.workout.rise=kind==='dribble'?.831+.119*p.style:.543+.182*p.style;
  p.period=Math.sqrt(8*p.workout.rise/9.81);
  return p;
}

export function ballHeight(workout){
  if(workout.ball)return workout.ball.y;
  const {kind,phase,rise}=workout;
  return (kind==='dribble'?.122:.249)+4*rise*phase*(1-phase);
}

function swimLaps(elapsed,group,nearby,state){
  // The six centre lanes belong to players. Each outer swimmer has a
  // different cadence and pauses briefly on the open turn.
  const layout=COURTS.swimming;
  const bearing=-layout.yaw*Math.PI/180;
  const length=layout.length-2.76;
  const swimmers=[];
  if(state?.workout&&near(state.workout,layout,29))swimmers.push(courtPoint(layout,state.workout.x,state.workout.z));
  for(const peer of state?.peers??[]){
    if(peer.workout&&near(peer,layout,29))swimmers.push(courtPoint(layout,peer.x,peer.z));
  }
  for(let i=0;i<group.length;i++){
    const p=group[i];
    const lapTime=length/(1.07+.149*i);
    const turnTime=1.54,period=lapTime+turnTime;
    const lapse=(elapsed+period*(.239+.637*i))%(2*period);
    const half=lapse>=period;
    const t=lapse%period;
    const turn=clamp((t-lapTime)/turnTime);
    const direction=half?-1:1;
    const z=direction*length*(Math.min(1,t/lapTime)-.5);
    const lane=[-11.25,-8.75,8.75,11.25][i];
    let shift=0;
    for(const visitor of swimmers){
      const side=visitor.x-lane;
      const avoid=smooth((4.19-Math.abs(visitor.z-z))/2.87)*smooth((1.25-Math.abs(side))/.94);
      if(avoid>Math.abs(shift))shift=side>0?-avoid:avoid;
    }
    const foot=fieldPoint(layout,lane+.648*shift,z);
    p.x=foot.x;p.z=foot.z;p.y=layout.surfaceY;
    p.yaw=bearing+(half?Math.PI:0)+Math.PI*smooth(turn);
    p.ground=false;
    p.workout.kind=turn>0?'tread':'freestyle';
    p.workout.phase=turn>0?turn:(t*(.546+.071*i)+p.style)%1;
    nearby.push(p);
  }
}

function exercise(dt,t,athletes,nearby,player,state){
  for(let i=0;i<athletes.length;i++){
    const p=athletes[i],spot=GYM_STATIONS[i];
    const claimed=near(state?.workout,spot,1.2)||
      state?.peers?.some(peer=>peer.workout&&!peer.indoor&&near(peer,spot,1.2));
    if(claimed){
      p.standoff=1;
      continue;
    }
    const busy=near(player,spot,3.55)||near(state?.workout,spot,2.1)||
      state?.peers?.some(peer=>!peer.indoor&&near(peer,spot,2.35));
    // Give way to a visitor approaching a station. Pause between sets
    // facing the apparatus, so the cones and pullup rail remain free.
    const stage=(t+47*p.style)%(37+2*i);
    const wait=busy||stage>27+i;
    const prev=p.standoff;
    p.standoff=clamp(prev+(wait?1:-1)*dt*.84);
    const move=smooth(p.standoff);
    p.ground=true;
    p.x=spot.x-1.86*move;p.z=spot.z+.223*move;
    p.yaw=spot.yaw+Math.PI;
    if(p.standoff>0){
      p.workout=null;
      p.y=.046;
      p.speed=dt?Math.abs(move-smooth(prev))*1.86/dt:0;
      if(p.speed>.083&&wait)p.yaw+=Math.PI;
      p.phase=(p.phase+dt*(p.speed>.1?p.speed/(crowdStride(p.speed)*(p.look?.scale??1)):.25))%1;
    }else{
      p.y=spot.height;
      p.speed=0;
      p.workout??={};
      p.workout.kind=spot.kind;
      p.workout.phase=stage*({jacks:.894,pullup:.343,squat:.428}[spot.kind])%1;
    }
    nearby.push(p);
  }
}

export function practice(activity,options){
  const lane=[0,1,2,3].map(athlete);
  const gym=GYM_STATIONS.map((_,i)=>athlete(i+4));
  const wings=[athlete(0),athlete(3)],play=createHalfCourt(wings,options);
  const team=[
    warmup(2,COURTS.football,19.06,14.76,2.17,'juggle'),
    warmup(5,COURTS.football,-23.86,-5.1,.91,'juggle'),
  ];
  function fill(dt,t,eye,far,nearby,player,state,weather,hour){
    if(hour<5.4||hour>=21||wetWeather(weather?.id)||weather?.rain>.54)return;
    if(near(eye,COURTS.basketball,far+14)&&activity?.()!=='basketball'&&
      !state?.peers?.some(p=>!p.indoor&&p.courtPose?.sport==='basketball')){
      play(dt,t,player,state,eye);
      nearby.push(...wings);
    }
    if(hour>=20.9)return;
    if(near(eye,COURTS.swimming,far+27)&&hour>6.35&&hour<19.74&&(weather?.temp??26)>14){
      swimLaps(t,lane,nearby,state);
    }
    if(near(eye,GYM_STATIONS[0],far+5))exercise(dt,t,gym,nearby,player,state);
    for(const p of team){
      if(!near(eye,p,far)||near(player,p,1.33)||state?.peers?.some(peer=>!peer.indoor&&near(peer,p,1.28)))continue;
      p.workout.phase=(t/p.period+p.style)%1;
      nearby.push(p);
    }
  }
  return {fill,stats:{swimmers:lane.length,exercising:gym.length,players:team.length+wings.length}};
}

