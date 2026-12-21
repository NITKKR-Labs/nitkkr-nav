// B13. Local drone 0021 at 01:04 resolves three floors, end walls
// without windows, red spandrels and the standing seam roof. The common
// south entrance is inferred. There is no evidence for separate wings.
import { FINISH as F } from '../things/paint.js';
import { kit, rad, rect, sRGB, tone, WHITE, INK, STEEL, GLASS, STONE } from '../architecture/kit.js';
import { both, drain, roofTank, CEMENT, KOTA } from '../architecture/parts.js';
import { walls } from '../architecture/mapped-walls.js';
import { coping } from '../architecture/stonework.js';

const wall=sRGB(0xeee4d9), clay=sRGB(0x864239), frame=sRGB(0x969b97);
const sash=sRGB(0xaeb4b2), skin=sRGB(0xe7e1d7), step=3.933, top=12.039;
const blank=new Set([9,21,31,43]);
const corners=new Set([0,8,22,30]);

function bays(k,w,i) {
  if(blank.has(i)||w<3.021)return;
  const {box,face}=k;
  const pairs=(i===33||i===41||i===11||i===19);
  const count=pairs?2:Math.max(1,Math.round(w/3.382));
  const width=pairs?2.63:Math.min(1.678,w/count*.55);
  for(let j=0;j<count;j++){
    const x=w*((j+.5)/count-.5);
    // A pair of vertical lights, a shallow plaster reveal and a recessed
    // maroon panel below. The side bays use doubled steel casements.
    for(let n=0;n<3;n++){
      if(i===26&&n===0)continue;
      const y=.202+step*n;
      box(x,y+.139,.045,width,.866,.078,clay,F.plaster,.512);
      face(x,y+1.024,.047,width,1.757,tone(GLASS,.653),F.panes,1,n===1?.23:.174);
      for(const s of both)box(x+s*(width*.5-.037),y+.989,.083,.079,1.919,.097,sash,F.enamel);
      box(x,y+.919,.083,width+.094,.137,.149,wall,F.plaster,.378);
      box(x,y+2.774,.087,width+.126,.129,.175,wall,F.plaster,.28);
      box(x,y+1.011,.076,.079,1.831,.066,frame,F.enamel);
      if(pairs)face(x,y+1.013,.143,.151,1.774,wall,F.cement,.42);
      if(!corners.has(i)&&w>6.52&&(i<=9||pairs||i===37)&&(n<2||(i+j)%2===0))
        k.AC(x+.037,y+2.921,.076,.925);
    }
  }
  if(pairs||i===0||i===30||i===24)drain(k,-w/2+.229,top+.453,.062,frame);
}

function atriumCover(k){
  // Taller hall above the inner court. Build separate sides, projecting
  // eaves, gable boards and folded ribs to catch the rising sun.
  const {box,draw}=k;
  const x0=-1.729,x1=28.434,z=322.496,h=top+1.781,w=8.873,rise=1.671;
  const len=x1-x0, mid=(x0+x1)*.5;
  box(mid,top+.19,z,len,h-top-.197,w*2,sash,F.enamel);
  for(const s of both){
    const eave=z+s*(w+.339);
    draw(skin,F.roof,.68).quad([x0-.331,h-.104,eave],[x1+.331,h-.104,eave],[x1+.331,h+rise,z],[x0-.331,h+rise,z]);
    box(mid,h-.211,eave,len+.691,.141,.171,sash,F.enamel);
    for(let i=0;i<33;i++){
      const u=x0+i*len/32;
      draw(WHITE,F.enamel,.617).quad([u-.031,h-.053,eave],[u+.031,h-.053,eave],[u+.031,h+rise+.039,z],[u-.031,h+rise+.039,z]);
    }
  }
  box(mid,h+rise-.036,z,len+.829,.173,.247,WHITE,F.enamel);
  for(const x of [x0,x1]){
    // Gable boards run to the underside of each folded seam.
    for(const s of both)draw(frame,F.enamel).quad([x,top+.251,z],[x,top+.251,z+s*w],[x,h-.053,z+s*w],[x,h+rise,z]);
  }
  k.at(x0-.127,z,-Math.PI*.5,()=>{
    k.box(4.69,top+.293,.099,1.256,1.375,.119,frame,F.enamel);
    k.face(4.69,top+.411,.164,1.09,1.178,INK,F.jali);
  });
}
function cooling(k){
  const y=top+.271;
  for(const [x,z] of [[-6.284,342.789],[34.97,301.497],[33.722,343.031]]){
    for(let j=0;j<3;j++)roofTank(k,x-1.616+j*1.62,y,z,.708,tone(WHITE,.91));
    k.box(x,y+1.538,z-.862,5.232,.092,.094,frame,F.metal);
  }
  for(const [x,z] of [[-5.588,310.629],[7.407,307.008],[33.361,312.671],[34.353,335.686]]){
    k.box(x,y,z,4.338,.184,.891,KOTA,F.kota,.485);
    for(let i=-1;i<=1;i++)k.AC(x+i*1.382,y+.272,z,1.202);
  }
}
function entryBay(k,w,portals){
  const {box,draw}=k;
  const soffit=sRGB(0xdfcdbd), wide=Math.min(5.031,w*.621);
  // The arrival on the southern lane is shared by both departments.
  draw(KOTA,F.kota,.487).flat(rect(0,1.387,w-.19,2.613),.048);
  box(0,.072,.028,wide+.316,2.977,.218,clay,F.plaster,.321);
  k.door(0,.079,.115,wide-.661,2.747,frame,.447);
  for(const s of both){
    box(s*wide*.5,.054,.398,.318,2.921,.853,wall,F.plaster,.346);
    box(s*wide*.5,.091,.419,.348,.248,.861,STONE,F.kota,.492);
    k.solid(s*wide*.5,.41,.353,.815,3.11);
    k.downlight(s*1.181,2.887,.891,.33,.537,5.041);
    k.pot(s*3.294,.851,.047,.34,.819);
  }
  coping(k,0,2.938,.661,wide+.771,.193,1.788,soffit,F.cement);
  box(0,3.104,.691,wide+.691,.054,1.714,STEEL,F.metal);
  draw(tone(KOTA,.923),F.kota,.516).flat(rect(0,3.32,3.468,3.023),.038);
  const [x,z]=k.world(0,.419);
  portals.push({x,z,y:0,level:0,space:'class',destination:'mca-mba',title:'Visit the MCA and MBA block',radius:2.37});
}

export function management(field,entry){
  const k=kit(field), portals=[];
  walls(k,entry,top,wall,(w,i)=>{
    k.box(0,.007,-.108,w+.028,top+.274,.242,wall,F.plaster,.269);
    k.box(0,.024,.044,w+.027,.189,.091,CEMENT,F.kota,.518);
    bays(k,w,i);
    if(i===26) entryBay(k,w,portals);
    if(i===8)k.door(1.774,8.935,.048,2.352,2.692,frame,.149);
    if(i===15||i===37)k.draw(KOTA,F.kota,.562).flat(rect(0,1.073,w+.619,2.167),.026);
  });
  k.at(0,0,-rad(9.9),()=>{
    atriumCover(k);
    cooling(k);
  });
  const g=k.build();
  g.userData.entrances=portals;
  return g;
}
