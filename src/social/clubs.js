import {travelPhase} from '../figure/strides.js';
// Local gatherings use the walker batches. They have no session IDs, labels,
// seats or room state. Hours are illustrative and follow the simulated sky.
import {MathUtils} from 'three';
import {clothing,DEFAULT_LOOK} from './appearance.js';
import {gesture} from './protocol.js';
import {hasSteps,stepsReady,prepareSteps} from './freestyle.js';
import {clubEquipment} from './club-props.js';
import {gliderPractice} from './club-glider.js';

const {sin,cos,atan2,PI,hypot}=Math;
const smooth=MathUtils.smoothstep;
const distance=(p,q)=>hypot(p.x-q.x,p.z-q.z);
const towards=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const turn=(a,b,f)=>a+atan2(sin(b-a),cos(b-a))*f;

function member(x,z,color,hair,shirt,pants,bottom,glasses=false){
  const style=Math.abs(sin(2.73*x+z*.717))*.967;
  const body=Number([2,4,7,8,9].includes(hair));
  const fit=clothing({...DEFAULT_LOOK,body,skin:Math.floor(style*6),hair,shirt,pants,bottom,glasses});
  const look={...fit,scale:(body?.884:.934)+.094*style,width:.934+.136*(style*17%1),
    profile:[sin(x),cos(z),sin(z*1.82),cos(x*2.13)]};
  return {x,z,homeX:x,homeZ:z,y:0,yaw:0,ground:true,look,style,color,speed:0,
    phase:style,emote:null,until:0,asideX:0,asideZ:0};
}

// The sampler fades each gesture at its own boundaries. Base the clip's
// age on simulation time, including when wall time advances during a pause.
function act(p,now,id,age){
  const seconds=gesture(id).seconds;
  if(age<0||age>=seconds)return;
  p.emote=id;
  p.until=now+seconds-age;
}

function begin(p,t){
  p.x=p.homeX;p.z=p.homeZ;
  p.phase=(p.style+t*(.202+.076*p.style))%1;
  p.speed=0;p.emote=null;p.until=0;
  p.chat=false;p.cover=false;
}

const phrases=['dance','slide','house','salsa','robot','twist','runningman','swing','sidestep'];
function rehearsal(group,now,t,equipment){
  // Two staggered rows face out onto the public approach. A full phrase
  // has eight counts of dance and four of claps, then the rows trade cues.
  const beat=t*PI*2.5;
  if(hasSteps()&&!stepsReady()&&!group.loading){
    group.loading=true;
    prepareSteps().then(()=>{group.loading=false;});
  }
  equipment.clock.value=.33+1.34*Math.pow(.5+.5*cos(beat),4);
  for(const [i,p] of group.people.entries()){
    const rear=i>1;
    const at=(t+19.2-(rear?.083:0)-.074*p.style)%19.2;
    const phase=at%9.6;
    const step=stepsReady()?phrases[Math.floor((t+phrases.length*9.6-(rear?.083:0)-.074*p.style)/9.6)%phrases.length]:'dance';
    if(phase<6.4)act(p,now,step,phase);
    else if((at>9.6)===rear)act(p,now,'clap',phase-6.4);
    else act(p,now,'cheer',phase-6.62);
    // Settle onto the visitor's downbeat over the next half step.
    const mark=step==='dance'?sin(phase*PI*1.25)*smooth(phase,0,.4)*(1-smooth(phase,5.9,6.4)):0;
    const sway=p.sway=mark+((p.from??0)-mark)*(1-smooth(group.age,0,.35));
    p.yaw=-2.599+.227*sway+(rear?-.051:.063)+.056*sin(at*PI/2.4);
    p.speed=.78*Math.abs(sway);
    p.phase=(phase/1.6+.041*p.style)%1;
    p.x+=.082*sway;p.z-=.05*sway;
  }
}

function nukkad(group,now,t,player){
  const cast=group.people;
  for(const [i,p] of cast.entries()){
    const turnAt=(t+(i===1?7.4:0))%14.8;
    if(i<2){
      const step=smooth(turnAt,.1,.94)-smooth(turnAt,4.74,5.64);
      const sign=i?1:-1;
      p.x-=sign*.51*step;p.z-=.29*step;
      p.phase=(.38*step+p.style)%1;
      p.speed=sin(step*PI)*.9;
      p.chat=turnAt<5.8;
      const front=smooth(turnAt,2.55,3.46)*(1-smooth(turnAt,5.06,6.37));
      p.yaw=turn(-sign*1.81,PI,front);
      act(p,now,'point',turnAt-.22);
      act(p,now,'cheer',turnAt-3.02);
    }else{
      p.yaw=towards(p,group);
      const shift=(t+.29*p.style)%7.4;
      if(i===3||i===5)act(p,now,'sit',1+shift*.77);
      else act(p,now,'clap',shift-4.33);
    }
    // The two actors answer a visitor's call, then the standing chorus
    // takes up the clapping. The audience on the grass stays seated.
    if(group.age<4.5&&i!==3&&i!==5){
      const a=group.age;
      p.yaw=turn(p.yaw,towards(p,player),smooth(a,0,.57)*(1-smooth(a,3.45,4.5)));
      if(i<2)act(p,now,'cheer',a-.24-.18*i);
      else act(p,now,'clap',a-.64-.45*p.style);
    }
  }
}

// Queue, pickup, two friends chatting and a place at the back. Start
// each next move a fraction later as the gap travels down the line.
const queue=[
  [197.63,172.13,-1.47],[198.04,169.91,1.46],[199.63,169.74,-1.39],
  [200.31,172.58,-1.68],[198.99,172.37,-1.73],
];
function chai(group,now,t,player,rain){
  for(const [i,p] of group.people.entries()){
    if(rain>.26){
      // Fewer people linger outside. Leave room for umbrella canopies.
      if(i!==0&&i!==3)continue;
      p.cover=true;
      p.chat=group.age<3.25;
      p.yaw=turn(-1.61,towards(p,player),smooth(group.age,0,.58)*(1-smooth(group.age,2.78,3.77)));
    }else{
      const period=9.76,step=t+i*period;
      const j=Math.floor(step/period)%queue.length;
      const [x,z,yaw]=queue[j],[u,v,next]=queue[(j+1)%queue.length];
      const d=hypot(u-x,v-z),a=step%period,walk=atan2(u-x,v-z);
      const start=[6.38,6.31,6.49,7.25,6.94][j],span=d/.97;
      const move=smooth(a,start,start+span);
      p.x=x+(u-x)*move;p.z=z+(v-z)*move;
      p.yaw=turn(turn(yaw,walk,smooth(a,start-.43,start+.26)),next,smooth(a,start+span-.4,start+span+.26));
      const f=MathUtils.clamp((a-start)/span,0,1);
      p.speed=6*f*(1-f)*d/span;
      p.phase=(p.style+travelPhase(f,d,span)/p.look.scale+.201*Math.min(a,start))%1;
      p.chat=j<3&&a<start;
      if(j===0)act(p,now,'point',a-1.27);
      if(j===1)act(p,now,'wave',a-2.52);
      if((j===1||j===2||j===3)&&group.age<4){
        p.yaw=turn(p.yaw,towards(p,player),smooth(group.age,0,.44)*(1-smooth(group.age,2.93,4)));
        act(p,now,'wave',group.age-.21-.61*p.style);
      }
    }
  }
}

function poseForPhoto(group,now,t){
  for(const [i,p] of group.people.entries()){
    const pose=group.age<4.6?smooth(group.age,0,1)*(1-smooth(group.age,3.64,4.6)):0;
    const angle=PI+(p.x-group.x)*.183;
    const friend=group.people[i^1];
    p.yaw=turn(towards(p,friend),angle,.24+.76*pose);
    p.chat=pose<.5;
    if(group.age<4.6){
      if(i===0)act(p,now,'clap',group.age-2.04);
      if(i===1)act(p,now,'cheer',group.age-1.77);
      if(i===2)act(p,now,'namaste',group.age-.31);
      if(i===3)act(p,now,'peace',group.age-1.48);
    }else act(p,now,i===0?'point':'wave',(t+6.54*i)%27);
  }
}

// The normal capture callback renders synchronously before toBlob. Use
// the visitor's own appearance in the empty centre for that frame. A
// single render pose leaves the walking capsule and room pose untouched.
function photograph(group,camera,field,state,now,capture){
  const {prop,people}=group;
  const eye=field.uniforms.uCamPos?.value,prior=eye?.clone();
  const pos=camera.position.clone(),angles=camera.rotation.clone(),fov=camera.fov,zoom=camera.zoom;
  const visible=prop.visible;
  try{
    // Stand a little west of the group centre to line up with the
    // tripod while keeping a clear view past the approach palms.
    const centre=group.x-.382;
    const subject={x:centre,y:0,z:group.z-.32,yaw:PI,ground:true,speed:0,
      color:state?.color??'#167b74',style:.57,phase:.3,look:clothing(state?.look??DEFAULT_LOOK)};
    act(subject,now,'wave',.692);
    // Close ranks for the shutter. Keep room for the raised hands
    // while leaving a clear sight line to the sign over the entrance.
    const portrait=people.map((p,i)=>({...p,x:centre+[-1.574,-.584,.596,1.607][i],
      z:group.z+[-.124,.156,.104,-.048][i]}));
    portrait.push(subject);
    const slope=Math.max(.245,Math.min(.89,.409/camera.aspect));
    const depth=.422+Math.max(1.444/slope,2.443/(camera.aspect*slope));
    prop.visible=false;
    camera.position.set(centre+.19,1.987,group.z-depth);
    camera.lookAt(centre,1.194,group.z);
    for(const [i,p] of portrait.entries()){
      const toLens=towards(p,camera.position);
      p.yaw=toLens+[.172,.048,-.095,-.247,-.044][i];
      p.tripod={turn:toLens-p.yaw,tip:[-.04,-.1,.033,.058,.042][i]};
    }
    camera.zoom=1;camera.fov=Math.atan(slope)*360/PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    eye?.copy(camera.position);
    capture(portrait);
  }finally{
    prop.visible=visible;
    camera.position.copy(pos);
    camera.rotation.copy(angles);
    camera.fov=fov;camera.zoom=zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    eye?.copy(prior);
  }
}

export function createClubs({scene,camera,field,climate,player,phone,quality,places,canStand=()=>true,notify=()=>{}}){
  const equipment=clubEquipment(scene,field);
  const far=phone||quality==='low'?62:107;
  const groups=[],nearby=[];
  let active=null,extra={},elapsed=0,disposed=false;

  function group(kind,x,z,radius,title,icon,people,prop){
    const g={kind,x,z,radius,title,icon,people,prop,age:Infinity};
    groups.push(g);
    return g;
  }
  const dance=group('dance',150.1,107.43,6.35,'Join the dance','Music2',[
    member(148.79,107.23,'#c45337',2,6,2,2),
    member(150.49,106.13,'#377e84',1,3,1,5),
    member(148.81,109.17,'#e4bf7e',3,0,1,3),
    member(150.51,108.21,'#8c486e',4,4,1,0),
    member(152.17,107.08,'#2f4c78',5,6,2,7),
  ],equipment.make('rehearsal',151.74,.032,105.01,-1.19));
  const play=group('play',5,46.9,8.33,'Clap with the nukkad troupe','Clapperboard',[
    member(3.77,46.84,'#b5252a',8,7,0,2),
    member(6.18,46.93,'#2e2d30',3,7,3,5),
    member(2.25,45.63,'#353242',6,0,0,2),
    member(1.99,47.61,'#a53434',9,0,1,5),
    member(3.89,49.67,'#d7c3a1',5,5,1,2,true),
    member(6.29,49.55,'#2c3741',0,4,0,1),
    member(7.96,47.97,'#bc3532',2,0,2,2),
    member(7.74,45.36,'#353642',7,6,1,5),
  ],equipment.make('nukkad',3.08,0,44.7,.65));
  // Leave the open gate and the flag path clear during group portraits.
  const photo=group('photo',59.688,-30.498,6.89,'Group photo · 3 s','Camera',[
    member(57.468,-30.568,'#af5c44',0,5,3,5,true),
    member(58.498,-30.268,'#324d66',9,7,4,4),
    member(60.838,-30.258,'#2d796d',6,3,0,1),
    member(61.878,-30.538,'#ce9044',8,6,1,3,true),
  ],equipment.make('photography',59.224,0,-34.455,.102));
  const tea=group('tea',199.36,171.64,4.71,'Wave to the chai group','Coffee',[
    member(...queue[0].slice(0,2),'#92634d',3,5,0,2,true),
    member(...queue[1].slice(0,2),'#297b79',7,7,4,5),
    member(...queue[2].slice(0,2),'#d68a36',1,1,0,0),
    member(...queue[3].slice(0,2),'#734f83',2,4,1,4),
    member(...queue[4].slice(0,2),'#325e93',0,3,3,7),
  ],equipment.make('chai',196.794,1.041,171.88,PI/2));
  const flying=group('glider',-65,-223,7.34,'Launch a glider','Plane',[
    member(-65,-223,'#41799f',3,6,1,4),
    member(-59,-203,'#d57439',1,2,2,2),
    member(-63.24,-222.2,'#ae5054',4,3,0,0,true),
    member(-66.68,-222.57,'#3e7964',5,1,3,5),
  ],equipment.make('glider',-65,1.31,-222.4));
  const glider=gliderPractice(flying.prop,flying.people,notify);

  function open(g,hour,sunset,w){
    if(w.id==='storm'||w.id==='snow'||w.rain>.83)return false;
    if(g===tea)return hour>=7.1&&hour<9.75||hour>=16&&hour<21.75;
    if(w.rain>.26)return false;
    if(g===flying)return hour>=16&&hour<Math.max(19.25,sunset+.38)&&w.id!=='mist'&&!(w.wind>5.5);
    if(g===photo)return hour>=16&&hour<20.5||hour>=6.55&&hour<8.12;
    if(g===dance)return hour>=16.75&&hour<20.5;
    return hour>=16.5&&hour<20.25;
  }

  // Face the group from the public approach. The gliders have their own
  // strip outside the running lanes, without adding a pin to the map.
  function stop(g,name,where,site){
    const place=typeof site==='string'?places?.list.find(p=>p.id===site):site;
    const a=place?.arrive;
    const face=a?atan2(g.x-a.x,a.z-g.z-(g===flying?2.4:0))*180/PI:0;
    const destination=a?{...place,arrive:{...a,face}}:null;
    return {g,info:{id:g.kind,icon:g.icon,name,where,destination}};
  }
  const stops=[
    stop(dance,'Dance rehearsal','Outside OAT','oat'),
    stop(play,'Street theatre','AE Lawns','ae-lawns'),
    stop(photo,'Group photo','Main Building','main-building'),
    stop(flying,'Model gliders','Sports Ground',{id:'waypoint',arrive:{x:-67.82,z:-228.21}}),
    stop(tea,'Chai break','Sharma Food Spot','sharma-food-spot'),
  ];
  function visits(){
    const {hour=15.6,weather={},daylight}=climate?.state()??{};
    const sunset=daylight?.set??18.8;
    return stops.map(({g,info})=>({...info,mode:
      open(g,hour,sunset,weather)?'now':open(g,hour,sunset,{})?'clear':'evening'}));
  }

  // Resolve contact locally. A visitor can stand in the open centre of a
  // group, while the two people nearest their shoulders step out a little.
  function makeRoom(p,dt,peers){
    let visitor=player,d=distance(p,player);
    for(const peer of peers){
      if(peer.indoor)continue;
      const gap=distance(p,peer);
      if(gap<d){visitor=peer;d=gap;}
    }
    let dx=0,dz=0;
    if(d<1.08){
      const heading=d>.035?towards(visitor,p):p.yaw+PI*.5;
      const gap=.88*(1-smooth(d,.07,1.08));
      dx=sin(heading)*gap;dz=cos(heading)*gap;
      if(!canStand(p.x+dx,p.z+dz))dx=dz=0;
    }
    const blend=1-Math.exp(-dt*8.3);
    p.asideX+=(dx-p.asideX)*blend;p.asideZ+=(dz-p.asideZ)*blend;
    p.x+=p.asideX;p.z+=p.asideZ;
  }

  // The photographers form a line across the forecourt. Approach either
  // end from the path without widening the prompt towards the road.
  function inReach(g){
    if(g!==photo)return distance(player,g)<g.radius;
    const x=MathUtils.clamp(player.x,g.people[0].homeX,g.people.at(-1).homeX);
    return hypot(player.x-x,player.z-g.z)<g.radius;
  }

  function update(dt,state,enabled,now,options={}){
    nearby.length=0;
    if(disposed)return nearby;
    active=null;
    extra=options;
    const outside=enabled&&!state?.indoor&&state?.crowd!==false;
    const free=outside&&!extra.busy&&!state?.seat&&!state?.workout&&!player.bikePose&&
      player.onGround!==false&&Math.abs(player.y??0)<.53;
    const sky=outside?climate?.state():null;
    const {hour=15.6,daylight,weather={}}=sky??{};
    elapsed+=outside?dt:0;
    for(const g of groups){
      const on=outside&&distance(g,camera.position)<far&&camera.position.y<far&&open(g,hour,daylight?.set??18.8,weather);
      g.prop.visible=on;
      const allowed=on&&free&&inReach(g)&&
        (g!==dance||player.z<110.98)&&(g!==tea||player.x>197.15)&&(g!==photo||typeof extra.photo==='function');
      if(!on){
        g.age=Infinity;
        if(g===flying)glider.cancel();
        continue;
      }
      if(g===photo&&!allowed&&dt>0)g.age=Infinity;
      const previous=g.age;
      g.age+=dt;
      for(const p of g.people)begin(p,elapsed);
      if(g===dance)rehearsal(g,now,Number.isFinite(g.age)?g.age:elapsed+.82,equipment);
      if(g===play)nukkad(g,now,elapsed,player);
      if(g===tea)chai(g,now,elapsed,player,weather.rain??0);
      if(g===photo)poseForPhoto(g,now,elapsed);
      for(const p of g.people){
        if(g===tea&&weather.rain>.26&&!p.cover)continue;
        makeRoom(p,dt,state?.peers??[]);
        nearby.push(p);
      }
      if(g===flying){
        glider.step(dt,weather,allowed,now,extra.busy);
        if(allowed&&glider.title())active=g;
      }else if(g===photo){
        equipment.timer.value=g.age<3?.25+1.84*Math.pow(.5+.5*cos(g.age*PI*6),3):0;
        if(previous<1&&g.age>=1)notify('Group photo in 2…');
        if(previous<2&&g.age>=2)notify('Group photo in 1…');
        if(previous<3&&g.age>=3)photograph(g,camera,field,state,now,extra.photo);
        if(allowed&&(g.age<3||g.age>=4.6))active=g;
      }else if(allowed&&g.age>=(g===dance?6.4:4.5))active=g;
    }
    return nearby;
  }
  function prompt(){
    const g=active;
    if(!g||disposed||!inReach(g)||extra.busy)return null;
    const title=g===flying?glider.title():g===photo&&g.age<3?'Cancel group photo':g.title;
    if(!title)return null;
    return {title,icon:g.icon,run(){
      if(active!==g||disposed||extra.busy||!inReach(g))return;
      active=null;
      if(g===flying)return glider.press(extra.gesture);
      if(g===photo){
        if(g.age<3){g.age=Infinity;return 'Group photo cancelled';}
        g.age=0;
        return 'Group photo in 3…';
      }
      g.age=0;
      if(g===dance)for(const p of g.people)p.from=p.sway;
      extra.gesture?.(g===dance?'dance':g===tea?'wave':'clap');
    }};
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    active=null;
    nearby.length=0;
    equipment.dispose();
  }
  return {update,prompt,visits,dispose};
}
