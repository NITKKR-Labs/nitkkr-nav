// Loaded only when someone chooses Join voice. No network connections,
// recording or microphone prompts on page load or room entry.
import {VOICE_MS,VOICE_RATE,VOICE_SAMPLES} from './voice-wire.js';
import {packIMA,unpackIMA} from './voice-ima.js';

const duration=VOICE_MS*1000; // WebCodecs uses microseconds
const encodeConfig={codec:'opus',sampleRate:VOICE_RATE,numberOfChannels:1,bitrate:24000,
  opus:{frameDuration:duration,application:'voip',signal:'voice',complexity:5}};
const decodeConfig={codec:'opus',sampleRate:48000,numberOfChannels:1};

async function nativeOpus(){
  try{
    const [encoder,decoder]=await Promise.all([
      AudioEncoder.isConfigSupported(encodeConfig),AudioDecoder.isConfigSupported(decodeConfig),
    ]);
    return decoder.supported && encoder.supported && encoder.config?.opus?.frameDuration===duration;
  }catch{return false;}
}
const closeCodec=c=>{if(c&&c.state!=='closed')c.close();};

// One encoder per microphone. A mixed room switches to the portable
// format once at the sender instead of encoding a second stream.
function capture(ctx,stream,useOpus,emit,fail,portable){
  const source=ctx.createMediaStreamSource(stream);
  const high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter();
  high.type='highpass';high.frequency.value=78;high.Q.value=-3;
  low.type='lowpass';low.frequency.value=Math.min(9800,ctx.sampleRate*.46);low.Q.value=-3;
  const node=new AudioWorkletNode(ctx,'room-microphone',{numberOfOutputs:0,
    channelCount:1,channelCountMode:'explicit',processorOptions:{rate:VOICE_RATE,size:VOICE_SAMPLES}});
  let time=0,encoder=null,stopped=false;
  const drop=()=>{const old=encoder;encoder=null;closeCodec(old);};
  const fallback=()=>{drop();if(!stopped)portable();};
  const send=(codec,bytes)=>emit(codec,btoa(String.fromCharCode(...bytes)));
  function create(){
    const instance=new AudioEncoder({
      output:chunk=>{
        if(instance!==encoder || stopped || !useOpus())return;
        if(chunk.byteLength>720 || chunk.duration!==duration)return fallback();
        const bytes=new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        send('opus',bytes);
      },
      error:()=>{if(instance===encoder)fallback();},
    });
    encoder=instance;
    encoder.configure(encodeConfig);
  }
  node.port.onmessage=({data:{at,samples}})=>{
    if(stopped || ctx.currentTime-at>.18 || ctx.state!=='running')return;
    if(useOpus()){
      try{
        if(!encoder)create();
        if(encoder.encodeQueueSize>2)return;
        const data=new AudioData({format:'f32-planar',sampleRate:VOICE_RATE,numberOfChannels:1,
          numberOfFrames:VOICE_SAMPLES,timestamp:time,data:samples});
        time+=duration;
        try{encoder.encode(data);}finally{data.close();}
        return;
      }catch{fallback();}
    }
    if(encoder)drop();
    send('ima',packIMA(samples));
  };
  node.onprocessorerror=fail;
  source.connect(high).connect(low).connect(node);
  return ()=>{
    stopped=true;drop();
    node.onprocessorerror=null;node.port.onmessage=null;node.port.postMessage('stop');node.port.close();
    source.disconnect();high.disconnect();low.disconnect();node.disconnect();
  };
}

// Schedule against the audio clock, independent of the game's frame rate.
// A small lead covers jitter. Discard a backlog instead of replaying stale
// speech after a suspended tab, shader compilation or a network stall.
function speaker(ctx,out,heard,portable){
  const playing=new Set();
  let decoder=null,time=0,next=0,closed=false,number=-1;
  function clear(){
    for(const source of playing){source.stop();source.disconnect();}
    playing.clear();next=0;
  }
  function play(pcm,rate){
    if(closed || ctx.state!=='running' || pcm.length!==rate*VOICE_MS/1000)return;
    const now=ctx.currentTime;
    if(next>now+.205)clear();
    if(next<now+.004)next=now+.068;
    const buffer=ctx.createBuffer(1,pcm.length,rate);
    buffer.copyToChannel(pcm,0);
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.connect(out);
    playing.add(source);
    source.onended=()=>{playing.delete(source);source.disconnect();};
    source.start(next);
    next+=buffer.duration;
    heard();
  }
  function reset(){
    const old=decoder;decoder=null;closeCodec(old);
  }
  const fallback=()=>{reset();if(!closed)portable();};
  function create(){
    const instance=new AudioDecoder({
      output:frame=>{
        try{
          if(instance!==decoder || frame.numberOfChannels!==1 || frame.numberOfFrames!==2880 || frame.sampleRate!==48000)return;
          const pcm=new Float32Array(frame.numberOfFrames);
          frame.copyTo(pcm,{planeIndex:0,format:'f32-planar'});
          play(pcm,frame.sampleRate);
        }catch{fallback();}finally{frame.close();}
      },
      error:()=>{if(instance===decoder)fallback();},
    });
    decoder=instance;
    instance.configure(decodeConfig);
  }
  function receive({n,codec,data}){
    if(closed||ctx.state!=='running')return;
    const bytes=Uint8Array.from(atob(data),s=>s.charCodeAt(0));
    if(n!==((number+1)&65535))reset();
    number=n;
    if(codec==='ima'){
      if(decoder)reset();
      const pcm=unpackIMA(bytes);
      if(pcm)play(pcm,VOICE_RATE);
    }else{
      try{
        if(!decoder)create();
        if(decoder.decodeQueueSize>2)return;
        decoder.decode(new EncodedAudioChunk({type:'key',timestamp:time,duration,data:bytes}));
        time+=duration;
      }catch{fallback();}
    }
  }
  return {receive,stop(){closed=true;clear();reset();}};
}

export async function createVoiceAudio(ctx,{heard,portable}){
  const opus=await nativeOpus();
  const output=ctx.createDynamicsCompressor();
  output.threshold.value=-14;output.ratio.value=6;output.knee.value=10;
  output.attack.value=.006;output.release.value=.17;
  const level=ctx.createGain();
  level.gain.value=.94;
  output.connect(level).connect(ctx.destination);
  const listeners=new Map();
  let worklet;
  function forget(id){
    listeners.get(id)?.stop();listeners.delete(id);
  }
  return {
    opus,
    prepare(){
      if(!worklet)worklet=ctx.audioWorklet.addModule(new URL('./voice-processor.js',import.meta.url))
        .catch(e=>{worklet=null;throw e;});
      return worklet;
    },
    capture:(stream,useOpus,emit,fail)=>capture(ctx,stream,useOpus,emit,fail,portable),
    receive(id,frame){
      let channel=listeners.get(id);
      if(!channel){
        channel=speaker(ctx,output,()=>heard(id),portable);
        listeners.set(id,channel);
      }
      channel.receive(frame);
    },
    forget,
    dispose(){
      for(const id of listeners.keys())forget(id);
      level.disconnect();output.disconnect();
    },
  };
}
