import { shrub, shoots } from './shrubs.js';
import { coping } from './stonework.js';
// Early residence gates. The fold and paint of the five pairs of gates
// vary in the institute photographs. The approaches on the north side
// are estimated from the strips between hostel wings and mess buildings.
import { FINISH as F } from '../things/paint.js';
import { kit, rad, sRGB, WHITE, STEEL, INK, STONE, rect, tone } from './kit.js';
import { bench, both, CEMENT, drain, festival, plaques } from './parts.js';

const brick=sRGB(0x933729), brick2=sRGB(0xaf5c48), mortar=sRGB(0xbb9681);
const black=sRGB(0x252829), saffron=sRGB(0xc06436), green=sRGB(0x266341);
const grey=sRGB(0x9a978e), paint=sRGB(0xe8ddb9);
const stripe=sRGB(0x973529), leaf=sRGB(0x597036);

function ironwork(k,n,s) {
  const {box,draw,solid}=k;
  const w=2.317,h=n===6?1.917:n<3?1.716:2.119,centre=-s*w*.5;
  k.at(centre,0,0,()=>{
    if(n===3) {
      box(0,.083,0,w,h,.084,black,F.metal,.283);
      for(const a of both)box(a*.862,.083,.047,.069,h,.062,soot,F.enamel);
      box(0,1.136,.066,w,.052,.034,INK,F.enamel);
      box(0,.156,.062,w,.051,.034,black,F.enamel);
    } else {
      const tri=n<3;
      const bands=tri?[green,WHITE,saffron]:[black];
      for(let j=0;j<bands.length;j++) {
        const c=bands[j],y=.087+h*j/bands.length,e=h/bands.length;
        draw(c,F.net,tri?.065:.083).quad([-w/2,y,0],[w/2,y,0],[w/2,y+e,0],[-w/2,y+e,0]);
        for(const p of both)box(w*.485*p,y,0,.062,e,.077,c,F.enamel);
        box(0,y,0,w,.046,.088,c,F.enamel);
        box(0,y+e-.021,0,w,.052,.086,c,F.enamel);
        box(0,y,0,.063,e,.064,c,F.enamel);
      }
      if(tri)for(const a of both)for(let j=0;j<3;j++){
        const x=a*(.268+j*.337);
        for(let t=0;t<3;t++)box(x,.092+t*h/3,.017,.026,h/3,.031,bands[t],F.enamel);
      }
      if(n>=4) {
        box(0,1.117,.011,w,.055,.089,black,F.enamel);
        if(n!==6)for(const a of both)draw(black,F.enamel).tube([-w*.481*a,.126,.049],[w*.481*a,h+.075,.053],.029,5);
      }
    }
    box(-s*(w*.5-.139),.987,.086,.282,.109,.048,STEEL,F.metal,.23);
    draw(black,F.enamel).post(s*w*.488,.014,.063,.061,.056,h+.136,6);
    for(const y of [.291,h-.092]){
      box(s*.979,y-.039,.055,.355,.079,.018,soot,F.metal,.33);
      for(const p of [.85,1.066])box(s*p,y-.012,.068,.024,.024,.018,STEEL,F.metal,.25);
    }
    solid(0,0,w,.115,h+.096);
  });
}

const soot=sRGB(0x373737);
export function gate(k,n,turn) {
  const {box,at,solid,draw}=k;
  const c=n===4?brick2:n===5?sRGB(0xb5694c):n===2?sRGB(0x803b2d):brick;
  for(const s of both){
    const H=n===6?2.053:n<3?1.946:2.454, top=n===6?1.47:n<3?1.662:2.063;
    const x=s*2.727, w=n===6?1.067:n===5?.862:.673;
    box(x,.016,0,w,H,.679,c,F.brick);
    coping(k,x,H,0,w+.107,.083,.746,tone(c,.847));
    box(x,.019,0,w+.041,.224,.719,tone(c,.593),F.brick);
    solid(x,0,w+.041,.718,H+.083);
    if(n===3) {
      draw(black,F.enamel).post(x,0,.046,.041,H+.071,H+.419,7);
      draw(WHITE,F.lamp,1.86).post(x,0,.114,.307,H+.398,H+.498,11,false);
      draw(WHITE,F.lamp,1.86).post(x,0,.307,.195,H+.497,H+.613,11);
      draw(black,F.enamel).post(x,0,.236,.055,H+.606,H+.642,11);
      k.m.light([x,H+.499,.037],{power:.431,reach:6.099,colour:[1,.91,.708],head:1.109});
      box(x,.019,1.486,.43,.416,2.334,WHITE,F.plaster,.578);
      solid(x,1.483,.42,2.318,.431);
    }
    if(n===6)plaques(k,x,1.393,.381,.809,.441,s<0?'fanibhushanPanel':'hostelSix',WHITE);
    if(n===5)plaques(k,x,1.388,.426,.75,.396,s<0?'eklavyaName':'hostelFive',WHITE);
    if(n===3&&s>0)plaques(k,x,1.091,.46,.692,.487,'hostelThree',WHITE);
    if(n===3&&s<0)plaques(k,x,1.408,.451,.694,.452,'notice',STEEL);
    const signWall=n===5&&s<0;
    const length=n===6?1.526:n===4?2.786:n===1?4.824:n===5?5.738:6.586;
    const u=s*(2.739+length*.5);
    box(u,.036,-.065,length,top,.369,signWall?sRGB(0xb57950):c,F.brick);
    // Individual lengths of stone settle at subtly different heights.
    const pieces=Math.ceil(length/1.21);
    for(let i=0;i<pieces;i++) {
      const at=u+(i-(pieces-1)/2)*(length+.028)/pieces;
      coping(k,at,top+.038,-.056,(length+.028)/pieces-.004,.079+.004*Math.sin(i*3.8),.433,
        n===5?mortar:tone(c,.838+.067*Math.cos(i*2.5)),F.tread,.013);
    }
    solid(u,-.066,length,.403,top+.119);
    if(n===5&&s>0)box(6.194,.028,.742,4.157,.899,1.164,leaf,F.leaf,.376);
    if(n===4&&s>0)k.pot(3.702,1.102,.04,.329,.194);
    // Pintle, two strap plates and the projecting heads of the bolts.
    for(const height of [.29,H-.31]) {
      box(s*2.425,height-.126,-.156,.121,.253,.222,soot,F.metal,.31);
      draw(black,F.metal,.24).post(s*2.362,-.156,.059,.059,height-.078,height+.083,9);
      draw(STEEL,F.metal,.36).post(s*2.362,-.156,.034,.033,height+.083,height+.125,7);
    }
    at(s*2.362,-.156,-s*(n===6&&s<0?1.497:turn),()=>ironwork(k,n,s));
  }
  at(n===5?-4.71:-4.119,n<3?1.64:1.168,n===5?.044:.098,()=>{
    const w=n===3?2.262:n===4?2.312:n===1?2.136:2.434;
    const y=n===5?.911:n===4?1.382:n===2?1.472:1.293,h=n===5?1.168:1.087;
    plaques(k,0,y,0,w,h,'hostel'+n,n===5?WHITE:STEEL,true);
    for(const s of both) {
      draw(n===2||n===3?WHITE:INK,F.metal,.332).post(s*w*.431,0,.03,.027,.02,y+.006,6);
      draw(STONE,F.cement,.532).post(s*w*.431,0,.095,.083,.005,.121,9);
      for(const t of both){
        const sx=s*(w/2-.054),sy=y+h/2+t*(h/2-.055);
        box(sx,sy-.022,.075,.044,.044,.008,soot,F.metal,.16);
        box(sx,sy-.014,.084,.028,.028,.012,STEEL,F.metal,.23);
      }
      k.post(s*w*.431,0,.045,y+.657);
    }
  });
  if(n===4||n===5) {
    draw(black,F.metal,.21).post(-3.104,-.426,.035,.027,.014,3.331,6);
    box(-3.111,3.044,-.397,.283,.371,.137,INK,F.enamel);
    k.face(-3.111,3.079,-.314,.22,.296,WHITE,F.lamp,1.44);
  }
}

// RrAtCIjcmOg 01:02 and nG51rQaz048 00:53. The red pots sit on
// narrow iron shelves at Bhishma and directly in the soil at Chakradhar.
function gardenDrive(k,s,half,depth,raised) {
  const x=s*(half+.773);
  const length=depth-11.13;
  if(raised){
    k.at(x,-3.04-length/2,Math.PI*.5,()=>{
      const n=Math.ceil(length/2.47),w=length/n;
      for(const [j,c] of [green,WHITE,saffron].entries()){
        k.face(0,.119+j*.312,0,length,.312,c,F.net,-.076);
        k.box(0,.115+j*.312,0,length,.034,.046,c,F.enamel);
      }
      k.box(0,1.052,0,length,.043,.057,saffron,F.enamel);
      for(let i=0;i<=n;i++){
        const u=-length/2+i*w;
        k.box(u,.034,0,.047,1.032,.06,black,F.enamel);
        if(i<n)for(const side of both) k.draw(WHITE,F.enamel).tube(
          [u,.59+side*.427,0],[u+w,.59-side*.427,0],.012,4);
      }
      k.solid(0,0,length,.088,1.09);
    });
  }
  for(let i=0;i<length/.981;i++){
    const z=-3.33-i*.981,px=s*(half+.414);
    if(raised) {
      k.box(px,.24,z,.442,.038,.387,INK,F.metal,.355);
      k.box(px+s*.199,.179,z,.414,.061,.061,INK,F.metal,.227);
    }
    k.pot(px,z,raised?.275:.021,.193+(i%3)*.005,.163);
  }
  if(!raised) {
    for(let i=0;i<length/5.721;i++){
      shrub(k.m,x+s*.889,-4.469-i*5.721,.074,.56,.964,leaf,.079,38);
    }
    if(s<0) {
      // Bridge the small channel at the board with a concrete cover.
      k.box(-5.881,.015,.615,5.229,.052,.471,soot,F.cement,.728);
      for(const t of both)k.box(-5.881,.018,.615+t*.28,5.229,.141,.094,STONE,F.cement,.528);
      coping(k,-4.16,.154,.635,2.706,.087,.694,STONE);
    }
  }
}

function yard(k,n,entry) {
  const {depth}=entry,{draw,box}=k;
  const drive=entry.drive+(n<4?.724:0);
  const pave=n>3;
  const c=n===5?sRGB(0xd8bd9c):n===4?sRGB(0xc2bfbb):grey;
  const width=n===4?5.924:n===2?3.86:5.163, half=width*.5;
  draw(c,pave?F.paver:F.asphalt,-drive,-half).flat([[-half,-depth-.824],[half,-depth-.824],
    [half,drive*.713],[half+.763,drive],[-half-.763,drive],[-half,drive*.713]],.033);
  draw(sRGB(0xb8a593),F.slab,1.838).flat(rect(.389,-depth+3.291,12.339,7.243),.028);
  if(pave) {
    for(let i=0;i<3;i++)draw(sRGB(0xb46856),F.paver).flat(rect(0,drive*(.221+i*.317),width,.271),.046);
    draw(tone(c,.853),F.paver).flat(rect(-3.861,3.494,2.313,6.667),.043);
  }
  for(const s of both) {
    if(!pave)draw(WHITE,F.footpath).flat(rect(s*(half-.102),-depth/2+.881,.075,depth+1.713),.048);
    const length=depth-9.024;
    const pieces=Math.floor(length/.691);
    for(let j=0;j<pieces;j++) {
      box(s*half,.024,-2.913-(j+.5)*length/pieces,.135,.158,length/pieces+.002,
        j%2?WHITE:n===4||n===2?black:stripe,F.tread);
    }
    for(const z of [5.533,12.984,20.422,27.88,35.342,42.886]) {
      if(z>depth-9.211)break;
      if(n!==5&&n!==2&&n!==3)k.pot(s*(half+.431),-z,.043,.277,.493);
      if(n!==2&&n!==3&&z<depth-13.562){
        box(s*(half+1.224),.039,-z,1.246,.559,5.836,leaf,F.leaf,.312);
        shoots(k.m,s*(half+1.224),-z,.598,1.246,5.836,leaf);
      }
    }
    if(n===2||n===3) gardenDrive(k,s,half,depth,n===2);
    if(n===4||n===1){
      draw(sRGB(0x634a2b)).post(s*5.994,1.035,.082,.057,.013,.49,7);
      shrub(k.m,s*5.994,1.035,.101,.781,1.351,sRGB(0x6e8a3e),.24,493);
    }
    if(depth>43&&n!==2&&n!==3)k.at(s*(half+2.278),-26.784,-s*Math.PI/2,()=>bench(k,0,0,.035,1.918));
  }
}

function entrance(k,n,d) {
  const {box,draw,solid}=k;
  const boxed=n===1||n===3;
  k.at(0,-d,-rad(n===1?14.4:n===2?13.811:15.126),()=>{
    box(0,.031,.141,5.223,3.078,2.101,brick,F.brick);
    solid(0,.064,5.224,2.314,3.044);
    k.door(.051,.153,1.196,2.945,2.514,n===5?STEEL:paint);
    box(0,3.048,1.006,6.582,.271,4.924,paint,F.plaster,.442);
    box(0,3.317,1.006,6.599,.146,4.936,brick,F.brick);
    box(0,2.653,1.162,3.122,.393,.159,paint,F.jali,.217);
    box(0,.034,2.334,5.437,.137,2.476,CEMENT,F.slab,-.776);
    solid(0,2.336,5.427,2.482,.171);
    coping(k,0,.023,3.737,5.508,.056,.381,STONE,F.granite);
    k.downlight(0,2.928,2.307,1.294,.745,6.143);
    for(const s of both) {
      if(boxed) {
        draw(WHITE,F.plaster,.457).post(s*2.331,2.976,.166,.166,.142,3.093,10);
        draw(STONE,F.granite).post(s*2.331,2.976,.212,.212,.134,.369,10);
        k.post(s*2.331,2.976,.184,3.055);
      } else {
        box(s*2.311,.154,2.937,.387,2.928,.415,brick,F.brick);
        solid(s*2.311,2.937,.438,.438,3.068);
      }
      box(s*1.99,.192,1.223,.689,1.806,.124,STEEL,F.enamel);
      k.sign(s<0?'notice':'campusPosters',s*1.993,1.154,1.315,.647,s<0?.474:.873);
      k.pot(s*1.89,1.858,.175,.243,.638);
    }
    festival(k,0,3.262,3.544,6.311,1.478);
  });
}

export function hostelGate(field,entry) {
  const k=kit(field);
  const n=entry.number;
  yard(k,n,entry);
  gate(k,n,[0,1.162,1.011,1.331,.979,1.176][n]);
  entrance(k,n,entry.depth);
  return k.asThing();
}
