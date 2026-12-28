// Promenade is an original 96 BPM performance. Its four arrangements all
// start on the same harmony. Hold transport time across every change so a
// player can coast out of a sprint halfway through a bar without a reset.
export const BEAT=60/96, LOOP=BEAT*32;
const clamp=x=>Math.min(1,Math.max(0,x));

export function intensity({speed=0,game,combo=0,cycle=0,quiet=false,fly=false}){
  if(quiet||fly)return 0;
  const moving=clamp(Math.max(speed/7,cycle/10));
  const playing=game?.id&&game.phase!=='ready'&&game.phase!=='result';
  const sport=playing?game.id==='pool'?.18:game.id==='circuit'?.4:.56:0;
  return clamp(Math.max(sport,.61*moving)+.32*clamp(combo/5)+.11*moving);
}
export function nextPart(index,energy){
  const gates=[.12,.50,.81];
  while(index<3&&energy>gates[index]+.045)index++;
  while(index>0&&energy<gates[index-1]-.055)index--;
  return index;
}

export function createScore(ctx,out,load=url=>fetch(url)){
  let input,volume,lowpass,asset,decoded=false,attempted=false,last=0,energy=0;
  let slot=-1,live=null,origin=0,earliest=0,rush=0,active=false;
  function cue(to){
    const now=ctx.currentTime;
    if(live&&now<earliest)return;
    const first=!live;
    if(first)origin=now+.025;
    const at=first?origin:origin+Math.ceil((now+.035-origin)/BEAT)*BEAT;
    const offset=(at-origin)%LOOP;
    const node=ctx.createBufferSource(),gain=ctx.createGain();
    node.buffer=asset;
    node.loop=true;
    node.loopStart=to*LOOP;
    node.loopEnd=(to+1)*LOOP;
    const fade=first?.78:BEAT*1.5;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(1,at+fade);
    node.connect(gain).connect(input);
    node.onended=()=>{node.disconnect();gain.disconnect();};
    node.start(at,node.loopStart+offset);
    if(live){
      live.gain.gain.setValueAtTime(1,at);
      live.gain.gain.linearRampToValueAtTime(0,at+fade);
      live.node.stop(at+fade+.01);
    }
    live={node,gain};slot=to;
    earliest=at+fade+BEAT*.5;
  }
  function init(){
    if(attempted)return;
    attempted=true;
    input=ctx.createGain();
    lowpass=ctx.createBiquadFilter();
    lowpass.type='lowpass';lowpass.Q.value=.38;lowpass.frequency.value=5300;
    volume=ctx.createGain();volume.gain.value=0;
    input.connect(lowpass).connect(volume).connect(out);
    // Defer the only music request and decode until both switches are on.
    load('./audio/promenade.mp3').then(response=>{
      if(!response.ok)throw Error('Music unavailable');
      return response.arrayBuffer();
    }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
      if(buffer.duration<4*LOOP-.045)return;
      // De-click on the decoded sample grid, independent of device rate.
      const n=Math.round(.006*buffer.sampleRate);
      for(let c=0;c<buffer.numberOfChannels;c++){
        const data=buffer.getChannelData(c);
        for(let part=1;part<4;part++){
          const at=Math.round(LOOP*part*buffer.sampleRate);
          for(let j=0;j<n;j++){
            const gain=.5-.5*Math.cos(Math.PI*j/n);
            data[at+j]*=gain;data[at-1-j]*=gain;
          }
        }
      }
      asset=buffer;decoded=true;
      if(active)cue(nextPart(0,energy));
    }).catch(()=>{}); // Ambient and event sounds remain independent offline.
  }
  function enable(on){
    if(on===active)return;
    active=on;
    if(on){init();if(decoded&&!live)cue(nextPart(0,energy));}
    else if(volume){
      const now=ctx.currentTime;
      volume.gain.cancelScheduledValues(now);
      volume.gain.setTargetAtTime(0,now,.042);
      if(live){live.node.stop(now+.32);live=null;slot=-1;}
    }
  }
  function update(data){
    if(!active)return;
    const t=ctx.currentTime,dt=Math.min(.65,Math.max(0,t-last));last=t;
    const aim=clamp(intensity(data)+rush);
    energy+=(aim-energy)*(1-Math.exp(-dt*(aim>energy?1.8:.63)));
    rush*=Math.exp(-dt*.77);
    const want=nextPart(Math.max(0,slot),energy);
    if(decoded&&want!==slot)cue(want);
    lowpass.frequency.setTargetAtTime(data.quiet?2200:data.room?4900:6300+energy*7100,t,.31);
    volume.gain.setTargetAtTime((data.quiet?.118:.53+.123*energy)*(data.room?.72:1),t,.19);
  }
  return {enable,update,accent(v){rush=Math.max(rush,.27*clamp(v));},
    get state(){return {decoded,active,part:slot,energy};}};
}
