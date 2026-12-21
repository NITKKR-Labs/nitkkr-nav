// The four open webs, narrow crown, ladder towers and solar strips seen
// in 0003, 0004 and 0009. All members join the building's existing mesh.
// The projection checks and limits of the survey are in research/jubilee.md.
import {rad, sRGB, tone, STEEL, STONE, INK} from '../architecture/kit.js';
import {both, CEMENT} from '../architecture/parts.js';
import {FINISH as F} from '../things/paint.js';

const zinc=sRGB(0xd0c9c1), steel=sRGB(0x75838b), socket=sRGB(0x645e53);
const cap=1.08, half=.454, pedestal=1.264, deck=16.678;

// World coordinates of the shoes and crown are survey observations. Work
// in the axes of the tower so the top frame follows the barrel vault.
function local(turn,[x,z],[a,b]){
  const c=Math.cos(rad(turn)),s=Math.sin(rad(turn));
  return [c*(x-a)+s*(z-b),-s*(x-a)+c*(z-b)];
}
export function roofOrigin(frame,truss){
  return local(frame.turn,truss.apex,frame.at);
}

export function jubileeArm(frame,truss,index){
  const [u,v]=local(frame.turn,truss.feet[index],truss.apex);
  const x=cap*Math.sign(u),z=cap*Math.sign(v),y=truss.height-.49;
  const distance=Math.hypot(u-x,v-z),length=Math.hypot(distance,y-pedestal);
  const a=(u-x)/distance,b=(v-z)/distance,down=(y-pedestal)/length,run=distance/length;
  // Metres down the arm, across the web and normal to its upper plane.
  const point=(s,l=0,h=0)=>[
    x+a*(s*run+h*down)+b*l,y-s*down+h*run,z+b*(s*run+h*down)-a*l
  ];
  return {point,length,bearing:Math.atan2(a,b),index,solar:truss.panels.includes(index)};
}

function rungColumn(k,x,z,lo,top,width,steps,colour){
  const {box,draw}=k;
  const d=width*.5;
  for(const side of both){
    for(const back of both)box(x+d*side,lo,z+d*back,.051,top-lo,.051,colour,F.metal,.23);
    for(let j=1;j<steps;j++){
      const y=lo+(top-lo)*j/steps;
      draw(zinc,F.metal,.23).tube([x-d,y,z+side*d],[x+d,y,z+side*d],.021,4);
      if(!(j%3))draw(colour,F.metal,.2).tube([x+side*d,y,z-d],[x+side*d,y,z+d],.019,4);
    }
  }
  box(x,lo-.047,z,width+.15,.083,width+.15,socket,F.metal,.3);
  box(x,top-.04,z,width+.222,.087,width+.222,steel,F.metal,.3);
}

function crown(k,top){
  const {at,box,draw}=k;
  // Open grey cage over the roof slot. The space above the opening is
  // split by vertical pickets, with no opaque cap or flat concrete deck.
  const w=2.01;
  for(const s of both)for(const t of both){
    box(s*w,16.037,t*w,.51,deck-16.037,.51,CEMENT,F.cement,.43);
    rungColumn(k,s*w,t*w,deck,top-1.567,.408,17,steel);
  }
  for(let i=0;i<4;i++)at(0,0,i*Math.PI/2,()=>{
    for(const h of [deck+.067,top-2.774]){
      for(const j of [0,1])box(0,h+.592*j,w,3.737,.052,.073,STEEL,F.metal,.31);
      for(let j=-5;j<=5;j++)box(j*.317,h,w,.034,.586,.039,zinc,F.metal,.14);
    }
    for(const h of [top-.947,top-.061])box(0,h,cap,2*cap+.054,.079,.081,zinc,F.metal,.19);
    for(let q=0;q<5;q++)box(cap*(q/2.5-1),top-.947,cap,.053,.933,.058,zinc,F.metal,.25);
  });
  draw(steel,F.metal,.19).tube([0,top-.931,-cap],[0,top-.931,cap],.046,5);
  draw(INK,F.metal,.24).post(0,0,.045,.016,top-.946,top+2.574,6);
  for(const [h,x] of [[.526,-.096],[1.708,.046]]){
    draw(STEEL,F.metal,.29).tube([0,top+h-.117,0],[x,top+h,0],.019,4);
    draw(INK,F.metal,.15).post(x,0,.051,.048,top+h,top+h+.19,6);
  }
}

function lattice(k,{point:p,length}){
  const {draw}=k;
  const h=half;
  for(const [a,b,c,d] of [[-h,h,h,h],[h,h,h,-h],[h,-h,-h,-h],[-h,-h,-h,h]]){
    const bays=Math.round(length/(a===c ? .652 : 1.054));
    const [x,y,z]=p(0);
    draw(zinc,F.metal,.24).tube(p(0,a,b),p(length,a,b),.061,6);
    draw(zinc,F.metal,.17).tube(p(0,a,b),[x,y+b,z],.052,5);
    // Alternating diagonals on all four faces. Tie rings at intervals
    // align the channels, retaining a clear view through the diagonals.
    for(let i=0;i<bays;i++){
      const s=length*i/bays,t=length*(i+1)/bays;
      if(!(i%6))draw(steel,F.metal,.25).tube(p(s,a,b),p(s,c,d),.029,4);
      draw(tone(zinc,(i%9) ? .96 : .8),F.metal,.23).tube(p(i%2?t:s,a,b),p(i%2?s:t,c,d),.034,3);
    }
  }
}

function panels(k,{point:p,length,index}){
  // Short edges of the blue modules are transverse to the chords. The
  // western run sits farther up the arm than the eastern run.
  const rim=sRGB(0xb8bcc3),silicon=sRGB(0x334562);
  const start=length-(index===0?31.4:27.32),step=1.033,h=half+.089,r=.838;
  for(const s of both)k.draw(rim,F.metal,.12).tube(p(start,s*r,h),p(start+16*step,s*r,h),.035,4);
  for(let i=0;i<16;i++){
    const t=start+i*step,b=t+step;
    k.draw(tone(silicon,.88+.051*(i%4)),F.enamel).quad(p(t,-r,h),p(b,-r,h),p(b,r,h),p(t,r,h));
    k.draw(rim,F.metal,.19).tube(p(t,-r,h),p(t,r,h),.026,4);
  }
}

// A saddle is wider than the vertical column. Its two edges meet
// the lower chords even between diagonal joints.
function saddle(k,arm,s){
  const [x,y,z]=arm.point(s,0,-half);
  k.at(x,z,arm.bearing,()=>k.box(0,y-.126,0,1.09,.136,.359,steel,F.metal,.34));
  return [x,y-.126,z];
}

function shoe(k,{point:p,bearing,length,index}){
  const [x,,z]=p(length);
  k.at(x,z,bearing,()=>{
    k.box(0,0,0,2.154,1.649,1.353,CEMENT,F.cement,.43);
    k.box(0,1.647,0,2.236,.079,1.44,STONE,F.tread);
    k.solid(0,0,2.246,1.452,1.729);
    // Extend the walk collision only until the chord is above head level.
    k.solid(0,-1.927,1.128,2.536,2.14);
    if(index===1){
      k.sign('goldenStone',0,.081,.687,2.027,1.538);
      k.at(1.084,0,Math.PI/2,()=>k.sign('goldenStone',0,.332,.001,1.247,.963));
    }
  });
}

export function jubileeTruss(k,frame,truss){
  k.at(...truss.apex,-rad(frame.turn),()=>{
    crown(k,truss.height);
    truss.feet.forEach((_,index)=>{
      const arm=jubileeArm(frame,truss,index);
      lattice(k,arm);
      saddle(k,arm,1.579);
      if(arm.solar)panels(k,arm);
      shoe(k,arm);
      // The first four bearings on the vault and the second ring on
      // the flat side roofs can be seen through the south-facing web.
      const inner=Math.abs(arm.point(0,0,-half)[0]);
      const step=Math.abs(arm.point(1,0,-half)[0])-inner;
      for(const offset of [7.48,10.52]){
        const [x,y,z]=saddle(k,arm,(offset-inner)/step);
        k.box(x,13.204,z,.473,.412,.473,CEMENT,F.plaster,.41);
        rungColumn(k,x,z,13.632,y-.009,.358,Math.ceil((y-13.632)/.363),zinc);
      }
    });
  });
}
