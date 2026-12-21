import { RESIDENCES, residenceLabels } from '../campus/residences.js';

export const USES={
  dispensary:'Pharmacy',dental:'Dental room',pathology:'Laboratory',ward:'Ward 1',ward2:'Ward 2',
  siemens:'Siemens Centre',mechanics:'Applied mechanics',data:'Data science lab',ccn:'Computer centre',electrical:'Electrical measurements',
  chemistry:'Chemistry lab',energy:'Solar lab',robotics:'Robotics lab',mathematics:'Mathematics room',vlsi:'VLSI lab',
  wing:'Hostel rooms', lounge:'Common room', games:'Games room', lobby:'Entrance hall', study:'Study hall',
  gym:'Gym', mess:'Dining hall', library:'Reading stacks', office:'Office', computing:'Computer centre',
  guest:'Guest rooms', cafe:'Café', class:'Lecture hall', workshop:'Workshop', physics:'Physics lab',
  lab:'Electronics lab', civil:'Drawing studio', seminar:'Seminar room', exam:'Examination hall',
  theatre:'Auditorium', stage:'Open-air stage', market:'Market arcade', bank:'Bank lobby', clinic:'Waiting room',
  postal:'Post office', sports:'Sports hall', shrine:'Prayer hall', home:'Residential lounge', store:'Store room',
  lodge:'Reception', shed:'Covered parking', gallery:'Exhibition hall', mechanical:'Engineering lab',
};
const named={
  B1:['lobby','class','physics','chemistry','civil','electrical','mechanical','robotics','energy','mathematics','workshop','seminar','office','computing'],
  B7:['computing','lab','vlsi','class','seminar','office'],B11:['lobby','office','seminar','gallery'],
  B13:['class','computing','seminar'],B14:['class','lab','workshop'],B21:['library','study','computing'],
  B30:['exam','civil','class'], B31:['clinic','office','dispensary','dental','pathology','ward','ward2'],B16:['lodge','guest','mess'],
  A25:['seminar','office'],A28:['theatre','lobby'],B35:['market','bank','postal','cafe'],
  A10:['gym','sports','games'],A40:['sports'],A50:['shrine'],
  A89:['cafe','market'],B38:['workshop','office'],A85:['cafe'],A92:['cafe'],B36:['mess'],B37:['mess'],B39:['mess'],
  A58:['lodge'],A45:['gallery'],B89:['computing','study']
};
const focus={
  'gol-canteen':'workshop','siemens':'siemens','workshops':'workshop','civil':'civil','electrical':'electrical','physics':'physics',
  'humanities':'class','sbi':'bank','post-office':'postal','computer-engineering':'computing','ece':'lab','ccn':'ccn',
};
export function focusOf(place) { return place?.space||focus[place?.id]; }
function roomsOf(b,profile) {
  if(profile)return [...new Set(['wing','mess',...profile.extras,'lounge'])];
  if(named[b.label]) return named[b.label];
  const g=b.group||'';
  if(b.kind==='shed'||b.kind==='roofed')return ['shed'];
  if(g.startsWith('staff'))return b.area_m2>380?['home','study']:['home'];
  if(/academic|college/.test(g))return ['class','lab','office'];
  if(g.startsWith('sports'))return ['sports','gym'];
  if(g.includes('market'))return ['market','cafe'];
  if(g.startsWith('hostel mess'))return ['mess'];
  if(g.startsWith('utility'))return ['store'];
  return b.area_m2<130?['store']:['gallery','office'];
}
// Where an activity has a specific location, the directory should never
// manufacture another copy just because a different floor was selected.
const fixedLevels={
  B16:{lodge:0,guest:1,mess:0},B21:{library:0,study:0,computing:1},
  B38:{workshop:0,office:0},A10:{gym:0},
  B35:{bank:1,postal:1,market:0,cafe:0}
};
export const fixedFloor=(entry,space)=>fixedLevels[entry.label]?.[space];
function levelCount(b,profile){
  if(fixedLevels[b.label])return 2;
  if(profile)return profile.floors;
  if(b.levels)return b.levels;
  if(b.kind==='shed'||b.kind==='roofed')return 1;
  if(b.label==='B11')return 4;
  if(b.group?.startsWith('staff'))return b.family==='row'?2:1;
  if(['A25','A28','A40'].includes(b.label))return 1;
  return b.area_m2>1500?3:b.area_m2>250&&b.family!=='mess'?2:1;
}
function nearestEdge(ring,x,z) {
  let d=Infinity, point=null;
  for(let i=0;i<ring.length;i++){
    const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length];
    const dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    const px=ax+t*dx,pz=az+t*dz,dist=(x-px)**2+(z-pz)**2;
    if(dist<d){d=dist;point={x:px,z:pz,d:Math.sqrt(d)};}
  }
  return point;
}
function signedAngle(dx,dz){return Math.atan2(dx,-dz)*180/Math.PI;}
function outside(b,valid){
  const [cx,cz]=b.centroid;
  // Favour long walls close to open ground. Recheck after the scenery has
  // loaded so an existing tree or a new planter cannot trap the player.
  const ring=b.footprint;
  const walls=ring.map(([x,z],i)=>{
    const [a,c]=ring[(i+1)%ring.length],l=Math.hypot(x-a,z-c);
    return {x:(x+a)/2,z:(z+c)/2,u:(z-c)/l,v:(a-x)/l,l};
  }).filter(s=>s.l>0).sort((a,b)=>b.l-a.l);
  for(const offset of [6,4,9,2.2,12,18,25,30]){
    for(const {x,z,u,v} of walls){
      const dir=(x-cx)*u+(z-cz)*v<0?-1:1;
      for(const sign of [dir,-dir]){
        const dx=offset*u*sign,dz=offset*v*sign;
        if(valid(x+dx,z+dz))return {x:x+dx,z:z+dz,face:signedAngle(-dx,-dz)};
      }
    }
  }
  return null;
}
export function createDirectory({buildings,places,canStand}){
  const entries=[],grid=new Map();
  const byLabel=new Map();
  const index=(x,z)=>Math.floor(x/32)+Math.floor(z/32)*512;
  for(const b of buildings){
    // The OAT is an active construction site in the Dec 2026 survey.
    // Its public approach remains on the map, including for old links.
    if(b.label==='B10')continue;
    const profile=RESIDENCES[residenceLabels[b.label]];
    const all=places.list.filter(p=>p.building===b.label||p.buildings?.includes(b.label));
    const parent=all[0], [x,z]=b.centroid;
    const spaces=[...new Set([...roomsOf(b,profile),...all.map(focusOf).filter(space=>USES[space])])];
    const name=parent?.name||b.name||USES[spaces[0]]+' · '+b.label;
    const wing=parent?.buildings?.indexOf(b.label)??-1;
    const entry={label:b.label,building:b,name,places:all,id:parent?.id||'site-'+b.label,profile,levels:levelCount(b,profile),
      spaces,group:parent?.group||(spaces[0]==='home'?'housing':'service'),x,z,wing:Math.max(0,wing)};
    const point=parent?.building===b.label?parent.arrive:null;
    let stop=point;
    Object.defineProperty(entry,'arrival',{get(){return stop??=outside(b,canStand)||parent?.arrive||null;}});
    byLabel.set(b.label,entry);entries.push(entry);
    const xs=b.footprint.map(p=>p[0]),zs=b.footprint.map(p=>p[1]);
    for(let i=Math.floor((Math.min(...xs)-16)/32);i<=Math.floor((Math.max(...xs)+16)/32);i++){
      for(let j=Math.floor((Math.min(...zs)-16)/32);j<=Math.floor((Math.max(...zs)+16)/32);j++){
        const key=i+j*512;
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(entry);
      }
    }
  }
  const nearby=(x,z,yaw=0,limit=10)=>{
    let best=Infinity,found;
    for(const entry of grid.get(index(x,z))||[]){
      const edge=nearestEdge(entry.building.footprint,x,z);
      const score=edge.d+.9*(1+Math.sin(yaw)*(edge.x-x)/Math.max(.001,edge.d)+Math.cos(yaw)*(edge.z-z)/Math.max(.001,edge.d));
      if(edge.d<=limit&&score<best){best=score;found={entry,edge};}
    }
    return found;
  };
  return {entries,byLabel,nearby,find:code=>byLabel.get(code)||entries.find(e=>e.places.some(p=>p.id===code))};
}

// All rooms can be reached by number. Segments are streamed in small groups.
// Blocks with different capacities keep contiguous ranges without duplicates.
export function groups(entry){
  const p=entry.profile;
  if(!p)return [];
  let result=[],start=1;
  for(let b=0;b<p.blocks;b++){
    const n=entry.id==='h11'?(b===0?100:204):entry.id==='gh1'?(b===0?10:30):Math.floor(p.rooms*(b+1)/p.blocks)-Math.floor(p.rooms*b/p.blocks);
    for(let level=0;level<p.floors;level++){
      const total=Math.floor(n*(level+1)/p.floors)-Math.floor(n*level/p.floors);
      const pages=Math.ceil(total/(p.beds===3?11:14));
      for(let segment=0;segment<pages;segment++){
        const count=Math.floor(total*(segment+1)/pages)-Math.floor(total*segment/pages);
        result.push({index:result.length,block:String.fromCharCode(65+b),wing:b,level,start,end:start+count-1,count,segment,pages});
        start+=count;
      }
    }
  }
  return result;
}
export const floorName=i=>i?'Floor '+i:'Ground floor';
export function indoorKey(e,space,floor,section){
  if(e.label==='B31')space='clinic';
  if(e.label==='B21'&&space==='study')space='library';
  return e.label+'-'+(space==='wing'?section.block+section.segment:space)+':'+floor;
}
