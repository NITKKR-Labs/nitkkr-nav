import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceWeather} from '../src/experience/surface-weather.js';
import {WEATHER} from '../src/experience/seasons.js';
import {waterLevel,wetContact} from '../src/experience/shoe-transfer.js';

const preset=id=>WEATHER.find(w=>w.id===id);
function run(fps,sequence){
  const sim=surfaceWeather(),history=[];
  for(const [id,seconds,sun=.72] of sequence){
    const weather=preset(id);
    sim.select(weather);
    for(let t=1;t<=fps*seconds;t++){
      sim.advance(1/fps,weather,sun);
      if(t%fps===0)history.push({...sim.surface});
    }
  }
  return history;
}

test('A shower wets paving before it fills hollows and leaves water behind when the sky clears',()=>{
  const history=run(30,[['rain',32],['clear',80]]);
  assert.ok(history[0].wet>0&&history[0].pond===0);
  assert.equal(history[11].wet,1);
  assert.ok(history[11].pond>0&&history[11].pond<1);
  assert.ok(history[31].pond>.97);
  assert.equal(history[32].rain,0);
  assert.ok(history[32].pond>.88);
  assert.ok(history.slice(32).some(w=>w.wet>0&&w.pond===0));
  assert.equal(history.at(-1).wet,0);
  for(let i=1;i<history.length;i++){
    const delta=history[i].liquid-history[i-1].liquid;
    assert.ok(i<32?delta>=0:delta<=0);
  }
  assert.ok(run(30,[['storm',10]]).at(-1).pond>history[9].pond);
});

test('Powder settles from the first flakes, thaws into water and drains faster under a bright sky',()=>{
  const before=run(30,[['snow',44],['clear',80]]);
  const evening=run(30,[['snow',44],['mist',24,0]]);
  const shower=run(30,[['snow',44],['storm',18]]);
  assert.ok(before[0].snow>0&&before[0].snow<.04);
  assert.equal(before[0].wet,0);
  assert.ok(before[19].snow>.48&&before[19].snow<.52);
  assert.equal(before[43].snow,1);
  assert.equal(before[44].snowfall,0);
  assert.ok(before[44].snow>.93&&before[44].wet>0);
  assert.ok(before[44].liquid+before[44].pack<=before[43].pack);
  assert.ok(before[67].snow<evening[67].snow);
  assert.ok(shower[45].liquid>before[45].liquid);
  assert.equal(before.at(-1).wet+before.at(-1).snow,0);
  for(const w of [...before,...evening,...shower]){
    for(const k of ['rain','snowfall','pond','wet','snow'])assert.ok(w[k]>=0&&w[k]<=1);
    assert.ok(w.liquid>=0&&w.liquid<=1.5&&w.pack>=0&&w.pack<=4.8);
  }
});

test('A full sequence of changing weather is independent of rendering cadence',()=>{
  const transitions=[['rain',12],['snow',37],['rain',7],['storm',3],['clear',31]];
  const base=run(30,transitions);
  for(const fps of [1,24,45,60,90,120,144])assert.deepEqual(run(fps,transitions),base);
});

test('Relighting and pause never replenish or clear the surface. Only an authored shot can stage full snow',()=>{
  const {surface:w,advance,select}=surfaceWeather(),snow=preset('snow'),after=preset('after');
  select(snow);
  assert.equal(w.snow,0);
  advance(6,snow,1);
  const pack=w.pack;
  for(const dt of [0,-1,NaN,Infinity]){select(snow);advance(dt,snow,.5);}
  assert.equal(w.pack,pack);
  select(after);
  assert.equal(w.liquid,0);
  assert.equal(w.pack,pack);
  select(snow,true);
  assert.equal(w.snow,1);
  select(preset('clear'),true);
  assert.equal(w.snow+w.wet,0);
  select(after);
  assert.ok(w.pond>.95);
  advance(13,after,.9);
  const remaining=w.liquid;
  select(after);
  assert.equal(w.liquid,remaining);
  assert.ok(w.pond<.95);
});

test('The shoe crosses from dry paving to film to puddle, while grass, interiors and a pool keep their own contact',()=>{
  const drizzle={...preset('rain'),mm:.05};
  const {surface:w,advance,select}=surfaceWeather();
  select(drizzle);
  assert.ok(w.rain<drizzle.rain);
  const field={uniforms:{tNoise:{value:{image:{width:1,data:new Uint8Array([255,255,255,255])}}}}};
  const step={x:1,z:2,surface:'stone',kind:'foot',personal:true};
  assert.equal(waterLevel(field,step,w),0);
  assert.equal(wetContact(field,step,w),'stone');
  select(preset('storm'));
  advance(.7,preset('storm'),.43);
  const film=waterLevel(field,step,w);
  assert.ok(film>0&&film<.12&&w.pond===0);
  advance(14,preset('storm'),.43);
  assert.ok(waterLevel(field,step,w)>.8);
  assert.equal(wetContact(field,step,w),'wet');
  assert.equal(wetContact(field,{...step,indoor:true},w),'stone');
  for(const surface of ['grass','water','wood']){
    assert.equal(wetContact(field,{...step,surface},w),surface);
  }
  select(preset('snow'),true);
  assert.equal(waterLevel(field,step,w),0);
  assert.equal(wetContact(field,step,w),'snow');
});
