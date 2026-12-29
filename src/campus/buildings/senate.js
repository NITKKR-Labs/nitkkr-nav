// Mapped drum, low grey dome, pale rim and flanking mechanical wing follow
// drone 0018. The windows around the unseen side are interpolated.
import {aeTurn,aeWorld} from '../architecture/ae-layout.js';
import {senatePorch} from '../architecture/senate-layout.js';
import {senateCourt} from './senate-court.js';
import {inset} from './plain.js';
import { FINISH as F } from '../things/paint.js';
import { kit, rad, rect, WHITE, INK, GLASS, STEEL, STONE, sRGB, tone } from '../architecture/kit.js';
import { CEMENT, both, drain, festival, roof, roundLight } from '../architecture/parts.js';

const red=sRGB(0x994338), terracotta=sRGB(0x9a4938), buff=sRGB(0xe2bfa3);
const concrete=sRGB(0xc79c81);

export function dome(k,y,r,height,colour=STEEL,n=30,ribs=false) {
  const pos=(i,t)=>{
    const a=i*2*Math.PI/n;
    return [Math.cos(a)*r*Math.cos(t),y+height*Math.sin(t),Math.sin(a)*r*Math.cos(t)];
  };
  const rings=6;
  for (let j=0;j<rings;j++) {
    const t=j*Math.PI/(rings*2),u=(j+1)*Math.PI/(rings*2);
    for(let i=0;i<n;i++) {
      k.draw(tone(colour, .932+(i%3)*.043),F.metal,.15).quad(pos(i,t),pos(i+1,t),pos(i+1,u),pos(i,u));
      if(ribs && !(i%2)) k.draw(STONE,F.metal,.19).tube(pos(i,t),pos(i,u),.059,4);
    }
  }
  k.draw(STEEL,F.enamel).post(0,0,.113,.106,y+height-.03,y+height+.247,8);
}

function aerial(k) {
  const { draw, box }=k;
  const steel=sRGB(0x777676);
  for(const side of both)for(const a of both) {
    draw(steel,F.metal,.44).post(side*.447,a*.447,.036,.035,7.87,19.63,6);
    box(side*.449,7.813,a*.446,.35,.423,.351,CEMENT,F.cement,.37);
  }
  for(let j=0;j<10;j++) {
    const y=8.1+j*1.15, e=j%2?.443:-.443;
    for(const s of both) {
      draw(steel,F.metal,.34).tube([-e,y,s*.446],[e,y+1.15,s*.446],.021,4);
      draw(steel,F.metal,.31).tube([s*.446,y,-e],[s*.446,y+1.15,e],.021,4);
    }
  }
  for(let i=0;i<3;i++)k.at(0,0,i*2*Math.PI/3,()=>{
    box(0,17.65,.752,.287,1.793,.135,WHITE,F.enamel);
    box(0,18.369,.529,.04,.069,.447,STEEL,F.metal);
  });
}

export function senate(field) {
  const k=kit(field), { box, at, draw, windowBay }=k;
  at(165,-2.5,rad(-123),()=>{
    draw(red,F.brick).post(0,0,13.279,13.279,.01,8.171,40);
    draw(tone(red,.72),F.cement,.27).post(0,0,13.338,13.338,0,.251,40,false);
    draw(terracotta,F.plaster,.46).post(0,0,13.481,13.481,7.455,8.313,40,false);
    draw(tone(terracotta,.72),F.plaster,.43).post(0,0,13.503,13.503,8.26,8.358,40,false);
    draw(sRGB(0xc29281),F.cement,.43).post(0,0,13.62,13.62,8.358,8.483,40);
    for (let i=0;i<20;i++) {
      const turn=i*Math.PI/10;
      at(0,0,turn,()=>{
        box(0,7.395,13.318,.273,1.363,.794,concrete,F.plaster,.62);
        box(0,8.482,12.055,.209,.244,2.373,concrete,F.cement,.33);
      });

      at(0,0,turn+Math.PI/20,()=>{
        box(0,.39,13.163,3.57,6.8,.222,buff,F.plaster,.39);
        for (const y of [1.04,4.799]) windowBay(0,y,13.291,1.628,2.013,{hood:.169,colour:sRGB(0x604139),pattern:1,lit:.12,pane:tone(GLASS,.49)});
      });
    }
    draw(STONE,F.cement,.58).post(0,0,2.279,2.179,8.472,8.802,24);
    dome(k,8.776,2.061,1.618,sRGB(0x919ca3),28);
  });
  const group=k.build();
  // The door at the far end of the covered porch leads into the
  // Senate Hall seminar space, even though its shell is mapped as A64.
  const {u,v,depth}=senatePorch;
  const [x,z]=aeWorld(u+depth-1.716,v);
  group.userData.entrances=[{x,z,y:0,level:0,space:'seminar',destination:'senate-hall',radius:3.14}];
  return group;
}

const shell=sRGB(0xc39786), oxide=sRGB(0x8c443b), umber=sRGB(0x573d39);
const glass=sRGB(0x373638);

// Flights 0003 at 03:44 and 0004 at 00:00–00:02. The letters and
// the open colonnade face the entrance drive across the small fountain.
function portico(k){
  const {box,draw}=k;
  const {width,depth}=senatePorch;
  box(0,.022,depth*.497,width+.126,.143,depth+.054,STONE,F.kota,.668);
  k.solid(0,depth*.5,width,.99*depth,.165);
  // The low dark bar beneath the letters throws a real shadow on
  // the white cross beams. Recessed downlights sit in alternating bays.
  box(0,3.846,depth*.5,width,.229,depth,WHITE,F.plaster,.4);
  box(0,4.045,depth*.5,width+.069,.751,depth+.012,oxide,F.plaster,.381);
  box(0,4.788,depth*.5,width+.109,.065,depth+.071,sRGB(0x79423b),F.cement,.469);
  draw(sRGB(0xa8a59c),F.roof,.638).flat(rect(0,depth*.5,width-.097,depth-.094),4.859);
  k.sign('senate',0,4.085,depth+.092,6.894,.671);
  for(const x of [-4.12,0,4.12])box(x,3.592,depth*.49,.317,.271,depth*.975,WHITE,F.plaster,.429);
  for(const z of [1.37,4.94,8.212]){
    box(0,3.589,z,width-.916,.275,.364,WHITE,F.plaster,.42);
    for(const s of both) {
      const x=s*4.118;
      draw(WHITE,F.cement,.31).post(x,z,.185,.182,.163,3.702,12);
      draw(CEMENT,F.tread).post(x,z,.247,.222,.163,.326,12);
      draw(WHITE,F.tread).post(x,z,.21,.237,3.477,3.691,12);
      k.post(x,z,.201,3.728);
    }
  }
  for(const s of both){
    for(const z of [3.268,6.547])roundLight(k,s*2.082,3.834,z);
    k.box(s*5.063,.062,.746,1.818,.344,1.142,INK,F.granite);
    k.pot(s*5.021,.836,.395,.424,.121);
    // Short tilted lamps on the outer fascia.
    draw(STEEL,F.metal,.49).tube([s*2.926,4.821,depth-.178],[s*3.19,5.391,depth+.281],.029,5);
    box(s*3.19,5.381,depth+.281,.265,.082,.228,STEEL,F.alloy,.471);
    box(s*3.19,5.353,depth+.287,.202,.034,.161,WHITE,F.lamp,1.051);
  }
  festival(k,0,4.884,depth+.101,width,.787);
}

function upperBay(k,x,y,z,w,h) {
  k.windowBay(x,y,z,w,h,{colour:umber,pane:glass,lit:.103,hood:0,reveal:.106});
  for(const f of [.387,.687])k.box(x,y+h*f,z+.132,w-.114,.046,.06,umber,F.enamel);
  if(w>2.8)for(const s of both)k.box(x+s*w*.165,y+h*.5-.06,z+.127,.046,.115,.079,STEEL,F.alloy);
}

function lobby(k,lite){
  const {u,v,depth}=senatePorch;
  const {box,draw}=k;
  // A shallow, angled projection and the cluster of condenser units
  // are seen from behind the Examination Hall in 0018 at 00:42.
  const rim=[[u+depth,-22.92],[154.36,-22.92],[154.36,-6.64],[149.63,-6.64],
    [144.01,-4.84],[141.63,-6.64],[u+depth,-6.64]];
  draw(shell,F.plaster,.446).prism(rim,.019,7.899);
  draw(oxide,F.plaster,.417).prism(inset(rim,-.437),7.77,8.201);
  draw(sRGB(0xa5a39e),F.roof,.787).flat(inset(rim,-.44),8.209);
  for(let j=1;j<rim.length-1;j++){
    const [x,z]=rim[j],[a,b]=rim[j+1],w=Math.hypot(a-x,b-z);
    k.at((x+a)*.5,(z+b)*.5,Math.atan2(z-b,a-x)+Math.PI,()=>{
      const n=Math.max(1,Math.round(w/3.616));
      for(let i=0;i<n;i++){
        const mid=w*((i+.5)/n-.5);
        if(j!==2&&j!==5)for(const y of [.813,4.788])upperBay(k,mid,y,0,Math.min(2.38,w/n-.376),2.084);
        box(mid-w/n*.5,.037,.055,.173,7.723,.177,tone(shell,.849),F.plaster,.438);
      }
      box(0,3.945,.031,w,.093,.09,tone(shell,.723),F.cement,.396);
    });
  }
  for(let j=0;j<4;j++){
    const x=144.04+j*1.297;
    box(x,8.208,-18.791,1.091,1.174,.946,STONE,F.shutter);
    box(x,9.37,-18.791,1.114,.061,.978,WHITE,F.metal);
    draw(INK,F.metal,.28).post(x,-18.791,.317,.317,9.427,9.462,10);
  }
  k.at(u+depth,v,-Math.PI/2,()=>{
    box(-1.551,.069,.084,16.273,.343,.24,STONE,F.kota,.332);
    for(const [x,w] of [[-8.323,.875],[-5.232,2.39],[-1.279,3.74],[2.648,2.353],[5.493,.947]]){
      upperBay(k,x,4.945,.039,w,2.187);
      if(x< -3||x>2)upperBay(k,x,.771,.051,w,2.118);
    }
    for(const x of [-9.063,-7.392,-3.508,1.059,4.419,6.15]){
      box(x,.012,.119,.23,7.791,.246,tone(shell,.785),F.cement,.464);
    }
    box(-1.548,3.942,.263,16.404,.157,.686,concrete,F.cement,.41);
    k.door(0,.165,.208,2.189,2.619,WHITE,.146);
    box(0,2.929,.13,1.374,.295,.283,INK,F.enamel);
    k.sign('senate',0,2.998,.282,1.171,.143);
    k.sign('notice',-2.051,1.329,.169,1.238,.756);
    portico(k);
  });
  senateCourt(k,lite);
}

export function senateAnnex(field,entry) {
  const k=kit(field);
  if(entry.label==='A64'){
    k.at(0,0,aeTurn,()=>lobby(k,field.liteMaps));
    return k.build();
  }
  const [x,z]=entry.centroid,w=6.5,d=7.02;
  k.at(x,z,-rad(4),()=>{
    k.box(0,.017,0,w,7.435,d,buff,F.plaster,.6);
    roof(k,0,7.431,0,w,d,terracotta,.205);
    for(const i of both)k.at(0,i*d/2,i<0?Math.PI:0,()=>{
      for(const cx of [-1.45,1.45]){
        for(const y of [.91,4.28])k.windowBay(cx,y,0,1.618,2.11,{hood:.264,colour:terracotta});
        k.box(cx-1.217,.017,.125,.16,7.456,.268,terracotta,F.plaster,.58);
      }
      drain(k,w/2-.479,7.42,.089);
    });
    aerial(k);
  });
  return k.build();
}
