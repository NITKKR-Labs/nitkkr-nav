import {$,get,set,btn,tool,jump,icon,esc,copy} from './common.js';
import {styleOf} from '../experience/art.js';
import {clockText,THEMES,WEATHER} from '../experience/seasons.js';
import qrcode from 'qrcode-generator';
import {voiceCard,voiceGuest} from './voice-ui.js';

const games={'first-touch':'First touch',cricket:'One over',swimming:'Two lengths',circuit:'Gym circuit',treadmill:'Pace setter',basketball:'Around the arc',football:'Penalty shootout',track:'Run the oval',tag:'Campus tag',tabletennis:'Table tennis'};
const localhost=['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
function link(code){
  const u=new URL(location.href);u.search='';u.hash='';
  u.searchParams.set('join',code);
  return u.href;
}
const spacer=t=>'<h4 class="caption">'+esc(t)+'</h4>';
export function makeRoomPanel(r,app){
  const {social,locate,climate,notify,directory}=r;
  let code=(r.params.get('join')||'').slice(0,16).toUpperCase();
  let name=get('display',''),qr=false;
  function matchHTML(){
    return '<section id="pitch-card" aria-label="Football"><div class="match-title">'+
      '<b>'+icon('Football',17)+'Football · 4v4</b><span id="match-capacity"></span></div>'+
      '<div id="match-board"><b class="blue">Blue</b><strong id="match-score"></strong><b class="amber">Amber</b>'+
      '<time id="match-clock"></time></div>'+
      '<p id="match-invite">Computer players fill open positions.</p>'+
      '<div class="match-buttons">'+btn('game/room-football','Start a match','Play','primary')+
      btn('game/touchline','Watch','Eye','ghost')+'</div></section>';
  }
  function tick(){
    const card=$('pitch-card');
    if(!card)return;
    const data=social.pitch.scoreboard(),active=!!data;
    const join=card.querySelector('[data-act="game/room-football"]'),watch=card.querySelector('[data-act="game/touchline"]');
    const mine=active&&data.mine>=0,full=active&&data.players===data.capacity;
    $('match-board').hidden=!active;
    $('match-invite').hidden=active;
    watch.hidden=!active||mine;
    join.hidden=full&&!mine;
    const label=mine?'Resume':active?'Join match':'Start a match';
    if(join.lastChild.textContent!==label)join.lastChild.textContent=label;
    const change=(id,text)=>{const el=$(id);if(el.textContent!==text)el.textContent=text;};
    change('match-capacity',active?data.players+' / '+data.capacity+' playing':'90 seconds');
    if(!active)return;
    const t=data.seconds;
    change('match-score',data.blue+' – '+data.amber);
    change('match-clock',Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
  }
  function scores(s){
    if(!s.results.length)return '';
    const names=new Map(s.peers.map(p=>[p.id,p.name]));
    names.set(s.id,s.name);
    const rows=Object.entries(games).map(([id,label])=>{
      const entries=s.results.filter(v=>v.game===id).sort((a,b)=>id==='track'?a.time-b.time:b.score-a.score);
      if(!entries.length)return '';
      return '<div class="leaders"><b>'+label+'</b>'+entries.map((v,i)=>'<div><i>'+(i+1)+'</i><span>'+esc(names.get(v.id)||'Player')+'</span><b>'+(id==='track'?Number(v.time).toFixed(1)+' s':Math.round(v.score))+'</b></div>').join('')+'</div>';
    }).join('');
    return rows?spacer('Room results')+rows:'';
  }
  function html(){
    const s=social.getState();
    if(locate.on||r.privateMode())return '<p class="copy">Stop GPS to join a room and return to your last position.</p>'+btn('gps','Stop GPS','LocateFixed','primary');
    if(s.status==='connecting'||s.status==='reconnecting'){
      return '<p class="copy">'+(s.status==='connecting'?'Joining':'Reconnecting to')+' '+esc(s.room||'a room')+'…</p>'+btn('disconnect','Cancel','X','ghost');
    }
    if(s.status!=='online'){
      return (s.error?'<div class="error" role="alert">'+esc(s.error)+'</div>':'')+
        '<form id="join-form" autocomplete="off"><label class="field">Display name'+
        '<input id="alias" name="name" autocomplete="nickname" maxlength="18" required placeholder="Choose a name" value="'+esc(name)+'"></label>'+
        '<label class="field">Room code <small>Optional</small><input id="code" name="code" maxlength="16" autocapitalize="characters" spellcheck="false" '+
        'placeholder="Blank creates a new room" value="'+esc(code)+'"></label>'+
        jump('panel/avatar','Avatar','UserRound')+
        '<button type="submit" class="btn primary full" id="join-now">'+icon('Users')+(code?'Join room':'Create room')+'</button></form>'+
        '<p class="caption-text">Anyone with the code can join (up to '+s.capacity+'). Your name, avatar and scores are shared. GPS stays off.</p>'+
        (localhost?'<p class="caption-text">To join locally, open another tab.</p>':'');
    }
    const invite=link(s.room);
    let matrix='';
    if(qr&&!localhost){
      try{
        const q=qrcode(0,'M');q.addData(invite);q.make();
        matrix='<div class="qr">'+q.createSvgTag({cellSize:4,margin:14,scalable:true})+'</div>';
      }catch{matrix='<p class="caption-text">Use the invite link.</p>';}
    }
    const member=(p,mine=false)=>{
      const realm=String(p.indoor||'').split('-')[0];
      const loc=realm?directory.byLabel.get(realm)?.name||'Indoors':'On campus';
      return '<div class="guest" data-member="'+esc(p.id)+'"><span class="avatar" style="--swatch:'+p.color+'">'+esc(p.name.substring(0,1).toUpperCase())+'</span>'+
        '<span><strong>'+esc(p.name)+(mine?' · You':'')+(s.hostId===p.id?' '+icon('Crown',14,'saffron'):'')+'</strong><small>'+esc(loc)+'</small></span>'+
        voiceGuest(social.voice,p,mine)+
        (mine?'':btn('follow/'+p.id,'Meet','Navigation','ghost'))+'</div>';
    };
    const offer=s.atmosphere;
    const label=offer?(offer.art?styleOf(offer.art).name+' · ':'')+THEMES.find(t=>t.id===offer.theme)?.name+' · '+WEATHER.find(w=>w.id===offer.weather)?.name+' · '+clockText(offer.hour)+(offer.date?' · '+offer.date:''):'';
    return '<div class="invitation"><div><div class="smallcaps">Room code</div><strong>'+esc(s.room)+'</strong></div>'+
      tool('copyCode','Copy','Copy room code','ghost')+(localhost?'':tool('qr','QrCode','Show invite QR code','ghost'))+'</div>'+
      matrix+'<div class="actions">'+btn('invite','Copy invite link','Link2','primary')+btn('disconnect','Leave','LogOut','ghost')+'</div>'+
      (localhost?'<p class="caption-text">This invite works on the same device. Other devices need a shared server address.</p>':'')+
      voiceCard(social.voice,r.phone)+matchHTML()+spacer('Here now  ·  '+(s.peers.length+1)+' / '+s.capacity)+member(s,true)+s.peers.map(p=>member(p)).join('')+
      jump('panel/avatar','Your avatar','UserRound')+
      spacer('Play together')+
      jump('game/tag','Campus tag','Flag','Start a one-minute round')+
      jump('panel/gestures','Gestures','Hand','Wave, cheer or dance')+
      (s.isHost?jump('shareSky','Suggest your sky','SunMoon','Friends can apply your theme, time and weather'):
        offer?jump('applySky','Match the host’s sky','CloudSun',label):'')+scores(s);
  }
  function mount(){
    tick();
    if(!$('join-form'))return;
    $('alias').addEventListener('input',e=>name=e.target.value);
    const field=$('code');
    field.addEventListener('input',()=>{
      code=field.value.trim().toUpperCase();
      $('join-now').innerHTML=icon('Users')+(code?'Join room':'Create room');
    });
    $('join-form').addEventListener('submit',e=>{
      e.preventDefault();
      name=$('alias').value.trim();code=field.value.trim().toUpperCase();
      set('display',name);
      app.prefer('student',true);
      social.join({name,room:code,color:social.getState().color});
    });
  }
  async function copyRoom(text,message){
    if(await copy(text))notify(message);
    else window.prompt('Copy',text);
  }
  function action(key,value){
    const s=social.getState();
    switch(key){
      case 'invite':copyRoom(link(s.room),'Invite link copied');break;
      case 'copyCode':copyRoom(s.room,'Room code copied');break;
      case 'qr':qr=!qr;app.refresh();break;
      case 'disconnect':qr=false;code='';social.leave();break;
      case 'voiceJoin':social.voice.join();break;
      case 'voiceLeave':social.voice.leave();break;
      case 'voiceMic':social.voice.toggleMic();break;
      case 'voiceMute':social.voice.block(value);break;
      case 'follow':app.findFriend(value);break;
      case 'shareSky':{
        const t=climate.state();
        const ok=social.recommend({theme:t.theme.id,weather:t.weather.id,date:t.date,hour:t.hour,art:t.art.id,strength:t.strength});
        notify(ok?'Sky shared with the room':'Try again in a moment');break;
      }
      case 'applySky':{
        const o=s.atmosphere;
        if(o){climate.live(false);climate.pass(0);if(o.date)climate.calendar(o.date);climate.theme(o.theme);if(o.art)climate.art(o.art,o.strength);climate.weather(o.weather);climate.hour(o.hour);app.close();notify('Matched the room’s sky');}
        break;
      }
      default:return false;
    }
    return true;
  }
  return {html,mount,action,tick};
}
