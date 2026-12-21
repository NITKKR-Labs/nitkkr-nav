import {$,all,get,set,esc,icon,tool,btn,jump,toggle,slider,clamp,duration,two,setText} from './common.js';
import {wardrobe} from './wardrobe.js';
import {makeRoomPanel} from './room-panel.js';
import {ART} from '../experience/art.js';
import {THEMES,WEATHER,clockText} from '../experience/seasons.js';
import {CHAPTERS,flights} from '../experience/drone.js';
import {EMOTES} from '../social/index.js';
import {ACTIVITIES,TABLE_TENNIS} from '../activities/index.js';
import {floorName,USES,fixedFloor} from '../indoors/directory.js';

const captions={
  menu:'Explore',weather:'Light & style',flights:'Drone flights',photo:'Photo mode',games:'Activities',football:'Football',
  avatar:'Avatar',social:'Multiplayer',journal:'Journal',building:'Directory',gestures:'Gestures',settings:'Settings',
  help:'Controls',about:'About',gps:'Follow my GPS',graphics:'Graphics',map:'Map',
};
const SLALOM={id:'slalom',name:'Cycle slalom',description:'Ride through 12 gates'};
const paths={
  slalom:'Bike',siemens:'Settings',mechanics:'Activity',data:'ChartNoAxesColumn',ccn:'Grid2X2',electrical:'Lightbulb',
  cricket:'Cricket',swimming:'Waves',pool:'Waves',circuit:'Activity',treadmill:'Timer',basketball:'Basketball',football:'Football',fours:'Football',evening:'Eye','first-touch':'Target','room-football':'Users',track:'Timer',tag:'Flag',tabletennis:'Bat',
  wing:'BedSingle',mess:'Utensils',study:'BookOpen',library:'LibraryBig',games:'Gamepad2',gym:'Activity',guest:'BedSingle',
  class:'GraduationCap',lounge:'Armchair',theatre:'Landmark',workshop:'Settings',sports:'Volleyball',office:'Building2',
  market:'Store',stage:'Music2',computing:'Grid2X2',cafe:'Coffee',clinic:'Activity',lab:'Lightbulb',seminar:'Users',
};
const levels={low:'Lite',medium:'Balanced',high:'High',ultra:'Ultra'};
const grades={low:'Lightest vegetation and lighting. Recommended on phones.',medium:'A lighter sky, shadows and reflections.',
  high:'Detailed surfaces and reflections with more lighting samples.',ultra:'Multisampled edges and finer indirect light for powerful GPUs.'};
const badge=(label,alt='')=>'<span class="badge '+alt+'">'+esc(label)+'</span>';
const h=t=>'<h4 class="caption">'+esc(t)+'</h4>';
const check=(act,text,on,style='')=>btn(act,text,'','pick '+style,'aria-pressed="'+!!on+'"');
const paragraph=t=>'<p class="caption-text">'+t+'</p>';
const pct=v=>Math.round(v*100)+'%';
const options=(items,id)=>items.map(([key,text])=>'<option value="'+esc(key)+'" '+(''+key===''+id?'selected':'')+'>'+esc(text)+'</option>').join('');
const select=(id,label,items,value)=>'<label class="choice" for="'+id+'">'+esc(label)+'<select id="'+id+'">'+options(items,value)+'</select></label>';
const close=()=>tool('dismiss','X','Close','ghost','id="close-panel"');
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
  const room=makeRoomPanel(r,app),closet=wardrobe(r,app);
  let q=quality,block=0,floor=0,hover=false,lastTick=0,frameDrag=null,cycle=0,captureGrid=true;
  let skyTab='scene';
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
        ['map','Map','Map','M'],['weather','SunMoon','Light & style','T'],['flights','Drone','Drone flights','O'],
        ['social','Users',online?'Room · '+(state().peers.length+1):'Multiplayer','N'],['games','Gamepad2','Activities','G'],['photo','Camera','Photo mode','P']
      ].map(([key,mark,text,k])=>'<button data-act="panel/'+key+'">'+icon(mark,23)+'<span>'+esc(text)+'</span><kbd>'+k+'</kbd></button>').join('')+'</div>'+
      (!p&&!game.id&&!app.drone.mode&&!locate.on?jump('cycle',r.cycle.active?'Dismount':'Cycle','Bike',r.cycle.active?Math.round(r.cycle.state.distance)+' m this ride':'','Y'):'')+
      jump('panel/journal','Journal','Stamp',app.visitedCount()+' / '+places.list.length+' places visited','J')+
      jump('panel/avatar','Avatar','UserRound')+jump('panel/gestures','Gestures','Hand','','Z')+
      jump('gps',locate.on?'Stop GPS':'Follow my GPS','LocateFixed',locate.on?locate.status:'','L')+
      jump('panel/settings','Settings','Settings','','K')+jump('panel/help','Controls','Keyboard','','?')+
      jump('home','Title screen','House',online?'Leaves your multiplayer room':'');
  }
  function activityRow({id,name,description},action='game/'+id){
    return '<button class="activity" data-act="'+action+'">'+
      '<span class="game-glyph '+id+'">'+icon(paths[id],22)+'</span><span><strong>'+esc(name)+'</strong>'+
      '<span>'+esc(description)+'</span></span>'+icon('ChevronRight',16)+'</button>';
  }
  function games(){
    return activityRow({id:'football',name:'Football',description:'4v4, passing and penalties'},'panel/football')+
      [...ACTIVITIES.filter(a=>a.sport!=='football'),SLALOM,TABLE_TENNIS].map(a=>activityRow(a)).join('');
  }
  function football(){
    return ACTIVITIES.filter(a=>a.sport==='football').map(a=>activityRow(a)).join('')+
      activityRow({id:'evening',name:'Watch',description:'Evening practice'});
  }
  function gestures(){
    return '<div class="gesture-grid">'+EMOTES.map((o,i)=>btn('gesture/'+o.id,o.label,['Hand','PartyPopper','Music2','Pointer','Sparkles','Armchair'][i])).join('')+'</div>';
  }
  function reading(s){
    const m=s.sun.alt<-.83?s.moon:s.sun;
    return (m===s.sun?'Sun':'Moon')+' · '+(m.alt<-.83?'below horizon':Math.round(m.az)%360+'° bearing · '+Math.max(0,Math.round(m.alt))+'° up')+
      (m===s.moon?' · '+pct(s.moonlight)+' lit':'')+' · IST';
  }
  function conditions(){
    const s=climate.state();
    const w=s.weather;
    const style=skyTab==='art',scene=skyTab==='scene';
    const tabs='<div class="sky-tabs" role="group" aria-label="World settings">'+
      [['scene','Scenes'],['art','Art style'],['time','Weather']].map(([id,name])=>
        check('skyTab/'+id,name,skyTab===id)).join('')+'</div>';
    const fav=style?s.art.id:s.theme.id;
    const tiles=style?ART:THEMES.filter(t=>!t.style);
    const looks=skyTab==='time'?'':'<div id="looks" class="looks">'+tiles.map(t=>
      '<button type="button" data-act="'+(style?'art/':'theme/')+t.id+'" aria-pressed="'+(t.id===fav)+'" title="'+esc(t.detail||t.name)+'">'+
      '<span style="background-image:url(./art/'+(style?'style':'look')+'-'+t.id+'.webp)">'+
      (t.id===fav?icon('Check',16):'')+'</span>'+esc(t.name)+'</button>').join('')+'</div>';
    const time=slider('time','Time of day',0,23.983,.0166667,s.hour,clockText(s.hour));
    if(style)return tabs+looks+'<div class="art-detail">'+esc(s.art.detail)+'</div>'+
      (s.art.code?slider('strength','Style intensity',0,1,.01,s.strength,pct(s.strength)):'')+
      slider('ev','Exposure',-1.5,1.5,.05,s.userEv,s.userEv.toFixed(1)+' EV');
    if(scene)return tabs+looks+'<div class="rule"></div>'+time+
      jump('skyTab/art','Art style','Palette',s.art.name)+
      jump('skyTab/time',s.live?'Live campus weather':w.name,w.icon,s.sync?'India time':'Weather and time lapse')+
      (state().isHost?btn('shareSky','Suggest this sky to friends','SunMoon','ghost full'):'');
    return tabs+
      toggle('live','Live campus weather',s.live||s.requested,'CloudSunRain',s.requested?'Getting current conditions…':
        s.live?(s.stale?'Last reading · ':'')+Math.round(w.temp)+' °C · '+w.humidity+'% humidity · '+w.wind.toFixed(1)+' m/s wind':
        s.stale?'Couldn’t fetch the forecast. Tap to retry.':'Current conditions in Kurukshetra')+
      toggle('clock','India time',s.sync,'Clock3',s.sync?'Synced to IST':'')+
      '<div class="calendar"><label for="sim-day">Campus date</label>'+
        '<input type="date" id="sim-day" value="'+esc(s.date)+'" min="1900-01-01" max="2099-12-31"'+(s.sync?' disabled':'')+'></div>'+
      time+
      '<div class="daylight" aria-label="Local daylight">'+
        [['rise','Sunrise'],['noon','Solar noon'],['set','Sunset']].map(([key,label])=>
          '<div><span>'+label+'</span><b>'+clockText(s.daylight[key])+'</b></div>').join('')+'</div>'+
      '<p class="sky-reading" id="sky-reading">'+reading(s)+'</p>'+
      select('lapse','Time lapse',[[0,'Off'],[.25,'15 min per minute'],[1,'1 hour per minute'],[4,'4 hours per minute'],[12,'12 hours per minute']],s.pass)+
      h('Weather')+'<div class="weather-options">'+WEATHER.map(o=>btn('weather/'+o.id,o.name,o.icon,'pick','aria-pressed="'+(o.id===w.id)+'"')).join('')+'</div>'+
      paragraph('<a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener">Open-Meteo</a> updates every 15 minutes. Manual weather turns off live updates.')+
      (state().isHost?btn('shareSky','Suggest this sky to friends','SunMoon','ghost full'):'');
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
    return jump('panel/graphics','Graphics','SlidersHorizontal',levels[quality]+(pixels.auto?' · Adaptive':''))+
      (document.fullscreenEnabled?jump('fullscreen',document.fullscreenElement?'Exit full screen':'Full screen','Expand'):'')+
      toggle('audio','Ambient sound',sound.enabled,sound.enabled?'Volume2':'VolumeX')+
      (sound.enabled?slider('volume','Volume',0,1,.05,sound.volume,pct(sound.volume)):'')+
      toggle('toggle/reduced','Reduced motion',r.reduced(),'Wind','Less camera motion and fewer particles')+
      toggle('toggle/minimap','Mini-map',app.miniMap,'Map')+
      toggle('toggle/third','Third person',r.isThird(),'PersonStanding')+
      slider('sensitivity','Look sensitivity',.3,3,.1,input.sensitivity/.0022,(input.sensitivity/.0022).toFixed(1)+'×')+
      h('People')+toggle('toggle/crowd','Campus life',state().crowd,'Users','Simulated pedestrians and cyclists')+
      toggle('toggle/student','Student avatar',state().student,'UserRound','Switch off for the travelling cloak')+
      jump('panel/avatar','Customise avatar','Palette')+
      jump('panel/help','Controls','Keyboard')+jump('panel/about','About & credits','Info');
  }
  function graphics(){
    return '<div class="quality-list">'+Object.keys(levels).map(id=>check('quality/'+id,levels[id],q===id)).join('')+'</div>'+
      paragraph(grades[q])+
      (q!==quality?btn('restart','Restart with '+levels[q]+' graphics','RotateCcw','primary full')+
        paragraph('Reloads the campus and leaves any shared room.'):'')+
      h('Live settings')+
      toggle('auto','Adaptive resolution',pixels.auto,'Activity','Responds to sustained frame drops')+
      (frame.hdr&&quality!=='low'?toggle('toggle/effects','Indirect light',frame.features,'Sun','Soft shadows, reflections and sunbeams'):'')+
      slider('resolution','Render scale',.5,1.35,.05,pixels.scale,pct(pixels.scale))+
      slider('detail','Sharpening',0,.85,.05,frame.sharpen,pct(frame.sharpen))+
      toggle('wet','Raindrops on lens',!!frame.wetLens,'Droplets')+
      toggle('fps','Frame counter',!!$('rate'),'ChartNoAxesColumn')+
      '<div class="stats" id="stats"></div>';
  }
  function photo(){
    const ev=climate.state().userEv;
    return slider('fov','Field of view',20,92,1,Math.round(app.zoom||r.camera.fov),Math.round(app.zoom||r.camera.fov)+'°')+
      slider('ev','Exposure',-1.6,1.6,.05,ev,ev.toFixed(1)+' EV')+
      slider('focus','Focus distance',.65,60,.05,frame.focus,frame.focus.toFixed(1)+' m')+
      slider('bokeh','Lens blur',0,1,.05,frame.blur,pct(frame.blur))+
      toggle('grid','Grid',captureGrid,'Grid2X2')+
      toggle('torch','Torch',!!frame.lamp,'Flashlight')+
      '<div class="actions">'+btn('resetLens','Reset','RotateCcw','ghost')+btn('grab','Save photo','Camera','primary')+'</div>'+
      paragraph('The photo contains only the 3D scene. Press C while exploring to save a quick shot.');
  }
  function help(){
    const commands=phone?[['Move','Left stick'],['Turn','Drag across the view'],['Sprint','Double chevron'],['Jump','Up arrow'],['Ride or dismount','Cycle icon'],['Brake','Hold stop'],['Enter or use','Tap the prompt'],['Take a shot','Hold, then release'],['More options','Menu at top left']]:
      [['Move','W A S D'],['Look around','Click or drag'],['Release pointer','Esc'],['Walk slowly','Alt'],['Sprint','Shift'],['Jump','Space'],
        ['First or third person','V'],['Ride or dismount','Y'],['Pedal and steer','W + A / D'],['Brake','S or Space'],['Enter or interact','E'],['Building directory','B'],['Leave or end activity','X'],['Menu','H'],
        ['Map','M'],['Time & weather','T'],['Adjust clock','< >'],['Multiplayer','N'],['Activities','G'],['Gestures','Z'],
        ['Fly','O'],['Drone up or down','E / Q'],['Pause a flight','Space'],['Photo mode','P'],['Save a photo','C'],['Journal','J'],
        ['Toggle controls','U'],['Torch','F'],['GPS','L'],['Settings','K'],['Frame counter or retry','R']];
    return '<div class="keys">'+commands.map(([label,key])=>'<div><span>'+label+'</span><kbd>'+esc(key)+'</kbd></div>').join('')+'</div>'+
      paragraph('On a gamepad, move with the left stick, look with the right, jump with A, run with L3 or the right bumper. Scroll to change camera distance.');
  }
  function about(){
    return '<div class="line-art"><img src="./truss.svg" alt="" width="78"></div>'+
      '<h3>NIT Kurukshetra</h3>'+
      paragraph('Based on drone surveys, campus walks and institute records. Interiors, room numbers and some locations are approximate. Check access with the institute.')+
      h('Attribution')+
      paragraph('Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL. Current weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.')+
      paragraph('Built with Three.js, Rapier and the local painted campus project. Materials include CC0 work from Poly Haven and ambientCG. See <a href="./CREDITS.md" target="_blank" rel="noopener">project credits</a> and <a href="./references.html" target="_blank" rel="noopener">field notes</a>.')+
      h('Privacy')+paragraph('GPS stays on this device. Weather uses a fixed campus location. This browser saves your name, visits and settings. Multiplayer shares your name, avatar, movement and scores.');
  }
  function gps(){
    return '<div class="gps-art">'+icon('LocateFixed',37)+'</div>'+
      paragraph('Use your location to follow the map on campus. Tracking stops off campus or when the signal expires.')+
      paragraph('Your location stays on this device. GPS leaves multiplayer and pauses the journal. Stop GPS to return to your last position.')+
      paragraph('Requires HTTPS or localhost. Routes are approximate.')+
      btn('confirmGPS','Use my location','LocateFixed','primary full');
  }
  const render={menu,avatar:closet.html,weather:conditions,flights:flightList,photo,games,football,gestures,journal,building:directory,social:room.html,help,settings,graphics,about,gps};
  function show(key,data,from){
    if(key==='building'&&indoor.current){block=indoor.current.section?.wing||0;floor=indoor.current.level;}
    if(key==='weather'&&['scene','art','time'].includes(data))skyTab=data;
    if(key==='graphics')q=quality;
    el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','panel-title');
    if(key==='map'){
      const tab=['saved','visited','hostel'].includes(data);
      el.innerHTML=app.atlas.render();
      app.atlas.mount(tab?null:data,tab?data:'all');
      el.querySelector('[data-act=mapClose]').focus({preventScroll:true});
      return;
    }
    const label=key==='building'&&indoor.current?indoor.current.destination?.name||indoor.current.entry.name:captions[key];
    el.innerHTML='<section class="sheet"><header class="sheet-top">'+
      (from?tool('back','ArrowLeft','Back to '+captions[from],'ghost'):'')+'<h2 id="panel-title">'+esc(label)+'</h2>'+close()+'</header>'+
      '<div class="scroll sheet-content" id="panel-body"></div></section>';
    refresh(key);
    if(key==='photo')document.body.classList.toggle('composition',captureGrid);
    $('close-panel')?.focus({preventScroll:true});
  }
  function refresh(key=app.panel){
    const root=$('panel-body');
    if(!root||!render[key])return;
    const pos=root.scrollTop;
    root.innerHTML=render[key]();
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
    if(app.panel==='graphics'&&$('stats'))setText($('stats'),r.canvas.width+' × '+r.canvas.height+'  ·  '+Math.round(frame.stats.triangles/1000)+'k triangles  ·  '+frame.stats.calls+' draws');
    if(app.panel==='weather'&&!hover&&$('time')){
      const s=climate.state();
      $('time').value=s.hour;setText($('time-value'),clockText(s.hour));
      if($('sky-reading'))setText($('sky-reading'),reading(s));
    }
  }
  function action(k,v,more,button){
    switch(k){
      case 'toggle':{
        const enabled=button.getAttribute('aria-checked')!=='true';
        app.prefer(v,enabled);refresh();break;
      }
      case 'dress':closet.action(v,more,button);break;
      case 'skyTab':
        skyTab=v;refresh();$('panel-body').scrollTop=0;break;
      case 'art':
        set('art',v);climate.art(v,climate.state().strength||1);set('artStrength',climate.state().strength);break;
      case 'theme':climate.theme(v,true);break;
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
        url.searchParams.delete('quality');url.searchParams.delete('join');
        if(!app.home&&!locate.on){
          const p=indoor.current?.entry.id||app.wasHere;
          if(p&&app.atlas.lookup.has(p))url.searchParams.set('place',p);
          url.searchParams.set('skip','1');
        }
        location.replace(url.href);break;
      }
      case 'auto':pixels.setAuto(!pixels.auto);refresh();break;
      case 'wet':frame.wetLens=frame.wetLens?0:1;refresh();break;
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
    let label='';
    hover=true;
    try{
      switch(id){
        case 'strength':climate.art(climate.state().art.id,v);set('artStrength',v);label=pct(v);break;
        case 'time':climate.pass(0);climate.hour(v,true);label=clockText(v);break;
        case 'volume':sound.level(v);label=pct(v);break;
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
