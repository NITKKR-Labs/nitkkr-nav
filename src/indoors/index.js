import * as THREE from 'three';
import {venueFor} from './venues.js';
import {buildWing} from './wing.js';
import {buildHall} from './hall.js';
import {floorName,groups,focusOf,USES,indoorKey,fixedFloor} from './directory.js';

const {clamp,damp}=THREE.MathUtils;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const radius=.236;
function hit(x,z,r,solids,y=0){
  for(const ob of solids){
    if(!ob.active||y>ob.y+ob.h*.5+.023||y+(r>=.2?1.77:.095)<ob.y-ob.h*.5)continue;
    const dx=x-ob.x,dz=z-ob.z;
    if(Math.abs(dx)>ob.r+r||Math.abs(dz)>ob.r+r)continue;
    const u=Math.max(0,Math.abs(dx*ob.c-dz*ob.s)-ob.hw);
    const v=Math.max(0,Math.abs(dx*ob.s+dz*ob.c)-ob.hd);
    if(u*u+v*v<r*r)return true;
  }
  return false;
}
export function createInteriors(options){
  const {scene,player:p,walker,field,camera,frame,input,activities,social,directory,external,arriveAt,third,
    chooser,notify,onChange,release,returnPoint,leaveGPS,guide,wanderer,animator}=options;
  let venue=null,kit=null,current=null,exitPoint=null,hide=[],shoulder=0,viewDistance=2.56,targetDistance=2.56;
  let eyeGround=0;
  const floorAt=(x,z,feet=p.y)=>kit?.ground?.(x,z,feet)??0;
  const idle={move:{x:0,y:0},look:{x:0,y:0},walk:true,zoom:0};
  const moveTo=pos=>{
    eyeGround=floorAt(pos.x,pos.z,pos.y??0);
    Object.assign(p,{...pos,y:eyeGround,onGround:true,vx:0,vy:0,vz:0,bob:0,dip:0});
    walker.yaw=p.yaw+Math.PI;
    walker.speed=0;viewDistance=targetDistance;
    kit.update(0,p);navigate(0,idle,true);
  };
  function enter(code,settings={}){
    const entry=directory.find(typeof code==='string'?code:code?.label);
    if(!entry)return false;
    const dest=entry.places.find(pt=>pt.id===code);
    const auto=focusOf(dest);
    if(!current||current.entry!==entry)exitPoint=(!current&&returnPoint?.(entry))||entry.arrival||{x:p.x,z:p.z,face:-p.yaw*180/Math.PI};
    leaveGPS();
    guide.clear();activities.stop();release();
    return build(entry,{destination:dest,level:dest?.floor??(dest?.id==='humanities'?entry.levels-1:0),space:auto||entry.spaces[0],...settings});
  }
  function build(entry,settings){
    const sections=groups(entry),{room}=settings;
    const space=entry.spaces.includes(settings.space)?settings.space:entry.spaces[0];
    const prev=entry===current?.entry?current.section:null;
    const level=fixedFloor(entry,space)??clamp(Math.trunc(settings.level||0),0,entry.levels-1);
    let section=sections[settings.section]||sections.find(s=>room&&s.start<=room&&s.end>=room)||
      sections.find(s=>s.level===level && s.wing===(settings.wing??prev?.wing??entry.wing)&&s.segment===(settings.segment??0))||
      sections.find(s=>s.level===level)||null;
    const floor=space==='wing'?section.level:level;
    const key=indoorKey(entry,space,floor,section);
    const destination=settings.destination||entry.places.find(p=>focusOf(p)===space)||entry.places[0];
    const config={...options,free,key,destination,entry,space,section,sections,level:floor,leave,chooser,change,sit,
      peers:()=>social.getPeers(),tableTennis:()=>activities.start('tabletennis',{space:key})};
    const live=venueFor(entry,space);
    if(live){
      social.sit(null);
      clearKit();
      venue=live;
      current={entry,destination,space,section,sections,key,level:0,room:null,title:USES[space],subtitle:live.subtitle};
      moveInWorld(live.start);
      onChange(current);
      return true;
    }
    let next;
    try{next=space==='wing'?buildWing(config):buildHall(config);}
    catch(error){console.error('Interior generation failed',entry.label,space,error);notify('Could not open this space');return false;}
    if(!kit){
      hide=external.filter(o=>o&&o.visible);
      for(const obj of hide)obj.visible=false;
    }
    social.sit(null);
    kit?.dispose();kit=next;venue=null;
    current={entry,destination,space,section,sections,key,level:floor,room:null,title:USES[space],
      subtitle:floorName(floor)+(space==='wing'?' · Block '+section.block+' · '+section.start+'–'+section.end:'')};
    frame.indoors=1;
    frame.setRoom?.(kit.uniforms);
    field.uniforms.uWalker.value.w=0;
    const desired=room&&kit.aimFor?kit.aimFor(Number(room)):kit.start;
    moveTo(desired);
    // Open the first door before handing control to the visitor.
    for(const r of kit.rooms||[])if(r.open){r.motion.turn(-1.559);r.obstacle.active=false;}
    kit.redraw();
    onChange(current);
    return true;
  }
  function change(settings={}){
    if(!current)return false;
    activities.stop();release();
    const space=settings.room||settings.section!=null?'wing':settings.space||current.space;
    return build(current.entry,{destination:space===current.space?current.destination:null,...settings,level:settings.level??current.level,space});
  }
  function moveInWorld({x,z,y,face}){arriveAt(x,z,face,y||0,true);}
  function clearKit(){
    if(!kit)return;
    kit.dispose();kit=null;
    for(const o of hide)o.visible=true;
    hide=[];frame.indoors=0;frame.setRoom?.(null);
  }
  function stepOutside(){
    // Leaving on foot preserves input and the player's current velocity.
    if(venue&&!venue.inside(p)){
      venue=current=exitPoint=null;onChange(null,true);
    }
  }
  function leave(point=null){
    if(!current)return;
    activities.stop();release();social.sit(null);
    clearKit();
    venue=current=null;
    const {x,z,face,y,lookUp}=point||exitPoint;
    exitPoint=null;arriveAt(x,z,face||0,y||0,false,lookUp);
    onChange(null);
    return true;
  }
  function free(x,z,r=radius,y=floorAt(x,z)){
    if(venue)return venue.inside({x,z});
    if(!kit)return false;
    const b=kit.bounds;
    return x>b.x0+r&&z>b.z0+r&&x<b.x1-r&&z<b.z1-r&&!hit(x,z,r,kit.solids,y);
  }
  const stand={title:'Stand up',icon:'Footprints',run:()=>{social.sit(null);navigate(0,idle,true);}};
  function sit(at){
    if(social.getPeers().some(q=>q.indoor===current.key&&q.seat&&Math.hypot(q.seat.x-at.x,q.seat.z-at.z)<.4))return 'This seat is taken';
    if(!social.sit(at))return 'Step closer to sit';
    p.yaw=at.yaw;p.pitch=-.147;
    p.vx=p.vz=walker.speed=0;
    navigate(0,idle,true);
    return true;
  }
  // Check eye-level obstructions before offering a chair. A cupboard, a
  // closed door or the wall of the adjacent room blocks the interaction.
  function clearSight(at,dist){
    const dx=at.x-p.x,dz=at.z-p.z;
    const samples=Math.ceil(dist/.077);
    for(let i=1;i<samples;i++){
      const t=i/samples;
      if(hit(p.x+t*dx,p.z+t*dz,.038,kit.solids,p.y+1.47+(at.y-.46-p.y)*t))return false;
    }
    return true;
  }
  function navigate(dt,control,instant=false){
    if(!kit)return;
    const a=p.yaw;
    const sin=Math.sin(a),cos=Math.cos(a);
    eyeGround=instant?p.y:damp(eyeGround,p.y,18,dt);
    const seat=social.getState().seat;
    const base=seat||p,torso=seat?seat.y+.714:eyeGround+1.531;
    let x=base.x,y=torso+.084,z=base.z;
    let show=false;
    if(third()){
      targetDistance=clamp(targetDistance+control.zoom*.23,1.56,4.16);
      const dy=-Math.sin(p.pitch),plane=Math.cos(p.pitch);
      let space=targetDistance;
      const limit=kit.height-.17;
      // A swept camera probe along the sight line prevents the shoulder
      // view from crossing a partition. Its return spring is one-sided.
      for(let t=.081;t<=space;t+=.068){
        const ty=torso+dy*t;
        const u=x+sin*plane*t,v=z+cos*plane*t;
        if(ty>limit || ty<floorAt(u,v)+.21 || !free(u,v,.151,ty)){
          space=Math.max(.0,t-.087);break;
        }
      }
      viewDistance=instant?space:Math.min(space,damp(viewDistance,space,6.9,dt));
      if(viewDistance>.776){
        x+=sin*plane*viewDistance;z+=cos*plane*viewDistance;
        y=torso+dy*viewDistance;
        // Slide to the right when there is room, with a probe on the
        // diagonal as well as the camera's sweep along the back wall.
        const maxSlide=clamp(camera.aspect*.48,.185,.41);
        let cap=maxSlide;
        for(let i=1;i<=7;i++){
          const u=maxSlide*i/7;
          if(!free(x+cos*u,z-sin*u,.157,y)){cap=u-maxSlide/7;break;}
        }
        for(let t=.055;t<1;t+=.047){
          if(!free(base.x+(x-base.x+cos*cap)*t,base.z+(z-base.z-sin*cap)*t,.149,torso+dy*viewDistance*t)){
            cap=0;break;
          }
        }
        shoulder=instant?cap:Math.min(cap,damp(shoulder,cap,6.9,dt));
        x+=cos*shoulder;
        z-=sin*shoulder;
        show=true;
      }
    }
    if(!show&&seat){x-=.072*Math.sin(seat.yaw);z-=.072*Math.cos(seat.yaw);}
    camera.position.set(x,y,z);
    camera.rotation.set(p.pitch,p.yaw,0);
    const lensAngle=(show?63:73)+(show?14:9)*clamp((1-camera.aspect)*1.75,0,1);
    const fov=options.framing?.fov(lensAngle)??lensAngle;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.updateMatrixWorld(true);
    wanderer.group.visible=show;
  }
  function update(dt,paused=false){
    if(!kit)return;
    const playing=activities.getState().id==='tabletennis';
    if(kit.tt)kit.tt.visible=!playing;
    if(!playing){
      const read=paused?idle:input.read(dt);
      const seat=social.getState().seat;
      const standing=seat&&(read.jump||Math.hypot(read.move.x,read.move.y)>.09);
      if(standing)social.sit(null);
      p.yaw-=read.look.x;
      if(seat&&!standing){
        if(!third())p.yaw=seat.yaw+clamp(wrap(p.yaw-seat.yaw),-1.616,1.616);
        read.move={x:0,y:0};p.vx=p.vz=0;
      }
      p.pitch=clamp(p.pitch-read.look.y,-1.38,1.31);
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      const scale=(read.sprint?4.73:read.walk?1.56:2.77)/Math.max(1,Math.hypot(read.move.x,read.move.y));
      p.vx=damp(p.vx,(read.move.x*c-read.move.y*s)*scale,14,dt);
      p.vz=damp(p.vz,-(read.move.y*c+read.move.x*s)*scale,14,dt);
      const substeps=Math.max(1,Math.ceil(dt*scale/.088));
      const x0=p.x,z0=p.z;
      for(let i=0;i<substeps;i++){
        const u=p.x+p.vx*dt/substeps,v=p.z+p.vz*dt/substeps;
        const nextX=floorAt(u,p.z);
        if(Math.abs(nextX-p.y)<=.21&&free(u,p.z,radius,nextX)){
          p.x=u;p.y=nextX;
        }
        const nextZ=floorAt(p.x,v);
        if(Math.abs(nextZ-p.y)<=.21&&free(p.x,v,radius,nextZ)){
          p.z=v;p.y=nextZ;
        }
      }
      walker.speed=dt?Math.hypot(p.x-x0,p.z-z0)/dt:0;
      const desired=walker.speed>.19?Math.atan2(p.vx,p.vz):p.yaw+Math.PI;
      walker.yaw+=wrap(desired-walker.yaw)*Math.min(1,dt*14);
      p.bob+=walker.speed*dt*4.3;
      navigate(dt,read);
      if(!social.getState().student&&!social.getState().seat){
        const man=wanderer.man.object;
        man.position.set(p.x,p.y,p.z);man.rotation.set(0,walker.yaw,0);
        animator.update(dt,{speed:walker.speed,moveAngle:0,grounded:true});
        man.updateMatrixWorld(true);
        wanderer.update(dt,(_x,_y,_z,out)=>out.set(.04,0,0),floorAt);
      }
    }else {wanderer.group.visible=false;walker.speed=p.vx=p.vz=0;}
    kit.update(dt,p);
    const room=kit.rooms?.find(r=>p.x*r.side>1.47&&Math.abs(p.z-r.z)<r.span*.5)||null;
    if(room!==current.room){current.room=room;onChange(current,true);}
  }
  function prompt(){
    if(venue){
      const here=venue.points.find(a=>Math.hypot(p.x-a.x,p.z-a.z)<=a.radius);
      if(!here)return;
      return {title:here.title,icon:'Footprints',run:()=>moveInWorld(here.next)};
    }
    if(!kit)return;
    if(social.getState().seat)return stand;
    let closest,score=Infinity;
    for(const item of kit.interactions){
      if(item.y!=null&&Math.abs(p.y-item.y)>.5)continue;
      const vx=item.x-p.x,vz=item.z-p.z,len=Math.hypot(vx,vz);
      if(len>item.r)continue;
      const dot=(-vx*Math.sin(p.yaw)-vz*Math.cos(p.yaw))/Math.max(.01,len);
      const value=len+.53*(1-dot);
      if(value<score){score=value;closest=item;}
    }
    // Controls and exits win ties near desks and in a doorway. Tilt toward
    // the seat to pick it when a light or another object is also in reach.
    const sx=Math.sin(p.yaw),cz=Math.cos(p.yaw);
    for(const item of kit.seats){
      const at=item.anchor,vx=at.x-p.x,vz=at.z-p.z;
      const d2=vx*vx+vz*vz;
      if(d2>2.76||Math.abs(at.y-.46-p.y)>.34)continue;
      const len=Math.sqrt(d2),dot=(-vx*sx-vz*cz)/Math.max(.01,len);
      if(dot<.15&&len>.713)continue;
      const value=len+.87*(1-dot)+.399+clamp(p.pitch*.66,-.59,.72);
      if(value<score&&clearSight(at,len)){score=value;closest=item;}
    }
    return closest;
  }
  function interact(){
    const item=prompt();
    if(!item)return false;
    const result=item.run();
    if(typeof result==='string')notify(result);
    return true;
  }
  return {enter,change,leave,update,interact,prompt,free,stepOutside,
    get orbit(){return targetDistance;},set orbit(n){targetDistance=clamp(n,1.56,4.16);},
    get streamed(){return !!kit;},get channel(){return kit?current.key:0;},
    get key(){return current?.key||0;},get current(){return current;},get kit(){return kit;},get exit(){return exitPoint;}};
}
