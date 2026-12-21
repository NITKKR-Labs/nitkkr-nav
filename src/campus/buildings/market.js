// B35. Measured gross footprints, with an open lower arcade and
// upper walkway. Shared coordinates drive stairs, shop signs and routes.
import { kit, WHITE, STEEL, INK, sRGB, rad } from '../architecture/kit.js';
import { both, CEMENT, festival, KOTA, pillar, RED, roof, roofTank, roundBench } from '../architecture/parts.js';
import { FINISH as F } from '../things/paint.js';
import { marketEntrances, marketPlan as plan } from '../architecture/market-plan.js';
import { shops } from '../architecture/market-shops.js';
import { upstairs } from '../architecture/market-upstairs.js';

const BLUE=sRGB(0x11629b),peach=sRGB(0xe4c5ab);
const {floor,bay}=plan;
function booth(k) {
  k.at(166.44,-79.97,-rad(17),()=>{
    const { draw, box, sign } = k;
    draw(WHITE,F.cement,.38).post(0,0,1.49,1.49,.03,2.58,14);
    draw(BLUE,F.enamel).post(0,0,1.515,1.515,.053,.91,14);
    draw(WHITE,F.metal,.23).post(0,0,1.735,1.735,2.51,2.661,18);
    draw(BLUE,F.metal,.26).post(0,0,1.749,.51,2.64,2.92,18);
    for(const a of [Math.PI/2,-Math.PI/2,Math.PI])k.at(0,0,a,()=>sign('vita',0,.39,1.53,1.18,1.42));
    box(0,1.02,1.486,1.715,1.04,.078,BLUE);
    k.face(0,1.072,1.537,1.614,.935,WHITE,F.shelves,1);
    box(0,1.01,1.568,1.94,.077,.56,STEEL,F.enamel);
    k.downlight(0,2.41,1.427,1.014,.27,3.5);
    k.post(0,0,1.508,2.76);
  });
}

export function market(field) {
  const k=kit(field);
  const {box,draw,pass,solid}=k;
  let elevated;
  k.at(plan.x,plan.z,plan.turn,()=>{
    // The OSM outline includes the open verandah. Modelled columns replace
    // its front wall, letting the player walk into each of the nine shops.
    pass(0,0,50.6,15.85);
    const w=bay*14;
    box(0,.004,-.02,w+.3,floor-.004,12.644,KOTA,F.kota,.655);
    solid(0,.18,w+.3,12.26,floor);
    box(0,0,-6.138,w+.268,3.842,.3,peach,F.plaster,.48);
    solid(0,-6.125,w,.397,3.86);
    for(const sign of both){
      box(sign*w/2,0,-1.46,.23,3.826,9.659,peach,F.plaster,.55);
      solid(sign*w/2,-1.433,.23,9.674,3.859);
    }
    elevated=upstairs(k);
    k.steps(0,6.295,w+.348,3,.092,.38,CEMENT);
    for(let i=0;i<=14;i++){
      const x=bay*(i-7);
      pillar(k,x,6.018,floor,3.476,.414,peach);
      if(i===3||i===6||i===10||i===13)k.sign('campusPosters',x,1.334,6.235,.307,.421);
    }
    shops(k);
    roof(k,0,7.728,-.02,w+.45,12.67,RED,.506);
    // Whitewashed soffit below the parapet. An aerial mast rises above
    // the central blue fascia in the institute's 2026 prospectus.
    box(0,7.683,-.032,w-.279,.058,12.085,WHITE,F.plaster,.258);
    const a=bay-.381;
    draw(STEEL,F.metal,.361).post(a,5.317,.042,.022,7.917,11.925,7);
    box(a,8.353,5.341,.346,.565,.269,INK,F.enamel);
    for(const sign of both){
      draw(STEEL,F.metal,.13).tube([a,10.03,5.317],[a+sign*1.734,7.981,4.729],.011,4);
    }
    for(const x of [-17.68,-6.62,2.235,10.32,19.41]){
      box(x,7.927,1.13,1.3,.44,1.1,CEMENT,F.cement,.46);
      k.AC(x,8.365,1.24,1.13);
    }
    roofTank(k,-19.9,7.931,-4.32,.68);
    roofTank(k,17.12,7.932,-3.42,.73,WHITE);
    for (const sign of both){
      k.at(sign*22.316,6.353,0,()=>{
        for(const side of both)draw(STEEL,F.metal,.33).tube([.193*side,7.667,0],[0,7.922,.364],.018,5);
        box(0,7.896,.373,.623,.058,.234,INK,F.enamel);
        k.downlight(0,7.874,.382,.193,.421,6.961);
      });
      k.pot(sign*22.887,5.548,floor,.303,1.166);
    }
    festival(k,0,4.132,6.733,w,3.612);
    // Concrete parking apron has an open centre and shade at each side.
    draw(sRGB(0xafa89a),F.slab,3.138).flat([[-24,6.25],[24,6.25],[23.33,46.56],[-23.75,45.9]],.034);
    for(const side of both) {
      for(let i=0;i<4;i++) {
        const x=side*(11.3+i*3.32);
        box(x,.040,12.73,.073,.011,4.94,sRGB(0xdfd9bf),F.white);
      }
    }
  });
  roundBench(k,141.6,-87.36,1.48);
  roundBench(k,166.28,-84.05,1.526);
  booth(k);
  const g=k.build();
  g.userData.elevated=elevated;
  g.userData.entrances=marketEntrances();
  return g;
}
