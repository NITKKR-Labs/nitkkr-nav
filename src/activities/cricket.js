import * as T from 'three';
import {BALL,crease,createOver,facing,OVER,ropeAt} from './cricket-model.js';
import {COURTS,courtPoint,fieldPoint} from '../campus/architecture/sports-layout.js';
import {gameBall,batch,chevron,SUN,AQUA} from './art.js';

const pitch=COURTS.cricket,rot=-pitch.yaw*Math.PI/180;
const {clamp,damp,smoothstep}=T.MathUtils;
const bestKey='kkr.cricket.high';
const resting={move:{x:0},look:{x:0,y:0}};
const turfAt=p=>Math.min(1,smoothstep(Math.abs(p.x),1.27,2.19)+smoothstep(Math.abs(p.z),26.99,28.2));
const floorAt=p=>(COURTS.track.surfaceY-pitch.surfaceY)*turfAt(p);
export function nearCrease(p){
  const local=courtPoint(pitch,p.x,p.z);
  return Math.hypot(local.x-crease.x,local.z-crease.z)<3.3;
}

// Course markers are visible only while playing. The rope sits just inside
// the running track and uses the exact ellipse used to judge boundaries.
function equipment(root,field,scene){
  const ball=gameBall(root,field,false,BALL,true);
  const rope=batch(root,field,new T.BoxGeometry(),192,'Cricket boundary',true);
  const arrows=batch(root,field,new T.BoxGeometry(),6,'Direction of drive',true);
  const mark=batch(root,field,new T.RingGeometry(.907,1,40).rotateX(-Math.PI/2),1,'Landing mark',true);
  const trail=batch(root,field,new T.SphereGeometry(1,9,7),9,'Delivery trace');
  for(let i=0;i<192;i++){
    const a=ropeAt(i*Math.PI/96),b=ropeAt((i+1)*Math.PI/96);
    const dx=b.x-a.x,dz=b.z-a.z;
    rope.place((a.x+b.x)*.5,.032,(a.z+b.z)*.5,.075,.072,Math.hypot(dx,dz)+.02,Math.atan2(dx,dz),i%5===0?0xd94a37:0xd4c5a4);
  }
  rope.flush();
  const bails=[-1,1].map(side=>{
    const mesh=scene.getObjectByName('Cricket bail '+side);
    return mesh?{mesh,side,start:mesh.position.clone(),turn:mesh.quaternion.clone()}:null;
  }).filter(Boolean);
  function flick(t){
    for(const {mesh,start,turn,side} of bails){
      mesh.position.copy(start);
      mesh.quaternion.copy(turn);
      if(t<=0)continue;
      const up=side>0?1.51:2.04;
      const h=(up+Math.sqrt(up*up+19.62*(start.y-.063)))/9.81;
      const time=Math.min(t,h+.213),second=Math.max(0,time-h);
      mesh.position.x+=side*time*(1.323+.28*side);
      mesh.position.z+=time*(1.99-.33*side);
      mesh.position.y=t<h?start.y+up*t-4.905*t*t:.063+second*(1.043-4.905*second);
      mesh.rotateZ(side*time*10.41);
      mesh.rotateY(6.79*time);
    }
  }
  function show(s,windup){
    const active=['ready','bowling','delivery','review'].includes(s.mode);
    const b=s.delivery,t=s.clock-windup;
    mark.reset();trail.reset();arrows.reset();
    if(active){
      const aimed=s.aim*1.206;
      for(const d of [1.126,1.873]){
        chevron(arrows,Math.sin(aimed)*d,.016,crease.z-.653-Math.cos(aimed)*d,Math.PI-aimed,.572,s.charge>.6?SUN:AQUA);
      }
      if(s.mode==='delivery'&&!s.bounced){
        const radius=.194+.32*clamp(1-t/(1.45*b.t1),0,1);
        mark.place(b.bounce.x,.022,b.bounce.z,radius,1,radius,0,SUN);
      }
    }
    if(s.ball){
      const p=s.ball;
      // The ball stays true to scale. A short trace keeps a fast white
      // delivery readable in portrait, where it may cover just two pixels.
      for(let i=1;i<=8;i++){
        const delay=i*.007;
        const q=s.mode==='delivery'&&t>=delay?b.sample((t-delay)/1.45):
          s.shot?.hit&&s.flight>delay&&s.flight<Math.min(s.shot.stop,s.shot.cross,s.shot.fielded?.t??Infinity)?s.shot.sample(s.flight-delay):null;
        if(!q)continue;
        const k=(9-i)/8,w=(s.shot?.hit ? .026 : .034)*k;
        trail.place(q.x,q.y,q.z,w,w,w,0,0xeac382);
      }
      const floor=floorAt(p);
      ball.display({x:p.x,z:p.z,y:p.y+floor},floor,t*32);
    }else ball.display(null);
    flick(s.shot?.bowled?s.flight-s.shot.delay:0);
    arrows.flush();mark.flush();trail.flush();
  }
  return {show,dispose(){
    flick(0);
    for(const obj of [mark,arrows,rope,trail,ball])obj.dispose();
  }};
}

const outcome=q=>q.caught?'Caught':q.fielded?'Fielded · '+q.runs+(q.runs===1?' run':' runs'):!q.hit?q.style:q.runs===6?'Six!':q.runs===4?'Four!':q.runs===1?'Single':q.runs?q.runs+' runs':'Dot ball';
const card=s=>s.results.map(q=>q.bowled||q.caught?'W':q.runs||'·').join('   ');
export function createCricket({root,scene,field,camera,player,walker,arrive,input,phone,isThird,social,state,reduced,sound,finish,feedback}){
  const game=createOver({wet:field.uniforms.uWet?.value||0,sound,reaction:reduced?.() ? .78 : 1});
  const s=game.state;
  const go=facing();
  arrive(go.x,go.z,pitch.yaw,pitch.surfaceY);
  walker.speed=0;walker.vel.set(0,0,0);
  social.sit(null);
  root.position.set(pitch.x,pitch.surfaceY,pitch.z);
  root.rotation.y=rot;
  root.updateMatrixWorld(true);
  const items=equipment(root,field,scene);
  const prior=new T.Quaternion(),viewStart=new T.Vector3(),viewEnd=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
  let best=0,tilt=0,complete=false,follow=0,lastThird;
  let nextBounce=0,judged=false;
  try{best=Number(localStorage.getItem(bestKey))||0;}catch{}
  // Sample the analytic trajectory at the actual contact time. A camera
  // frame can arrive well after the ball has left the bat or wicket.
  function contact(kind,path,t,extra={}){
    const h=t>0?-.001:.001;
    const p=path.sample(t),q=path.sample(t+h);
    const v=new T.Vector3(q.x-p.x,q.y-p.y,q.z-p.z).multiplyScalar(1/h).applyQuaternion(root.quaternion);
    const at=fieldPoint(pitch,p.x,p.z),ground=pitch.surfaceY+floorAt(p);
    const force=kind==='bounce'?Math.abs(v.y)/13:v.length()/(kind==='hit'&&t>0?24:36);
    const surface=kind==='hit'?'wood':field.uniforms.uWet?.value>.3?'wet':turfAt(p)>.5?'grass':'dust';
    feedback({kind,surface,...at,y:ground+p.y,ground,vx:v.x,vy:v.y,vz:v.z,force:clamp(force,0,1),quality:0,...extra});
  }
  function contacts(wasBounced,hadShot){
    if(s.bounced&&!wasBounced)contact('bounce',s.delivery,s.delivery.t1,{voiced:true});
    const q=s.shot;
    if(!q)return;
    if(!hadShot){
      nextBounce=0;judged=false;
      if(q.hit)contact('hit',q,0,{quality:q.quality,stop:q.quality>.842,voiced:true});
    }
    if(judged)return;
    if(!q.hit){
      if(q.bowled&&s.flight<q.delay)return;
      contact(q.bowled?'hit':'skill',q,q.bowled?q.delay:0,{result:'miss',label:q.bowled?'Bowled':'Miss',voiced:q.bowled});
      judged=true;
      return;
    }
    // A catch ends the trajectory before a projected landing. Wait for
    // the actual catch, boundary or stop before announcing the outcome.
    const end=Math.min(q.fielded?.t??Infinity,q.cross,q.stop,5.4);
    while(nextBounce<q.bounces.length&&q.bounces[nextBounce]<=Math.min(s.flight,end)){
      contact('bounce',q,q.bounces[nextBounce],{voiced:nextBounce===0});
      nextBounce++;
    }
    if(s.flight<end)return;
    judged=true;
    const label=q.caught?'Caught':q.runs===6?'Six':q.runs===4?'Four':q.runs===1?'Single':q.runs?q.runs+' runs':'Dot ball';
    contact('skill',q,end,{quality:q.runs?q.quality:0,result:q.runs?'clean':'miss',label,voiced:q.runs>=4});
  }
  function hud(){
    if(complete)return;
    const q=s.shot,pending=s.mode==='bowling'||s.mode==='delivery';
    const reviewing=s.mode==='review';
    const speed=Math.round(s.delivery.speed*3.6);
    const explain=phone?'Swipe to aim':'A / D to aim';
    const help=explain+' · Release in the green';
    const launch=s.held&&s.charge>.57;
    let hint,detail,action;
    if(s.mode==='ready'){
      detail='6 balls'+(best?' · Best '+best:'');
      hint=explain+' · Tap to drive, hold to loft';
      action='Face bowler';
    }else if(pending){
      detail='Ball '+(s.balls+1)+' / 6 · '+speed+' km/h';
      hint=s.swing?(s.swing.valid?'Watch the ball':'Early swing'):s.held?
        (launch?'Loft':'Drive')+' · Let go in the green':help;
      action=s.swing?'':s.held?'Release':'Swing';
    }else{
      const mark=q.hit?' · '+Math.round(q.distance)+' m':'';
      detail=outcome(q)+mark+' · '+s.balls+' / 6';
      const grade=!q.hit?q.reason:q.quality>.842?'Middle of the bat':q.error<0?'Early':'Late';
      hint=reviewing?card(s):q.hit?q.style+' · '+grade:grade;
      action=reviewing?'Next ball':'';
    }
    const target=pending&&!s.swing;
    Object.assign(state,{phase:s.mode==='ready'?'ready':'active',score:s.score,unit:'Runs',action,hint,detail,
      attempt:Math.min(OVER,s.balls+1),total:OVER,time:s.elapsed,progress:s.balls/OVER,
      target:target?s.target:0,tolerance:s.tolerance,power:target?s.power:0});
    if(s.completed){
      complete=true;
      const record=s.score>best;
      if(record)try{localStorage.setItem(bestKey,String(s.score));}catch{}
      const sixes=s.results.filter(q=>q.runs===6).length;
      finish({detail:(record?'Personal best':'Over complete')+(sixes?' · '+sixes+(sixes===1?' six':' sixes'):''),
        hint:card(s)+'    /    Best '+Math.max(s.score,best)});
    }
  }
  function viewpoint(dt,third,justChanged){
    const portrait=smoothstep(1-camera.aspect,0,.6);
    // Offset the eye from the stumps so the blade and approaching ball are
    // always on opposite sides of the shoulder. Eyes track the bounce in FPS.
    if(third){
      eye.set(1.11-.43*portrait,2.287,crease.z+3.49);
      aim.set(-.067,.942,crease.z-3.44);
    }else{
      const head=social.workoutEye();
      if(head)root.worldToLocal(eye.copy(head));
      else eye.set(crease.x,1.665,crease.z);
      eye.y=clamp(eye.y,1.47,1.712);
      eye.x-=.103;eye.y+=.013;eye.z+=.117;
      const near=s.ball&&s.mode==='delivery'?smoothstep(s.ball.z,2.9,8.49):0;
      aim.set(-.052,-.845-near*1.061,crease.z-5.006);
    }
    aim.y+=tilt;
    // First person stays at the crease. The optional third-person chase
    // follows a lofted drive from behind without crossing the ball's path.
    const hit=s.mode==='outfield'&&s.shot.hit;
    const f=hit?smoothstep(s.flight,0,.428):0;
    follow=justChanged?f:damp(follow,f,hit?16:10,dt);
    if(hit&&(s.ball||s.shot.fielded)){
      const {x,y,z}=s.ball||s.shot.fielded;
      const a=s.shot.angle;
      if(third&&!reduced?.()){
        const dist=Math.max(0,(s.ball?.d??s.shot.fielded.d)-6.871);
        viewStart.set(.72+Math.sin(a)*dist,2.3+.793*y,crease.z+.66-Math.cos(a)*dist);
        eye.lerp(viewStart,follow);
      }
      // Keep the first-person sightline away from the hands at impact.
      viewEnd.set(x+Math.sin(a)*.225,(y??1)+.078,z-Math.cos(a)*.225);
      aim.lerp(viewEnd,reduced?.()?follow*.64:follow);
    }
    root.localToWorld(eye);root.localToWorld(aim);
    const easing=justChanged||reduced?.() ? 1 : 1-Math.exp(-dt*(hit?18:s.mode==='review'||s.mode==='done'?5:14));
    camera.position.lerp(eye,easing);
    // Blend look direction across the change back to the batting end.
    prior.copy(camera.quaternion);
    camera.lookAt(aim);
    camera.quaternion.slerp(prior,1-easing);
    const fov=third?54+13*portrait:84+15*portrait;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.updateMatrixWorld(true);
  }
  function drive(dt,paused){
    const third=isThird();
    const read=paused?resting:input.read(dt);
    if(!paused){
      tilt=clamp(tilt-read.look.y*3,-1.64,1.56);
      const wasBounced=s.bounced,hadShot=!!s.shot;
      game.advance(dt,read.move.x,read.look.x);
      if(feedback)contacts(wasBounced,hadShot);
    }
    const {bowler,bat,fielders}=game.pose();
    const a=fieldPoint(pitch,bowler.x,bowler.z);
    const y=pitch.surfaceY;
    social.setBowler({...a,y,yaw:rot+Math.PI,phase:bowler.phase});
    social.setFielders(fielders.map(p=>({...p,...fieldPoint(pitch,p.x,p.z),y:COURTS.track.surfaceY,yaw:rot+p.yaw})));
    social.setWorkout({kind:'bat',...go,y,yaw:rot,first:!third,phase:bat.phase,aim:bat.aim});
    field.uniforms.uWalker.value.w=0;
    items.show(s,game.windup);
    viewpoint(dt,third,third!==lastThird);
    lastThird=third;
    hud();
  }
  function dispose(){
    social.setBowler(null);social.setFielders(null);social.setWorkout(null);
    items.dispose();
    input.release();
    player.pitch=-.048;
  }
  hud();
  return {drive,model:game,dispose,press(){const ok=game.press();hud();return ok;},release(){const ok=game.release();hud();return ok;}};
}
