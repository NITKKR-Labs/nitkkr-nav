import {$,all,get,set,esc,tool,btn,icon,copy,dist,clamp} from './common.js';
import {createAtlas} from './atlas.js';
import {createHUD} from './hud.js';
import {dogMenu} from './companion.js';
import {makePanels} from './panels.js';
import {installControls} from './controls.js';
import {prepareSteps,stepsReady} from '../social/freestyle.js';
import {STEPS} from '../social/steps.js';
import {createFlight} from '../experience/drone.js';
import {viewNotesEnabled,canCopyView,viewNote,reviewPosition} from '../experience/view-note.js';
import {PORTALS,portalSky,portalView} from '../experience/portals.js';
import {site,contains} from './cartography.js';
import {inForecourtParking} from '../campus/architecture/ae-layout.js';
import {groups,focusOf} from '../indoors/directory.js';
import './game.css';
import './atlas.css';
import './surfaces.css';

const wrap180=a=>Math.atan2(Math.sin(a),Math.cos(a));
const byId=(items,id)=>items.find(p=>p.id===id);
function textSet(key){
  const values=get(key,[]);
  return new Set(Array.isArray(values)?values.filter(s=>typeof s==='string'):[]);
}
export function createUI(r,boot) {
  const {params,player,camera,canStand,arriveAt,climate,activities,social,locate,indoor,guide,places,directory,
    phone,frame,canvas,input,pixels,release,isThird,setThird,notify,stepped}=r;
  const el=$('modal'),body=document.body,sound=boot.sound,totals=boot.totals;
  const headless=stepped&&!params.has('hud');
  let home=!stepped&&!params.has('skip'),panel='',portal=boot.choice,showing=null,hover=0;
  let selected=null,zoomOverride=0,frameAt=0,previousScore=0,nearTimer=0;
  let arrival=null;
  let roomCount=0,homeOpener=null,flashId=0,lastWhere='',capture=false;
  const trail=[];
  let clean=false,story=0;
  const saved=textSet('saved'),visited=textSet('visited');
  const app={
    get home(){return home;},get paused(){return home||!!panel;},get panel(){return panel;},get arriving(){return !!arrival;},
    get view(){return home?showing:drone.view;},get near(){return selected;},
    get miniMap(){return mini;},get hud(){return hud;},get zoom(){return zoomOverride;},
    get wasHere(){return lastWhere;},get clock(){return story;},
    open,close,back,startup,homeAction,showPortal,travel,enter,route,bookmark,share,dispatch,act,stopGame,
    before,after,atCamera,arriveCamera,onSocial,onInside,onClimate,onGame,onGPS,visited,saved,headless,sound,
    visit,where,actionPrompt,isClean:()=>clean,visitedCount:()=>places.list.reduce((n,p)=>n+visited.has(p.id),0),
    prefer,selectPlace,fly,land,play,gesture,findFriend,grab,toggleGPS,resetLens,
    setZoom:v=>zoomOverride=+v,refresh:()=>{if(panel)panels.refresh(panel);}
  };
  let mini=get(phone?'miniMobile':'minimap',!phone);
  const drone=app.drone=createFlight(r,()=>hud?.flight()),atlas=app.atlas=createAtlas(r,app);
  const hud=createHUD(r,app),panels=makePanels(r,app);
  app.dog=dogMenu(r,app,()=>totals?.once('use_dog'));
  let noteButton;
  if(viewNotesEnabled(location.hostname,params)&&!headless){
    noteButton=document.createElement('button');
    noteButton.id='copy-view';
    noteButton.className='glass';
    noteButton.type='button';
    noteButton.hidden=true;
    noteButton.dataset.act='copyView';
    noteButton.title='Copy game camera and lighting';
    noteButton.innerHTML=icon('Copy',15)+'Copy view'+(phone?'':'<kbd>I</kbd>');
    $('hud-top').append(noteButton);
  }
  const controls=installControls(r,app);
  function startup(){
    body.classList.toggle('touch',phone);
    body.classList.toggle('headless',headless);
    body.classList.toggle('calm',r.reduced());
    body.classList.remove('testing');
    if(!stepped){
      if(!params.has('view'))setThird(get('third',true));
      social.setStudent(get('student',true));social.setCrowd(get('crowd',true));
      social.setColor(get('color',social.getState().color));
      const savedLook=get('look',null);
      // Older looks included a backpack automatically, even when only the
      // haircut or shirt changed. Keep the outfit and require an explicit choice.
      if(savedLook&&typeof savedLook==='object'&&!Array.isArray(savedLook)){
        social.setLook({...savedLook,pack:savedLook.pack===true&&get('backpack',false)===true});
      }
      input.sensitivity=clamp(+get('sensitivity',1),.3,3)*.0022;
      if(get('effects',true)===false)frame.features=false;
    }
    if(home)showPortal(portal);
    else{
      body.classList.remove('home');
      body.classList.add('playing');
      const p=atlas.lookup.get(params.get('place'));
      if(p?.arrive){
        travel(reviewPosition(location.hostname,params,p));
        const n=Number(params.get('room'));
        if(params.has('inside')&&atlas.entry(p)){
          if(n>0&&n<=atlas.entry(p).profile?.rooms)indoor.enter(code(p),{room:n,space:'wing'});
          else{
            const selection={space:params.get('inside')};
            if(params.has('level'))selection.level=Number(params.get('level'))||0;
            if(selection.space==='wing'&&params.has('section'))selection.section=Number(params.get('section'))||0;
            indoor.enter(code(p),selection);
          }
        }
      }
      if(params.get('flight'))fly(params.get('flight'),Number(params.get('time'))||0);
      if(!stepped&&params.get('panel'))open(params.get('panel'));
    }
    setInput();
    hud.refresh();
    // The first draw paints the entire 2,048 m campus onto the cached
    // base. Do that once before the arrival camera starts moving.
    if(mini&&!stepped)atlas.map.mini();
  }
  function prefer(key,value){
    set(phone&&key==='minimap'?'miniMobile':key,value);
    if(key==='minimap')mini=value;
    if(key==='reduced'){r.setReduced(value);body.classList.toggle('calm',value);}
    if(key==='student')social.setStudent(value);
    if(key==='crowd')social.setCrowd(value);
    if(key==='effects')frame.features=value&&frame.hdr;
    if(key==='third')setThird(value);
    if(key==='color')social.setColor(value);
    hud.refresh();
  }
  function showPortal(i){
    const p=PORTALS[i]||PORTALS[0];
    hover=0;portal=i;showing={...p.view};
    if(portalSky(params))climate.portal(p);
    body.classList.remove('live-poster');
    frameAt=0;
  }
  function portalPlace(i){
    const {id,arrive}=PORTALS[i],place=atlas.lookup.get(id);
    // The map keeps its normal, route-tested arrival by the footpath.
    return arrive&&place?{...place,arrive}:place;
  }
  function homeAction(a,i){
    if(panel)return;
    if(a==='start'){
      const link=atlas.lookup.get(params.get('place'));
      const p=link&&!PORTALS.some(scene=>scene.id===link.id)&&i===0?link:portalPlace(i);
      const walkIn=home&&!r.reduced()&&PORTALS[i].walkIn&&PORTALS[i].id===p?.id&&frameAt>=1;
      if(walkIn){
        const third=isThird();
        arrival={from:camera.position.clone(),look:camera.quaternion.clone(),fov:camera.fov,elapsed:0,third,
          lift:third ? PORTALS[i].lift || 0 : 0};
      }
      if(travel(p,walkIn))totals?.launch();
      if(params.has('inside')&&atlas.entry(p))enter(p);
      hud.teach();
    }else if(a==='map')open('map');
    else if(a==='social'||a==='settings'||a==='games')open(a);
  }
  function begin(travelling=false){
    // Travel already has a destination, including when it starts from
    // the title. Avoid resetting the walker at the portal a frame early.
    if(travelling&&!panel)canvas.focus({preventScroll:true});
    if(home){
      home=false;showing=null;
      body.classList.remove('home','live-poster');
      body.classList.add('playing');
      if(!travelling){
        const a=portalPlace(portal)?.arrive;
        if(a)arriveAt(a.x,a.z,a.face,0,false,a.lookUp);
      }
    }
    if(travelling&&!panel)setInput();
    else close();
    if(clean)setClean(false);
  }
  function resetLens(){
    frame.releaseLens();frame.focus=8;zoomOverride=0;
    body.classList.remove('composition');
  }
  function setInput(){
    $('note').classList.remove('on');
    release();controls.clear();
    input.blocked=app.paused;
    input.lockable=!phone&&!app.paused&&drone.mode!=='survey'&&activities.getState().id!=='tabletennis'&&activities.getState().phase!=='result';
    if(document.pointerLockElement===canvas&&!input.lockable)document.exitPointerLock?.();
  }
  function open(name,data,button=document.activeElement){
    if(!panels.knows(name))return;
    if(panel===name&&!data){close();return;}
    if(name==='photo'&&home)begin();
    if(!panel&&home)homeOpener=$('welcome').querySelector('[data-act="'+name+'"]');
    // A sheet can be reached from different places, including a filtered map.
    if(panel&&panel!==name)trail.push({name:panel,action:button?.dataset?.act,
      scroll:$('panel-body')?.scrollTop||0,data:panel==='map'?atlas.snapshot():null});
    showPanel(name,data);
  }
  function showPanel(name,data){
    if(name==='social')totals?.once('room_panel');
    if(name==='map')totals?.once('use_map');
    if(name==='photo')totals?.once('use_photo');
    if(name==='gestures')void prepareSteps();
    if(panel==='map')atlas.unmount();
    if(panel==='photo'&&name!=='photo')resetLens();
    panel=name;
    if(activities.getState().id)activities.release();
    clean=false;
    body.classList.remove('clean');
    body.classList.add('overlay');
    $('welcome').inert=true;$('play').inert=true;
    el.className=name==='map'?'map-mode':'panel-mode '+name+'-mode';
    el.hidden=false;
    panels.show(name,data,trail.at(-1)?.name);
    setInput();hud.refresh();
  }
  function back(){
    const from=trail.pop();
    if(!from)return close();
    showPanel(from.name,from.data);
    const content=$('panel-body');
    if(content)content.scrollTop=from.scroll;
    if(from.action){
      const button=all('[data-act]',el).find(node=>node.dataset.act===from.action);
      button?.focus({preventScroll:true});
      button?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  function close(){
    if(panel==='map')atlas.unmount();
    if(panel==='photo')resetLens();
    el.hidden=true;el.className='';el.replaceChildren();
    panel='';trail.length=0;
    $('welcome').inert=false;$('play').inert=false;
    body.classList.remove('overlay');
    setInput();hud.refresh();
    (home?homeOpener:canvas)?.focus({preventScroll:true});
    homeOpener=null;
  }
  function setClean(value){
    clean=value;body.classList.toggle('clean',clean);
    hud.refresh();
  }
  function flash(){
    const e=$('shutter');
    if(r.reduced())return;
    const id=++flashId;
    e.style.transition='none';e.style.opacity='.22';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(id===flashId){e.style.transition='opacity .33s';e.style.opacity='0';}
    }));
  }
  const code=p=>p?.entry?.label||p?.id||p?.label;
  function selectPlace(place){
    if(!place)return null;
    if(typeof place==='string')return atlas.lookup.get(place)||null;
    if(place.label)return site(place);
    return place;
  }
  function visit(p,voice=false){
    if(!p||p.id==='waypoint'||r.privateMode()||locate.on||stepped&&!params.has('hud'))return;
    // Count only named in-game destinations, never nearby walk-by stamps.
    if(!voice)totals?.place(p.id);
    lastWhere=p.id;
    if(!visited.has(p.id)){
      visited.add(p.id);set('visited',[...visited]);
      if(voice&&byId(places.list,p.id))hud.stamp(p);
    }
  }
  function bookmark(id){
    if(!id)return;
    if(saved.has(id)){saved.delete(id);notify('Removed from saved places');}
    else {saved.add(id);notify('Place saved');}
    set('saved',[...saved]);
  }
  async function copyView(){
    if(!noteButton||noteButton.hidden||app.paused)return;
    const note=viewNote(r);
    if(!note)return;
    if(await copy(note))notify('View copied');
    else window.prompt('Copy this view',note);
  }
  async function share(p){
    if(!p||p.id==='waypoint')return;
    const u=new URL(location.href);u.search='';u.hash='';
    u.searchParams.set('place',p.id);u.searchParams.set('skip','1');
    if(!isThird()){
      u.searchParams.set('view','first');
      u.searchParams.set('zoom',String(+r.framing.value.toFixed(3)));
    }else if(!indoor.streamed&&!social.getState().seat){
      u.searchParams.set('view','third');
      u.searchParams.set('distance',r.framing.value.toFixed(2));
    }
    if(indoor.current&&(indoor.current.entry===p.entry||indoor.current.entry.id===p.id||indoor.current.destination?.id===p.id)){
      u.searchParams.set('level',indoor.current.level);
      if(indoor.current.space==='wing')u.searchParams.set('section',indoor.current.section.index);
      u.searchParams.set('inside',indoor.current.space);
      if(indoor.current.room)u.searchParams.set('room',indoor.current.room.num);
    }
    const s=climate.state();u.searchParams.set('theme',s.theme.id);
    u.searchParams.set('art',s.art.id);u.searchParams.set('amount',String(s.strength));u.searchParams.set('weather',s.weather.id);
    u.searchParams.set('date',s.date);u.searchParams.set('hour',s.hour.toFixed(3));
    if(await copy(u.href))notify('Link copied');else window.prompt('Copy this view',u.href);
  }
  function stopGame(){
    if(r.cycle.state.slalom){r.cycle.dismount();hud.refresh();setInput();return;}
    if(activities.stop()){hud.refresh();setInput();}
  }
  function resetModes(){
    if(!indoor.streamed)r.seating.rise();
    r.cycle.dismount();
    if(locate.on)locate.stop();
    stopGame();drone.stop();guide.clear();
  }
  function travel(value,walkIn=false){
    const p=selectPlace(value);
    if(!p?.arrive)return notify('Choose a place with open ground nearby');
    if(!walkIn)arrival=null;
    resetModes();begin(true);
    const a=p.arrive;
    arriveAt(a.x,a.z,a.face||0,0,false,a.lookUp);
    lastWhere=p.id;visit(p);if(!walkIn)flash();nearTimer=0;
    selected=where();hud.refresh();
    if(p.id==='oat')notify('OAT under construction · Viewing from outside');
    return p;
  }
  function enter(value,settings){
    const p=selectPlace(value);
    const entry=p&&atlas.entry(p);
    if(!entry)return notify(p?.id==='oat'?'OAT under construction':'There is no indoor space at this pin');
    if(indoor.key&&indoor.current.entry===entry){
      begin();return indoor.change(settings||{destination:p,level:p.floor??0,space:focusOf(p)||entry.spaces[0]});
    }
    const at=p.arrive||entry.arrival;
    const near=!home&&!indoor.key&&!drone.view&&!locate.on&&((at&&dist(player,at)<24)||selected?.entry===entry||doorway()?.entry===entry);
    if(!near)travel(p);
    else{resetModes();begin();}
    const ok=indoor.enter(code(p),settings);
    if(ok){visit(p.entry?entry.places[0]||p:p);sound.cue('enter');flash();}
    return ok;
  }
  function route(p){
    if(!p)return;
    totals?.once('use_route');
    stopGame();drone.stop();if(indoor.key)indoor.leave();
    begin();
    guide.to(p);hud.refresh();
  }
  // At walkable upper floors the closest pin on the map can be downstairs.
  // Prefer the doorway beside the player when its elevation matches.
  const doorways=r.buildings.children.flatMap(b=>(b.userData.entrances||[]).map(d=>({...d,label:b.name})));
  const withDoors=new Set(doorways.map(d=>d.label));
  // Several hostel porches project beyond the map polygon. A recorded
  // threshold is a better target than the nearest side of that polygon.
  for(const place of places.list){
    if(!place.door)continue;
    const entry=atlas.entry(place);
    if(!entry||withDoors.has(entry.label))continue;
    const [x,z]=place.door;
    doorways.push({x,z,label:entry.label,destination:place.id,radius:2.35});
    withDoors.add(entry.label);
  }
  const parking=directory.structures.filter(e=>e.building.group==='parking shed');
  const inParking=({x,z})=>inForecourtParking(x,z)||parking.some(e=>contains([x,z],e.building.footprint));
  function doorway(){
    let found=null,best=Infinity;
    for(const d of doorways){
      if(Math.abs(player.y-(d.y||0))>.55)continue;
      const score=dist(d,player);
      if(score>best||score>(d.radius||2.13))continue;
      const entry=directory.byLabel.get(d.label);
      if(!entry)continue;
      found={entry,p:atlas.lookup.get(d.destination)||site(entry),door:d};
      best=score;
    }
    return found;
  }
  function where(){
    if(indoor.key||drone.mode||home||activities.getState().id||r.cycle.state.slalom)return null;
    const door=doorway();
    if(door)return door;
    // Marked doors take priority. Keep the shortcut close to a map
    // arrival, and never treat a long wall behind parking as a doorway.
    if(Math.abs(player.y)>.55||inParking(player))return null;
    const prev=atlas.lookup.get(lastWhere);
    if(prev?.arrive&&dist(player,prev.arrive)<2.35){
      const entry=atlas.entry(prev);
      return entry?{entry,p:prev}:null;
    }
    let nearest=null,score=2.35;
    for(const p of places.list){
      if(!p.arrive)continue;
      const d=dist(player,p.arrive);
      if(d>=score)continue;
      nearest=p;score=d;
    }
    if(nearest){
      const entry=atlas.entry(nearest);
      return entry?{entry,p:nearest}:null;
    }
    const edge=directory.nearby(player.x,player.z,player.yaw,2.25);
    if(!edge||withDoors.has(edge.entry.label))return null;
    return {entry:edge.entry,p:site(edge.entry)};
  }
  function outside(){
    if(indoor.key)indoor.leave();
    r.seating.rise();
    if(locate.on)locate.stop();
  }
  function fly(id,t=0,speed=1){
    r.cycle.dismount();
    stopGame();guide.clear();begin();outside();
    if(!id||id==='free')drone.free();
    else drone.play(+id,t,speed);
    if(drone.mode)totals?.once('use_flight');
    setInput();hud.refresh();
  }
  function land(move=false){
    const p=drone.view;
    if(move&&p){
      let spot=null;
      for(let d=0;!spot&&d<=42;d+=2)for(let i=0;!spot&&i<16;i++){
        const x=p.x+Math.cos(i*Math.PI/8)*d,z=p.z+Math.sin(i*Math.PI/8)*d;
        if(canStand(x,z))spot={x,z};
      }
      if(!spot)return notify('Fly closer to open ground');
      arriveAt(spot.x,spot.z,p.turn);
    }
    drone.stop();begin();hud.refresh();
  }
  function play(id,options,button){
    if(id==='match-info'){open('social');return;}
    if(id==='circle'){travel('football-ground');return;}
    if(id==='touchline'){
      const p=selectPlace('football-ground');
      travel({...p,arrive:activities.football.touchline()});
      return;
    }
    if(id==='room-football'&&activities.getState().id===id&&activities.getState().phase!=='result'){
      close();return;
    }
    if(id==='evening'){
      if(['snow','storm'].includes(climate.state().weather.id)||climate.state().weather.rain>.54)
        climate.weather('clear');
      climate.pass(0);climate.hour(18.25);
      if(!social.getState().crowd)prefer('crowd',true);
      travel('football-ground');
      return;
    }
    if((id==='tag'||id==='room-football')&&social.getState().status!=='online'){open('social',null,button);return;}
    resetModes();begin();
    if(id==='slalom'){
      outside();r.cycle.startSlalom();setInput();hud.refresh();return;
    }
    let opts=options;
    if(id==='circuit'&&indoor.key==='A10-gym:0'&&indoor.kit?.stations){
      opts={space:indoor.key,stations:indoor.kit.stations,free:indoor.free,...options};
    }else if(id==='treadmill'){
      if(indoor.key!=='A10-gym:0')enter('sports-complex',{space:'gym'});
      if(!indoor.kit?.treadmills?.length)return notify('Open the sports complex gym first');
      const belts=indoor.kit.treadmills;
      opts={space:indoor.key,station:belts[0],options:belts,free:indoor.free,...options};
    }else if(id==='tabletennis'){
      if(indoor.current?.space!=='games'){
        if(indoor.current?.entry.spaces.includes('games'))indoor.change({space:'games'});
        else enter('sports-complex',{space:'games'});
      }
      if(indoor.current?.space!=='games')return notify('Choose a hostel games room');
      opts={space:indoor.key};
    }else outside();
    activities.start(id,opts);
    setInput();hud.refresh();
  }
  let request=0;
  async function gesture(id){
    const ticket=++request;
    if(!stepsReady()&&STEPS.some(g=>g.id===id)){
      const ready=await prepareSteps();
      if(panel!=='gestures'||ticket!==request)return;
      if(!ready){notify('Dance moves unavailable. Try again shortly.');return;}
    }
    r.cycle.dismount();
    begin();
    if(!isThird())prefer('third',true);
    if(!social.getState().student)prefer('student',true);
    social.emote(id);
    totals?.once('use_gesture');
  }
  function findFriend(id){
    const peer=social.getPeers().find(f=>f.id===id);
    if(!peer)return notify('This friend has left the room');
    if(peer.indoor){
      const [,label,room,level]=/^([AB]\d+)-([a-zA-Z0-9]+):(\d+)$/.exec(peer.indoor)||[];
      const entry=directory.byLabel.get(label);
      if(!entry)return notify('The room could not be located');
      const section=groups(entry).find(s=>s.block+s.segment===room&&s.level===+level);
      if(!section&&!entry.spaces.includes(room))return notify('That room is unavailable');
      enter(site(entry),section?{space:'wing',section:section.index}:{space:room,level:+level});
    }else{
      let at=null;
      for(let i=0;i<36;i++){
        const a=(peer.yaw||0)+i*2.399963,d=2+i*.31;
        const x=peer.x+Math.sin(a)*d,z=peer.z+Math.cos(a)*d;
        if(canStand(x,z)){at={x,z,face:Math.atan2(peer.x-x,z-peer.z)*180/Math.PI};break;}
      }
      if(at)travel({id:'waypoint',name:peer.name,arrive:at,...at});
      else travel(places.nearest(peer.x,peer.z).place);
    }
  }
  function toggleGPS(){
    if(locate.on){locate.stop();notify('GPS off · returned to your walk');return;}
    if(!navigator.geolocation||!isSecureContext)return locate.toggle();
    resetModes();begin();outside();locate.toggle();
  }
  function actionPrompt(){
    const standard=indoor.prompt();
    if(indoor.streamed)return standard;
    const seat=r.seating.prompt();
    if(seat&&(!standard||!seat.anchor||player.pitch<-.22))return seat;
    const sport=!r.cycle.active&&!locate.on&&!drone.mode&&!indoor.key&&!r.privateMode()&&activities.offer(player);
    if(sport&&!standard)return {...sport,run:()=>play(sport.id,sport.options)};
    if(standard)return standard;
    if(!r.cycle.active&&!locate.on&&!drone.mode&&!indoor.key&&!r.privateMode()&&!activities.getState().id)
      return social.clubPrompt?.()??app.dog?.prompt()??null;
    return null;
  }
  function act(){
    if(r.cycle.state.slalom)return;
    if(activities.getState().id)return activities.press();
    const prompt=actionPrompt();
    if(prompt){
      const message=prompt.run();
      if(typeof message==='string')notify(message);
      nearTimer=0;return;
    }
    if(indoor.key)return open('building');
    const spot=where();
    if(spot)enter(spot.p,spot.door?{space:spot.door.space,level:spot.door.level}:undefined);
    else open('map');
  }
  function dispatch(command,button){
    const [actName,value,more]=command.split('/');
    if(panel==='map'&&atlas.action(actName,value))return;
    switch(actName){
      case 'dog':app.dog?.pick(value);break;
      case 'dismiss':case 'resume': close();break;
      case 'back':back();break;
      case 'panel':open(value,more,button);break;
      case 'map':open('map',value,button);break;
      case 'building':indoor.key?open('building'):act();break;
      case 'enter':enter(value);break;
      case 'where':if(indoor.key)open('building');else open('map',lastWhere||places.nearest(player.x,player.z).place.id);break;
      case 'copyView':copyView();break;
      case 'to':travel(value);break;
      case 'act':act();break;
      case 'leave':close();if(indoor.key)indoor.leave();break;
      case 'unroute':guide.clear();hud.refresh();break;
      case 'cycle':
        if(panel)close();
        if(!indoor.streamed)r.seating.rise();
        r.cycle.toggle();
        if(r.cycle.active)notify(phone?'Steer with the stick · hold stop to brake':'W to pedal · A / D to steer · Space to brake');
        hud.refresh();break;
      case 'toggleView':prefer('third',!isThird());notify(isThird()?'Third person':'First person');break;
      case 'resetCamera':input.mouse.wheel=0;r.framing.reset();if(panel==='settings')panels.refresh(panel);break;
      case 'lamp':frame.lamp=frame.lamp?0:1;notify(frame.lamp?'Torch on':'Torch off');break;
      case 'gps':locate.on?toggleGPS():open('gps');break;
      case 'confirmGPS':toggleGPS();break;
      case 'endGame':stopGame();close();break;
      case 'again':if(r.cycle.state.slalom)play('slalom');else{activities.retry();close();}break;
      case 'game':play(value,undefined,button);break;
      case 'bank':if(!activities.football.replay?.active&&r.response?.bank())hud.game();break;
      case 'gesture':gesture(value);break;
      case 'gestureSet':
        if(panel==='gestures'&&app.gestureSet!==value){app.gestureSet=value;panels.refresh();}
        break;
      case 'gesturePage':{
        const deck=$('gesture-deck'),pages=+deck?.dataset.pages;
        if(panel!=='gestures'||!deck||deck.inert||pages<2)break;
        const page=app.gesturePage||0;
        const next=value==='next'?(page+1)%pages:value==='prev'?(page+pages-1)%pages:+value;
        if(next===page||!Number.isInteger(next)||next<0||next>=pages)break;
        const slot=all('#gesture-moves button').indexOf(document.activeElement);
        app.gesturePage=next;
        panels.refresh();
        // Arrow navigation follows the same position, even on a shorter page.
        if(slot>=0){
          const tiles=all('#gesture-moves button');
          tiles[Math.min(slot,tiles.length-1)]?.focus({preventScroll:true});
        }
        break;
      }
      case 'tumble':
        if(panel)close();
        if(!r.tumble())notify(isThird()?'Stand still on open ground':'Switch to third person to tumble.');
        break;
      case 'fly':fly(value,+more||0);break;
      case 'land':land(value==='here');break;
      case 'review':
        if(activities.football.replay?.command(value)){
          if(value==='open'||value==='close')setInput();
          hud.game();
        }
        break;
      case 'replay':drone.toggle();break;
      case 'resetFlight':drone.reset();break;
      case 'compare':$('film-file').click();break;
      case 'compareMode':if(drone.video)drone.swapComparison();break;
      case 'clipsOff':drone.stopMedia();break;
      case 'hud':setClean(!clean);break;
      case 'grab':grab();break;
      case 'audio':sound.toggle();boot.updateSound();if(panel)app.refresh();break;
      case 'music':sound.setMusic(!(sound.music??true));app.refresh();break;
      case 'share':share(indoor.current?(indoor.current.destination||site(indoor.current.entry)):atlas.lookup.get(lastWhere));break;
      case 'home':
        resetModes();outside();social.leave();close();home=true;
        body.classList.remove('playing');body.classList.add('home');
        showPortal(boot.choice);setInput();break;
      case 'fullscreen':{
        const promise=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
        promise?.then(()=>app.refresh()).catch(()=>notify('Full screen is unavailable here'));break;
      }
      default:panels.action(actName,value,more,button);
    }
  }
  function grab(groupPhoto=false){
    if(capture)return;
    capture=true;
    const label=indoor.current?.entry.id||drone.mode||lastWhere||'campus';
    // Request after the current gesture so browsers with a transient canvas
    // read the actual frame before presentation, with no overlays baked in.
    const file='nit-'+label+'-'+Date.now()+'.jpg';
    const save=blob=>{
      capture=false;
      if(!blob){notify('Could not capture this frame');return;}
      const a=document.createElement('a');a.download=file;
      const url=URL.createObjectURL(blob);a.href=url;
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      sound.cue('photo');flash();notify('Photo saved');
    };
    const aperture=frame.blur,mode=frame.eyeFocus;
    try{
      if(groupPhoto){frame.eyeFocus=true;frame.blur=.37;}
      frame.render(r.scene,camera);
      canvas.toBlob(save,'image/jpeg',.965);
    }catch{capture=false;notify('Unable to save a photo in this browser');}
    finally{
      if(groupPhoto){
        if(aperture===0)frame.releaseLens();
        frame.blur=aperture;frame.eyeFocus=mode;
      }
    }
  }
  function onSocial(s){
    totals?.social(s.status,s.peers.length,s.isHost,social.voice?.joined);
    if(s.status==='online'&&home){begin();hud.teach();}
    panels.social(s);hud.social();
  }
  function onInside(s,crossedDoor){
    if(s)totals?.once('use_indoors');
    selected=null;nearTimer=0;
    if(!s)zoomOverride=0;
    // Walking through a door only changes the HUD label. Keep the held
    // movement key or active thumbstick until the visitor releases it.
    if(!crossedDoor)setInput();
    hud.refresh();
  }
  function onClimate(s){nearTimer=0;hud.sky(s);panels.sky(s);}
  function onGame(s){
    totals?.game(s.id,s.phase);
    hud.game(s);
    if(s.phase==='result'&&previousScore!==-2){
      sound.cue('score');previousScore=-2;
      if(activities.football.replay?.ready)setInput();
    }else if(!s.id)previousScore=0;
    else if(s.phase!=='result'&&s.score!==previousScore){
      // Ball contacts already sound at their physical point of impact.
      if(s.score>previousScore&&['track','tag','circuit','treadmill','swimming'].includes(s.id))sound.cue('bounce');
      previousScore=s.score;
    }
    const blocked=s.id==='tabletennis';
    if(blocked!==body.classList.contains('atTable')){body.classList.toggle('atTable',blocked);setInput();}
  }
  function onGPS(s){
    atlas.gps();hud.refresh();
    if(s.invalid&&!s.on)notify(s.status);
    if(panel==='social'||panel==='gps')panels.refresh();
    if(s.on&&!isThird())setThird(true);
  }
  function before(dt){
    if(home&&showing){
      hover+=dt;
      portalView(PORTALS[portal],camera.aspect,showing);
      const tilt=r.reduced()?0:Math.sin(hover*.183);
      showing.turn+=tilt*.86;
      if(!r.reduced())showing.pitch+=Math.sin(hover*.31)*.28;
    }else drone.update(dt,app.paused);
  }
  // Blend the real, collision-tested chase camera with the view just selected.
  // Input stays live, and the next frame always starts with the real walk pose.
  function arriveCamera(dt){
    if(!arrival)return;
    const a=arrival;
    const t=(a.elapsed+=dt)/(a.lift ? 1.22 : .94);
    if(t>=1||panel||drone.mode||r.reduced()||a.third!==isThird()||indoor.key||
        activities.getState().id||r.cycle.active||camera.position.distanceToSquared(a.from)>78){
      arrival=null;return;
    }
    const mix=1-t*t*(3-2*t);
    camera.position.lerp(a.from,mix);
    // Pull back over the shoulder without cutting through the avatar.
    camera.position.y+=a.lift*4*mix*(1-mix);
    camera.quaternion.slerp(a.look,mix);
    camera.fov+=(a.fov-camera.fov)*mix;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function atCamera(){
    if(zoomOverride&&camera.fov!==zoomOverride){camera.fov=zoomOverride;camera.updateProjectionMatrix();}
  }
  function after(dt){
    story+=dt;
    if(home&&++frameAt===3)body.classList.add('live-poster');
    if(headless)return;
    atlas.update(dt);
    const p=player;
    const s=climate.state();
    if(sound.enabled)sound.update(dt,{weather:s.weather,rain:climate.surface.rain,hour:s.hour,room:!!indoor.key,rustle:r.nature.rustle,
      fans:indoor.kit?.fans,listener:p,localWind:climate.listenerWind,brush:r.field.brushPatch?.touch,
      cycle:r.cycle.active?r.cycle.state.speed:0,game:activities.getState(),combo:r.response?.chain??0,
      speed:p.onGround?Math.hypot(p.vx,p.vz):0,fly:!!drone.mode,quiet:app.paused});
    if(panel)panels.tick(dt);
    if(home)return;
    if(noteButton){
      const visible=canCopyView(r)&&!drone.video&&!guide.target;
      if(noteButton.hidden===visible)noteButton.hidden=!visible;
    }
    if((nearTimer-=dt)<=0){
      nearTimer=.16;
      if(totals&&!app.paused)totals.scene(s.art.id,s.weather.id,isThird(),r.cycle.active,r.cycle.state.slalom?.phase);
      app.dog?.refresh();
      selected=where();
      let name='';
      if(!drone.mode&&!indoor.key&&inParking(p))name='Parking';
      else if(!drone.mode&&!indoor.key){
        let d=Infinity,point=null;
        for(const item of places.list){
          const l=Math.min(dist(p,item),dist(p,item.arrive))-(item.id===lastWhere?5:0);
          if(l<d){d=l;point=item;}
        }
        if(selected?.p&&selected.entry.places.length)point=selected.p;
        if(point&&(selected?.entry.places.length||Math.min(dist(p,point),dist(p,point.arrive))<5)){
          const q=selected?.p.entry?selected.entry.places[0]:selected?.p;
          visit(q||point,true);
        }
        if(!selected?.p&&point)lastWhere=point.id;
        name=selected?.p?.name||point?.name||'Campus';
      }
      hud.nearby(name,selected);
      hud.sky(s);
    }
    hud.update(dt);
  }
  return app;
}
