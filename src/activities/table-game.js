import * as T from 'three';
import {createTable,tableProps,TABLE} from './table.js';
import {createRally,ROUND_SECONDS} from './rally.js';
import {AQUA,SUN,VERMILION,batch,celebration} from './art.js';

const up=new T.Vector3(0,1,0);
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(x,lo));

export function createTableGame({state,root,field,input,camera,finish,settings,feedback,reduced}){
  const sim=createRally(),g=sim.state;
  const table=createTable(field),items=tableProps(field);
  const circles=batch(root,field,new T.RingGeometry(0.86,1,40).rotateX(-Math.PI/2),2,'Bat target');
  const streamers=celebration(root,field,reduced);
  const {p,hero,machine}=g;
  const arm=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
  const prior={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov};
  const {x=0,z=0,yaw=0}=settings;
  root.position.set(x,0,z);root.rotation.y=-yaw*Math.PI/180;
  root.add(table,...Object.values(items));
  root.updateMatrixWorld(true);
  let targetX=0,oldScore=0;
  Object.assign(state,{phase:'ready',remaining:ROUND_SECONDS,action:'Serve',detail:'60 second rally',
    hint:'Move with A/D, arrows or a swipe. Swing as the ball reaches you.'});

  function eyeOnTable(){
    // The phone uses a steeper perspective so both ends of the baseline stay
    // within reach, even with a thumb on the action button.
    const portrait=clamp((1.24-camera.aspect)/0.72,0,1);
    root.localToWorld(eye.set(0,2.08+0.64*portrait,2.43-0.32*portrait));
    root.localToWorld(aim.set(0,0.85,0.439-0.06*portrait));
    camera.position.copy(eye);
    camera.lookAt(aim);
    const fov=54+portrait*clamp(40+Math.max(0,0.455-camera.aspect)*92,40,51);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.updateMatrixWorld(true);
  }

  function pose(){
    items.ball.position.set(p.x,p.y,p.z);
    const onTable=Math.abs(p.x)<=TABLE.halfWidth && Math.abs(p.z)<=TABLE.halfLength;
    items.contact.position.set(p.x,onTable?TABLE.top+0.002:0.011,p.z);
    items.contact.scale.setScalar(1+Math.max(0,p.y-TABLE.top)*2.05);
    items.contact.material.uniforms.uDensity.value=onTable?clamp(0.65-(p.y-TABLE.top)*0.76,0.13,0.6):0.24;
    const swing=paddle=>Math.sin(Math.PI*clamp(paddle.swing/0.28,0,1));
    const swingH=swing(hero),swingM=swing(machine);
    items.player.position.set(hero.x,hero.y,hero.z+0.058-swingH*0.09);
    items.player.rotation.set(-0.41+0.32*swingH,0.21*hero.x,-0.39-swingH*0.19);
    items.ai.position.set(machine.x,machine.y,machine.z-0.054+swingM*0.091);
    items.ai.rotation.set(0.09+0.3*swingM,0.19*machine.x,0.24);
    items.drive.position.set(machine.x,0.797,-1.676);
    items.shaft.position.copy(items.drive.position);
    arm.set(0,-0.155,0).applyQuaternion(items.ai.quaternion).add(items.ai.position).sub(items.drive.position);
    items.shaft.scale.y=arm.length();
    items.shaft.quaternion.setFromUnitVectors(up,arm.normalize());
    circles.reset();
    if(g.incoming && g.phase==='live'){
      const aligned=Math.abs(g.crossX-hero.x)<0.154;
      const tint=aligned?(g.eta<=0.252?AQUA:SUN):VERMILION;
      circles.place(clamp(g.crossX,-0.695,0.695),TABLE.top+0.007,0.982,0.094,1,0.087,0,tint);
    }
    circles.flush();
  }

  function press(){
    const accepted=sim.press();
    if(g.started){state.phase='playing';state.action=g.phase==='live'?'Swing':'';}
    return accepted;
  }
  let placement=0;
  function contacts(phase,vz,vy,rally,prevX,dt){
    const serve=phase==='toss'&&g.phase==='live';
    if(!serve&&phase!=='live')return;
    const strike=g.phase==='live'&&(serve||vz*p.vz<0);
    const bounce=g.phase==='live'&&vy<0&&p.vy>0;
    const lost=g.phase==='reset'&&g.score===oldScore;
    if(!strike&&!bounce&&!lost)return;
    // The substepped rally can already be several centimetres beyond
    // the bat at draw time. Trace back to the bat or tabletop.
    const paddle=vz<0?machine:hero;
    const back=strike?(p.z-paddle.z)/p.vz:bounce?(p.y-TABLE.top-TABLE.radius)/p.vy:0;
    const at=new T.Vector3(p.x-p.vx*back,p.y-(p.vy+4.905*back)*back,p.z-p.vz*back);
    const speed=new T.Vector3(p.vx,p.vy+9.81*back,p.vz).applyQuaternion(root.quaternion);
    const returned=g.rally>rally;
    if(strike&&paddle===hero&&!serve){
      const x=hero.x+(prevX-hero.x)*clamp(back/dt,0,1);
      placement=clamp(1-Math.abs(at.x-x)/.154,0,1);
    }
    const quality=returned||(strike&&paddle===hero&&!serve)?placement:0;
    const force=strike?speed.length()/12:bounce?Math.abs(speed.y)/10:0;
    root.localToWorld(at);
    // Only the legal bounce on the far side earns a return. The robot
    // missing that same shot can add match points, never a second combo.
    feedback({kind:strike?'hit':bounce?'bounce':'skill',surface:'wood',indoor:true,
      x:at.x,y:at.y,z:at.z,ground:TABLE.top,vx:speed.x,vy:speed.y,vz:speed.z,
      force:clamp(force,0,.58),quality,
      ...(returned&&{result:'clean',label:'Return'}),...(lost&&{result:'miss',label:'Miss'})});
  }
  function update(dt){
    const control=input?.read(dt);
    if(control){
      targetX=clamp(targetX+control.move.x*2.04*dt+control.look.x*1.67,-0.87,0.87);
      if(control.jump)press();
    }
    const phase=g.phase,vz=p.vz,vy=p.vy,rally=g.rally,prevX=hero.x;
    sim.advance(dt,targetX);
    if(feedback)contacts(phase,vz,vy,rally,prevX,dt);
    if(g.score>=oldScore+2)streamers.start(p.x,1.02,-1.37);
    oldScore=g.score;
    streamers.update(dt);
    pose();
    state.time=g.clock;
    state.remaining=ROUND_SECONDS-g.clock;
    state.progress=g.clock/ROUND_SECONDS;
    state.score=g.score;
    if(g.phase==='done'){
      finish({detail:g.score+' points',hint:'Best rally · '+g.best+' returns'});
      return;
    }
    const swing=g.phase==='live' && g.incoming;
    state.power=swing?clamp(1-g.eta/0.81,0,1):0;
    state.target=swing?0.852:0;
    state.action=g.phase==='ready'?'Serve':g.phase==='live'?'Swing':'';
    state.detail=g.notice || 'Rally '+g.rally+'   ·   Best '+g.best;
    if(swing)state.hint='Line up with the ring. Swing when it turns green.';
    else state.hint=g.started?'Move the bat with A/D, arrows or a swipe.':'Serve to start the 60-second clock.';
  }
  function dispose(){
    circles.dispose();
    streamers.dispose();
    table.userData.dispose();
    for(const m of Object.values(items)){m.geometry.dispose();m.material.dispose();}
    camera.position.copy(prior.position);camera.quaternion.copy(prior.quaternion);
    camera.fov=prior.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
  pose();
  eyeOnTable();
  return {update,press,dispose,eyeOnTable,after:streamers.update};
}
