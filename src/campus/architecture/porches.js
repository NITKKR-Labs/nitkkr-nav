import { FINISH as F } from '../things/paint.js';
import { kit, WHITE, STEEL, CREAM, sRGB, rect } from './kit.js';
import { bench, both, CEMENT, festival, KOTA, plaques, roundLight } from './parts.js';

// Survey-local porches do not have an independent campus rotation. Build
// them in world coordinates so lamps, collisions and glazing share the same
// transform as the surveyed shell. Make room right through the doorway.
export function hostelPorch(field, inside, hostel, turn, building) {
  const k=kit(field), { box, at, draw, sign, pot }=k;
  const { E,H,plan } = inside, {door}=E;
  const porch = plan.blocks[1-plan.mess].annex;
  const depth = porch.z1 - porch.z0;
  const cream=hostel===7?sRGB(0xeee1c2):hostel===9?sRGB(0xe8dec6):sRGB(0xe2c6b4);
  const accent=hostel===9?sRGB(0x336ca6):hostel===8?sRGB(0x95382d):sRGB(0x383e41);
  at(0,0,turn,()=>at(door.x,door.z,H.s>0?0:Math.PI,()=>{
    const finish = hostel===8?CEMENT:KOTA;
    // The portal's slab has a continuous clear passage into the hostel.
    draw(finish,F.slab,.65).flat(rect(0,depth*.5,7.28,depth+.12),.043);
    if (hostel!==8) {
      draw(CEMENT,F.slab,2.28).flat(rect(0,depth+3.62,8.45,7.25),.032);
      for(const side of both) {
        const kerb=hostel===9?sRGB(0x4f8acc):sRGB(0x26282b);
        for(let i=0;i<12;i++)box(side*4.12,.014,depth+(i+.5)*.608,.172,.191,.609,i%2?kerb:WHITE,F.tread);
        box(side*4.8,.011,depth+3.47,1.22,.49,6.87,sRGB(0x547033),F.leaf,.17);
      }
    }
    for(const side of both) {
      box(side*2.22,0,.139,.12,2.78,.28,accent,F.metal,.24);
      box(side*3.53,0,.1,.157,4.8,.26,cream,F.plaster,.41);
      box(side*3.52,0,.11,.221,.23,.28,STEEL,F.cement,.43);
      box(side*2.83,.27,.118,1.06,2.28,.18,cream,F.plaster,.29);
      if(side===-1) sign('notice',side*2.84,1.31,.223,.895,.62);
      else sign('campusPosters',side*2.78,.924,.224,.61,.859);
      pot(side*2.98,.795,.044,.28,.35);
      pot(side*3.01,depth-.42,.044,.293,.49);
      roundLight(k,side*1.72,4.87,1.71,false);
    }
    box(0,2.725,.141,4.57,.117,.28,accent,F.metal,.16);
    box(0,2.842,.136,4.42,.518,.176,WHITE,F.jali,.129);
    box(0,3.366,.18,4.875,.109,.412,cream,F.plaster,.14);
    for(const z of [1.15,depth-1.15])k.downlight(0,4.803,z,1.55,.67,7.21,[.86,.945,1]);
    box(0,4.728,depth-.205,7.37,.176,.391,cream,F.plaster,.24);
    box(0,4.747,depth-2.926,7.37,.186,.24,cream,F.plaster,.29);
    if(hostel===7||hostel===9){
      // The long right arrow on the blue drive sign, and the square
      // luminous cream portico visible in the 15iuXE7GVOU walkthrough.
      at(-4.517,depth+2.891,.081,()=>{
        plaques(k,0,1.068,0,2.197,.952,hostel===9?'indivarArrow':'girivarArrow',STEEL,true);
        for(const side of both) {
          draw(STEEL,F.metal,.35).post(side*.877,0,.032,.032,.013,1.216,6);
          k.post(side*.877,0,.049,1.32);
        }
      });
    }
    if(hostel===9) {
      for(const x of [-1.29,1.29]) {
        box(x,4.642,depth*.49,1.977,.101,.178,STEEL,F.enamel);
        k.downlight(x,4.591,depth*.49,1.849,.648,5.77,[.91,.967,1]);
      }
      for(const side of both) {
        // Blue and white kerbs separate the court from the drive.
        for(let j=0;j<12;j++) {
          box(side*(6.094+j*.662),.018,depth-2.961,.663,.224,.264,
            j%2?WHITE:sRGB(0x376dab),F.tread);
        }
      }
    }
    if(hostel===7){
      for(const side of both) {
        box(side*3.661,.019,depth+.073,.417,4.852,.327,cream,F.plaster,.17);
        box(side*3.662,.017,depth+.08,.459,.418,.363,STEEL,F.tread);
        box(side*3.663,4.681,depth+.113,.547,.265,.421,cream,F.tread);
        k.downlight(side*2.044,4.599,depth-.477,1.08,.751,7.842,[1,.88,.65]);
      }
      box(0,4.786,depth+.119,7.764,.288,.419,cream,F.plaster,.158);
      box(0,6.341,depth+.141,7.443,.137,.196,cream,F.tread);
    }
    if(hostel!==9) {
      plaques(k,-.135,5.17,depth+.146,4.78,1.094,hostel===8?'harihar':'girivar',STEEL,hostel===7);
    }
    at(2.99,depth*.5,-Math.PI/2,()=>bench(k,0,0,.044,1.82));
    at(-3.136,depth*.51,Math.PI/2,()=>bench(k,0,0,.044,1.916));
    festival(k,0,4.893,depth+.308,7.418,1.88,sRGB(0xffdc94));
  }));
  const details=k.build();
  details.rotation.y=-turn;
  building.add(details);
  building.userData.solids.push(...details.userData.solids);
  building.userData.lights=details.userData.lights;
}
