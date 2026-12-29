// Main Building, looking south from the flag. The two banks of shelters
// begin well to the side of the portico. Fit them to the parking court
// in the same frame as the entrance (flight 12, 01:30 and 02:34).
import { FINISH as F } from '../things/paint.js';
import { rect, ring, sRGB, tone, STEEL, WHITE, INK, STONE } from '../architecture/kit.js';
import { inset } from './plain.js';
import { flagLawn } from './flag-lawn.js';
import {treeWell} from '../architecture/tree-well.js';
import {parkingRows} from '../architecture/ae-layout.js';

const powder=sRGB(0x406356), zinc=sRGB(0x8b9395), rim=sRGB(0xe5e0cf);
const leaf=sRGB(0x86994d), iron=sRGB(0x823d2a), terracotta=sRGB(0xac5540);

// Run the paint in one continuous strip round each planted island. Use
// the same running length on the vertical return and the coping.
function gardenBed(k,outline,high=.145,lip=.147){
  const inside=inset(outline,lip);
  k.draw(leaf,F.lawn,.31).flat(inside,.068);
  const point=([x,z],y)=>[x,y,z];
  const m=k.draw(rim,F.blocks,1.42);
  let run=0;
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length;
    const a=outline[i],b=outline[j],c=inside[j],d=inside[i];
    m.quad(point(a,0),point(b,0),point(b,high),point(a,high),run);
    m.quad(point(a,high),point(b,high),point(c,high),point(d,high),run);
    m.quad(point(d,.053),point(c,.053),point(c,high),point(d,high),run);
    run+=Math.hypot(b[0]-a[0],b[1]-a[1]);
  }
}

function shelters(k,{first,z,nearRoad,bays,pitch,half}){
  const {box,draw}=k;
  const spring=2.17, rise=.463;
  const front=z-half,back=z+half;
  const edges=8;
  for(let i=0;i<bays;i++){
    const x=first+(i+.5)*pitch;
    const metal=tone(zinc,.89+.115*Math.sin(i*2.34+z));
    // A thin arched sheet with an enamel flange on both open ends,
    // resting on shared purlins. The lower faces are visible from cars.
    for(let j=0;j<edges;j++){
      const a=2*j/edges-1,b=2*(j+1)/edges-1;
      const x0=x+a*pitch/2,x1=x+b*pitch/2;
      const y0=spring+rise*(1-a*a),y1=spring+rise*(1-b*b);
      draw(metal,F.alloy,.4).quad([x0,y0,front],[x0,y0,back],[x1,y1,back],[x1,y1,front],front,x0);
      for(const end of [front,back]){
        draw(powder,F.enamel,.17).quad([x0,y0-.082,end],[x1,y1-.082,end],[x1,y1,end],[x0,y0,end],x0);
      }
    }
    // Flush, round luminaires. A self-lit face rather than a separate
    // point light in each bay keeps the mobile lighting budget constant.
    draw(INK,F.alloy).post(x,z,.16,.16,2.565,2.635,8,false);
    draw(WHITE,F.lamp,.94).flat(ring(x,z,.153,8),2.565);
  }
  for(let i=0;i<=bays;i++){
    const x=first+i*pitch;
    box(x,spring-.096,z,.096,.101,half*2+.045,powder,F.enamel);
    for(const v of [front+.282,back-.282]){
      box(x,.021,v,.202,.182,.202,STONE,F.cement,.58);
      box(x,.202,v,.074,spring-.29,.074,tone(STEEL,1.25),F.alloy,.25);
      k.post(x,v,.1,spring);
    }
  }
  // Leave the full width of both vehicle entrances and the central
  // manoeuvring aisle walkable. Only the metal uprights obstruct travel.
  gardenBed(k,rect(first-1.101,z,1.91,half*2+.05));
  if(nearRoad){
    gardenBed(k,rect(first+pitch*bays/2,-14.095,pitch*bays,.756),.145,.066);
    for(const x of [77.92,89.88,101.50]){
      k.at(x,-14.095,0,()=>treeWell(k.m,.53,.068,.59,Math.floor(x),.434));
    }
  }
  k.at(first-.086,z+(nearRoad?0:-1.44),-Math.PI/2,()=>{
    box(0,1.79,0,1.51,.42,.045,powder,F.enamel);
    k.sign('mainParking',0,1.81,.027,1.46,.385);
  });
}

function approach(k){
  const {draw}=k;
  // Expansion joints run in the direction of the forecourt. The darker
  // perimeter lane goes behind the island, to the west of the stands.
  const lane=(u0,u1,v0,v1,pitch,paint)=>{
    const x=(u0+u1)/2,z=(v0+v1)/2;
    draw(sRGB(paint),F.slab,pitch).flat(rect(x,z,u1-u0,v1-v0),.032);
    for(const end of [v0+.07,v1-.07]){
      draw(sRGB(0x868580),F.slab,pitch).flat(rect(x,end,u1-u0,.122),.038);
    }
  };
  lane(67.58,111.69,-8.69,-2.36,3,0xa8a8a4);
  // Rounded ends match the aperture in the concrete apron.
  const island=[];
  for(const [u,v,a] of [[54.3,-11.5,-4],[54.3,-4.6,0],[49.3,-4.6,4],[49.3,-11.5,8]]){
    for(let i=0;i<=4;i++){
      const t=(a+i)*Math.PI/8;
      island.push([u+3*Math.cos(t),v+3*Math.sin(t)]);
    }
  }
  gardenBed(k,island);
  k.at(45.86,-13.14,-2.16,()=>{
    const orange=sRGB(0xd38353);
    draw(orange,F.cement,.47).prism(rect(0,0,.94,.54),.023,.107);
    for(const side of [-1,1]){
      const a=side*.233,b=side*.039;
      draw(orange,F.enamel,.1).quad([-.434,.102,a],[.434,.102,a],[.397,.74,b],[-.397,.74,b]);
      const point=(x,y)=>[side*x,y,side*(.242-(y-.102)*.304)];
      k.m.sign('mainKeepClear',point(-.354,.242),point(.354,.242),point(.354,.623),point(-.354,.623));
    }
    k.box(0,.733,0,.804,.047,.098,terracotta,F.enamel);
    k.solid(0,0,.917,.49,.75);
  });
}

function westGarden(k){
  const {box,draw}=k;
  gardenBed(k,rect(24.61,-5.289,16.01,18.44),.194);
  const paving=sRGB(0xc2b49e);
  // Long narrow path, a short return toward the pool and an access lid.
  draw(terracotta,F.tread,.39).flat(rect(22.74,-4.03,1.61,15.88),.083);
  draw(terracotta,F.tread,.39).flat(rect(19.28,-11.166,5.33,1.608),.083);
  draw(paving,F.slab,1.38).flat(rect(22.74,-3.9,1.219,15.74),.096);
  draw(paving,F.slab,1.38).flat(rect(19.368,-11.166,5.52,1.22),.097);
  draw(terracotta,F.tread,.39).flat(rect(17.314,-9.038,1.407,2.659),.083);
  draw(paving,F.slab,1.38).flat(rect(17.22,-9.353,1.232,2.406),.096);
  box(16.69,.052,-8.61,.39,.055,1.09,paving,F.slab,1.08);
  box(25.3,.068,-4.526,1.44,.087,1.41,STONE,F.cement,.46);
  box(25.3,.155,-4.526,.64,.035,.643,STEEL,F.metal);
  const fence=(x,z,yaw,length)=>k.at(x,z,yaw,()=>{
    box(0,.053,0,length,.174,.21,terracotta,F.brick);
    k.face(0,.221,0,length,.693,iron,F.rails,.693);
    box(0,.903,0,length,.041,.063,iron,F.enamel);
    const count=Math.ceil(length/2.46);
    for(let i=0;i<=count;i++)box((i/count-.5)*length,.216,0,.064,.747,.064,iron,F.enamel);
    k.solid(0,0,length,.184,.945);
  });
  fence(28.06,-4.305,Math.PI/2,16.36);
  fence(22.33,-12.485,0,11.46);
}

export function mainForecourt(k){
  approach(k);
  flagLawn(k);
  westGarden(k);
  for(const row of parkingRows)shelters(k,row);
}
