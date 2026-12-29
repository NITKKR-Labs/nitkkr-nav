// Flight 12, 01:36 resolves the whole elevation across AE Lawns. At
// 02:44 and 02:50 the walkway, cream intermediate shelves, two banks of
// steel casements and three spandrels can be distinguished. Bay lengths
// here fit the existing footprint. Small fittings are estimates.
import * as THREE from 'three';
import {electricalMaterial} from './electrical-material.js';

const WALL=0, PIER=1, SHADE=2, ROOF=3, METAL=4, STAIR=5, DOOR=6, LOUVRE=7, CAP=8;
const scarlet=[.679,.117,.102],rose=[.56,.137,.127],ivory=[.98,.84,.685];
const smoke=[.107,.097,.092],iron=[.14,.151,.16],stone=[.47,.428,.371];
const up=[0,1,0],down=[0,-1,0];
const dot=(p,v)=>p[0]*v[0]+p[1]*v[1];

// Count bays from the east end as in the flight. Some shades carry
// adjacent units, while a number of windows have no unit at all.
const units=[
  [0,1,3,5,6,8,9,10,12,15,16,18,20,21,22],
  [0,1,2,3,4,6,7,8,9,10,11,12,13,14,16,17,18,19,20,21,22],
  [0,1,2,3,4,5,6,7,8,9,13,14,15,16,17,25,26,27,28],
];
const mainUnits=[
  [1,2,5,6,8,9,10,11,12,14,15,16,17,21,24,25,26,27],
  [0,1,2,4,5,6,8,10,11,12,13,14,15,17,18,19,22,23,25,26,27,28,29],
  [2,6,9,13,14,15,16,17,20,21,23,24,25,26,27,29],
];
const PITCH=.19;
const SILL=.568;

export function electricalElevation(field,slab,m,vertex,condensers){
  const {top,T,H,fins:D,a,c}=slab;
  const solar=!!slab.solar;
  const plinth=.45,storey=(top-plinth)/3;
  const spans=[];
  // Do not restart the pier rhythm at every intersection of the survey
  // zones. Only the joins on the two sides of the passage change line.
  function collect(A,B,n,ends){
    if(dot([n[0],n[2]],slab.f)<.98)return false;
    spans.push({A,B,w:dot(A,a),e:dot(B,a),start:ends.a,end:ends.b});
    return true;
  }
  function front({A,B,start,end},index,count){
    const length=Math.hypot(B[0]-A[0],B[1]-A[1]);
    const d=[(B[0]-A[0])/length,(B[1]-A[1])/length];
    const n=[d[1],0,-d[0]],left=[-d[0],0,-d[1]],right=[d[0],0,d[1]];
    const P=(t,h,o,u=t,v=h)=>[A[0]+d[0]*t+n[0]*o,h,A[1]+d[1]*t+n[2]*o,u,v];
    // All dimensions in the wall frame, measured from its back plane.
    function flat(x0,x1,y0,y1,o,colour,kind,uv=0){
      const w=x1-x0,h=y1-y0;
      m.colour=colour;
      m.face([P(x0,y0,o,uv,0),P(x1,y0,o,uv+w,0),P(x1,y1,o,uv+w,h),P(x0,y1,o,uv,h)],n,kind,w,h);
    }
    function ledge(x0,x1,y0,y1,z0,z1,colour,kind,ends=false){
      const w=x1-x0,q=z1-z0,h=y1-y0;
      flat(x0,x1,y0,y1,z1,colour,kind);
      for(const y of [y0,y1])m.face([P(x0,y,z0,0,0),P(x1,y,z0,w,0),P(x1,y,z1,w,q),P(x0,y,z1,0,q)],y===y1?up:down,kind,w,q);
      if(ends)for(const x of [x0,x1])m.face([P(x,y0,z0,0,0),P(x,y0,z1,q,0),P(x,y1,z1,q,h),P(x,y1,z0,0,h)],x===x0?left:right,kind,q,h);
    }
    function pier(x0,x1){
      flat(x0,x1,0,top,D,scarlet,PIER);
      for(const x of [x0,x1])m.face([P(x,0,0,0),P(x,top,0,0),P(x,top,D,D),P(x,0,D,D)],x===x0?left:right,PIER,D,top);
    }
    const pitch=length/count;
    for(let i=0;i<count;i++){
      const id=index-i;
      const stair=!solar&&id===24;
      const width=stair?2:1;
      const x0=i*pitch,x1=(i+width)*pitch;
      // The two end piers are heavier. The other piers stop at the
      // parapet, always projecting past the front of both shades.
      const l=x0+(i===0&&index>=28?.78:.268);
      const r=x1-(i+width===count&&id===0?.79:.268);
      const mid=(l+r)*.5;
      m.style=[id,storey,plinth,solar?1:0];
      if(!i)pier(0,l);
      pier(r,i+width===count?x1:x1+.268);
      flat(l,r,0,top,0,stair?ivory:rose,stair?STAIR:WALL);
      if(stair){
        for(const x of [l,r])flat(x-.016,x+.016,0,top,.018,iron,METAL);
        ledge(mid-.97,mid+.97,.12,2.92,.003,.081,iron,DOOR,true);
        ledge(l,r,3.02,3.21,0,.47,ivory,SHADE);
        i++;
        continue;
      }
      for(let f=0;f<3;f++){
        const y=plinth+storey*f;
        const sill=y+SILL*storey;
        // The deeper thin shelf under a condenser is distinct from
        // the broad fascia between storeys.
        ledge(l,r,sill-.14,sill,0,.457,ivory,SHADE);
        if(f<2)ledge(l,r,y+storey*(1-PITCH),y+storey,0,.368,ivory,SHADE);
        if(!field.liteMaps&&(id>1||solar)){
          const sill0=y+storey*(f===0?.166:.296);
          ledge(l,r,sill0-.053,sill0,0,.105,stone,SHADE);
        }
        if(!(solar?mainUnits:units)[f].includes(id))continue;
        const offset=.618*Math.sin(3.733*id+2.13*f);
        const add=t=>{
          const [x,,z]=P(t,sill,.018);
          condensers.push({x,z,y:sill+.048,turn:Math.atan2(n[0],n[2])});
        };
        if(id===4&&f===2||id===13&&f===1){add(mid-.56);add(mid+.56);}
        else add(mid+offset);
        if(!field.liteMaps&&(id*13+f*3)%7<3){
          const pipe=mid+offset+(offset>0.?-.52:.52);
          // Return line from the side valve to the backing wall.
          ledge(pipe-.019,pipe+.019,sill+.05,sill+.353,.039,.212,stone,METAL);
          ledge(pipe-.019,pipe+.019,sill+.328,sill+.38,0,.213,stone,METAL);
        }
      }
      // Pair of glazed doors beside the covered passage. The survey's
      // entrance and interactive doorway stay in the passage itself.
      if(!solar&&(id===6||id===7)){
        flat(mid-.995,mid+.995,.074,2.56,.053,iron,DOOR);
        ledge(l,r,2.62,2.81,.015,.485,iron,LOUVRE,true);
      }
    }
    // Mitres on the ends follow the same corners as the rest of B1.
    const edge=(p,t,h,o,v)=>p?[p[0],h,p[1],t,v]:P(t,h,o,t,v);
    const L=length;
    const outer=(h,v)=>[edge(start?.out,0,h,D,v),edge(end?.out,L,h,D,v)];
    const inner=(h,v)=>[edge(start?.in,0,h,-.24,v),edge(end?.in,L,h,-.24,v)];
    const strip=(p,q,n,height,kind)=>m.face([p[0],p[1],q[1],q[0]],n,kind,L,height);
    m.style=[index,storey,plinth,0];m.colour=ivory;
    strip(outer(top,0),outer(T,T-top),n,T-top,CAP);
    strip([P(0,top,0,0,0),P(L,top,0,L,0)],outer(top,D),down,D,SHADE);
    m.colour=stone;
    strip(outer(T,0),inner(T,D+.24),up,D+.24,SHADE);
    strip(inner(H,0),inner(T,T-H),[-n[0],0,-n[2]],T-H,CAP);
    // Close the return at the short step above the entrance. The wall
    // strips meet at slightly different depths on either side of it.
    if(solar&&!end){
      m.colour=ivory;
      m.face([P(L,top,D,0,0),P(L,top,0,D,0),P(L,T,0,D,T-top),P(L,T,D,0,T-top)],right,CAP,D,T-top);
    }
  }

  function roof(piece,at=H){
    m.colour=stone;
    m.face(piece.map(p=>[p[0],at,p[1],dot(p,a),dot(p,c)]),up,ROOF,0,at);
  }

  function build(){
    spans.sort((p,q)=>p.w-q.w);
    const runs=[];
    for(const s of spans){
      const r=runs.at(-1);
      if(r&&Math.hypot(r.B[0]-s.A[0],r.B[1]-s.A[1])<.06){r.B=s.B;r.e=s.e;r.end=s.end;}
      else runs.push({...s});
    }
    for(const r of runs){
      // The first 21 bays include the portico. A 22 cm step in the wall
      // beside it separates them from the nine bays facing the pool.
      if(solar){
        if(r.e-r.w>45)front(r,20,21);
        else front(r,29,9);
      }
      // Electrical: west wing, east wing and one bay over the passage.
      else if(r.e-r.w>30)front(r,28,24);
      else if(r.e-r.w>8)front(r,3,4);
      else front(r,4,1);
    }
    fittings(m,slab,field.liteMaps);
    const mesh=new THREE.Mesh(m.build(),electricalMaterial(field,vertex));
    mesh.name=solar?'Main building elevation':'Electrical courtyard';
    return mesh;
  }
  return {collect,roof,build};
}

// Low equipment near the middle of the flat slab. Its outline, roof
// elevation and the height of the parapet are not changed by the kit.
function fittings(m,{H,a,c,solar},lite){
  const p=(x,z,y,u,v)=>[x*a[0]+z*c[0],H+y,x*a[1]+z*c[1],u,v];
  m.style=[0,0,0,0];
  function box(x,z,w,d,h,y,colour){
    const x0=x-w*.5,x1=x+w*.5,z0=z-d*.5,z1=z+d*.5;
    const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    m.colour=colour;
    for(let i=0;i<4;i++){
      const b=corners[i],e=corners[(i+1)%4];
      const n=[-1,-1,1,1][i],v=i%2?a:c,width=i%2?d:w;
      const s=i%2?-n:n;
      m.face([p(...b,y,0,0),p(...e,y,width,0),p(...e,y+h,width,h),p(...b,y+h,0,h)],[v[0]*s,0,v[1]*s],METAL,width,h);
    }
    m.face([p(x0,z0,y+h,0,0),p(x1,z0,y+h,w,0),p(x1,z1,y+h,w,d),p(x0,z1,y+h,0,d)],up,METAL,w,d);
  }
  if(solar){
    // Flight 12, 02:34. Three narrow tables stand clear of the screed.
    // Leave the service aisle and the isolated gap in the middle row.
    const depth=2.01,rise=.423;
    const normal=[c[0]*rise,depth,c[1]*rise].map(v=>v/Math.hypot(depth,rise));
    for(const [z,x0,x1] of [[7.42,17.21,119.1],[14.06,17.17,38.42],[14.06,39.37,118.4],[20.28,17.67,117.91]]){
      const h=1.99;
      m.style=[0,0,0,2];
      m.colour=[.151,.169,.188];
      m.face([p(x0,z,h,x0,0),p(x1,z,h,x1,0),p(x1,z+depth,h-rise,x1,depth),p(x0,z+depth,h-rise,x0,depth)],normal,METAL,x1-x0,depth);
      m.style=[0,0,0,0];
      box((x0+x1)*.5,z,x1-x0,.055,.082,h-.082,stone);
      box((x0+x1)*.5,z+depth,x1-x0,.055,.082,h-rise-.082,stone);
      const spacing=(x1-x0)/Math.ceil((x1-x0)/3.26);
      for(let x=x0+.1;x<x1+.17;x+=spacing){
        box(x,z+.34,.072,.084,h-.072,0,iron);
        if(!lite){
          box(x,z+1.74,.069,.079,h-.39,0,iron);
          box(x,z+.34,.313,.32,.19,0,stone);
          box(x,z+1.74,.313,.32,.19,0,stone);
        }
      }
    }
    box(39.18,18.08,.615,.629,.83,0,smoke);
    box(74.62,17.02,1.64,1.57,.963,0,stone);
    return;
  }
  box(32.19,83.14,2.19,3.56,.487,0,stone);
  box(32.19,83.14,2.34,3.68,.07,.487,[.278,.248,.234]);
  for(const z of [82.03,83.45,84.89]){
    box(34.04,z,.91,.91,.498,0,[.074,.069,.061]);
    box(34.04,z,.482,.482,.09,.498,iron);
  }
  // Two runs of surface wiring, stanchions and abandoned mounting rails.
  for(const x of [30.05,1.44]){
    const w=x>5?.64:1.53;
    for(const s of [-1,1]){
      const u=x+s*w*.5;
      for(let i=0;i<10;i++){
        const z=72.46+1.53*i;
        box(u,z,.055,.056,.406,0,iron);
        if(!lite)box(u,z,.184,.191,.087,0,stone);
      }
      box(u,79.32,.062,13.83,.065,.406,smoke);
      if(!lite)box(u,79.32,.054,13.83,.05,.269,iron);
    }
  }
  for(const x of [-24.42,-18.57,13.94,42.51,54.63]){
    box(x,78.81,.079,15.96,.042,0,stone);
  }
}
