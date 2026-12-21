// Public faces of Abhimanyu Bhawan. Retain the measured roof and wall
// course, then extend galleries to the balcony lines on the original plan.
import { PLINTH, raise } from './plain.js';
import { FINISH as F } from '../things/paint.js';
import { kit, WHITE, STEEL, GLASS, INK, STONE, rect, sRGB, tone } from '../architecture/kit.js';
import { drain, both, CEMENT } from '../architecture/parts.js';
import { coping } from '../architecture/stonework.js';
import { lawnGym } from '../architecture/open-gym.js';

const brick=sRGB(0xac454a), brickDark=sRGB(0x833338), cream=sRGB(0xe7d9ca);
const blue=sRGB(0x405571), ash=sRGB(0x71675c), green=sRGB(0x718b44);

function against(k,from,to,fn) {
  const [x,z]=from, [u,v]=to;
  const width=Math.hypot(u-x,v-z);
  k.at((x+u)*.5,(z+v)*.5,Math.PI-Math.atan2(v-z,u-x),()=>fn(width));
}

// The end face at 00:16 in M1IwDCTU2pU has staggered rows of four and
// three recesses over half its surface. Recesses have lintels, reveals
// and deep dark backs, so the spacing reads from below as well.
function ventilatedEnd(k,w,h,side) {
  const {box,face,draw}=k;
  const step=(h-1.651)/13, front=.185, back=.026, dx=.119, half=w*.5;
  const patch=(a,b,lo,hi)=>face((a+b)*.5,lo,front,b-a,hi-lo,brick,F.brick);
  const across=(x,y,v)=>[x,y,v];
  box(0,.04,.021,w,.198,.281,ash,F.cement);
  let bottom=.231;
  for(let i=0;i<14;i++){
    const y=h-1.168-(13-i)*step;
    const n=i%2===0?3:4;
    const shift=n===4?0:.718;
    const xs=Array.from({length:n},(_,j)=>side*(-half+.826+shift+j*1.436)).sort((a,b)=>a-b);
    const lo=y-.097,hi=y+.097;
    patch(-half,half,bottom,lo);
    let left=-half;
    for(const x of xs){
      const a=x-dx,b=x+dx;
      patch(left,a,lo,hi);
      face(x,lo,back,dx*2,.194,INK,F.cement,.492);
      for(const u of [a,b]){
        draw(brickDark,F.brick).quad(across(u,lo,back),across(u,lo,front),across(u,hi,front),across(u,hi,back));
      }
      for(const j of [lo,hi]){
        draw(j===lo?brick:brickDark,F.tread).quad(across(a,j,back),across(a,j,front),across(b,j,front),across(b,j,back));
      }
      left=b;
    }
    patch(left,half,lo,hi);
    bottom=hi;
  }
  patch(-half,half,bottom,h);
  for(const s of both)box(s*half,.043,.067,.081,h-.048,.241,brick,F.brick);
  box(0,h-.061,.119,w+.069,.062,.208,brick,F.tread);
}

function gallery(k,w,b,lightSide) {
  const {box,draw}=k;
  const n=Math.max(2,Math.round(w/5.819)),bay=w/n,half=bay*.232;
  const paint=lightSide?cream:brick;
  for(let i=0;i<n;i++){
    const x=(i+.5)*bay-w/2;
    for(const s of both){
      const u=x+s*half;
      box(u,.025,.579,.224,b.H+.651,1.261,brick,F.brick);
      box(u,.052,1.203,.237,.419,.035,brickDark,F.brick);
      box(u,b.H-.138,1.167,.247,.742,.122,brick,F.plaster);
    }
    // The balcony ends stop below the parapet, with pale painted solid
    // panels spanning each room and clothes lines between the returns.
    for(const floor of [1,2]){
      const y=PLINTH+floor*b.S;
      box(x,y-.14,.662,half*2+.207,.141,1.349,cream,F.cement,.267);
      box(x,y,1.291,half*2+.189,1.021,.116,paint,F.plaster,.123+(i%3)*.08);
      box(x,y+.989,1.289,half*2+.224,.053,.157,cream,F.tread);
      if((i+floor*3)%4===1){
        draw(INK,F.metal).tube([x-half, y+1.731,.961],[x+half,y+1.719,.961],.007,4);
        const fabric=lightSide?sRGB(0x897544):blue;
        for(let j=0;j<3;j++){
          const u=x-.61+j*.521, high=.641+.154*Math.cos(i*4.7+j);
          draw(j===1?WHITE:fabric,F.plaster,.195).quad([u-.196,y+1.717,.969],[u+.193,y+1.717,.969],
            [u+.183,y+1.717-high,.943],[u-.224,y+1.711-high,.967]);
        }
      }
    }
    box(x,b.H+.206,.607,2*half+.23,.461,1.218,brick,F.brick);
    // Kept open at ground level for the hostel entry area.
    if(!lightSide&&i%2===0)drain(k,x+half+.224,b.H+.411,.307,brickDark);
  }
}

export function abhimanyuWing(field,base) {
  const k=kit(field), outline=base.rings[0];
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const width=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(width>20) {
      against(k,a,b,w=>gallery(k,w,base,b[0]<a[0]));
    } else if(width>9.9&&width<13&&Math.abs(b[1]-a[1])>9.7){
      against(k,a,b,w=>ventilatedEnd(k,w,base.H+.698,b[1]>a[1]?1:-1));
    }
  }
  // The large open lawn in front of the northern block has a red bench,
  // whitewashed trees and a short row of yellow and red fitness equipment.
  k.draw(green,F.lawn,.286).flat([[346.22,293.98],[375.882,298.434],[376.174,311.302],[373.485,330.679],[345.211,319.024],[342.846,315.336]],.009);
  lawnGym(k);
  const g=k.build(),shell=base.build();
  g.add(shell);
  g.userData.lights.push(...(shell.userData.lights||[]));
  return g;
}

// The dining hall looks onto the smaller garden east of the first block.
// A deep ivory edge shades the taller red piers and narrow white-framed
// windows seen in M1IwDCTU2pU at 00:21.
export function abhimanyuHall(field,entry){
  const b=raise(field,{...entry,door:false});
  const k=kit(field),{box,draw}=k,ring=b.rings[0];
  against(k,ring[4],ring[5],width=>{
    const step=width/6;
    box(0,.033,.091,width,4.271,.215,brick,F.brick);
    draw(STONE,F.slab,-.547).flat(rect(0,1.345,width+.661,2.615),.079);
    for(let i=0;i<6;i++){
      const x=(i-2.5)*step;
      if(i===2)k.door(x,.132,.25,step-.401,2.993,WHITE);
      else {
        k.windowBay(x,.387,.239,step-.413,2.734,{colour:WHITE,pane:tone(GLASS,1.4),hood:0,pattern:1,lit:.356});
        for(const s of both)box(x+s*.491,.433,.402,.042,2.652,.097,WHITE,F.enamel);
        k.pot(x+.414,1.811,.079,.211,.248);
      }
    }
    for(let j=0;j<=6;j++){
      const x=(j-3)*step;
      box(x,.036,.722,.352,3.481,1.446,brick,F.brick);
      box(x,.041,.744,.361,.207,1.499,brickDark,F.tread);
      k.solid(x,.759,.334,1.387,3.475);
    }
    box(0,3.296,.857,width+.329,.976,1.928,cream,F.plaster,.29);
    coping(k,0,4.251,.792,width+.408,.105,2.137,WHITE,F.tread,.021);
    box(0,3.243,1.672,width+.352,.082,.093,CEMENT,F.tread);
    for(const u of [-6.31,0,6.293])k.downlight(u,3.212,1.295,.491,.322,4.183);
    // Short red return wall beside the covered link.
    box(-8.443,.06,2.382,2.856,2.788,.292,brick,F.brick);
    box(-8.443,2.831,1.755,3.375,.163,2.388,cream,F.cement);
    k.solid(-8.443,2.382,2.855,.292,2.872);
  });
  against(k,ring[1],ring[2],()=>{
    for(const x of [-3.221,.076,3.311])k.AC(x,2.674,.037);
  });
  const result=k.build(),shell=b.build();
  result.add(shell);
  result.userData.lights.push(...(shell.userData.lights||[]));
  return result;
}
