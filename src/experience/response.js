// One physical contact feeds the surface, camera and sound together.
// All positions are world metres. Game rules never read presentation state.
import {MathUtils} from 'three';
import {createFootprints} from './footprint.js';
import {createInertia} from './inertia.js';
import {locateSound} from './pitch-sound.js';
import {createImpactClock,createSkill} from '../activities/skill.js';

const unit=n=>MathUtils.clamp(n||0,0,1);
const ease=MathUtils.smoothstep;
const fingers=['l','r'];
export function createResponse({camera,frame,scene,field,player,phone,quality,reduced,
   sound,surface,read,write,weather}){
  const lens=createInertia(camera,frame,{phone,quality});
  const fx=createFootprints({scene,field,quality,phone});
  const impact=createImpactClock();
  const skill=createSkill({read,write,positive:(gain,action)=>{
    const audio=sound();
    if(audio?.enabled){audio.accent(gain);audio.reward?.(gain,action);}
  }});
  const stats={contacts:0,steps:0,lands:0,brakes:0,last:null,lastFoot:null};
  let cooldown=0,elapsed=0,lastContact=-1,previousSpeed=0;
  let left=false,right=false,indoors=0,step=0,paused=false,off=false;
  let activity=null,slalom=null;
  function cut(){
    frame.cut?.();lens.reset();fx.clear();impact.reset();
    cooldown=0;elapsed=0;lastContact=-1;previousSpeed=0;
    left=right=false;indoors=step=0;
  }
  function start(id,key){
    activity=id;
    skill.begin(id,key);
    impact.reset();
  }
  function sync(game,course){
    if(course!==slalom){
      slalom=course;
      if(!game?.id)start(course?'slalom':null,course);
    }
    if(game?.phase==='result'||course?.phase==='result')skill.finish();
  }
  function begin(dt,{menu=false,disabled=false}={}){
    lens.restore();
    paused=menu;
    off=disabled||reduced();
    if(off||paused){impact.reset();lens.reset();}
    if(!paused)skill.update(dt);
    fx.update(paused?0:dt,off);
    cooldown=Math.max(0,cooldown-dt);
    elapsed+=dt;
  }
  function event(e){
    if(e.result)skill.accept(e);
    if(paused||e.kind==='skill')return;
    const force=unit(e.force);
    if(!force)return;
    stats.contacts++;
    stats.last=e;
    const w=weather();
    if(!e.indoor&&!e.enclosed&&e.surface!=='wood'&&e.surface!=='water'&&e.kind!=='net'){
      if(w.snow>.22)e={...e,surface:'snow'};
      else if(w.wet>.23&&(e.surface!=='grass'||w.wet>.83))e={...e,surface:'wet'};
    }
    const where=locateSound(camera,e,1);
    const distance=where?Math.min(1,where.gain*1.72):0;
    const isPlayer=e.personal||e.kind==='foot'||e.kind==='land'||e.kind==='brake';
    const pan=e.pan??where?.pan??0;
    if(!off){
      if(e.kind!=='wall')fx.emit(e);
      const weight=unit(force*(.91+.16*unit(e.quality))*(1+.032*Math.min(5,skill.state.combo)));
      // Quieter events leave the eye alone. A ball over the far touchline
      // shouldn't bump the lens, even if it hit a post very hard.
      const hit=e.kind==='wall'?1:e.kind==='land'?.94:e.kind==='brake'?.24:
        e.kind==='kick'?.66:e.kind==='hit'?.52:e.kind==='net'?.37:0;
      if(hit)lens.impulse(hit*weight*(isPlayer?1:distance),pan,e.kind==='land'||e.kind==='brake'?-1:1);
      if(e.stop)impact.request(activity,e);
    }
    const audio=sound();
    if(!e.voiced&&audio?.enabled&&(isPlayer||where)){
      audio.contact?.(e,pan,isPlayer?1:distance,isPlayer?0:where.delay);
    }
  }
  function plant(x,y,z,vx,vz,force,kind,pan,indoor=false){
    const type=indoor?'stone':surface(x,z,y);
    if(kind==='foot'){stats.steps++;stats.lastFoot=pan;}
    if(kind==='land')stats.lands++;
    if(kind==='brake')stats.brakes++;
    if(type==='grass'&&y<.3)field.bend(x,z,kind==='land'?.56:.215+.082*force,vx,vz,.44+.5*force);
    event({kind,pan,x,y,z,ground:y,vx,vy:0,vz,force,surface:type,personal:true,indoor});
    lastContact=elapsed;
  }
  function walkerStep(w,shoes,landed,falling){
    const {vx,vz,x,y,z}=player;
    const speed=Math.hypot(vx,vz);
    const rolling=player.onGround&&!falling;
    const lost=previousSpeed-speed;
    previousSpeed=speed;
    if(!rolling){left=right=false;return;}
    if(landed&&w.lastFallSpeed>1.45){
      const f=unit(w.lastFallSpeed/10);
      plant(x,y,z,vx,vz,f,'land',0);
      cooldown=.25;
    }else if(player.impact>.025){
      event({kind:'wall',surface:'stone',force:player.impact,x,y:y+.9,z,personal:true});
      plant(x,y,z,vx,vz,player.impact*.58,'brake',0);
      cooldown=.3;
    }else if(cooldown<=0&&speed+lost>4.15&&
             (w.mode==='stop'||lost>1.85||Math.abs(w.turnRate)>5.9&&w.accelF< -4)){
      plant(x,y,z,vx,vz,unit((speed+lost)/8)*.88,'brake',Math.sign(w.turnRate)*.21);
      cooldown=.44;
    }
    for(const key of fingers){
      const shoe=shoes?.[key];
      if(!shoe)continue;
      const was=key==='l'?left:right;
      // Hysteresis prevents a second strike at toe roll. Use the actual
      // tread rather than a running timer so wall slides stay silent.
      const down=shoe.pinned||shoe.lift<(was?.028:.009);
      if(key==='l')left=down;else right=down;
      if(was||!down||speed<.43||elapsed-lastContact<.117)continue;
      const [u,,v]=shoe.ankle;
      const ground=y+MathUtils.clamp(shoe.ground||0,-.29,.32);
      plant(u,ground,v,vx,vz,.19+.76*ease(speed,.32,7.6),'foot',key==='l'?-.17:.17);
    }
  }
  function tumble(force){
    if(!force)return;
    plant(player.x,player.y,player.z,0,0,force,'land',0);
    cooldown=.32;
  }
  function indoorStep(dt,speed){
    if(!(speed>.38)||paused){indoors=0;return;}
    indoors+=dt*speed/MathUtils.lerp(.72,1.65,ease(speed,1.45,5.3));
    if(indoors<1)return;
    indoors%=1;
    const {x,y,z,vx,vz}=player;
    plant(x,y,z,vx,vz,.2+.51*ease(speed,0,5.4),'foot',++step%2?.16:-.16,true);
  }
  function cameraStep(dt,opts){
    lens.apply(dt,{...opts,enabled:!off&&!paused&&!opts.stationary&&!opts.aim});
  }
  function time(dt,activity,paused){
    if(reduced()){impact.reset();return dt;}
    return impact.slice(dt,activity,paused);
  }
  return {begin,cut,start,sync,event,walkerStep,indoorStep,tumble,cameraStep,time,
    bank:skill.bank,skill:skill.state,fx,stats,lens:lens.stats,impact:impact.state,
    get chain(){return skill.state.combo;},dispose(){cut();fx.dispose();}};
}
