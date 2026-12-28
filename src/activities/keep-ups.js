import { MathUtils, RingGeometry, Vector3 } from 'three';
import { AQUA, SUN, VERMILION, batch, gameBall } from './art.js';
import { COURTS, fieldPoint } from '../campus/architecture/sports-layout.js';

const {clamp,smoothstep}=MathUtils;
const pitch=COURTS.football;
const station=fieldPoint(pitch,28.4,22.2);
const heading=90+pitch.yaw;
const radius=.11, gravity=9.81;
// Centre one radius above the fitted trainer's upturned toe at juggle
// phase zero. The vertical path clears the bent knee throughout the flick.
const boot={x:-.139,y:.29,z:.468};
const recordKey='nit.keep-ups.best.v1';

export function nearKeepUps(p){
  return Math.hypot(p.x-station.x,p.z-station.z)<3.4;
}

// The initial flick is free. A tap prepares one kick, and scores only
// when the ball returns to the instep. Solve flight analytically so the
// scoring window and airtime stay identical at different frame rates.
export function keepUpsModel(onContact=()=>{}){
  const s={phase:'ready',score:0,time:0,age:0,duration:0,level:1,foot:0,
    power:0,target:0,tolerance:0,grade:'',queued:false,miss:'',ball:{...boot}};
  let quality=1,tap=0,land=0,bounce=0;
  function launch(){
    s.phase='air';
    s.age=s.power=s.foot=0;
    s.queued=false;
    s.level=1+Math.min(4,Math.floor(s.score/5));
    // Less height on a glancing touch. Small changes of pace stop a
    // steady repeated tap working through every level.
    const stage=s.level-1;
    s.duration=.876-.045*stage-.085*(1-quality)+.037*Math.sin(s.score*2.47);
    s.tolerance=.32-.036*stage;
    s.target=.813+.005*stage;
    land=(s.duration+Math.sqrt(s.duration**2+8*(boot.y-radius)/gravity))/2;
    onContact('kick',s.score,quality);
  }
  function press(){
    if(s.phase==='ready'){launch();return true;}
    if(s.phase!=='air'||s.queued||s.miss||s.age<.105)return false;
    const delta=2*(s.power-s.target)/s.tolerance;
    if(Math.abs(delta)>1){
      s.miss=delta<0?'Too early':'Too late';
    }else{
      s.queued=true;
      tap=s.age;
      quality=1-Math.abs(delta);
    }
    return true;
  }
  function advance(dt){
    if(s.phase==='ready'||dt<=0)return;
    // A long frame can contain both a kick and the next landing.
    while(s.phase==='air'&&dt>0){
      const end=s.queued?s.duration:land;
      const step=Math.min(dt,end-s.age);
      s.time+=step;
      s.age+=step;
      dt-=step;
      if(s.age>=end-1e-9){
        if(s.queued){
          s.score++;
          s.grade=quality>.69?'Clean touch':quality>.27?'Good touch':'Just saved';
          const level=s.level;
          launch();
          if(s.level>level)s.grade='Level '+s.level;
        }else{
          s.phase='down';
          s.miss||='Too late';
          bounce=.84*(land-.5*s.duration);
          s.age=0;
          onContact('ground',s.score);
        }
      }
    }
    if(s.phase==='down'){
      // Two diminishing bounces and a short roll past the withdrawn boot.
      s.age=Math.min(1,s.age+dt);
      const t=s.age<bounce?s.age:s.age-bounce;
      const span=s.age<bounce?bounce:.39*bounce;
      s.ball.y=radius+.5*gravity*t*Math.max(0,span-t);
      s.ball.z=boot.z+.09+.30*s.age*(2-s.age);
      s.foot=.5;
      return;
    }
    const t=s.age;
    s.power=Math.min(1,t/s.duration);
    s.ball.y=boot.y+.5*gravity*t*(s.duration-t);
    // Withdraw after the flick. With no kick the ball drops past the toe.
    s.foot=.5*smoothstep(s.power,0,.51);
    if(s.queued)s.foot+=.5*smoothstep(t,tap,s.duration);
    else if(s.power>s.target+s.tolerance/2)s.miss||='Too late';
    s.ball.z=boot.z+(s.miss?.09*smoothstep(t,s.duration*(s.target+s.tolerance/2),land):0);
  }
  return {state:s,advance,press};
}

function readBest(){
  try{
    const n=Number(localStorage.getItem(recordKey));
    if(Number.isSafeInteger(n)&&n>0)return n;
  }catch{}
  return 0;
}

export function createKeepUps({root,field,state,camera,social,arrive,isThird,input,finish,sound,feedback,phone}){
  const yaw=-heading*Math.PI/180;
  const best=readBest(),oldFov=camera.fov;
  let incoming=0;
  const model=keepUpsModel((kind,count,quality)=>{
    if(kind==='ground')sound?.('trap',.58);
    else{
      sound?.('kick',.42+.24*quality);
      if(count>0&&count%5===0)sound?.('claps',.54,0,.1);
    }
    if(!feedback)return;
    // The callback runs inside an analytic step, before the rendered ball
    // catches up. Use the exact boot or turf contact even on a long frame.
    const drop=kind==='ground';
    const p=new Vector3(boot.x,drop?radius:boot.y,boot.z+(drop?.09:0));
    root.localToWorld(p);
    const lift=.5*gravity*s.duration;
    const fall=Math.sqrt(lift*lift+2*gravity*(boot.y-radius));
    const vy=drop?.42*fall:lift;
    const impulse=drop?fall+vy:incoming+vy;
    const v=new Vector3(0,vy,drop?.60:0).applyQuaternion(root.quaternion);
    const skill=drop||!count?0:quality;
    feedback({kind:drop?'bounce':'kick',surface:'grass',x:p.x,y:p.y,z:p.z,ground:pitch.surfaceY,
      vx:v.x,vy:v.y,vz:v.z,force:clamp(impulse/9,0,1),quality:skill,voiced:!!sound,
      stop:skill>.69,result:drop?'miss':count?'clean':undefined,label:drop?s.miss:s.grade});
    incoming=lift;
  });
  const s=model.state;
  social.sit(null);
  arrive(station.x,station.z,heading,pitch.surfaceY);
  root.position.set(station.x,pitch.surfaceY,station.z);
  root.rotation.y=yaw+Math.PI;
  const ball=gameBall(root,field,false,radius);
  const ring=batch(root,field,new RingGeometry(.93,1,48).rotateX(-Math.PI/2),2,'Keep-ups timing',true);
  const pose={...station,y:pitch.surfaceY,yaw,kind:'juggle',phase:0,first:false};
  const focus=new Vector3();
  const readyText=phone?'Tap in green':'Press E in green';
  let turn=yaw+1.92,pitchAngle=.185,distance=3.75;
  function save(){
    if(s.score>best&&s.score>readBest()){
      try{localStorage.setItem(recordKey,String(s.score));}catch{}
    }
  }
  function hud(){
    const ready=s.phase==='ready';
    const air=s.time.toFixed(1)+'s aloft';
    state.score=s.score;state.time=s.time;
    if(s.phase==='down'){
      save();
      finish({detail:air+' · Best '+Math.max(best,s.score),
        hint:s.score>best?'Personal best!':s.miss+(s.score?' · Try again':' · Aim for green')});
      return;
    }
    const inZone=Math.abs(s.power-s.target)<=s.tolerance*.5;
    Object.assign(state,{
      phase:ready?'ready':'active',unit:'Touches',action:ready?'Flick up':'Kick',
      detail:ready?'Best '+best+' · Level 1':air+' · Lv '+s.level,
      hint:ready?'Flick up, then '+(phone?'tap':'press E')+' in green.':s.miss||(
        s.queued?'Kick ready':inZone?'Kick now':s.grade&&s.age<.36?s.grade:readyText),
      target:s.target,tolerance:s.tolerance,power:s.power,
      progress:s.level===5?1:(s.score%5)/5,
    });
  }
  function frame(dt,paused){
    const third=isThird();
    pose.phase=s.foot;
    pose.first=!third;
    social.setWorkout(pose);
    const narrow=camera.aspect<.8;
    const read=paused?null:input.read(dt);
    if(third){
      if(read){
        turn-=read.look.x;
        pitchAngle=clamp(pitchAngle+read.look.y,.035,.81);
        distance=clamp(distance+(read.zoom||0),3.35,5.8);
      }
      const landscape=phone&&camera.aspect>1.4;
      const side=landscape?.74:.15;
      focus.set(station.x+side*Math.cos(turn),pitch.surfaceY+(landscape?.84:.735),station.z-side*Math.sin(turn));
      const flat=distance*Math.cos(pitchAngle);
      camera.position.set(focus.x+flat*Math.sin(turn),focus.y+distance*Math.sin(pitchAngle),focus.z+flat*Math.cos(turn));
    }else{
      camera.position.copy(social.workoutEye());
      // Keep the shoulder outside a wide shot and centre the ball on a phone.
      focus.set(narrow?boot.x:.052,1.079,boot.z);
      root.localToWorld(focus);
    }
    const fov=third?(narrow?56:48):(narrow?82:68);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    field.uniforms.uWalker.value.w=0;
    ball.display(s.ball,0,5.6*s.time+(s.ball.z-boot.z)/radius);
    ring.reset();
    if(s.phase==='air'){
      const active=s.queued||Math.abs(s.power-s.target)<=s.tolerance*.5;
      const colour=s.miss?VERMILION:active?AQUA:SUN;
      const r=.22+.27*(s.target-s.power);
      ring.place(boot.x,.009,boot.z,.22,1,.22,0,colour);
      ring.place(boot.x,.009,boot.z,r,1,r,0,colour);
    }
    ring.flush();
  }
  hud();
  return {model,
    press(){
      if(!model.press())return false;
      hud();return true;
    },
    drive(dt,paused){
      if(!paused){
        model.advance(dt);
        if(state.phase!=='result')hud();
      }
      frame(dt,paused);
    },
    dispose(){
      save();ball.dispose();ring.dispose();
      social.setWorkout(null);input.release();
      camera.fov=oldFov;camera.updateProjectionMatrix();
    },
  };
}
