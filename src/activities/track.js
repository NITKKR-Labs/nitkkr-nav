import * as T from 'three';
import {COURTS} from '../campus/architecture/sports-layout.js';
import {AQUA,SUN,WHITE,batch,chevron,celebration} from './art.js';

const track=COURTS.track;
const a=track.width*0.5,b=track.length*0.5;
const TAU=Math.PI*2;
const checkpoints=24;
const recordKey='nit.track.splits.v1';
const clamp=t=>Math.max(0,Math.min(1,t));

// Interpolate by distance. Equal angular steps on this long oval would put a
// checkpoint almost twice as far away on the straight as around the bend.
export function buildLap(){
  const n=1024, distances=new Float32Array(n+1);
  for(let i=1;i<=n;i++){
    const t=(i-0.5)*TAU/n;
    distances[i]=distances[i-1]+Math.hypot(a*Math.sin(t),b*Math.cos(t))*TAU/n;
  }
  const length=distances[n];
  let sample=1;
  const gates=Array.from({length:checkpoints+1},(_,i)=>{
    const metres=length*i/checkpoints;
    while(sample<n && distances[sample]<metres)sample++;
    const part=(metres-distances[sample-1])/(distances[sample]-distances[sample-1]);
    const t=(sample-1+part)*TAU/n;
    const yaw=Math.atan2(a*Math.sin(t),b*Math.cos(t));
    const x=track.x-a*Math.cos(t),z=track.z+b*Math.sin(t);
    return {x,z,yaw,dx:Math.sin(yaw),dz:Math.cos(yaw)};
  });
  return {length,gates};
}
const lap=buildLap();

function bestSplits(){
  try {
    const best=JSON.parse(window.localStorage.getItem(recordKey));
    if(best?.length===checkpoints && best.every((x,k)=>Number.isFinite(x) && x>(best[k-1]??0)))return best;
  }catch{}
  return null;
}

export function createTrack({state,root,field,player,arrive,finish,stop,feedback,reduced}){
  const marks=batch(root,field,new T.BoxGeometry(),84,'Track flags',true);
  const streamers=celebration(root,field,reduced);
  const {length,gates}=lap;
  const start=gates[0],best=bestSplits(),splits=[];
  const floor=track.surfaceY;
  const width=track.lanes*track.laneWidth*0.5;
  let next=1,clock=0,splitUntil=0,prevX=start.x,prevZ=start.z,offCourse=false;
  arrive(start.x,start.z,180);
  Object.assign(state,{phase:'ready',total:checkpoints,action:'Start lap',
    hint:'Start the clock or run forward. Pass between each pair of flags.',
    detail:best?'Best '+best.at(-1).toFixed(2)+' s':Math.round(length)+' m lap'});

  function press(){
    if(state.phase!=='ready')return false;
    Object.assign(state,{phase:'playing',attempt:1,action:'',detail:'',hint:'Follow the flags around the oval.'});
    return true;
  }

  function draw(){
    marks.reset();
    for(let n=next;n<=Math.min(checkpoints,next+3);n++){
      const g=gates[n], stripe=n===checkpoints?SUN:n===next?AQUA:WHITE;
      const h=n===next?1.96:1.27;
      for(const s of [-1,1]){
        const x=g.x+s*width*g.dz,z=g.z-s*width*g.dx;
        marks.place(x,floor+h*0.5,z,0.055,h,0.055,g.yaw,stripe);
        marks.place(x,floor+0.087,z,0.32,0.15,0.32,g.yaw,stripe);
        marks.place(x+s*g.dz*0.3,floor+h-0.16,z-s*g.dx*0.3,0.61,0.32,0.025,
          g.yaw+0.19*Math.sin(clock*3+n),stripe);
      }
      if(n===next){
        for(let j=0;j<13;j++){
          const d=(j-6)*width/6.5;
          marks.place(g.x+d*g.dz,floor+0.022,g.z-d*g.dx,0.35,0.018,0.13,g.yaw,stripe);
        }
      }
      const p=gates[n-1];
      const yaw=Math.atan2(g.x-p.x,g.z-p.z);
      for(let j=1;j<4;j++){
        const t=j/4;
        chevron(marks,p.x+(g.x-p.x)*t,floor+0.037,p.z+(g.z-p.z)*t,yaw,1.15,stripe);
      }
    }
    marks.flush();
  }

  function update(dt){
    clock+=dt;
    const moved=Math.hypot(player.x-prevX,player.z-prevZ);
    if(moved>5){stop();return;}
    const g=gates[next],p=gates[next-1];
    let dx=player.x-p.x,dz=player.z-p.z;
    if(state.phase==='ready' && dz>0.43)press();
    const running=state.phase==='playing';
    if(running)state.time+=dt;
    const u=g.x-p.x,v=g.z-p.z;
    const projected=clamp((dx*u+dz*v)/(u*u+v*v));
    const far=Math.hypot(dx-u*projected,dz-v*projected)>width+0.85;
    const along=(player.x-g.x)*g.dx+(player.z-g.z)*g.dz;
    const across=(player.x-g.x)*g.dz-(player.z-g.z)*g.dx;
    const before=(prevX-g.x)*g.dx+(prevZ-g.z)*g.dz;
    prevX=player.x;prevZ=player.z;
    state.progress=(next-1+projected)/checkpoints;
    if(running){
      state.hint=far?'Return to the highlighted flags.':'Follow the flags around the oval.';
      if(clock>splitUntil) state.detail=Math.floor(length*state.progress)+' / '+Math.round(length)+' m';
      const crossed=Math.abs(across)<=width+0.18 && (Math.abs(along)<0.54 || (before<0 && along>=0));
      // One judgement per sector. Leaving the lane costs the streak
      // once. Returning to the same gate cannot earn it back.
      if(feedback&&!offCourse&&(far||crossed)){
        const seconds=Math.max(.001,state.time-(splits.at(-1)??0));
        const pace=clamp(Math.hypot(u,v)/(seconds*7));
        const line=clamp(1-Math.abs(across)/width);
        const clean=!far&&along>=before;
        const speed=Math.min(7,moved/Math.max(.001,dt));
        feedback({kind:'skill',surface:'rubber',x:player.x,z:player.z,y:floor,ground:floor,
          vx:player.vx??speed*g.dx,vy:0,vz:player.vz??speed*g.dz,force:speed/7,
          quality:clean?pace*(.7+.3*line):0,result:clean?'clean':'miss',
          label:!clean?'Off track':next===checkpoints?'Finish':pace>.9?'Fast split':'Checkpoint'});
        offCourse=true;
      }
      if(crossed) {
        offCourse=false;
        const split=state.time;
        splits.push(split);
        const diff=best?split-best[next-1]:0;
        state.detail=best?(diff>0?'+':'')+diff.toFixed(2)+' s vs best':split.toFixed(2)+' s split';
        splitUntil=clock+1.48;
        state.score=next;
        if(next===checkpoints){
          const improved=!best || split<best.at(-1);
          if(improved)try{window.localStorage.setItem(recordKey,JSON.stringify(splits));}catch{}
          streamers.start(g.x,1.4,g.z);
          finish({detail:split.toFixed(2)+' s',hint:improved?'Personal best!':'Best lap '+best.at(-1).toFixed(2)+' s'});
          return;
        }
        next++;state.attempt=next;
      }
    }
    draw();
  }
  draw();
  return {press,update,after:streamers.update,dispose(){marks.dispose();streamers.dispose();}};
}
