// CPU-only garment and hand checks. Increase COURT_HZ to sample between frames.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,MathUtils,Ray,Vector3} from 'three';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {performer,sampleRoutine,period} from '../src/social/routine.js';
import {anchor,man,rig,surfaceProbe} from './student-fixture.mjs';

const hz=Number(process.env.COURT_HZ||30);
const batch=24;

// Apply the same trouser ease and waist taper as the close-up vertex shader
// before posing the mesh. The final uniform body transform cannot change contact.
function fitClothes({attributes:{position,aPart}}){
  const {smoothstep}=MathUtils;
  const top=new Set([PART.WAISTCOAT,PART.TANK,PART.COLLAR,PART.LAPEL]);
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const part=aPart.getX(i);
    if(part===PART.TROUSER){
      const ease=.04*(1-smoothstep(y,.824,.962));
      position.setXYZ(i,x+ease*(x-.114*Math.sign(x)),y,z+ease*(z+.02-.017*smoothstep(y,.235,.464)));
    }else if(top.has(part)){
      const fit=.065*(1-smoothstep(y,1.302,1.478))*(1-smoothstep(Math.abs(x),.177,.21))*smoothstep(y,.97,1.094);
      position.setXYZ(i,x-fit*x,y,z-fit*(z+.011));
    }
  }
  return top;
}

// Nearby faces share a box. Check each edge in both directions only when
// the smaller triangle boxes overlap. Refit at most once per frame.
function region(body,keep){
  const probe=surfaceProbe(body,keep);
  const bounds=new Box3();
  const groups=Array.from({length:Math.ceil(probe.triangles.length/batch)},()=>new Box3());
  assert.ok(groups.length>0);
  const faces=probe.triangles.map(()=>new Box3());
  let previous=-1;
  function pose(data,frame){
    if(previous===frame)return;
    previous=frame;
    probe.pose(data);
    bounds.makeEmpty();
    for(let i=0;i<groups.length;i++){
      const group=groups[i].makeEmpty();
      for(let j=i*batch;j<Math.min((i+1)*batch,faces.length);j++){
        const {a,b,c}=probe.triangles[j];
        group.union(faces[j].makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c));
      }
      bounds.union(group);
    }
  }
  return {pose,bounds,groups,faces,triangles:probe.triangles};
}

const ray=new Ray(),hit=new Vector3();
function crosses(start,end,other){
  ray.direction.subVectors(end,start);
  ray.origin.copy(start);
  return ray.intersectTriangle(other.a,other.b,other.c,false,hit)&&
    hit.distanceToSquared(start)<=ray.direction.lengthSq();
}
const pierces=({a,b,c},face)=>crosses(a,b,face)||crosses(b,c,face)||crosses(c,a,face);
function contact(u,v,data,frame){
  u.pose(data,frame);v.pose(data,frame);
  if(!u.bounds.intersectsBox(v.bounds))return false;
  for(let i=0;i<u.groups.length;i++)for(let j=0;j<v.groups.length;j++){
    if(!u.groups[i].intersectsBox(v.groups[j]))continue;
    for(let a=i*batch;a<Math.min((i+1)*batch,u.faces.length);a++){
      if(!u.faces[a].intersectsBox(v.groups[j]))continue;
      for(let b=j*batch;b<Math.min((j+1)*batch,v.faces.length);b++){
        if(!u.faces[a].intersectsBox(v.faces[b]))continue;
        const first=u.triangles[a],second=v.triangles[b];
        if(pierces(first,second)||pierces(second,first))return true;
      }
    }
  }
  return false;
}

test('Fitted fingers clear both hands and clothing during the court routine',t=>{
  assert.ok(Number.isInteger(hz)&&hz>=24);
  const body=studentGeometry(man,rig.index,true);
  t.after(()=>body.dispose());
  const top=fitClothes(body),person=performer();
  const data=new Float32Array(rig.rowSize);
  const hands=[1,-1].map(sign=>region(body,(part,x)=>part===PART.SKIN&&x*sign>.687));
  const vest=region(body,part=>top.has(part));
  const jeans=region(body,(part,x,y)=>part===PART.TROUSER&&y>.31);
  let close=0;
  for(let frame=0;frame<period*hz;frame++){
    const time=frame/hz;
    rig.write(sampleRoutine(person,time),time,data,0);
    rig.fitDigits(data,0);
    const wrists=[anchor(data,'hand_l'),anchor(data,'hand_r')];
    if(wrists[0].distanceTo(wrists[1])<.49){
      assert.ok(!contact(hands[0],hands[1],data,frame),'hands at '+time);
      close++;
    }
    const torso=anchor(data,'spine_02');
    for(let i=0;i<2;i++){
      if(wrists[i].distanceTo(torso)<.61)
        assert.ok(!contact(hands[i],vest,data,frame),'shirt at '+time);
      if(wrists[i].y<1.31)
        assert.ok(!contact(hands[i],jeans,data,frame),'trousers at '+time);
    }
  }
  assert.ok(close>hz);
  t.diagnostic(hz*period+' frames, '+close+' close hand poses');
});

test('Hair follows the turn at a consistent rate through wrap, replay and skipped frames',()=>{
  const actor=performer();
  const at=t=>sampleRoutine(actor,t).routine.flow.slice();
  const samples=Array.from({length:period*60},(_,i)=>at(i/60));
  const limits=[.18,.13,.33],accel=[.044,.045,.082];
  for(let i=0;i<samples.length;i++){
    const p=samples.at(i-1),b=samples[i],n=samples[(i+1)%samples.length];
    for(let j=0;j<3;j++){
      assert.ok(Math.abs(n[j]-b[j])<limits[j],'motion step at '+i);
      assert.ok(Math.abs(n[j]-2*b[j]+p[j])<accel[j],'motion jerk at '+i);
    }
  }
  for(const frame of [1231,0,413,2399,360,238,0]){
    const flow=at(period+frame/60);
    for(let j=0;j<3;j++)assert.ok(Math.abs(flow[j]-samples[frame][j])<1e-10);
  }
});
