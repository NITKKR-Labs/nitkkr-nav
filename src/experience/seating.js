// Physical seating. Keep the walking capsule in its aisle, so a person
// can always stand up without being trapped between chair colliders.
import {MathUtils,Vector3} from 'three';
import {JUBILEE_HALL as hall,hallPose} from '../campus/architecture/hall-layout.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),{clamp}=MathUtils;
const key=(i,j)=>i+j*1024;
export function audience(){
  const out=[];
  for(let r=0;r<hall.rows;r++)for(const bank of hall.banks)for(let i=0;i<bank.seats;i++){
    const {x,y,z,face}=hallPose(bank.x+(i-(bank.seats-1)/2)*hall.seatPitch,
      hall.firstZ-r*hall.rowPitch-.012,.497);
    const n=(bank.x<0?0:bank.x>0?18:7)+i+1;
    out.push({x,y,z,yaw:wrap(-face*Math.PI/180),label:String.fromCharCode(65+hall.rows-r-1)+n,reach:3.46});
  }
  return out;
}
export function createSeating({things,buildings,social,player:p,camera,walker,follow,field,notify,enabled}){
  const seats=[...things.seats,...audience()];
  for(const group of buildings.children)seats.push(...(group.userData.seats||[]));
  const buckets=new Map(),target=new Vector3(),direction=new Vector3(),eye=new Vector3();
  let distance=3.07,orbit=3.07;
  for(const at of seats){
    const k=key(Math.floor(at.x/4),Math.floor(at.z/4));
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(at);
  }
  const up={title:'Stand up',icon:'Footprints',run:rise};
  function rise(){
    if(!social.getState().seat)return;
    social.sit(null);
    Object.assign(follow,{yaw:p.yaw+Math.PI,pitch:-p.pitch,distance:follow.want});
    follow.pivot.set(0,0,0);
  }
  function sit(at){
    if(social.getPeers().some(peer=>!peer.indoor&&peer.seat&&Math.hypot(peer.seat.x-at.x,peer.seat.z-at.z)<.4))
      return notify('This seat is taken');
    if(!social.sit(at))return notify('Step closer to sit');
    walker.vel.set(0,0,0);
    p.vx=p.vy=p.vz=walker.speed=0;
    p.yaw=at.yaw;p.pitch=-.125;
    distance=orbit=at.label?2.5:3.07;
  }
  function prompt(){
    if(social.getState().seat)return up;
    if(!enabled()||!p.onGround)return;
    const i=Math.floor(p.x/4),j=Math.floor(p.z/4);
    const sx=-Math.sin(p.yaw),sz=-Math.cos(p.yaw);
    let best=Infinity,to=null;
    for(let row=j-1;row<=j+1;row++)for(let col=i-1;col<=i+1;col++){
      const list=buckets.get(key(col,row));
      if(!list)continue;
      for(const at of list){
        if(Math.abs(at.y-p.y-.42)>.59)continue;
        const vx=at.x-p.x,vz=at.z-p.z;
        const d2=vx*vx+vz*vz;
        if(d2>(at.reach||1.79)**2)continue;
        const d=Math.sqrt(d2),dot=(sx*vx+sz*vz)/Math.max(.012,d);
        if(dot<.31&&d>.78)continue;
        // Looking toward the far side of a row selects its inner seats.
        const tilt=Math.atan2(at.y-p.y-1.43,d);
        const score=d*(at.label?.029:.079)+(1-dot)*3.4+Math.abs(tilt-p.pitch);
        if(score>=best)continue;
        eye.set(p.x,p.y+1.45,p.z);
        direction.set(vx,at.y+.79-eye.y,vz);
        const length=direction.length();
        if(length>.2&&walker.castBall(eye,direction.normalize(),length-.11,.037)!==null)continue;
        best=score;to=at;
      }
    }
    return to&&{title:to.label?'Sit in '+to.label:'Sit down',icon:'Armchair',anchor:to,run:()=>sit(to)};
  }
  function update(read,third,paused){
    const at=social.getState().seat;
    if(!at)return false;
    if(!enabled()||(!paused&&(read.jump||Math.hypot(read.move.x,read.move.y)>.09))){
      rise();return false;
    }
    if(!paused){
      p.yaw-=read.look.x;
      p.pitch=clamp(p.pitch-read.look.y,-1.3,third?.24:1.216);
      orbit=clamp(orbit+(read.zoom||0),1.51,5.42);
    }
    if(!third)p.yaw=at.yaw+clamp(wrap(p.yaw-at.yaw),-1.62,1.62);
    field.uniforms.uWalker.value.set(at.x,at.z,.39,0);
    return true;
  }
  function place(at,third){
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),flat=Math.cos(p.pitch);
    let show=third;
    if(show){
      target.set(at.x,at.y+.663,at.z);
      direction.set(flat*s,-Math.sin(p.pitch),flat*c);
      const wall=walker.castBall(target,direction,orbit,.129);
      const avail=wall===null?orbit:Math.max(0,wall-.065);
      distance=Math.min(avail,MathUtils.lerp(distance,avail,.13));
      show=distance>1.051;
      if(show)camera.position.copy(target).addScaledVector(direction,distance);
    }
    if(!show)camera.position.set(at.x-.072*s,at.y+.798,at.z-.072*c);
    camera.rotation.set(p.pitch,p.yaw,0);
    camera.updateMatrixWorld();
    return show;
  }
  return {seats,prompt,rise,update,place,
    get orbit(){return orbit;},set orbit(n){orbit=clamp(n,1.51,5.42);},
    get home(){return social.getState().seat?.label?2.5:3.07;}};
}
