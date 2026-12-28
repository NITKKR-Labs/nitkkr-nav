// Probe the activity controllers without drawing a frame. The models
// remain responsible for competition time, score and all collision rules.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Scene,Vector3} from 'three';
import {createWorkout} from '../src/activities/fitness.js';
import {createCricket} from '../src/activities/cricket.js';
import {createTableGame} from '../src/activities/table-game.js';
import {createTrack,buildLap} from '../src/activities/track.js';
import {createTag} from '../src/activities/tag.js';
import {createCycling} from '../src/experience/cycling.js';
import {COURTS,courtPoint} from '../src/campus/architecture/sports-layout.js';

const noop=()=>{};
const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
before(()=>Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:noop}}));
after(()=>{
  if(storage)Object.defineProperty(globalThis,'localStorage',storage);
  else delete globalThis.localStorage;
});
const close=(x,y,eps=.001)=>assert(Math.abs(x-y)<eps,x+' vs '+y);
const results=events=>events.filter(e=>e.result).map(e=>e.result);
function fixture(id,settings={}){
  const events=[],state={id,phase:'ready',time:0};
  const player={x:0,y:0,z:0,vx:0,vz:0,yaw:0};
  const camera=new PerspectiveCamera(60,1.5,.04,1000);
  const field={uniforms:{uEye:{value:1},uWalker:{value:new Vector3()}}};
  const controls={move:{x:0,y:0},look:{x:0,y:0}};
  function feedback(e){
    for(const k of ['x','y','z','vx','vy','vz','ground','force','quality'])assert(Number.isFinite(e[k]),k+' '+JSON.stringify(e));
    assert(e.quality>=0&&e.quality<=1&&e.force>=0&&e.force<=1);
    if(e.result)assert(e.label);
    events.push(e);
  }
  return {state,settings,player,events,feedback,camera,field,controls,scene:new Scene(),root:new Group(),
    isThird:()=>true,arrive:(x,z)=>Object.assign(player,{x,z}),finish(){state.phase='result';},
    walker:{vel:new Vector3(),castBall:()=>null},input:{read:()=>controls,release:noop},
    social:{getPeers:()=>[],sit:noop,setWorkout:noop,setFielders:noop,setBowler:noop}};
}

test('Swimming splits the actual hand entries from manually timed strokes',()=>{
  for(const hz of [24,120]){
    const env=fixture('swimming'),g=createWorkout(env),e=env.events;
    g.press();
    for(let i=0;i<hz*4;i++)g.drive(1/hz,false);
    const hits=e.filter(a=>a.kind==='swim');
    assert(hits.length>=5);
    assert.equal(results(e).length,0); // held cruise
    for(const [i,a] of hits.entries()){
      const p=courtPoint(COURTS.swimming,a.x,a.z);
      close(p.x-g.model.state.lane,i%2?-.192:.192);
      close(p.z,23.887-(.4625+i*.5)*2.095*(47.774/50)-1.192);
      assert(a.vy<0&&Math.abs(p.z)<25&&a.ground===COURTS.swimming.surfaceY);
    }
    g.release();
    const m=g.model.state;
    while(m.elapsed-m.entry<g.model.cadence)g.drive(1/hz,false);
    g.press();g.release();g.press();g.release();
    for(let i=0;i<hz;i++)g.drive(1/hz,false);
    g.press();g.release();
    assert.deepEqual(results(e),['clean','miss']);
    const size=e.length;
    g.drive(.8,true);assert.equal(e.length,size);
    g.dispose();
  }
});

test('The gym grades releases once and pace over each full interval',()=>{
  const gym=fixture('circuit'),c=createWorkout(gym);
  function go(game,n){for(let i=0;i<n;i++)game.drive(.01,false);}
  c.press();go(c,42);c.release();c.release();go(c,60);
  const feet=gym.events.filter(e=>e.kind==='foot');
  assert.equal(feet.length,4);
  assert.equal(feet.filter(e=>e.voiced).length,2);
  c.press();go(c,3);c.release();go(c,35);
  c.press();go(c,170);c.release();
  assert.deepEqual(results(gym.events),['clean','miss','miss']);
  assert(gym.events.every(e=>!e.indoor));
  c.dispose();
  const mat=fixture('circuit',{space:'gym',stations:[{kind:'jacks',x:2,z:1,height:.024,yaw:0}],free:()=>true});
  const j=createWorkout(mat);
  for(let i=0;i<2;i++){j.press();go(j,42);j.release();go(j,60);}
  assert.equal(mat.state.hint,'2 perfect');
  assert(mat.events.length===10&&mat.events.every(e=>e.indoor));
  j.dispose();
  const room=fixture('treadmill',{station:{x:1,z:2,height:.2,yaw:0,advance:noop}});
  const g=createWorkout(room),m=g.model.state;
  for(let i=0;i<3601;i++){
    if((m.time>=12&&m.time<24)||m.pace<m.target)g.press();else g.release();
    g.drive(1/60,false);
  }
  assert.deepEqual(results(room.events),['clean','miss','clean','clean','clean']);
  assert(room.events.filter(e=>e.kind==='foot').length>120);
  assert(room.events.every(e=>e.indoor));
  assert.equal(room.state.time,60);
  assert.equal(room.state.score,Math.round(m.inZone*20));
  g.dispose();
});

test('Cricket contacts follow the pitch rotation and a six is awarded at the rope',()=>{
  for(const hz of [24,120]){
    const env=fixture('cricket'),g=createCricket(env),s=g.model.state,e=env.events;
    function seek(t){while(s.clock<t-1e-8)g.drive(Math.min(1/hz,t-s.clock),false);}
    g.press();
    const release=s.delivery.contactTime-g.model.downswing;
    seek(release-.6);g.press();seek(release);g.release();seek(s.delivery.contactTime+.02);
    const pitch=e.find(a=>a.kind==='bounce'),hit=e.find(a=>a.kind==='hit');
    assert(pitch.voiced&&hit.voiced&&hit.stop);
    assert(hit.vy>0&&pitch.vy<0);
    for(const [event,at] of [[pitch,s.delivery.bounce],[hit,s.delivery.contact]]){
      const p=courtPoint(COURTS.cricket,event.x,event.z);
      close(p.x,at.x);close(p.z,at.z);close(event.y-at.y,COURTS.cricket.surfaceY);
    }
    assert.equal(results(e).length,0);
    while(s.mode==='outfield')g.drive(1/hz,false);
    assert.deepEqual(results(e),['clean']);
    assert.equal(e.at(-1).label,'Six');assert.equal(s.score,6);
    g.press();seek(s.delivery.contactTime+1);
    assert.deepEqual(results(e),['clean','miss']);
    assert.equal(e.at(-1).label,'Bowled');
    assert.equal(s.score,6);
    g.dispose();
  }
});

test('Table tennis rewards the far bounce once and keeps a fixed duration',()=>{
  const env=fixture('tabletennis',{x:5,z:11,yaw:90});
  const g=createTableGame(env);
  g.press();
  for(let i=0;i<3602&&env.state.phase!=='result';i++){
    if(env.state.time<28&&env.state.power>.8)g.press();
    g.update(1/60);
  }
  const e=env.events;
  assert(e.every(a=>a.indoor));
  assert(e.some(a=>a.kind==='hit'&&a.x<3.58&&a.vx>1));
  assert(e.some(a=>a.kind==='bounce'&&a.vy>0));
  const clean=e.filter(a=>a.result==='clean');
  assert(clean.length>0&&clean.every(a=>a.kind==='bounce'&&a.x>5&&a.ground===.76));
  assert(results(e).includes('miss'));
  assert.equal(env.state.time,60);
  g.dispose();
});

test('Track re-entry cannot farm a gate or repeat the same penalty',()=>{
  const env=fixture('track'),g=createTrack(env),{gates}=buildLap(),p=env.player;
  g.press();
  const move=(x,z)=>{p.x=x;p.z=z;g.update(1/60);};
  for(let i=0;i<3;i++){move(gates[0].x+3,gates[0].z);move(gates[0].x+5,gates[0].z);}
  move(gates[0].x+3,gates[0].z);move(gates[0].x,gates[0].z);
  for(let k=1;k<3;k++){
    const a=gates[k-1],b=gates[k];
    for(let n=1;n<=160;n++)move(a.x+(b.x-a.x)*n/160,a.z+(b.z-a.z)*n/160);
  }
  assert.equal(env.state.score,2);
  assert.deepEqual(results(env.events),['miss','clean']);
  g.dispose();
});

test('Tag ignores other players changing hands and server reassignments',()=>{
  const env=fixture('tag');
  const room={id:'a',peers:[],status:'online'};
  const g=createTag({...env,social:{getState:()=>room,setTag:()=>true},notify:noop});
  for(const [it,roster] of [['a','abc'],['b','abc'],['b','abc'],['c','abc'],['a','ab'],['b','ab'],['a','ab']]){
    room.tag={phase:'playing',it,remaining:43,cooldown:2,received:performance.now()/1000,
      players:Array.from(roster,(id,slot)=>({id,slot,score:1}))};
    g.update(.02);
  }
  assert.deepEqual(results(env.events),['clean','clean','miss']);
  g.dispose();
});

test('Cycle tyres scuff once per brake and a missed slalom gate is counted once',()=>{
  const env=fixture('slalom'),feet=new Vector3(),vel=new Vector3();
  const walker={feet,vel,grounded:true,ground:()=>({y:0}),R:{Cuboid:class{}},
    anim:{enter:noop,locoState:noop},world:{intersectionWithShape:()=>false,castShape:()=>null},
    step:(dt,v)=>feet.addScaledVector(v,dt),visualRoot:()=>feet};
  const g=createCycling({...env,walker,follow:{pivot:new Vector3(),pitch:.2},start:{x:0,z:0,bearing:180},
    surface:(x,z)=>z>10?'dust':'stone'});
  env.player.yaw=-Math.PI;
  assert(g.startSlalom());
  env.controls.move.y=1;
  function ride(n){for(let i=0;i<n;i++)g.update(1/60,env.controls,{third:false});}
  ride(300);
  assert.deepEqual(results(env.events),['miss']);
  g.brake(true);ride(100);
  assert.equal(env.events.filter(a=>a.kind==='brake'&&a.vz>5).length,1);
  assert.equal(env.events.at(-1).surface,'dust');
  assert.equal(g.state.speed,0);assert.equal(g.state.slalom.penalty,3);
  g.dismount();
});
