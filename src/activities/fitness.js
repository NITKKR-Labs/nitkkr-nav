import {MathUtils,Vector3} from 'three';
import {createPaceRun,createCircuit,createLaps,createFreeSwim,exercises} from './fitness-model.js';
import {COURTS,GYM_STATIONS,H1_GYM_STATIONS,fieldPoint,courtPoint} from '../campus/architecture/sports-layout.js';

const pool=COURTS.swimming,angle=pool.yaw*Math.PI/180;
const {clamp,damp}=MathUtils;
const resting={move:{x:0,y:0},look:{x:0,y:0},zoom:0};
const seconds=t=>t.toFixed(1)+'s';
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const lanes=[1.25,-1.25,3.75,-3.75,6.25,-6.25];
const dataKey='kkr.pool.best';

// Choose an empty lane before joining a party in the water.
function chooseLane(social){
  const others=social.getPeers().filter(q=>['freestyle','tread'].includes(q.workout?.kind))
    .map(q=>courtPoint(pool,q.x,q.z).x);
  return lanes.find(x=>others.every(u=>Math.abs(u-x)>1.19))??lanes[others.length%lanes.length];
}
export function exerciseAt(p){
  let nearest,range=2.64;
  for(const list of [GYM_STATIONS,H1_GYM_STATIONS])for(const s of list){
    const d=distance(s,p);
    if(d<range){range=d;nearest=s;}
  }
  return nearest;
}
export function poolEdge(p){
  const local=courtPoint(pool,p.x,p.z);
  if(Math.abs(local.z)>pool.length*.5+3.68||Math.abs(local.x)>pool.width*.5+3.74)return;
  return {x:clamp(local.x,-11.35,11.35),z:clamp(local.z,-pool.length*.5+1.4,pool.length*.5-1.4),
    yaw:Math.atan2(local.x,local.z)};
}

function swim({state,settings,social,finish,arrive,player,phone}){
  const race=state.id==='swimming',lane=chooseLane(social);
  const spot=settings.entry||{x:lane,z:pool.length/2-2.34,yaw:0};
  const poolSide=fieldPoint(pool,.6,pool.length/2+2.32);
  const model=race?createLaps({length:pool.length,lane}):createFreeSwim({...pool,...spot});
  const m=model.state;
  let best=0;
  try{best=Number(localStorage.getItem(dataKey))||0;}catch{}
  if(!poolEdge(player))arrive(poolSide.x,poolSide.z,pool.yaw,.108);
  function update(dt,look,read,playing){
    if(playing){
      if(race)model.advance(dt);
      else model.advance(dt,look.yaw+angle,read.move);
    }
    const p=race?model.pose():m;
    const point=fieldPoint(pool,p.x,p.z);
    const pose={x:point.x,z:point.z,y:pool.surfaceY,yaw:p.yaw-angle,phase:p.phase,kind:p.kind};
    if(race){
      if(p.kind==='tread')pose.phase=look.time*.512;
      const n=clamp(m.lap+1,1,2);
      Object.assign(state,{
        phase:m.start?'active':'ready',action:m.start?'Stroke':'Push off',time:m.elapsed,
        score:Math.round(m.distance),display:seconds(m.elapsed),unit:'Time',progress:m.distance/model.span,
        power:m.start&&!m.turn?m.next:0,target:m.start&&!m.turn?model.cadence/.895:0,tolerance:.225,
        detail:m.start?Math.floor(m.distance)+' / '+model.span+' m · Length '+n:'Lane '+Math.round(lane/2.5+5.5)+' · '+model.span+' m',
        hint:m.turn?'Turn at the wall':m.start?m.grade+(m.streak>=2?' ×'+m.streak:'')+' · Tap in the green or hold to cruise':
          (best?'Best '+seconds(best)+' · ':'')+'Time each stroke or hold for a steady pace'
      });
      if(m.complete){
        const record=!best||m.elapsed<best;
        if(record)try{localStorage.setItem(dataKey,String(m.elapsed));}catch{}
        state.display=m.elapsed.toFixed(2)+'s';
        finish({detail:(record?'Personal best':'Finished')+' · '+model.span+' m',hint:m.strokes+' strokes · '+m.best+' in rhythm'});
      }
    }else{
      Object.assign(state,{phase:'active',action:'Swim',time:m.time,score:Math.round(m.distance),display:m.distance.toFixed(1)+' m',
        unit:'Swum',detail:m.kind==='tread'?'Treading water':'Freestyle',hint:phone?'Use the stick to swim · Drag to steer':'WASD to swim · Look to steer · X for the deck',
        progress:Math.min(1,(m.distance%pool.length)/pool.length)});
    }
    return pose;
  }
  return {model,update,yaw:race?-angle:spot.yaw-angle,free:!race,pool:true};
}
function circuit({state,settings,player,social,arrive,finish}){
  const here=exerciseAt(player);
  const stations=settings.stations||(H1_GYM_STATIONS.includes(here)?H1_GYM_STATIONS:GYM_STATIONS);
  const first=settings.first||here?.kind;
  const chosen=stations.some(s=>s.kind===first)?first:'jacks';
  const order=[chosen,...['squat','jacks','pullup','lunge'].filter(s=>s!==chosen&&stations.some(a=>a.kind===s))];
  const model=createCircuit(order),m=model.state;
  const station=()=>stations.find(a=>a.kind===m.kind);
  if(!settings.space&&!exerciseAt(player))arrive(-106.41,-301.82,270);
  function update(dt,look,read,playing){
    if(playing)model.advance(dt);
    const current=station();
    const details=exercises[m.kind];
    const msg=m.transition>0?'Next up · '+exercises[order[m.stage+1]].title:
      m.held?m.amount>=.79?'Release now':'Hold to the green':m.grade||'Hold and release in the green';
    Object.assign(state,{
      phase:m.started?'active':'ready',time:m.elapsed,score:m.score,progress:m.index/m.total,
      detail:details.title+' · '+Math.min(m.repetitions,m.index-m.stage*m.repetitions)+' / '+m.repetitions,
      hint:msg+(m.streak>1?' · ×'+m.streak:''),target:.9,power:m.held?m.amount:2*m.phase,
      tolerance:.199,action:m.held?'Release':details.verb,unit:'Points'
    });
    if(m.complete)finish({detail:m.total+' reps · '+seconds(m.elapsed),hint:m.perfect+' perfect · Best streak '+m.best});
    return {x:current.x,z:current.z,y:current.height,yaw:current.yaw,kind:current.kind,phase:m.phase,side:m.side};
  }
  return {model,update,yaw:station().yaw,pool:false};
}
function treadmill({settings,state,finish,social}){
  const model=createPaceRun(),m=model.state;
  const options=settings.options||[settings.station];
  const others=social.getPeers().filter(p=>p.indoor===settings.space&&p.workout?.kind==='jog');
  const clear=station=>others.every(p=>distance(station,p)>.66);
  const station=clear(settings.station)?settings.station:options.find(clear);
  if(!station)throw Error('All treadmills are occupied');
  const {x,z,height:y,yaw}=station;
  function update(dt,look,read,playing){
    if(playing)model.advance(dt);
    const hint=!m.started?'Hold to speed up · Release to slow down':m.streak>0?
      'On pace · '+m.streak.toFixed(1)+'s':m.pace<m.target?'Speed up':'Ease off';
    station.advance(m.strides,m);
    Object.assign(state,{
      phase:m.started?'active':'ready',action:m.held?'Release':'Accelerate',
      score:m.points,progress:m.time/model.length,remaining:model.length-m.time,time:m.time,
      detail:m.pace.toFixed(1)+' km/h · Aim for '+m.target,hint,
      power:m.pace/model.cap,target:m.target/model.cap,tolerance:2*model.tolerance/model.cap
    });
    if(m.complete)finish({detail:Math.round(m.distance)+' m · '+m.inZone.toFixed(1)+'s on pace',hint:'Longest streak · '+m.best.toFixed(1)+'s'});
    return {kind:'jog',x,y,z,yaw,phase:m.complete||m.pace<.02?.20:(m.strides+.20)%1};
  }
  return {model,update,yaw,pool:false,dispose:()=>station.advance(m.strides)};
}
export function createWorkout(options){
  const {state,settings,social,field,camera,isThird,input,walker,reduced}=options;
  social.sit(null);
  const running=state.id==='treadmill';
  const game=running?treadmill(options):state.id==='circuit'?circuit(options):swim(options);
  const {pool:swimming,free}=game;
  const direction=new Vector3(),focus=new Vector3();
  const look={yaw:game.yaw,turn:0,time:0,pitch:swimming?-.329:-.143,orbit:swimming?3.76:3.08};
  const target=swimming?0:running?-.39:Math.PI*.79;
  let lastCamera=null,pose=null,distance=look.orbit;
  walker.speed=0;
  walker.vel.set(0,0,0);
  const u=field.uniforms;
  function drive(dt,paused){
    const third=isThird();
    const playing=!paused&&state.phase!=='result';
    const read=paused?resting:input.read(dt);
    if(!paused)look.time+=dt;
    if(lastCamera!==third){
      look.turn=third?target:0;
      look.pitch=third?(swimming?-.36:running?-.287:-.161):swimming?-.027:running?-.826:-.124;
      lastCamera=third;
    }
    if(!paused){
      look.orbit=clamp(look.orbit+(read.zoom||0),1.775,swimming?6.35:3.5);
      look.pitch=clamp(look.pitch-read.look.y,-1.261,third?(swimming?-.057:.082):1.365);
      if(free)look.yaw-=read.look.x;
      else{
        look.turn-=read.look.x;
        if(!third)look.turn=clamp(look.turn,-1.476,1.476);
      }
    }
    if(state.phase!=='result'||!pose)pose=game.update(dt,look,read,playing);
    else if(swimming)pose={...pose,kind:'tread',phase:look.time*.512};
    // The indoor rack is double sided. Track from the open end
    // instead of parking the camera in the cross brace behind the bar.
    const around=settings.space&&pose.kind==='pullup'&&third?-1.571:0;
    const yaw=free?look.yaw:pose.yaw+look.turn+around;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    let pitch=look.pitch;
    if (third&&swimming) {
      // Ease above the starting blocks when looking up a lane. Rotating
      // to face the swimmer releases this constraint without a camera cut.
      const p=courtPoint(pool,pose.x,pose.z);
      const behind=Math.max(0,Math.cos(yaw+angle));
      const edge=pool.length*.5+.044-p.z;
      const fade=MathUtils.smoothstep(look.orbit*behind-edge,0,1.75);
      pitch=Math.min(pitch,-Math.atan2(1.123*behind*fade,Math.max(.6,edge)));
    }
    const flat=Math.cos(pitch);
    const pull=pose.kind==='pullup';
    const h=swimming?.095:pull?-1.014:1.045;
    focus.set(pose.x,pose.y+h,pose.z);
    let show=third;
    if(third){
      direction.set(s*flat,-Math.sin(pitch),c*flat);
      let allow=look.orbit;
      if(!swimming&&!settings.space){
        const hit=walker.castBall(focus,direction,allow,.102);
        if(hit!==null)allow=Math.max(.0,hit-.064);
      }else if(settings.space){
        for(let t=.83;t<=allow;t+=.108){
          if(!settings.free?.(pose.x+t*direction.x,pose.z+t*direction.z,.138,focus.y+t*direction.y)){
            allow=t-.138;break;
          }
        }
      }
      distance=Math.min(allow,damp(distance,allow,7,dt));
      show=distance>.879;
      camera.position.copy(focus).addScaledVector(direction,distance);
    }
    social.setWorkout({...pose,first:!show});
    if(!show){
      const eye=social.workoutEye()||focus;
      const still=reduced?.();
      camera.position.copy(eye);
      if(swimming){
        camera.position.y=pose.y+(still?.154:Math.max(.142,eye.y-pose.y+.145));
        camera.position.x-=.068*s;camera.position.z-=.068*c;
      }else{
        if(still)camera.position.y=pose.y+(pull?-.437:1.57);
        if(pull){
          // Look up to the hands from a point just behind the eyes.
          // Never cross the bar, even at the top of a repetition.
          camera.position.x=pose.x+Math.sin(pose.yaw)*.332;
          camera.position.z=pose.z+Math.cos(pose.yaw)*.332;
          pitch=clamp(pitch+.128+Math.atan2(pose.y-camera.position.y-.064,.483)*.84,-1.33,1.39);
        }
      }
    }
    const fov=(show?55:pull?85:73)+(camera.aspect<.8?(running&&!show?39:12):0);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.rotation.set(pitch,yaw,0);
    camera.updateMatrixWorld();
    u.uWalker.value.w=0;
    if(swimming&&u.uSwimmer)u.uSwimmer.value.set(pose.x,pose.z,pose.yaw,pose.kind==='freestyle'?1:.32);
  }
  return {drive,model:game.model,press:game.model.press,release:game.model.release,
    dispose(){
      game.dispose?.();
      social.setWorkout(null);
      if(swimming&&u.uSwimmer)u.uSwimmer.value.w=0;
      input.release();
    }};
}
