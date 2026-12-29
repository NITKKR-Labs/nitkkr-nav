import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createClubs} from '../src/social/clubs.js';
import {clothing,DEFAULT_LOOK} from '../src/social/appearance.js';
import {gesture} from '../src/social/protocol.js';
import {COURTS,courtPoint} from '../src/campus/architecture/sports-layout.js';

const json=name=>JSON.parse(readFileSync(new URL('../src/campus/data/'+name+'.json',import.meta.url)));
const {places}=json('places');
const theatre=json('things').things.find(t=>t.kind==='theatrePlan');
const gliderView={x:-68.8,z:-226.3,face:154};
const coordinates=id=>id==='glider'?gliderView:places.find(p=>p.id===id).arrive;
const visits=[
  ['oat','Join the dance','dance'],
  ['ae-lawns','Clap with the nukkad troupe','clap'],
  ['sharma-food-spot','Wave to the chai group','wave'],
];
function setup(id,phone=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,phone?.46:1.78,.1,500);
  const player={x:0,y:0,z:0,onGround:true};
  const field={uniforms:{uCamPos:{value:new T.Vector3()}}};
  const sky={hour:17.6,daylight:{set:18.2},weather:{id:'clear',wind:1.9}};
  const state={crowd:true,indoor:0,color:'#bd4334',look:{...DEFAULT_LOOK,glasses:true},peers:[]};
  const clicks=[],notes=[];
  const extra={busy:false,gesture:id=>clicks.push(id),photo:()=>clicks.push('photo')};
  const clubs=createClubs({scene,camera,field,player,phone,places:{list:places},notify:msg=>notes.push(msg),climate:{state:()=>sky}});
  function visit(id){
    const {x,z,face}=coordinates(id);
    Object.assign(player,{x,z});
    camera.position.set(x,1.59,z);
    camera.rotation.set(.056,-face*Math.PI/180,0,'YXZ');
    camera.updateMatrixWorld(true);
    field.uniforms.uCamPos.value.copy(camera.position);
  }
  visit(id);
  let now=13;
  function frame(dt=1/60,enabled=true){
    now+=dt||1;
    const poses=clubs.update(dt,state,enabled,now,extra);
    for(const p of poses){
      assert.equal(p.id,undefined);
      assert.equal(p.name,undefined);
      assert.equal(p.local,undefined);
      assert([p.x,p.y,p.z,p.phase,p.yaw,p.speed,p.look.skin,p.look.features].every(Number.isFinite));
      assert(p.ground&&p.phase>=0&&p.phase<1);
      if(p.emote)assert(p.until>now&&p.until-now<=gesture(p.emote).seconds+1e-8);
    }
    return poses;
  }
  return {scene,camera,player,state,field,sky,extra,clicks,notes,frame,visit,
    mesh:name=>scene.getObjectByName(name),press:()=>clubs.prompt().run(),...clubs};
}

test('Real arrival points offer a single activity, with no fake peers or changes to the room',()=>{
  const sim=setup('oat');
  const original=structuredClone(sim.state);
  for(const [id,title,action] of visits){
    sim.visit(id);sim.frame();
    assert.equal(sim.prompt().title,title);
    sim.press();
    assert.equal(sim.clicks.at(-1),action);
    assert.equal(sim.prompt(),null);
    const poses=sim.frame(1);
    assert(poses.some(p=>p.emote===action&&Math.hypot(p.x-sim.player.x,p.z-sim.player.z)<12));
    assert.deepEqual(sim.state,original);
  }
  sim.dispose();
});

test('Clubs offers the same visits as the scene at each hour and in changing weather',()=>{
  const sim=setup('oat',true);
  const days=[{id:'clear'},{id:'rain',rain:.58},{id:'storm'},{id:'mist'},{id:'cloud',wind:7}];
  for(const hour of [7.25,13,16.56,17.5,19.5,20.3,21.25])for(const weather of days){
    Object.assign(sim.sky,{hour,weather});
    const list=sim.visits();
    assert.deepEqual(list.map(c=>c.id),['dance','play','photo','glider','tea']);
    for(const {destination,mode} of list){
      const {x,z,face}=destination.arrive;
      assert(Number.isFinite(face));
      Object.assign(sim.player,{x,z});
      sim.camera.position.set(x,1.6,z);
      sim.frame();
      assert.equal(!!sim.prompt(),mode==='now');
      sim.sky.weather=days[0];sim.frame();
      assert.equal(!!sim.prompt(),mode!=='evening');
      sim.sky.hour=17.5;sim.frame();
      assert(sim.prompt());
      Object.assign(sim.sky,{hour,weather});
    }
  }
  sim.dispose();
});

test('Outdoor activities honour the sky, crowd preference, indoor transitions and active games',()=>{
  const sim=setup('oat',true);
  sim.sky.hour=3;
  assert.equal(sim.frame().length,0);
  sim.sky.hour=18.5;
  assert.equal(sim.frame().length,5);
  const stale=sim.prompt();
  sim.extra.busy=true;sim.frame();
  assert.equal(sim.prompt(),null);
  stale.run();
  assert.equal(sim.clicks.length,0);
  sim.extra.busy=false;
  sim.sky.weather={id:'rain',rain:.58};
  assert.equal(sim.frame().length,0);
  sim.visit('sharma-food-spot');
  const tea=sim.frame();
  assert.equal(tea.length,2);
  assert(tea.every(p=>p.cover));
  const before=tea.map(p=>p.yaw);
  sim.press();
  assert(sim.frame(.8).every((p,i)=>p.cover&&Math.abs(p.yaw-before[i])>.4));
  sim.sky.weather={id:'storm'};
  assert.equal(sim.frame().length,0);
  sim.sky.weather={id:'after',wet:1};
  assert.equal(sim.frame().length,5);
  sim.state.crowd=false;
  assert.equal(sim.frame().length,0);
  sim.state.crowd=true;sim.state.indoor='A12:0';
  assert.equal(sim.frame().length,0);
  sim.state.indoor=0;
  assert.equal(sim.frame(.1,false).length,0);
  assert(sim.mesh('Evening clubs').children.every(m=>!m.visible));
  sim.dispose();
});

test('Dance marks stay on the public paving and queue members take turns without colliding',()=>{
  const sim=setup('oat',true);
  const fence=theatre.fence[1][1];
  for(let i=0;i<480;i++)for(const p of sim.frame(.05)){
    assert(p.x>146&&p.x<155.25&&p.z>102&&p.z<fence-1);
  }
  const marks=sim.frame(.32).map(p=>[p.x,p.z]);
  sim.press();
  for(const [i,p] of sim.frame().entries())assert(Math.hypot(p.x-marks[i][0],p.z-marks[i][1])<.03);
  const before=sim.frame().map(p=>[p.x,p.z,p.yaw,p.phase,p.emote]);
  assert.deepEqual(sim.frame(0).map(p=>[p.x,p.z,p.yaw,p.phase,p.emote]),before);
  sim.visit('sharma-food-spot');
  const customers=new Set();
  for(let i=0;i<510;i++){
    const people=sim.frame(.1);
    for(const p of people){
      assert(p.x>197.2&&p.x<201&&p.z>169.2&&p.z<174);
      if(p.x<197.7&&p.z>172)customers.add(p);
      for(const q of people)if(q!==p)assert(Math.hypot(q.x-p.x,q.z-p.z)>.77);
    }
  }
  assert.equal(customers.size,5);
  sim.dispose();
});

test('The photo prompt reaches both ends of the group without following someone onto the road',()=>{
  const sim=setup('main-building');
  for(const x of [53.836,65.54]){
    Object.assign(sim.player,{x,z:-24.856});
    sim.frame();
    const invitation=sim.prompt();
    assert.equal(invitation?.title,'Group photo · 3 s');
    Object.assign(sim.player,{x:59.68,z:-37.54});
    assert.equal(sim.prompt(),null);
    assert.equal(invitation.run(),undefined);
    sim.frame();
    assert.equal(sim.prompt(),null);
  }
  sim.dispose();
});

test('Tripod timer frames all five subjects once and leaves the camera, wardrobe and position intact',()=>{
  for(const phone of [false,true]){
    const sim=setup('main-building',phone);
    const {camera,player,field,state}=sim;
    const snapshot=()=>[...camera.position,...camera.rotation.toArray(),...camera.projectionMatrix.elements,
      ...field.uniforms.uCamPos.value,player.x,player.z,player.y,state.color,state.look];
    const original=structuredClone(snapshot());
    let taken=0;
    sim.extra.photo=people=>{
      assert.equal(sim.mesh('photography').visible,false);
      assert.equal(people.length,5);
      assert(people.some(p=>p.look===clothing(state.look)&&p.color===state.color&&p.emote==='wave'));
      for(const p of people)for(const y of [0,2.26]){
        const ndc=new T.Vector3(p.x,y,p.z).project(camera);
        assert(Math.abs(ndc.x)<.9&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1);
      }
      taken++;
    };
    sim.frame();sim.press();sim.frame(.7);
    sim.extra.busy=true;
    for(let i=0;i<5;i++)sim.frame(0);
    assert.equal(sim.prompt(),null);
    sim.extra.busy=false;
    sim.frame(2.28);
    assert.equal(taken,0);
    sim.frame(.06);sim.frame(1.67);
    assert.equal(taken,1);
    assert.deepEqual(snapshot(),original);
    assert(sim.mesh('photography').visible);
    sim.press();sim.frame(.16);sim.press();sim.frame(4);
    assert.equal(taken,1);
    sim.press();sim.visit('ae-lawns');sim.frame(3.12);
    assert.equal(taken,1);
    sim.visit('main-building');sim.frame();sim.press();
    sim.extra.photo=()=>{throw Error('test capture error');};
    assert.throws(()=>sim.frame(3.1),/test capture error/);
    assert.deepEqual(snapshot(),original);
    sim.dispose();
  }
});

test('Glider timing affects measured range, preserves a personal best and never enters a running lane',()=>{
  const sim=setup('glider');
  const plane=sim.mesh('glider');
  sim.frame();
  function attempt(delay){
    assert.match(sim.press(),/wings are level/);
    sim.frame(delay);
    const title=sim.prompt().title;
    assert.equal(title.includes('level'),delay>.6);
    sim.extra.busy=true;sim.frame(0);
    sim.extra.busy=false;sim.frame(0);
    assert.equal(sim.prompt().title,title);
    sim.press();
    assert.equal(sim.clicks.at(-1),'point');
    const start=plane.position.clone();
    let high=0,range=0;
    const previous=new Map();
    for(let i=0;i<400;i++){
      const people=sim.frame();
      const p=plane.position;
      high=Math.max(high,p.y);
      const at=courtPoint(COURTS.track,p.x,p.z);
      assert(Math.hypot(at.x/(COURTS.track.width/2),at.z/(COURTS.track.length/2))>1.1);
      for(const q of people){
        if(previous.has(q))assert(Math.hypot(q.x-previous.get(q).x,q.z-previous.get(q).z)<.1);
        previous.set(q,{x:q.x,z:q.z});
      }
      if(i===74){
        const paused=p.clone();
        sim.frame(0);
        assert.deepEqual(p,paused);
      }
      if(p.y<.04)range=Math.hypot(p.x-start.x,p.z-start.z);
    }
    assert(high>2.2&&high<4.2);
    assert(sim.notes.at(-1).startsWith(range.toFixed(1)+' m'));
    return range;
  }
  const best=attempt(.645),short=attempt(.09);
  assert(best>short+7);
  assert.equal(sim.notes.length,2);
  assert(sim.notes.at(-1).includes('Best throw '+best.toFixed(1)+' m'));
  sim.sky.weather={wind:7};
  assert.equal(sim.frame().length,0);
  assert.equal(sim.prompt(),null);
  sim.dispose();
});

test('A glider score follows the thrower downfield, while practice flights stay silent',()=>{
  const sim=setup('glider',true),plane=sim.mesh('glider');
  const follow=()=>{sim.player.z=-212;sim.camera.position.z=-212;};
  sim.frame();sim.press();
  follow();sim.frame(.3);
  assert.equal(sim.prompt(),null);
  sim.visit('glider');sim.frame();
  assert.equal(sim.prompt().title,'Ready a glider');
  sim.press();sim.frame(.65);sim.press();sim.frame(.8);
  follow();
  let high=0;
  for(let i=0;i<220;i++){
    sim.frame(.08);
    if(i>130)high=Math.max(high,plane.position.y);
  }
  assert(high>2.4);
  assert.equal(sim.notes.length,1);
  assert.equal(sim.clicks.length,1);
  sim.dispose();
});

test('Portable equipment has bounded geometry, one shared material and releases every allocation once',()=>{
  const sim=setup('oat',true);
  const props=sim.mesh('Evening clubs').children;
  const materials=new Set(props.map(m=>m.material)),geometries=new Set(props.map(m=>m.geometry));
  assert.equal(materials.size,1);
  let tris=0,released=0;
  for(const g of geometries){
    tris+=g.index.count/3;
    for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite));
  }
  assert(tris<7000);
  for(const resource of [...materials,...geometries])resource.addEventListener('dispose',()=>released++);
  sim.frame();sim.dispose();sim.dispose();
  assert.equal(sim.scene.children.length,0);
  assert.equal(released,materials.size+geometries.size);
  assert.equal(sim.frame().length,0);
})
