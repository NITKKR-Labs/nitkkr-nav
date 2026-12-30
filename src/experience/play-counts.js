import {FLAGS,GAME_ORIGIN,MILESTONES,istDay,increments} from '../../lib/play-counts.js';

// A session is one page load. This state never leaves memory. The only
// messages are small unordered sums from the fixed public vocabulary.
export function playMeter(send,day){
  const seen=new Set();
  let pending=Object.create(null);
  let loaded=false,entered=false,fromExplore=false,playing=false,shared=false;
  let background=false,seconds=0,together=0,next=0,untilIdle=0;
  let sampleTime=0,frames=0,lastGame='',lastResult=false,lastSlalom='';
  let lastArt='',lastSky='',lastView=null;
  function once(key){
    if(seen.has(key)||!FLAGS.has(key))return;
    seen.add(key);pending[key]=1;
  }
  function add(key,n){
    if(n>0)pending[key]=(pending[key]||0)+n;
  }
  function flush(){
    const counts=increments(pending);
    if(!counts)return;
    pending=Object.create(null);
    // A lost acknowledgement cannot safely be retried without an ID.
    try{send({day,counts});}catch{/* Totals never block play. */}
  }
  function ready(ms,mode,pack){
    if(loaded)return;
    loaded=true;once('ready');
    once(background?'load_hidden':ms<5000?'load_fast':ms<15000?'load_mid':'load_slow');
    once('mode_'+(['auto','balanced','ultra'].includes(mode)?mode:'recovery'));
    once('pack_'+pack);
  }
  function input(){
    if(playing)untilIdle=30;
  }
  function pause(){
    playing=false;untilIdle=0;sampleTime=0;frames=0;
  }
  function frame(delta,paused){
    if(!loaded||paused){if(playing)pause();return;}
    if(!entered){
      entered=true;once('entry');
      if(fromExplore)once('explored_entry');
    }
    if(!playing){playing=true;return;}
    if(!(delta>0))return;
    if(delta>2){pause();return;}
    const active=Math.min(delta,untilIdle);
    if(!active)return;
    untilIdle-=active;
    once('active');
    const prev=seconds;
    seconds+=active;
    add('seconds',Math.floor(seconds)-Math.floor(prev));
    if(shared){
      const before=together;
      together+=active;
      add('shared_seconds',Math.floor(together)-Math.floor(before));
    }
    if(next<MILESTONES.length&&seconds>=60*MILESTONES[next])once('min_'+MILESTONES[next++]);
    sampleTime+=active;frames++;
    if(sampleTime>=5){
      const fps=frames/sampleTime;
      add(fps<29.5?'fps_under30':fps<44.5?'fps_30':fps<59.5?'fps_45':'fps_60',1);
      sampleTime=0;frames=0;
    }
    // A heavily throttled tab can defer timers. Keep even this case bounded.
    if(pending.seconds>=600)flush();
  }
  function social(status,others,host,voice){
    shared=status==='online'&&others>0;
    if(status==='connecting')once('connecting');
    if(status==='error')once('room_error');
    if(status==='reconnecting')once('reconnecting');
    if(status!=='online')return;
    if(!seen.has('joined')&&host)once('host');
    once('joined');
    if(shared)once('shared');
    if(others>=2)once('party_3');
    if(others>=3)once('party_4');
    if(voice)once('voice_joined');
  }
  function game(id,phase){
    const result=phase==='result';
    if(id===lastGame&&result===lastResult)return;
    lastGame=id;lastResult=result;
    if(!id||!FLAGS.has('game_'+id))return;
    once('activity');once('game_'+id);
    if(result){once('completed');once('finish_'+id);}
  }
  function scene(art,sky,third,cycle,slalom){
    if(!entered)return;
    if(lastArt!==art){lastArt=art;once('art_'+art);}
    if(lastSky!==sky){lastSky=sky;once('sky_'+sky);}
    if(lastView!==third){lastView=third;once(third?'use_third':'use_first');}
    if(cycle)once('use_cycle');
    if(lastSlalom!==slalom){
      lastSlalom=slalom;
      if(slalom)game('slalom',slalom);
    }
  }
  function place(id){
    if(!FLAGS.has('place_'+id))return;
    once('destination');once('place_'+id);
  }
  once('open');
  return {
    once,ready,frame,input,social,game,scene,place,flush,
    explore:()=>{once('explore');},
    launch:()=>{fromExplore=true;},
    hidden(){background=true;pause();flush();},
    exit(){if(!loaded&&!seen.has('load_error'))once('early_exit');flush();},
    failed(){once('load_error');flush();}
  };
}

const rehearsal='campus:playtest';
export function installPlayCounts(win,url){
  const {document:doc,navigator:nav}=win;
  if(url.origin!==GAME_ORIGIN||nav.webdriver||
    ['step','survey','bench','fullBuffers','allDetail','noshadow'].some(k=>url.searchParams.has(k)))return;
  // The playtest marker is tab-local, survives reload, and contains no ID.
  if(url.hash==='#playtest'){
    try{win.sessionStorage.setItem(rehearsal,'1');}catch{return;}
    url.hash='';
    try{win.history.replaceState(win.history.state,'',url.href);}catch{}
    return;
  }
  try{if(win.sessionStorage.getItem(rehearsal))return;}catch{}
  const meter=playMeter(data=>{
    void win.fetch('/counts',{method:'POST',mode:'same-origin',credentials:'omit',
      referrerPolicy:'origin',redirect:'error',cache:'no-store',keepalive:true,
      headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).catch(()=>{});
  },istDay(Date.now()));
  const gesture=e=>{if(e.isTrusted)meter.input();};
  for(const name of ['pointerdown','keydown','wheel'])win.addEventListener(name,gesture,{passive:true,capture:true});
  const error=()=>meter.once('runtime_error');
  if(doc.hidden)meter.hidden();
  win.addEventListener('error',error);
  win.addEventListener('unhandledrejection',error);
  doc.addEventListener('webglcontextlost',()=>meter.once('context_lost'),true);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)meter.hidden();});
  win.addEventListener('pagehide',e=>{if(e.persisted)meter.hidden();else meter.exit();});
  // First report, then one minute, then every five minutes. Hidden tabs
  // flush their last interval immediately. No request on an empty interval.
  win.setTimeout(meter.flush,12000);
  win.setTimeout(meter.flush,60000);
  win.setInterval(meter.flush,300000);
  return meter;
}
