import {$,btn,esc,icon,setText,tool} from './common.js';
import './voice.css';

const micTitle=v=>v.pending?'Cancel mic request':v.mode==='talk'?'Mute microphone':'Unmute microphone';
const micIcon=v=>v.pending?'X':v.mode==='talk'?'Mic':'MicOff';

export function voiceCard(v,phone){
  if(!v.available){
    const note=isSecureContext?'Voice is unavailable here.':'Voice needs HTTPS or localhost.';
    return '<p class="caption-text">'+note+'</p>';
  }
  const live=v.mode==='talk';
  const hint=v.joined?(v.pending?'Waiting for permission':live?'Mic on':v.canTalk?'Mic off':'Listen only'):'Room only';
  const count=v.count?' · '+v.count+' in voice':'';
  const controls=v.joined?
    (v.canTalk?btn('voiceMic',v.pending?'Cancel':live?'Mute':'Unmute',micIcon(v),'ghost',
      'data-silent="1" aria-label="'+micTitle(v)+'"'):'')+
    tool('voiceLeave','PhoneOff','Leave voice','ghost','data-silent="1"'):
    v.joining?btn('voiceLeave','Cancel','X','ghost'):btn('voiceJoin','Join muted','','ghost');
  const detail=v.issue || (v.joined&&!v.pending&&v.canTalk?
    live?'Everyone in voice can hear you.':phone?'Tap the mic to speak to the room.':'Hold the key below Esc to talk while muted.':'');
  return '<section id="voice-card" aria-label="Voice chat" data-live="'+live+'">'+
    '<div class="voice-line"><i>'+icon(live?'AudioLines':'Headphones',19)+'</i>'+
    '<div><b>Voice chat</b><small>'+hint+count+'</small></div>'+controls+'</div>'+
    (detail?'<p role="status"'+(v.issue?' class="voice-error"':'')+'>'+esc(detail)+'</p>':'')+'</section>';
}

export function voiceGuest(v,p,mine){
  const mode=mine?v.mode:v.peer(p.id);
  if(mode==='off')return '';
  const muted=v.blocked(p.id),live=mode==='talk';
  const state=live?'Mic on':'Listening';
  const badge='<span class="voice-status" role="img" aria-label="'+state+'" title="'+state+'">'+icon(live?'Mic':'Headphones',15)+'</span>';
  if(mine||!v.joined)return badge;
  return tool('voiceMute/'+p.id,muted?'VolumeX':live?'Volume2':'Headphones',
    (muted?'Unmute ':'Mute ')+p.name+' for me','ghost voice-peer','data-muted="'+muted+'" data-silent="1"');
}

export function voiceHUD(social,app,notify){
  const v=social.voice;
  $('friends').insertAdjacentHTML('beforebegin',tool('voiceMic','MicOff','Unmute microphone','glass',
    'id="voice-mic" data-silent="1" hidden'));
  $('hud-top').insertAdjacentHTML('beforeend','<div id="voice-speaking" class="glass" hidden>'+icon('AudioLines',16)+'<span></span></div>');
  $('play').insertAdjacentHTML('beforeend',tool('voiceMic','Mic','Mute microphone','glass','id="voice-cut" data-silent="1" hidden'));
  const mic=$('voice-mic'),cut=$('voice-cut'),tag=$('voice-speaking');
  let speaker=null,others='';
  // A match can start or change kits in the middle of a sentence.
  function caption(){
    if(!speaker)return;
    const kit=social.pitch.shirt(speaker.id);
    const playing=document.body.matches('.playing-football,.passing');
    setText(tag.lastChild,(kit||(playing?'Room voice':speaker.name))+others);
  }
  function activity(){
    const s=social.getState(),self=v.speaking(s.id),peers=s.peers.filter(p=>v.speaking(p.id));
    mic.classList.toggle('speaking',self);
    $('voice-card')?.classList.toggle('speaking',self);
    for(const row of document.querySelectorAll('.guest[data-member]')){
      row.classList.toggle('speaking',v.speaking(row.dataset.member));
    }
    app.sound.duck(self||peers.length>0);
    tag.hidden=!peers.length;
    speaker=peers[0];
    others=peers.length>1?' +'+(peers.length-1):'';
    caption();
  }
  v.watch(activity);
  let previous='',notice='';
  function refresh(){
    if(notice!==v.issue){
      if(notice&&$('note').textContent===notice)$('note').classList.remove('on');
      notice=v.issue;
      if(notice&&app.panel!=='social')notify(notice);
    }
    if(!v.joined&&mic.hidden&&cut.hidden&&!$('voice-stop'))return;
    const live=v.mode==='talk';
    mic.hidden=!v.joined||!v.canTalk;
    cut.hidden=!live&&!v.pending;
    const title=micTitle(v);
    if(previous!==title){
      previous=title;
      mic.innerHTML=icon(micIcon(v),20);
      mic.dataset.live=live;
      for(const button of [mic,cut])button.setAttribute('aria-label',button.title=title);
    }
    // While menus, the map, or a replay hide the toolbar, a live mic
    // still has an immediately reachable stop button.
    const header=$('modal').querySelector('.sheet-top,.map-title');
    const stop=$('voice-stop');
    if(cut.hidden||app.panel==='social')stop?.remove();
    else if(header&&!stop)header.lastElementChild.insertAdjacentHTML('beforebegin',
      tool('voiceMic','Mic',title,'ghost','id="voice-stop" data-silent="1"'));
    else if(stop)stop.setAttribute('aria-label',stop.title=title);
    activity();
  }
  return {refresh,caption};
}
