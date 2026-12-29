// Blue-tiled water gardens between the front court, AE Lawns and the
// Library Road. The transverse footbridge and two pools are visible in
// flight 12 (01:28–01:36). The black lamps and topiary line the far bank
// in the same flight at 02:44 and the campus walkthrough at 05:25.
import { FINISH as F } from '../things/paint.js';
import { rect, ring, sRGB, tone, STEEL, INK, WHITE } from './kit.js';
import { bench, both } from './parts.js';
import { shrub } from './shrubs.js';
import { aeTurn, aeWorld, gardenPools, gardenCoping, aeRoadStart, bridge, bridgeHeight, bridgeSteps } from './ae-layout.js';
import { gardenWater } from './garden-water.js';
import { lawnBoundary } from './garden-gate.js';

const azur=sRGB(0x48a4bb),ice=sRGB(0xa7d3d6),chalk=sRGB(0xd2cab5);
const oldRed=sRGB(0xad5543),brick=sRGB(0xb16b56),tile=sRGB(0xc59172),plinth=sRGB(0xbfbab1);
const rubber=sRGB(0x465043),leaf=sRGB(0x436c2b), grass=sRGB(0x77944d);
const iron=sRGB(0x444343),pole=sRGB(0x333a36),enamel=sRGB(0xd4ba97);
const rail=sRGB(0xa8afac), rose=sRGB(0xc97169);
const stone=sRGB(0xaaa398),black=sRGB(0x403e39);

function band(k,ax,az,bx,bz,width,height,colour,finish=F.slab,gauge=1.17){
  const dx=bx-ax,dz=bz-az,span=Math.hypot(dx,dz),u=dz*width*.5/span,v=-dx*width*.5/span;
  k.draw(colour,finish,gauge).flat([[ax+u,az+v],[bx+u,bz+v],[bx-u,bz-v],[ax-u,az-v]],height);
}

// The deck and the controller see the same small inclines. A single flat
// collider would sink feet into the middle and snag on either landing.
function footbridge(k){
  const {x0,x1,z,width}=bridge;
  const solids=[];
  const xAt=t=>x0+(x1-x0)*t;
  const h=width/2;
  const point=(x,y,d)=>[x,y,z+d];
  for(let j=0;j<bridgeSteps;j++){
    const a=j/bridgeSteps,b=(j+1)/bridgeSteps;
    const u=xAt(a),v=xAt(b),y=bridgeHeight(a),w=bridgeHeight(b);
    solids.push({ramp:[u,y,v,w,z-h,z+h]});
    const across=(d,e,offset,colour,finish=F.tread)=>{
      k.draw(colour,finish,offset===0?2.309:.507).quad(point(u,y+offset,d),point(u,y+offset,e),point(v,w+offset,e),point(v,w+offset,d));
    };
    across(-h,h,0,tone(tile,.964+.058*Math.sin(3.367*j)));
    across(h,-h,-.186,stone,F.cement);
    // Inset lines mark slab joints and pale nosings. They follow the slope.
    for(const side of both){
      const offset=side*h;
      const from=point(u,y,offset),to=point(v,w,offset);
      const base=point(u,y-.186,offset),end=point(v,w-.186,offset);
      k.draw(oldRed,F.cement,.284);
      if(side===1)k.m.quad(from,base,end,to);
      else k.m.quad(to,end,base,from);
      const low=side<0?-h:h-.208;
      across(low,low+.208,.0045,enamel,F.kota);
      const edge=side*(h-.081);
      const c=k.draw(brick,F.masonry,.52);
      c.tube(point(u,y+.036,edge),point(v,w+.036,edge),.073,8);
      // Slender rail follows the shallow arch. Square toe plates and sockets
      // sit on the red edge where the stanchions meet the finished deck.
      if(j%2===0||j===bridgeSteps-1){
        const x=j===bridgeSteps-1?v:u,f=j===bridgeSteps-1?w:y;
        k.box(x,f+.062,z+edge,.144,.048,.133,oldRed,F.enamel);
        k.draw(rose,F.enamel,.3).post(x,z+edge,.036,.031,f+.082,f+.906,9);
        k.draw(enamel,F.alloy,.6).post(x,z+edge,.053,.047,f+.777,f+.83,9);
      }
      for(const level of [.325,.574,.891]){
        k.draw(level>.7?rail:tone(rail,.708),F.alloy,.46)
          .tube(point(u,y+level,edge),point(v,w+level,edge),level>.7?.039:.021,9);
      }
      solids.push({box:[u,y-.12,z+edge-.055,v,Math.max(y,w)+.927,z+edge+.055]});
    }
    k.draw(tone(black,.78),F.tread,.077).quad(point(u,y+.003,-h+.22),point(u,y+.003,h-.22),
      point(u+.013,y+.003,h-.22),point(u+.013,y+.003,-h+.22));
  }
  for(const s of both){
    const x=s<0?x0:x1;
    k.box(x,-.035,z,.24,.099,width,stone,F.cement);
    for(const d of both)k.box(x,.029,z+d*(h-.082),.23,.21,.196,brick,F.masonry);
  }
  // Visible masonry piers below the crest, spaced off the reflection plane.
  for(const t of [.28,.72]){
    k.box(xAt(t),.018,z,.282,bridgeHeight(t)-.212,width-.57,oldRed,F.cement,.73);
    k.box(xAt(t),bridgeHeight(t)-.254,z,.405,.089,width-.39,stone,F.tread);
  }
  return {solids,turn:aeTurn,campus:aeWorld};
}

function rim(k,ax,az,bx,bz,turn){
  const length=Math.hypot(bx-ax,bz-az),pieces=Math.ceil(length/.383);
  k.at((ax+bx)/2,(az+bz)/2,turn,()=>{
    k.box(0,-.04,0,length,gardenCoping+.033,.389,azur,F.cement,.23);
    k.box(0,gardenCoping-.086,0,length,.082,.397,tone(azur,.653),F.enamel);
    k.box(0,.096,0,length,.036,.399,tone(ice,.78),F.cement,.34);
    const pitch=length/pieces;
    for(let j=0;j<pieces;j++){
      const x=(j+.5)*pitch-length*.5;
      k.draw(tone(j%2?azur:ice,.914+.107*Math.sin(j*75.23+az)),F.tread,.331)
        .flat(rect(x,0,pitch-.006,.386),gardenCoping);
    }
    k.post(-length/2,0,.14,gardenCoping);
    k.solid(0,0,length,.386,.385);
  });
}

function outlet(k,x,z){
  const r=.39;
  k.draw(tone(ice,.57),F.cement,.5).post(x,z,r*.86,r,.018,.143,16);
  k.draw(iron,F.alloy,.69).post(x,z,r*.61,r*.62,.144,.184,16);
  for(let i=0;i<10;i++){
    const a=i*Math.PI*.2;
    k.draw(STEEL,F.alloy,.53).post(x+Math.cos(a)*r*.52,z+Math.sin(a)*r*.52,.032,.021,.177,.237,7);
  }
  k.draw(black,F.alloy,.66).post(x,z,.072,.064,.179,.278,11);
}

function pools(k){
  for(const [i,{x0,x1,z0,z1}] of gardenPools.entries()){
    // Keep the blue coping out of the crossing itself. Split the water
    // exclusion into two rectangles with enough head room at the bridge.
    for(const x of [x0,x1]){
      if(i===0){
        rim(k,x,z0,x,bridge.z-bridge.width/2,-Math.PI/2);
        rim(k,x,bridge.z+bridge.width/2,x,z1,-Math.PI/2);
      }else rim(k,x,z0,x,z1,-Math.PI/2);
    }
    for(const z of [z0,z1])rim(k,x0+.196,z,x1-.196,z,0);
    const keepOff=(a,b)=>k.solid((x0+x1)*.5,(a+b)*.5,x1-x0,b-a,.91);
    if(i===0){
      keepOff(z0,bridge.z-bridge.width/2);
      keepOff(bridge.z+bridge.width/2,z1);
    }else keepOff(z0,z1);
  }
  // The photographs show the fittings but cannot establish pump hours.
  for(const v of [-1.2,10.18,21.57,36.85])outlet(k,-12.475,v);
  // The transverse basin has a low cabinet behind an exposed circular
  // manifold. Model the spokes and pipe loop, leaving the jets inactive.
  k.at(5.66,-1.25,0,()=>{
    const cream=sRGB(0xd0c6ae),tube=sRGB(0xb6b5a8);
    k.box(0,.028,2.573,2.77,.826,1.639,cream,F.plaster,.33);
    k.box(0,.055,2.573,2.82,.125,1.681,stone,F.cement,.25);
    k.box(0,.844,2.573,2.902,.142,1.768,pole,F.alloy,.29);
    k.box(0,.973,2.573,2.714,.039,1.617,iron,F.enamel);
    k.draw(black,F.alloy,.31).post(0,0,.127,.112,.031,.608,12);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const p=[.994*Math.cos(a),.503,.994*Math.sin(a)],b=a+Math.PI/8;
      k.draw(tube,F.alloy,.395).tube(p,[.994*Math.cos(b),p[1],.994*Math.sin(b)],.047,7);
      k.draw(STEEL,F.alloy,.48).post(p[0],p[2],.031,.024,.509,.629,6);
      if(i%4===0){
        k.draw(tube,F.alloy,.37).tube([0,p[1],0],p,.037,7);
        k.draw(iron,F.alloy,.36).post(p[0],p[2],.045,.039,.028,.508,7);
      }
    }
    k.draw(iron,F.alloy,.412).tube([0,.148,.021],[0,.148,1.951],.078,9);
  });
}

// Smaller paths at the water's edge have slim stems and pale footings,
// distinct from the dark disc lamps around the large south lawn.
function bankLight(k,x,z){
  k.box(x,.016,z,.411,.523,.411,brick,F.cement,.409);
  k.box(x,.538,z,.427,.047,.427,enamel,F.slab,.341);
  k.draw(rail,F.alloy,.316).post(x,z,.049,.035,.582,2.757,8);
  k.draw(pole,F.enamel,.485).post(x,z,.061,.139,2.704,2.789,10);
  k.draw(WHITE,F.lamp,1.472).post(x,z,.136,.145,2.788,2.897,10);
  k.draw(rail,F.alloy,.287).post(x,z,.164,.041,2.894,2.948,10);
  k.post(x,z,.201,2.95);
  k.m.light([x,2.798,z],{colour:[1,.883,.709],reach:7.31,power:.657,head:1.56});
}

function lamp(k,x,z){
  k.box(x,0,z,.5,.166,.5,plinth,F.cement,.411);
  k.box(x,.158,z,.26,.032,.26,black,F.metal);
  k.draw(pole,F.enamel).post(x,z,.071,.056,.181,.45,9);
  k.draw(pole,F.metal,.37).post(x,z,.043,.035,.437,2.976,9);
  k.draw(black,F.enamel).post(x,z,.084,.28,2.954,3.038,12);
  k.draw(WHITE,F.lamp,1.75).post(x,z,.295,.272,3.024,3.106,14);
  k.draw(iron,F.enamel).post(x,z,.309,.143,3.094,3.162,12);
  k.post(x,z,.11,3.157);
  k.m.light([x,3.006,z],{colour:[.942,.955,1],reach:10.7,power:.826,head:1.63,moths:1});
}

function lawns(k){
  // Keep an open, contiguous patch of turf from the rear of the first
  // building to the cross walk in front of Electrical. The dense tree
  // line runs beside the north edge, away from the performance area.
  const green=(outline,wear)=>k.draw(grass,F.lawn,wear).flat(outline,.019);
  green([[-52.22,30.92],[-20.06,30.92],[-20.06,43.82],[-4.87,43.82],[-4.87,30.92],
    [42.653,30.92],[42.653,67.76],[-35.32,67.73],[-50.43,66.61]],.498);
  green([[47.619,42.81],[62.16,45.89],[62.16,67.78],[47.619,67.75]],.525);
  green(rect(6.105,16.54,20.64,21.54),.327);
  green(rect(-35.53,8.726,28.932,36.55),.418);
  band(k,-35.24,68.622,42.851,68.622,1.83,.041,plinth,F.slab,1.72);
  band(k,47.22,68.622,61.87,68.622,1.83,.041,plinth,F.slab,1.72);
  for(const [x,z] of [[40.02,66.35],[26.28,66.27],[12.44,66.23],[-1.21,66.3],[-15.0,66.26],[-28.83,66.31],
    [39.84,32.82],[13.84,32.86],[-2.77,32.88],[-43.5,32.61],
    [50.26,66.32],[50.34,51.77],[62.65,66.39]]){
    lamp(k,x,z);
  }
  for(const x of [-2.19,3.216,8.761,14.187])bankLight(k,x,6.963);
  for(const z of [-2.556,9.38,21.58,32.42,39.529])bankLight(k,-21.923,z);
  // Hand-clipped cypress on bare circles. The gap at the north end is
  // the opening to the road rather than a missing shrub.
  for(let j=0;j<8;j++)for(const side of both){
    const x=45.046+side*(3.564+.056*Math.sin(j*1.5)),z=34.78+4.544*j;
    const r=(.864+.144*Math.sin(j*4.6+side*3))*(j===0?.76:1);
    k.draw(tone(rubber,.66),F.cement,.549).flat(ring(x,z,.94*r,11),.032);
    k.draw(tone(iron,.69),F.timber).post(x,z,.087,.058,.022,.44,7);
    shrub(k.m,x,z,.198,r,r*1.98,tone(leaf,.82+.17*Math.cos(j*5.73)),0,71);
    k.post(x,z,.53*r,1.851*r);
  }
  for(const [x,z] of [[10.57,55.68],[21.5,33.63],[63.4,61.51]]){
    k.box(x,.022,z,1.219,.033,1.314,stone,F.cement,.385);
    k.box(x,.054,z,.672,.006,.681,tone(iron,.86),F.metal,.22);
    k.box(x,.06,z,.651,.004,.652,plinth,F.kota,.279);
  }
}

function crossing(k){
  const {z,width,x0,x1}=bridge;
  // Follow the row of mast trees across the garden. Keep surface grades
  // below the adjacent covered walk and the bridge's first tread.
  for(const [a,b] of [[aeRoadStart,x0],[x1,43.16]]){
    band(k,a,z,b,z,width+.176,.037,stone);
    band(k,a,z,b,z,width,.042,stone,F.paver);
    for(const s of both)band(k,a,z+s*(width*.5-.137),b,z+s*(width*.5-.137),.179,.047,oldRed,F.paver);
  }
  // The last few metres of the service road turn into the covered passage.
  const link=[[47.137,z],[49.93,z+.34],[51.28,z+1.52],[51.92,35.682],[53.44,38.68],[56.68,40.97]];
  for(let j=1;j<link.length;j++){
    const [u,v]=link[j-1],[a,b]=link[j];
    band(k,u,v,a,b,2.82,.034,stone,F.slab,1.487);
    if(j<link.length-1)k.draw(stone,F.slab,1.493).flat(ring(a,b,1.404,14),.031);
  }
  for(const [u,v,length] of [[-20.694,17.74,52.65],[-4.589,24.473,38.14],[16.082,-1.194,14.45]]){
    band(k,u,v-length*.5,u,v+length*.5,u>0?.923:1.112,.029,plinth,F.slab,.907);
  }
  // Narrow apron between the boundary trees and the west lawn.
  band(k,-44.074,-8.55,-44.074,27.633,1.233,.039,plinth,F.slab,1.148);
  band(k,-44.616,-8.606,-20.975,-8.606,1.049,.025,plinth,F.slab,1.108);
  band(k,-21.31,43.986,-3.91,43.986,1.148,.038,plinth,F.slab,.944);
  band(k,-21.33,-8.606,16.56,-8.606,1.049,.027,plinth,F.slab,.84);
  band(k,-4.75,-8.04,-4.75,5.53,.813,.061,plinth,F.slab,.72);
  band(k,-5.064,5.842,16.58,5.842,.851,.024,plinth,F.slab,.933);
  for(const [x,v,angle] of [[-22.42,3.54,1.57],[-22.57,16.21,1.57],[-22.55,23.41,1.57],[-22.55,36.87,1.57],[-1.99,36.28,-1.571],[-12.36,46.83,Math.PI]]){
    k.at(x,v,angle,()=>bench(k,0,0,.023,2.065,enamel));
  }
}

export function academicGarden(k){
  lawns(k);
  crossing(k);
  lawnBoundary(k);
  pools(k);
  return footbridge(k);
}
export {gardenWater};
