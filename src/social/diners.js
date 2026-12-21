// Dining is local background activity. Read chair and tray locations from
// the active hall, never registering a seat or publishing a room pose.
import {MathUtils} from 'three';
import {DEFAULT_LOOK,clothing} from './appearance.js';

const {smoothstep}=MathUtils;
const {sin,cos,PI}=Math;
const palette=['#6a433a','#db8556','#2f5967','#355ea6','#853c58','#d5bc83',
  '#2c7974','#7b8563','#d4d1c6','#6270a3','#37384a','#ad552f'];
const haircuts=[[0,3,5,0,6,3],[2,4,8,9,7,2]];
const shirts=[0,1,3,4,5,6,7];
const pick=(list,rand)=>list[Math.floor(list.length*rand())];

// Illustrative sessions in the scene clock, independent of real timetables.
export function mealService(hour){
  if(hour>=7&&hour<10)return 1;
  if(hour>=12&&hour<14.75)return 2;
  if(hour>=18.75&&hour<21.75)return 3;
  return 0;
}

function patron(seat,setting,rand,body,pair,listener){
  const {x,y,z}=seat,yaw=seat.yaw+PI;
  const s=sin(yaw),c=cos(yaw);
  const appearance=clothing({...DEFAULT_LOOK,body,skin:Math.floor(rand()*6),hair:pick(haircuts[body],rand),
    shirt:pick(shirts,rand),pants:Math.floor(rand()*4),bottom:pick([0,1,2,2,3,4,6],rand),
    glasses:rand()<.216,pack:false});
  const look={...appearance,profile:[rand()-.5,rand()-.5,rand()-.5,rand()-.5]};
  // Convert the plate to this chair's local coordinates. Chairs have
  // slightly different setbacks and angles even at the same table.
  const dx=setting?setting.x-x:0,dz=setting?setting.z-z:0;
  const plate={x:c*dx-s*dz,y:setting?.y??.765,z:s*dx+c*dz};
  const meal={fed:!!setting?.fed,plate,period:7.2+3.3*rand(),bias:rand()-.5,
    offset:rand(),talk:0,lift:0,dip:0,clock:0};
  return {x,y:0,z,yaw,seat:{x,y,z,yaw:seat.yaw},speed:0,ground:true,interiorLight:1,
    color:pick(palette,rand),style:rand(),phase:rand(),look,meal,pair,listener,presence:0,
    chat:false,lookX:0,lookY:0};
}

export function diningGroup(kit,low=false){
  const {entry,seats}=kit;
  if(!entry||!seats?.length||entry.label==='B16')return [];
  let seed=543;
  for(const c of entry.label)seed=Math.imul(31,seed)+c.charCodeAt(0);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const body=Number(/^gh[1-4]/.test(entry.id)||['A4','A5','A12','A14','A20','B3'].includes(entry.label));
  const meals=new Map((kit.meals??[]).map(m=>[m.seat,m]));
  const score=s=>meals.get(s)?.fed?6:meals.has(s)?1.4:0;
  const candidates=[];
  // Select opposite chairs by geometry. Seat order, room capacity,
  // interaction callbacks and the collision layout stay untouched.
  for(let i=0;i<seats.length;i++){
    const a=seats[i].anchor;
    if(!a||Math.abs(a.y-.46)>.04)continue;
    for(let j=i+1;j<seats.length;j++){
      const b=seats[j].anchor;
      if(!b||Math.abs(b.y-a.y)>.028||cos(a.yaw-b.yaw)>-.97)continue;
      const dx=b.x-a.x,dz=b.z-a.z;
      const along=-sin(a.yaw)*dx-cos(a.yaw)*dz;
      if(along<1.38||along>1.79||Math.abs(cos(a.yaw)*dx-sin(a.yaw)*dz)>.19)continue;
      const z=(a.z+b.z)*.5;
      // Favour real meals and a view of the diners from the doorway.
      const priority=score(a)+score(b)+1.83*rand()-.52*Math.abs(a.x)-.34*Math.abs(z);
      candidates.push({a,b,z,priority});
    }
  }
  candidates.sort((a,b)=>b.priority-a.priority);
  const chosen=[];
  function choose(side){
    const row=candidates.find(({a,z})=>(!side||a.x*side>0)&&
      !chosen.some(q=>a.x*q.a.x>0&&Math.abs(q.z-z)<.56));
    if(row)chosen.push(row);
  }
  choose(-1);choose(1);if(!low)choose(0);
  // In a portrait view both side tables can be outside the field of
  // view. Keep the best served pair and place the other one further
  // down the aisle, still at a real table beside the opposite wall.
  if(low&&chosen.length===2&&kit.start){
    const seen=({a,z})=>Math.abs(a.x-kit.start.x)<.31*(kit.start.z-z);
    if(!chosen.some(seen)){
      const i=chosen[0].priority>chosen[1].priority?1:0;
      const row=candidates.find(r=>r.a.x*chosen[i].a.x>0&&seen(r));
      if(row)chosen[i]=row;
    }
  }
  const guests=[];
  for(const {a,b} of chosen){
    const pair=rand();
    guests.push(patron(a,meals.get(a),rand,body,pair,false),patron(b,meals.get(b),rand,body,pair,true));
  }
  return guests;
}

function clearance(diner,visitor,seat){
  const at=seat??visitor,dx=diner.x-at.x,dz=diner.z-at.z,d2=dx*dx+dz*dz;
  // A room seat wins immediately, even before the standing player
  // marker catches up. Leave the other side of a table usable.
  if(seat)return d2<.16?0:1;
  return smoothstep(d2,.74*.74,1.61*1.61);
}

function animate(p,time){
  const m=p.meal;
  m.clock=time+11.13*p.style;
  const phase=(time/m.period+m.offset)%1;
  m.dip=m.fed?smoothstep(phase,.071,.214)*(1.-smoothstep(phase,.562,.727)):0;
  m.lift=m.fed?smoothstep(phase,.237,.348)*(1.-smoothstep(phase,.395,.513)):0;
  m.bite=m.fed?smoothstep(phase,.209,.249)*(1.-smoothstep(phase,.347,.383)):0;
  // The listener responds in the pauses left by the opposite speaker.
  const turn=(time/8.821+p.pair+(p.listener?.5:0))%1;
  m.talk=smoothstep(turn,.024,.11)*(1.-smoothstep(turn,.349,.492))*(1.-m.dip);
  p.chat=m.talk>.083;
  p.lookY=-.00191*m.dip;
  p.lookX=.00076*sin(m.clock*.806);
}

export function createDiners({player,camera,low}){
  let room=null,people=[],elapsed=0;
  const active=[];
  return function diners(dt,kit,key,state,hour){
    active.length=0;
    const next=key&&kit?kit:null;
    const arriving=next!==room;
    if(arriving){
      room=next;
      people=room?diningGroup(room,low):[];
      elapsed=0;
    }
    if(!people.length)return active;
    const service=mealService(hour);
    elapsed+=dt;
    for(const p of people){
      if(!state.crowd){p.presence=0;continue;}
      let free=clearance(p,player,state.seat);
      for(const peer of state.peers){
        if(peer.indoor===key)free=Math.min(free,clearance(p,peer,peer.seat));
      }
      // After a seat is vacated wait until the camera moves away.
      // A clock change or a crowd toggle should never pop in a face.
      const dx=camera.position.x-p.x,dz=camera.position.z-p.z;
      if(p.presence===0&&dx*dx+dz*dz<2.35*2.35)free=0;
      if(!free)p.presence=0;
      else if(arriving)p.presence=service?free:0;
      else if(!service)p.presence=Math.max(0,p.presence-dt*1.87);
      else p.presence=Math.min(free,p.presence+dt*(.912+.634*p.style));
      if(p.presence<=0)continue;
      animate(p,elapsed);
      active.push(p);
    }
    return active;
  };
}

