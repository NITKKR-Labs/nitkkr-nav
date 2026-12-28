import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Scene} from 'three';
import {COURTS,courtPoint,fieldPoint} from '../src/campus/architecture/sports-layout.js';
import {createShot,planShot,STATIONS,PENALTY} from '../src/activities/ballistics.js';
import {createShootout,watchCourt} from '../src/activities/shootout.js';
import {createKeepUps} from '../src/activities/keep-ups.js';

function close(actual,expected,tolerance=1e-8){
  assert(Math.abs(actual-expected)<tolerance,actual+' should be near '+expected);
}
function setup(id){
  const player={y:0},events=[];
  const camera=new PerspectiveCamera(68,16/9,.1,2000);
  const social={setKeeper(){},sit(){},setWorkout(){}};
  const arrive=(x,z,face,y=0)=>Object.assign(player,{x,z,y,yaw:-face*Math.PI/180});
  function feedback(e){
    for(const k of ['x','y','z','ground','vx','vy','vz','force','quality'])assert(Number.isFinite(e[k]),k);
    assert(e.force>=0&&e.force<=1&&e.quality>=0&&e.quality<=1);
    events.push(e);
  }
  return {root:new Group(),field:{uniforms:{uEye:{value:1},uWalker:{value:{}}}},camera,player,social,
    events,arrive,isThird:()=>false,state:{id,time:0,score:0},feedback};
}
function attempt(id,{x=0,error=0,hz=60}={}){
  const options=setup(id),{player,state,events}=options;
  const basket=id==='basketball',station=basket?STATIONS[0]:PENALTY;
  const length=Math.hypot(station.x,station.z);
  const game=createShootout(options);
  try{
    player.yaw-=Math.atan2(x,length);
    player.pitch=Math.atan2((basket?3.05:1.12)-1.68,Math.hypot(length,x));
    assert(game.press());
    game.update((state.target+error)*1.21);
    assert.equal(events.length,0);
    assert(game.release());
    assert(!game.release());
    assert.equal(events.length,1);
    assert.equal(events[0].contact,'release');
    for(let i=0;i<hz*4&&state.attempt===1;i++)game.update(1/hz);
    assert.equal(state.attempt,2);
    assert.equal(events.filter(e=>e.result).length,1);
    assert.equal(events.find(e=>e.result).result,state.score?'clean':'miss');
    return events;
  }finally{game.dispose();}
}

test('a penalty rewards the goal once, then hits the net at the actual world position',()=>{
  const x=3.12,events=attempt('football',{x});
  const [kick,line,net]=events;
  assert.deepEqual(events.slice(0,3).map(e=>e.contact),['release','goal','net']);
  assert(kick.stop&&kick.kind==='kick'&&!kick.result);
  assert.equal(line.result,'clean');
  assert.equal(net.result,undefined);
  assert.equal(net.kind,'net');
  assert.equal(events.filter(e=>e.contact==='net').length,1);
  const layout=COURTS.football;
  const origin=fieldPoint(layout,0,11-layout.goalZ);
  close(kick.x,origin.x);close(kick.z,origin.z);close(kick.y,layout.surfaceY+.11);
  const launch=planShot('football',PENALTY,{x,y:1.12},.72);
  const tip=fieldPoint(layout,launch.v.x,launch.v.z);
  close(kick.vx,tip.x-layout.x);close(kick.vz,tip.z-layout.z);
  const pos=courtPoint(layout,line.x,line.z);
  assert(pos.z<-layout.goalZ-.11);
  assert(courtPoint(layout,net.x,net.z).z<pos.z-.55);
  assert(kick.force>attempt('football',{x,error:-.25})[0].force);
  for(const [x,part] of [[0,'save'],[3.66,'post'],[4.36,'miss']]){
    const blocked=attempt('football',{x});
    assert(blocked.some(e=>e.contact===part));
    assert(!blocked.some(e=>e.result==='clean'));
  }
});

test('ball contacts stay on the 300 Hz simulation clock through rims, saves and bounces',()=>{
  for(const [id,x,error,contact] of [
    ['basketball',0,0,'net'],['basketball',0,.084,'rim'],['basketball',0,.26,'board'],
    ['football',0,0,'save'],['football',3.66,0,'post'],['football',3.12,0,'net'],
  ]){
    const replay=hz=>attempt(id,{x,error,hz}).filter(e=>e.kind!=='skill');
    const events=replay(24);
    assert.deepEqual(events,replay(60));
    assert.deepEqual(events,replay(120));
    assert(events.some(e=>e.contact===contact&&e.force>0));
    const floor=events.filter(e=>e.contact==='floor');
    assert(floor.length);
    for(let i=0;i<floor.length;i++){
      const e=floor[i];
      assert(e.vy>0&&e.y===COURTS[id].surfaceY&&!e.result);
      if(i)assert(e.force<floor[i-1].force);
    }
  }
  const swish=attempt('basketball').find(e=>e.result);
  assert(swish.label==='Swish'&&swish.quality>.95);
  const layout=COURTS.basketball,p=courtPoint(layout,swish.x,swish.z);
  close(p.x,0,.03);close(p.z,-layout.rimZ,.03);close(swish.y,layout.rimY,.03);
});

test('observing a shot never changes its physics or feeds back spectator events',()=>{
  for(const id of ['football','basketball']){
    const basket=id==='basketball';
    const plan=planShot(id,basket?STATIONS[0]:PENALTY,{x:basket?0:3.12,y:basket?3.05:1.12},basket?.83:.72);
    const base=createShot(id,plan),seen=createShot(id,plan,0,()=>{});
    for(const dt of [.016,.5,.23,.91,.03,.4]){
      base.advance(dt);seen.advance(dt);
      assert.deepEqual(seen.p,base.p);assert.deepEqual(seen.v,base.v);
      assert.equal(seen.bounce,base.bounce);assert.equal(seen.made,base.made);
    }
  }
  const opts=setup(null),layout=COURTS.football;
  const peer={...fieldPoint(layout,0,PENALTY.z-layout.goalZ),id:'visitor'};
  let receive;
  Object.assign(opts.social,{getState:()=>({indoor:false}),getPeers:()=>[peer],watchShots:f=>{receive=f;}});
  opts.camera.position.set(peer.x,1.68,peer.z);
  const court=watchCourt({...opts,scene:new Scene()});
  receive(peer,{game:'football',station:0,x:3.12,y:1.12,power:.72,keeper:0});
  assert(peer.courtPose);
  for(let i=0;i<72;i++)court.update(1/30,false);
  assert.equal(peer.courtPose,undefined);
  assert.deepEqual(opts.events,[]);
  court.dispose();
});

test('keep-ups reward the returning ball at the boot, never the free flick or the input',t=>{
  const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem(){}}});
  t.after(()=>{
    if(storage)Object.defineProperty(globalThis,'localStorage',storage);
    else delete globalThis.localStorage;
  });
  function juggle(offset){
    const opts=setup('keep-ups'),{events,state}=opts;
    const game=createKeepUps({...opts,isThird:()=>true,input:{read:()=>({look:{x:0,y:0}}),release(){}},
      sound(){},finish(){state.phase='result';}});
    const s=game.model.state;
    try{
      assert(game.press());
      assert(!events[0].result&&!events[0].stop);
      const t=s.duration;
      game.drive(t*(s.target+offset*s.tolerance/2));
      assert(game.press());
      game.drive(3,true);
      assert.equal(events.length,1);
      game.drive(3,false);
      game.drive(.5,false);
      assert.equal(events.length,3);
      const [start,touch,drop]=events;
      assert(events.every(e=>e.voiced));
      assert.equal(touch.result,'clean');assert.equal(drop.result,'miss');
      assert.equal(touch.kind,'kick');assert.equal(drop.kind,'bounce');
      close(start.x,touch.x);close(start.z,touch.z);close(start.vy,9.81*t/2);
      close(touch.y,COURTS.football.surfaceY+.29);
      close(drop.y,COURTS.football.surfaceY+.11);
      close(Math.hypot(drop.x-touch.x,drop.z-touch.z),.09);
      assert.equal(state.score,1);
      return touch;
    }finally{game.dispose();}
  }
  const clean=juggle(0),glance=juggle(.9);
  assert(clean.quality>glance.quality&&clean.force>glance.force);
  assert(clean.stop&&!glance.stop);
});
