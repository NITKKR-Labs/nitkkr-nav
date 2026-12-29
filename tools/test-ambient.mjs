import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {COURTS} from '../src/campus/architecture/sports-layout.js';
import stops from '../src/campus/data/places.json' with {type:'json'};

// Use the campus routes, gate and track without loading textures or tree meshes.
const hooks=registerHooks({load(url,context,next){
  const module=source=>({format:'module',shortCircuit:true,source});
  if(url.endsWith('/campus/world.js'))return module('export const trunkOf=()=>0,glsl=()=>"vec3(1.)",COLOUR={};');
  if(url.endsWith('.json'))return module('export default '+readFileSync(new URL(url),'utf8'));
  return next(url,context);
}});
const {createAmbient}=await import('../src/social/ambient.js');
hooks.deregister();

const gate={x:557,z:8},away={x:2000,z:2000};
const hostel=stops.places.find(p=>p.id==='h8').arrive;
function crowd(phone){
  const camera={position:gate},player={...away,y:0},places={list:stops.places};
  const weather={},field={uniforms:{}},climate={state:()=>({hour:15,weather})};
  const scene=createAmbient({camera,player,field,places,climate,phone});
  let time=0;
  return (eye,dt=0,rain=0,wind=0,enabled=true)=>{
    camera.position=eye;
    weather.rain=rain;weather.wind=wind;
    time+=dt;
    return scene.update(dt,enabled,time,{}).filter(p=>p.route||p.chat);
  };
}

function match(actual,expected){
  assert.deepEqual(actual.map(p=>p.style),expected.map(p=>p.style));
  for(const [i,p] of actual.entries()){
    const q=expected[i];
    for(const key of ['x','z','yaw','phase','crank','wheel','along']){
      assert.ok(Math.abs(p[key]-q[key])<1e-7,key+' drifted at '+i);
    }
    for(const key of ['segment','cover','emote'])assert.equal(p[key],q[key]);
  }
}

test('Distant routes stay dormant and catch up through rain, wind, pauses and multiple laps',()=>{
  const active=crowd(false),sleeping=crowd(false);
  for(const eye of [gate,COURTS.track,hostel]){
    const initial=sleeping(eye);
    match(initial,active(eye));
    const tracked=initial.find(p=>eye===gate?p.gate&&p.bike:eye===hostel?p.chat:p.running);
    assert.ok(tracked);
    const start=tracked.along;
    const frozen=initial.map(p=>[p.phase,p.along,p.segment,p.wheel]);
    for(const [dt,rain,wind,on] of [[7,.6,9,true],[87,0,2,true],[23,1,8,false],[648,1,12,true],[17,.3,4,true]]){
      active(eye,dt,rain,wind,on);
      assert.equal(sleeping(away,dt,rain,wind,on).length,0);
    }
    assert.deepEqual(initial.map(p=>[p.phase,p.along,p.segment,p.wheel]),frozen);
    match(sleeping(eye),active(eye));
    // Integrate these four enabled weather intervals independently.
    if(tracked.route){
      const rain=7*.6+648+17*.3,seconds=7+87+648+17;
      const travel=tracked.speed*(seconds-rain*(tracked.bike?.163:.215));
      assert.ok(Math.abs(tracked.along-(start+travel)%tracked.route.length)<1e-7);
    }
  }
});

test('Moving the camera within the route buffer and teleporting give identical mobile views',()=>{
  const travel=crowd(true),fresh=crowd(true);
  for(const start of [gate,hostel,COURTS.track,gate]){
    for(let d=-48;d<=48;d+=2){
      const eye={x:start.x+d,z:start.z-d};
      fresh(away);
      match(travel(eye,.4),fresh(eye,.4));
    }
  }
});
