import { marketPlan as plan, stair, centreOf, marketPoint } from './market-plan.js';
import { FINISH as F } from '../things/paint.js';
import { STEEL, GLASS, STONE, sRGB, INK, tone, rect } from './kit.js';
import { both, KOTA, CEMENT, TIMBER, screen, plaques } from './parts.js';

const {bay,floor,level}=plan;
const top=7.741, span=bay*14;
const cream=sRGB(0xf2e3c8),red=sRGB(0xbc6149),metal=sRGB(0xafb4af);
const band=sRGB(0x436064),tile=sRGB(0x9d9c93),blue=sRGB(0x164884),post=sRGB(0xbd2427);
const deep=sRGB(0x4d5960);

// Support a U-shaped flight down the depth of one bay. Rapier slopes are
// expressed along local x, so rotate the stair frame one quarter-turn.
export function upstairs(k) {
  const solids=[];
  const raised=(x,y,z,w,h,d)=>solids.push({box:[-z-d*.5,y,x-w*.5,-z+d*.5,y+h,x+w*.5]});
  const {box,draw,at}=k;
  function deck(x0,z0,x1,z1,y=level){
    const w=x1-x0,d=z1-z0,x=(x0+x1)*.5,z=(z0+z1)*.5;
    box(x,y-.354,z,w,.354,d,cream,F.plaster,.239);
    draw(tile,F.kota,.512).flat(rect(x,z,w,d),y+.004);
    raised(x,y-.354,z,w,.354,d);
  }
  const {x,gap,lane,front,back,landing,half,steps}=stair;
  // Floor ring, leaving a continuous head-height void above both flights.
  const w=span*.5+.18;
  deck(-w,-6.319,x-gap,6.309);
  deck(x+gap,-6.319,w,6.309);
  deck(x-gap,-6.319,x+gap,landing-.037);
  deck(x-gap,front,x+gap,6.309);
  deck(x-gap,landing,x+gap,back,half);
  box(x,0,landing-.083,2*gap+.031,top,.151,cream,F.plaster,.61);
  k.solid(x,landing-.084,2*gap+.03,.16,top);
  // Room below the second flight is left visually open. Low edge rails
  // and the central spindle keep the inclined collision surfaces separate.
  box(x,floor,(back+front)*.5,.089,.249,front-back,STONE,F.granite);
  raised(x,floor,(back+front)*.5,.117,level-floor+.94,front-back);
  for(const side of both){
    const axle=x+side*lane,z0=side<0?front:back,z1=side<0?back:front;
    const y0=side<0?floor:half,y1=side<0?half:level;
    const point=t=>[z0+(z1-z0)*t,y0+(y1-y0)*t];
    const run=(front-back)/steps;
    for(let i=0;i<steps;i++){
      const [z]=point((i+.5)/steps),[,y]=point((i+1)/steps);
      box(axle,y-.219,z,1.51,.219,run+.008,STONE,F.granite);
      box(axle,y-.044,z-side*run/2,1.53,.046,.044,CEMENT,F.tread);
    }
    solids.push({ramp:[-z0,y0,-z1,y1,axle-.766,axle+.766]});
    const mid=axle-side*.729;
    for(const h of [.236,.525,.948]){
      draw(metal,F.metal,.269).tube([mid,y0+h,z0],[mid,y1+h,z1],h>.91?.037:.018,6);
    }
    for(let i=0;i<=6;i++) {
      const [z,y]=point(i/6);
      draw(STEEL,F.metal,.19).post(mid,z,.025,.025,y-.04,y+.968,6);
    }
    // The stair wall extends to the ceiling. The gallery opens only at
    // the top, with a vertical guard over the cut above the first flight.
    const edge=x+side*(gap+.071);
    box(edge,3.751,(landing+front)*.5,.148,top-3.751,front-landing+.035,cream,F.plaster,.35);
    raised(edge,3.751,(landing+front)*.5,.177,top-3.751,front-landing+.062);
    draw(metal,F.metal,.28).tube([edge-side*.12,y0+.977,z0],[edge-side*.12,y1+.977,z1],.038,6);
  }
  for(const p of [0,.25,.5,.75,1])draw(metal,F.metal,.34).post(x-gap+gap*p,front,.026,.026,level-.037,level+1.1,6);
  for(const h of [.259,.542,.837,1.073])box(x-gap*.5,level+h,front,gap,.029,.037,metal,F.metal);
  raised(x-gap*.5,level,front,gap,1.11,.104);
  for(const z of [-2.303,1.32])k.downlight(x,top-.118,z,1.212,.957,8.062);
  plaques(k,x-lane,half+1.349,landing+.057,1.486,.537,'stairLanding',INK,true);
  // Viewed while emerging from the second flight toward the forecourt,
  // +x (the bank) is on the left and -x (the post office) on the right.
  at(x+lane,5.024,Math.PI,()=>{
    plaques(k,0,level+2.458,0,2.784,.619,'upperMarket',INK,true);
    for(const s of both)box(s*1.118,level+3.087,0,.024,.521,.028,STEEL,F.metal);
  });
  k.downlight(x,3.643,3.222,.447,.638,5.165);

  // Perimeter walls are solid only above the shops. The windows over the
  // two middle bays sit back in deep brick reveals in the tour at 01:48.
  const h=top-level;
  // The dado band runs at shoe height inside every window reveal.
  box(0,level,5.799,span-.18,.169,.107,band,F.granite);
  raised(0,level,6.063,span+.061,h,.452);
  raised(0,level,-6.162,span+.021,h,.366);
  box(0,level,-6.164,span+.162,h,.31,red,F.brick);
  for(const sign of both){
    box(sign*span*.5,level,.002,.281,h,12.588,red,F.brick);
    raised(sign*span*.5,level,.002,.301,h,12.588);
    at(sign*(span*.5+.145),.003,sign*Math.PI/2,()=>{
      for(let i=-1;i<=1;i++)k.windowBay(i*3.719,level+1.09,.011,2.08,1.559,{barred:true,hood:.241});
    });
  }
  const z=6.096;
  for(let i=0;i<14;i++){
    const ox=centreOf(i),large=i===7||i===8;
    at(ox,0,0,()=>{
      const ww=large?bay-.465:1.657,edge=(bay-ww)*.5;
      const sill=large?level+.472:level+.913;
      const height=large?1.581:1.411;
      const edgeY=sill+height,lintel=large?edgeY+1.047:edgeY;
      const casing=(y,h)=>{
        if(h>.001)box(0,y,z,bay+.002,h,.502,red,F.brick);
      };
      casing(level-.336,sill-level+.336);
      casing(lintel,top-lintel);
      for(const sign of both)box(sign*(ww+edge)*.5,sill,z,edge,lintel-sill,.502,red,F.brick);
      if(large)casing(edgeY,.233);
      function opening(y,h,vent=false){
        const grid=large?5:3;
        for(const sign of both)box(sign*(ww-.022)*.5,y,z,.033,h,.509,cream,F.plaster,.409);
        box(0,y-.015,z,ww,.021,.526,cream,F.plaster,.326);
        box(0,y+h-.013,z,ww,.027,.504,cream,F.plaster,.275);
        for(let j=0;j<=grid;j++)box(ww*(j/grid-.5),y,z-.146,.048,h,.046,metal,F.enamel);
        if(large||i===2||i===4)screen(k,0,y+.032,z-.189,ww-.023,h-.073,metal,.117);
        for(let j=0;j<grid;j++){
          const open=large&&!vent&&(i===7&&j===4||i===8&&j===0);
          const pane=ww/grid;
          if(open){
            const sign=i===7?1:-1;
            at(sign*ww*.5,z-.128,sign*1.001,()=>{
              box(-sign*pane*.5,y,0,pane,.031,.046,metal,F.enamel);
              box(-sign*pane*.5,y+h-.033,0,pane,.031,.046,metal,F.enamel);
              box(-sign*pane,y,0,.039,h,.042,metal,F.enamel);
              k.face(-sign*pane*.5,y+.033,.016,pane-.037,h-.065,tone(GLASS,1.12),F.panes,1,.1);
            });
          }else if(!large||vent||j===1||j===2) {
            const u=ww*(j+.5)/grid-ww*.5;
            k.face(u,y+.035,z-.152,pane-.048,h-.067,vent?deep:GLASS,F.panes,1,.331);
          }
        }
      }
      opening(sill,height);
      if(large)opening(edgeY+.233,.814,true);
      if(i===3||i===6||i===12)k.AC(-.161,sill+.122,z-.107,1.022);
      at(.021,-6.298,Math.PI,()=>{
        k.windowBay(0,level+1.128,.013,1.814,1.583,{barred:true,hood:.26});
        k.windowBay(0,2.146,.018,1.484,.864,{barred:true,hood:.14,lit:.098});
      });
    });
  }
  box(0,level-.332,6.29,span+.421,.107,.211,CEMENT,F.cement,.678);
  // The two office signs are in different positions from the lower
  // fascia. The bank sign is centred over the utility bay and stairs.
  plaques(k,bay,7.238,6.446,6.616,1.104,'sbi',deep,true);
  plaques(k,centreOf(4),7.254,6.431,4.326,.98,'postOffice',deep,true);
  for(const s of both)at(s*(span*.5-.145),.034,-s*Math.PI/2,()=>{
    for(let i=-1;i<=1;i++)k.windowBay(i*3.72,level+1.072,.007,2.028,1.584,{lit:.297,hood:.061});
  });
  // On the public side of the upper walkway, two independent entrances.
  // The offices load through the same directory as the street-level pins.
  const desk=(i,sgn)=>{
    const label=sgn<0?'postOffice':'sbi',colour=sgn<0?post:blue;
    const centre=centreOf(i);
    at(centre,.027,0,()=>{
      const w=bay*2.259;
      box(0,level,-.138,w,3.534,.289,cream,F.plaster,.466);
      k.door(0,level,.024,2.112,2.764,metal,.711);
      plaques(k,0,level+2.694,.288,3.15,.705,label,INK,true);
      for(const sign of both){
        const dx=sign*2.352;
        box(dx,level+.027,.166,2.062,.987,.592,colour,F.enamel);
        k.windowBay(dx,level+1.081,.066,2.073,1.461,{colour:metal,barred:true,lit:.551,hood:.065});
        box(dx,level+.976,.35,2.161,.079,.721,STONE,F.granite);
        box(dx+sign*.592,level+1.053,.397,.259,.104,.16,paper,F.plaster,.068);
        k.downlight(dx,top-.114,1.414,1.173,.633,6.811);
        raised(centre+dx,level,.39,2.163,1.052,.748);
      }
      draw(KOTA,F.slab,-.616).flat(rect(0,1.262,2.425,1.424),level+.019);
      for(let j=0;j<5;j++)box(0,level+.028,.715+j*.276,2.347,.012,.013,aluminium,F.metal);
      k.pot(-3.505,.755,level,.263,.71);
      raised(centre-3.505,level,.796,.413,1.087,.429);
    });
  };
  const paper=sRGB(0xe4e5de),aluminium=metal;
  // The market entrance is slightly right of centre. Keep the stair opening clear.
  for(const side of both){
    const a=side*span*.5,b=x+side*gap,centre=(a+b)/2,len=Math.abs(a-b);
    box(centre,level,-3.162,len,top-level,6.041,cream,F.plaster,.393);
    raised(centre,level,-3.162,len,top-level,6.123);
    for(let i=0;i<len-2;i+=4.915){
      k.downlight(b+(i+2.221)*side,top-.081,4.66,1.281,.399,6.167);
    }
  }
  desk(4,-1);desk(10,1);
  for(const i of [1,2,6,12,13]){
    const ox=centreOf(i);
    if(i===1||i===13){
      k.door(ox,level,-.038,1.723,2.716,TIMBER,.174);
      k.sign('notice',ox,level+1.316,.153,.55,.411);
    }else{
      k.windowBay(ox,level+.936,-.082,2.219,1.543,{barred:true,lit:.19,hood:.25});
    }
    box(ox,level,-.121,bay-.019,.183,.271,band,F.granite);
  }
  for(const i of [2,6,12]){
    const ox=centreOf(i);
    box(ox,level+.442,.403,2.461,.086,.524,TIMBER,F.timber);
    box(ox,level+.512,.187,2.471,.424,.111,TIMBER,F.timber);
    for(const s of both)box(ox+s*.908,level,.413,.055,.442,.453,STEEL,F.metal,.26);
    raised(ox,level,.403,2.462,.956,.538);
    for(const s of [-1,0,1])k.seat(ox+s*.783,level+.528,.432);
  }
  return {turn:plan.turn+Math.PI/2,campus:(u,v)=>marketPoint(v,-u),solids};
}
