// This lightweight entry point is visible before the engine and survey data load.
import './style.css';
import './intro.css';
import {PORTALS,poster,portraitPoster} from '../experience/portals.js';
import {$,icon,tool,esc,all} from './common.js';
import {createSound} from '../experience/sound.js';
import {installPlayCounts} from '../experience/play-counts.js';

const url=new URL(location.href),params=url.searchParams;
const totals=installPlayCounts(window,url);
const stepped=params.has('step');
const shell=$('welcome'),photo=$('poster'),cards=$('cards'),status=$('loading');
const portrait=$('opening-portrait'),portraitMedia=portrait.media;
// Keep focus on the modal for keyboard users without drawing a ring after a tap.
document.addEventListener('pointerdown',()=>document.documentElement.classList.add('pointing'),true);
document.addEventListener('keydown',()=>document.documentElement.classList.remove('pointing'),true);
let choice=Math.max(0,PORTALS.findIndex(p=>p.id===params.get('place')));
let queued='',game=null;
const sound=createSound();
const count=PORTALS.length;

$('quick').innerHTML='<button type="button" class="glass btn" data-act="games" aria-label="Activities" title="Activities">'+icon('Gamepad2',18)+'<span>Activities</span></button>'+
  '<button type="button" class="glass btn" data-act="social" aria-label="Multiplayer" title="Multiplayer">'+icon('Users',17)+'<span>Multiplayer</span></button>'+
  tool('audio','VolumeX','Sound','glass')+tool('settings','Settings','Settings','glass');
$('scene-nav').innerHTML=tool('previous','ChevronLeft','Previous view')+tool('next','ChevronRight','Next view');
shell.querySelector('[data-act=start]').insertAdjacentHTML('beforeend',
  '<svg class="dart" width="34" height="28" viewBox="0 0 34 28" fill="currentColor" aria-hidden="true">'+
  '<path d="M1 3 33 13 6 26 9 16 25 13 10 13Z"/><path d="M2 16H6L4 22H1Z"/></svg>');
shell.querySelector('[data-act=map]').insertAdjacentHTML('afterbegin',icon('Map',21));
cards.innerHTML=PORTALS.map((p,i)=>{
  const label=esc(p.name+' · '+p.label);
  return '<button type="button" data-act="choose" data-index="'+i+'" aria-label="'+label+'" title="'+label+'"><img src="'+poster(i,true)+'" alt=""></button>';
}).join('');
const choices=all('[data-index]',cards);
function select(index,first=false){
  choice=(count+index)%count;
  const p=PORTALS[choice];
  choices.forEach((el,i)=>el.setAttribute('aria-pressed',i===choice));
  $('scene-name').innerHTML=icon('MapPin',19)+'<strong>'+esc(p.name)+'</strong><span>'+esc(p.label)+'</span>';
  photo.style.objectPosition=p.focus+"% 50%";
  if(!stepped&&!params.has('skip')){
    const tall=portraitPoster(choice);
    if(tall&&portrait.srcset!==tall)portrait.srcset=tall;
    portrait.media=tall?portraitMedia:'not all';
    const next=poster(choice);
    if(photo.getAttribute('src')!==next&&photo.src!==next)photo.src=next;
  }
  if(!first&&game){game.ui.showPortal(choice);}
}
function updateSound(){
  const el=shell.querySelector('[data-act=audio]');
  el.setAttribute('aria-pressed',sound.enabled);
  el.setAttribute('aria-label',el.title=sound.enabled?'Mute sound':'Enable sound');
  el.innerHTML=icon(sound.enabled?'Volume2':'VolumeX',19);
}
function queue(action){
  queued=action;
  $('queued').textContent=({start:'Entering when ready',settings:'Opening settings',map:'Opening map',games:'Opening activities',social:'Opening multiplayer'})[queued]||'';
  all('.btn,.tool',shell).forEach(b=>b.classList.toggle('pending',b.dataset.act===queued));
}
function request(action){
  if(action==='start')totals?.explore();
  sound.resume();
  if(game)return game.ui.homeAction(action,choice);
  queue(queued===action?'':action);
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
  if(!document.body.classList.contains('home')||!$('failure').hidden||e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||
    e.target.closest('input,textarea,a,select,[contenteditable]')||!$('modal').hidden)return;
  const button=e.target.closest('button');
  if((!button||button.closest('.scenes'))&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
    e.preventDefault();
    const i=button?.dataset.index;
    select((i==null?choice:Number(i))+(e.code==='ArrowLeft'?-1:1));
    if(i!=null)choices[choice].focus({preventScroll:true});
  }
  if(button)return;
  if(['Enter','KeyM','Space'].includes(e.code)){e.preventDefault();request(e.code==='KeyM'?'map':'start');}
});
const app={sound,updateSound,totals,get choice(){return choice;},
 stage(label,progress){status.textContent=label;$('load-tray').style.setProperty('--progress',progress+'%');}};
window.campusBoot=app;
select(choice,true);updateSound();
if(stepped||params.has('skip'))document.body.classList.add('testing');
if(params.has('join'))request('social');
function fail(message){
  $('failure').hidden=false;
  document.body.classList.add('failed');
  document.body.classList.remove('testing');
  $('failure').innerHTML='<h2>Couldn’t open the campus</h2><p id="failure-reason">'+esc(message)+'</p>'+
    '<button class="btn primary" data-act="retry" aria-describedby="failure-reason">Try lower graphics</button>';
  $('failure').querySelector('button').focus({preventScroll:true});
}
async function load(){
  try{
    app.stage('Loading the map',8);
    await import('../campus/main.js');
    game=window.__tg;
    if(!game?.ui)throw Error('Incomplete launch');
    app.stage('Ready',100);
    totals?.ready(performance.now(),game.graphicsMode,game.quality);
    if(queued){
      const action=queued;
      queue('');
      game.ui.homeAction(action,choice);
    }
  }catch(error){
    totals?.failed();
    console.error(error);
    fail(error.message.includes('WebGL')?'Enable WebGL 2 and hardware acceleration or try another browser.':'The scene could not load. Check the connection and try again.');
  }
}
requestAnimationFrame(()=>requestAnimationFrame(load));
