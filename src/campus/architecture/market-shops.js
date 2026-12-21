// Floor stock and furniture are illustrative. All counters leave a
// walkable approach from the public gallery. The facades follow the
// sequence in the 01:28–01:58 student walkthrough.
import { FINISH as F } from '../things/paint.js';
import { WHITE, STEEL, INK, sRGB, STONE, tone, rect } from './kit.js';
import { both, CEMENT, TIMBER, plaques, screen, bench } from './parts.js';
import { centreOf, marketPlan as plan } from './market-plan.js';

const {bay,floor}=plan;
const aluminium=sRGB(0xaaaead),pea=sRGB(0x9fbb66),red=sRGB(0xc44d2e),lime=sRGB(0xa2b334);
const blue=sRGB(0x1667af),grey=sRGB(0x60695c),pistachio=sRGB(0x8caba1),leaf=sRGB(0x517353);
const peach=sRGB(0xe4c5ab),wood=sRGB(0x704a32),coast=sRGB(0x176777),pool=sRGB(0x2178a8);
const paper=sRGB(0xf7f4e8),yellow=sRGB(0xf5be4d);
const names={pizza:blue,tailor:coast,fruitStore:leaf,printShop:TIMBER,
  medical:coast,photo:grey,salon:wood,sweetShop:red,grocery:blue};

function terminal(k,x,y,z,printer=false){
  const {box,face}=k;
  box(x,y,z,.234,.017,.187,INK,F.enamel);
  box(x,y,z,.073,.197,.044,STEEL,F.metal,.37);
  box(x,y+.131,z,.464,.297,.034,INK,F.enamel);
  face(x,y+.156,z+.022,.407,.254,pool,F.lamp,.25);
  for(let i=0;i<3;i++)box(x-.076+i*.008,y+.196+i*.034,z+.028,.117+.052*i,.013,.007,WHITE,F.lamp,.538);
  box(x,y+.008,z+.194,.294,.022,.087,INK,F.enamel);
  if(printer){
    box(x+.643,y,z,.493,.271,.373,sRGB(0x5b6065),F.enamel);
    box(x+.643,y+.264,z,.488,.049,.357,aluminium,F.enamel);
    box(x+.643,y+.067,z+.193,.428,.11,.042,INK,F.enamel);
    box(x+.643,y+.107,z+.22,.237,.012,.184,paper);
    box(x+.643,y+.312,z-.089,.217,.179,.019,paper);
  }
}

function fruit(k,x,z,y,scale){
  for(let j=0;j<3;j++){
    const u=x+(j-1)*.714*scale;
    k.box(u,y,z,.682*scale,.13,.429*scale,wood,F.timber);
    const c=[lime,sRGB(0xe7871b),red][j];
    for(let i=0;i<13;i++) {
      const p=u+(i%5-2+(i>=10?.921:0))*.12*scale;
      const q=z+(i<10?(Math.floor(i/5)-.5)*.132:.013)*scale;
      const b=y+.118+(i<10?.019*Math.sin(8*i):.099);
      const tint=tone(c,1+.117*Math.cos(i*2+j));
      k.draw(tint,F.enamel).post(p,q,.029,.065,b,b+.054,5,false);
      k.draw(tint,F.enamel).post(p,q,.065,.031,b+.054,b+.111,5);
    }
  }
}

function stack(k,x,z,width,height,n){
  for(let i=0;i<n;i++){
    const c=i===n-1?yellow:i===n-3?red:blue;
    k.box(x,floor+height*i,z,width,height-.011,width*.773,c,F.shutter);
    k.box(x,floor+height*(i+.547),z+width*.39,width*.277,height*.228,.011,INK);
    k.box(x,floor+height*i,z,width+.024,.024,width*.784,tone(c,.76),F.enamel);
  }
  k.solid(x,z,width,.8*width,floor+height*n);
}

function back(k,label,w){
  const {box,face}=k;
  const small=label==='printShop'||label==='photo';
  box(0,floor,-5.61,w,3.47,.292,paper,F.plaster,.361);
  k.solid(0,-5.631,w,.302,3.721);
  if(label==='tailor'){
    // Hangers suspended from a tubular clothes rail.
    for(const s of both)box(s*(w*.5-.264),floor,-3.581,.036,1.943,.039,STEEL,F.metal,.368);
    box(0,2.204,-3.581,w-.302,.041,.043,STEEL,F.metal,.368);
    for(let j=0;j<9;j++){
      const x=(j-4)*.262,z=-3.581+.045*Math.sin(9.1*j);
      box(x,2.019,z,.025,.185,.032,INK,F.enamel);
      const c=[pistachio,red,paper,blue,INK,peach][j%6];
      box(x,1.056+.123*Math.sin(j),z,.171,1.011,.451,c,F.plaster,.13);
      box(x,1.909,z,.215,.198,.52,c,F.plaster,.185);
    }
    k.solid(0,-3.591,w-.211,.529,2.241);
  }else if(label==='salon'){
    for(const side of both){
      const u=side*.734;
      box(u,1.289,-5.39,1.191,1.517,.181,TIMBER,F.timber);
      face(u,1.34,-5.289,1.057,1.391,STEEL,F.panes,2,.418);
      box(u,1.117,-5.124,1.381,.117,.594,aluminium,F.enamel);
      k.downlight(u,2.843,-5.112,.89,0);
      k.draw(STEEL,F.metal).post(u,-3.98,.259,.091,floor,.757,9);
      box(u,.74,-3.98,.586,.172,.578,INK,F.enamel);
      box(u,.897,-3.728,.606,.573,.114,INK,F.enamel);
      box(u,1.495,-3.73,.416,.158,.115,INK,F.enamel);
      for(const d of both)box(u+d*.29,1.077,-3.973,.066,.078,.461,INK,F.enamel);
      k.solid(u,-3.979,.652,.74,1.64);
      k.seat(u,.912,-4.013,0);
      for(let j=0;j<4;j++){
        const x=u+side*(.251+.085*j);
        const h=j%2?.189:.148;
        k.draw([pistachio,paper,blue,pea][j],F.enamel).post(x,-4.985,.037,.034,1.231,1.231+h,6);
        k.draw(INK,F.enamel).post(x,-4.985,.015,.016,1.231+h,1.27+h,5);
      }
    }
    k.solid(0,-5.168,w,.564,1.34);
  }else{
    box(0,.32,-5.171,w-.082,2.61,.61,tone(wood,.78),F.timber);
    face(0,.383,-4.858,w-.157,2.459,small?wood:TIMBER,F.shelves,small?0:1);
    for(let y=.411;y<2.79;y+=.518)box(0,y,-4.848,w-.087,.044,.081,small?aluminium:wood,F.enamel);
    k.solid(0,-5.171,w-.066,.65,2.946);
    if(label==='pizza'){
      box(0,.315,-4.608,2.12,2.158,.54,aluminium,F.enamel);
      for(const y of [.566,1.45]){
        box(0,y,-4.313,1.923,.714,.133,INK,F.enamel);
        box(0,y+.085,-4.233,1.751,.43,.031,sRGB(0xa15921),F.lamp,.387);
        box(0,y+.588,-4.182,1.589,.038,.068,STEEL,F.metal,.33);
      }
    }
  }
  if(!['salon','tailor'].includes(label)){
    for(const s of both)k.at(s*(w/2-.195),-2.331,-s*Math.PI/2,()=>{
      box(0,.311,0,4.989,2.383,.296,tone(wood,.65),F.timber);
      face(0,.351,.16,4.907,2.298,wood,F.shelves,small?0:1);
      k.solid(0,0,5.017,.323,2.693);
    });
  }
}

function counter(k,label,w){
  const {box,face,solid}=k;
  const colour=names[label];
  const sweet=label==='sweetShop',large=w>5;
  const cW=large?w-1.631:w-.663;
  if(label!=='salon'){
    box(0,floor,-.791,cW,.966,.718,colour,['printShop','photo','tailor'].includes(label)?F.timber:F.tile,.459);
    box(0,1.224,-.798,cW+.117,.081,.858,sweet?INK:aluminium,F.granite);
    solid(0,-.795,cW+.079,.813,1.312);
    if(sweet){
      face(0,floor+.116,-.418,cW-.119,.722,wood,F.shelves,1);
      for(const s of both)box(s*.564,.394,-.403,.022,.73,.03,aluminium,F.enamel);
      for(let j=0;j<12;j++){
        const c=[paleYellow,pea,red,paper][j%4];
        const u=(j-5.5)*.163;
        k.draw(c,F.enamel).post(u,-.661,.057,.063,1.309,1.528,6);
        k.draw(INK,F.enamel).post(u,-.661,.065,.069,1.528,1.551,6);
      }
    }else k.sign(label,0,floor+.222,-.421,cW*.847,large?.56:.473,false);
    if(label==='fruitStore'){
      fruit(k,-.175,-.694,1.312,.838);
      box(.872,1.323,-.712,.341,.142,.387,aluminium,F.enamel);
      box(.872,1.47,-.712,.426,.048,.373,STEEL,F.metal);
      face(.872,1.356,-.515,.221,.063,INK);
    }else if(label==='tailor'){
      for(let t=0;t<6;t++)box(.617,1.313+t*.072,-.735,.847+.051*Math.sin(t),.069,.511,[paper,pistachio,blue][t%3],F.plaster,.13);
      terminal(k,-.691,1.309,-.782);
    }else if(!sweet)terminal(k,large?-1.672:-.416,1.312,-.863,['printShop','photo'].includes(label));
  }
  if(label==='pizza'||label==='grocery'){
    // Floor coolers and the tall stack of blue crates seen beside the shutter.
    const x=w*.5-.586;
    box(x,.29,1.45,.885,2.25,.896,paper,F.enamel);
    face(x,.398,1.917,.81,1.801,aluminium,F.shelves,1);
    k.sign(label,x,2.229,1.921,.832,.236,true);solid(x,1.451,.899,.932,2.564);
    if(label==='pizza'){
      stack(k,x,3.187,.748,.168,13);
      box(0,2.918,-1.432,3.67,.713,.108,INK,F.enamel);
      k.sign('pizza',0,2.966,-1.368,3.545,.609,true);
      for(const s of both)box(s*1.421,3.441,-1.421,.043,.347,.042,STEEL,F.metal);
      k.at(-w*.5+.119,1.827,Math.PI/2,()=>{
        k.sign('marketLunch',0,1.173,.044,2.35,1.493);
        box(0,.348,.007,2.482,.806,.071,red,F.brick);
      });
      for(let j=0;j<7;j++){
        box(1.441,1.306+j*.045,-.824,.442,.044,.451,paper,F.timber);
        box(1.44,1.332+j*.045,-.594,.317,.018,.014,j%2?blue:red,F.enamel);
      }
      bench(k,-w*.5+1.255,2.61,floor,1.795,blue);
    }else{
      for(const s of both){
        const x=s*1.529;
        box(x,.291,1.408,1.336,1.411,.712,TIMBER,F.timber);
        face(x,.368,1.77,1.215,1.273,TIMBER,F.shelves,1);
        solid(x,1.409,1.34,.728,1.743);
      }
    }
  }else if(label==='photo'||label==='printShop'){
    box(1.126,.298,1.398,.724,1.127,.776,CEMENT,F.enamel);
    box(1.12,1.398,1.386,.733,.144,.742,INK,F.enamel);
    box(1.127,1.532,1.377,.674,.057,.679,paper,F.enamel);
    for(const h of [.427,.749,1.017])box(1.126,h,1.807,.663,.027,.039,INK,F.enamel);
    solid(1.116,1.42,.745,.819,1.591);
  }else if(label==='medical'||label==='sweetShop'){
    const x=-1.298;
    box(x,.286,1.412,.483,1.916,2.531,CEMENT,F.enamel);
    k.at(x+.249,1.419,Math.PI*.5,()=>face(0,.339,0,2.49,1.844,STEEL,F.shelves,1));
    solid(x,1.412,.512,2.559,2.244);
  }else if(label==='fruitStore'||label==='tailor')stack(k,-1.188,2.476,.63,.169,4);
}
const paleYellow=sRGB(0xf8cb65);

// Narrow-shop joinery. Dressing stays on the wall side of the shutter
// tracks, clear of the walkable route used for keyboard and touch.
function sideWalls(k,label,w){
  const {box,at}=k;
  for(const side of both)at(side*(w*.5-.021),1.17,-side*Math.PI/2,()=>{
    const tint=names[label];
    k.face(0,floor,.001,3.764,3.476,paper,F.plaster,.288);
    k.face(0,floor,.008,3.76,.727,tone(tint,1.29),F.tile,.373);
    box(0,floor+.718,.015,3.772,.056,.053,STEEL,F.metal,.123);
    box(0,floor,.013,3.764,.129,.046,STONE,F.granite);
    if(label==='pizza'||label==='grocery')return;
    if(label==='tailor'&&side===1){
      // Return tickets, bagged clothes and a rail of collected orders.
      box(0,2.657,.13,2.67,.087,.281,TIMBER,F.timber);
      for(let i=0;i<7;i++){
        const x=(i-3)*.331;
        const paint=[pistachio,peach,pea,blue][i%4];
        const h=1.153+.127*Math.sin(4*i);
        box(x,2.452,.145,.031,.193,.042,INK,F.enamel);
        box(x,2.495-h,.143,.303,h,.108,paint,F.plaster,.214);
        box(x,2.263,.203,.079,.139,.012,paper);
      }
    }else if(label==='salon'){
      box(0,1.237,.068,2.162,1.343,.123,wood,F.timber);
      k.face(0,1.287,.137,2.041,1.237,STEEL,F.panes,2,.196);
      box(0,1.165,.17,2.237,.097,.309,aluminium,F.enamel);
      k.downlight(0,2.636,.135,1.497,0);
    }else if((label==='photo'||label==='printShop')&&side===-1){
      box(0,1.087,.098,2.617,1.874,.209,TIMBER,F.timber);
      k.face(0,1.125,.208,2.574,1.794,wood,F.shelves,0);
      for(let i=0;i<5;i++)box(0,1.112+i*.365,.212,2.59,.036,.038,wood,F.timber);
      if(label==='photo')k.sign('campusPosters',-.771,1.499,.236,.739,1.028);
    }else if((label==='fruitStore'&&side===1)||(label==='medical'&&side===1)){
      for(let i=0;i<2;i++) {
        const y=1.113+.623*i;
        box(0,y,.101,2.127,.063,.26,wood,F.timber);
        if(label==='fruitStore')fruit(k,0,.165,y+.066,.678);
        else for(let j=0;j<9;j++){
          const c=j%3===0?paper:j%3===1?pistachio:peach;
          const x=(j-4)*.212,h=.281+.066*Math.sin(8.177*j);
          box(x,y+.071,.142,.193,h,.177,c,F.enamel);
          box(x,y+.148,.237,.173,.052,.013,coast,F.enamel);
        }
      }
    }else{
      box(.11,1.647,.036,.77,.647,.061,INK,F.enamel);
      k.sign(label==='sweetShop'?'sweetShop':'notice',.11,1.669,.071,.713,.595);
    }
    box(1.271,1.552,.037,.178,.125,.054,paper,F.enamel);
    for(const i of both)box(1.271+i*.034,1.578,.066,.033,.062,.014,aluminium,F.enamel);
  });
}
function publicBay(k,label,w){
  const {box,face}=k;
  if(label==='market'){
    box(0,.293,2.983,w,3.468,.287,paper,F.plaster,.762);
    k.solid(0,-1.42,w,9.323,3.749);
    for(const side of both){
      const x=side*.914;
      box(x,.288,3.131,.859,1.971,.116,STONE,F.plaster,.361);
      face(x,.308,3.204,.774,1.903,side<0?INK:CEMENT,F.plaster,.386);
      k.windowBay(x,2.426,3.135,1.317,.619,{barred:true,pattern:1,lit:.134,hood:0});
      screen(k,x,2.449,3.294,1.243,.563,aluminium,.079);
    }
    k.sign('notice',0,1.341,3.196,.781,.574);
    box(-.913,.928,3.213,.536,.174,.325,WHITE,F.enamel);
    box(-.917,.294,3.192,.063,.675,.063,aluminium,F.metal);
    return;
  }
  box(0,0,-1.614,w,3.756,8.731,peach,F.plaster,.318);
  k.solid(0,-1.62,w,8.742,3.748);
  k.windowBay(0,.293,2.746,w-.017,2.333,{pane:tone(sRGB(0x44687a),.638),pattern:2,lit:.854,hood:0});
  k.door(0,.294,2.876,1.54,2.213,STEEL,.898);
  plaques(k,0,2.519,3.008,w-.106,.347,'sbi',INK,true);
  k.downlight(0,3.659,3.381,1.21,.7,5.7);
}

export function shops(k){
  const {box,draw,at,sign}=k;
  for(const [i,n,label] of plan.stalls){
    const centre=centreOf(i,n),w=n*bay-.188;
    at(centre,0,0,()=>{
      const edge=-bay*n*.5;
      box(edge,.028,-1.458,.182,3.711,9.255,peach,F.plaster,.477);
      k.solid(edge,-1.454,.187,9.258,3.747);
      if(label==='market'||label==='atm')publicBay(k,label,w);
      else if(label!=='sbiStair'){
        const c=i%3===0?grey:i%3===1?sRGB(0x577577):sRGB(0x676451);
        box(0,2.807,3.11,w-.064,.781,.131,c,F.shutter);
        box(0,2.754,3.148,w-.056,.065,.144,INK,F.metal,.117);
        for(const d of both)box(d*(w/2-.051),floor,3.11,.078,2.839,.134,STEEL,F.metal,.261);
        if(['tailor','medical','photo'].includes(label)) {
          // A partially dropped shutter along one side of each open bay.
          box(w*.33,floor,3.114,w*.298,2.469,.125,c,F.shutter);
          box(w*.18,floor,3.117,.041,2.521,.13,STEEL,F.enamel);
          k.solid(w*.33,3.117,w*.298,.141,2.797);
        }
        back(k,label,w);counter(k,label,w);sideWalls(k,label,w);
        for(const z of [-2.351,1.412])k.downlight(0,3.678,z,1.156,z>0?.475:.358,5.582);
      }
      // These blue and white boards sit between the external columns.
      const signH=i===8?.893:i===7?.65:.766;
      const signZ=label==='pizza'?6.178:6.041;
      plaques(k,0,3.741-signH,signZ,w-.211,signH,label,STEEL,i===8||i===9||i===0);
      if(i===7||i===8||i===9)return;
      for(const side of both){
        draw(STEEL,F.metal,.17).tube([side*(w/2-.243),3.638,5.997],[side*(w/2-.243),3.744,5.663],.019,4);
      }
    });
  }
  for(let i=0;i<14;i++){
    const x=centreOf(i);
    if(i%3===0){
      draw(STEEL,F.metal,.2).post(x,4.57,.019,.019,3.108,3.756,5);
      draw(CEMENT,F.enamel).post(x,4.57,.124,.111,3.095,3.198,8);
      for(let j=0;j<3;j++)at(x,4.57,j*2*Math.PI/3+i,()=>box(.334,3.146,0,.543,.025,.091,CEMENT,F.enamel));
    }else k.downlight(x,3.689,4.717,1.187,i%2?.32:.16,5.179);
    // Thin arched service wires run from the shop lintel to the outer column.
    if(i%2===1){
      const p=t=>[x+bay*.5-.134*t,3.631-.339*Math.sin(Math.PI*t),3.179+2.784*t];
      for(let j=0;j<7;j++)draw(INK,F.metal,.24).tube(p(j/7),p((j+1)/7),.009,4);
    }
    if(i===0||i===1)sign('pizzaStrip',x+bay*.5,.392,6.243,.382,2.922);
    if(i===5||i===10)k.pot(x+bay*.42,5.627,floor,.293,1.281);
  }
  plaques(k,centreOf(4),3.719,6.492,3.481,.992,'printShop',INK);
  plaques(k,centreOf(5),3.724,6.501,3.176,.941,'medical',INK);
  for(const y of [3.491,3.526])draw(INK,F.metal,.111).tube([-23.48,y,3.255],[23.48,y,3.255],.009,4);
  // Scuffed lower course in front of the peeling cream shutter tracks.
  draw(CEMENT,F.tread).flat(rect(0,3.103,46.972,.111),floor+.011);
}
