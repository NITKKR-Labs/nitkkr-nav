import {speechOf,voiceMode} from './voice-wire.js';

const release=stream=>{for(const track of stream?.getTracks()??[]){track.onended=null;track.stop();}};
const openAudio=async(ctx,events)=>(await import('./voice-audio.js')).createVoiceAudio(ctx,events);
const micError=e=>({
  NotAllowedError:'Mic blocked. Allow microphone access in site settings.',
  NotFoundError:'No microphone found. You can still listen.',
  NotReadableError:'Microphone unavailable. Check if another app is using it.',
  SecurityError:'This browser blocked microphone access.',
})[e?.name]||'Could not start the mic. You can still listen.';

// Listening and speaking are separate, explicit choices per connection.
// Nothing in local storage, a link, or a reconnect can enable either.
export function createVoice({state,send,canShare,change,loadAudio=openAudio}){
  const members=new Map(),muted=new Set(),speaking=new Map();
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
  let supported=false,channel=null,mic=null,issue='',n=0,activity=()=>{};
  const enabled=()=>supported && state.status==='online' && canShare();
  const visible=()=>!globalThis.document?.hidden;
  const canTalk=()=>!!(globalThis.navigator?.mediaDevices?.getUserMedia && channel?.ctx.audioWorklet);
  const mode=()=>mic?.stop?'talk':channel?.audio?'listen':'off';
  const announce=()=>send({type:'voice',mode:mode(),opus:!!channel?.opus},true);
  const inRoom=id=>state.peers.some(p=>p.id===id);
  function quiet(id){
    if(!speaking.has(id))return;
    clearTimeout(speaking.get(id));speaking.delete(id);activity();
  }
  function heard(id){
    const first=!speaking.has(id);
    clearTimeout(speaking.get(id));
    speaking.set(id,setTimeout(()=>quiet(id),310));
    if(first)activity();
  }
  function forget(id){
    channel?.audio?.forget(id);
    quiet(id);
  }
  function presence(p){
    const info=voiceMode(p);
    if(!info||!inRoom(p.id))return;
    if(info.mode!=='talk')forget(p.id);
    if(info.mode==='off')members.delete(p.id);
    else members.set(p.id,info);
  }
  function leavePeer(id){
    members.delete(id);muted.delete(id);forget(id);
  }
  function silence(){
    const old=mic;
    if(!old)return;
    mic=null;
    release(old.stream);
    old.stop?.();
    quiet(state.id);
  }
  function mute(message=''){
    const live=!!mic?.stop;
    silence();
    if(live)announce();
    issue=message;
    change();
  }
  function hide(){
    if(visible())return;
    if(mic)mute();
    for(const id of members.keys())forget(id);
  }
  function close(report=true){
    const old=channel;
    channel=null;issue='';
    silence();
    if(!old)return;
    document.removeEventListener('visibilitychange',hide);
    old.ctx.onstatechange=null;
    old.audio?.dispose();
    old.ctx.close().catch(()=>{});
    for(const id of speaking.keys())quiet(id);
    if(report&&old.audio)announce();
  }
  function reset(roster){
    close(false);
    members.clear();muted.clear();n=0;
    supported=Array.isArray(roster);
    if(supported)for(const member of roster)presence(member);
  }
  function interrupted(owner){
    if(channel!==owner)return;
    close();
    issue='Voice interrupted. Join voice again to reconnect.';
    change();
  }
  async function join(){
    if(channel||!enabled()||!visible()||!globalThis.isSecureContext||!Context)return;
    let owner;
    issue='';
    try{
      const ctx=new Context({latencyHint:'interactive'});
      owner=channel={ctx,audio:null,opus:false};
      change();
      const [audio]=await Promise.all([loadAudio(ctx,{
        heard,
        portable:()=>{
          if(channel!==owner || !owner.opus)return;
          owner.opus=false;announce();
        },
      }),ctx.resume()]);
      if(channel!==owner){audio.dispose();return;}
      if(!enabled()||!visible()||ctx.state!=='running')return interrupted(owner);
      owner.audio=audio;owner.opus=audio.opus;
      if(!announce())return interrupted(owner);
      ctx.onstatechange=()=>{if(ctx.state!=='running')interrupted(owner);};
      document.addEventListener('visibilitychange',hide);
    }catch{
      if(owner&&channel!==owner)return;
      close();issue='Could not start voice. Check audio access and try again.';
    }
    change();
  }
  async function unmute(){
    if(mic||!channel?.audio||!canTalk()||!enabled()||!visible())return;
    const owner=channel,request=mic={};
    issue='';change();
    try{
      const stream=await navigator.mediaDevices.getUserMedia({
        audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false,
      });
      if(mic!==request){release(stream);return;}
      request.stream=stream;
      const track=stream.getAudioTracks()[0];
      const ended=()=>{if(mic===request)mute('Mic disconnected. You can still listen.');};
      track.onended=ended;
      await owner.audio.prepare();
      if(mic!==request)return;
      if(!visible()||!enabled()||track.readyState!=='live')return mute();
      const opus=()=>{
        if(!owner.opus)return false;
        for(const peer of members.values())if(!peer.opus)return false;
        return true;
      };
      request.stop=owner.audio.capture(stream,opus,(codec,data)=>{
        if(mic!==request || !visible() || !enabled())return;
        heard(state.id);
        if(members.size)send({type:'speech',n:n++&65535,codec,data});
      },ended);
      if(!announce())return interrupted(owner);
      change();
    }catch(e){if(mic===request)mute(micError(e));}
  }
  function receive(p){
    if(!channel?.audio || !visible() || !enabled() || muted.has(p.id) || members.get(p.id)?.mode!=='talk')return;
    const frame=speechOf(p);
    if(!frame || (frame.codec==='opus'&&!channel.opus))return;
    channel.audio.receive(p.id,frame);
  }
  function block(id){
    if(!channel?.audio || !members.has(id))return;
    if(muted.has(id))muted.delete(id);
    else {muted.add(id);forget(id);}
    change();
  }
  return {
    reset,presence,receive,leavePeer,
    join,leave(){close();change();},
    toggleMic(){return mic?mute():unmute();},mute,block,
    get available(){return supported && !!Context && !!globalThis.isSecureContext;},
    get joined(){return !!channel?.audio;},get joining(){return !!channel&&!channel.audio;},
    get mode(){return mode();},get pending(){return !!mic&&!mic.stop;},
    get canTalk(){return canTalk();},get issue(){return issue;},
    get count(){return members.size+(channel?.audio?1:0);},
    peer:id=>members.get(id)?.mode??'off',blocked:id=>muted.has(id),
    speaking:id=>speaking.has(id),watch(fn){activity=fn;},
  };
}
