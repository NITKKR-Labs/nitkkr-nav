import test from 'node:test';
import assert from 'node:assert/strict';
import {flowAngle,frontStrength,localWeather,shelterAt,listenerWind,windLevels,fanLevel} from '../src/experience/breeze.js';
import {WEATHER,readWeather} from '../src/experience/seasons.js';
import {windShelter} from '../src/campus/wind-shelter.js';
import {advect} from '../src/lib/gust.js';
import {createContacts} from '../src/experience/contact-sound.js';

const preset=id=>WEATHER.find(w=>w.id===id);
test('Bearings point downwind in campus coordinates. Live calm and compass data survive the time controls',()=>{
  for(const [from,x,z] of [[0,0,1],[90,-1,0],[180,0,-1],[270,1,0]]){
    const a=flowAngle(from);
    assert(Math.abs(Math.sin(a)-z)<1e-9&&Math.abs(Math.cos(a)-x)<1e-9);
  }
  const report=readWeather({current:{temperature_2m:22,precipitation:0,wind_speed_10m:0,cloud_cover:0,
    weather_code:0,wind_direction_10m:90,relative_humidity_2m:49},
    daily:{sunrise:['2026-04-15T05:57'],sunset:['2026-04-15T18:47']}});
  assert.equal(localWeather(report,'2026-08-11',13,1),report);
  assert.equal(report.wind,0);
  assert.equal(localWeather({...report,angle:0},'2026-08-11',13,1).angle,0);
  const day=localWeather(preset('clear'),'2026-04-15',14,.77);
  const night=localWeather(preset('clear'),'2026-04-15',1,-.7);
  assert(day.wind>night.wind);
  assert.notEqual(day.angle,localWeather(preset('clear'),'2026-08-11',14,.77).angle);
  assert(preset('mist').wind<preset('snow').wind&&preset('snow').wind<preset('rain').wind);
  assert(preset('rain').wind<preset('storm').wind);
});

test('Only the downwind side of a wall is sheltered, with a continuous return to free air',()=>{
  const map=windShelter({x:0,y:0},128,[],x=>x>=40&&x<48,()=>0);
  map.weights=[1,0,0,0];
  const read=x=>shelterAt(map,x,44);
  assert(read(52)<.24&&read(36)===1);
  assert(read(52)<read(60)&&read(60)<read(68)&&read(68)<read(84));
  assert(Math.abs(read(56)-.5*(read(52)+read(60)))<1e-8);
  const image={data:new Uint8Array(4*4*4).fill(134),width:4};
  const u={tNoise:{value:{image}},uCanopyFlow:{value:{x:0,y:1,w:4}},uWind:{value:{z:4}}};
  const speed=(x,y)=>listenerWind(u,map,{x,y,z:44},false);
  assert(speed(52,1.67)<.24*speed(36,1.67));
  assert.equal(speed(52,21),speed(36,21));
  map.weights=[0,1,0,0];
  assert(read(36)<.24&&read(52)===1);
  map.weights=[.5,0,0,.5];
  assert(read(52)>.5&&read(52)<.7);
  map.texture.dispose();
});

test('Weather fronts change strength. A calm report stays calm and reduced motion freezes the field',()=>{
  const at=(w,i)=>frontStrength(i,preset(w));
  let peak=0;
  const v={x:0,y:0,z:0,w:0};
  for(let t=0;t<120;t++){
    const storm=at('storm',t);
    assert(storm>.44&&storm<1.56);
    assert(Math.abs(storm-1)>=Math.abs(at('mist',t)-1));
    peak=Math.max(peak,Math.abs(storm-1));
    advect(v,{x:1,y:0,z:0},1/60,false,storm);
  }
  assert(peak>.32);assert.equal(v.x,0);assert.equal(v.w,0);
  const frozen={...v};
  advect(v,{x:1,y:0,z:5},1,true,1);
  assert.deepEqual(v,frozen);
});

test('No permanent wind floor or distant fan. Only a spinning nearby fan is audible',()=>{
  const silence={air:0,rustle:0};
  assert.deepEqual(windLevels(.4,1),silence);
  assert.deepEqual(windLevels(11,1,true),silence);
  assert.deepEqual(windLevels(1.43,0),silence);
  assert(windLevels(1.43,1).rustle>0);assert.equal(windLevels(1.98,1).air,0);
  assert(windLevels(4,0).air>0&&windLevels(4,0).air<windLevels(7,0).air);
  const fan={x:0,y:3,z:0,rotor:{spinning:true}};
  const listen=x=>fanLevel([fan],{x,y:0,z:0});
  assert(listen(0)>listen(2.8));assert.equal(listen(4.2),0);
  fan.rotor.spinning=false;
  assert.equal(listen(0),0);assert.equal(fanLevel(undefined),0);
});

test('Foot plants have a rounded onset and never trigger a pitched cue or sports voice',()=>{
  const amps=[];
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(v,t){
    assert(v>0&&t>=.006);amps.push(v);
  }};
  const node={connect(){return node;},start(){},stop(){},frequency:param,Q:{},gain:param,playbackRate:{}};
  const ctx={currentTime:0,createBufferSource:()=>node,createGain:()=>node,createBiquadFilter:()=>node};
  const unexpected=()=>assert.fail('Pitched sound on footstrike');
  const sound=createContacts(ctx,node,{duration:6},[{}],unexpected,unexpected);
  function play(surface,kind,force){
    amps.length=0;sound.contact({surface,kind,force});
    assert(amps.length>=1);
    return Math.max(...amps);
  }
  for(const surface of ['grass','stone','snow','dust','wood','water','wet']){
    const walk=play(surface,'foot',.37);
    assert(walk<.083);
    assert(play(surface,'foot',.84)>walk);
    assert(play(surface,'land',.77)>walk);
    assert(play(surface,'brake',.33)<.08);
  }
});
