import {$,all,icon,tool,btn,esc,metres,dist} from './common.js';
import {GROUPS,createCartography,site} from './cartography.js';
import {USES} from '../indoors/directory.js';

import evidence from '../campus/data/evidence.json';

import {provenance} from './place-groups.js';
function sourcesFor(p){
  const record=evidence[p.id];
  if(!record)return '';
  const {basis,note,links}=record;
  const [title,mark]=provenance[basis];
  const anchors=links.filter(l=>l.url.startsWith('https://')).map(({url,label})=>
    '<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'"><span>'+esc(label)+'</span>'+icon('ArrowUpRight',14)+'</a>').join('');
  return '<details class="map-record '+basis+'"><summary aria-label="'+esc(title)+', sources and notes">'+
    icon(mark,16)+'<strong>'+esc(title)+'</strong>'+icon('ChevronDown',16)+'</summary>'+
    '<div>'+esc(note)+'</div>'+anchors+'<a target="_blank" rel="noopener" href="./references.html#'+esc(p.id)+
    '"><span>Field notes</span>'+icon('ArrowUpRight',14)+'</a></details>';
}
const equivalent={
 'mca-mba':'mba mca management applications','main-building':'main block mechanical mechanical engineering chem chemistry math mathematics',
 'golden-jubilee':'administration director jubilee building golden admin block',ccn:'computing network',
 'computer-engineering':'computer science cse it department', ece:'electronics communication department',
 civil:'civil engineering',electrical:'electrical engineering',library:'reading hall books',gh4:'kch girls hostel',
 'football-ground':'football soccer training practice field evening team four 4v4 penalty first touch','nit-post':'nit chowk frustoo chowk main road footpath', 'oat':'open air theatre auditorium construction', 'sports-complex':'gym indoor gymnasium games table tennis',
 'market':'stationery print provisions shops', 'sbi':'bank state bank india atm',
 'food-point':'apollo canteen former moxie grill milk booth','gol-canteen':'golc canteen motorsports garage sae kart cpwd workshop research office', 'h11':'mega eleven','h10':'mega ten',
};
const normalize=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tabs=[['all','All'],['hostel','Hostels'],['academic','Academics'],['food','Food'],['sports','Sports'],['green','Outdoors'],
  ['service','Services'],['landmark','Landmarks'],['housing','Housing'],['saved','Saved'],['visited','Visited'],['sites','Structures']];
const approx=p=>p.sure==='guess'||p.sure==='deduced';
export function createAtlas(runtime,app){
  const {places,directory,guide,locate,player,indoor}=runtime;
  const map=createCartography(runtime,()=>app.drone.view);
  const named=places.list;
  const sites=directory.entries.map(site);
  const extra=sites.filter(p=>!p.entry.places.length);
  const lookup=new Map([...named,...sites].map(p=>[p.id,p]));
  if(lookup.has('food-point'))lookup.set('moxie',lookup.get('food-point'));
  const searchIndex=new Map();
  function term(p){
    if(searchIndex.has(p))return searchIndex.get(p);
    const number=p.id.replace(/\D/g,'');
    const extra=p.group==='hostel'?(p.id.startsWith('gh')?'girls hostel ':'boys hostel ')+number+' hostel '+number:'';
    const v=normalize([p.id,p.short,p.name,GROUPS[p.group]?.[0],equivalent[p.id],p.building,p.buildings?.join(' '),extra].join(' '));
    searchIndex.set(p,v);return v;
  }
  function match(p,filter,search){
    if(search){
      const q=search.replace(/\b(g?h) (\d+)/,'$1$2');
      if(!q.split(' ').every(part=>term(p).includes(part)))return false;
    }
    switch(filter){
      case 'all':return true;
      case 'sites':return !!p.entry;
      case 'saved':return app.saved.has(p.id);
      case 'visited':return app.visited.has(p.id);
      case 'academic':return p.group==='academic'||p.group==='admin';
      case 'landmark':return p.group==='landmark'||p.group==='gate';
      case 'hostel':return p.group==='hostel'&&p.id!=='girls-hostels';
      default:return p.group===filter;
    }
  }
  let current=null,filter='all',query='',shown=[],last=0,ready=false;
  const entry=p=>p.entry||directory.find(p.id);
  function render(){
    return '<div class="map-frame">'+
      '<canvas tabindex="0" id="chart" aria-label="Campus map. Drag the map, scroll or pinch to zoom, select a label or a building."></canvas>'+
      '<div class="map-north">N'+icon('Navigation2',25)+'</div>'+
      '<div class="cart-tools">'+tool('mapClose','X','Close map','glass')+tool('here','Navigation','Centre on me','glass')+
      tool('zoomIn','Plus','Zoom in','glass')+tool('zoomOut','Minus','Zoom out','glass')+tool('fitMap','Maximize','Fit campus','glass')+'</div>'+
      '<a class="attrib" target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></div>'+
      '<section class="map-menu"><header class="map-title"><h2 id="panel-title">Map</h2>'+tool('gps','LocateFixed','Follow GPS','ghost','id="locate"')+'</header>'+
      '<div id="gps-note" hidden></div>'+
      '<label class="search">'+icon('Search',18)+'<input id="find" aria-label="Find a place" placeholder="Search H6, library, cafés…" autocomplete="off" spellcheck="false" type="search"></label>'+
      '<nav class="tags" aria-label="Categories" id="filters">'+tabs.map(([id,t])=>btn('filter/'+id,t,'','tag')).join('')+'</nav>'+
      '<div class="map-total" id="map-total"></div><div id="place-list" class="place-list scroll"></div><section id="place-detail" hidden></section></section>';
  }
  function snapshot(){
    return {mapView:map.view,pin:current,filter,search:$('find').value,
      left:$('filters').scrollLeft,top:$('place-list').scrollTop};
  }
  function mount(initial,tab='all'){
    const saved=initial?.mapView?initial:null;
    ready=true;filter=saved?.filter||tab;current=null;
    $('find').value=saved?.search||'';query=normalize($('find').value);
    map.mount($('chart'),p=>choose(p));
    $('find').addEventListener('input',e=>{query=normalize(e.target.value);choose(null);list();});
    $('find').addEventListener('keydown',e=>{if(e.key==='Enter'&&shown.length){e.preventDefault();choose(shown[0],true);}});
    $('filters').addEventListener('wheel',e=>{if(!e.deltaX){e.preventDefault();e.currentTarget.scrollLeft+=e.deltaY;}},{passive:false});
    gps();list();
    if(saved){
      const {cx,cz,s}=saved.mapView;
      $('filters').scrollLeft=saved.left;$('place-list').scrollTop=saved.top;
      map.centre({x:cx,z:cz},s);
      if(saved.pin)choose(saved.pin);
    }else if(initial)choose(typeof initial==='string'?lookup.get(initial):initial,true);
  }
  function gps(){
    if(!ready)return;
    $('locate').classList.toggle('lit',locate.on);
    $('locate').setAttribute('aria-pressed',!!locate.on);
    $('gps-note').hidden=!locate.status;
    $('gps-note').textContent=locate.status||'';
    $('gps-note').classList.toggle('warn',locate.invalid);
  }
  function list(){
    const t=$('filters');
    for(const e of all('.tag',t))e.setAttribute('aria-pressed',e.dataset.act==='filter/'+filter);
    const pool=filter==='sites'?sites:filter==='saved'||filter==='visited'?[...named,...sites]:query?[...named,...extra]:named;
    shown=pool.filter(p=>match(p,filter,query));
    const pos=indoor.exit||player;
    const distance=p=>dist(pos,p.arrive||p);
    const ranking=p=>query&&normalize(p.id)===query?-6:query&&[p.short,p.name].some(f=>normalize(f)===query)?-5:
      query&&normalize(p.name).startsWith(query)?-1:p.entry?3:1;
    if(query||filter!=='hostel'&&filter!=='sites')shown.sort((a,b)=>ranking(a)-ranking(b)||distance(a)-distance(b));
    $('map-total').innerHTML='<span>'+shown.length+(filter==='sites'?' structures':shown.length===1?' place':' places')+'</span><span>'+app.visitedCount()+' / '+named.length+' visited</span>';
    $('place-list').innerHTML=shown.map((p,i)=>{
      const [category,glyph,color]=GROUPS[p.group];
      const tag=p.short&&p.group==='hostel'?esc(p.short):icon(glyph,18);
      return '<button class="place-row" type="button" data-act="pin/'+i+'"><i style="--tone:'+color+'">'+tag+'</i>'+
        '<span><strong>'+esc(p.name)+'</strong><small>'+category+(evidence[p.id]?.basis==='virtual'?' · In-game only':approx(p)?' · Approx.':'')+'</small></span>'+
        (app.saved.has(p.id)?icon('Bookmark',15,'saffron'):'')+'<small>'+metres(distance(p))+'</small>'+icon('ChevronRight',15)+'</button>';
    }).join('')||'<div class="empty">'+icon('MapPin',24)+'<p>'+(filter==='saved'?'Your bookmarked places will show up here.':filter==='visited'?'Explore campus to start your list.':'No matching places.')+'</p>'+btn('filter/all','Show all','','ghost')+'</div>';
    $('place-list').scrollTop=0;
    map.filter(filter==='all'&&!query?null:filter==='sites'?[]:shown);
  }
  function detail(){
    const area=$('place-detail'),p=current;
    area.hidden=!p;
    $('place-list').hidden=!!p;$('map-total').hidden=!!p;
    if(!p){area.innerHTML='';return;}
    const e=entry(p);
    const {metres:distance}=guide.way((indoor.exit||player).x,(indoor.exit||player).z,p);
    const approxText=evidence[p.id]?'':approx(p)?' · Approx.':'';
    const text=p.id==='football-ground'?'4v4, passing and penalties':p.id==='oat'?'Under construction · View from outside':e?.profile?e.profile.floors+' levels · '+e.profile.rooms+' simulated rooms':e?
      e.spaces.length+' '+(e.spaces.length===1?'space':'spaces')+' · '+e.spaces.slice(0,3).map(a=>USES[a]).join(', '):'';
    const pinned=app.saved.has(p.id),isPin=p.id==='waypoint';
    area.innerHTML='<header><button data-act="backList" class="quiet">'+icon('ArrowLeft',15)+' Places</button><div>'+
      (!isPin?tool('savePin','Bookmark',pinned?'Remove bookmark':'Save place',pinned?'lit filled':''):'')+
      (lookup.has(p.id)?tool('sharePin','Share2','Copy link to this place'):'')+'</div></header>'+
      '<div class="detail-body scroll">'+
      '<div class="smallcaps">'+esc(p.group==='hostel'?p.short||'Hostels':GROUPS[p.group][0])+approxText+'</div>'+
      '<h3>'+esc(p.name)+'</h3><p>'+icon('Route',15)+' '+metres(distance)+'</p>'+
      (text?'<p>'+icon(p.id==='football-ground'?'Football':'Building2',15)+' '+esc(text)+'</p>':'')+sourcesFor(p)+'</div>'+
      '<div class="map-actions">'+btn('travel','Go here','Navigation','primary')+
      (p.id==='football-ground'?btn('panel/football','Play','Football','ghost'):e?btn('enterPin','Enter','DoorOpen','ghost'):'')+btn('route','Route','Route','ghost')+'</div>';
  }
  function choose(p,pan=false){
    current=p||null;detail();map.select(current,pan);
    if(p&&pan)$('place-detail').querySelector('[data-act=backList]').focus({preventScroll:true});
  }
  function action(act,value){
    switch(act){
      case 'mapClose':app.close();break;
      case 'backList':{
        const index=shown.indexOf(current);
        choose(null);
        ($('place-list').children[index]||$('modal').querySelector('[data-act=mapClose]')).focus();
        break;
      }
      case 'filter':
        filter=value;$('find').value=query='';choose(null);list();map.centre();
        $('filters').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});break;
      case 'pin':choose(shown[Number(value)],true);break;
      case 'here':map.here();break;
      case 'zoomIn':map.zoom(1.6);break;
      case 'zoomOut':map.zoom(1/1.6);break;
      case 'fitMap':map.centre();break;
      case 'travel':app.travel(current);break;
      case 'enterPin':app.enter(current);break;
      case 'route':app.route(current);break;
      case 'savePin':app.bookmark(current.id);list();detail();break;
      case 'sharePin':app.share(current);break;
      default:return false;
    }
    return true;
  }
  function update(dt){
    // Never leave the title's cached marker visible when entering a
    // different destination. Redraw at the first active camera position.
    if(app.home&&!ready){last=.16;return;}
    last+=dt;
    if(last>.15){
      if(ready)map.redraw();
      else if(!app.paused&&!indoor.key&&app.miniMap&&!app.isClean())map.mini();
      last=0;
    }
  }
  function unmount(){
    ready=false;map.unmount();
  }
  return {map,render,mount,snapshot,action,update,unmount,gps,choose,lookup,entry,get selected(){return current;},get active(){return ready;}};
}
