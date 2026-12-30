// One physical contact feeds the surface, camera and sound together.
// All positions are world metres. Game rules never read presentation state.
import {MathUtils} from 'three';
import {createFootprints} from './footprint.js';
import {createImpressions} from './impressions.js';
import {waveField} from './puddle-waves.js';
import {shoeTransfer,sheltered,wetContact,waterLevel} from './shoe-transfer.js';
import {createInertia} from './inertia.js';
import {locateSound} from './pitch-sound.js';
import {createImpactClock,createSkill} from '../activities/skill.js';

const unit=n=>MathUtils.clamp(n||0,0,1);
const ease=MathUtils.smoothstep;
const fingers=['l','r'];
export function createResponse({camera,frame,scene,field,player,phone,quality,reduced,
   sound,surface,surfaceAt,read,write,weather,water}){
  const lens=createInertia(camera,frame,{phone,quality});
  const fx=createFootprints({scene,field,quality,phone,surfaceAt});
  const prints=createImpressions({scene,field,quality,phone,surfaceAt});
  const waves=waveField(field,phone||quality==='low');
  const support={};
  const soles=shoeTransfer();
  const impact=createImpactClock();
  const skill=createSkill({read,write,positive:(gain,action)=>{
    const audio=sound();
    if(audio?.enabled){audio.accent(gain);audio.reward?.(gain,action);}
  }});
  const stats={contacts:0,steps:0,lands:0,brakes:0,last:null,lastFoot:null};
  let cooldown=0,elapsed=0,lastContact=-1,previousSpeed=0;
  let left=false,right=false,indoors=0,step=0,paused=false,off=false;
  let activity=null,slalom=null,landing=null;
  function cut(){
    frame.cut?.();lens.reset();fx.clear();prints.clear();waves.clear();impact.reset();soles.clear();
    cooldown=0;elapsed=0;lastContact=-1;previousSpeed=0;
    left=right=false;indoors=step=0;landing=null;
  }
  function branches(hit){
    if(off||paused)return;
    fx.branches(hit,weather());
    const audio=sound();
    if(audio?.enabled)audio.contact?.({kind:'branch',force:hit.force},0,.76);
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
  function begin(dt,{menu=false,disabled=false,replay=false}={}){
    lens.restore();
    paused=menu;
    const muted=reduced();
    off=disabled||muted;
    if(off)soles.clear();
    if(off||paused){impact.reset();lens.reset();landing=null;}
    if(!paused)skill.update(dt);
    fx.update(paused?0:dt,off);
    // Changing the camera stops new strikes but doesn't erase the trail.
    prints.update(paused?0:dt,muted,off,replay);
    waves.update(paused?0:dt,muted);
    cooldown=Math.max(0,cooldown-dt);
    elapsed+=dt;
  }
  function contact(e){
    const conditions=weather();
    const depth=e.personal?waterLevel(field,e,conditions):0;
    const material=wetContact(field,e,conditions,depth);
    if(!off&&e.personal&&(e.kind==='roll'||e.kind==='foot'||e.kind==='land'||e.kind==='brake')){
      if(material==='wet'&&e.surface!=='dust'){
        e={...e,wave:waves.press(e,depth),depth};
      }else if(e.surface==='dust'&&conditions.wet>.23&&material!=='snow'&&!sheltered(field,e.x,e.z)){
        e={...e,track:'mud'};
      }else if(material!=='snow'&&material!=='water'&&!e.indoor&&
         (conditions.particle===3||conditions.particle===4||field.uniforms.uSeason?.value>0)&&
         !sheltered(field,e.x,e.z)){
        e={...e,litter:conditions.particle===4?'petal':'leaf'};
      }
      if(e.kind==='roll'&&e.rear)prints.press(e,material,conditions);
      if(material==='grass'&&conditions.wet>.23)e={...e,damp:true};
    }
    if(!off && e.personal && e.kind==='foot'){
      const track=prints.press(e,material,conditions);
      if(track)e={...e,track};
      const transfer=soles.step(material==='wet'||material==='water'||track==='mud',e.pan,elapsed,
        material==='grass'||material==='snow'||material==='dust');
      if(transfer)e={...e,transfer};
    }
    return material===e.surface?e:{...e,surface:material};
  }
  function event(e){
    if(e.result)skill.accept(e);
    if(paused||e.kind==='skill')return;
    const force=unit(e.force);
    if(!force)return;
    if(!off)water?.contact(e);
    if(e.tyre){
      if(off&&e.kind==='roll')return;
      const top=surfaceAt?.(e.x,e.z,support);
      if(top!=null&&Math.abs(top-e.ground)<.34){
        const surface=support.sand?'dust':support.turf?'grass':e.surface;
        e={...e,ground:top,y:top,surface,sx:support.dx,sz:support.dz};
      }
      if(e.kind==='roll'){
        fx.emit(contact(e));
        return;
      }
    }
    stats.contacts++;
    stats.last=e;
    e=contact(e);
    stats.lastSurface=e.surface;
    const where=locateSound(camera,e,1);
    const distance=where?Math.min(1,where.gain*1.72):0;
    const isPlayer=e.personal||e.kind==='foot'||e.kind==='land'||e.kind==='brake';
    const pan=e.pan??where?.pan??0;
    if(!off){
      if(e.kind!=='wall'&&!(landing&&e.kind==='land'))fx.emit(e);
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
  function plant(x,y,z,vx,vz,force,kind,pan,indoor=false,heading,paired=false){
    // The locomotion collider is continuous through the entrance. Its
    // asphalt, crossings, raised paths and turf have separate top faces.
    // Place a mark on the same visible surface used by the shoe shadow.
    support.sand=support.turf=false;
    support.dx=support.dz=0;
    if(!indoor && y<.8 && surfaceAt){
      const top=surfaceAt(x,z,support);
      if(top!=null && (support.deck||y<.35) && Math.abs(top-y)<.34)y=top;
      else {support.sand=support.turf=false;support.dx=support.dz=0;}
    }
    let type=indoor?'stone':surface(x,z,y);
    const level=!indoor&&water?.level?.(x,z,y);
    if(level){
      type='water';y=level;
      support.dx=support.dz=0;
    }else if(support.sand)type='dust';
    else if(support.turf||type==='dust'&&field.growthAt?.(x,z)>.27)type='grass';
    if(kind==='foot'&&!paired){stats.steps++;stats.lastFoot=pan;}
    if(kind==='land')stats.lands++;
    if(kind==='brake')stats.brakes++;
    if(type==='grass'&&y<.3 && !off&&!paired){
      const land=kind==='land';
      field.bend(x,z,land?.44+.35*force:.234+.117*force,land?0:vx,land?0:vz,.61+.39*force,land?0:.19);
    }
    const hit={kind,pan,x,y,z,ground:y,vx,vy:0,vz,force,surface:type,personal:true,indoor,heading,
      sx:support.dx,sz:support.dz};
    // A stationary jump has one sound, impulse and grass bend, but
    // two individual heel strikes as the knees absorb the landing.
    if(paired){
      if(!off&&level)water.contact(hit);
      fx.emit(contact(hit));
    }
    else event(hit);
    lastContact=elapsed;
  }
  function walkerStep(w,shoes,landed,falling){
    const {vx,vz,x,y,z}=player;
    const speed=Math.hypot(vx,vz);
    const rolling=player.onGround&&!falling;
    const lost=previousSpeed-speed;
    previousSpeed=speed;
    if(!rolling){left=right=false;landing=null;return;}
    if(landing&&(elapsed>landing.until||speed>.43))landing=null;
    if(landed&&w.lastFallSpeed>1.45){
      const f=unit(w.lastFallSpeed/10);
      if(!off&&!paused&&speed<.43&&shoes?.l&&shoes?.r)
        landing={l:true,r:true,force:f,until:elapsed+.2};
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
      const paired=!!(landing?.[key]&&(shoe.pinned||shoe.lift<.004));
      if(!paired&&(was||!down||speed<.43||elapsed-lastContact<.117))continue;
      const [u,,v]=shoe.ankle;
      const ground=y+MathUtils.clamp(shoe.ground||0,-.29,.32);
      const force=paired?landing.force:.19+.76*ease(speed,.32,7.6);
      plant(u,ground,v,vx,vz,force,'foot',key==='l'?-.17:.17,false,shoe.heading,paired);
      if(paired){
        landing[key]=false;
        if(!landing.l&&!landing.r)landing=null;
      }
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
    prints.wheel(player);
    lens.apply(dt,{...opts,enabled:!off&&!paused&&!opts.stationary&&!opts.aim});
  }
  function time(dt,activity,paused){
    if(reduced()){impact.reset();return dt;}
    return impact.slice(dt,activity,paused);
  }
  return {begin,cut,start,sync,event,walkerStep,indoorStep,tumble,cameraStep,time,branches,
    bank:skill.bank,skill:skill.state,fx,prints,waves,stats,lens:lens.stats,impact:impact.state,
    get chain(){return skill.state.combo;},dispose(){cut();fx.dispose();prints.dispose();}};
}
