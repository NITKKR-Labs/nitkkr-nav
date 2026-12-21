// The shallow concrete ribbed roof, two side rooms, sheet awnings and round
// paved forecourt in clip 0021, 94–98 s. SAE uses the address Gol Canteen.
// Workshop furniture below the roof is an interpretation of the use.
import { FINISH as F } from '../things/paint.js';
import { kit, rect, ring, rad, tone, WHITE, STEEL, STONE, INK, sRGB } from '../architecture/kit.js';
import { bench, both, CEMENT, festival, KOTA, RED, table, TIMBER, roofTank } from '../architecture/parts.js';
import { canopy } from '../architecture/stalls.js';
export { cafe, juice } from '../architecture/stalls.js';

const red=sRGB(0x9c3937), plaster=sRGB(0xebd1b7), concrete=sRGB(0x8c8981);

function cap(k) {
  const {draw}=k;
  // Paraboloid with segment ridges, tapering inwards into a small crown.
  const p=(angle,r)=>[Math.sin(angle)*r,6.857-.0267*r*r,Math.cos(angle)*r];
  for(let i=0;i<24;i++) {
    const a=(i/24)*2*Math.PI, b=((i+1)/24)*2*Math.PI;
    for(let j=0;j<5;j++) {
      const r=.31+j*1.718,t=r+1.718;
      draw(tone(sRGB(0x837e76),.873+.075*((i*7)%4)),F.roof,.944).quad(p(a,r),p(b,r),p(b,t),p(a,t),i*r*.2618,r);
      draw(concrete,F.cement,.31).tube(p(a,r),p(a,t),.073,5);
    }
  }
  draw(CEMENT,F.tread).post(0,0,.41,.41,6.746,6.88,12);
  draw(tone(INK,1.146),F.metal,.33).post(0,0,.169,.145,6.889,7.021,10);
}

// Open frame on two trestles in an engineering student workspace.
// The stage of assembly, paint and equipment are illustrative.
function chassis(k) {
  const {box,draw}=k,steel=sRGB(0x526378),oxide=sRGB(0x9c3826);
  const tube=(a,b,r=.031)=>draw(steel,F.metal,.16).tube(a,b,r,7);
  for(const s of both){
    const px=s*1.07;
    box(px,.553,0,.108,.083,1.419,oxide,F.enamel);
    for(const side of both) {
      draw(oxide,F.metal,.18).tube([px,.558,side*.471],[px+.071,.059,side*.676],.042,5);
      box(px+.066,.042,side*.673,.306,.042,.132,INK,F.metal);
    }
    const points=[[-1.695,.692,s*.239],[-.928,.691,s*.41],[-.526,.696,s*.533],[.738,.698,s*.544],[1.416,.696,s*.329]];
    const top=[[-1.636,.923,s*.24],[-.891,1.118,s*.347],[-.426,1.187,s*.53],[.681,1.179,s*.49],[1.391,1.04,s*.309]];
    for(let i=0;i<points.length;i++){
      tube(points[i],top[i]);
      if(i){
        tube(points[i-1],points[i]);
        tube(top[i-1],top[i]);
        tube(top[i-1],points[i],.023);
      }
    }
    for(let i of [0,2,3,4]){
      const [u,h,v]=points[i];
      if(s===1)tube([u,h,v],[u,h,-v]);
    }
    tube([.68,1.168,s*.49],[.803,1.831,s*.362],.039);
    tube([.803,1.831,s*.362],[1.401,1.045,s*.31]);
  }
  tube([.803,1.831,-.362],[.803,1.831,.362],.039);
  box(.187,.712,0,.678,.059,.648,INK,F.metal);
  box(.489,.752,0,.104,.578,.637,INK,F.enamel);
  k.solid(0,0,3.491,1.431,1.849);
}

function workshop(k) {
  const {draw,box,at,solid,windowBay}=k;
  const r=10.063, apothem=r*Math.cos(Math.PI/8), side=2*r*Math.sin(Math.PI/8);
  const shape=ring(0,0,r,8,Math.PI/8);
  draw(sRGB(0xc3b6a5),F.slab,.534).flat(shape,.043);
  draw(CEMENT,F.cement,.58).prism(ring(0,0,r+.287,8,Math.PI/8),4.104,4.436,false);
  draw(concrete,F.roof,.935).flat(ring(0,0,r+.289,8,Math.PI/8),4.439);
  draw(sRGB(0xbbada0),F.cement,.393).flat(shape,4.104);
  for(let i=0;i<8;i++) {
    at(0,0,i*Math.PI/4,()=>{
      box(0,4.426,apothem+.077,side+.155,.413,.222,tone(CEMENT,.81),F.cement,.661);
      box(0,4.836,apothem+.077,side+.159,.047,.301,STONE,F.tread);
      if(i===0) {
        for(const s of both){
          box(s*(side/2-.312),.002,apothem,.724,4.102,.337,red,F.brick);
          solid(s*(side/2-.312),apothem,.722,.336,4.106);
          box(s*2.674,.017,apothem,.245,3.873,.302,plaster,F.plaster,.491);
          solid(s*2.674,apothem,.245,.301,3.87);
        }
        box(0,3.212,apothem,side+.036,.893,.347,plaster,F.plaster,.313);
        k.sign('gol',0,3.289,apothem+.199,4.902,.718,true);
        k.sign('notice',side/2-.319,1.371,apothem+.196,.632,.461);
        k.downlight(0,3.124,apothem-.077,1.726,.771,6.176);
      } else {
        box(0,.023,apothem,side+.067,4.094,.333,red,F.brick);
        solid(0,apothem,side+.027,.327,4.101);
        box(0,3.354,apothem,side+.057,.186,.382,plaster,F.plaster,.377);
        for(const s of both) {
          windowBay(s*1.73,1.147,apothem+.163,2.713,1.54,{barred:true,hood:.488,lit:.278});
          at(s*1.731,apothem-.202,Math.PI,()=>windowBay(0,1.116,.029,2.672,1.538,{pattern:1,hood:0,lit:.237}));
        }
      }
      box(-side/2,.029,apothem-.21,.19,4.063,.26,plaster,F.plaster,.334);
      box(0,3.879,apothem-.354,side+.104,.252,.284,CEMENT,F.plaster,.32);
      if(i%2===1)k.downlight(0,3.957,5.279,1.553,.553,7.688);
    });
  }
  at(-.144,-4.834,.143,()=>chassis(k));
  for (const x of [-4.46,4.459])for(const z of [-1.826,1.714,5.107])
    at(x,z,Math.sign(x)*Math.PI/2,()=>{
      table(k,0,0,1.894);
      box(-.45,.797,.011,.653,.017,.402,tone(WHITE,.83));
      box(.384,.798,-.115,.46,.187,.283,z<0?red:INK,F.enamel);
      box(.384,.889,-.115,.466,.015,.291,STEEL,F.metal);
      for(const u of [.297,.469])box(u,.875,.036,.054,.061,.021,STEEL,F.metal);
    });
  for(const x of [-2.216,2.216]){
    box(x,.064,-8.222,3.04,.873,.91,INK,F.metal,.15);
    box(x,.936,-8.222,3.108,.082,.989,TIMBER,F.timber);
    box(x,1.018,-8.591,2.947,1.197,.073,STEEL,F.metal,.218);
    solid(x,-8.22,3.108,.99,1.082);
    for(const i of [-1,0,1])for(let j=0;j<4;j++){
      box(x+i*.971,.142+j*.189,-7.749,.946,.176,.037,red,F.enamel);
      box(x+i*.971,.223+j*.189,-7.721,.447,.035,.045,STEEL,F.metal);
    }
  }
  for(const s of both) {
    draw(STEEL,F.enamel).post(s*1.854,2.362,.027,.022,3.607,4.119,6);
    draw(INK,F.metal,.113).post(s*1.854,2.362,.104,.079,3.469,3.612,9);
    for(let j=0;j<3;j++) at(s*1.854,2.362,j*2*Math.PI/3+s,()=>box(.363,3.467,0,.622,.047,.135,STEEL,F.enamel));
  }
  cap(k);
}

export function gol(field) {
  const k=kit(field), {box,draw,at,solid}=k;
  at(122.9,337.64,-rad(5.6),()=>{
    k.pass(0,1.493,43.419,32.967);
    at(-1.227,-1.107,0,()=>workshop(k));
    for(const s of both){
      const ring=s<0?[[-18.453,.977],[-16.251,-4.56],[-10.636,-4.572],[-8.811,5.447],[-5.093,8.128],[-14.545,8.154]]:
        [[7.925,-4.512],[11.703,-4.468],[15.561,3.552],[11.672,8.181],[6.378,8.171]];
      draw(red,F.brick).prism(ring,.012,3.936,false);
      draw(CEMENT,F.cement,.629).prism(ring,3.848,4.161,false);
      draw(concrete,F.roof,.873).flat(ring,4.168);
      const x=s<0?-13.241:10.553;
      solid(x,1.964,6.871,12.187,4.126);
      k.windowBay(s<0?-11.123:9.484,1.249,8.192,3.174,1.414,{barred:true,hood:.355,lit:.288});
      k.AC(s<0?-8.241:8.632,2.873,8.252,1.062);
      bench(k,s<0?-10.096:10.347,9.328,.022,2.55);
    }
    roofTank(k,9.624,4.172,3.936,.632);
    // Round terrace tiles and a faded red cross, underneath the sheet.
    draw(sRGB(0xc4b8ac),F.slab,1.011).flat(ring(.923,11.447,7.166,30),.046);
    draw(RED,F.paver).flat(rect(.923,11.443,.164,14.224),.052);
    draw(RED,F.paver).flat(rect(.923,11.448,14.262,.171),.055);
    draw(KOTA,F.slab,2.367).flat(rect(.877,21.797,3.193,7.782),.035);
    canopy(k,-1.131,9.259,8.441,2.218,3.099,concrete,.077);
    canopy(k,-14.178,-6.557,5.879,4.465,3.211,STEEL,.476);
    for(const s of both) {
      at(.827+s*4.861,13.926,-Math.PI/2*s,()=>table(k,0,0,1.79,s===1?TIMBER:RED));
      k.pot(-1.24+s*3.084,9.57,.042,.279,.572);
    }
    festival(k,-1.113,2.748,10.455,8.393,.518);
  });
  return k.build();
}

// Neighbouring low hexagonal roof group. No readable nameplate in the
// overhead survey. Preserve both mapped light wells cut through the room.
export function pavilions(field,entry) {
  const k=kit(field), {draw,box,at}=k;
  const f=entry.footprint, wells=entry.holes;
  draw(red,F.brick).prism(f,.012,3.89,false);
  draw(CEMENT,F.cement,.492).prism(f,3.864,4.053,false);
  draw(concrete,F.roof,.956).flat(f,4.056,wells);
  for(const hole of wells){
    draw(sRGB(0x824731),F.brick).prism(hole,.014,4.529,false);
    for(let i=0;i<hole.length;i++){
      const p=hole[i], q=hole[(i+1)%hole.length];
      draw(CEMENT,F.tread).wall(...p,...q,4.462,4.592,.204);
    }
  }
  // Pyramidal half-hips in the outer lobes. Their offsets follow the
  // irregular edges of this cluster instead of a perfectly regular grid.
  at(155.23,288.8,-rad(8.6),()=>{
    for(const [x,z,r] of [[-14.342,-5.817,4.322],[-14.438,5.644,4.317],[-6.621,9.937,4.388],[.243,4.511,4.678],[.108,-6.18,4.099],[7.544,-9.86,5.027],[15.013,-5.314,4.947],[7.39,9.611,4.849]]){
      const rim=ring(x,z,r,6);
      for(let j=0;j<6;j++){
        const a=rim[j], b=rim[(j+1)%6];
        draw(tone(concrete,.84+.059*((j+3)%4)),F.roof,.811)
          .face([[a[0],4.077,a[1],a[0],a[1]],[b[0],4.077,b[1],b[0],b[1]],[x,4.853,z,x,z]],[(a[0]-x)*.036,1,(a[1]-z)*.036]);
        draw(STONE,F.cement,.733).tube([a[0],4.077,a[1]],[x,4.852,z],.046,4);
      }
    }
  });
  for(let j=0;j<f.length;j++){
    const a=f[j],b=f[(j+1)%f.length],length=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(length<1.952)continue;
    const angle=Math.atan2(a[1]-b[1],b[0]-a[0])+Math.PI;
    at((a[0]+b[0])/2,(a[1]+b[1])/2,angle,()=>{
      box(0,3.902,.093,length+.162,.215,.263,CEMENT,F.tread);
      if(j===0||j===9||j===22) k.door(0,.074,.011,2.131,2.733,INK,.178);
      else if(j%3!==0) k.windowBay(0,1.201,.035,Math.min(2.415,length-.48),1.331,{hood:.358,barred:true,lit:.128});
    });
  }
  return k.build();
}
