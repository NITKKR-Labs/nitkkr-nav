// Small local one-shots on the same mute, visibility and volume bus as
// the campus ambience. Generate a sound only when it can first be heard.
import {TAU,clamp,smooth,seed,wrap} from './math.js';

const seconds={pad:.092,inhale:.244,train:.91,keow:.63};
export function synth(kind,sampleRate){
  const duration=seconds[kind];
  const audio=new Float32Array(Math.ceil(duration*sampleRate));
  const rand=seed(6630821);
  let low=0,high=0,phase=0;
  const corner=kind==='train'?2170:kind==='pad'?740:1130;
  const k=1-Math.exp(-TAU*corner/sampleRate),b=1-Math.exp(-TAU*corner*.29/sampleRate);
  for(let i=0;i<audio.length;i++){
    const t=i/sampleRate,x=t/duration;
    const white=2*rand()-1;
    high+=k*(white-high);low+=b*(white-low);
    const body=high-low;
    if(kind==='pad'){
      audio[i]=smooth(0,.042,x)*(1-x)**3*(body*1.11+.28*low);
    }else if(kind==='inhale'){
      audio[i]=body*.7*smooth(0,.26,x)*(1-smooth(.27,1,x));
    }else if(kind==='train'){
      // A faint rattling of vanes. The low-frequency modulation is
      // applied to filtered noise, not a bass tone.
      const shake=.36+.66*Math.max(0,Math.sin(TAU*25.6*t))**1.56;
      audio[i]=body*.52*shake*smooth(0,.24,x)*(1-smooth(.66,1,x));
    }else{
      const contour=694+181*smooth(.04,.26,x)-199*smooth(.43,.98,x)+9*Math.sin(44*t);
      phase+=TAU*(contour+8*white)/sampleRate;
      let y=.46*Math.sin(phase)+.193*Math.sin(2*phase+.15)+.107*Math.sin(3*phase-.32);
      y+=.035*Math.sin(5*phase)+.107*body;
      audio[i]=y*smooth(0,.094,x)*(1-smooth(.51,.991,x));
    }
  }
  return audio;
}

export function nearbySounds(){
  const cache=new Map(),events={pad:0,inhale:0,train:0,keow:0};
  let active=null;
  function play(bus,kind,pan,gain,rate=1){
    const context=bus.context;
    if(context!==active){cache.clear();active=context;}
    if(!cache.has(kind)){
      const samples=synth(kind,context.sampleRate);
      const buffer=context.createBuffer(1,samples.length,context.sampleRate);
      buffer.getChannelData(0).set(samples);
      cache.set(kind,buffer);
    }
    const source=context.createBufferSource(),level=context.createGain();
    source.buffer=cache.get(kind);
    source.playbackRate.value=rate;
    level.gain.value=gain;
    source.connect(level);
    if(context.createStereoPanner){
      const spatial=context.createStereoPanner();
      spatial.pan.value=pan;
      level.connect(spatial).connect(bus);
    }else level.connect(bus);
    source.start();events[kind]++;
  }
  function listen(s,camera,bus){
    if(!bus)return;
    const dx=s.x-camera.position.x,dz=s.z-camera.position.z;
    const d=Math.hypot(dx,dz,camera.position.y-s.y-.44);
    if(d>(s.bird?21:4.9))return;
    const now=s.time;
    const basis=camera.matrixWorld.elements;
    const pan=clamp((dx*basis[0]+dz*basis[2])/Math.max(d,.42),-.97,.97);
    if(s.bird){
      if(s.call>.106&&now>(s.calledAt??-30)+18){
        play(bus,'keow',pan,.034*(1-smooth(2,21,d)),.98+.02*s.energy);
        s.calledAt=now;
      }
      if(s.display>.86&&now>(s.shakenAt??-12)+4.1&&d<9){
        play(bus,'train',pan,.087*(1-smooth(2,9,d)));
        s.shakenAt=now;
      }
    }else{
      const gain=1-smooth(.76,4.9,d);
      if(s.sniff>.37&&now>(s.sniffedAt??-9)+5.6){
        play(bus,'inhale',pan,gain*.056,.86+.215*s.energy);
        s.sniffedAt=now;
      }
      const reachesGround=wrap((s.phase+.26)*2);
      if(s.walk>.58&&reachesGround<(s.lastPaw??0)&&now>(s.padAt??-9)+.158){
        const tile=s.y>.01;
        play(bus,'pad',pan,gain*(tile?.039:.022),(tile?1:.77)+.099*Math.sin(now*6.1));
        s.padAt=now;
      }
      s.lastPaw=reachesGround;
    }
  }
  return {listen,events};
}
