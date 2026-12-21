import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute} from 'three';
import {createFours,FOURS,netLimit} from '../src/activities/fours.js';
import {netPanel,sidePanel,netDepth,cordDepth,response,animateNet,netMotion} from '../src/activities/goal-net.js';
import {packFrame,readFrame,PITCH_HZ} from '../src/social/pitch-wire.js';
import {betweenFrames} from '../src/social/pitch.js';

const {x:centre,minZ,maxZ,goalWidth,goalHeight,radius}=FOURS;
const W=goalWidth*.5,H=goalHeight;
const frames=(sides=false)=>{
  const raw=[];
  for(const side of [-1,1])netPanel((...points)=>{
    for(const [x,y,z] of points.slice(0,4))
      raw.push(centre+side*x,y,(side<0?minZ:maxZ)-side*z);
  });
  if(sides)for(const s of [-1,1])for(const x of [-W,W])sidePanel(points=>{
    for(const [x,y,z] of points)raw.push(centre+x,y,(s<0?minZ:maxZ)-s*z);
  },x);
  return new BufferAttribute(Float32Array.from(raw),3);
};

test('cord lies on the simulated sloping plane with restrained slack and fixed stays',()=>{
  const pos=frames();
  assert.equal(pos.count,24*12*4*2);
  let slack=0;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)-centre,y=pos.getY(i),z=pos.getZ(i);
    const d=z<0?minZ-z:z-maxZ;
    assert.ok(Math.abs(d-cordDepth(x,y))<.000005);
    assert.ok(Math.abs(d-netLimit(y)-radius)<.023);
    slack=Math.max(d-netDepth(y),slack);
    if(Math.abs(x)>W-.001||y<.031||y>H-.001)
      assert.ok(Math.abs(response(x,y,{x,y,power:.5},.061))<1e-9);
  }
  assert.ok(slack>.029&&slack<.033);
});

test('an impact displaces only the struck panel, then restores all positions exactly',()=>{
  for(const sign of [-1,1]){
    const pos=frames(),start=pos.array.slice(),render=animateNet(pos);
    const coord=sign<0?minZ:maxZ;
    const step=(time,d,v,phase='goal')=>({
      time,phase,ball:{x:centre,y:.95,z:coord+sign*d,vz:v*sign,vy:0,vx:0},
    });
    const d=netLimit(.95);
    for(const s of [step(5,-.2,19,'play'),step(5.03,d-.21,19),step(5.05,d-.013,-1.9)])
      render.display(s);
    const current=step(5.102,d-.108,-1.9),before=structuredClone(current);
    const ball=render.display(current),sample=pos.array.slice();
    assert.ok(sign*(ball.z-current.ball.z)>.16);
    assert.deepEqual(render.display(current),ball);
    assert.deepEqual(sample,pos.array);
    assert.deepEqual(current,before);
    let deflected=0;
    for(let i=0;i<pos.count;i++){
      const change=pos.getZ(i)-start[i*3+2];
      if(Math.abs(change)>.0001){
        assert.ok(sign*pos.getZ(i)>0);
        assert.equal(pos.getX(i),start[i*3]);assert.equal(pos.getY(i),start[i*3+1]);
        assert.ok(Math.abs(change)<.5);
        deflected++;
      }
    }
    assert.ok(deflected>55);
    for(let t=5.12;t<6.44;t+=.03)render.display(step(t,d-.24,0));
    assert.deepEqual(pos.array,start);
    render.reset();assert.deepEqual(pos.array,start);
  }
});

test('a pass by a goal or a spectator joining a stopped ball never billows the net',()=>{
  const net=netMotion();
  for(let i=0;i<165;i++){
    const s={time:2+i/60,phase:i<50?'play':'goal',
      ball:{x:-3,y:.45,z:minZ-1.117,vx:0,vz:i<49?-10:0,vy:0}};
    assert.equal(net.sample(s),s.ball);assert.equal(net.active,null);
  }
});

test('replay scored shots at 120 Hz and through room frames without changing the ball',()=>{
  let goals=0,touches=0,delay=0,gap=0,backs=0,sideOnly=0;
  const deep=!!process.env.NET_DEEP;
  for(let seed=1;seed<=(deep?120:3);seed++){
    const match=createFours({seed,wet:process.env.NET_DEEP==='2'?seed%5*.25:seed>60?1:0}),live=netMotion(),stream=netMotion();
    const times=[],room=[];
    let older=readFrame(packFrame(match.state)),cache=[],seen=false,side=false,scored=false;
    for(let tick=1;tick<=90*120;tick++){
      const s=match.advance(1/120);
      const z=s.ball.z;
      live.sample(s);
      assert.equal(s.ball.z,z);
      if(s.phase==='goal'){
        scored=true;seen||=!!live.active;side||=!!live.side;
      }else if(scored){
        if(!seen&&side)sideOnly++;
        scored=side=seen=false;
      }
      cache.push({...s.ball});
      if(live.active&&live.active.hit.at!==times.at(-1))times.push(live.active.hit.at);
      if(tick%(120/PITCH_HZ))continue;
      const next=readFrame(packFrame(s));
      for(const [i,p] of cache.entries()){
        const frame=betweenFrames(older,next,older.time+(i+1)/120);
        stream.sample(frame);
        if(stream.active&&stream.active.hit.at!==room.at(-1))room.push(stream.active.hit.at);
        if(s.phase==='goal'&&older.phase==='goal'&&older.ball.vz*next.ball.vz<0){
          gap=Math.max(gap,Math.hypot(frame.ball.x-p.x,frame.ball.y-p.y,frame.ball.z-p.z));
          touches++;
        }
      }
      older=next;cache=[];
    }
    const count=match.state.score[0]+match.state.score[1];
    if(room.length!==times.length)console.log({seed,times,room,count});
    assert.ok(times.length<=count);assert.equal(room.length,times.length);
    backs+=times.length;
    for(let i=0;i<times.length;i++)delay=Math.max(delay,Math.abs(times[i]-room[i]));
    goals+=count;
  }
  assert.ok(goals>=6&&touches>=18);
  assert.ok(backs>=goals*.95);
  console.log('goals',goals,'rear net contacts',backs,'only side',sideOnly,'max time difference (ms)',Math.round(delay*1000),'max room contact error (mm)',Math.round(gap*1000));
  assert.ok(delay<.01);
  assert.ok(gap<(deep?.035:.015));
});


test('seed 46 crosses the line sideways and stops short of the back curtain',()=>{
  const match=createFours({seed:46,wet:.25}),pos=frames(true),base=pos.array.slice();
  const net=animateNet(pos),track=netMotion();
  match.advance(85.75);
  let max=0,short=Infinity;
  for(let i=0;i<305;i++){
    const s=match.advance(1/120);
    net.display(s);track.sample(s);
    if(s.phase!=='goal')continue;
    assert.equal(track.active,null);
    short=Math.min(short,netLimit(s.ball.y)-(minZ-s.ball.z));
    for(let j=0;j<pos.count;j++){
      assert.equal(pos.getZ(j),base[j*3+2]);
      const x=pos.getX(j),dx=x-base[j*3];
      if(dx!==0){
        assert.ok(pos.getZ(j)<minZ&&x<centre);
        max=Math.max(max,-dx);
      }
    }
  }
  assert.ok(max>.075&&short>.63);
  assert.deepEqual(pos.array,base);
});

