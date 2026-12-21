import {alignFlight,followSurvey,createReferences,sourceSelection} from './flight-reference.js';
import recordings from './tracks.json';
import {WALK} from '../campus/map.js';

export const flights=recordings.map(f=>({...f,duration:f.path.at(-1)[0]}));
const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,x)=>{const q=limit((x-a)/(b-a),0,1);return q*q*(3-2*q);};
const r=Math.PI/180;
const clampTurn=d=>Math.atan2(Math.sin(d*r),Math.cos(d*r))/r;

// Non-uniform cubic Hermite interpolation. The monotonic limiter avoids
// overshooting a stop or backing up over a corner. Imported yaw is unwrapped.
export function sample(flight,time){
  const path=flight.path,n=path.length-1;
  let i=0;
  while(i<n-1&&path[i+1][0]<time)i++;
  const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(n,i+2)];
  const interval=c[0]-b[0],t=limit((time-b[0])/interval,0,1);
  function interp(index){
    const dy=c[index]-b[index];
    const tangent=(a,b)=>(a*b>0)?2*a*b/(a+b):0;
    const s1=tangent((b[index]-a[index])*interval/(b[0]-a[0]||interval),dy);
    const s2=tangent(dy,(d[index]-c[index])*interval/(d[0]-c[0]||interval));
    return b[index]+dy*t*t*(3-2*t)+s1*t*(1-t)*(1-t)-s2*t*t*(1-t);
  }
  const pitch=interp(5);
  let turn=interp(4);
  // The final survey spins around its down-facing gimbal. Keep the horizon
  // steady as it tips vertically down, then rejoin the closest full turn.
  if(flight.id===21&&time>168){
    const fixed=path[84][4];
    turn=fixed+clampTurn(path.at(-1)[4]-fixed)*smooth(190,224,time);
  }
  return {x:interp(1),y:Math.max(1.29,interp(2)),z:interp(3),turn,pitch:limit(pitch,-89.89,87),fov:54};
}
export const CHAPTERS=[
  [19,78,'Hostel courtyards','The southern loop'],
  [4,63,'Golden Jubilee','The roof trusses'],
  [9,103,'Beyond the pitch','Looking west'],
  [12,84,'Flag lawn','Over the main building'],
  [21,2,'Western residences','Across the trees'],
  [1,62,'The entrance','Along the avenue'],
];

export function createFlight({input,player,camera,notify},onChange){
  let mode='',flight=null,view=null,t=0,rate=1,running=false,vert=0;
  let shiftX=0,shiftY=0,zoom=0,velocity={x:0,y:0,z:0};
  const refs=createReferences({notify,onChange:()=>{if(flight)aim();onChange();},
    getState:()=>({time:t,rate,running})});
  function stopMedia(){refs.clear();if(flight)aim();onChange();}
  function aim(){
    view=sample(flight,t);
    if(refs.mode==='wipe'){
      view=alignFlight(view,flight.id,t,camera.aspect,refs.aspect);
      return;
    }
    view=followSurvey(view,flight.id,t);
    view.turn+=shiftX;
    view.pitch=limit(view.pitch+shiftY,-89.9,89);
    view.fov=limit(54+zoom,22,88);
  }
  function play(id,start=0,speed=1){
    flight=flights.find(f=>f.id===+id)||flights[0];
    mode='survey';running=true;rate=speed;
    shiftX=shiftY=zoom=vert=0;
    t=limit(start,0,flight.duration);
    refs.open(flight.id);aim();onChange();
  }
  function free(){
    refs.clear();mode='free';
    if(!view)view={x:player.x,y:Math.max(14,player.y+8),z:player.z,turn:-player.yaw/r,pitch:-18,fov:59};
    flight=null;vert=0;t=0;
    velocity={x:0,y:0,z:0};running=false;
    onChange();
  }
  function stop(){
    if(!mode)return;
    refs.clear();view=flight=null;mode='';running=false;vert=0;onChange();
  }
  function update(dt,paused){
    if(!mode)return;
    if(paused){
      refs.pause();
      return;
    }
    const control=input.read(dt);
    if(mode==='survey'){
      if(running){
        t=refs.advance(t,dt,rate);
        if(t>=flight.duration){t=flight.duration;running=false;refs.sync();onChange();}
      }
      if(refs.mode==='wipe'){aim();return;}
      shiftX+=control.look.x/r;
      shiftY=limit(shiftY-control.look.y/r,-107,131);
      zoom=limit(zoom+control.zoom*3,-32,34);
      aim();return;
    }
    const k=input.keys;
    const dx=control.move.x,dz=control.move.y;
    const dy=limit(vert+Number(k.has('KeyE')||k.has('Space'))-Number(k.has('KeyQ')||k.has('KeyC')),-1,1);
    const speed=control.walk?3:control.sprint?51:15.5;
    view.turn+=control.look.x/r;
    view.pitch=limit(view.pitch-control.look.y/r,-89.9,89);
    view.fov=limit(view.fov+control.zoom*3,22,88);
    const angle=view.turn*r,c=Math.cos(angle),s=Math.sin(angle);
    const lag=1-Math.exp(-dt*7.15);
    velocity.x+=((dx*c+dz*s)*speed-velocity.x)*lag;
    velocity.y+=(dy*speed*.62-velocity.y)*lag;
    velocity.z+=((dx*s-dz*c)*speed-velocity.z)*lag;
    view.x=limit(view.x+velocity.x*dt,WALK.x0,WALK.x1);
    view.z=limit(view.z+velocity.z*dt,WALK.z0,WALK.z1);
    view.y=limit(view.y+velocity.y*dt,1.16,480);
  }
  function compare(files,el){
    if(!files?.length||!flight)return;
    const selection=sourceSelection(files,flights,flight.id);
    if(!selection.id)return notify('Choose a numbered flight or one matching video.');
    refs.choose(selection,el);
    if(selection.id!==flight.id){
      play(selection.id);
      notify('Switched to '+flight.title);
    }else{
      shiftX=shiftY=zoom=0;
      refs.open(flight.id);aim();onChange();
    }
  }
  function swapComparison(){
    refs.toggle();reset();onChange();
  }
  function toggle(){
    if(!flight)return;
    if(!running&&t>=flight.duration){t=0;aim();}
    running=!running;refs.sync();onChange();
  }
  function seek(time){if(!flight)return;t=limit(+time,0,flight.duration);aim();refs.sync();onChange();}
  function speed(value){rate=limit(+value,.25,8);refs.sync();onChange();}
  function reset(){shiftX=shiftY=zoom=0;if(flight)aim();else if(view)view.fov=59;}
  return {play,free,stop,update,seek,speed,compare,stopMedia,reset,toggle,swapComparison,
    get comparison(){return refs.mode;},get clipCount(){return refs.count;},
    rise:amount=>vert=amount,get mode(){return mode;},get rate(){return rate;},get running(){return running;},
    get time(){return t;},get view(){return view;},get flight(){return flight;},get video(){return refs.video;}};
}
