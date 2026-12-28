import {MathUtils} from 'three';
import {travelPhase} from '../figure/strides.js';
import {gesture} from './protocol.js';
import {fielderContact} from './cricket.js';

const {sin,cos,PI,hypot,atan2}=Math;
const {smoothstep:smooth,clamp}=MathUtils;
const grip=fielderContact('catch'),pickup=fielderContact('pickup');
const yaw=.173,c=cos(yaw),s=sin(yaw);
const level=age=>.471*cos(2.43*age);

// The existing cupped-hand poses solve both arms to the middle knuckles.
// Keep the fuselage between them during the windup and the low pickup.
function inHands(model,p,phase,bank,pitch){
  const low=p.workout.kind==='pickup',target=low?pickup:grip;
  const reach=smooth(phase,.012,.5)*(1-smooth(phase,.5,.984));
  const tuck=smooth(phase,.513,.719)*(1-smooth(phase,.719,.986));
  const y=.932+(target.y-.932)*reach+(low?.19:-.04)*tuck;
  const z=.347+(target.z-.347)*reach-.127*tuck;
  p.workout.phase=phase;
  model.position.set(p.x+sin(p.yaw)*z,p.y+y,p.z+cos(p.yaw)*z);
  model.rotation.set(-pitch,p.yaw,bank,'YXZ');
}

// Lift and drag are tuned for the little foam model. Banking diverts
// lift into a turn. Resolve wind at release, then integrate by distance so
// a slow frame or a change of weather cannot change a measured throw.
function toss(start,bank,weather){
  const wind=weather.wind??1.9,angle=(weather.angle??.9)+yaw;
  const forward=wind*sin(angle),cross=wind*cos(angle);
  const trim=1-(sin(bank)/sin(.471))**2;
  const span=14.72+9.97*trim+clamp(.29*forward,-.98,.98);
  const drift=clamp(.326*cross-5.74*sin(bank),-3.03,3.03);
  const height=1.46+1.16*trim;
  const duration=2.53+.67*trim;
  const distance=hypot(span,drift);
  const {x,y,z}=start;
  const landing={x:x+s*span+c*drift,z:z+c*span-s*drift};
  function pose(model,time){
    const t=clamp(time/duration,0,1);
    const u=t+.239*t*(1.-t),v=u*(1-u);
    const rise=height*4*v*(1.35-.7*u);
    const slope=4*height*((1-2*u)*(1.35-.7*u)-.7*v)+pickup.y-y;
    const pitch=(atan2(slope,hypot(span,drift*2*u))+.036)*(1-smooth(t,.89,1));
    const roll=bank*(1-smooth(t,.02,.79))-.056*drift*sin(PI*u);
    model.position.set(x+s*span*u+c*drift*u*u,y+(pickup.y-y)*u+rise,z+c*span*u-s*drift*u*u);
    model.rotation.set(-pitch,yaw+atan2(drift*2*u,span),roll,'YXZ');
  }
  return {pose,landing,duration,distance};
}

// Move the spotter by distance walked, with a short turn at either end.
// Leave enough time for the model to touch down before the pickup begins.
function runTo(p,x,z,startX,startZ,age){
  const dx=x-startX,dz=z-startZ,length=hypot(dx,dz);
  const duration=Math.max(.5,length/3.31);
  const f=clamp(age/duration,0,1),u=f*f*(3.-2.*f);
  p.x=startX+dx*u;p.z=startZ+dz*u;
  p.speed=length*6*f*(1-f)/duration;
  p.phase=(travelPhase(f,length,duration)/(p.look?.scale??1))%1;
  const walk=atan2(dx,dz),face=yaw+PI;
  const moving=smooth(f,0,.19)*(1-smooth(f,.79,1));
  p.yaw=face+atan2(sin(walk-face),cos(walk-face))*moving;
  return age-duration;
}

export function gliderPractice(model,people,notify){
  const [pilot,spotter]=people;
  const spare=model.clone();
  spare.name='Spare glider';
  model.parent.add(spare);
  const crouch={kind:'pickup',phase:0};
  pilot.workout={kind:'catch',phase:.5};
  for(const p of [pilot,spotter])p.look.scale=p.look.width=1;
  let returning=null;
  let mode='ready',age=0,bank=.2,rest=0,best=0,shot=null,manual=false,clock=0;
  function title(){
    if(mode==='ready')return best?'Try another throw':'Ready a glider';
    if(mode!=='aim')return null;
    const n=Math.round(Math.abs(bank)*180/PI);
    return 'Launch · '+(n<5?'level!':n+'° '+(bank>0?'right':'left'));
  }
  function press(perform){
    if(mode==='ready'){
      mode='aim';age=0;manual=true;rest=bank;
      return 'Tap again when the wings are level';
    }
    if(mode==='aim'){
      mode='toss';age=0;
      perform?.('point');
    }
  }
  function cancel(){
    mode='ready';manual=false;age=0;bank=0;shot=null;
    spare.visible=false;
    spotter.workout=null;returning=null;
  }
  function step(dt,weather,close,now,busy){
    age+=dt;clock+=dt;
    pilot.yaw=yaw;
    if(mode==='aim'&&!close&&dt>0)cancel();
    if(returning){
      returning.age+=dt;
      if(runTo(spotter,spotter.x,spotter.z,returning.x,returning.z,returning.age)>=0)returning=null;
    }
    if(mode==='ready'){
      // Demonstrate a throw for passers-by. Yield the next one to anyone
      // who approaches, with no automatic score or notification.
      bank+=(.2+.063*sin(clock*2.19)-bank)*(1-Math.exp(-7*dt));
      if(close)age=0;
      else if(age>6.2){age=0;mode='toss';rest=bank;}
    }
    if(mode==='aim')bank=rest+(level(age)-rest)*smooth(age,0,.105);
    if(mode==='toss'&&!manual)bank=rest+(.325*sin(clock*.65)-rest)*smooth(age,0,.39);
    if(mode==='toss'&&age>=.52){
      const start={x:pilot.x+s*grip.z,y:pilot.y+grip.y,z:pilot.z+c*grip.z};
      shot=toss(start,bank,weather);
      shot.x=spotter.x;shot.z=spotter.z;
      mode='flight';age-=.52;returning=null;
    }
    if(mode!=='flight'){
      const windup=mode==='toss'?sin(PI*age/.52):0;
      const tilt=.043+(mode==='toss'?.405*smooth(age,.15,.52):0);
      pilot.workout.kind='catch';
      inHands(model,pilot,.5+.112*windup,bank,tilt);
      if(!returning)spotter.yaw=yaw+PI;
    }else{
      shot.pose(model,age);
      const after=age-shot.duration;
      // The thrower picks up a spare while the spotter runs to the mark.
      spare.visible=true;
      const lift=smooth(age,1.18,1.93);
      if(age<.43){
        pilot.workout.kind='catch';
        pilot.workout.phase=.5*(1-smooth(age,.02,.42));
      }else if(age<1.18){
        pilot.workout.kind='pickup';
        pilot.workout.phase=.5*smooth(age,.43,1.18);
      }
      if(age<1.18){
        spare.position.set(pilot.x+s*pickup.z,pickup.y,pilot.z+c*pickup.z);
        spare.rotation.set(0,yaw,0,'YXZ');
      }else{
        pilot.workout.kind=age<1.93?'pickup':'catch';
        const phase=age<1.93?.5*(1-lift):.5*smooth(age,1.93,2.44);
        inHands(spare,pilot,phase,0,.043*lift);
      }
      const arrived=runTo(spotter,shot.landing.x+s*pickup.z,shot.landing.z+c*pickup.z,shot.x,shot.z,age-.18);
      if(after>=0&&!shot.scored){
        shot.scored=true;
        if(manual&&!busy){
          best=Math.max(shot.distance,best);
          notify(shot.distance.toFixed(1)+' m · Best throw '+best.toFixed(1)+' m');
        }
      }
      const collect=Math.min(arrived,after);
      if(collect>=0){
        spotter.workout=crouch;
        crouch.phase=.5*smooth(collect,.06,.64);
        if(collect>=.64){
          const lift=smooth(collect,.64,1.31);
          const p=.5*(1-lift);
          const angle=model.rotation.y;
          inHands(model,spotter,p,0,0);
          model.rotation.y=angle+(yaw-angle)*lift;
        }
        if(collect>=1.31){
          model.position.copy(spare.position);
          model.quaternion.copy(spare.quaternion);
          cancel();
          returning={x:spotter.x,z:spotter.z,age:0};
        }
      }
    }
    for(let i=2;i<people.length;i++){
      const p=people[i],dx=model.position.x-p.x,dz=model.position.z-p.z;
      p.yaw=atan2(dx,dz);
      p.lookY=clamp(.009*(model.position.y-1.6)/Math.max(.9,hypot(dx,dz)),-.002,.002);
      if(!shot)continue;
      const a=i===2?age:age-shot.duration+.68;
      const id=i===2?'point':'clap';
      if(a>=0&&a<gesture(id).seconds){p.emote=id;p.until=now+gesture(id).seconds-a;}
    }
  }
  return {title,press,cancel,step};
}
