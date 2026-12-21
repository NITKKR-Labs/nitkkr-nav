// Mapped drum, low grey dome, pale rim and flanking mechanical wing follow
// drone 0018. The porch was photographed square on. Its exact bearing and
// the windows around the unseen side are interpolated from the approach.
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
  const k=kit(field), { box, at, draw, sign, face, windowBay, door, solid, post }=k;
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
      if(i<2 || i>17)continue;
      at(0,0,turn+Math.PI/20,()=>{
        box(0,.39,13.163,3.57,6.8,.222,buff,F.plaster,.39);
        for (const y of [1.04,4.799]) windowBay(0,y,13.291,1.628,2.013,{hood:.169,colour:sRGB(0x604139),pattern:1,lit:.12,pane:tone(GLASS,.49)});
      });
    }
    draw(STONE,F.cement,.58).post(0,0,2.279,2.179,8.472,8.802,24);
    dome(k,8.776,2.061,1.618,sRGB(0x919ca3),28);
    // Entry wing and portico. The canopy runs past the pillars. The pale
    // lettering is cut from the atlas onto the oxide band with a dark reveal.
    box(.36,.03,12.293,14.716,7.904,2.561,buff,F.plaster,.46);
    solid(.36,12.293,14.716,2.561,7.9);
    box(.364,7.61,12.839,15.284,.561,2.81,red,F.plaster,.46);
    for(let i=-3;i<=3;i++){
      const x=i*1.936;
      windowBay(x,4.671,13.614,1.723,2.113,{colour:terracotta,pane:tone(GLASS,.45),lit:.11,hood:.086});
      if(i)windowBay(x,.52,13.604,1.594,2.61,{colour:buff,pane:tone(GLASS,.52),lit:.17,hood:.171});
    }
    door(0,.291,13.736,2.23,2.88,STEEL,.54);
    box(0,.031,15.714,9.943,.286,4.261,STONE,F.slab,-1.28);
    solid(0,15.715,9.987,4.269,.316);
    k.steps(0,17.841,9.972,3,.105,.401,CEMENT);
    box(0,3.869,15.693,10.821,.383,5.225,buff,F.plaster,.28);
    box(0,4.197,15.831,11.486,1.041,5.397,terracotta,F.plaster,.36);
    box(0,5.199,15.832,11.527,.081,5.442,tone(terracotta,.71),F.cement,.28);
    sign('senate',0,4.248,18.551,8.57,.943);
    for (const s of both) {
      for (const z of [14.01,17.504]) {
        draw(WHITE,F.cement,.25).post(s*4.46,z,.207,.203,.315,3.863,14);
        draw(WHITE,F.tread).post(s*4.46,z,.285,.234,.315,.504,14);
        draw(WHITE,F.tread).post(s*4.46,z,.23,.33,3.661,3.938,14);
        post(s*4.46,z,.217,4.);
      }
      k.pot(s*3.81,14.73,.315,.308,.34);
      roundLight(k,s*2.333,3.861,16.077);
      box(s*4.462,3.654,15.783,.432,.239,4.898,WHITE,F.plaster,.25);
    }
    box(0,3.631,15.728,.431,.26,4.801,WHITE,F.plaster,.22);
    box(0,3.622,17.522,9.185,.259,.348,WHITE,F.plaster,.29);
    k.sign('notice',-2.227,1.451,13.866,1.42,.876);
    draw(CEMENT,F.slab,2.637).flat([[-8.114,13.11],[8.7,13.13],[8.63,24.322],[-7.741,25.153]],.039);
    festival(k,0,5.28,14.206,14.88,2.412);
  });
  return k.build();
}

// Roof plant and residual drum access blocks to the south-west.
export function senateAnnex(field,entry) {
  const k=kit(field), { draw, at, box, windowBay }=k;
  const large=entry.label==='A64';
  const [x,z]=entry.centroid, w=large?22.75:6.5, d=large?8.35:7.02;
  at(x,z,large?0:-rad(4),()=>{
    box(0,.017,0,w,7.435,d,buff,F.plaster,.6);
    roof(k,0,7.431,0,w,d,terracotta,.205);
    for(const i of both) {
      at(0,i*d/2,i<0?Math.PI:0,()=>{
        for(let j=0;j<(large?6:2);j++) {
          const cx=(j-(large?2.5:.5))*(large?3.699:2.9);
          for(const y of [.91,4.28])windowBay(cx,y,0,1.618,2.11,{hood:.264,colour:terracotta});
          box(cx-1.217,.017,.125,.16,7.456,.268,terracotta,F.plaster,.58);
        }
        drain(k,w/2-.479,7.42,.089);
      });
    }
    if(large) {
      for(let j=0;j<4;j++){
        box(j*1.29+3,7.641,0,1.08,1.255,.93,STONE,F.shutter);
        box(j*1.29+3,8.896,0,1.16,.054,1.011,WHITE,F.metal);
        draw(INK,F.metal).post(j*1.29+3,0,.348,.348,8.95,8.985,10);
      }
    } else at(0,0,0,()=>aerial(k));
  });
  return k.build();
}
