// Custom shell pieces use the same four-bone palette as the starter figure.
// They share the existing instance batch rather than adding draws per student.
import * as T from 'three';
import {headHair} from './hair.js';
const pi=Math.PI;
const {sin,cos}=Math;
const smooth=T.MathUtils.smoothstep;

// On one side of the neckline two nearly coincident vertices have
// opposite normals. They're connected to long skin triangles above the
// collar. Blend their normals toward a section of the neck, easing the
// join into the shoulder. Only edit the assembled copy of the geometry.
export function smoothNeck(geometry,P){
  const {position,normal,aPart}=geometry.attributes;
  const v=new T.Vector3(),outward=new T.Vector3();
  for(let i=0;i<position.count;i++){
    if(aPart.getX(i)!==P.SKIN)continue;
    const y=position.getY(i);
    if(y<1.527||y>1.593)continue;
    const x=position.getX(i),z=position.getZ(i);
    if(z<=0||Math.abs(x)>=.07)continue;
    const collar=smooth(y,1.527,1.544)*(1.-smooth(y,1.557,1.593));
    const front=smooth(z,0,.013)*(1.-smooth(Math.abs(x),.057,.07));
    outward.set(x,.009,z+.005).normalize();
    v.fromBufferAttribute(normal,i).lerp(outward,collar*front).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
  }
}

// The provided suit is one mesh with six physically separate panels. Classify
// connected components once so an oversized shirt hem and the trouser waistband
// can overlap without a hard material transition at a fixed world height.
export function panels(g,P){
  const rows=g.attributes.position,indices=g.index.array;
  const parent=Int32Array.from({length:rows.count},(_,i)=>i);
  const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(let i=0;i<indices.length;i+=3){
    const root=find(indices[i]);
    parent[find(indices[i+1])]=parent[find(indices[i+2])]=root;
  }
  const flags=new Uint8Array(rows.count);
  for(let i=0;i<rows.count;i++){
    const k=find(i);
    if(rows.getY(i)<.7)flags[k]=P.TROUSER;
    if(Math.abs(rows.getX(i))>.3)flags[k]=P.SLEEVE;
  }
  return Uint8Array.from(parent,(_,i)=>flags[find(i)]);
}

// Author a ring loft with shared normals across the final seam. Each callback
// returns position, four joint IDs and their blend weights.
function loft(n,rows,build,reverse=false,open=false){
  const xyz=[],faces=[],joints=[],weights=[];
  const points=open?n+1:n;
  for(let r=0;r<rows;r++){
    for(let i=0;i<points;i++){
      const at=r*points+i,next=r*points+(i+1)%points;
      const [x,y,z,j,w]=build(i/n,r);
      xyz.push(x,y,z);
      joints.push(...j);
      weights.push(...w);
      if(r===rows-1||i===n)continue;
      if(reverse)faces.push(at,next,at+points,next,next+points,at+points);
      else faces.push(at,at+points,next,next,at+points,next+points);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('skinIndex',new T.Uint8BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(faces);
  return g.computeVertexNormals(),g;
}

function longSleeve(b,J,P,s){
  // Centreline at y=1.509, z=-.076. The fabric falls below the straight
  // arm between the drop shoulder and the two seams of the wrist cuff.
  const rings=[
    [.252,.061,-.003],[.298,.076,-.004],[.332,.079,-.007],
    [.376,.081,-.006],[.431,.085,-.008],[.469,.079,-.011],
    [.496,.081,-.009],[.534,.073,-.012],[.569,.071,-.014],
    [.582,.064,-.011],[.594,.071,-.01],[.617,.057,-.005],
    [.625,.045,-.003],[.629,.047,-.003],[.651,.044,-.002],
    [.654,.041,0],[.654,.032,0]
  ];
  const end=s>0?'_l':'_r',a=J['upperarm'+end],c=J['lowerarm'+end];
  const g=loft(11,rings.length,(u,i)=>{
    const [x,rad,drift]=rings[i],angle=2*pi*u;
    const wrinkle=.0034*sin(5*angle+i*.49)*sin(pi*i/(rings.length-1));
    const blend=smooth(x,.391,.509);
    return [x*s,1.509+drift+sin(angle)*(rad+wrinkle),-.076+cos(angle)*(rad+wrinkle),
      [a,c,0,0],[1-blend,blend,0,0]];
  },s<0);
  b.append(g,P.LONG,a);
}

function overshirt(b,J,P,s){
  // Folded points at the neck and a two-layer relief around the open front.
  const coords=[
    [.046,1.532,.126],[.069,1.561,.082],[.094,1.534,.08],
    [.114,1.45,.159],[.082,1.469,.172],[.071,1.499,.161]
  ];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords.flatMap(([x,y,z])=>[s*x,y,z]),3));
  g.setIndex(s>0?[0,4,1,1,4,2,2,4,3,0,5,4]:[0,1,4,1,2,4,2,3,4,0,4,5]);
  g.computeVertexNormals();
  b.append(g,P.LAPEL,J.spine_03);
}

function trainers(b,J,P,s){
  const foot=J['foot_'+(s>0?'l':'r')];
  for(let i=0;i<5;i++){
    const z=.018+.0162*i,y=.126-.669*z;
    const x=.111*s;
    b.bar(P.LACE,foot,[x-.019,y+.005,z-.007],[x+.019,y-.005,z+.007],.0024,.0021,5);
    b.bar(P.LACE,foot,[x+.019,y+.006,z-.007],[x-.019,y-.004,z+.007],.0024,.0021,5);
  }
  b.box(P.LOOP,foot,[.12*s,.079,-.119],[.021,.039,.011]);
}

function pockets(b,J,P,s){
  const joint=J['thigh_'+(s>0?'l':'r')];
  b.box(P.CARGO,joint,[.215*s,.697,.011],[.039,.165,.133],.013);
  b.box(P.CARGO,joint,[.235*s,.695,.011],[.006,.13,.016]);
  b.box(P.FLAP,joint,[.222*s,.766,.011],[.041,.05,.143],.009);
  for(const d of [-1,1])b.bar(P.STUD,joint,[.239*s,.761,.011+.04*d],[.245*s,.761,.011+.04*d],.006,.005,6);
}

function pleats(b,J,P,near){
  // Sample the two thigh and two shin matrices per hem point. The shader
  // sweeps each ring around the moving legs, including while seated.
  const n=near?56:16,rows=near?12:5;
  const shell=loft(n,rows,(u,i)=>{
    const t=2*pi*u;
    const height=1.029-.696*i/(rows-1);
    const pleat=near?sin(t*14):sin(t*4)*.43;
    const r=1+.076*pleat;
    return [sin(t)*r,height,cos(t)*r,
      [J.thigh_l,J.thigh_r,J.calf_l,J.calf_r],[1,0,0,0]];
  });
  b.append(shell,P.PLEAT,J.pelvis);
}

function swimwear(b,J,P,near){
  const head=J.Head;
  // A shaped cap sits behind the eyebrows, lower over the ears and nape.
  const cap=new T.SphereGeometry(1,near?20:7,near?9:4,0,2*pi,0,2.058);
  const pos=cap.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const low=1-smooth(y,-.425,.59);
    pos.setXYZ(i,.097*x*(1+.045*low),1.746+.115*y+.082*z*low,-.002+.115*z);
  }
  cap.computeVertexNormals();
  b.append(cap,P.SWIMCAP,head);
  if(!near)return;
  for(const s of [-1,1]){
    b.oval(P.STRAP,head,[s*.034,1.731,.103],[.029,.022,.014],10);
    b.oval(P.LENS,head,[s*.034,1.731,.111],[.024,.016,.009],10);
    for(const side of [-1,1])b.curve(P.STRAP,head,[
      [s*.054,1.735,.1],[s*.079,1.735,.062],[s*.095,1.739+side*.006,.005],
      [s*.088,1.749+side*.01,-.054],[s*.067,1.756+side*.012,-.09],[0,1.762+side*.016,-.117]
    ],.0034,9);
  }
  b.bar(P.STRAP,head,[-.013,1.735,.113],[.013,1.735,.113],.0035);
}

export function tailor(b,J,P,near){
  pleats(b,J,P,near);
  swimwear(b,J,P,near);
  if(near)headHair(b,J,P,loft);
  else b.oval(P.DISTANT,J.Head,[0,1.704,-.071],[.104,.155,.09],6);
  for(const s of [-1,1]){
    if(near){
      longSleeve(b,J,P,s);
      pockets(b,J,P,s);
      overshirt(b,J,P,s);
      trainers(b,J,P,s);
    }
  }
}
