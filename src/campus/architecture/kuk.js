// North entrance, local +z towards the university. The shape and lettering
// are based on the May 2026 photograph, with distances scaled from the
// surveyed 6.6 m carriageway. The open side passage can be walked through.
import { FINISH as F } from '../things/paint.js';
import { kit, sRGB, rect, tone, STONE, STEEL, WHITE, INK } from './kit.js';
import { coping } from './stonework.js';
import { both, CEMENT, plaques } from './parts.js';

const stone=sRGB(0x995b67), bronze=sRGB(0x915431), golden=sRGB(0xb18057);
const maroon=sRGB(0x8b302e), iron=sRGB(0x674e43), roof=sRGB(0xbc5a43);
const top=6.24, clear=5.033;

function pier(k,x,w,base,high,d) {
  const {box}=k;
  box(x,base,0,w-.022,high-base,d-.024,tone(stone,.47),F.cement,.63);
  // Narrow horizontal reveals in the rose cladding.
  const count=Math.round((high-base)/.323);
  const rise=(high-base)/count;
  for(let i=0;i<count;i++){
    const y=base+i*rise;
    const c=tone(stone,.968+.072*Math.cos(i*3.678+x));
    k.draw(c,F.cement,.348).box(x-w/2,y+.006,-d/2,x+w/2,y+rise-.006,d/2,'bt');
  }
  if(base<.1){
    coping(k,x,.006,0,w+.122,.131,d+.119,tone(stone,.69),F.granite);
    k.solid(x,0,w,d,high);
  } else {
    box(x,base,0,w,.039,d,tone(stone,.69),F.cement,.44);
  }
}

function lintel(k) {
  const {box,draw,sign}=k;
  // The soffit turns up at the ends. Both ends have a vertical bronze
  // strap on the inner side of the crest. The eastern half has two.
  const outline=[[-8.074,top],[7.328,top],[6.152,clear],[-6.929,clear]];
  const corner=([x,y],z)=>[x,y,z];
  const mixFace=z=>outline.map(p=>corner(p,z));
  draw(bronze,F.metal,.243);
  for(const z of [-1.134,1.134])k.m.quad(...mixFace(z));
  for(let i=0;i<4;i++){
    const a=outline[i],b=outline[(i+1)%4];
    draw(i===2?tone(bronze,.72):bronze,F.metal,.273).quad(
      corner(a,-1.134),corner(b,-1.134),corner(b,1.134),corner(a,1.134));
  }
  coping(k,-.373,top-.02,0,15.457,.081,2.363,golden,F.metal,.017);
  for(const s of both){
    draw(golden,F.enamel).tube([-8.137,top+.014,s*1.156],[7.391,top+.014,s*1.156],.091,10);
    for(const x of [-6.027,-4.204,4.289]){
      box(x,clear-.144,s*1.207,.409,1.427,.266,bronze,F.metal,.149);
      box(x,top+.035,s*1.204,.432,.036,.279,golden,F.enamel);
      box(x,clear-.144,s*1.207,.433,.046,.286,tone(bronze,.62),F.metal,.32);
    }
    for(const x of [-6.83,-2.744,-1.382,-.024,1.348,2.711,5.938])
      box(x,x< -6.4?5.287:clear,s*1.14,.018,x< -6.4?.942:1.171,.018,tone(iron,.57),F.metal,.21);
  }
  // Raised face on the university side. No speculative lettering on the
  // reverse, where the reference does not resolve a sign.
  sign('gateName',.026,5.108,1.164,7.923,.982,3);
  for(const x of [-5.125,5.192]){
    box(x,5.105,1.145,1.173,1.012,.062,tone(bronze,.797),F.metal,.194);
    sign('gateCrest',x,5.122,1.198,.979,.969,3);
  }
  for(const x of [-2.048,2.068])k.downlight(x,5.013,0,.357,.697,5.821);
}

function openLeaf(k,s) {
  const {box,at,draw,solid}=k;
  const w=3.376,h=2.024;
  // One leaf folds back onto each side. Clear central passage.
  at(s*3.431,.254,s*1.487,()=>at(-s*w/2,0,0,()=>{
    const c=tone(iron,.833);
    for(const x of [-w/2,0,w/2])box(x,.083,0,.063,h,.088,c,F.metal,.423);
    for(let j=0;j<9;j++){
      const y=.084+j*.239;
      box(0,y,0,w,.089,.063,iron,F.metal,.29);
      for(const x of [-w/2+.116,w/2-.116])box(x,y+.026,.043,.03,.032,.019,golden,F.metal,.39);
    }
    draw(STEEL,F.metal,.331).post(s*(w*.5-.011),0,.048,.048,.069,h+.201,8);
    for(const y of [.386,1.627])draw(iron,F.metal,.39).post(-s*w/2,0,.079,.079,y,y+.127,9);
    solid(0,0,w,.118,h+.093);
  }));
}

function sideRoom(k) {
  const {box,draw,at,solid}=k;
  const x=-6.676,z=-3.898;
  box(x,.019,z,3.068,2.934,3.604,maroon,F.brick);
  solid(x,z,3.069,3.611,3.11);
  at(x+1.533,z,Math.PI/2,()=>k.windowBay(0,1.153,0,2.397,1.331,
    {barred:true,colour:CEMENT,reveal:.077,lit:.72,hood:0}));
  k.windowBay(x,1.162,z+1.807,1.883,1.214,{barred:true,lit:.722,hood:0});
  for(const s of both){
    const a=x+s*1.883;
    draw(roof,F.tread).quad([x,3.671,z+2.132],[a,2.915,z+2.132],[a,2.915,z-2.133],[x,3.671,z-2.133]);
    for(let j=0;j<=14;j++){
      const v=z-2.12+j*.302;
      draw(tone(roof,1.18),F.enamel).tube([x,3.677,v],[a,2.927,v],.026,5);
    }
    draw(roof,F.enamel).tube([x,3.65,z+2.119],[a,2.872,z+2.119],.092,6);
    draw(maroon,F.brick).face([[x-1.546,2.944,z+s*1.802,0,0],[x+1.546,2.944,z+s*1.802,3.092,0],
      [x,3.67,z+s*1.802,1.546,.726]],[0,0,s]);
  }
  k.downlight(x+1.78,2.742,z+.574,.317,.486,4.239);
}

function fittings(k) {
  const {draw,box}=k;
  // North-facing green sign and lamp at the pedestrian portal.
  plaques(k,-6.174,1.561,1.657,1.654,1.046,'pwdWay',STEEL);
  for(const x of [-6.915,-5.433]){
    draw(WHITE,F.metal,.417).post(x,1.583,.027,.029,.019,1.589,7);
    k.post(x,1.583,.041,1.612);
  }
  draw(STEEL,F.metal,.262).post(-5.882,1.548,.042,.039,.072,5.341,8);
  draw(STEEL,F.metal,.245).tube([-5.882,5.292,1.548],[-5.91,5.506,1.872],.033,6);
  box(-5.914,5.327,1.896,.397,.377,.151,INK,F.metal,.223);
  k.face(-5.914,5.362,1.978,.337,.296,WHITE,F.lamp,1.38);
  k.m.light([-5.91,5.447,2.014],{power:.951,reach:8.27,head:.865,colour:[1,.908,.711]});
  // Low segmented rubber hump, visible from the outside with pale inset
  // reflectors on every alternate segment. Its centre follows the road.
  const count=16,w=.416;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*w,z=10.472;
    const c=i%2?sRGB(0xe4a552):sRGB(0x353335);
    box(x,.021,z,w-.004,.065,.246,c,F.tread);
    for(const s of both){
      draw(c,F.tread).quad([x-w*.494,.086,z+s*.119],[x+w*.494,.086,z+s*.119],
          [x+w*.494,.021,z+s*.247],[x-w*.494,.021,z+s*.247]);
      box(x,.043,z+s*.176,.119,.033,.047,INK,F.enamel);
      box(x,.064,z+s*.202,.074,.016,.015,golden,F.enamel);
    }
  }
  k.solid(0,10.472,count*w,.494,.086);
}

export function kukGate(field){
  const k=kit(field);
  // A taller solid tower to the west. To the east, paired slender jambs
  // below the cladding leave a clear pedestrian passage.
  pier(k,4.192,1.445,.008,7.364,1.979);
  coping(k,4.192,7.357,0,1.477,.062,2.006,tone(stone,.88));
  for(const x of [-5.531,-3.681])pier(k,x,.411,.008,3.442,1.913);
  pier(k,-4.606,2.261,3.419,5.151,1.913);
  lintel(k);
  sideRoom(k);
  fittings(k);
  for(const s of both){
    openLeaf(k,s);
    const x=s<0?-8.21:7.241;
    k.box(x,.019,0,4.999,1.932,.364,maroon,F.brick);
    k.solid(x,0,5.041,.374,1.972);
    coping(k,x,1.95,0,5.083,.071,.466,maroon);
    k.draw(STONE,F.slab,.617).flat(rect(s*4.74,-2.219,2.81,8.329),.033);
  }
  return k.asThing();
}
