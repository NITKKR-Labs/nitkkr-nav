import {$,clamp} from './common.js';
import {ZOOM_STEP} from '../experience/framing.js';

export function installControls(r,app){
  const {input,canvas,keys,phone,indoor,activities,notify,climate,frame,params,showRate}=r;
  const trigger=(action,node)=>app.dispatch(action,node);
  // A shared link can skip the title's first click. Honour saved sound on
  // the first real key or UI activation as well as a pointer on the world.
  const wakeSound=e=>{
    if(e.isTrusted&&app.sound.enabled&&!app.sound.bus)app.sound.resume();
  };
  let held=null,move=null,look=null,pinch=null,run=false,shot=false,fps=params.has('fps');
  const walkCamera=()=>!app.paused&&!app.drone.mode&&!activities.getState().id&&!r.cycle.state.slalom;
  const resetCamera=()=>{input.mouse.wheel=0;r.framing.reset();};
  const contacts=new Map();
  const stick=$('stick'),knob=$('knob');
  const skip=e=>e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented;
  const typing=el=>el?.matches?.('input,textarea,select,[contenteditable=true]');
  const press=()=>{
    if(held)return;
    held=activities.getState().id;
    if(!held){app.act();return;}
    activities.press();
  };
  const lift=()=>{
    if(held)activities.release();held=null;
  };
  const keysToPanel={KeyM:'map',KeyN:'social',KeyO:'flights',KeyT:'weather',KeyJ:'journal',
    KeyZ:'gestures',KeyP:'photo',KeyG:'games',KeyK:'settings',Slash:'help',KeyH:'menu'};
  let talking=false;
  function releaseTalk(){
    if(!talking)return;
    talking=false;
    if(r.social.voice.pending||r.social.voice.mode==='talk')r.social.voice.mute();
  }
  function keyboard(e){
    if(skip(e))return;
    const k=e.code;
    if(!e.repeat&&!app.home)wakeSound(e);
    if(!app.paused&&app.dog?.keyboard(e))return;
    if(e.key==='Escape'&&!e.repeat){
      if(app.panel)app.back();
      else if(app.home)return;
      else if(app.isClean())trigger('hud');
      else if(activities.football.replay?.active)trigger('review/close');
      else if(activities.getState().phase==='result'||r.cycle.state.slalom?.phase==='result')trigger('endGame');
      else app.open('menu');
      e.preventDefault();return;
    }
    if(app.panel==='photo'&&k==='KeyC'){
      e.preventDefault();
      if(!e.repeat)trigger('grab');
      return;
    }
    if(typing(e.target)&&e.target.id!=='film-bar')return;
    if(k==='Backquote'&&(!app.paused||app.panel==='social')&&r.social.voice.joined){
      e.preventDefault();
      if(!e.repeat&&!talking&&!r.social.voice.pending&&r.social.voice.mode==='listen'){
        talking=true;
        r.social.voice.toggleMic();
      }
      return;
    }
    const button=e.target?.closest?.('button,a');
    if(button&&['Space','Enter','NumpadEnter'].includes(k)){
      // Keep the movement handler from consuming native Space activations.
      e.stopPropagation();
      if(button.dataset.hold&&!app.paused){
        e.preventDefault();
        if(!e.repeat)hold(button,k);
      }
      return;
    }
    if(app.home)return;
    if(k==='KeyZ'&&e.shiftKey&&(!app.panel||app.panel==='gestures')){
      e.preventDefault();
      if(!e.repeat)trigger('tumble');
      return;
    }
    if(app.panel){
      if(!e.repeat&&keysToPanel[k]===app.panel){e.preventDefault();app.close();}
      return;
    }
    const game=activities.getState();
    if(walkCamera()){
      const delta=({Minus:1,NumpadSubtract:1,Equal:-1,NumpadAdd:-1})[k];
      if(delta||k==='Home'){
        e.preventDefault();
        if(delta)input.mouse.wheel+=delta;
        else if(!e.repeat)resetCamera();
        return;
      }
    }
    if(k==='Tab'&&!e.shiftKey&&(e.target===canvas||e.target===document.body)&&game.action&&!document.pointerLockElement){
      e.preventDefault();$('game-action').focus({preventScroll:true});return;
    }
    const review=activities.football.replay;
    if(review?.active){
      const command={KeyV:'review/angle',KeyQ:'review/close',KeyX:'endGame',KeyC:'grab',KeyU:'hud',
        ArrowLeft:'review/back',ArrowRight:'review/ahead',KeyE:'review/play',Space:'review/play',
        ArrowUp:'review/next',ArrowDown:'review/previous'}[k];
      if(command){
        e.preventDefault();
        if(!e.repeat||k==='ArrowLeft'||k==='ArrowRight')trigger(command);
      }
      return;
    }
    if(k==='KeyQ'&&review?.ready&&!e.repeat){e.preventDefault();trigger('review/open');return;}
    const drone=app.drone;
    if(drone.flight&&(k==='ArrowRight'||k==='ArrowLeft')){
      e.preventDefault();
      drone.seek(drone.time+(k==='ArrowLeft'?-1:1)*(e.shiftKey?10:1));
      return;
    }
    if(e.repeat&&!['Comma','Period'].includes(k))return;
    let action=null;
    if(k==='Tab'&&(!e.shiftKey&&e.target===canvas||document.pointerLockElement===canvas))action='panel/menu';
    else if(keysToPanel[k])action='panel/'+keysToPanel[k];
    else if(k==='KeyI'&&$('copy-view')?.hidden===false)action='copyView';
    else if(k==='KeyX'){
      if(game.id||r.cycle.state.slalom)action='endGame';
      else if(drone.mode)action='land';
      else if(indoor.key)action='leave';
      else if(r.cycle.active)action='cycle';
      else if(r.guide.target)action='unroute';
    }else if(k==='KeyE'&&drone.mode!=='free'||k==='Space'&&game.id&&game.action){
      e.preventDefault();press();return;
    }else if(k==='Space'&&drone.mode==='survey')action='replay';
    else if(k==='KeyQ'&&!drone.mode&&!game.id){
      const side=activities.football.sideline(app.actionPrompt()?.id);
      if(side)action='game/'+side.action;
    }
    else if(k==='KeyV'&&drone.video)action='compareMode';
    else if(k==='KeyV'&&!drone.mode&&game.id!=='tabletennis')action='toggleView';
    else if(k==='KeyB'&&!drone.mode)action=game.id||r.cycle.state.slalom?'bank':'building';
    else if(k==='KeyF')action='lamp';
    else if(k==='KeyY')action='cycle';
    else if(k==='KeyL')action='gps';
    else if(k==='KeyU')action='hud';
    else if(k==='KeyR'){
      if(game.id==='room-football'&&game.phase!=='result'){e.preventDefault();return;}
      if(game.id||r.cycle.state.slalom)action='again';
      else {fps=!fps;showRate(fps);e.preventDefault();return;}
    }else if(k==='KeyC'&&!drone.mode)action='grab';
    else if(k==='Comma'||k==='Period'){
      climate.hour(climate.state().hour+(k==='Comma'?-.25:.25));e.preventDefault();return;
    }else if(r.TIME_KEYS.includes(k)){r.pickTime(r.TIME_KEYS.indexOf(k));e.preventDefault();return;}
    if(action){e.preventDefault();trigger(action);return;}
    keys.add(k);
  }
  document.addEventListener('keydown',keyboard);
  document.addEventListener('keyup',e=>{
    if(e.code==='Backquote')releaseTalk();
    keys.delete(e.code);
    if(contacts.has(e.code)){e.preventDefault();releaseHold(e.code);}
    else if(e.code==='KeyE'||e.code==='Space')lift();
  });
  for(const root of [$('modal'),$('play')]){
    root.addEventListener('click',e=>{
      const el=e.target.closest('[data-act],[data-hold]');
      if(!el||el.disabled||el.inert)return;
      if(el.dataset.hold){
        // A screen reader can activate a button with a click alone.
        if(e.detail===0&&!app.paused){hold(el,'click');releaseHold('click');}
        return;
      }
      e.stopPropagation();
      if(el.dataset.act!=='audio')wakeSound(e);
      if(!el.dataset.silent)app.sound.tap();
      trigger(el.dataset.act,el);
      if(el===document.activeElement&&e.detail>0)el.blur();
    });
  }
  $('modal').addEventListener('click',e=>{if(e.target===$('modal'))app.back();});
  function capture(el,id){try{el.setPointerCapture(id);}catch{}}
  function tilt(x,z){
    const len=Math.max(1,Math.hypot(x,z));
    input.touch.x=x/len;input.touch.y=-z/len;
    const d=(stick.clientWidth||105)*.32;
    knob.style.transform='translate('+(x*d/len)+'px,'+(z*d/len)+'px)';
  }
  const start=e=>{
    if(app.paused||activities.football.replay?.active)return;
    app.sound.resume();
    if(e.pointerType==='mouse'){
      if(e.button===1&&walkCamera()){e.preventDefault();resetCamera();return;}
      if(e.button!==0)return;
      if(activities.getState().id&&(document.pointerLockElement===canvas||activities.getState().id==='tabletennis')){
        e.preventDefault();press();shot=true;return;
      }
      if(document.pointerLockElement!==canvas){
        look={id:e.pointerId,x:e.clientX,z:e.clientY};
        capture(canvas,e.pointerId);
      }
      return;
    }
    const id=e.pointerId;
    // Keep the central band free for a symmetric pinch. The visible stick
    // always wins, even when a short screen puts it above the floating zone.
    const floating=walkCamera()?e.clientX<innerWidth*.35&&e.clientY>innerHeight*.58:
      e.clientX<innerWidth*.425&&e.clientY>innerHeight*.44;
    if(e.target.closest('#stick')||(floating&&!move)){
      if(move)return;
      capture(e.target,id);
      const hitStick=e.target.closest('#stick');
      const rect=stick.getBoundingClientRect();
      const cx=hitStick?rect.left+rect.width/2:clamp(e.clientX,51,innerWidth-51);
      const cz=hitStick?rect.top+rect.height/2:clamp(e.clientY,51,innerHeight-51);
      if(!hitStick){
        stick.style.left=cx-rect.width/2+'px';stick.style.top=cz-rect.height/2+'px';
        stick.style.bottom='auto';
      }
      move={id,x:cx,z:cz};stick.classList.add('engaged');
      tilt((e.clientX-cx)/39,(e.clientY-cz)/39);
    }else if(!look){
      capture(e.target,id);look={id,x:e.clientX,z:e.clientY,touch:e.pointerType==='touch'};
    }else if(!pinch&&look.touch&&e.pointerType==='touch'&&walkCamera()){
      // The stick keeps its own pointer. Only two look touches can pinch.
      capture(e.target,id);
      pinch={id,x:e.clientX,z:e.clientY,touch:true};
      pinch.span=Math.max(20,Math.hypot(pinch.x-look.x,pinch.z-look.z));
    }
    e.preventDefault();
  };
  canvas.addEventListener('pointerdown',start);
  stick.addEventListener('pointerdown',start);
  window.addEventListener('pointermove',e=>{
    if(app.paused)return;
    if(pinch&&(e.pointerId===look.id||e.pointerId===pinch.id)){
      const finger=e.pointerId===look.id?look:pinch;
      finger.x=e.clientX;finger.z=e.clientY;
      const span=Math.max(20,Math.hypot(pinch.x-look.x,pinch.z-look.z));
      if(walkCamera())input.mouse.wheel-=Math.log(span/pinch.span)/ZOOM_STEP;
      pinch.span=span;
    }else if(look&&e.pointerId===look.id&&document.pointerLockElement!==canvas){
      const mult=e.pointerType==='mouse'?1.1:clamp(1410/innerWidth,1.59,2.62);
      input.mouse.x+=(e.clientX-look.x)*mult;input.mouse.y+=(e.clientY-look.z)*mult;
      look.x=e.clientX;look.z=e.clientY;
    }else if(move&&e.pointerId===move.id)tilt((e.clientX-move.x)/39,(e.clientY-move.z)/39);
  });
  function recenter(){
    move=null;stick.removeAttribute('style');stick.classList.remove('engaged');tilt(0,0);
  }
  function up(e){
    if(shot&&e.pointerType==='mouse'){shot=false;lift();}
    // The surviving finger resumes from its last position, without a jump.
    if(look?.id===e.pointerId){look=pinch;pinch=null;}
    else if(pinch?.id===e.pointerId)pinch=null;
    if(move?.id===e.pointerId)recenter();
    releaseHold(e.pointerId);
  }
  function releaseHold(id){
    const key=contacts.get(id);
    if(!key)return;
    contacts.delete(id);
    if([...contacts.values()].includes(key))return;
    if(key==='use')lift();
    if(key==='brake')r.cycle.brake(false);
    if(key==='up'||key==='down')app.drone.rise(0);
  }
  for(const evt of ['pointerup','pointercancel'])window.addEventListener(evt,up);
  $('play').addEventListener('pointerdown',e=>{
    const el=e.target.closest('[data-hold]');
    if(!el||app.paused)return;
    e.preventDefault();e.stopPropagation();capture(el,e.pointerId);
    hold(el,e.pointerId);
  });
  function hold(el,id){
    const key=el.dataset.hold;
    const active=[...contacts.values()].includes(key);
    contacts.set(id,key);
    if(active)return;
    switch(key){
      case 'jump':input.pressed.add('Space');break;
      case 'brake':r.cycle.brake(true);break;
      case 'run':run=!run;input.touch.run=run;el.setAttribute('aria-pressed',run);break;
      case 'use':press();break;
      case 'up':app.drone.rise(1);break;
      case 'down':app.drone.rise(-1);break;
    }
  }
  function clear(){
    releaseTalk();
    lift();look=pinch=null;
    run=shot=false;contacts.clear();r.cycle.brake(false);
    if(move)recenter();
    $('run').setAttribute('aria-pressed',false);
    app.drone.rise(0);
  }
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){r.release();clear();}});
  document.addEventListener('pointerlockchange',()=>{
    if(!document.pointerLockElement)clear();
    else look=pinch=null;
  });
  return {clear};
}
