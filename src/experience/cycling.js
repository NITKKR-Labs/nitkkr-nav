// The cycle shares the grounded Rapier capsule with walking. The wider shape
// below is a sweep only, so other visitors and the simulation never get pushed.
import {Vector3,Quaternion,MathUtils} from 'three';
import {angle} from '../social/protocol.js';
import {createSlalom} from '../social/slalom.js';

const {clamp,damp,smoothstep}=MathUtils;
const none=()=>null, yes=()=>true;
const forwardYaw=Math.PI, axleDistance=1.075, radius=0.34;
const velocity=(from,to,rate,dt)=>from+clamp(to-from,-rate*dt,rate*dt);

export function createCycling({
  walker, player, field, camera, follow, leavesAlong=none, canStand=yes, canRide=canStand, roadEdge=()=>0,
  allowed=none, reduceMotion=()=>false, brakeHeld=()=>false, notify=none, onChange=none, scene, arrive, start,
  feedback, surface:surfaceAt,
}) {
  const state={active:false,speed:0,kmh:0,distance:0,blocked:false,braking:false,slalom:null};
  const pose={yaw:0,lean:0,pitch:0,steer:0,crank:0,wheel:0,braking:false,first:false};
  const origin=new Vector3(),direction=new Vector3(),request=new Vector3(),rotation=new Quaternion();
  const up=new Vector3(0,1,0),previous=new Vector3(),aim=new Vector3();
  const still={x:0,y:0};
  const lowFloor=()=>0.49;
  // Allow ordinary kerbs. Block walls and railings across both tyres and the
  // width of the handlebar before the rider's shorter capsule reaches them.
  const hull=new walker.R.Cuboid(0.39,0.738,0.922);
  let speed=0, steering=0, looking=0, pitch=0, yawOffset=0, trail=0, drive=0, stall=0;
  let faceFirst=null, held=false, stopping=false, tight=false, saved=null, slalom=null;
  const position=walker.feet;

  function resetMotion() {
    walker.clearMotion?.();
    Object.assign(walker,{mode:'move',strafe:false,moveAngle:0,turnRate:0,moveTime:0,
      idleTime:0,wallTime:0,airTime:0,blocked:0,sprintTime:0,accelF:0,speed:0,prevSpeed:0});
    walker.lastYaw=walker.yaw;
    walker.vel.set(0,0,0);
    const a=walker.anim;
    a.lock=a.lockOff=null;
    a.enter(a.locoState({strafe:false}),0.08);
  }

  function clearFor(yaw,travel=0) {
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    direction.set(dx,0,dz);
    const x=position.x, z=position.z;
    for(const along of [travel+0.974,travel,travel-0.804]) {
      if(!canRide(x+along*dx,z+along*dz))return false;
    }
    // An upright oriented envelope covers both the front fork and the rack.
    origin.set(x+0.084*dx,position.y+0.95,z+0.084*dz);
    rotation.setFromAxisAngle(up,yaw);
    if(!travel)return !walker.world.intersectionWithShape(origin,rotation,hull,undefined,undefined,walker.collider);
    const hit=walker.world.castShape(origin,rotation,direction,hull,0,travel+0.105,true,
      undefined,undefined,walker.collider);
    return !hit;
  }

  function mount(){
    if(state.active)return true;
    const reason=allowed();
    if(reason){notify(reason);return false;}
    const yaw=angle(player.yaw+forwardYaw);
    if(!walker.grounded || player.onGround===false || Math.abs(position.y)>0.27 ||
      !canStand(position.x,position.z) || !clearFor(yaw)){
      notify('Move onto an open stretch of level ground to ride.');
      return false;
    }
    saved={lift:follow.lift,side:follow.side,want:follow.want};
    speed=steering=looking=yawOffset=trail=drive=stall=0;
    faceFirst=null;
    held=stopping=tight=false;
    Object.assign(state,{active:true,speed:0,kmh:0,distance:0,blocked:false,braking:false});
    Object.assign(pose,{yaw,lean:0,pitch:0,steer:0,crank:1.26,wheel:0,first:false,braking:false});
    walker.yaw=yaw;
    resetMotion();
    Object.assign(player,{vx:0,vz:0,vy:0,bikePose:pose,dip:0});
    previous.copy(position);
    follow.yaw=yaw;
    follow.pitch=clamp(follow.pitch,0.13,0.42);
    follow.pivot.set(0,0,0);
    onChange(state);
    return true;
  }

  function dismount(){
    if(!state.active)return false;
    slalom?.dispose();
    slalom=state.slalom=null;
    state.active=false;
    Object.assign(state,{speed:0,kmh:0,blocked:false,braking:false});
    speed=0;
    held=stopping=false;
    player.bikePose=null;
    player.vx=player.vy=player.vz=0;
    // Keep the current capsule. No lateral teleport, even beside a wall.
    // A caller that has already moved the walker keeps its new heading.
    if(position.distanceToSquared(previous)<0.04)walker.yaw=pose.yaw;
    resetMotion();
    if(saved)Object.assign(follow,saved);
    saved=null;
    onChange(state);
    return true;
  }

  function startSlalom(){
    const reason=allowed();
    if(reason){notify(reason);return false;}
    if(!scene||!arrive||!start)return false;
    dismount();
    arrive(start.x,start.z,start.bearing);
    if(!mount())return false;
    slalom=createSlalom({start,scene,field,player,notify,reduceMotion});
    state.slalom=slalom.state;
    onChange(state);
    return true;
  }

  function driveStep(dt,input) {
    const move=input.move;
    const analog=input.device==='pad';
    const throttle=clamp((analog?move.y:Math.sign(move.y))||0,0,1);
    const turn=clamp((analog?move.x:Math.sign(move.x))||0,-1,1);
    const wet=clamp(field.uniforms.uWet?.value??0,0,1);
    const snow=clamp(field.uniforms.uSnow?.value??0,0,1);
    const rough=smoothstep(roadEdge(position.x,position.z),0.2,4.4);
    const grip=1-0.18*wet-0.28*snow-0.125*rough;
    if(input.jump)stopping=true;
    const braking=held || stopping || brakeHeld() || move.y< -0.1;
    steering=damp(steering,turn,turn===0?9.6:6.5,dt);
    const curve=Math.abs(steering);
    const cruise=input.walk?3.35:input.sprint?10.15:6.82;
    const target=throttle*(cruise-Math.max(0,cruise-3.95)*curve**1.48)*(1-0.19*rough-0.11*wet-0.23*snow);
    const effort=braking?0:throttle;
    let v;
    if(braking)v=velocity(speed,0,8.1*grip,dt);
    else if(effort<0.04)v=velocity(speed,0,0.67+0.034*speed*speed+1.04*rough,dt);
    else {
      const rate=speed>target ? 1.95+2.0*curve : (input.sprint?3.5:2.8)*grip*(1-speed*0.038);
      v=velocity(speed,target,rate,dt);
    }
    if(v<0.036 && (braking || effort<0.04)){v=0;stopping=false;}
    // Kinematic bicycle model. At a standstill, a small foot-assisted pivot
    // lets a rider turn out of a blind alley without reversing through a wall.
    const travel=v*dt;
    const pedalTurn=clamp(6.8*grip/Math.max(v,0.1),0.45,1.62);
    const rate=-steering*Math.min(pedalTurn,1.18+0.15*v);
    const proposed=angle(pose.yaw+rate*dt);
    let yaw=proposed;
    if(Math.abs(rate)>0.001 && !clearFor(yaw))yaw=pose.yaw;
    const yawRate=angle(yaw-pose.yaw)/dt;
    let blocked=false;
    if(v>0 && !clearFor(yaw,travel)) {
      blocked=true; v=0;
    }
    direction.set(Math.sin(yaw),0,Math.cos(yaw));
    // The tyre heights pitch the frame over kerbs. Reject drops or steep
    // rises, where a walking step could leave the front wheel suspended.
    const groundUnder=d=>walker.ground(position.x+direction.x*d,position.z+direction.z*d,position.y+0.48,1.1);
    const rear=groundUnder(-0.453),front=groundUnder(0.622+v*dt);
    if(!rear || !front || Math.abs(front.y-rear.y)>0.245 ||
       Math.abs(front.y-position.y)>0.245 || front.y>0.29) {
      blocked=true;v=0;
    }
    pose.pitch=damp(pose.pitch,blocked?0:Math.atan2(rear.y-front.y,axleDistance),13,dt);
    pose.yaw=walker.yaw=yaw;
    walker.speed=v;
    walker.step(dt,request.copy(direction).multiplyScalar(v),true);
    const travelled=Math.hypot(position.x-previous.x,position.z-previous.z);
    previous.copy(position);
    // The capsule occasionally loses a single frame of horizontal travel on
    // a ground seam. Keep momentum there, but stop if the wheel stays caught.
    stall=v>0.4 && travelled<v*dt*0.46?stall+dt:0;
    if(stall>0.13)blocked=true;
    speed=blocked?0:v;
    if(speed<0.016)speed=0;
    walker.speed=speed;
    walker.vel.set(direction.x*speed,0,direction.z*speed);
    const at=walker.visualRoot(dt);
    Object.assign(player,{x:at.x,y:at.y,z:at.z,vx:walker.vel.x,vz:walker.vel.z,vy:0,onGround:walker.grounded});
    if(feedback&&state.speed>1.65&&((blocked&&!state.blocked)||(braking&&!state.braking))){
      // Use the incoming velocity, before a blocked wheel loses it.
      // Squeezing the brake once should produce one rear-tyre scuff.
      const reach=blocked?.622:-.453,ground=(blocked?front:rear)?.y??at.y;
      const force=clamp(state.speed/10.15*(blocked?1:grip*.82),0,1);
      const x=at.x+reach*direction.x,z=at.z+reach*direction.z;
      const surface=surfaceAt?.(x,z,ground)??(rough>.48?'grass':'stone');
      feedback({kind:'brake',surface,x,z,y:ground,ground,
        vx:state.speed*direction.x,vy:0,vz:state.speed*direction.z,force,quality:0,
        ...(blocked&&slalom&&{result:'miss',label:'Blocked'})});
    }
    state.speed=speed;
    state.kmh=speed*3.6;
    state.distance+=travelled;
    state.braking=pose.braking=braking||blocked;
    state.blocked=blocked;
    pose.wheel=angle(pose.wheel+travelled/radius);
    // Freewheel on release. Use a taller virtual gear at sprint speed.
    drive=damp(drive,effort>0.04 && !blocked?1:0,12,dt);
    pose.crank=angle(pose.crank+Math.min(1.68*travelled,10.3*dt)*drive);
    pose.steer=damp(pose.steer,clamp(Math.atan2(yawRate*axleDistance,Math.max(1.95,speed)),-0.58,0.58),14,dt);
    pose.lean=damp(pose.lean,-Math.atan(speed*yawRate/9.81)*0.49,7.7,dt);
    trail+=travelled;
    if(trail>0.22 && speed>0.05) {
      trail%=0.22;
      field.bend?.(at.x-0.45*direction.x,at.z-0.45*direction.z,0.19,player.vx,player.vz,0.6);
    }
    field.setPusher?.(0,at.x,at.y+0.22,at.z,0.24);
    const sun=field.uniforms.uSunDir?.value;
    if(sun)field.uniforms.uWalker?.value.set(at.x,at.z,0.73,Math.min(9,1.73*Math.hypot(sun.x,sun.z)/Math.max(0.05,sun.y)));
  }

  function view(dt,read,third) {
    if(faceFirst!==!third) {
      faceFirst=!third;
      pitch=third?clamp(follow.pitch,0.15,0.4):0.193;
      yawOffset=looking=0;
    }
    if(Math.abs(read.look.x)>0.0002 || Math.abs(read.look.y)>0.0002)looking=0.86;
    looking=Math.max(0,looking-dt);
    yawOffset=clamp(yawOffset-read.look.x,third?-Math.PI:-1.37,third?Math.PI:1.37);
    pitch=clamp(pitch+read.look.y,-0.59,third?1.07:0.97);
    if(looking===0 && speed>0.24) {
      yawOffset=damp(yawOffset,0,3.8,dt);
      pitch=damp(pitch,third?0.205:0.193,1.36,dt);
    }
    follow.yaw=pose.yaw+yawOffset;
    follow.pitch=pitch;
    player.yaw=follow.yaw-forwardYaw;
    player.pitch=-pitch;
    pose.first=!third;
    if(!third)return;
    follow.side=damp(follow.side,camera.aspect<0.84?0.22:0.42,7.6,dt);
    follow.lift=damp(follow.lift,0.58,7.6,dt);
    aim.set(player.x,player.y,player.z);
    follow.update(dt,aim,still,read.zoom||0,leavesAlong,lowFloor);
    aim.y+=1.36;
    const room=camera.position.distanceTo(aim);
    tight=room<(tight?1.97:1.39);
    if(tight){pose.first=true;cameraFirst();}
  }

  function cameraFirst() {
    if(!state.active)return;
    const side=reduceMotion()?0:-pose.lean*0.73;
    const behind=camera.aspect<0.84?0.282:0.193;
    const roll=reduceMotion()?0:pose.lean*0.162;
    const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
    camera.position.set(player.x-behind*s+side*c,player.y+1.559,player.z-behind*c-side*s);
    camera.rotation.set(player.pitch,player.yaw,roll,'YXZ');
    camera.updateMatrixWorld();
  }

  function update(dt,read,{third=true,paused=false}={}) {
    if(!state.active)return false;
    // A teleport or a GPS/room transition takes precedence even if a caller
    // forgot to dismount before changing the mode. Never restore old coordinates.
    if(allowed() || Math.abs(player.x-previous.x)>0.19 || Math.abs(player.z-previous.z)>0.19 ||
      Math.abs(player.y-previous.y)>0.32 || position.distanceToSquared(previous)>0.06) {
      dismount();
      return false;
    }
    const step=clamp(dt,0,0.092);
    let change=false;
    if(!paused && step>0){
      if(state.slalom?.phase!=='result')driveStep(step,read);
      if(slalom){
        const s=slalom.state,gate=s.index;
        change=slalom.update(step,read.move.y>0.04);
        if(feedback&&gate!==s.index){
          const clean=s.last>0,pace=clamp(speed/10.15,0,1);
          feedback({kind:'skill',surface:'stone',x:player.x,z:player.z,y:player.y,ground:player.y,
            vx:player.vx,vy:0,vz:player.vz,force:pace,quality:clean?pace:0,
            result:clean?'clean':'miss',label:!clean?'Missed gate':s.phase==='result'?'Finish':'Gate '+s.index});
        }
      }
    }
    if(paused || state.slalom?.phase==='result'){
      held=stopping=false;
      speed=walker.speed=state.speed=state.kmh=player.vx=player.vz=0;
      walker.vel.set(0,0,0);
      pose.lean=pose.steer=0;
      state.braking=pose.braking=state.blocked=false;
    }
    if(!paused || faceFirst!==!third)view(step,read,third);
    if(change)onChange(state);
    return true;
  }
  function brake(on){held=!!on&&state.active;}
  return {state,getState:()=>state,get active(){return state.active;},mount,dismount,startSlalom,
    toggle:()=>state.active?dismount():mount(),update,cameraFirst,brake};
}
