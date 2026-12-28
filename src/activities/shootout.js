import * as T from 'three';
import {COURTS,fieldPoint,courtPoint} from '../campus/architecture/sports-layout.js';
import {AQUA,SUN,batch,celebration,gameBall} from './art.js';
import {STATIONS,PENALTY,ballSize,points,planShot,prediction,createShot,readyKeeper,targetPower} from './ballistics.js';
import {shotOf} from '../social/protocol.js';

const rad=Math.PI/180;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

function court(root,field,social,id,reduced) {
  const basket=id==='basketball',layout=COURTS[id], angle=layout.yaw*rad;
  const targetZ=-(layout.rimZ??layout.goalZ);
  const target=fieldPoint(layout,0,targetZ), surface=layout.surfaceY;
  root.position.set(target.x,0,target.z);
  root.rotation.y=-angle;
  const ball=gameBall(root,field,basket,ballSize(id));
  const streamers=celebration(root,field,reduced);
  const defender={keeper:true,color:'#ffd059',speed:0,ground:true,yaw:-angle};
  function positionKeeper(k){
    const world=fieldPoint(layout,k.x,targetZ+k.z);
    Object.assign(defender,{x:world.x,y:k.y+surface,z:world.z,phase:k.phase,side:k.side,high:k.high,dive:k.dive,ground:k.y<0.03});
    social.setKeeper(defender);
  }
  function clear(){
    ball.dispose();streamers.dispose();
    if(!basket)social.setKeeper(null);
  }
  return {basket,layout,angle,targetZ,surface,ball,streamers,positionKeeper,clear};
}

function launch(cue,spot,contact){
  return createShot(cue.game,planShot(cue.game,spot,cue,cue.power),cue.keeper,contact);
}

export function createShootout({state,root,field,player,camera,social,arrive,setThird,isThird,finish,stop,feedback,reduced}) {
  const id=state.id;
  const {basket,layout,angle,targetZ,surface,ball,streamers,positionKeeper,clear}=court(root,field,social,id,reduced);
  const arc=batch(root,field,new T.SphereGeometry(1,7,5),22,'Projected arc');
  const wasThird=isThird();
  const goalie=readyKeeper(0,0);
  const sample=new T.Vector3(), localBall=new T.Vector3();
  const spotHint=basket?'Aim at the rim. Release in the zone.':'Aim past the keeper. Release in the zone.';
  const label=basket?'Hold to shoot':'Hold to kick';
  let spot,origin,angleToGoal,charge=0,holding=false,shot=null,scored=false,spin=0,offMark=false;
  let timing=0,missed=false;
  if(wasThird)setThird(false);
  state.total=5;state.attempt=1;state.phase='playing';

  function startSpot(){
    spot=basket?STATIONS[state.attempt-1]:PENALTY;
    origin=fieldPoint(layout,spot.x,targetZ+spot.z);
    angleToGoal=Math.atan2(-spot.x,spot.z);
    if(isThird())setThird(false);
    arrive(origin.x,origin.z,layout.yaw+angleToGoal/rad);
    const height=basket?layout.rimY:layout.goalY/2;
    player.pitch=Math.atan2(height-1.68,Math.hypot(spot.x,spot.z));
    Object.assign(state,{aim:true,target:targetPower(id,spot),power:0,hint:spotHint,action:label,
      detail:basket?points(spot)+' point shot':'11 m penalty'});
    shot=null;holding=offMark=scored=missed=false;
    spin=0;
    readyKeeper(state.time,state.attempt,goalie);
    if(!basket)positionKeeper(goalie);
  }
  function scoreLabel(s){
    return basket?(s.board?'Bank shot':s.rim?'Rattled in':'Swish'):'Goal';
  }
  function contact(part,s,impulse,normal){
    const release=part==='release',floor=part==='floor',net=part==='net';
    // A penalty scores when the whole ball crosses the line. The net
    // responds separately a moment later. A hoop has just one crossing.
    const success=basket?net:part==='goal',miss=part==='miss';
    const kind=miss||part==='goal'?'skill':floor?'bounce':net?'net':release&&!basket?'kick':'hit';
    const at=s.p.clone();
    if(normal)at.addScaledVector(normal,-s.radius);
    if(floor)at.y=surface;
    root.localToWorld(at);
    const v=s.v.clone().applyQuaternion(root.quaternion);
    // Normalise the change of velocity per contact type. A dropped ball
    // uses the normal impulse, never its much faster sideways motion.
    const scale=floor?15:basket?(net?7:release?11:14):release?29:net?32:42;
    const force=clamp(impulse/scale,0,1);
    let quality=release?timing:0;
    if(success||net){
      const placement=basket?1-clamp(Math.hypot(s.p.x,s.p.z)/layout.rimR,0,1):
        clamp(Math.abs(s.p.x)/(layout.goalWidth/2-s.radius),0,1);
      quality=(.65*timing+.35*placement)*(s.rim?.69:s.board?.86:1);
    }
    feedback({kind,contact:part,surface:basket?'rubber':'grass',ground:surface,x:at.x,y:at.y,z:at.z,
      vx:v.x,vy:v.y,vz:v.z,force,quality,stop:(net||release&&!basket)&&force>.5&&quality>.75,
      result:success?'clean':miss?'miss':undefined,
      label:success?scoreLabel(s):miss?(s.saved?'Saved':s.frame?'Off the frame':s.rim?'Off the rim':'Missed'):undefined});
  }

  function plan(){
    // Resolve the reticle ray against a plane perpendicular to the line to the
    // basket. The two corner stations must be just as accurate as the centre.
    const pos=courtPoint(layout,player.x,player.z);
    const dx=pos.x-spot.x, dz=pos.z-targetZ-spot.z;
    const cos=Math.cos(angleToGoal),sin=Math.sin(angleToGoal);
    const distance=Math.hypot(spot.x,spot.z)-dx*sin+dz*cos;
    const bearing=-player.yaw-angle;
    const diff=bearing-angleToGoal;
    const d=distance/Math.max(0.12,Math.cos(diff));
    return shotOf({
      game:id,station:state.attempt-1,power:state.power,keeper:basket?0:goalie.x,
      x:clamp(dx*cos+dz*sin+Math.sin(diff)*d,-7.4,7.4),
      y:clamp((player.y??0)+1.68+Math.tan(clamp(player.pitch,-1.3,1.3))*d,-0.4,5),
    });
  }
  function press(){
    if(shot || holding)return false;
    if(offMark){startSpot();return true;}
    holding=true;
    charge=0;
    state.power=0;
    state.action=basket?'Release shot':'Release kick';
    state.hint='Release when the meter reaches the zone.';
    return true;
  }
  function release(){
    if(!holding || shot)return false;
    holding=false;
    const cue=plan();
    shot=launch(cue,spot,feedback?contact:undefined);
    if(feedback){
      timing=clamp(1-Math.abs(cue.power-state.target)/(basket?.09:.16),0,1);
      contact('release',shot,shot.v.length());
    }
    social.shareShot?.(cue);
    Object.assign(state,{aim:false,action:'',target:0,power:0,hint:'',detail:basket?'Shot in flight':'Penalty in play'});
    arc.reset();arc.flush();
    return true;
  }

  function setup(dt){
    const distance=Math.hypot(player.x-origin.x,player.z-origin.z);
    if(distance>24){stop();return;}
    const diff=-player.yaw-angle-angleToGoal;
    const away=distance>0.76 || isThird() || Math.cos(diff)<0.69 || Math.abs(player.pitch)>1.14;
    if(away && !offMark){
      holding=false;offMark=true;
      Object.assign(state,{power:0,target:0,action:'Reset position',hint:'Face the goal from your mark.',aim:false});
    }else if(!away && offMark){
      offMark=false;
      Object.assign(state,{target:targetPower(id,spot),hint:spotHint,action:label,aim:true});
    }
    arc.reset();
    if(holding){
      charge+=dt;
      const phase=charge/1.21%2;
      state.power=1-Math.abs(phase-1);
      const launch=planShot(id,spot,plan(),state.power);
      const perfect=Math.abs(state.power-state.target)<(basket?0.045:0.08);
      const duration=basket?Math.min(1.65,Math.hypot(launch.p.x,launch.p.z)/Math.hypot(launch.v.x,launch.v.z)):0.78*11/-launch.v.z;
      for(let k=1;k<20;k++){
        prediction(launch,duration*(basket?0.53+k*0.47/20:k/20),sample);
        if(sample.y<surface+ballSize(id))break;
        const r=basket?0.012+k*0.00067:0.018+k*0.0012;
        arc.place(sample.x,sample.y,sample.z,r,r,r,0,perfect?AQUA:SUN);
      }
    }
    arc.flush();
    if(basket && !isThird()){
      // The held ball follows the eye in portrait or landscape, before moving
      // onto the court's own coordinates at release.
      camera.updateMatrixWorld();
      const lift=holding?state.power*0.071:0;
      const reach=clamp(0.50/camera.aspect,0.8,1.37);
      localBall.set(Math.min(0.346,0.218*reach*camera.aspect),-0.331+lift,-reach);
      localBall.applyMatrix4(camera.matrixWorld);
      root.worldToLocal(localBall);
    }else localBall.set(basket?spot.x:0,surface+ballSize(id),basket?spot.z-0.34:11);
    ball.display(localBall,surface,spin);
    if(!basket)positionKeeper(readyKeeper(state.time,state.attempt,goalie));
  }

  function flight(dt){
    shot.advance(dt);
    spin+=dt*(basket?8.8:-16.9);
    ball.display(shot.p,surface,spin);
    if(!basket)positionKeeper(shot.keeper);
    if(!scored && shot.made){
      scored=true;
      const gain=basket?points(spot):1;
      state.score+=gain;
      state.detail=scoreLabel(shot)+'  +'+gain;
      streamers.start(shot.p.x,shot.p.y,0);
    }
    if(!scored){
      // A rim or post ricochet can still go in. Wait until failure is
      // certain and only break the streak once per attempt.
      if(feedback&&!missed&&(shot.saved||shot.miss||shot.finished)){
        missed=true;
        contact('miss',shot,0);
      }
      if(shot.saved)state.detail='Saved by the keeper';
      else if(shot.frame)state.detail='Off the frame';
      else if(shot.rim)state.detail='Off the rim';
      else if(shot.board)state.detail='Backboard';
      else if(shot.miss)state.detail=basket?'Missed the basket':'Wide of the goal';
    }
    if(shot.finished){
      state.progress=state.attempt/state.total;
      if(state.attempt===state.total){
        const total=basket?STATIONS.reduce((sum,s)=>sum+points(s),0):5;
        finish({detail:state.score+' / '+total+(basket?' points':' goals'),hint:'Five attempts complete.'});
      }else {
        state.attempt++;
        startSpot();
      }
    }
  }
  function update(dt){
    state.time+=dt;
    streamers.update(dt);
    if(shot)flight(dt);else setup(dt);
  }
  function dispose(){
    clear();arc.dispose();
    if(wasThird!==isThird())setThird(wasThird);
  }
  startSpot();
  return {update,press,release,dispose,after:streamers.update};
}

// A single release packet is enough to reconstruct a shot, including every
// bounce. Only a nearby spectator with no game of their own needs the meshes.
export function watchCourt({scene,field,camera,social,state,reduced}){
  let live=null;
  function clear(){
    if(!live)return;
    const {root,peer,visual,stage}=live;
    if(peer.courtPose===visual)delete peer.courtPose;
    root.removeFromParent();
    stage.clear();
    live=null;
  }
  function receive(peer,cue){
    if(state.id || social.getState().indoor)return;
    const layout=COURTS[cue.game];
    const target=fieldPoint(layout,0,-(layout.rimZ??layout.goalZ));
    if(Math.hypot(camera.position.x-target.x,camera.position.z-target.z)>66)return;
    clear();
    const root=new T.Group();
    root.name='Friends on court';
    const stage=court(root,field,social,cue.game,reduced);
    const spot=stage.basket?STATIONS[cue.station]:PENALTY;
    const shot=launch(cue,spot);
    shot.keeper.x=cue.keeper;
    const visual={id:peer.id,name:peer.name,color:peer.color,y:stage.surface,ground:true,
      yaw:Math.atan2(-spot.x,-spot.z)-stage.angle,sport:cue.game,speed:0,phase:0};
    live={root,peer,visual,stage,spot,shot,time:stage.basket?-0.26:-0.52,scored:false};
    scene.add(root);
    update(0,false);
  }
  function update(dt,indoor){
    if(!live)return;
    const {root,peer,visual,stage,spot,shot}=live;
    if(indoor || !social.getPeers().includes(peer) || camera.position.distanceTo(root.position)>78){
      clear();return;
    }
    const t=live.time+=dt;
    if((peer.indoor || Math.hypot(peer.x-root.position.x,peer.z-root.position.z)>18) && t>0.24){
      clear();return;
    }
    if(t>0)shot.advance(Math.min(t,dt));
    if(shot.finished){clear();return;}
    const {basket,layout,targetZ,ball,streamers}=stage;
    const stride=T.MathUtils.smoothstep(t,-0.52,0)-T.MathUtils.smoothstep(t,0.27,1.43);
    const world=fieldPoint(layout,spot.x,targetZ+spot.z-(basket?0:2.43*stride));
    Object.assign(visual,{x:world.x,z:world.z,shotAge:t});
    if(!basket){
      stage.positionKeeper(shot.keeper);
      visual.speed=t<-0.05?4.8:t>0.32 && t<1.41?1.9:0;
      visual.phase=stride*0.94;
    }
    peer.courtPose=visual;
    if(t<0 && basket){
      const lift=T.MathUtils.smoothstep(t,-0.26,0);
      ball.display({x:shot.p.x,y:1.16+0.83*lift,z:shot.p.z},stage.surface,0);
    }else ball.display(shot.p,stage.surface,shot.age*(basket?8.8:-16.9));
    if(shot.made && !live.scored){
      live.scored=true;
      streamers.start(shot.p.x,shot.p.y,0);
    }
    streamers.update(dt);
  }
  const unwatch=social.watchShots?.(receive);
  return {update,clear,dispose(){unwatch?.();clear();}};
}
