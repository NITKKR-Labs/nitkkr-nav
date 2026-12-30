// Optional local sound. Load samples and the original score on gesture.
import {createContacts} from './contact-sound.js';
import {createScore} from './score.js';
import {createPitchBus} from './pitch-sound.js';
import {fanLevel,windLevels} from './breeze.js';
import {get,set,clamp} from '../ui/common.js';

export function createSound(){
  let ctx,out,bed,rain,air,rustle,hum,buff,pitch,volume=clamp(+get('level',.62),0,1);
  let enabled=!!get('audio',false);
  let score,impacts,music=!!get('music',true);
  const steps=[];
  let last=0,chirp=0,peal=null,ducked=false;
  const rand=(a,b)=>a+(b-a)*Math.random();
  function tone(from,to,sec,amp,when=0,pan=0,wave='sine'){
    if(!out||!enabled||document.hidden)return;
    const t=ctx.currentTime+when;
    const osc=ctx.createOscillator(),g=ctx.createGain();
    osc.type=wave;
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(to,t+sec);
    g.gain.setValueAtTime(.00001,t);
    g.gain.exponentialRampToValueAtTime(amp,t+Math.min(.018,sec*.25));
    g.gain.exponentialRampToValueAtTime(.00001,t+sec);
    osc.connect(g);
    if(ctx.createStereoPanner&&pan){
      const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(out);
    }else g.connect(out);
    osc.start(t);osc.stop(t+sec+.01);
  }
  function layer(type,freq,q){
    const filter=ctx.createBiquadFilter(),g=ctx.createGain(),src=ctx.createBufferSource();
    filter.type=type;filter.frequency.value=freq;filter.Q.value=q;
    g.gain.value=0;src.buffer=buff;src.loop=true;
    src.connect(filter).connect(g).connect(bed);src.start(0,rand(0,5));return g;
  }
  function fresh(){
    const AC=window.AudioContext||window.webkitAudioContext;
    ctx=new AC({latencyHint:'interactive'});
    out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);
    bed=ctx.createGain();bed.connect(out);
    pitch=createPitchBus(ctx,out);
    score=createScore(ctx,out);
    buff=ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate);
    for(let i=0;i<2;i++){
      const data=buff.getChannelData(i);
      for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1;
    }
    impacts=createContacts(ctx,out,buff,steps,tone,pitch);
    air=layer('lowpass',230,.35);
    rustle=layer('bandpass',920,.78);
    rain=layer('bandpass',2900,.52);
    hum=layer('bandpass',97,4);
    for(let i=1;i<=5;i++)fetch('./audio/footstepOnGrass'+i+'Medium.ogg')
      .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>steps.push(b)).catch(()=>{});
  }
  function volumeTo(){
    if(!enabled||document.hidden)stopThunder();
    const now=ctx?.currentTime;
    if(!out)return;
    out.gain.cancelScheduledValues(now);
    out.gain.setTargetAtTime(enabled&&!document.hidden?volume*(ducked?.48:1):0,now,ducked?.04:.12);
  }
  function resume(){
    if(!enabled)return;
    try{
      if(!ctx)fresh();
      if(ctx.state!=='running')ctx.resume()?.catch?.(()=>{});
      score.enable(music);
      volumeTo();
    }catch{enabled=false;}
  }
  function toggle(){
    enabled=!enabled;
    if(enabled){resume();tap();}
    else {volumeTo();score?.enable(false);}
    set('audio',enabled);
  }
  function tap(){tone(820,730,.077,.027);}
  function cue(kind,strength=1,pan=0,delay=0){
    if(!out||!enabled||document.hidden||ctx.state!=='running')return;
    if(pitch(kind,strength,pan,delay))return;
    if(kind==='pitch')tone(212,77,.093,.128);
    if(kind==='bat'){
      // Two resonances of the willow and a short, higher leather impact.
      tone(293,245,.147,.17);
      tone(806,619,.093,.075+.05*strength,.002,-.12,'triangle');
      tone(2840,1290,.054,.092,.004,.12);
    }
    if(kind==='wicket')for(let i=0;i<4;i++){
      tone(968+i*148,658,.087,.122,.052*i,i%2?.43:-.36,'triangle');
      tone(403,249,.109,.075,.057*i);
    }
    if(kind==='boundary')for(let n=0;n<2;n++)tone(861+n*274,976+n*288,.224,.036,.087*n);
    if(kind==='enter'){tone(220,218,.12,.06);tone(540,490,.089,.034,.098);}
    if(kind==='stamp'){tone(490,494,.36,.05);tone(740,734,.58,.057,.085);}
    if(kind==='photo'){tone(1160,150,.064,.08);tone(700,185,.07,.065,.102);}
    if(kind==='bounce')tone(182,81,.131,.096);
    if(kind==='score')for(let i=0;i<3;i++)tone(440*2**(i*.3),440*2**(i*.3),.38,.049,.095*i);
  }
  function contact(...args){
    if(enabled&&!document.hidden&&ctx?.state==='running')impacts?.contact(...args);
  }
  function reward(...args){
    if(enabled&&!document.hidden&&ctx?.state==='running')impacts?.reward(...args);
  }
  function stopThunder(){
    if(!peal)return;
    const now=ctx.currentTime;
    peal.gain.setTargetAtTime(0,now,.031);
    peal=null;
  }
  // The weather clock waits for the sound to arrive. A short, brighter
  // crest gives way to a low rolling tail from the same direction.
  function thunder(power,pan,seconds){
    if(!enabled||!out||document.hidden||ctx?.state!=='running')return;
    stopThunder();
    const now=ctx.currentTime,far=clamp((seconds-1.95)/3.7,0,1);
    const master=ctx.createGain(),gain=clamp(power,0,1)*(1-.37*far);
    peal=master;
    master.gain.value=.86*gain;
    if(ctx.createStereoPanner){
      const p=ctx.createStereoPanner();
      p.pan.value=clamp(pan*1.26,-.81,.81);
      master.connect(p).connect(bed);
    }else master.connect(bed);
    for(let i=0;i<4;i++){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
      const start=now+(i?(.119+rand(.11,.32))*i:0);
      const duration=i?rand(1.35,2.72):.98+.67*far;
      filter.type=i?'bandpass':'lowpass';
      filter.Q.value=i?.85:.57;
      filter.frequency.setValueAtTime(i?rand(102,198):394-228*far,start);
      filter.frequency.exponentialRampToValueAtTime(i?41:61,start+duration);
      g.gain.setValueAtTime(0,start);
      g.gain.linearRampToValueAtTime(i?.48:.68,start+(i?.26:.047+.096*far));
      g.gain.exponentialRampToValueAtTime(.0001,start+duration);
      src.buffer=buff;src.loop=true;
      src.playbackRate.value=rand(.63,.91);
      src.connect(filter).connect(g).connect(master);
      src.start(start,rand(0,5));src.stop(start+duration+.02);
    }
  }
  function update(dt,data){
    const {weather,hour,room=false,quiet=false}=data;
    if(!out||ctx.state!=='running'||!enabled||document.hidden)return;
    const now=ctx.currentTime;
    if(now-last<.17)return;
    last=now;
    score.update(data);
    const raininess=data.rain??weather.rain??0,night=hour<5.9||hour>20.4;
    const openness=room?.18:1;
    bed.gain.setTargetAtTime(quiet?.42:1,now,.35);
    const levels=windLevels(room?0:data.localWind?.()??0,data.rustle,room);
    rain.gain.setTargetAtTime(raininess*(room?.023:.105),now,.41);
    air.gain.setTargetAtTime(levels.air,now,room?.095:.39);
    const brushing=room||quiet?0:(data.brush||0)*.014;
    rustle.gain.setTargetAtTime(levels.rustle+brushing,now,brushing>0?.052:room?.085:.19);
    hum.gain.setTargetAtTime(room?.047*fanLevel(data.fans,data.listener):0,now,.22);
    if(now>chirp&&weather.id!=='snow'&&raininess<.2){
      const pan=rand(-.93,.93);
      if(night){
        const f=rand(3170,3870);
        for(let i=0;i<7;i++)tone(f,f*.98,.046,.006*openness,.082*i,pan);
        chirp=now+rand(1.1,3);
      }else{
        const f=rand(1440,2330);
        tone(f,f*1.57,.118,.026*openness,0,pan);
        for(let i=0;i<3;i++)tone(f*1.37,f*(1.1-i*.075),.17,.019*openness,.112+i*.118,pan);
        chirp=now+(hour<9?rand(1.1,3.8):rand(3.2,9.4));
      }
    }
  }
  document.addEventListener('visibilitychange',volumeTo);
  return {resume,toggle,tap,cue,contact,reward,thunder,stopThunder,update,
    duck(on){if(ducked!==on){ducked=on;volumeTo();}},
    setMusic(on){music=!!on;set('music',music);score?.enable(enabled&&music);},
    get music(){return music;},get score(){return score?.state;},
    accent(strength){score?.accent(strength);},
    get bus(){return enabled&&bed&&ctx?.state==='running'&&!document.hidden?bed:null;},
    get enabled(){return enabled;},get volume(){return volume;},
    level(v){volume=clamp(v,0,1);set('level',volume);volumeTo();}};
}
