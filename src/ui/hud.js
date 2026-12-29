import {$,icon,tool,btn,esc,setText,get,set,duration,metres,clamp} from './common.js';
import {clockText} from '../experience/seasons.js';
import {replayHTML,replayHUD} from './match-replay.js';
import {pitchRadar} from './pitch-radar.js';
import {voiceHUD} from './voice-ui.js';

export function createHUD(r,app){
  const {player,phone,activities,social,locate,indoor,guide,climate,isThird,frame,places}=r;
  const drone=app.drone;
  const root=$('play');
  const hold=(action,glyph,label,id)=>'<button type="button" class="tool glass" aria-label="'+label+'" data-hold="'+action+'" id="'+id+'">'+icon(glyph,24)+'</button>';
  root.innerHTML='<video id="film" hidden muted playsinline aria-label="Selected drone video"></video>'+
    '<div id="vignette"></div>'+
    '<div id="wipe-control" hidden><div class="wipe-rule"><i>'+icon('ArrowRightLeft',19)+'</i>'+
    '<b>Footage</b><b>3D</b></div>'+
    '<input type="range" id="film-wipe" aria-label="Reveal local footage" min="0" max="100" step="0.5" value="50"></div>'+
    '<section id="hud-top">'+
      '<div class="hud-identity">'+tool('panel/menu','Menu','Campus menu (H)','glass','id="burger"')+
        '<button id="area" data-act="where"><small id="region"></small><strong id="location"></strong></button></div>'+
      '<div id="hud-quick">'+
        '<button class="glass btn" data-act="panel/weather" aria-label="Time and weather" id="day"></button>'+
        '<button class="glass tool" data-act="panel/social" aria-label="Multiplayer (N)" title="Multiplayer (N)" id="friends">'+icon('Users')+'</button>'+
        tool('panel/photo','Camera','Photo mode (P)','glass desktop','id="photos"')+
        tool('map','Map','Campus map (M)','glass','id="open-map"')+
      '</div></section>'+
    '<div id="radar"><button id="mini-open" data-act="map" aria-label="Open campus map"><canvas id="mini" width="244" height="244"></canvas><i>N</i></button></div>'+
    '<div id="hud-bottom">'+
      '<button id="zoom-reset" class="glass" hidden type="button" data-act="resetCamera" title="Reset camera (Home)" aria-label="Reset camera">'+icon('RotateCcw',14)+'<span></span></button>'+
      '<div id="indoor-dock" hidden>'+btn('building','Directory','Layers3','glass')+btn('leave','Leave','LogOut','glass')+'</div>'+
      '<div id="walk-dock">'+tool('toggleView','Eye','First or third person (V)','glass','id="view-switch"')+
        tool('panel/gestures','Hand','Gestures (Z)','glass','id="gesture-switch" aria-haspopup="dialog"')+
        '<button type="button" class="glass tool" hidden id="cycle" data-act="cycle" title="Dismount (Y)" aria-label="Dismount">'+icon('Bike',22)+'<span></span></button>'+
        tool('panel/games','Gamepad2','Activities (G)','glass desktop')+'</div>'+
    '</div>'+
    '<div id="route-hud" class="glass" hidden><i id="direction">'+icon('Navigation2',19)+'</i><span></span><strong id="distance"></strong>'+tool('unroute','X','End route')+'</div>'+
    '<button id="gps-hud" class="glass btn" data-act="gps" hidden></button>'+
    '<button id="use" class="glass" data-act="act" hidden></button>'+
    '<div id="touch-pad"><div id="stick"><div id="knob"></div></div><div id="steps">'+
      hold('brake','CircleStop','Brake','brake')+hold('jump','ArrowUpFromLine','Jump','jump')+hold('up','ArrowUp','Fly up','up')+hold('down','ArrowDown','Fly down','down')+
      hold('run','ChevronsUp','Sprint','run')+'</div></div>'+
    '<button id="controls-hint" data-act="panel/help" hidden></button>'+
    '<button id="new-stamp" data-act="panel/journal" class="glass" hidden></button>'+
    '<button id="sideline" class="glass" hidden><span><small></small><strong></strong></span>'+
      '<span class="change-end"><kbd>Q</kbd><b></b>'+icon('ArrowRightLeft',16)+'</span></button>'+
    '<canvas id="pitch-radar" width="290" height="308" aria-label="Match positions" hidden></canvas>'+
    '<div id="challenge" hidden>'+
      '<div class="points glass"><div class="score-detail"><div><div class="smallcaps" id="round-name"></div><strong id="round-detail"></strong></div>'+
      '<div><i id="score"></i><small id="round-clock"></small></div></div><div id="game-progress"><i></i></div>'+
      '<div id="skill" hidden><div role="status" aria-live="polite" aria-atomic="true"><b></b><span></span></div>'+
        '<button type="button" data-act="bank" id="bank" title="Keep these points and restart the multiplier"><span></span><kbd>B</kbd></button></div>'+
      '<div id="match-report" hidden></div></div>'+
      '<div id="aim" hidden></div><div class="challenge-hud">'+
      '<div id="game-tip"></div><div id="power" hidden><i></i><b></b></div>'+
      '<div class="challenge-buttons"><button class="btn glass" data-act="review/open" id="replay-entry" title="Match replay (Q)" hidden>'+icon('Film',17)+'Replay</button><button class="btn" data-act="game/fours" id="next-match" hidden>Start 4v4</button><button id="game-action" class="btn primary" data-hold="use"></button>'+tool('again','RotateCcw','Restart (R)','glass','id="game-restart"')+tool('endGame','X','Exit game (X)','glass')+'</div></div></div>'+
    replayHTML()+'<div id="pilot" hidden><div id="clip-tools" class="glass" hidden>'+
      '<span></span>'+btn('compareMode','Inset','Picture','', 'id="compare-mode"')+
      tool('clipsOff','X','Close local footage')+'</div><div class="pilot-tools">'+btn('panel/flights','Flights','Drone','glass')+
      btn('land/here','Land here','MapPin','glass')+tool('land','X','Return to walk (X)','glass')+'</div>'+
      '<div id="scrub" class="glass"><div class="flight-controls">'+tool('replay','Pause','Play or pause','')+
      '<span class="flight-name"></span><time></time><select id="playback" aria-label="Flight speed">'+[.25,.5,1,2,4,8].map(n=>'<option value="'+n+'">'+n+'×</option>').join('')+
      '</select>'+tool('resetFlight','RotateCcw','Reset the camera angle')+
      tool('fly/free','Navigation','Take over the flight')+tool('compare','Clapperboard','Compare with a local clip')+'</div>'+
      '<input type="range" id="timeline" aria-label="Flight time" min="0" max="224" step="0.01" value="0"></div></div>'+
    '<input hidden id="film-file" type="file" multiple accept="video/*">'+
    '<button id="restore" data-act="hud" hidden class="glass tool" aria-label="Show controls">'+icon('Eye',18)+'</button>';
  const voice=voiceHUD(social,app,r.notify);
  const timeline=$('timeline'),video=$('film'),scrub=$('scrub'),picker=$('film-file');
  timeline.addEventListener('input',()=>drone.seek(timeline.value));
  $('playback').addEventListener('change',e=>drone.speed(e.target.value));
  picker.addEventListener('change',()=>{
    if(picker.files?.length){
      if(!drone.flight)app.dispatch('fly/1');
      else if(app.panel)app.close();
      drone.compare(picker.files,video);
    }
    picker.value='';
  });
  const wipe=$('film-wipe');
  function setWipe(){
    root.style.setProperty('--wipe',wipe.value+'%');
    wipe.setAttribute('aria-valuetext',wipe.value+' percent footage');
  }
  wipe.addEventListener('input',setWipe);
  setWipe();
  const body=document.body;
  let lastName='',lastSky='',lastUse='',where='',near=null,lesson=0,reward=0,notice=0,reached=null;
  function sky(s=climate.state()){
    if(app.headless)return;
    const time=clockText(s.hour),weather=s.weather;
    const temp=s.live&&Number.isFinite(weather.temp)?Math.round(weather.temp)+'° · ':'';
    const value=s.theme.id+s.art.id+time+temp+weather.icon+s.live+s.date;
    if(value===lastSky)return;
    lastSky=value;
    const el=$('day');
    el.innerHTML=icon(weather.icon==='Sun'&&(s.hour>s.daylight.set||s.hour<s.daylight.rise)?'Moon':weather.icon,18)+
      '<span>'+temp+time+'</span>'+(s.live?'<i></i>':'');
    el.title=s.art.name+' · '+s.theme.name+' · '+weather.name+' (T)';
    el.setAttribute('aria-label','Time and weather, '+el.title);
  }
  function socialChanged(){
    voice.refresh();
    const state=social.getState(),el=$('friends');
    const joined=state.status==='online';
    const count=joined?state.peers.length+1:0;
    if(el.dataset.total===''+count)return;
    el.dataset.total=count;
    el.classList.toggle('online',joined);
    el.innerHTML=icon('Users')+(joined?'<b>'+count+'</b>':'');
  }
  function identity(label,name){
    const key=label+'/'+name;
    if(lastName===key)return;
    lastName=key;
    setText($('region'),label);setText($('location'),name);
    $('region').hidden=!label;
    $('area').title=label?label+' · '+name:name;
  }
  function nearby(name,spot){
    near=spot;where=name;
    if(indoor.current){
      const {room,entry,title,subtitle,space,section:s}=indoor.current;
      const narrow=innerWidth<680;
      const short=space==='wing'?s.block+' · '+(s.level?'F'+s.level:'G')+' · '+s.start+'–'+s.end:title;
      identity(indoor.current.destination?.name||entry.name,room?'Room '+room.id:narrow?short:title+' · '+subtitle);
    }else if(drone.mode){
      identity(drone.flight?'Flight '+String(drone.flight.id).padStart(2,'0'):'Free flight',
        drone.flight?.title||Math.round(drone.view.y)+' m above campus');
    }else{
      identity('',name||'NIT Kurukshetra');
    }
    const prompt=app.actionPrompt();
    const board=$('sideline'),live=prompt&&activities.football.sideline(prompt.id);
    board.hidden=!live;
    if(live){
      setText(board.querySelector('small'),live.label);
      setText(board.querySelector('strong'),live.title);
      setText(board.querySelector('b'),live.button);
      board.dataset.act='game/'+live.action;
    }
    const out=spot&&!indoor.key;
    const destination=out&&(spot.p?.name||spot.entry.name);
    const text=prompt?.title||spot?.door?.title||(destination?(destination===name?'Enter':'Enter '+destination):'');
    const use=$('use');
    if(text!==lastUse){
      lastUse=text;
      use.innerHTML=(phone?icon(prompt?.icon||'DoorOpen',18):'<kbd>E</kbd>')+'<span>'+esc(text)+'</span>'+icon('ChevronRight',15);
    }
    use.setAttribute('aria-label',text==='Enter'&&destination?'Enter '+destination:text);
    use.hidden=!!(drone.mode||activities.getState().id||r.cycle.state.slalom||!text);
    $('indoor-dock').hidden=!indoor.key;
    $('radar').hidden=!app.miniMap||!!indoor.key||!!activities.getState().id||!!r.cycle.state.slalom||!!drone.flight;
    const travel=guide.target;
    $('route-hud').hidden=!travel;
    if(travel){
      setText($('route-hud').querySelector('span'),travel.name);
      $('route-hud').title=travel.name;
      setText($('distance'),metres(guide.left));
    }
    if(reached!==guide.reached){
      reached=guide.reached;
      if(reached){$('new-stamp').hidden=true;r.notify(reached.name+' · Arrived');app.sound.cue('stamp');}
    }
  }
  function flight(){
    const free=drone.mode==='free',flight=drone.flight;
    body.classList.toggle('flying',!!drone.mode);
    body.classList.toggle('survey',!!flight);
    $('pilot').hidden=!drone.mode;
    $('up').hidden=$('down').hidden=!free;
    const bike=r.cycle.active;
    $('gesture-switch').hidden=bike;
    $('cycle').hidden=!bike;
    $('cycle').setAttribute('aria-pressed',String(bike));
    $('jump').hidden=free||indoor.streamed||bike;
    $('brake').hidden=!bike;
    scrub.hidden=!flight;
    const split=drone.comparison==='wipe';
    root.classList.toggle('split-flight',split);
    $('wipe-control').hidden=!split;
    video.hidden=!drone.video;
    const toolbar=$('clip-tools');
    toolbar.hidden=!flight||!drone.clipCount;
    if(!flight)return;
    if(!toolbar.hidden){
      setText(toolbar.querySelector('span'),drone.video?'Local video':(drone.clipCount===1?'1 clip':drone.clipCount+' clips'));
      const mode=$('compare-mode');
      mode.hidden=!drone.video;
      mode.innerHTML=icon(split?'Picture':'ArrowRightLeft',16)+(split?'Inset':'Split');
      mode.title=split?'Watch in the corner (V)':'Compare with a divider (V)';
    }
    const play=scrub.querySelector('button');
    play.innerHTML=icon(drone.running?'Pause':'Play',19);
    setText(scrub.querySelector('.flight-name'),flight.title);
    scrub.querySelector('[data-act=compare]').classList.toggle('lit',!!drone.video);
    timeline.max=flight.duration;
    $('playback').value=drone.rate;
  }
  const updatePitch=pitchRadar($('pitch-radar'));
  const review=replayHUD(r);
  const skill=$('skill'),bank=$('bank'),skillNotice=skill.firstChild;
  let revision=-1;
  function updateSkill(){
    const s=r.response?.skill;
    if(!s||revision===s.revision)return;
    revision=s.revision;
    skill.hidden=!s.id||!(s.pending||s.event||s.closed&&s.longest);
    if(skill.hidden)return;
    const final=s.closed;
    bank.hidden=!s.pending||final;
    if(!bank.hidden){
      setText(bank.firstChild,'Bank '+s.pending);
      bank.setAttribute('aria-label','Bank '+s.pending+' skill points and reset the multiplier');
    }
    const badge=final?s.total+' skill':s.pending?'×'+s.multiplier:s.event==='bank'?'+'+s.change:'−'+Math.abs(s.change);
    const label=final?(s.record?'New best':'Best '+s.best)+(s.longest>1?'  ·  '+s.longest+' in a row':''):
      s.event==='clean'?s.label+' +'+s.change:
      !s.event?(s.total?s.total+' saved':'At risk'):
      s.event==='bank'?s.total+' saved':s.label+(s.total?'  ·  '+s.total+' safe':'');
    setText(skillNotice.firstChild,badge);
    setText(skillNotice.lastChild,label);
    skill.dataset.event=s.event;
    skill.style.setProperty('--heat',Math.min(1,s.combo/5));
    if(!r.reduced()&&s.event&&!s.closed&&skillNotice.animate){
      for(const a of skillNotice.getAnimations())a.cancel();
      skillNotice.animate([{transform:'translateY(2px) scale(.96)',opacity:.68},
        {transform:'scale('+(1.025+.009*Math.min(5,s.combo))+')',opacity:1},
        {transform:'scale(1)',opacity:1}],{duration:238,easing:'ease-out'});
    }
  }
  // A lesson can finish beside a live room match. A slot may open up
  // while the player reads the result, so refresh the action as well.
  const nextMatch=$('next-match');
  function offerMatch(){
    const room=social.getState().status==='online';
    const board=room&&social.pitch.scoreboard();
    const full=board&&board.players>=board.capacity;
    const act=full?'game/touchline':room?'game/room-football':'game/fours';
    if(nextMatch.dataset.act!==act)nextMatch.dataset.act=act;
    setText(nextMatch,full?'Watch match':board?'Join room 4v4':room?'Start room 4v4':'Start 4v4');
  }
  function game(s=activities.getState()){
    updateSkill();
    review.update();
    const onPitch=['room-football','fours'].includes(s.id);
    body.classList.toggle('playing-football',onPitch);
    body.classList.toggle('passing',s.id==='first-touch');
    updatePitch(onPitch&&s.phase!=='result'?activities.football.radar():null);
    const slalom=r.cycle.state.slalom;
    body.classList.toggle('slalom',!!slalom);
    body.classList.toggle('workout',['swimming','treadmill','circuit','pool','cricket','first-touch','keep-ups'].includes(s.id));
    body.classList.toggle('fixed-spot',['swimming','treadmill','circuit','cricket','first-touch','keep-ups'].includes(s.id));
    if(slalom){
      const {total,phase,time,passed,missed,best,newBest,index,penalty,next,progress}=slalom;
      const ready=phase==='ready',finish=phase==='result';
      const help=phone?'Pedal with the stick and steer through the gates':'W to pedal · A / D to steer · Space to brake';
      const previous=best?'Best '+best.toFixed(2)+'s':'280 m';
      s={id:'slalom',name:'Avenue slalom',phase,
        detail:finish?(newBest?'Personal best':'Finished')+' · '+passed+' / '+total:ready?total+' gates · '+previous:
          'Gate '+Math.min(total,index+1)+' / '+total+'  ·  '+metres(Math.max(0,next)),
        score:time.toFixed(finish?2:1)+'s',
        hint:finish?(missed?missed+' missed · +'+penalty+'s':'Clean run')+' · '+previous:ready?help:
          Math.round(r.cycle.state.kmh)+' km/h · '+passed+' clear'+(penalty?' · +'+penalty+'s':''),
        progress,power:0,target:0,tolerance:0};
    }
    const shown=!!s.id;
    const el=$('challenge');
    if(el.hidden===shown){
      el.hidden=!shown;body.classList.toggle('gaming',shown);
      $('use').hidden=shown||!lastUse;
      $('radar').hidden=shown||!app.miniMap||!!indoor.key;
    }
    const result=s.phase==='result';
    nextMatch.hidden=s.id!=='first-touch'||!result;
    if(!shown)return;
    if(!nextMatch.hidden)offerMatch();
    el.classList.toggle('result',result);
    setText($('round-name'),s.name);
    setText($('round-detail'),s.detail||'Ready');
    setText($('score'),s.display??(s.id==='track'?(s.time||0).toFixed(1)+'s':s.score));
    setText($('round-clock'),s.unit?s.unit:slalom?(result?'With penalties':'Time'):result?'Finished':s.remaining>0?duration(Math.ceil(s.remaining)):
      s.total>0?'Shot '+Math.min(s.attempt,s.total)+' / '+s.total:s.id==='track'?'Time':'Points');
    $('game-tip').hidden=!s.hint;
    setText($('game-tip'),s.hint||'');
    $('aim').hidden=!s.aim;
    $('power').hidden=!(s.target>0);
    $('game-restart').hidden=s.id==='room-football'&&!result;
    const action=$('game-action');
    action.hidden=!s.action;
    if(onPitch)action.style.setProperty('--strike',(s.charge||0)*100+'%');
    setText(action,s.action+(s.action&&!phone?'  ·  E':''));
    el.style.setProperty('--power',clamp(s.power,0,1)*100+'%');
    el.style.setProperty('--target',clamp(s.target,0,1)*100+'%');
    el.style.setProperty('--tolerance',s.tolerance>0?(s.tolerance*100)+'%':s.id==='basketball'?'9%':s.id==='football'?'16%':'20%');
    $('game-progress').firstChild.style.transform='scaleX('+clamp(s.progress,0,1)+')';
  }
  function refresh(){
    const current=indoor.current;
    body.classList.toggle('in-room',!!current);
    $('restore').hidden=!app.isClean()||!phone;
    $('view-switch').innerHTML=icon(isThird()?'Eye':'PersonStanding',20);
    $('gps-hud').hidden=!locate.on;
    if(locate.on)$('gps-hud').innerHTML=icon('LocateFixed')+esc(locate.status)+icon('X',16);
    socialChanged();sky();flight();game();
    const spot=app.near;
    nearby(spot?.p.name||places.nearest(player.x,player.z)?.place?.name,spot);
    if(app.isClean()||app.paused||drone.mode||activities.getState().id){
      $('controls-hint').hidden=true;$('new-stamp').hidden=true;
    }
  }
  function teach(){
    if(app.paused||app.headless||get('intro-v3',false))return;
    const e=$('controls-hint');e.hidden=false;
    e.innerHTML=phone?icon('Hand',16)+'Move with the stick · Drag to look':
      '<span><kbd>WASD</kbd> Move</span><span>'+icon('Mouse',16)+' Click to look</span><span><kbd>V</kbd> Camera</span>';
    clearTimeout(lesson);
    lesson=setTimeout(()=>{e.hidden=true;set('intro-v3',true);},5600);
  }
  function stamp(place){
    if(app.paused||activities.getState().id||app.isClean()||guide.reached||guide.target||
      !$('controls-hint').hidden||!$('sideline').hidden||performance.now()-notice<4400)return;
    notice=performance.now();
    const el=$('new-stamp');
    el.innerHTML=icon('Stamp',19)+'<span>'+esc(place.short||place.name)+' · '+app.visitedCount()+' / '+places.list.length+'</span>';
    el.hidden=false;app.sound.cue('stamp');clearTimeout(reward);
    reward=setTimeout(()=>el.hidden=true,2550);
  }
  const zoom=$('zoom-reset');
  function update(){
    voice.caption();
    const framing=!app.paused&&!app.isClean()&&!drone.mode&&!activities.getState().id&&!r.cycle.state.slalom&&r.framing.message;
    if(framing)setText(zoom.lastChild,framing);
    if(zoom.hidden===!!framing)zoom.hidden=!framing;
    updateSkill();
    review.update(true);
    if(!nextMatch.hidden)offerMatch();
    if(r.cycle.active){
      const v=r.cycle.state;
      if(v.slalom)game();
      setText($('cycle').lastChild,Math.round(v.kmh)+' km/h');
      $('brake').setAttribute('aria-pressed',String(!!v.braking));
    }
    if(guide.target)$('direction').style.transform='rotate('+(guide.heading+r.camera.rotation.y)+'rad)';
    if(drone.flight){
      timeline.value=drone.time;
      setText(scrub.querySelector('time'),duration(drone.time)+' / '+duration(drone.flight.duration));
    }
  }
  return {refresh,game,sky,nearby,flight,teach,stamp,update,social:socialChanged};
}
