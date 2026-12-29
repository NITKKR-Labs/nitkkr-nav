import {test} from 'node:test';
import assert from 'node:assert/strict';
import {managePixels} from '../src/experience/performance.js';

function screen(t, {phone=false, refresh=60, query=''}={}) {
  let pending, ratio=1;
  const sizes=[];
  const env={window:{devicePixelRatio:1},innerWidth:1280,innerHeight:720,document:{hidden:false},
    localStorage:{getItem:()=>null,setItem(){}},
    requestAnimationFrame:fn=>{pending=fn;}};
  for(const [key,value] of Object.entries(env)){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(prev)Object.defineProperty(globalThis,key,prev);else delete globalThis[key];});
    Object.defineProperty(globalThis,key,{value,configurable:true});
  }
  const renderer={getPixelRatio:()=>ratio,setPixelRatio:v=>{ratio=v;sizes.push(v);},setSize(){}};
  const pixels=managePixels({renderer,phone,quality:'high',params:new URLSearchParams(query)});
  pixels.fit();
  if(refresh)for(let i=0;i<25&&pending;i++)pending(i*1000/refresh);
  function play(hz,seconds){for(let i=0;i<hz*seconds;i++)pixels.update(1/hz,true);}
  return {pixels,sizes,play};
}

test('A 30 Hz display stays native when all frames are delivered',t=>{
  const {play,pixels,sizes}=screen(t,{refresh:30});
  play(30,45);
  assert.equal(pixels.active,1);
  assert.deepEqual(sizes,[]);
});

test('A cut with no speed gain rolls back once and stays sharp at that load',t=>{
  const {play,pixels,sizes}=screen(t,{refresh:0});
  play(30,45);
  assert.deepEqual(sizes,[.9,1]);
  play(18,10);
  assert.deepEqual(sizes,[.9,1,.8,1]);
  assert.equal(pixels.active,1);
});

test('Real GPU pressure can reduce scale, recover, and respect manual settings',t=>{
  const {play,pixels}=screen(t);
  play(32,6);
  assert.equal(pixels.active,.9);
  play(46,5);
  assert.equal(pixels.active,.9);
  play(60,10);
  assert.equal(pixels.active,1);
  pixels.setAuto(false);
  pixels.setScale(.85);
  play(17,24);
  assert.equal(pixels.active,.85);
});

test('A fixed pixel ratio cannot be overridden by the frame controller',t=>{
  const {pixels,play,sizes}=screen(t,{query:'dpr=1.2'});
  play(18,24);
  assert.deepEqual(sizes,[1.2]);
  assert.equal(pixels.auto,false);
});

test('A phone under load respects its floor and ignores stalls or paused frames',t=>{
  const {pixels,play}=screen(t,{phone:true});
  for(let i=0;i<80;i++){pixels.update(.5,true);pixels.update(.1,false);}
  assert.equal(pixels.active,1);
  play(14,6);
  assert.equal(pixels.active,.8);
  play(16,6);
  assert.equal(pixels.active,.65);
  play(21,8);
  assert.equal(pixels.active,.65);
});
