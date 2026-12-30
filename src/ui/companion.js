import {$,icon} from './common.js';
import './companion.css';

// Use the same action key and touch target as the rest of the walk.
// Only show the small list of choices after an explicit interaction.
export function dogMenu(r,app,onPick){
  const companion=r.nature?.fauna?.companion;
  if(!companion)return null;
  let tray=null,selected=0;
  const items=[['pat','Pat','Heart'],['feed','Treat','Utensils'],
    ['wait','Wait','CircleStop'],['leave','Goodbye','ArrowRight']];
  function close(){
    if(!tray)return;
    document.removeEventListener('pointerdown',outside,true);
    tray.remove();tray=null;
    $('play').classList.remove('dog-actions');
  }
  function outside(e){
    if(tray&&!tray.contains(e.target))close();
  }
  function select(i){
    selected=(i+items.length)%items.length;
    for(const [index,button] of Array.from(tray.children).entries()){
      button.classList.toggle('chosen',selected===index);
      button.setAttribute('aria-pressed',String(selected===index));
    }
  }
  function pick(action){
    if(!tray||!items.some(item=>item[0]===action))return;
    close();
    companion.choose(action);
    onPick?.();
    app.hud.refresh();
  }
  function open(){
    if(tray){pick(items[selected][0]);return;}
    if(!companion.greet())return;
    if(companion.mode==='meet'){companion.choose('feed');return;}
    items[2]=companion.mode==='wait'?['walk','Follow','Footprints']:['wait','Wait','CircleStop'];
    tray=document.createElement('div');
    tray.id='dog-menu';
    tray.className='glass';
    tray.setAttribute('role','group');
    tray.setAttribute('aria-label','Dog');
    tray.innerHTML=items.map(([action,label,glyph],i)=>'<button type="button" data-act="dog/'+action+'">'+
      (r.phone?'':'<kbd>'+(i+1)+'</kbd>')+icon(glyph,16)+'<span>'+label+'</span></button>').join('');
    $('play').appendChild(tray);
    $('play').classList.add('dog-actions');
    document.addEventListener('pointerdown',outside,true);
    select(companion.mode==='wait'?2:0);
  }
  function keyboard(e){
    if(!tray)return false;
    const k=e.code;
    if(k==='Escape'||k==='KeyX')close();
    else if(k==='ArrowLeft'||k==='ArrowRight'){if(!e.repeat)select(selected+(k==='ArrowLeft'?-1:1));}
    else if(k==='KeyE'){if(!e.repeat)pick(items[selected][0]);}
    else if(/^Digit[1-4]$/.test(k)){if(!e.repeat)pick(items[Number(k.at(-1))-1][0]);}
    else {if(['KeyW','KeyS','KeyA','KeyD','Space'].includes(k))close();return false;}
    e.preventDefault();return true;
  }
  function refresh(){
    if(tray&&(app.paused||app.isClean()||!companion.nearby()))close();
  }
  function prompt(){
    if(!companion.nearby())return null;
    return {title:companion.mode?'Dog':'Give a treat',icon:companion.mode?'Heart':'Utensils',run:open};
  }
  return {prompt,keyboard,pick,refresh};
}
