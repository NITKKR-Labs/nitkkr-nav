import {saddle} from './cycle-fit.js';
// Added pieces are authored directly in the skeleton's metre-scale bind pose.
// Material identifiers let the whole articulated figure draw in one instanced pass.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {drawCast} from './ink/cast.js';
import {options} from './ink/options.js';
import {atDistance} from './ink/distance.js';

export const PART = Object.freeze({
  UNIFORM:0, SKIN:1, SHOE:2, HAIR:3, EYE:4, MOUTH:5, PACK:6, POCKET:7,
  TAPE:8, METAL:9, PIPING:10, BOTTLE:11, BADGE:12, WATCH:13, CAP:14,
  TAIL:15, GLASSES:16, SOLE:17, FRAME:18, RUBBER:19, RIM:20, LIGHT:21,
  CANOPY:24, SHAFT:25, GRIP:26,
  HEADLAMP:27, REFLECTOR:28, CURLS:29, BUN:30, SIDE:31, TURBAN:32,
  HOOD:33, WATCHCASE:34, CORD:35,
  TROUSER:36, SLEEVE:37, LASH:38, WAVE:39, BRAID:40, BOB:41,
  CARGO:42, FLAP:43, LACE:44, LAPEL:45, PLEAT:46, LOOP:47, TIE:48,
  LONG:49, STUD:50, DISTANT:51, SWIMCAP:52, STRAP:53, LENS:54, BALL:55, RIBBON:56, BANGLE:57,
  OVERLAY:58, TRIM:59, EAR:60, PEN:61, HOOP:62, PARTING:63, CROP:64, TUFT:65,
  WAISTCOAT:66, TANK:67, COLLAR:68, PLACKET:69, COLLEGEMARK:70, BRIM:71,
  SPORTSHORT:72, SOCK:73, LID:74, GATHER:75, POLO:76, NECKLINE:77,
});
const V = (...p)=>new T.Vector3(...p);
const HALF = Math.PI/2;

export function assemble(skinned) {
  const positions=[],normals=[],parts=[],joints=[],weights=[],indices=[];
  const pen=[];
  function append(g,part,joint,permanent=false) {
    const count = positions.length/3;
    const {position,normal,skinIndex,skinWeight}=g.attributes;
    for(let i=0;i<position.count;i++) {
      positions.push(position.getX(i),position.getY(i),position.getZ(i));
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      parts.push(typeof part==='number'?part:part[i]);
      if (!skinned) {joints.push(joint);continue;}
      const ink=g.attributes.aInk;
      if(ink)pen.push(ink.getX(i),ink.getY(i),ink.getZ(i));
      else pen.push(0,0,0);
      if (skinIndex) {
        joints.push(skinIndex.getX(i),skinIndex.getY(i),skinIndex.getZ(i),skinIndex.getW(i));
        weights.push(skinWeight.getX(i),skinWeight.getY(i),skinWeight.getZ(i),skinWeight.getW(i));
      } else {
        joints.push(joint,0,0,0);
        weights.push(1,0,0,0);
      }
    }
    for(let i=0;i<(g.index?.count ?? position.count);i++) indices.push(count+(g.index ? g.index.getX(i) : i));
    if (!permanent) g.dispose();
  }
  function box(part,bone,[x,y,z],[w,h,d],round=0) {
    const g=round?new RoundedBoxGeometry(w,h,d,1,round):new T.BoxGeometry(w,h,d);
    append(g.translate(x,y,z),part,bone);
  }
  function oval(part,bone,[x,y,z],[w,h,d],n=7) {
    append(new T.SphereGeometry(1,n,Math.max(4,Math.round(n*0.62))).scale(w,h,d).translate(x,y,z),part,bone);
  }
  function bar(part,bone,start,end,r1,r2=r1,n=7) {
    const a=V(...start),b=V(...end),length=a.distanceTo(b);
    const rot=new T.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());
    const g=new T.CylinderGeometry(r2,r1,length,n).applyQuaternion(rot);
    const centre=a.lerp(b,0.5);
    append(g.translate(centre.x,centre.y,centre.z),part,bone);
  }
  function curve(part,bone,pts,size,segments=12,scaleX=1) {
    const path=new T.CatmullRomCurve3(pts.map(([x,y,z])=>V(x/scaleX,y,z)));
    append(new T.TubeGeometry(path,segments,size,6,false).scale(scaleX,1,1),part,bone);
  }
  function finish() {
    const geo=new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('aPart',new T.Uint8BufferAttribute(parts,1));
    if(skinned) {
      geo.setAttribute('aJoints',new T.Uint8BufferAttribute(joints,4));
      geo.setAttribute('aInk',new T.Float32BufferAttribute(pen,3));
      geo.setAttribute('aWeights',new T.Float32BufferAttribute(weights,4));
    }else geo.setAttribute('aFork',new T.Uint8BufferAttribute(joints,1));
    return geo;
  }
  return {append,box,oval,bar,curve,finish};
}

function commuterBag(b, J, near) {
  const {PACK,POCKET,TAPE,PIPING,METAL,BOTTLE,BADGE}=PART;
  const back=J.spine_03;
  b.box(PACK,back,[0,1.295,-0.191],[0.319,0.458,0.173],near?0.071:0);
  b.box(POCKET,back,[0,1.215,-0.275],[0.275,0.211,0.071],near?0.042:0);
  if (!near) return;
  // Woven carry loop, binding, rain flap, double zip with metal pulls.
  b.curve(TAPE,back,[[-0.063,1.495,-0.178],[-0.045,1.558,-0.177],[0.045,1.558,-0.177],[0.063,1.495,-0.178]],0.009);
  b.curve(TAPE,back,[[-0.158,1.182,-0.207],[-0.158,1.412,-0.207],[-0.134,1.490,-0.207],[-0.091,1.522,-0.207],
    [0,1.523,-0.207],[0.091,1.522,-0.207],[0.134,1.490,-0.207],[0.158,1.412,-0.207],[0.158,1.182,-0.207]],0.005,32);
  b.box(TAPE,back,[0,1.285,-0.308],[0.225,0.009,0.006]);
  b.box(METAL,back,[0.088,1.273,-0.314],[0.009,0.03,0.005]);
  b.box(TAPE,back,[0.088,1.254,-0.314],[0.009,0.014,0.006]);
  b.box(PIPING,back,[0,1.16,-0.311],[0.195,0.011,0.004]);
  b.box(BADGE,back,[0,1.394,-0.278],[0.146,0.065,0.006],0.002);
  b.box(PIPING,back,[0,1.355,-0.278],[0.081,0.006,0.006]);
  for (const s of [-1,1]) {
    b.box(METAL,back,[s*0.035,1.505,-0.252],[0.009,0.029,0.01]);
    webbing(b,J,s);
    b.box(METAL,J.spine_02,[s*.142,1.309,.141],[.039,.019,.009]);
    b.box(POCKET,back,[s*0.16,1.187,-0.188],[0.087,0.15,0.103],0.025);
  }
  b.bar(BOTTLE,back,[-0.165,1.193,-0.192],[-0.165,1.351,-0.192],0.034,0.033,10);
  b.bar(METAL,back,[-0.165,1.349,-0.192],[-0.165,1.369,-0.192],0.033,0.021,10);
  b.bar(TAPE,back,[-0.165,1.368,-0.192],[-0.165,1.385,-0.192],0.021,0.021,10);
}

// Follow the shoulder and shirt cross sections. Each row contains the
// centre of the pad, a vector from its centre to the outer seam, and
// the thickness of the padding in millimetres.
function webbing(b,J,s){
  const sections=[
    [98,1461,-151,20,0,0,6],
    [111,1511,-127,23,1,0,8],
    [120,1540,-102,26,2,0,9],
    [123,1557,-78,27,1,0,10],
    [123,1562,-51,27,-2,0,10],
    [121,1564,-31,27,-4,0,10],
    [118,1561,-7,27,-6,0,10],
    [116,1552,15,27,-8,0,10],
    [114,1534,42,27,-9,-2,10],
    [114,1511,71,27,-9,-3,10],
    [116,1481,103,27,-6,-6,10],
    [119,1451,130,26,-3,-8,10],
    [122,1420,148,25,-1,-10,10],
    [126,1380,155,24,0,-13,10],
    [133,1334,141,23,0,-15,9],
    [141,1307,133,20,0,-11,8],
    [148,1285,124,13,0,-9,5],
    [168,1234,92,10,2,-10,4],
    [189,1198,52,6,5,-12,4],
    [198,1176,4,3,9,-7,4],
    [188,1152,-58,2,12,-3,4],
    [133,1133,-172,0,13,-1,4],
  ];
  const section=[[1,0],[.94,.73],[.78,1],[-.78,1],[-.94,.73],[-1,0],[-.78,-1],[.78,-1]];
  const g=new T.BufferGeometry(),positions=[],indices=[],joints=[],weights=[];
  const side=s>0?'_l':'_r';
  // Match the sleeve and collar skinning under the pad. A rigid strap
  // would clip through the moving shoulder as the wearer swings an arm.
  const clavicle=J['clavicle'+side],arm=J['upperarm'+side];
  const shoulder=[
    [0,0,0],[.14,.12,0],[.29,.21,.061],[.369,.332,.11],
    [.371,.373,.14],[.41,.344,.14],[.43,.302,.14],[.45,.214,.13],
    [.43,.176,.08],[.33,.162,.04],[.219,.13,0],[.14,.098,0],
  ];
  const axis=i=>V(...sections[Math.min(sections.length-1,Math.max(0,i))].slice(0,3));
  for(let i=0;i<sections.length;i++){
    const centre=axis(i),seam=V(...sections[i].slice(3,6));
    const pad=axis(i+1).sub(axis(i-1)).cross(seam).setLength(sections[i][6]);
    for(const [j,[u,v]] of section.entries()){
      const p=centre.clone().addScaledVector(seam,u).addScaledVector(pad,v);
      if(i<shoulder.length){
        const [a,c,d]=shoulder[i];
        joints.push(J.spine_03,clavicle,arm,J.neck_01);
        weights.push(1-a-c-d,a,c,d);
        p.y+=3.8*a;
        p.z+=3.7*a;
      }else{
        // Carry the lower strap around the waist, then blend back into
        // the rigid pack where the webbing is fixed to the bottom seam.
        const a=[.29,.579,.85,1,1,.64,.378,.334,.284,0][i-12];
        const c=[0,0,0,0,0,.349,.576,.576,.348,0][i-12];
        joints.push(J.spine_03,J.spine_02,J.spine_01,0);
        weights.push(Math.max(0,1-a-c),a,c,0);
      }
      positions.push(p.x*s*.001,p.y*.001,p.z*.001);
      if(i===sections.length-1)continue;
      const n=section.length,a=i*n+j,d=i*n+(j+1)%n;
      if(s>0)indices.push(a,d,a+n,a+n,d,d+n);
      else indices.push(a,a+n,d,a+n,d+n,d);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('skinIndex',new T.Uint8BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(indices);g.computeVertexNormals();
  b.append(g,PART.TAPE,J.spine_03);
}

function umbrella(b,near) {
  const {CANOPY,SHAFT,GRIP}=PART;
  const top=[-0.098,2.214,0.036], base=[-0.251,1.08,0.27];
  b.append(new T.SphereGeometry(1,near?32:8,near?5:2,0,2*Math.PI,0,1.39)
    .scale(0.599,0.315,0.599).translate(-0.099,1.875,0.038),CANOPY,0);
  b.bar(SHAFT,0,base,top,0.007,0.006,6);
  if(!near)return;
  b.bar(GRIP,0,base,[-0.226,1.272,0.23],0.016,0.015,8);
  b.curve(GRIP,0,[base,[-0.258,1.043,0.263],[-0.261,1.031,0.233],[-0.263,1.048,0.209]],0.013,7);
  for(let i=0;i<8;i++) {
    const a=Math.PI*i/4;
    const edge=[-0.099+Math.cos(a)*0.59,1.927,0.038+Math.sin(a)*0.59];
    b.bar(SHAFT,0,[-0.123,2.034,0.075],edge,0.003,0.003,4);
    b.oval(GRIP,0,edge,[0.008,0.011,0.008],5);
  }
}

export function studentGeometry(man,J,near) {
  const b=assemble(true);
  if(near){drawCast(b,J,PART);options(b,J,PART);}
  else atDistance(b,J,PART);
  // Shared prop topology. A meal reuses it for a folded bite held at
  // the fingers, so no extra vertices are carried by regular walkers.
  b.oval(PART.BALL,J.hand_r,[0,0,0],[.122,.122,.122],near?16:6);
  commuterBag(b,J,near);
  umbrella(b,near);
  return b.finish();
}

export function cycleGeometry() {
  const b=assemble(false), {FRAME,RUBBER,RIM,METAL,LIGHT,HEADLAMP,REFLECTOR}=PART;
  const rear=[0,0.34,-0.453], front=[0,0.34,0.622], crank=[0,0.324,0.022];
  const seat=[0,0.818,-0.118],head=[0,0.87,0.49];
  const tube=(a,c,r=0.016,type=FRAME,fork=0)=>b.bar(type,fork,a,c,r,r,6);
  for(const point of [front,rear]) {
    const fork=point===front?1:0;
    b.append(new T.TorusGeometry(0.316,0.024,6,28).rotateY(HALF).translate(...point),RUBBER,fork);
    b.append(new T.TorusGeometry(0.289,0.008,4,28).rotateY(HALF).translate(...point),METAL,fork);
    // Both wheels rotate about their hubs on top of the rider's world transform.
    for (let k=0;k<8;k++){
      const angle=Math.PI*k/8;
      const rim=sign=>[0,0.34+sign*Math.cos(angle)*0.291,point[2]+sign*Math.sin(angle)*0.291];
      tube(rim(1),rim(-1),0.0028,RIM,fork);
    }
    b.box(REFLECTOR,fork,[0,0.564,point[2]],[0.016,0.024,0.069]);
    tube([-0.076,point[1],point[2]],[0.076,point[1],point[2]],0.028,METAL,fork);
    for(const s of [-1,1]) {
      const hub=[s*0.052,point[1],point[2]];
      tube(hub,fork?[s*0.034,0.795,0.509]:seat,fork?0.013:0.009,FRAME,fork);
      if(fork)tube([s*0.034,0.795,0.509],head,0.014,FRAME,1);
      else tube(hub,[s*0.041,0.324,0.022],0.01);
    }
  }
  tube(crank,head,0.025);tube(seat,head,0.021);tube(crank,seat,0.021);
  tube(seat,saddle,0.014,METAL);
  b.oval(RUBBER,0,saddle,[0.091,0.035,0.124]);
  // Handlebar, knurled grips, brake levers, looped cables, bell and lamp.
  // The complete front assembly turns on one common steering axis.
  tube(head,[0,1.111,0.432],0.017,METAL,1);
  tube([0,1.111,0.432],[0,1.112,0.399],0.015,FRAME,1);
  tube([-0.294,1.112,0.399],[0.294,1.112,0.399],0.011,METAL,1);
  for(const s of [-1,1]) {
    tube([s*0.199,1.112,0.399],[s*0.307,1.112,0.399],0.019,RUBBER,1);
    tube([s*0.19,1.112,0.399],[s*0.202,1.112,0.399],0.019,FRAME,1);
    tube([s*0.169,1.112,0.399],[s*0.185,1.112,0.399],0.018,RUBBER,1);
    b.curve(METAL,1,[[s*0.175,1.111,0.399],[s*0.184,1.098,0.454],[s*0.27,1.08,0.47]],0.0063,5);
    b.curve(RUBBER,1,[[s*0.18,1.092,0.438],[s*0.138,1.04,0.563],[s*0.032,0.978,0.571],
      [-s*0.027,0.91,0.494],[-s*0.02,0.77,0.52]],0.0038,12);
  }
  tube([0.133,1.11,0.399],[0.133,1.146,0.399],0.009,RUBBER,1);
  b.oval(METAL,1,[0.133,1.15,0.399],[0.031,0.022,0.03],10);
  tube([0.137,1.138,0.399],[0.169,1.131,0.367],0.005,RUBBER,1);
  b.oval(RUBBER,1,[0.171,1.132,0.365],[0.008,0.009,0.014]);
  b.box(RUBBER,1,[0,1.049,0.465],[0.074,0.046,0.068],0.011);
  b.box(HEADLAMP,1,[0,1.049,0.5],[0.063,0.031,0.006]);
  tube([-0.076,0.324,0.022],[0.076,0.324,0.022],0.046,METAL);
  b.oval(RUBBER,0,[0,0.765,-0.162],[0.051,0.029,0.041]);
  b.oval(LIGHT,0,[0,0.765,-0.19],[0.041,0.021,0.019]);
  // Gears and chain. The crank arms rotate, the pedals stay flat.
  b.append(new T.TorusGeometry(0.085,0.008,4,16).rotateY(HALF).translate(-0.056,0.324,0.022),METAL,0);
  b.append(new T.TorusGeometry(0.039,0.005,4,12).rotateY(HALF).translate(-0.056,0.34,-0.453),METAL,0);
  for(let i=0;i<3;i++) {
    const a=Math.PI*i/3;
    const point=s=>[-0.056,0.324+s*0.082*Math.cos(a),0.022+s*0.082*Math.sin(a)];
    tube(point(1),point(-1),0.006,22);
  }
  for(const s of [-1,1]) {
    tube([-0.056,0.34+0.04*s,-0.453],[-0.056,0.324+0.085*s,0.022],0.004,RUBBER);
    b.bar(22,0,[s*0.069,0.324,0.022],[s*0.069,0.324+0.163*s,0.022],0.012);
    b.box(23,0,[s*0.115,0.324+0.163*s,0.022],[0.091,0.018,0.068]);
  }
  return b.finish();
}
