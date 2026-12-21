// This lightweight entry point is visible before the engine and survey data load.
import './style.css';
import {PORTALS,poster} from '../experience/portals.js';
import {$,icon,tool,esc,two,all,get,set} from './common.js';
import {createSound} from '../experience/sound.js';

const url=new URL(location.href),params=url.searchParams;
const stepped=params.has('step');
const shell=$('welcome'),photo=$('poster'),cards=$('cards'),status=$('loading');
let choice=Math.max(0,PORTALS.findIndex(p=>p.id===params.get('place')));
let queued='',game=null;
const sound=createSound();
const count=PORTALS.length;

$('quick').innerHTML='<button type="button" class="glass btn" data-act="games" aria-label="Activities" title="Activities">'+icon('Gamepad2',18)+'<span>Activities</span></button>'+
  '<button type="button" class="glass btn" data-act="social" aria-label="Multiplayer" title="Multiplayer">'+icon('Users',17)+'<span>Multiplayer</span></button>'+
  tool('audio','VolumeX','Sound','glass')+tool('settings','Settings','Settings','glass');
$('scene-nav').innerHTML=tool('previous','ChevronLeft','Previous view')+tool('next','ChevronRight','Next view');
shell.querySelector('[data-act=start]').insertAdjacentHTML('beforeend',icon('ArrowRight',20));
shell.querySelector('[data-act=map]').insertAdjacentHTML('afterbegin',icon('Map'));
cards.innerHTML=PORTALS.map((p,i)=>'<button type="button" data-act="choose" data-index="'+i+'" aria-label="'+p.name+' · '+p.label+'" title="'+p.name+' · '+p.label+'"><img src="'+poster(i,true)+'" alt=""></button>').join('');
function select(index,first=false){
  choice=(count+index)%count;
  const p=PORTALS[choice];
  all('[data-index]',cards).forEach((el,i)=>el.setAttribute('aria-pressed',i===choice));
  $('scene-name').innerHTML=icon('MapPin',15)+'<strong>'+p.name+'</strong><span>'+p.label+'</span>';
  photo.style.objectPosition=p.focus+'% 50%';
  if(!first||choice)photo.src=poster(choice);
  if(!first&&game){game.ui.showPortal(choice);}
}
function updateSound(){
  const el=shell.querySelector('[data-act=audio]');
  el.setAttribute('aria-pressed',sound.enabled);
  el.setAttribute('aria-label',el.title=sound.enabled?'Mute sound':'Enable sound');
  el.innerHTML=icon(sound.enabled?'Volume2':'VolumeX',19);
}
function request(action){
  sound.resume();
  if(game)return game.ui.homeAction(action,choice);
  queued=queued===action?'':action;
  $('queued').textContent=({start:'Entering when ready',settings:'Opening settings',map:'Opening map',games:'Opening activities',social:'Opening multiplayer'})[queued]||'';
  all('.btn,.tool',shell).forEach(b=>b.classList.toggle('pending',b.dataset.act===queued));
}
shell.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||button.disabled)return;
  const act=button.dataset.act;
  if(act==='audio'){sound.toggle();updateSound();return;}
  if(act==='previous'||act==='next'||act==='choose'){
    select(act==='choose'?Number(button.dataset.index):choice+(act==='next'?1:-1));
    sound.tap();
  }else if(act==='retry'){
    url.searchParams.set('quality','low');url.searchParams.set('dpr','1');
    location.replace(url.href);
  }else request(act);
});
document.addEventListener('keydown',e=>{
  if(!document.body.classList.contains('home')||e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||
    e.target.closest('button,input,textarea,a,select,[contenteditable]')||!$('modal').hidden)return;
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();select(choice+(e.code==='ArrowLeft'?-1:1));}
  if(['Enter','KeyM','Space'].includes(e.code)){e.preventDefault();request(e.code==='KeyM'?'map':'start');}
});
const app={sound,updateSound,get choice(){return choice;},
 stage(label,progress){status.textContent=label;$('load-tray').style.setProperty('--progress',progress+'%');}};
window.campusBoot=app;
select(choice,true);updateSound();
if(stepped||params.has('skip'))document.body.classList.add('testing');
if(params.has('join'))request('social');
let last=performance.now(),failed=false;
function fail(message){
  failed=true;
  $('failure').hidden=false;
  document.body.classList.add('failed');
  document.body.classList.remove('testing');
  $('failure').innerHTML='<h2>Couldn’t open the campus</h2><p>'+esc(message)+'</p><button class="btn primary" data-act="retry">Try lower graphics</button>';
}
async function load(){
  try{
    app.stage('Loading the map',8);
    await import('../campus/main.js');
    game=window.__tg;
    if(!game?.ui)throw Error('Incomplete launch');
    app.stage('Ready',100);
    if(queued)game.ui.homeAction(queued,choice);
  }catch(error){
    console.error(error);
    fail(error.message.includes('WebGL')?'Enable WebGL 2 and hardware acceleration or try another browser.':'The scene could not load. Check the connection and try again.');
  }
}
requestAnimationFrame(()=>requestAnimationFrame(load));
