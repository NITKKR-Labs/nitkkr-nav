// The hard courts and two rows of fitness equipment immediately north of
// the pavilion are visible together in the 0009 aerial at 01:42 and 02:18.
import { FINISH as F } from '../things/paint.js';
import { GYM_STATIONS } from './sports-layout.js';
import { both, CEMENT, plaques } from './parts.js';
import { WHITE, STEEL, INK, sRGB, tone, rect, ring } from './kit.js';

const red=sRGB(0xb83f2a),yellow=sRGB(0xf7af21);
const steel=sRGB(0x4e5355),dark=sRGB(0x222225),plinth=sRGB(0xc9bfab);
const sand=sRGB(0xc79c76),green=sRGB(0x427c59),hue=sRGB(0x4b5966);
const deck=.046;

function anchor(k,x,z,h,r=.065){
  const {draw}=k;
  draw(plinth,F.cement,.42).post(x,z,.247,.23,.027,.106,8);
  draw(steel,F.metal,.14).post(x,z,.16,.16,.106,.144,8);
  draw(red,F.enamel).post(x,z,r,r,.139,h,8);
  draw(INK,F.enamel).post(x,z,r+.006,r+.006,h,h+.022,8);
  draw(yellow,F.enamel).post(x,z,r+.008,r+.006,h-.212,h-.157,8);
  for(const s of both)for(const t of both)
    draw(STEEL,F.metal,.18).post(x+s*.082,z+t*.082,.014,.015,.144,.166,5);
}
function link(k,c,a,b,r=.032){
  k.draw(c,F.enamel).tube(a,b,r,6);
}
function pullup(k,h){
  const {draw}=k;
  for(const x of [-.812,.812]){
    anchor(k,x,0,h+.092,.069);
    k.post(x,0,.105,h+.108);
  }
  link(k,yellow,[-.86,h,0],[.86,h,0],.024);
  for(const s of both){
    draw(dark,F.tread).tube([s*.198,h,0],[s*.544,h,0],.026,7);
    link(k,red,[s*.811,h-.298,0],[s*.611,h-.006,0],.023);
  }
}

function airWalker(k){
  const {box,solid}=k;
  for(const s of both){
    anchor(k,s*.601,0,1.355);
    link(k,yellow,[s*.604,1.22,.018],[s*.607,1.265,-.532],.051);
    link(k,steel,[s*.457,1.025,0],[s*.688,1.025,0],.097);
    link(k,yellow,[s*.457,1.024,0],[s*.457,.204,s*.181],.042);
    link(k,yellow,[s*.457,.204,s*.181],[s*.177,.204,s*.181],.034);
    box(s*.204,.216,s*.181,.253,.056,.487,dark,F.tread);
    box(s*.204,.271,s*.181+.219,.256,.064,.046,yellow,F.enamel);
  }
  link(k,yellow,[-.611,1.266,-.528],[.611,1.266,-.528],.042);
  link(k,dark,[-.423,1.266,-.528],[.423,1.266,-.528],.044);
  solid(0,-.068,1.389,1.219,1.38);
}

function twister(k){
  anchor(k,0,0,1.341);
  for(let i=0;i<3;i++)k.at(0,0,i*2*Math.PI/3,()=>{
    const {draw}=k;
    link(k,red,[0,.189,0],[0,.125,.827],.06);
    link(k,yellow,[0,1.204,0],[0,1.155,.353],.037);
    link(k,yellow,[-.342,1.155,.353],[.342,1.155,.353],.029);
    for(const s of both)link(k,dark,[s*.13,1.155,.353],[s*.326,1.155,.353],.032);
    draw(steel,F.metal,.111).post(0,.827,.121,.114,.047,.214,8);
    draw(yellow,F.tread).post(0,.827,.302,.307,.224,.27,12);
    for(const s of both)k.box(s*.105,.27,.827,.099,.008,.231,dark,F.tread);
    k.post(0,.827,.303,.278);
  });
  k.post(0,0,.176,1.328);
}

function cycle(k){
  anchor(k,0,.267,.897);
  const {box,draw,solid}=k;
  link(k,red,[0,.198,.265],[0,.196,-.525],.057);
  link(k,red,[0,.714,.265],[0,.337,-.474],.048);
  link(k,red,[0,.149,-.515],[0,1.18,-.554],.056);
  link(k,yellow,[-.316,1.18,-.554],[.316,1.18,-.554],.033);
  for(const s of both){
    link(k,yellow,[s*.316,1.18,-.554],[s*.316,1.278,-.273]);
    link(k,dark,[s*.316,1.242,-.377],[s*.316,1.278,-.273],.034);
    link(k,steel,[s*.144,.384,-.198],[s*.144,.384+s*.152,-.198+s*.085],.024);
    box(s*.22,.36+s*.152,-.198+s*.085,.174,.052,.137,dark,F.tread);
  }
  draw(yellow,F.enamel).tube([-.137,.384,-.198],[.137,.384,-.198],.177,12);
  box(0,.889,.218,.39,.071,.32,dark,F.enamel);
  box(0,.89,.059,.172,.067,.161,dark,F.enamel);
  solid(0,-.085,.723,1.21,1.199);
}

// Rotary shoulder wheels, with independent handgrips on the outer rims.
function wheels(k){
  anchor(k,0,0,1.943);
  link(k,red,[-.591,1.433,0],[.591,1.433,0],.044);
  for(const s of both){
    const u=s*.477;
    link(k,steel,[u,1.433,-.083],[u,1.433,.189],.093);
    const at=t=>[u+.367*Math.cos(t),1.433+.367*Math.sin(t),.182];
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,b=a+Math.PI/6;
      link(k,yellow,at(a),at(b),.021);
      if(j%4===0)link(k,yellow,[u,1.433,.182],at(a),.016);
    }
    const [x,y,z]=at(s*2.194);
    link(k,dark,[x,y,z],[x,y,z+.139],.027);
  }
  k.solid(0,.082,1.83,.346,1.874);
}
function press(k){
  anchor(k,0,0,1.882,.076);
  for(const s of both)k.at(0,0,s>0?0:Math.PI,()=>{
    link(k,red,[0,.262,.053],[0,.443,.751],.049);
    k.box(0,.466,.629,.485,.092,.511,yellow,F.enamel);
    k.box(0,.576,.32,.472,.659,.094,yellow,F.enamel);
    for(const t of both){
      link(k,steel,[0,1.717,0],[t*.442,1.717,0],.042);
      link(k,red,[t*.414,1.717,0],[t*.414,1.084,.769],.038);
      link(k,yellow,[t*.414,1.084,.769],[t*.414,1.211,1.034],.032);
      link(k,dark,[t*.414,1.211,1.034],[t*.222,1.211,1.034],.029);
    }
  });
  k.solid(0,0,.993,2.127,1.789);
}
export function openGym(k){
  const {draw,box,at}=k;
  const x=-112.763,z=-297.66;
  draw(sand,F.paver,.764).flat(rect(x,z,10.813,26.889),.037);
  for(const s of both){
    box(x+s*5.42,.023,z,.109,.079,26.945,CEMENT,F.tread);
    box(x,.023,z+s*13.46,10.93,.079,.111,CEMENT,F.tread);
  }
  // The drone resolves six stations per row. Inferred machine types are
  // paired with distinct worn patches following the layout of the strip.
  const west=[airWalker,twister,cycle,press,wheels,airWalker];
  const east=[wheels,press,cycle];
  for(const [u,series,turn] of [[-115.449,west,Math.PI/2],[-110.38,east,-Math.PI/2]]){
    for(let j=0;j<series.length;j++)at(u,-285.27-j*4.13,turn,()=>{
      draw(tone(plinth,.867),F.cement,.78).flat(ring(0,0,1.21+j*.051,13),deck);
      series[j](k);
    });
  }
  for(const p of GYM_STATIONS)at(p.x,p.z,p.yaw,()=>{
    draw(plinth,F.cement,.462).flat(ring(0,0,1.416,16),deck);
    if(p.kind==='pullup')pullup(k,p.height);
    else {
      const tint=p.kind==='jacks'?green:hue;
      draw(tint,F.tread).flat(rect(0,0,1.887,1.239),deck+.003);
      for(const s of both)box(s*.87,deck+.004,0,.029,.003,1.182,yellow,F.enamel);
    }
  });
  // White notice panel, low edging, and the red pedestal beside the gate.
  at(-107.321,-285.18,Math.PI/2,()=>{
    box(0,0,0,1.262,.934,.295,red,F.brick);
    box(0,.921,0,1.286,.048,.316,WHITE,F.tread);
    for(const s of both)box(s*.424,.964,.008,.028,.587,.038,STEEL,F.metal,.268);
    plaques(k,0,1.115,.039,1.166,.449,'openGym',steel);
    k.solid(0,0,1.253,.296,1.562);
  });
}

// H1. A single compact row near the red wall, on worn lawn rather than
// the purpose-built hard court beside the sports pavilion.
export function lawnGym(k){
  const {at,draw,box}=k;
  const benchRed=sRGB(0xb63748);
  at(350.1,295.8,-Math.PI*.5,()=>{
    for(const s of both){
      anchor(k,0,s*.611,s>0?.356:.616,.069);
      link(k,red,[-.211,s>0?.317:.57,s*.611],[.211,s>0?.317:.57,s*.611],.048);
      link(k,yellow,[s*.161,.561,-.676],[s*.161,.339,.697],.034);
    }
    for(let i=0;i<11;i++){
      const t=i/10;
      box(0,.575-.206*t,-.683+t*1.36,.458,.047,.111,yellow,F.enamel);
    }
    link(k,red,[0,.51,-.619],[0,.858,-.838],.035);
    link(k,dark,[-.256,.849,-.83],[.256,.849,-.83],.061);
    k.solid(0,-.033,.524,1.579,.864);
  });
  for(const [x,z,kind,angle] of [[349.56,298.53,twister,1.246],[349.025,301.431,airWalker,1.165],[348.413,304.43,press,1.426]]){
    at(x,z,angle,()=>kind(k));
    draw(tone(sand,.704),F.plaster,.527).flat(ring(x,z,1.032,13),.012);
  }
  // The red cast bench faces into the lawn. Retain clear hip anchors
  // across its slats and a shallow patch of worn soil in front.
  at(359.752,308.754,1.127,()=>{
    draw(tone(sand,.773),F.plaster,.824).flat(rect(0,.259,1.963,1.079),.017);
    for(const x of [-.712,.712]){
      box(x,.028,0,.124,.44,.563,benchRed,F.cement);
      box(x,.393,-.236,.124,.6,.141,benchRed,F.enamel);
      box(x,.042,0,.191,.103,.632,benchRed,F.tread);
    }
    for(const z of [-.123,.046,.214])box(0,.424,z,1.826,.065,.142,benchRed,F.cement,.205);
    for(const y of [.56,.721,.882]){
      box(0,y,-.179,1.802,.138,.088,benchRed,F.enamel);
      for(const x of [-.713,.713])draw(steel,F.metal).tube([x,y+.063,-.139],[x,y+.063,-.127],.014,5);
    }
    for(const x of [-.47,.47])k.seat(x,.489,.039,Math.PI);
    k.solid(0,.014,1.798,.606,.948);
  });
  // Low weathered red garden wall and soil-darkened base.
  at(343.32,302.71,-1.371,()=>{
    for(let i=0;i<9;i++){
      const x=(i-4)*3.331;
      box(x,.012,0,3.334,1.594,.207,tone(benchRed,.79+.049*(i%4)),F.plaster,.676);
      box(x,.013,0,3.334,.191,.226,sRGB(0x643532),F.brick);
      box(x,1.586,0,3.331,.051,.262,red,F.tread);
      box(x-1.668,.022,0,.253,1.637,.315,red,F.brick);
    }
    k.solid(0,0,29.981,.295,1.634);
  });
}
