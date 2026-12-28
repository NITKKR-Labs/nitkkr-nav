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

// Mirrored contacts in the workout rig occur half a cycle apart. Their
// local +Z points down the lane, opposite the camera's forward yaw.
function contactSide(from,to,entry){
  const crossed=t=>from<=to?from<t&&t<=to:from<t||t<=to;
  return crossed(entry)?-1:crossed(entry+.5)?1:0;
}
function contact(p,side,reach,speed,vy){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:p.x-side*c-reach*s,y:p.y,z:p.z+side*s-reach*c,ground:p.y,
    vx:-speed*s,vy,vz:-speed*c};
}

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

function swim({state,settings,social,finish,arrive,player,phone,feedback}){
  const race=state.id==='swimming',lane=chooseLane(social);
  const spot=settings.entry||{x:lane,z:pool.length/2-2.34,yaw:0};
  const poolSide=fieldPoint(pool,.6,pool.length/2+2.32);
  const model=race?createLaps({length:pool.length,lane}):createFreeSwim({...pool,...spot});
  const m=model.state;
  const laneScale=race?2*model.pose().z/pool.length:1;
  let best=0;
  try{best=Number(localStorage.getItem(dataKey))||0;}catch{}
  if(!poolEdge(player))arrive(poolSide.x,poolSide.z,pool.yaw,.108);
  function press(){
    const prior=m.strokes,error=race?Math.abs(m.elapsed-m.entry-model.cadence):0;
    const accepted=model.press();
    // The first push, a held cruise and taps rejected by the stroke
    // debounce must never score. A new manual entry is judged once.
    if(feedback&&race&&prior>0&&m.strokes>prior){
      const p=model.pose(),point=fieldPoint(pool,p.x,p.z);
      feedback({kind:'skill',surface:'water',...point,y:pool.surfaceY,ground:pool.surfaceY,
        vx:-m.speed*Math.sin(p.yaw-angle),vy:0,vz:-m.speed*Math.cos(p.yaw-angle),
        force:clamp(m.speed/2.53,0,1),quality:clamp(1-error/.26,0,1),
        result:(m.streak||m.grade==='In rhythm')?'clean':'miss',label:m.grade});
    }
    return accepted;
  }
  function update(dt,look,read,playing){
    const phase=race?m.stroke:m.phase,turn=m.turn;
    if(playing){
      if(race)model.advance(dt);
      else model.advance(dt,look.yaw+angle,read.move);
    }
    const p=race?model.pose():m;
    const point=fieldPoint(pool,p.x,p.z);
    const pose={x:point.x,z:point.z,y:pool.surfaceY,yaw:p.yaw-angle,phase:p.phase,kind:p.kind};
    if(feedback&&playing&&p.kind==='freestyle'){
      // Fingertips break the surface just before the wrist. Use the
      // swimmer's actual speed rather than the button cadence.
      const side=contactSide(phase,p.phase,.4625);
      if(side||turn>0){
        const stride=race?2.095:2.12,speed=race?m.speed:((p.phase-phase+1)%1)*stride/dt;
        // Account for distance already travelled since the hand hit the
        // water, including the clearance at either end of a timed lane.
        const after=(p.phase-(side>0?.9625:.4625)+1)%1;
        const impact=contact(pose,side*.192,side?1.192-after*stride*laneScale:-.92,speed,-1.47*speed/stride);
        const local=courtPoint(pool,impact.x,impact.z);
        const x=pool.width/2-.07,z=pool.length/2-.07;
        const at=fieldPoint(pool,clamp(local.x,-x,x),clamp(local.z,-z,z));
        feedback({kind:'swim',surface:'water',...impact,...at,quality:0,
          force:clamp(speed/2.53*(side?.78:1),0,1)});
      }
    }
    if(race){
      if(p.kind==='tread')pose.phase=look.time*.512;
      const n=clamp(m.lap+1,1,2);
      Object.assign(state,{
        phase:m.start?'active':'ready',action:m.start?'Stroke':'Push off',time:m.elapsed,
        score:Math.round(m.distance),display:seconds(m.elapsed),unit:'Time',progress:m.distance/model.span,
        power:m.start&&!m.turn?m.next:0,target:m.start&&!m.turn?model.cadence/.895:0,tolerance:.225,
        detail:m.start?Math.floor(m.distance)+' / '+model.span+' m · Length '+n:'Lane '+Math.round(lane/2.5+5.5)+' · '+model.span+' m',
        hint:m.turn?'Turn at the wall':m.start?(m.streak>=2?m.streak+' in rhythm':m.grade)+' · Tap in the green or hold to cruise':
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
  return {model,press,update,yaw:race?-angle:spot.yaw-angle,free:!race,pool:true};
}
function circuit({state,settings,player,social,arrive,finish,feedback}){
  const here=exerciseAt(player);
  const stations=settings.stations||(H1_GYM_STATIONS.includes(here)?H1_GYM_STATIONS:GYM_STATIONS);
  const first=settings.first||here?.kind;
  const chosen=stations.some(s=>s.kind===first)?first:'jacks';
  const order=[chosen,...['squat','jacks','pullup','lunge'].filter(s=>s!==chosen&&stations.some(a=>a.kind===s))];
  const model=createCircuit(order),m=model.state;
  const station=()=>stations.find(a=>a.kind===m.kind);
  if(!settings.space&&!exerciseAt(player))arrive(-106.41,-301.82,270);
  function grade(){
    if(!feedback)return;
    const {x,z,height:y,kind}=station();
    const clean=m.streak>0||m.grade==='Good';
    feedback({kind:'skill',surface:'rubber',indoor:!!settings.space,x,z,y,ground:kind==='pullup'?0:y,vx:0,vy:0,vz:0,
      result:clean?'clean':'miss',label:m.grade,force:m.amount,quality:m.streak?1:clean?.57:0});
  }
  function release(){
    const accepted=model.release();
    if(accepted)grade();
    return accepted;
  }
  function update(dt,look,read,playing){
    const held=m.held,previous=m.phase;
    if(playing)model.advance(dt);
    const current=station();
    if(held&&!m.held)grade(); // Automatic release after an overlong hold.
    if(feedback&&playing&&m.kind==='jacks'){
      // The two shoes touch down together, wide on the way out and
      // narrow on the return. Sound the pair as a single landing.
      const opening=previous<.455&&m.phase>=.455;
      if(opening||(previous>.045&&m.phase<=.045)){
        const width=opening?.445:.114;
        const vy=-.123*8/.82*Math.abs(m.phase-previous)/Math.max(dt,.001);
        const p={...current,y:current.height};
        for(const side of [1,-1])feedback({kind:'foot',surface:p.y?'rubber':'grass',indoor:!!settings.space,
          ...contact(p,width*side,.024,0,vy),force:clamp(-vy/2,0,.83),quality:0,voiced:side<0});
      }
    }
    const details=exercises[m.kind];
    const msg=m.transition>0?'Next up · '+exercises[order[m.stage+1]].title:
      m.held?m.amount>=.79?'Release now':'Hold to the green':
        m.streak>1?m.streak+' perfect':m.grade||'Hold and release in the green';
    Object.assign(state,{
      phase:m.started?'active':'ready',time:m.elapsed,score:m.score,progress:m.index/m.total,
      detail:details.title+' · '+Math.min(m.repetitions,m.index-m.stage*m.repetitions)+' / '+m.repetitions,
      hint:msg,target:.9,power:m.held?m.amount:2*m.phase,
      tolerance:.199,action:m.held?'Release':details.verb,unit:'Points'
    });
    if(m.complete)finish({detail:m.total+' reps · '+seconds(m.elapsed),hint:m.perfect+' perfect · Best streak '+m.best});
    return {x:current.x,z:current.z,y:current.height,yaw:current.yaw,kind:current.kind,phase:m.phase,side:m.side};
  }
  return {model,release,update,yaw:station().yaw,pool:false};
}
function treadmill({settings,state,finish,social,feedback}){
  const model=createPaceRun(),m=model.state;
  const options=settings.options||[settings.station];
  const others=social.getPeers().filter(p=>p.indoor===settings.space&&p.workout?.kind==='jog');
  const clear=station=>others.every(p=>distance(station,p)>.66);
  const station=clear(settings.station)?settings.station:options.find(clear);
  if(!station)throw Error('All treadmills are occupied');
  const {x,z,height:y,yaw}=station;
  let onPaceAtStart=0;
  function update(dt,look,read,playing){
    const stage=m.stage,phase=(m.strides+.20)%1,active=playing&&!m.complete;
    if(playing)model.advance(dt);
    if(feedback&&active){
      const speed=m.pace/3.6;
      const side=contactSide(phase,(m.strides+.20)%1,.4825);
      if(side&&speed>.3)feedback({kind:'foot',surface:'rubber',indoor:true,...contact({x,y,z,yaw},side*.054,.35,speed,-.34*speed),
        force:clamp(m.pace/model.cap,0,.69),quality:0});
      // Judge each whole pace interval, not each frame that happens
      // to be inside the green band as the belt accelerates.
      if(stage!==m.stage||m.complete){
        const quality=clamp((m.inZone-onPaceAtStart)/12,0,1),clean=quality>=.5;
        onPaceAtStart=m.inZone;
        feedback({kind:'skill',surface:'rubber',indoor:true,...contact({x,y,z,yaw},0,0,speed,0),
          force:m.pace/model.cap,quality,result:clean?'clean':'miss',label:clean?'On pace':'Off pace'});
      }
    }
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
  return {drive,model:game.model,press:game.press||game.model.press,release:game.release||game.model.release,
    dispose(){
      game.dispose?.();
      social.setWorkout(null);
      if(swimming&&u.uSwimmer)u.uSwimmer.value.w=0;
      input.release();
    }};
}
