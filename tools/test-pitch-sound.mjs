import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {fieldClip,pitchSounds,locateSound,createPitchBus} from '../src/experience/pitch-sound.js';

test('field sounds have different waveforms, no clipping, no hard seams and a small shared budget',()=>{
  let total=0;
  for(const kind of pitchSounds){
    const samples=fieldClip(kind);total+=samples.byteLength;
    assert.deepEqual(samples,fieldClip(kind));
    assert.ok(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<.65));
    const rms=Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length);
    assert.ok(rms>.02&&rms<.075);
    assert.ok(Math.abs(samples[0])<1e-5&&Math.abs(samples.at(-1))<.003);
    assert.ok(Math.abs(samples.reduce((a,b)=>a+b,0)/samples.length)<.002);
  }
  assert.ok(total<300000);
});

test('field sounds follow the camera, distance and acoustic travel time',()=>{
  const c=new PerspectiveCamera(),p={x:4,y:0,z:-3};
  c.updateMatrixWorld();
  const a=locateSound(c,p);
  assert.ok(a.pan>.6);assert.equal(a.delay,5/343);
  assert.ok(a.gain>locateSound(c,{x:8,y:0,z:-6}).gain);
  assert.equal(locateSound(c,{x:45,y:0,z:0}),null);
  assert.equal(locateSound(c,{x:0,y:0,z:NaN}),null);
  assert.equal(locateSound(c,c.position).pan,0);
  c.rotation.y=Math.PI;c.updateMatrixWorld();
  assert.ok(Math.abs(locateSound(c,p).pan+a.pan)<1e-7);
});

test('reuse a decoded clip between two impacts and position each one separately',()=>{
  let allocations=0;
  const starts=[],gains=[],stereo=[];
  const node=props=>({...props,connect:n=>n});
  const ctx={
    currentTime:13,
    createBuffer:(channels,n,rate)=>{allocations++;assert.equal(channels,1);assert.equal(rate,24000);
      return {getChannelData:()=>new Float32Array(n)};},
    createBufferSource:()=>node({playbackRate:{},start:at=>starts.push(at)}),
    createGain:()=>{const gain={};gains.push(gain);return node({gain});},
    createStereoPanner:()=>{const pan={};stereo.push(pan);return node({pan});},
  };
  const play=createPitchBus(ctx,{});
  assert.equal(play('unknown',1),false);
  assert.equal(allocations,0);
  play('kick',.36,-.63,.02);play('kick',.72,.46,.05);
  assert.equal(allocations,1);
  assert.deepEqual(starts,[13.02,13.05]);
  assert.deepEqual(stereo.map(n=>n.value),[-.63,.46]);
  assert.deepEqual(gains.map(n=>n.value),[.36,.72]);
});

