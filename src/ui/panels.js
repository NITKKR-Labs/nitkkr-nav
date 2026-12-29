import {$,all,get,set,esc,icon,tool,btn,jump,toggle,slider,paintRange,clamp,duration,two,setText} from './common.js';
import {wardrobe} from './wardrobe.js';
import {makeRoomPanel} from './room-panel.js';
import {makeClubPanel} from './club-panel.js';
import {ART} from '../experience/art.js';
import {graphicsChoice} from '../experience/performance.js';
import {THEMES,WEATHER,clockText} from '../experience/seasons.js';
import {CHAPTERS,flights} from '../experience/drone.js';
import {EMOTES} from '../social/index.js';
import {ACTIVITIES,TABLE_TENNIS} from '../activities/index.js';
import {floorName,USES,fixedFloor} from '../indoors/directory.js';

const captions={
  menu:'Menu',weather:'Light & style',flights:'Drone flights',photo:'Photo mode',games:'Activities',football:'Football',
  avatar:'Avatar',social:'Multiplayer',journal:'Journal',building:'Directory',gestures:'Gestures',settings:'Settings',
  help:'Controls',about:'About',gps:'Follow my GPS',graphics:'Graphics',map:'Map',clubs:'Clubs',
};
const SLALOM={id:'slalom',name:'Cycle slalom',description:'Ride through 12 gates'};
const paths={
  slalom:'Bike',clubs:'Sparkles',siemens:'Settings',mechanics:'Activity',data:'ChartNoAxesColumn',ccn:'Grid2X2',electrical:'Lightbulb',
  cricket:'Cricket',swimming:'Waves',pool:'Waves',circuit:'Activity',treadmill:'Timer',basketball:'Basketball',football:'Football',fours:'Football',evening:'Eye','first-touch':'Target','keep-ups':'Football','room-football':'Users',track:'Timer',tag:'Flag',tabletennis:'Bat',
  wing:'BedSingle',mess:'Utensils',study:'BookOpen',library:'LibraryBig',games:'Gamepad2',gym:'Activity',guest:'BedSingle',
  class:'GraduationCap',lounge:'Armchair',theatre:'Landmark',workshop:'Settings',sports:'Volleyball',office:'Building2',
  market:'Store',stage:'Music2',computing:'Grid2X2',cafe:'Coffee',clinic:'Activity',lab:'Lightbulb',seminar:'Users',
};
const levels={auto:'Auto',balanced:'Balanced',ultra:'Ultra'};
const grades={auto:'Raises detail when frames stay smooth.',
  balanced:'Full textures with lighter shadows.',ultra:'Smoother edges and finer lighting.'};
const badge=(label,alt='')=>'<span class="badge '+alt+'">'+esc(label)+'</span>';
const h=t=>'<h4 class="caption">'+esc(t)+'</h4>';
const check=(act,text,on,style='')=>btn(act,text,'','pick '+style,'aria-pressed="'+!!on+'"');
const paragraph=t=>'<p class="caption-text">'+t+'</p>';
const pct=v=>Math.round(v*100)+'%';
const options=(items,id)=>items.map(([key,text])=>'<option value="'+esc(key)+'" '+(''+key===''+id?'selected':'')+'>'+esc(text)+'</option>').join('');
const select=(id,label,items,value)=>'<label class="choice" for="'+id+'">'+esc(label)+'<select id="'+id+'">'+options(items,value)+'</select></label>';
const close=()=>tool('dismiss','X','Close','ghost','id="close-panel"');
const mainLooks=['real','anime'].map(id=>ART.find(a=>a.id===id));
const extraLooks=ART.filter(a=>!mainLooks.includes(a));
const tasks=[
  ['Meet the campus','Flag',['main-gate','main-building','flag-lawn','golden-jubilee','library']],
  ['After lectures','Coffee',['nescafe','walk-in-cafe','food-point','sharma-food-spot','market']],
  ['Out for a walk','Trees',['central-park','prem-milan-chauk','lake','ae-lawns','children-park']],
  ['Play the grounds','Volleyball',['sports-complex','sports-ground','tennis-court','basketball-court','football-ground']],
  ['The hostel loop','BedSingle',[...Array.from({length:11},(_,i)=>'h'+(i+1)),...Array.from({length:4},(_,i)=>'gh'+(i+1))]],
];
export function makePanels(r,app){
  const {indoor,social,activities,frame,climate,quality,phone,pixels,input,locate,places,params,notify}=r;
  const el=$('modal'),{sound}=app;
  const room=makeRoomPanel(r,app),closet=wardrobe(r,app),clubs=makeClubPanel(r,app);
  const mode=graphicsChoice(r.graphicsMode??quality);
  const override=params.has('dpr')||(params.has('quality')&&params.get('quality')!==mode);
  const liveLevel=()=>quality==='ultra'||(quality==='high'&&frame.enhanced)?levels.ultra:
    quality==='high'||frame.enhanced?levels.balanced:levels.auto;
  let q=mode,block=0,floor=0,hover=false,lastTick=0,cycle=0,captureGrid=true,baseFov=0;
  let skyTab='scene',dayOptions=false,showMore=false;
  let stateText='',dropInfo='';
  const byId=id=>places.list.find(p=>p.id===id);
  const state=()=>social.getState();
  function menu(){
    const p=indoor.current;
    const game=r.cycle.state.slalom?SLALOM:activities.getState();
    const online=state().status==='online';
    return '<div class="menu-header">'+
      btn('resume',game.id?'Back to game':app.drone.mode?'Back to flight':'Resume','Play','primary full')+'</div>'+
      (game.id?jump('endGame','Exit '+game.name,'LogOut','','X'):'')+
      (app.drone.mode?jump('land','Return to walk','Footprints','','X'):'')+
      (p?jump('building',p.entry.name,'Layers3',p.subtitle,'B')+jump('leave','Leave building','LogOut','','X'):'')+
      '<div class="menu-grid">'+[
        ['map','Map','Map','M'],['games','Gamepad2','Activities','G'],['social','Users',online?'Room · '+(state().peers.length+1):'Multiplayer','N'],
        ['weather','SunMoon','Light & style','T'],['photo','Camera','Photo mode','P'],['flights','Drone','Drone flights','O']
      ].map(([key,mark,text,k])=>'<button data-act="panel/'+key+'">'+icon(mark,23)+'<span>'+esc(text)+'</span><kbd>'+k+'</kbd></button>').join('')+'</div>'+
      '<div class="menu-links">'+
      jump('panel/avatar','Avatar','UserRound')+jump('panel/gestures','Gestures','Hand','','Z')+
      (!p&&!game.id&&!app.drone.mode&&!locate.on?jump('cycle',r.cycle.active?'Dismount':'Cycle','Bike',r.cycle.active?Math.round(r.cycle.state.distance)+' m this ride':'','Y'):'')+
      jump('panel/journal','Journal','Stamp','','J')+
      jump('gps',locate.on?'Stop GPS':'GPS','LocateFixed',locate.on?locate.status:'','L')+
      jump('panel/help','Controls','Keyboard','','?')+jump('panel/settings','Settings','Settings','','K')+
      jump('home','Title screen','House',online?'Leave room':'')+'</div>';
  }
  function activityRow({id,name,description},action='game/'+id){
    return '<button class="activity" data-act="'+action+'">'+
      '<span class="game-glyph '+id+'">'+icon(paths[id],22)+'</span><span><strong>'+esc(name)+'</strong>'+
      '<span>'+esc(description)+'</span></span>'+icon('ChevronRight',16)+'</button>';
  }
  function games(){
    return activityRow({id:'football',name:'Football',description:'4v4, passing, keep-ups and penalties'},'panel/football')+
      activityRow({id:'clubs',name:'Clubs',description:'Dance, theatre, photos, gliders and chai'},'panel/clubs')+
      [...ACTIVITIES.filter(a=>a.sport!=='football'),SLALOM,TABLE_TENNIS].map(a=>activityRow(a)).join('');
  }
  function football(){
    return ACTIVITIES.filter(a=>a.sport==='football').map(a=>activityRow(a)).join('')+
      activityRow({id:'evening',name:'Watch',description:'Evening practice'});
  }
  function gestures(){
    const {seat,workout,student}=state();
    if(workout||activities.controlsBody)return paragraph('Leave the activity to use gestures.')+
      btn('resume','Back to activity','Play','primary full');
    const marks={wave:'Hand',cheer:'PartyPopper',dance:'Music2',point:'Pointer',clap:'Sparkles',sit:'Armchair',
      beckon:'UserRoundPlus',laugh:'Smile'};
    const signs={
      namaste:'M12 13V4c0-2-2.6-2.3-3.1-.2L7 13l-5 4 4 5 4-4c1.2-1.2 2-2.8 2-5Zm0 0V4c0-2 2.6-2.3 3.1-.2L17 13l5 4-4 5-4-4c-1.2-1.2-2-2.8-2-5Z',
      highfive:'M4 21l3-5-2-7c-.4-1.9 2-2.6 2.8-.8L9 11l1-6c.4-2 3-1.8 3 .1l-.4 7 2.6-2.5c1.4-1.2 3.3.4 2.2 2.1L11 21M16 6l2-3m-.1 4.8L21 7M6 4 4 2',
      peace:'M8 13 5.4 4.4c-.6-2.1 2.1-3 3-1l3.2 7.5 2.1-7.5c.7-2.2 3.6-1.3 3.1.8l-1.4 7.6c1.4-.7 2.6.2 2.8 1.4 1.5-.4 2.4.9 1.9 2.7l-.5 1.7c-.8 2.7-3.3 4.4-6.7 4.4-4.4 0-7-2.5-7-6 0-2.5 1.8-3.6 3.7-2.9l3.8 1.6c1.6.8 1 3.2-.9 2.8l-2.8-.7m5.7-5-.6 1.8m3.4-.4-.6 2',
      stretch:'M5 3q0 6 7 7 7-1 7-7m-7 7v5l-5 7m5-7 5 7M14.3 4.5a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 1 1 4.6 0',
      slide:'M4 10l5-2 4 5.5L20 15m-7-1.5-5 5H3m10-5 2 6H21M8 7l7-1 3 2',
      sidestep:'M2 6l4 5 4-3 4 1 3 4 5-4m-12-1 2 6-6 5H3m9-5 5 3 1 4h3',
      house:'M4 13l4-6 5 2 1 5-6-1-3 4m9-3 3 5 4 1M13 9l5-1 2-5',
      salsa:'M3 7l4 4 5-3 2 5-5 3 3 5m2-8 3 8h3M12 8l5-2 1-4',
      robot:'M3 5v5h9v5H7v6h-3m8-11h8v5m-8 0h5v6h3',
      runningman:'M3 12l5-4 6 1 3 3 4-4m-7 1-4 5-3 4-5-3m8-1h7l-1 7h3',
      twist:'M4 4l3 6 6-2c-3 3-3 5 0 7l-5 2 2 4m3-6 5 1-2 5M13 8l4 2 4-6',
      uprock:'M3 8l5-2 4 4 6-1 3-4m-9 5-2 5-6 1 1 5H2m8-6 6 4 6-2',
      swing:'M3 3l3 6 7-1 2 6-3 7H9m6-7 4 4 3-5M13 8l4 3 4-4',
      samba:'M3 6l5 6 3-4 4 6-5 5 3 3m2-8 3 5h3M11 8l5 1 5-6',
      rumba:'M2 10l6-2 5 2 3 5-5 6H7m9-6 4 6h2M13 10l5-2 1-5',
      jazz:'M3 3l5 5 5 1 1 5-5 6H6m8-6 7-2 1-3M13 9l4-1 4 4',
      belly:'M3 5c0 7 5 2 9 3-4 3-4 5 0 7l-2 6H7m5-6 5 3-1 4M12 8c5 0 4 7 10 2',
      groove:'M3 11l4 2 5-4 5 1 1-5m-6 4-2 5 6 1-1 6h3m-8-7-3 6H4',
      northspin:'M3 12l7-3 4 5-6 1-3 4m9-5-1 7h3M10 9l6-1 4-5M5 7 3 8m14 6 4 1',
      macarena:'M5 7l2 6 5-5 5 5 2-6m-7 1v7l-4 6H5m7-6 4 6h3',
      ymca:'M3 2l5 6 4 1 4-1 5-6m-9 7v6l-5 6H4m8-6 5 6h3',
      gangnam:'M15 12 6 11l3-3h6l3 3-9 1m3-4v6l-6 3 1 4H4m8-7 6 3-1 4h3',
      chicken:'M8 13 3 10l4-2 5 1 5-1 4 2-5 3m-4-4v6l-4 2 2 4H7m5-6 4 2-2 4h3',
      silly:'M3 16l1-6 6-1 3 5-4 7H6m7-7 4 4 5-4M10 9l6 2 3-5',
      thriller:'M4 13l1-5 4 2 4-1-2 6-5 1-2 5m7-6 5 5h3M13 9l6-2 2 4',
      thriller2:'M2 9l1-4 5 4 5 1 3 5-4 6H9m7-6 2 5h3M13 10l3-5 5 1 1 3',
      footwork:'M3 5l5 5 6-1 1 5-7 2 4 5H8m7-7 3 6h3M14 9l3 4 4-3',
      flair:'M4 8l4 3 3 4-5 6H3m8-6 5 6h4M11 15l3-5-3-7m3 7 7-4',
    };
    const heads={slide:[9,3.4],sidestep:[10,4],house:[13,4.6],salsa:[11,4],
      robot:[12,5],runningman:[15,4.5],twist:[13,4],uprock:[12,5.3],swing:[12,4],
      samba:[10,4],rumba:[11,5.5],jazz:[13,4.5],belly:[12,4],groove:[13,4.5],northspin:[9,4.6],
      macarena:[12,4],ymca:[12,4.5],gangnam:[12,4],chicken:[12,4.5],silly:[8,5],
      thriller:[14,4.5],thriller2:[11,5.5],footwork:[13,4.5],flair:[6,15.5]};
    const hint=seat?'Stand up to dance or sit on the ground.':r.cycle.active?'Choosing a gesture will get you off your bike.':'';
    // A local physics action, kept separate from the gestures sent to a room.
    const tumble=student&&!indoor.key&&!seat&&!r.cycle.active&&!app.drone.mode&&!activities.getState().id&&!locate.on?
      '<button type="button" class="btn tumble" data-act="tumble" aria-keyshortcuts="Shift+Z">'+
      icon('Orbit')+'Tumble<kbd>Shift + Z</kbd></button>':'';
    const choice=({id,label,dance})=>{
      const disabled=seat&&(dance||id==='sit'||id==='dance');
      const head=heads[id];
      const mark=signs[id]?'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
        (head?'<circle cx="'+head[0]+'" cy="'+head[1]+'" r="1.85"/>':'')+
        '<path d="'+signs[id]+'"/></svg>':icon(marks[id]||'Music2');
      return '<button type="button" class="btn" data-act="gesture/'+id+'"'+(disabled?' disabled':'')+'>'+mark+esc(label)+'</button>';
    };
    const moves=EMOTES.filter(g=>g.dance);
    const social=EMOTES.filter(g=>!g.dance).map(choice).join('');
    const dancing=moves.length>0&&!seat&&app.gestureSet==='moves';
    const size=9,pages=Math.ceil(moves.length/size),page=app.gesturePage||0;
    const visible=moves.slice(page*size,(page+1)*size);
    const pager=pages<2?'':'<div class="gesture-pager" role="group" aria-label="Dance pages">'+
      tool('gesturePage/prev','ChevronLeft','Previous dance page','','aria-keyshortcuts="ArrowLeft"')+
      Array.from({length:pages},(_,i)=>'<button type="button" data-act="gesturePage/'+i+
        '" aria-label="Dance page '+(i+1)+' of '+pages+'" aria-controls="gesture-moves"'+
        (i===page?' aria-current="page"':'')+'></button>').join('')+
      tool('gesturePage/next','ChevronRight','Next dance page','','aria-keyshortcuts="ArrowRight"')+'</div>';
    const tabs=moves.length?'<div class="gesture-switch" role="group" aria-label="Gesture category">'+
      '<button type="button" data-act="gestureSet/social" aria-pressed="'+!dancing+'" aria-controls="gesture-social">'+icon('Hand',16)+'Social</button>'+
      '<button type="button" data-act="gestureSet/moves" aria-pressed="'+dancing+'" aria-controls="gesture-deck"'+(seat?' disabled':'')+'>'+icon('Music2',16)+'Dance moves</button></div>':'';
    // Both grids occupy the same space. Switching categories keeps the
    // controls under the finger, and only the active set can receive focus.
    return tabs+'<div class="gesture-panes">'+
      '<div class="gesture-grid" id="gesture-social"'+(dancing?' inert':'')+'>'+social+tumble+'</div>'+
      (moves.length?'<div id="gesture-deck" data-pages="'+pages+'"'+(dancing?'':' inert')+'>'+
      '<div class="gesture-grid" id="gesture-moves" data-count="'+visible.length+'" role="group" aria-label="Dance moves, page '+(page+1)+' of '+pages+'">'+
      visible.map(choice).join('')+'</div>'+pager+'</div>':'')+
      '</div>'+(hint?paragraph(hint):'');
  }
  function bindGestures(root){
    // Bind to the persistent sheet so refreshing the grid never adds listeners.
    root.parentElement.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||!root.querySelector('#gesture-deck:not([inert]) .gesture-pager'))return;
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();
      if(!e.repeat)app.dispatch('gesturePage/'+(e.key==='ArrowRight'?'next':'prev'));
    });
    let start;
    root.addEventListener('touchstart',e=>{
      start=e.touches.length===1&&e.target.closest('#gesture-moves')?e.touches[0]:null;
    },{passive:true});
    root.addEventListener('touchend',e=>{
      if(!start)return;
      const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
      start=null;
      if(Math.abs(dx)<40||Math.abs(dx)<Math.abs(dy)*1.5)return;
      // A swipe that starts on a tile must never trigger that dance.
      e.preventDefault();
      app.dispatch('gesturePage/'+(dx<0?'next':'prev'));
    },{passive:false});
  }
  function conditions(){
    const s=climate.state();
    const w=s.weather;
    const style=skyTab==='art',scene=skyTab==='scene';
    const tabs='<div class="sky-tabs" role="group" aria-label="World settings">'+
      [['scene','Scenes'],['art','Style'],['time','Weather']].map(([id,name])=>
        check('skyTab/'+id,name,skyTab===id)).join('')+'</div>';
    const fav=style?s.art.id:s.theme.id;
    const cards=(tiles,id)=>'<div id="'+id+'" class="looks '+(style?'style-grid':'scene-grid')+'">'+tiles.map(t=>
      '<button type="button" data-act="'+(style?'art/':'theme/')+t.id+'" aria-pressed="'+(t.id===fav)+'" title="'+esc(t.detail||t.name)+'">'+
      '<span style="background-image:url(./art/'+(style?'style':'look')+'-'+t.id+'.webp)">'+
      (t.id===fav?icon('Check',16):'')+'</span>'+esc(t.name)+'</button>').join('')+'</div>';
    const looks=skyTab==='time'?'':cards(style?mainLooks:THEMES,'looks');
    const time=slider('time','Time',0,23.983,.0166667,s.hour,clockText(s.hour));
    if(style)return tabs+looks+
      '<details id="more-looks"'+(showMore?' open':'')+'><summary>More styles'+
      (extraLooks.some(t=>t.id===fav)?'<small>'+esc(s.art.name)+'</small>':'')+
      icon('ChevronDown',17)+'</summary>'+cards(extraLooks,'extra-looks')+'</details>'+
      (s.art.code?slider('strength','Intensity',0,1,.01,s.strength,pct(s.strength)):'')+
      slider('ev','Exposure',-1.5,1.5,.05,s.userEv,s.userEv.toFixed(1)+' EV');
    if(scene)return tabs+looks+'<div class="rule"></div>'+time+
      (state().isHost?btn('shareSky','Share with room','SunMoon','ghost full'):'');
    return tabs+
      toggle('live','Live weather',s.live||s.requested,'CloudSunRain',s.requested?'Updating…':
        s.live?(s.stale?'Last reading · ':'')+Math.round(w.temp)+' °C · '+w.humidity+'% humidity · '+w.wind.toFixed(1)+' m/s wind':
        s.stale?'Forecast unavailable. Try again.':'')+
      '<div class="weather-options">'+WEATHER.map(o=>btn('weather/'+o.id,o.name,o.icon,'pick','aria-pressed="'+(o.id===w.id)+'"')).join('')+'</div>'+
      time+
      '<details id="date-controls"'+(dayOptions?' open':'')+'><summary>Clock &amp; date'+icon('ChevronDown',17)+'</summary>'+
      toggle('clock','India time',s.sync,'Clock3')+
      '<div class="calendar"><label for="sim-day">Date</label>'+
        '<input type="date" id="sim-day" value="'+esc(s.date)+'" min="1900-01-01" max="2099-12-31"'+(s.sync?' disabled':'')+'></div>'+
      '<div class="daylight" aria-label="Local daylight">'+
        [['rise','Sunrise'],['noon','Solar noon'],['set','Sunset']].map(([key,label])=>
          '<div><span>'+label+'</span><b>'+clockText(s.daylight[key])+'</b></div>').join('')+'</div>'+
      select('lapse','Time lapse',[[0,'Off'],[.25,'15 min per minute'],[1,'1 hour per minute'],[4,'4 hours per minute'],[12,'12 hours per minute']],s.pass)+
      '</details>'+
      (s.live||s.requested?paragraph('Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · Every 15 minutes'):'')+
      (state().isHost?btn('shareSky','Share with room','SunMoon','ghost full'):'');
  }
  function flightList(){
    return btn('fly/free',app.drone.view?'Take over the flight':'Free flight','Navigation','primary full')+
      h('Highlights')+'<div class="highlight-list">'+CHAPTERS.map(([id,t,title,note],i)=>
      '<button data-act="fly/'+id+'/'+t+'"><span class="highlight" style="background-image:url(./art/track-'+id+'.webp)">'+icon('Play',18)+'</span><strong>'+
       esc(title)+'</strong><small>'+esc(note)+'</small></button>').join('')+'</div>'+
      h('Compare your footage')+
      jump('compare','Choose local videos','Clapperboard','Drag across the view to compare. Files stay on this device.')+
      jump('fly/4/124','Pitch from Golden Jubilee','Film','Flight 04 · north goal','2:04')+
      jump('fly/9/54','Pitch from the oval','Film','Flight 09 · floodlights','0:54')+
      h('All survey flights')+flights.map(f=>jump('fly/'+f.id,two(f.id)+'  ·  '+f.title,'Film','',duration(f.duration))).join('')+
      paragraph('Select one clip or several numbered flights. Alignment is approximate. Choose Inset to look around.');
  }
  function directory(){
    const s=indoor.current;
    if(!s)return paragraph('Approach a building to open its directory.');
    const {entry:e,section,sections}=s;
    const selected=sections.filter(a=>a.wing===block&&a.level===floor);
    const p=e.profile;
    const nRoom=s.room?.num||'';
    const levels=Array.from({length:e.levels},(_,i)=>[i,floorName(i)]);
    const choices=spaces=>'<div class="space-list">'+spaces.map(id=>
      btn('space/'+id,USES[id],paths[id]||'DoorOpen','pick','aria-pressed="'+(id===s.space&&floor===s.level)+'"')).join('')+'</div>';
    return '<div class="address"><label>'+esc(s.title)+'</label><p>'+esc(s.subtitle)+'</p></div>'+
    (p?'<form id="room-find"><label class="field" for="number">Find a room <small>1 – '+p.rooms+'</small></label>'+
      '<div class="row"><input id="number" type="number" min="1" max="'+p.rooms+'" placeholder="Room number" required inputmode="numeric" value="'+nRoom+'"><button type="submit" class="btn primary">Enter '+icon('ArrowRight',17)+'</button></div></form>'+
      '<div class="selectors">'+select('block','Block',Array.from({length:p.blocks},(_,i)=>[i,String.fromCharCode(65+i)]),block)+
        select('floor','Level',levels,floor)+'</div>'+
      '<div class="passages">'+selected.map(a=>check('section/'+a.index,a.start+'–'+a.end,s.space==='wing'&&section.index===a.index)).join('')+'</div>'+
      (s.space==='wing'?'<div class="row">'+btn('section/'+(section.index-1),'Previous','ChevronLeft','ghost',section.index===0?'disabled':'')+
        btn('section/'+(section.index+1),'Next','ChevronRight','ghost',section.index===sections.length-1?'disabled':'')+'</div>':''):
       e.levels>1&&e.spaces.some(id=>fixedFloor(e,id)==null)?select('floor','Level',levels,floor):'')+
        (e.spaces.every(id=>fixedFloor(e,id)!=null)?levels.map(([n,label])=>h(label)+choices(e.spaces.filter(id=>fixedFloor(e,id)===n))).join(''):
          h(p?'Shared spaces':'Spaces')+choices(e.spaces.filter(id=>id!=='wing')))+
        (p?paragraph('Room numbers and layouts are approximate.'):'')+
        '<div class="row">'+btn('leave','Leave','LogOut','ghost')+(e.places.length?btn('share','Copy link','Link2','ghost'):'')+'</div>';
  }
  function journal(){
    const count=app.visitedCount(),total=places.list.length;
    return '<div class="journal-score"><span>'+count+' <em>/ '+total+'</em></span> places visited</div>'+
      '<div class="progress"><b style="width:'+pct(count/total)+'"></b></div>'+
      '<div class="actions">'+btn('panel/map/visited','Visited','CheckCheck','ghost')+btn('panel/map/saved','Saved · '+app.saved.size,'Bookmark','ghost')+'</div>'+
      h('Exploration walks')+tasks.map(([title,symbol,ids])=>{
        const left=ids.filter(id=>!app.visited.has(id));
        const stop=byId(left[0]);
        return '<article class="quest"><h5>'+icon(stop?symbol:'BadgeCheck',19)+title+'<span>'+ (ids.length-left.length)+' / '+ids.length+'</span></h5>'+
          '<div class="stops">'+ids.map(id=>{
            const p=byId(id);
            return p?btn('map/'+id,p.short||p.name,app.visited.has(id)?'Check':'','tag'):'';
          }).join('')+'</div>'+
          (stop?'<button class="next-stop" data-act="walk/'+stop.id+'">'+icon('Route',14)+' Next · '+esc(stop.name)+icon('ArrowRight',15)+'</button>':
            badge('Walk complete','done'))+'</article>';
      }).join('')+paragraph('Visits and bookmarks are stored in this browser. GPS mode never stamps visits.');
  }
  function settings(){
    const lens=r.framing,{min,max,step}=lens.limits;
    const label=mode==='auto'&&liveLevel()!==levels.auto?'Auto · '+liveLevel():levels[mode];
    return jump('panel/graphics','Graphics','SlidersHorizontal',label)+
      (document.fullscreenEnabled?jump('fullscreen',document.fullscreenElement?'Exit full screen':'Full screen','Expand'):'')+
      toggle('audio','Sound',sound.enabled,sound.enabled?'Volume2':'VolumeX')+
      (sound.enabled?toggle('music','Music',sound.music??true,'Music2')+
        slider('volume','Volume',0,1,.05,sound.volume,pct(sound.volume)):'')+
      toggle('toggle/reduced','Reduced motion',r.reduced(),'Wind')+
      toggle('toggle/minimap','Mini-map',app.miniMap,'Map')+
      toggle('toggle/third','Third person',r.isThird(),'PersonStanding')+
      (!activities.getState().id&&!app.drone.mode?
        slider('framing',r.isThird()?'Camera distance':'First-person zoom',min,max,step,lens.value,lens.label())+
        '<button type="button" class="lens-default" data-act="resetCamera">'+icon('RotateCcw',14)+' Reset camera</button>':'')+
      slider('sensitivity','Look sensitivity',.3,3,.1,input.sensitivity/.0022,(input.sensitivity/.0022).toFixed(1)+'×')+
      toggle('toggle/crowd','Crowds',state().crowd,'Users')+
      toggle('toggle/student','Student avatar',state().student,'UserRound',state().student?'':'Wearing the cloak')+
      jump('panel/avatar','Edit avatar','Palette')+
      jump('panel/help','Controls','Keyboard')+jump('panel/about','About & credits','Info');
  }
  function graphics(){
    return '<div class="quality-list">'+Object.keys(levels).map(id=>check('quality/'+id,levels[id],q===id)).join('')+'</div>'+
      paragraph(grades[q])+
      (q!==mode||override?btn('restart','Restart with '+levels[q]+' graphics','RotateCcw','primary full')+
        paragraph('Reloads the campus and leaves any shared room.'):'')+
      (mode==='auto'?'':toggle('auto','Adaptive resolution',pixels.auto,'Activity','Responds to sustained frame drops'))+
      (frame.hdr?toggle('toggle/effects','Indirect light',frame.features,'Sun','Shadows, reflections and sunbeams'):'')+
      (mode==='auto'?'':slider('resolution','Render scale',.5,1.35,.05,pixels.scale,pct(pixels.scale)))+
      slider('detail','Sharpening',0,.85,.05,frame.sharpen,pct(frame.sharpen))+
      toggle('wet','Raindrops on lens',!!frame.wetLens,'Droplets')+
      toggle('fps','Frame counter',!!$('rate'),'ChartNoAxesColumn')+
      '<div class="stats" id="stats"></div>';
  }
  function photo(){
    const {userEv:ev,art}=climate.state();
    const angle=Math.round(app.zoom||baseFov);
    const styles='<div class="lens-styles" role="group" aria-label="Art style">'+
      [...mainLooks,...extraLooks].map(t=>check('art/'+t.id,t.name,t.id===art.id)).join('')+'</div>';
    return styles+slider('fov','Field of view',20,92,1,angle,angle+'°')+
      slider('ev','Exposure',-1.6,1.6,.05,ev,ev.toFixed(1)+' EV')+
      toggle('eyeFocus','Eye focus',frame.eyeFocus,'Scan')+
      (frame.eyeFocus?'':slider('focus','Focus distance',.35,60,.05,frame.focus,frame.focus.toFixed(1)+' m'))+
      slider('bokeh','Lens blur',0,1,.05,frame.blur,pct(frame.blur))+
      toggle('grid','Grid',captureGrid,'Grid2X2')+
      toggle('torch','Torch',!!frame.lamp,'Flashlight');
  }
  // Preserve the lens controls while framing. Collapsing never resets the
  // values and the shutter is outside the scrolling settings on every device.
  function expandLens(expanded){
    const button=$('lens-panel');
    $('panel-body').hidden=!expanded;
    button.setAttribute('aria-expanded',String(expanded));
    button.setAttribute('aria-label',button.title=expanded?'Hide photo settings':'Adjust photo settings');
    button.innerHTML=expanded?icon('ChevronDown'):icon('SlidersHorizontal')+'<span>Adjust</span>';
  }
  function help(){
    const commands=phone?[['Move','Left stick'],['Turn','Drag across the view'],['Zoom','Pinch the view'],['Reset zoom','Tap the zoom value'],['Sprint','Double chevron'],['Jump','Up arrow'],['Gestures','Hand icon'],['Tumble','Gestures → Tumble'],['Ride','Menu → Cycle'],['Dismount','Bike icon'],['Brake','Hold stop'],['Enter or use','Tap the prompt'],['Take a shot','Hold, then release'],['More options','Menu at top left']]:
      [['Move','W A S D'],['Look around','Click or drag'],['Release pointer','Esc'],['Walk slowly','Alt'],['Sprint','Shift'],['Jump','Space'],
        ['Zoom','Wheel or + / −'],['Reset camera','Home or middle click'],
        ['First or third person','V'],['Ride or dismount','Y'],['Pedal and steer','W + A / D'],['Brake','S or Space'],['Enter or interact','E'],['Building directory','B'],['Leave or end activity','X'],['Menu','H'],
        ['Map','M'],['Light & style','T'],['Adjust clock','< >'],['Multiplayer','N'],['Activities','G'],['Gestures','Z'],['Tumble','Shift + Z'],
        ['Fly','O'],['Drone up or down','E / Q'],['Pause a flight','Space'],['Photo mode','P'],['Save a photo','C'],['Journal','J'],
        ['Toggle controls','U'],['Torch','F'],['GPS','L'],['Settings','K'],['Frame counter or retry','R']];
    if(social.voice.joined)commands.push(phone?['Mute or unmute','Mic icon']:['Push to talk','Hold `']);
    return '<div class="keys">'+commands.map(([label,key])=>'<div><span>'+label+'</span><kbd>'+esc(key)+'</kbd></div>').join('')+'</div>'+
      paragraph('Good plays earn skill points. Keep going for up to 5×, or '+(phone?'tap Bank':'press B')+' to save the points and reset the multiplier. A miss costs only unsaved points. Finishing the round saves the rest. Your match score stays separate.')+
      paragraph('On a gamepad, move with the left stick, look with the right, jump with A, run with L3 or the right bumper. Scroll to change camera distance.');
  }
  function about(){
    return '<div class="line-art"><img src="./art/crest.png" alt="" width="84"></div>'+
      '<h3>Nitkkr Nav</h3>'+
      paragraph('An independent student project by NITKKR Labs. Some locations and interiors are approximate.')+
      h('Credits')+
      paragraph('<a href="https://github.com/keshav0479" target="_blank" rel="noopener noreferrer">@keshav0479</a> · Creative direction, campus layout corrections and playtesting.')+
      paragraph('Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL. Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.')+
      paragraph('<a href="./CREDITS.md" target="_blank" rel="noopener">Full credits and licences</a>')+
      h('Privacy')+paragraph('GPS stays on this device. Weather uses a fixed campus location. This browser saves your name, visits and settings. Multiplayer shares your name, avatar, movement and scores.');
  }
  function gps(){
    return '<div class="gps-art">'+icon('LocateFixed',37)+'</div>'+
      paragraph('Use your location to follow the map on campus. Tracking stops off campus or when the signal expires.')+
      paragraph('Your location stays on this device. GPS leaves multiplayer and pauses the journal. Stop GPS to return to your last position.')+
      paragraph('Requires HTTPS or localhost. Routes are approximate.')+
      btn('confirmGPS','Use my location','LocateFixed','primary full');
  }
  const render={menu,avatar:closet.html,weather:conditions,flights:flightList,photo,games,clubs:clubs.html,football,gestures,journal,building:directory,social:room.html,help,settings,graphics,about,gps};
  function show(key,data,from){
    if(key==='clubs')clubs.show();
    if(key==='building'&&indoor.current){block=indoor.current.section?.wing||0;floor=indoor.current.level;}
    if(key==='weather'&&['scene','art','time'].includes(data))skyTab=data;
    if(key==='weather')showMore=extraLooks.some(t=>t.id===climate.state().art.id);
    if(key==='graphics')q=mode;
    el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','panel-title');
    if(key==='map'){
      const tab=['saved','visited','hostel'].includes(data);
      el.innerHTML=app.atlas.render();
      app.atlas.mount(tab?null:data,tab?data:'all');
      el.querySelector('[data-act=mapClose]').focus({preventScroll:true});
      return;
    }
    const label=key==='building'&&indoor.current?indoor.current.destination?.name||indoor.current.entry.name:captions[key];
    const lens=key==='photo';
    if(lens)baseFov=r.camera.fov;
    el.innerHTML='<section class="sheet"><header class="sheet-top">'+
      (from?tool('back','ArrowLeft','Back to '+captions[from],'ghost'):'')+'<h2 id="panel-title">'+esc(label)+'</h2>'+
      (lens?tool('lensPanel','ChevronDown','Hide photo settings','ghost','id="lens-panel" aria-controls="panel-body"'):'')+close()+'</header>'+
      '<div class="scroll sheet-content" id="panel-body"></div>'+
      (lens?'<footer class="actions">'+btn('resetLens','Reset','RotateCcw','ghost')+
        btn('grab','Save photo','Camera','primary','aria-keyshortcuts="C"')+'</footer>':'')+'</section>';
    refresh(key);
    if(key==='gestures')bindGestures($('panel-body'));
    if(lens){
      document.body.classList.toggle('composition',captureGrid);
      expandLens(!matchMedia('(max-width:700px), (max-height:550px)').matches);
    }
    $('close-panel')?.focus({preventScroll:true});
  }
  function refresh(key=app.panel){
    const root=$('panel-body');
    if(!root||!render[key])return;
    const pos=root.scrollTop;
    const action=root.contains(document.activeElement)&&document.activeElement.dataset.act;
    root.innerHTML=render[key]();
    const dates=$('date-controls');
    if(dates)dates.ontoggle=()=>{if(dates.isConnected)dayOptions=dates.open;};
    const styles=$('more-looks');
    if(styles)styles.ontoggle=()=>{if(styles.isConnected)showMore=styles.open;};
    if(key==='social')room.mount();
    if(key==='avatar')closet.mount();
    if(key==='building'){
      $('room-find')?.addEventListener('submit',e=>{
        e.preventDefault();
        const n=+$('number').value;
        if(n>=1&&n<=indoor.current.entry.profile.rooms){app.close();indoor.change({room:n});}
      });
    }
    root.scrollTop=pos;
    if(action)all('[data-act]',root).find(b=>b.dataset.act===action)?.focus({preventScroll:true});
  }
  function socialChanged(s){
    if(app.panel==='social'){
      if(document.activeElement?.closest('#join-form')&&s.status==='offline')return;
      refresh();
    }
    if(app.panel==='gps'&&!locate.on&&locate.invalid)refresh();
  }
  function sky(){
    if(app.panel==='weather'&&!hover&&document.activeElement?.id!=='sim-day')refresh();
  }
  function tick(dt){
    if(app.panel==='avatar'){closet.tick(dt);return;}
    lastTick+=dt;if(lastTick<.32)return;lastTick=0;
    if(app.panel==='social')room.tick();
    if(app.panel==='clubs')clubs.tick();
    if(app.panel==='photo'&&!app.zoom&&$('fov')){
      // A rotation can change the chase camera's natural field of view.
      const n=Math.round(r.camera.fov);
      if(n!==Math.round(baseFov)){
        baseFov=n;
        $('fov').value=n;paintRange($('fov'));setText($('fov-value'),n+'°');
      }
    }
    if(app.panel==='graphics'&&$('stats')){
      const rate=pixels.rate>0?'  ·  '+Math.round(pixels.rate)+' fps  ·  '+Math.round(pixels.p95)+' ms p95':'';
      const coverage=frame.msaa?' · '+frame.msaa+'× AA':'';
      setText($('stats'),liveLevel()+coverage+'  ·  '+r.canvas.width+' × '+r.canvas.height+rate);
    }
    if(app.panel==='weather'&&!hover&&$('time')){
      const s=climate.state();
      const time=$('time');
      time.value=s.hour;paintRange(time);setText($('time-value'),clockText(s.hour));
    }
  }
  function action(k,v,more,button){
    switch(k){
      case 'toggle':{
        const enabled=button.getAttribute('aria-checked')!=='true';
        app.prefer(v,enabled);refresh();break;
      }
      case 'dress':closet.action(v,more,button);break;
      case 'club':clubs.visit(v,more);break;
      case 'skyTab':
        skyTab=v;refresh();$('panel-body').scrollTop=0;break;
      case 'art':
        showMore=extraLooks.some(t=>t.id===v);
        set('art',v);climate.art(v,climate.state().strength||1);set('artStrength',climate.state().strength);
        frame.cut();
        if(app.panel==='photo')refresh();
        break;
      case 'theme':climate.theme(v);break;
      case 'weather':climate.weather(v);break;
      case 'live':{
        const s=climate.state();climate.live(!(s.live||s.requested));break;
      }
      case 'clock':climate.setClock(!climate.state().sync);break;
      case 'walk':app.route(byId(v));break;
      case 'quality':q=v;refresh();break;
      case 'restart':{
        set('quality',q);
        const url=new URL(location.href);
        url.searchParams.delete('quality');url.searchParams.delete('join');url.searchParams.delete('dpr');
        if(!app.home&&!locate.on){
          const p=indoor.current?.entry.id||app.wasHere;
          if(p&&app.atlas.lookup.has(p))url.searchParams.set('place',p);
          url.searchParams.set('skip','1');
        }
        location.replace(url.href);break;
      }
      case 'auto':pixels.setAuto(!pixels.auto);refresh();break;
      case 'wet':frame.wetLens=frame.wetLens?0:1;refresh();break;
      case 'lensPanel':expandLens($('panel-body').hidden);break;
      case 'eyeFocus':
        frame.eyeFocus=!frame.eyeFocus;
        if(frame.eyeFocus&&frame.blur===0)frame.blur=.6;
        refresh();break;
      case 'torch':frame.lamp=frame.lamp?0:1;refresh();break;
      case 'grid':captureGrid=!captureGrid;document.body.classList.toggle('composition',captureGrid);refresh();break;
      case 'resetLens':app.resetLens();document.body.classList.toggle('composition',captureGrid);climate.setEV(0);refresh();break;
      case 'fps':r.showRate(!$('rate'));refresh();break;
      case 'space':app.close();indoor.change({space:v,level:floor});break;
      case 'section':app.close();indoor.change({section:+v});break;
      default:room.action(k,v);break;
    }
  }
  el.addEventListener('input',e=>{
    const {id,value,type}=e.target,v=+value;
    if(type!=='range')return;
    paintRange(e.target);
    let label='';
    hover=true;
    try{
      switch(id){
        case 'strength':climate.art(climate.state().art.id,v);set('artStrength',v);label=pct(v);break;
        case 'time':climate.pass(0);climate.hour(v,true);label=clockText(v);break;
        case 'volume':sound.level(v);label=pct(v);break;
        case 'framing':label=r.framing.change(v,true);break;
        case 'sensitivity':input.sensitivity=v*.0022;set('sensitivity',v);label=v.toFixed(1)+'×';break;
        case 'resolution':label=pct(v);break;
        case 'detail':frame.sharpen=v;label=pct(v);break;
        case 'fov':app.setZoom(v);label=v+'°';break;
        case 'ev':climate.setEV(v);label=v.toFixed(1)+' EV';break;
        case 'focus':frame.focus=v;label=v.toFixed(1)+' m';break;
        case 'bokeh':frame.blur=v;label=pct(v);break;
      }
      setText($(id+'-value'),label);
    }finally{hover=false;}
  });
  el.addEventListener('change',e=>{
    const {id,value}=e.target;
    switch(id){
      case 'time':climate.hour(+value);break;
      case 'sim-day':{
        if(climate.calendar(value))refresh();
        else e.target.value=climate.state().date;
        break;
      }
      case 'lapse':climate.pass(+value);break;
      case 'resolution':pixels.setScale(+value);break;
      case 'block':block=+value;refresh();break;
      case 'floor':floor=+value;refresh();break;
    }
  });
  return {show,refresh,sky,social:socialChanged,tick,action,knows:k=>Object.hasOwn(captions,k)};
}
