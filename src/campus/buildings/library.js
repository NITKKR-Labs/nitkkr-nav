// Central Library. B21/B15 remain on the surveyed rings. The inferred
// east entrance occupies the gap, where a circular planter and the
// approach path are visible from overhead. One teaching-sized reading
// room behind the porch represents the reading and stacks facilities.
import { shrub } from '../architecture/shrubs.js';
import { coping } from '../architecture/stonework.js';
import { FINISH as F } from '../things/paint.js';
import { kit, rad, ring, rect, tone, WHITE, CREAM, INK, STEEL, STONE, GLASS, sRGB } from '../architecture/kit.js';
import { both, CEMENT, KOTA, GREEN, TIMBER, bench, drain, festival, plaques, roof, roofTank, roundLight } from '../architecture/parts.js';

const lime=sRGB(0xe0c49d), rose=sRGB(0xc97063), red=sRGB(0x9c483c), blue=sRGB(0x175696);

// The perimeter is taken directly from campus.json. Orient each window
// component to its own edge, retaining the short steps in the outer plan.
function range(k,entry) {
  const { draw, at, box, windowBay } = k;
  const path=entry.footprint;
  const area=path.reduce((a,[x,z],i)=>a + x*path[(i+1)%path.length][1]-z*path[(i+1)%path.length][0],0);
  const loop=area>0?path:[...path].reverse();
  const high=entry.label==='B21'?7.83:7.638;
  draw(lime,F.plaster,.67).prism(loop,.019,3.854,false);
  draw(rose,F.brick).prism(loop,3.854,high,false);
  draw(sRGB(0x7e7972),F.roof,.61).flat(loop,high);
  for(let i=0;i<loop.length;i++) {
    const [x,z]=loop[i], [u,v]=loop[(i+1)%loop.length];
    const length=Math.hypot(u-x,v-z), cx=(x+u)/2,cz=(z+v)/2;
    const show=length>4.68, detailed=cx>-110;
    at(cx,cz,Math.atan2(v-z,x-u),()=>{
      box(0,high,-.034,length+.16,.361,.184,lime,F.cement,.65);
      box(0,high+.36,-.032,length+.227,.063,.243,CEMENT,F.cement,.49);
      box(0,3.709,.089,length+.19,.259,.274,lime,F.plaster,.52);
      if(!show)return;
      const count=Math.max(1,Math.floor(length/3.71)),span=length/count;
      for(let j=0;j<count;j++) {
        const atX=span*(j+.5-count/2);
        const ww=Math.min(span-.53,3.84);
        if(detailed) {
          windowBay(atX,.469,.029,ww,2.214,{colour:WHITE,barred:true,lit:.39,hood:.194});
          windowBay(atX,4.676,.019,ww*.86,1.916,{colour:lime,pane:tone(GLASS,.8),hood:.478});
          box(atX-span/2,.025,.075,.189,7.33,.244,lime,F.plaster,.47);
        } else {
          k.face(atX,.818,.025,ww*.81,1.769,GLASS,F.panes,-1,.17);
          k.face(atX,4.84,.021,ww*.79,1.668,GLASS,F.panes,1,.17);
        }
      }
      if(!detailed)for(const y of [2.677,6.627])box(0,y,.197,length,.102,.464,lime,F.plaster,.57);
      if(length>11.9)drain(k,-length/2+.197,high+.37,.14,STONE);
    });
  }
}

function readingRoom(k) {
  const { box, at, draw, face, sign, solid }=k;
  // The room is entirely within the long unoccluded gap. Keep an open
  // central aisle and two wide reading bays on either side.
  const ivory=sRGB(0xe9dfc6),wall=sRGB(0xdec9ab);
  const z=-10.395;
  box(0,.017,z,8.66,.099,28.6,KOTA,F.slab,-.61);
  box(0,3.683,z,8.75,.254,28.6,ivory,F.plaster,.16);
  box(0,.016,-24.782,8.698,3.748,.184,wall,F.plaster,.22);
  solid(0,-24.782,8.798,.19,3.7);
  for (const i of both) {
    box(i*4.226,.02,z,.177,3.689,28.69,wall,F.plaster,.28);
    solid(i*4.226,z,.19,28.69,3.8);
    box(i*2.856,.02,3.741,2.791,3.695,.207,wall,F.plaster,.31);
    solid(i*2.856,3.741,2.791,.22,3.725);
    k.windowBay(i*2.79,.449,3.867,2.4,2.491,{barred:true,lit:.74,hood:0,pattern:2});
    box(i*1.451,.035,3.788,.087,2.843,.178,STEEL,F.metal,.16);
    box(i*1.442,.134,3.232,.082,2.607,1.171,tone(GLASS,.55),F.panes,2,.23);
    box(i*1.362,1.003,2.694,.078,.62,.064,chrome,F.enamel);
    // Shelves have physically thick sides, plinth and top, book spines
    // are metre-scaled in the material. Ends and both sides have stock.
    for (let j=0;j<5;j++) {
      const centre=.44-j*5.153;
      const x=i*3.829;
      box(x,.118,centre,.536,2.303,4.149,tone(TIMBER,.619),F.timber);
      at(i*3.548,centre,-i*Math.PI/2,()=>{
        draw(TIMBER,F.shelves,0).quad([-2.02,.184,0],[2.02,.184,0],[2.02,2.381,0],[-2.02,2.381,0],j*.37,0);
        for(const a of [-.964,.254,1.432])box(a,.148,.013,.04,2.298,.037,TIMBER,F.timber);
      });
      box(x,2.404,centre,.604,.069,4.229,TIMBER,F.timber);
      solid(x,centre,.59,4.139,2.37);
    }
    // The library has all-day reading facilities. Small desks, divided
    // seats and a couple of reading lamps face in from the perimeter.
    for(let j=0;j<5;j++) {
      const x=i*1.889, cz=-2.613-j*4.385;
      at(x,cz,0,()=>{
        box(0,.838,0,1.715,.078,1.01,TIMBER,F.timber);
        box(0,.913,0,1.68,.28,.042,sRGB(0x6e8d7d),F.cement,.16);
        for(const a of both) {
          box(a*.713,.117,0,.075,.731,.854,STEEL,F.metal,.14);
          box(0,.118,a*.927,.358,.423,.336,tone(TIMBER,.55),F.timber);
          box(0,.533,a*.927,.524,.056,.459,TIMBER,F.timber);
          k.seat(0,.589,a*.894,a>0?0:Math.PI);
          box(0,.532,a*1.146,.512,.535,.054,TIMBER,F.timber);
        }
        solid(0,0,1.721,1.078,.915);
        for(const a of both)solid(0,a*.923,.528,.448,1.054);
        if((j+i)%2===0) {
          box(.383,.913,.245,.209,.036,.273,blue,F.timber);
          box(.382,.944,.243,.205,.016,.254,ivory);
          box(.362,.958,.247,.228,.024,.279,red,F.timber);
        }else{
          box(-.43,.922,.215,.353,.022,.281,ink);
          box(-.43,.942,.12,.353,.227,.024,ink);
          face(-.43,.965,.137,.319,.189,sRGB(0x3f8baf),F.lamp,.29);
        }
      });
    }
  }
  box(0,2.778,3.79,3.14,.948,.205,ivory,F.plaster,.23);
  plaques(k,0,2.846,3.955,2.527,.477,'read',STEEL,true);
  sign('quiet',-2.833,1.191,4.052,.628,.691);
  sign('notice',2.778,1.176,4.052,1.304,.9);
  box(0,.113,-23.871,6.091,1.067,.751,TIMBER,F.timber);
  solid(0,-23.871,6.111,.783,1.163);
  box(0,1.172,-23.88,6.209,.066,.841,ivory,F.granite);
  plaques(k,0,1.74,-24.577,2.076,.925,'library',INK,true);
  for(let j=0;j<7;j++){
    const z=2.345-j*4.238;
    box(0,3.44,z,8.453,.249,.267,ivory,F.plaster,.087);
    for(const x of [-1.741,1.741])k.downlight(x,3.38,z,1.705,.498,6.427,[.95,.97,1.]);
  }
}

const ink=sRGB(0x24282b),chrome=sRGB(0x9faaaa);

// Low coursed stone facing encloses a clipped bed and a taller
// flowering shrub. Its long axis follows the porch rather than the road.
function island(k) {
  const { draw }=k;
  const bed=r=>ring(0,0,1,44).map(([x,z])=>[x*(3.66+r),10.681+z*(1.455+r)]);
  const stone=sRGB(0x82796a);
  draw(tone(stone,.45),F.masonry,.69).prism(bed(.049),.014,.391);
  draw(tone(CEMENT,.87),F.granite).prism(bed(.096),.387,.449);
  draw(sRGB(0x554127),F.cement,.33).flat(bed(-.055),.461);
  // Break the joints between courses, keeping hairline seams and a
  // slightly projecting lip where the coping covers the rubble face.
  const point=(a,r,y)=>[Math.sin(a)*(3.66+r),y,10.681+Math.cos(a)*(1.455+r)];
  for(let j=0;j<4;j++){
    const n=40+j%3,y=.024+j*.091;
    for(let i=0;i<n;i++){
      const a=(i+.501*(j%2))*Math.PI*2/n,b=a+6.223/n;
      const t=.058+.013*Math.sin(2.417*i+j);
      const c=tone(stone,.814+.392*Math.sin(i*3.091+j*4.464)**2);
      draw(c,F.masonry,.224).quad(point(a,t,y),point(b,t,y),point(b,t,y+.086),point(a,t,y+.086));
    }
  }
  const hedge=sRGB(0x476532);
  draw(tone(hedge,.91),F.leaf,.113).prism(bed(-.223),.401,.767,true);
  for(let i=0;i<31;i++){
    const [x,,z]=point(2*Math.PI*i/31,-.395,0);
    shrub(k.m,x,z,.425,.381,.439+.021*Math.sin(i*2.624),hedge,.067,21);
  }
  for(const s of both){
    const x=s*1.378;
    k.pot(x,10.697,.661,.248,.704);
  }
  draw(tone(TIMBER,.62),F.timber).post(0,10.724,.066,.043,.427,1.454,7);
  shrub(k.m,0,10.728,1.148,.588,.863,tone(GREEN,.83),.674,127);
  k.solid(0,10.667,4.97,2.595,.84);
  for(const i of both)k.post(i*2.482,10.682,1.123,.816);
}

// Glazed bays are seen through diagonal mesh in the entrance photograph.
// Two steel leaves and the ties make the diamond screen read at eye level.
function screen(k,x){
  const {box,face}=k;
  face(x,.563,4.486,5.214,2.156,WHITE,F.net,-.166);
  for(const u of [-2.632,-1.316,0,1.316,2.632]){
    box(x+u,.502,4.493,.046,2.287,.049,WHITE,F.enamel);
    for(const h of [.603,2.667])box(x+u-.021,h,4.536,.082,.077,.027,STEEL,F.metal);
  }
  for(const h of [.502,2.737])box(x,h,4.496,5.326,.053,.06,WHITE,F.enamel);
}

export function library(field,entry) {
  const k=kit(field), { box, at, draw, solid, sign }=k;
  range(k,entry);
  const primary=entry.label==='B21';
  if(!primary) return k.build();
  at(-93,62.5,rad(81.2),()=>{
    // Narrow stepped ends of both wings articulate around a central opening.
    for(const s of both) {
      box(s*7.325,.018,-2.927,5.996,7.774,14.183,lime,F.plaster,.46);
      solid(s*7.325,-2.978,5.978,14.097,7.81);
      k.windowBay(s*7.341,.447,4.191,5.491,2.391,{pane:tone(GLASS,.671),lit:.45,barred:false,hood:.312});
      screen(k,s*7.341);
      box(s*7.264,3.341,4.357,6.049,.359,.667,lime,F.cement,.48);
      box(s*7.319,4.096,4.216,5.892,3.628,.115,rose,F.brick);
      for (let j=0;j<3;j++)box(s*(5.784+j*1.47),3.88,4.321,.147,3.845,.342,lime,F.plaster,.31);
      drain(k,s*9.996,7.877,4.287);
    }
    box(0,3.66,.153,8.757,4.101,8.201,lime,F.plaster,.49);
    box(0,4.112,4.29,8.484,3.621,.132,lime,F.plaster,.23);
    roof(k,0,7.725,-2.85,20.633,14.433,lime,.328);
    // Two stone-red piers and the low buff canopy, as in the walkthrough
    // at 15:30. White wire grilles are just visible behind the planters.
    box(0,3.043,6.117,10.613,1.278,4.606,lime,F.plaster,.33);
    coping(k,0,4.28,6.135,10.817,.161,4.753,lime,F.cement,.033);
    for(let j=0;j<6;j++){
      const y=3.129+.187*j;
      box(0,y,8.424,10.502,.012,.013,tone(lime,.652),F.tread);
    }
    for(const x of [-4.214,-2.132,0,2.132,4.214])
      box(x,3.155,8.429,.009,1.136,.014,tone(lime,.827),F.tread);
    box(0,3.004,8.382,10.615,.105,.164,tone(lime,.82),F.cement,.62);
    for(const s of both){
      box(s*4.604,.058,7.861,.945,3.08,.842,tone(rose,.84),F.granite);
      for(let j=0;j<4;j++)box(s*4.604,.252+.659*j,8.289,.933,.013,.015,tone(rose,.46),F.enamel);
      for(const y of [.281,2.823])box(s*4.604,y,8.295,.967,.052,.037,tone(rose,.71),F.granite);
      box(s*4.601,.042,7.859,1.022,.20,.94,STONE,F.granite);
      solid(s*4.604,7.86,.961,.858,3.14);
      box(s*4.604,2.924,7.86,1.031,.163,.978,rose,F.plaster,.57);
      box(s*4.448,.014,5.593,.703,3.057,.581,red,F.brick);
      solid(s*4.448,5.593,.685,.568,3.07);
      sign(s<0?'notice':'campusPosters',s*4.614,1.279,8.314,.535,.731);
      // The lower corners of the notice sheets stand proud of the stone.
      for(const x of [s*4.613-.246,s*4.613+.246])
        for(const y of [1.308,1.973])box(x,y,8.318,.024,.023,.011,WHITE,F.enamel);
      k.sign('notice',s*4.418,.947,8.317,.244,.287);
      roundLight(k,s*2.181,3.036,6.317,true);
      for(let i=0;i<3;i++)k.pot(s*(5.97+i*1.59),7.981+(i%2)*.33,.032,.295,.47);
      k.pot(s*3.235,6.745,.126,.314,.621);
      box(s*1.725,4.312,8.204,.078,.839,.116,INK,F.metal,.442);
      draw(INK,F.metal,.32).tube([s*1.725,4.391,7.313],[s*1.725,5.134,8.203],.038,5);
    }
    plaques(k,0,4.588,8.227,4.936,1.637,'library',blue,true);
    // Exposed conduit from the panel to the conduit clamp on its right.
    for(let i=0;i<8;i++){
      const end=j=>[1.722+.181*j,4.753-.31*Math.sin(j*.343),8.169];
      draw(INK,F.metal).tube(end(i),end(i+1),.011,4);
    }
    for(const x of [-2.379,2.379])for(const y of [4.649,6.137])
      box(x,y,8.311,.028,.028,.017,STEEL,F.metal);
    draw(CEMENT,F.slab,2.513).flat([[-11.803,3.862],[11.856,3.86],[11.815,20.441],[-12.681,21.783]],.032);
    box(0,.022,6.346,8.672,.093,5.147,KOTA,F.slab,-.692);
    for(const i of both){
      k.at(i*9.68,10.78,-i*Math.PI/2,()=>bench(k,0,0,.035,2.2));
      k.pot(i*9.713,12.448,.06,.364,.792);
      k.pot(i*8.844,12.628,.06,.282,.43);
      shrub(k.m,i*9.717,12.442,.738,.421,.614,sRGB(0x426035),.378,47);
    }
    island(k);
    readingRoom(k);
    roofTank(k,15.105,7.84,-6.77,.672,tone(STONE,.41));
    roofTank(k,12.306,7.844,-16.039,.618);
    for(let j=0;j<4;j++) {
      const z=-27.5-j*6.618;
      box(15.123,7.828,z,4.186,.484,1.46,CEMENT,F.cement,.61);
      box(15.127,8.299,z,4.404,.11,1.76,STONE,F.roof,.68);
    }
    festival(k,0,4.471,4.537,19.889,3.402);
  });
  return k.build();
}
