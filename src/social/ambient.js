// Simulated campus life, entirely local. People are never reported as online friends.
// Each walker follows a measured road segment or the stadium oval. Chatting pairs
// stand in the forecourts, outside the spawn pad and the active carriageway.
import {crowdStride} from '../figure/strides.js';
import {ROADS, LAND, inCampus, landAt} from '../campus/map.js';
import {gardenFooting,parkInside} from '../campus/architecture/wading.js';
import {COURTS, courtPoint, fieldPoint} from '../campus/architecture/sports-layout.js';
import {avenuePoint,pavementHeight} from '../campus/avenue-plan.js';
import {trunkOf} from '../campus/world.js';
import {GATE, kerbAt} from '../campus/things/gate.js';
import fixtures from '../campus/data/things.json';
import {lookFor} from './students.js';
import {practice} from './recreation.js';

const TAU=Math.PI*2;
const DISTRICT=['main-building','golden-jubilee','market','library','exam-hall','sports-complex','h8','h11','h10','h7','h9','h3','h2',
  'h4','h5','gol-canteen','walk-in-cafe','nescafe','jubilee-hall','oat','mca-mba','senate-hall','lake','central-park'];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const avenueId='way/258374580';
const gate=fixtures.things.find(o=>o.kind==='gate');
const bearing=Math.PI-gate.turn*Math.PI/180;
const cos=Math.cos(bearing),sin=Math.sin(bearing);
const fromGate=(x,z)=>[gate.x+x*cos+z*sin,gate.z-x*sin+z*cos];

// The entrance asphalt, crossings and tiled footpaths are separate raised pieces,
// while the game collider only accounts for the larger step up onto the footpath.
export function pavingAt(p,surfaceAt) {
  if(p.interiorLight || !p.ground || p.y>.36) return p.y;
  if(parkInside(p.x,p.z))return p.y;
  const bed=gardenFooting(p.x,p.z,p.y);
  if(bed!==null&&!p.bike)return bed;
  const support=surfaceAt?.(p.x,p.z);
  if(support!=null && p.y-support<.142)return support;
  if(p.y>.18)return p.y;
  if(p.prom) return Math.max(p.y,pavementHeight(p.x));
  if(p.x<108 && p.x>-135 && p.z<-90 && p.z>-333){
    for(const court of surfaces) {
      const local=courtPoint(court,p.x,p.z);
      if(Math.abs(local.x)<court.width/2+0.8 && Math.abs(local.z)<court.length/2+0.8)
        return Math.max(p.y,court.surfaceY??0);
    }
  }
  if(Math.abs(p.x-gate.x)>35 || Math.abs(p.z-gate.z)>26) return p.y;
  const x=(p.x-gate.x)*cos-(p.z-gate.z)*sin;
  const z=(p.x-gate.x)*sin+(p.z-gate.z)*cos;
  if(z<GATE.inside || z>GATE.outside)return p.y;
  const side=x<0?-1:1;
  const edge=side*(x-kerbAt(z,side));
  if(edge>0) return edge<GATE.path && z<=22 ? Math.max(p.y,0.15) : p.y;
  const crossing=z>-22 && z<-19 || z>15.2 && z<18.2;
  return Math.max(p.y,crossing?0.037:0.02);
}
const surfaces=['basketball','cricket','football','track','tennis','volleyball','volleyballEast'].map(key=>COURTS[key]);

function obstacles(solids,trees) {
  // A tiny grid of obstacles turns thousands of path checks into a single pass.
  const grid=new Map();
  const id=(x,z)=>x+z*512;
  function add(o,size) {
    for(let x=Math.floor((o.x-size)/10);x<=Math.floor((o.x+size)/10);x++)
      for(let z=Math.floor((o.z-size)/10);z<=Math.floor((o.z+size)/10);z++){
        const slot=id(x,z);
        const bucket=grid.get(slot);
        if (bucket) bucket.push(o); else grid.set(slot,[o]);
      }
  }
  for(const o of solids){
    if(o.high<0.49) continue;
    if(o.radius!==undefined)add(o,o.radius+0.78);
    else add({...o,c:Math.cos(o.turn),s:Math.sin(o.turn)},Math.hypot(o.wide,o.deep)*0.5+0.78);
  }
  for(const tree of trees) {
    const radius=trunkOf(tree);
    if(radius>0) add({x:tree[0],z:tree[1],radius},radius+0.78);
  }
  return function clear(x,z,r=0.48) {
    const kind=landAt(x,z);
    if(kind===LAND.built || kind===LAND.water)return false;
    const bucket=grid.get(id(Math.floor(x/10),Math.floor(z/10)));
    if(!bucket)return true;
    for(const o of bucket) {
      const dx=x-o.x,dz=z-o.z;
      if (o.radius!==undefined) {
        if(dx*dx+dz*dz<(o.radius+r)*(o.radius+r))return false;
      } else if(Math.abs(dx*o.c-dz*o.s)<o.wide/2+r && Math.abs(dx*o.s+dz*o.c)<o.deep/2+r)return false;
    }
    return true;
  };
}

function loop(points,clear) {
  // Arc length, rather than sample index, controls the gait and bicycle cadence.
  const segments=[];
  let length=0, minX=Infinity, minZ=Infinity, maxX=-Infinity, maxZ=-Infinity;
  for(let k=0;k<points.length;k++){
    const [x,z]=points[k], [ex,ez]=points[(k+1)%points.length];
    const d=Math.hypot(ex-x,ez-z);
    if(d<0.005)continue;
    if(!clear(x,z,0.39) || !clear((x+ex)/2,(z+ez)/2,0.405))return null;
    minX=Math.min(minX,x);minZ=Math.min(minZ,z);
    maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z);
    const dx=(ex-x)/d,dz=(ez-z)/d;
    segments.push({x,z,dx,dz,at:length,yaw:Math.atan2(dx,dz)});
    length+=d;
  }
  if(length<40)return null;
  return {segments,length,minX,minZ,maxX,maxZ};
}

function circuit(a,b,lateral,clear) {
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
  const margin=4.6;
  const metres=length-2*margin;
  const count=Math.ceil(metres/0.86);
  const at=(t,x)=>[a[0]+dx*(margin+t)+dz*x,a[1]+dz*(margin+t)-dx*x];
  const points=[];
  // The path on each side of the road bends inwards around a barrier or parked vehicle.
  for(const sign of [1,-1]){
    const widths=new Float32Array(count+1).fill(lateral);
    for(let i=0;i<=count;i++){
      const along=metres*(sign>0?i/count:1-i/count);
      let width=lateral;
      while(width>=0.12 && !clear(...at(along,sign*width),0.61))width-=0.22;
      if(width<0.12)return null;
      if(width===lateral)continue;
      for(let n=Math.max(0,i-10);n<=Math.min(i+10,count);n++) {
        const f=Math.min(1,Math.max(0,(Math.abs(i-n)-1)/8));
        widths[n]=Math.min(widths[n],width+(lateral-width)*f*f*(3-2*f));
      }
    }
    for(let i=0;i<=count;i++)points.push(at(metres*(sign>0?i/count:1-i/count),sign*widths[i]));
    for(let k=1;k<12;k++) {
      const t=k*Math.PI/12;
      points.push(at((sign>0?metres:0)+sign*Math.sin(t)*lateral,sign*Math.cos(t)*lateral));
    }
  }
  return loop(points,clear);
}

function gateWalk(side,clear) {
  // Pass through the 1.4 m doors in the two gate towers. The paths curve with
  // the gate's own kerbs instead of following the straight OSM centre line.
  const points=[];
  for(const sign of [-1,1]){
    for(let k=0;k<=86;k++) {
      const z=sign*(k*0.5-21.5)-2.5;
      const mix=clamp((Math.abs(z)-2)/4,0,1);
      const centre=side*GATE.span*(1-mix)+(kerbAt(z,side)+side*1.53)*mix;
      points.push(fromGate(centre+sign*(0.17+0.44*mix),z));
    }
    const z=sign*21.5-2.5;
    const centre=kerbAt(z,side)+side*1.53;
    for(let i=1;i<10;i++) {
      const t=i*Math.PI/10;
      points.push(fromGate(centre+sign*Math.cos(t)*0.61,z+sign*Math.sin(t)*0.61));
    }
  }
  return loop(points,clear);
}

function step(actor,delta) {
  const {segments,length}=actor.route;
  const along=actor.along=(actor.along+delta)%length;
  // Most frames advance at most one segment. A long absence or a
  // teleport can span hundreds, so seek directly without replaying.
  let i=actor.segment;
  if(i+1<segments.length && segments[i+1].at<=along)i++;
  if(along<segments[i].at || i+1<segments.length && segments[i+1].at<=along){
    i=0;
    let end=segments.length;
    while(end-i>1){
      const mid=(i+end)>>>1;
      if(segments[mid].at<=along)i=mid;
      else end=mid;
    }
  }
  actor.segment=i;
  const s=segments[i], next=segments[i+1]??segments[0];
  const t=along-s.at;
  const f=t/Math.max(0.001,(next.at||length)-s.at);
  actor.x=s.x+s.dx*t;
  actor.z=s.z+s.dz*t;
  const turn=next.yaw-s.yaw;
  actor.yaw=s.yaw+(turn>Math.PI?turn-TAU:turn< -Math.PI?turn+TAU:turn)*f;
}

export function createAmbient({player,camera,field,places,phone,quality,climate,activity,ambientSound,canStand=()=>true,roadEdge=()=>99,solids=[],trees=[]}) {
  const clear=obstacles(solids,trees);
  const people=[];
  const near=[];
  let seed=44712, elapsed=0;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function student(route,speed,distance,bike=false) {
    const style=random();
    const look=lookFor(style);
    const person={route,style,bike,look,x:0,y:0,z:0,yaw:0,speed,phase:random(),ground:true,color:look.color,
      pace:random(),clock:0,stride:route?crowdStride(speed)*look.scale:0,
      crank:0,wheel:0,along:distance,segment:0,emote:null,until:0,frequency:random(),avoid:0};
    if(route) step(person,0);
    people.push(person);
    return person;
  }
  for(const road of ROADS) {
    if(road.style>3 || road.half<1.72 || road.round)continue;
    for(let j=1;j<road.pts.length;j++) {
      const a=road.pts[j-1],b=road.pts[j];
      if(road.id===avenueId && j>=road.pts.length-3)continue;
      const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(length<53 || length>410 || !inCampus((a[0]+b[0])/2,(a[1]+b[1])/2))continue;
      if (!inCampus(a[0]*0.8+b[0]*0.2,a[1]*0.8+b[1]*0.2) || !inCampus(a[0]*0.2+b[0]*0.8,a[1]*0.2+b[1]*0.8))continue;
      const avenue=road.id===avenueId;
      const busy=avenue || (a[0]+b[0]>-320 && a[0]+b[0]<660 && a[1]+b[1]>-570);
      const walkers=circuit(a,b,road.half-0.77,clear);
      if (!walkers) continue;
      const count=Math.ceil(walkers.length/(avenue?49:busy?82:156));
      const gap=walkers.length/count;
      for(let i=0;i<count;i++) {
        const p=student(walkers,1.12+random()*0.43,gap*(i+0.18+random()*0.56));
        // Every so often two classmates walk the same stretch side by side.
        if ((busy && random()<0.24 || (avenue && i===1)) && road.half>2.7) {
          const friend=student(walkers,p.speed,p.along-0.22);
          friend.offset=-0.91;
          friend.companion=true;
          friend.frequency=p.frequency;
          friend.pair=p.style;p.pair=p.style;
        }
      }
      if(length>86 && road.half>=2.43 && (busy || random()<0.36)) {
        const cycles=circuit(a,b,Math.max(0.92,road.half-1.91),clear);
        if (cycles) {
          const n=Math.ceil(cycles.length/(avenue?148:355));
          for(let i=0;i<n;i++) student(cycles,3.47+random()*1.42,cycles.length*(i+0.23+random()*0.53)/n,true);
        }
      }
    }
  }
  // Joggers keep to two lanes of the same ellipse drawn by the court painter.
  const oval=COURTS.track;
  for(const lane of [1.4,4.7]){
    const inset=oval.laneWidth*(lane-oval.lanes/2);
    const track=loop(Array.from({length:320},(_,i)=>{
      const a=-TAU*i/320;
      const {x,z}=fieldPoint(oval,Math.cos(a)*(oval.width/2-inset),Math.sin(a)*(oval.length/2-inset));
      return [x,z];
    }),clear);
    if(!track)continue;
    for(let k=0;k<4;k++){
      const jogger=student(track,3.0+random()*0.83,track.length*(k+random()*0.72)/4);
      jogger.look.features|=8;jogger.running=true;
    }
  }
  const hubs=places?.list??[];
  for(const id of DISTRICT){
    const arrival=hubs.find(p=>p.id===id)?.arrive;
    if(!arrival)continue;
    const {x,z,face}=arrival;
    const yaw=face*Math.PI/180;
    // Avoid the line down the centre of the camera at fast-travel destinations.
    for(const side of [1,-1]) {
      let made=false;
      for(const shift of (id==='main-building'?[10.8,12.9,14.7]:[4.7,6.9,9.8,12.6])) {
        const ahead=2+0.3*shift;
        const px=x+Math.sin(yaw)*ahead+Math.cos(yaw)*side*shift;
        const pz=z-Math.cos(yaw)*ahead+Math.sin(yaw)*side*shift;
        if(roadEdge(px,pz)<0.65 || !clear(px,pz,0.65) || !canStand(px,pz) || landAt(px,pz)===LAND.lawn)continue;
        const heading=TAU*random(),qx=px+Math.sin(heading)*1.45,qz=pz+Math.cos(heading)*1.45;
        if(!clear(qx,qz,0.65) || !canStand(qx,qz) || roadEdge(qx,qz)<0.12 || landAt(qx,qz)===LAND.lawn)continue;
        const left=student(null,0,0),right=student(null,0,0);
        Object.assign(left,{x:px,z:pz,yaw:heading,chat:true,pair:left.style});
        Object.assign(right,{x:qx,z:qz,yaw:heading+Math.PI,chat:true,pair:left.style,
          frequency:left.frequency,listener:true});
        made=true;break;
      }
      if(made)break;
    }
  }

  // The mapped campus polygon cuts off the eastern approach. The avenue itself
  // and the gate's two pedestrian passages continue all the way to the boundary.
  const entrance=ROADS.find(r=>r.id===avenueId);
  if(entrance) {
    const start=entrance.pts.at(-4),end=entrance.pts.at(-3);
    const at=t=>[start[0]+t*(end[0]-start[0]),start[1]+t*(end[1]-start[1])];
    // The STOP barriers split this last stretch. Keep the people and cycles on
    // either side of them, clear of the zigzag that a vehicle takes in between.
    for(const [a,b] of [[0,0.59],[0.756,1]]) {
      const walks=circuit(at(a),at(b),entrance.half-0.81,clear);
      if(walks) {
        for(const t of (b===1?[0.29,0.73]:[0.11,0.27,0.49,0.64,0.87])) {
          const p=student(walks,1.18+0.31*random(),t*walks.length);
          if(t===0.73) {
            const friend=student(walks,p.speed,p.along-0.37);
            friend.offset=-0.97;
            friend.companion=true;
            friend.frequency=p.frequency;
            friend.pair=p.style;p.pair=p.style;
          }
        }
      }
      const cycles=circuit(at(a),at(b),2.12,clear);
      if(cycles) student(cycles,3.96,cycles.length*(b===1?0.39:0.73),true);
    }
  }
  for(const side of [-1,1]){
    const route=gateWalk(side,clear);
    if(route){
      const guest=student(route,1.32,route.length*(side===1?0.88:0.135));
      guest.gate=true;
    }
  }
  const bikeLane=circuit(fromGate(0,-23),fromGate(0,22),3.15,clear);
  if(bikeLane)student(bikeLane,3.61,bikeLane.length*0.27,true).gate=true;

  // Two-way foot traffic on the path. Break the walk into overlapping
  // circuits so an obstruction in one bay cannot empty the whole road.
  for(const [a,b] of [[-142,-75],[-82,2],[-6,70],[65,153],[146,239],[231,323],[311,410],[398,472],[451,520]]){
    const legs=[];
    for(let x=a;x<=b;x++)legs.push(avenuePoint(x,.33));
    for(let x=b;x>=a;x--)legs.push(avenuePoint(x,-.33));
    const route=loop(legs,clear);
    if(route)for(const t of [.13,.47,.79]){
      const person=student(route,1.02+.49*random(),route.length*(t+random()*.09));
      person.prom=true;
    }
  }

  const far=phone||quality==='low'?86:148;
  // A route stays eligible even when its walkers are currently on the far
  // side. Rebuild only once the camera leaves this 16 m buffer, including
  // on the very first frame of a teleport or a switch to drone view.
  const candidates=[], margin=16;
  let lastX=Infinity,lastZ=Infinity;
  function gatherRoutes(eye){
    if(Math.abs(eye.x-lastX)<=margin && Math.abs(eye.z-lastZ)<=margin)return;
    lastX=eye.x;lastZ=eye.z;
    candidates.length=0;
    const reach=far+margin;
    for(const p of people){
      const r=p.route;
      if(r){
        if(r.maxX<lastX-reach || r.minX>lastX+reach || r.maxZ<lastZ-reach || r.minZ>lastZ+reach)continue;
      } else if(Math.abs(p.x-lastX)>reach || Math.abs(p.z-lastZ)>reach)continue;
      candidates.push(p);
    }
  }
  let walking=0,riding=0,running=0;
  const training=practice(activity,{camera,ambientSound});
  const stats={...training.stats,total:people.length+training.stats.swimmers+training.stats.exercising+training.stats.players,
    onFootpath:people.filter(p=>p.prom).length,cycles:people.filter(p=>p.bike).length,runners:people.filter(p=>p.running).length,
    groups:people.filter(p=>p.chat).length/2};
  function update(dt,on,t,state) {
    if (!on)return [];
    elapsed+=dt;
    near.length=0;
    const eye=camera.position, night=field.uniforms.uNight?.value??0;
    const wet=field.uniforms.uWet?.value??0, overcast=field.uniforms.uCloudiness?.value??1;
    // Paving stays wet after a shower even as the clouds retreat.
    const current=climate?.state();
    const weather=current?.weather,hour=current?.hour??15;
    const rain=weather ? weather.rain??0 : wet*clamp((overcast-0.34)*2.15,0,1);
    const deepNight=hour<5.35||hour>=23.4;
    const festival=current?.theme?.id==='diwali';
    const density=clamp(1-(festival?.08:deepNight?.887:.59)*night-.181*rain,.065,1);
    const rush=rain*.109+Math.max(0,(weather?.wind??0)-3.5)*.011;
    training.fill(dt,elapsed,eye,far,near,player,state,weather,hour);
    // Weather changes speed even while a route is out of range. Advance
    // three shared clocks and catch up each returning student just once.
    walking+=dt*(1+rush);
    riding+=dt*(1-.163*rain);
    running+=dt*(1-.215*rain);
    gatherRoutes(eye);
    for(const person of candidates) {
      const attendance=person.running||person.chat?density*(1-.72*rain):density;
      if(person.frequency>attendance)continue;
      if(person.route){
        const clock=person.bike?riding:person.running?running:walking;
        const delta=person.speed*(clock-person.clock);
        // A route may cross the view while this walker is still on its
        // far side. Include the last sideways offset of up to two metres.
        const reach=far+delta+2;
        if(Math.abs(person.x-eye.x)>reach || Math.abs(person.z-eye.z)>reach)continue;
        person.clock=clock;
        step(person,delta);
        person.phase=(person.phase+delta/person.stride)%1;
        if(person.bike) {
          const measure=person.look.scale;
          person.crank=(person.crank+delta*1.49/measure)%TAU;
          person.wheel=(person.wheel+delta/0.341/measure)%TAU;
        }
      } else {
        person.phase=(person.phase+(elapsed-person.clock)*(0.23+0.08*person.style))%1;
        person.clock=elapsed;
      }
      if(Math.abs(person.x-eye.x)>far || Math.abs(person.z-eye.z)>far)continue;
      person.cover=rain>0.31+0.62*person.style && !person.bike && !person.running && !person.companion && !person.chat;
      if(person.route){
        const dx=player.x-person.x, dz=player.z-person.z;
        const sx=Math.cos(person.yaw),sz=-Math.sin(person.yaw);
        const along=dx*(-sz)+dz*sx, lateral=dx*sx+dz*sz;
        const horizon=person.bike?5.6:3.3;
        let desired=0;
        if(!person.gate && along>-1.1 && along<horizon && Math.abs(lateral)<1.35 && player.y<0.5){
          desired=(lateral<0?1:-1)*clamp(1.33-Math.abs(lateral),0,1)*clamp((horizon-along)/(horizon*0.6),0,1);
        }
        person.avoid+=(desired-person.avoid)*Math.min(1,dt*6);
        const offset=(person.offset??0)+person.avoid;
        if(Math.abs(offset)>0.005 && clear(person.x+sx*offset,person.z+sz*offset)){
          person.x+=sx*offset;person.z+=sz*offset;
        }
      } else {
        // Conversation partners alternate their gestures and disappear
        // together when the late-night campus quiets down.
        const moment=(elapsed+(person.pair??person.style)*91+(person.listener?9.19:0))%23;
        person.emote=moment<2.5?(person.style>0.5?'point':'wave'):null;
        person.until=t+2.5-moment;
      }
      near.push(person);
    }
    return near;
  }
  return {update,stats};
}
