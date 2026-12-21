import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Worker as NodeWorker} from 'node:worker_threads';
import {DataTexture} from 'three';
import {storeLights} from '../src/campus/static-grid.js';
import {bakeLightPixels} from '../src/campus/light-bake.js';
import {prepareLightPixels} from '../src/campus/light-bake-job.js';

// Recorded before extracting the scalar lamp bake. Includes angled opposing
// floodlights, a broken wall, overlapping pools and two world boundaries.
const expected='2c21ccbe7fc6be48ed4fbc8ed481fea3c27cb249ab3b9ec1c787592190616fba';
const digest=d=>createHash('sha256').update(d).digest('hex');
function sample(){
  const N=128,MIN=[-58.25,-71.25],land=new Uint8Array(N*N);
  const beam={x:.96,z:.28,throw:30,width:25.4,depth:24};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    if((x>=57&&x<63&&y<77&&y!==54)||(x>84&&y>101))land[y*N+x]=1;
    else if((x+y)%17===0)land[y*N+x]=3;
  }
  const lights=[
    {at:[-21.73,8.38,-26.16],colour:[.794,.931,1],reach:74,power:1.621,beam},
    {at:[41.57,8.38,4.12],colour:[.794,.931,1],reach:74,power:1.621,beam:{...beam,x:-.96,z:-.28}},
    {at:[-57.75,1.25,-70.75],colour:[1,.7,.53],bare:false},
    {at:[-61,3.5,37.65],colour:[.19,.77,1],reach:7,top:5.1},
    {at:[53.92,2.12,-3.45],colour:[1,.86,.62],power:.7,reach:9,top:5},
    {at:[53.9,2.13,-3.4],colour:[.98,.76,.52],power:.63,reach:9,top:8},
    {at:[69.25,37,56.25],colour:[1,.77,.4],reach:19,power:.25,top:40},
    {at:[6,2.5,17.6],colour:[.84,1,.94],reach:18,power:0},
  ];
  return {N,MIN,land,built:1,lights};
}

function useWorker(t,worker){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'Worker');
  Object.defineProperty(globalThis,'Worker',{value:worker,configurable:true});
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'Worker',previous);
    else delete globalThis.Worker;
  });
}

test('Lamp bake preserves the original RGBA including obstruction and height',async t=>{
  useWorker(t,undefined);
  const input=sample(),pixels=bakeLightPixels(input);
  assert.equal(digest(pixels),expected);
  assert.deepEqual(await prepareLightPixels(input),pixels);
  const clear=bakeLightPixels({...input,land:new Uint8Array(input.land.length)});
  assert.notEqual(digest(clear),expected);
  assert.equal(pixels.at(-1),255,'a light above 32 m saturates alpha');
});

test('Module worker transfers the result, retains campus land and supports a second texture upload',async t=>{
  // Add only the browser message API to a Node thread. Run the real worker.
  const adapter=new URL('data:text/javascript,'+encodeURIComponent(`
    import {parentPort,workerData} from 'node:worker_threads';
    globalThis.self={postMessage:(bytes,transfer)=>parentPort.postMessage(bytes,transfer)};
    await import(workerData);
    parentPort.on('message',data=>self.onmessage({data}));
  `));
  let transferred=false,received,stopped;
  useWorker(t,class{
    constructor(url){
      this.worker=new NodeWorker(adapter,{workerData:url.href});
      this.worker.on('message',data=>{received=data;this.onmessage?.({data});});
      this.worker.on('error',err=>this.onerror?.(err));
    }
    postMessage(input,transfer){
      this.worker.postMessage(input,transfer);
      transferred=input.land.byteLength===0;
    }
    terminate(){stopped=this.worker.terminate();}
  });
  const input=sample(),original=input.land.slice();
  const data=await prepareLightPixels(input);
  assert.ok(stopped);
  await stopped;
  assert.equal(data,received,'worker failure would have returned the serial buffer');
  assert.ok(transferred);
  assert.deepEqual(input.land,original);
  assert.equal(digest(data),expected);
  const texture=storeLights(new DataTexture(data,input.N,input.N));
  texture.onUpdate(texture);
  data.fill(0);
  assert.equal(digest(texture.image.data),expected);
});

test('Serial mode, startup errors and bad worker replies fall back to exact pixels',async t=>{
  let mode,starts=0,stops=0;
  useWorker(t,class{
    constructor(){
      starts++;
      if(mode==='construction')throw Error('Worker unavailable');
    }
    postMessage(){
      if(mode==='transfer')throw Error('Transfer refused');
      if(mode==='length')this.onmessage({data:new Uint8Array(5)});
      if(mode==='type')this.onmessage({data:new Uint16Array(128**2*4)});
      if(mode==='error')this.onerror({});
      if(mode==='messageerror')this.onmessageerror({});
    }
    terminate(){stops++;}
  });
  const input=sample();
  assert.equal(digest(await prepareLightPixels(input,true)),expected);
  assert.equal(starts,0);
  for(mode of ['construction','transfer','length','type','error','messageerror']){
    assert.equal(digest(await prepareLightPixels(input)),expected,mode);
  }
  assert.equal(starts,6);
  assert.equal(stops,5);
});
