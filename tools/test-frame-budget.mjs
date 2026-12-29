import {test} from 'node:test';
import assert from 'node:assert/strict';
import {managePixels,selectGraphics} from '../src/experience/performance.js';

function screen(t, {phone=false, refresh=60, query='', automatic=false, saved={}, dpr=1, gl, w=1280, h=720}={}) {
  let pending, ratio=1;
  const sizes=[];
  const env={window:{devicePixelRatio:dpr},innerWidth:w,innerHeight:h,document:{hidden:false},
    localStorage:{getItem:key=>JSON.stringify(saved[key]??null),setItem(key,value){saved[key]=JSON.parse(value);}},
    requestAnimationFrame:fn=>{pending=fn;}};
  for(const [key,value] of Object.entries(env)){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(prev)Object.defineProperty(globalThis,key,prev);else delete globalThis[key];});
    Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  }
  const renderer={getContext:()=>gl,getPixelRatio:()=>ratio,setPixelRatio:v=>{ratio=v;sizes.push(v);},setSize(){}};
  const pixels=managePixels({renderer,phone,automatic,quality:'high',params:new URLSearchParams(query)});
  pixels.fit();
  if(refresh)for(let i=0;i<25&&pending;i++)pending(i*1000/refresh);
  function play(hz,seconds,cpu=5){
    for(let i=0;i<hz*seconds;i++){
      pixels.update(1/hz,true);
      if(pixels.measure(1/hz))pixels.measured(cpu);
    }
  }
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

test('Auto resolves real resource presets and honors saved manual choices',()=>{
  for(const preference of ['low','medium','high','ultra']){
    assert.deepEqual(selectGraphics({preference,phone:true,cores:2}),{mode:preference,quality:preference});
  }
  for(const preference of [null,'auto','invalid']){
    assert.deepEqual(selectGraphics({preference,cores:12,memory:8,textureSize:16384}),{mode:'auto',quality:'high'});
    assert.equal(selectGraphics({preference,cores:4,memory:4}).quality,'medium');
    assert.equal(selectGraphics({preference,phone:true,cores:8,memory:8,textureSize:8192}).quality,'medium');
    assert.equal(selectGraphics({preference,cores:8,memory:2,textureSize:8192}).quality,'low');
    assert.equal(selectGraphics({preference,phone:true}).quality,'low');
  }
  assert.equal(selectGraphics({fixed:true,cores:8}).mode,'high');
  assert.equal(selectGraphics({stepped:true,phone:true,cores:8}).mode,'low');
});

test('Auto ignores a stale manual cap, responds to sustained misses and restores clarity',t=>{
  const saved={'kkr.adaptive':false,'kkr.scale':.55};
  const {play,pixels,sizes}=screen(t,{automatic:true,saved});
  assert.ok(pixels.auto);
  assert.equal(pixels.active,1);
  play(20,3.1);
  assert.equal(pixels.active,.75);
  assert.ok(pixels.p95>49&&pixels.load>.6);
  play(34,2.1);
  assert.equal(pixels.active,.75);
  play(60,25);
  assert.equal(pixels.active,1);
  assert.equal(pixels.load,0);
  assert.ok(pixels.p95<17);
  assert.equal(sizes.length,4);
  assert.deepEqual(saved,{'kkr.adaptive':false,'kkr.scale':.55});
});

for(const hz of [30,60,120]){
  test('Auto leaves consistent '+hz+' Hz play and one-off stalls alone',t=>{
    const {play,pixels,sizes}=screen(t,{automatic:true,refresh:hz});
    play(hz,10);
    pixels.update(.18,true);
    play(hz,10);
    pixels.update(.68,true);
    pixels.update(.02,false);
    pixels.suspend();
    play(hz,10);
    assert.equal(pixels.active,1);
    assert.deepEqual(sizes,[]);
    assert.ok(Math.abs(pixels.p95-1000/hz)<.1);
  });
}

test('Auto can detect a recurring missed frame despite quick frames in between',t=>{
  const {pixels}=screen(t,{automatic:true});
  for(let i=0;i<155;i++)pixels.update((i%5===0?2:1)/60,true);
  assert.ok(pixels.p95>33&&pixels.active<1);
});
test('no reallocation on a no-op fit, rapid rotation or a paused menu',t=>{
  const {pixels,play}=screen(t,{automatic:true,phone:true,dpr:2});
  const sizes=[];
  const renderer={getPixelRatio:()=>sizes.at(-1)?.[2]??1,setDrawingBufferSize:(w,h,r)=>sizes.push([w,h,r])};
  const auto=managePixels({renderer,phone:true,quality:'medium',params:new URLSearchParams(),automatic:true});
  for(let i=0;i<8;i++)auto.fit();
  assert.equal(sizes.length,1);
  globalThis.innerWidth=720;globalThis.innerHeight=1280;
  auto.fit();auto.fit();
  assert.equal(sizes.length,2);
  assert.deepEqual(sizes[1].slice(0,2),[720,1280]);
  for(let i=0;i<90;i++)auto.update(.2,false);
  assert.equal(auto.active,1);
  play(15,4);assert.ok(pixels.active<1);
});

function meter(){
  return {
    calls:0,handles:0,duration:4,ready:true,disjoint:false,busy:false,
    TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2,QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,
    getExtension(name){return name==='EXT_disjoint_timer_query_webgl2'?this:null;},
    isContextLost(){return false;},
    createQuery(){assert.equal(this.handles++,0);return {};},
    deleteQuery(){assert.ok(!this.busy);this.handles--;},
    beginQuery(){assert.ok(!this.busy);this.calls++;this.busy=true;},
    endQuery(){assert.ok(this.busy);this.busy=false;},
    getParameter(key){assert.equal(key,this.GPU_DISJOINT_EXT);return this.disjoint;},
    getQueryParameter(q,key){
      if(key===this.QUERY_RESULT_AVAILABLE)return this.ready;
      assert.ok(this.ready&&!this.disjoint);
      return this.duration*1e6;
    }
  };
}
test('Auto spends measured headroom once and backs off when the route gets heavy',t=>{
  const gl=meter();
  const {play,pixels,sizes}=screen(t,{automatic:true,gl});
  play(60,5);
  assert.equal(pixels.active,1);
  play(60,12);
  assert.equal(pixels.active,1.2);
  assert.equal(pixels.load,0);
  assert.equal(gl.handles,0);
  assert.ok(gl.calls>12&&gl.calls<25);
  play(44,2);
  assert.equal(pixels.active,1);
  play(60,32);
  assert.deepEqual(sizes,[1.2,1]);
});
test('A busy CPU or GPU, delayed results and a disjoint timer cannot trigger sharpening',t=>{
  const gl=meter();
  const {play,pixels,sizes}=screen(t,{automatic:true,gl});
  play(60,13,14);
  gl.duration=12;
  play(60,15);
  gl.duration=4;gl.ready=false;
  play(60,12);
  gl.ready=true;gl.disjoint=true;
  play(60,12);
  gl.disjoint=false;
  assert.deepEqual(sizes,[]);
  assert.equal(pixels.active,1);
  pixels.suspend();
  assert.equal(gl.handles,0);
});
test('High refresh motion retains its own time budget',t=>{
  const gl=meter();
  const {play,pixels}=screen(t,{automatic:true,refresh:120,gl});
  play(120,18,8);
  assert.equal(pixels.active,1);
  play(120,12,3);
  assert.equal(pixels.active,1.2);
  play(90,3,4);
  assert.equal(pixels.active,1);
});
test('Sharpening obeys phone and large-screen limits after rotating or resizing',t=>{
  const gl=meter();
  const {play,pixels,sizes}=screen(t,{automatic:true,phone:true,dpr:3,gl,w:390,h:844});
  play(60,12);
  assert.equal(pixels.active,1.15);
  assert.ok(Math.abs(sizes.at(-1)-1.5525)<1e-6);
  globalThis.innerWidth=1024;globalThis.innerHeight=1366;pixels.fit();
  assert.equal(pixels.active,1);
  play(60,12);
  assert.ok(sizes.at(-1)**2*1024*1366<=1160000);
});
test('Manual levels and fixed captures never start a GPU timer',t=>{
  const gl=meter();
  screen(t,{automatic:false,gl}).play(60,14);
  screen(t,{automatic:true,query:'dpr=1',gl}).play(60,14);
  assert.equal(gl.calls,0);
});
