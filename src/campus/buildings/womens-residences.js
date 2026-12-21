// The three documented fronts use the institute photographs in
// Girls-Hostels-F.pdf. Placement and several elevations are inferred from
// the separate map. See research/architecture.md for the limits.
import { FINISH as F } from '../things/paint.js';
import { kit, ring, rect, rad, sRGB, tone, GLASS, INK, STONE, STEEL, WHITE } from '../architecture/kit.js';
import { bench, both, CEMENT, GREEN, KOTA, drain, festival, plaques, roof, roofTank } from '../architecture/parts.js';
import { galleryFrame, solarRack } from './courtyards.js';
import { raise } from './plain.js';

const white=sRGB(0xe5e2d9), brick=sRGB(0xb0614d), burnt=sRGB(0x994839);
const pink=sRGB(0xd29689), ivory=sRGB(0xefe6d6), panel=sRGB(0x42607b), gray=sRGB(0x778187);

// The skylights are milky, ribbed shells over the lower red terrace. Their
// spread and centre spacing come from the aerial, the ribs and low lamps
// from the GH4 walkthrough at 06:30.
function skylight(k) {
  const {draw}=k, ribs=24;
  const position=(i,j)=>{
    const a=i*Math.PI*2/ribs,t=j*Math.PI/12;
    return [2.622*Math.cos(a)*Math.cos(t),5.022+1.203*Math.sin(t),2.622*Math.sin(a)*Math.cos(t)];
  };
  for(let i=0;i<ribs;i++)for(let j=0;j<6;j++){
    const a=position(i,j),b=position(i+1,j),c=position(i+1,j+1),d=position(i,j+1);
    draw(tone(WHITE,.827+(i%3)*.052),F.skylight,.384).quad(a,b,c,d);
    if(!(i%2))draw(steelClad,F.enamel,.248).tube(a,d,.044,4);
    if(j===1||j===4)draw(steelClad,F.enamel,.327).tube(a,b,.027,4);
  }
  draw(WHITE,F.enamel).post(0,0,.222,.221,6.184,6.286,12);
}

function terrace(k,hole,x,z) {
  const {at,draw}=k;
  draw(sRGB(0x925042),F.masonry).prism(hole,.009,4.278,false);
  draw(sRGB(0xb36352),F.slab,-.416).flat(hole,4.282);
  for(const side of both)at(x+side*1.008,z-side*6.632,rad(82),()=>{
    draw(sRGB(0x974c41),F.plaster,.57).post(0,0,3.749,3.739,4.282,4.716,24);
    draw(CEMENT,F.granite).post(0,0,3.782,3.797,4.716,4.796,24);
    draw(sRGB(0x81584b),F.enamel).post(0,0,2.916,2.694,4.799,5.058,24);
    skylight(k);
    for(let i=0;i<8;i++)at(0,0,i*Math.PI/4,()=>k.box(0,4.285,3.201,.72,.518,.149,STONE,F.metal,.244));
  });
  at(x,z,rad(82),()=>{
    for(const d of both)for(let i=-3;i<=3;i++){
      const x=i*3.423, z=d*6.437;
      draw(STEEL,F.enamel).post(x,z,.139,.139,4.284,4.54,8);
      draw(WHITE,F.lamp,1.763).post(x,z,.12,.116,4.532,5.073,8);
      draw(WHITE,F.enamel).post(x,z,.138,.14,5.064,5.119,8);
      if(i%3===0)k.m.light([x,4.92,z],{colour:[.973,.896,.765],reach:5.1,power:.52,bare:false});
    }
  });
}

// A 2025 notice identifies tubular handrails beside this porch. The side,
// slope and spacing here are estimates. Keep the run out of the columns.
function sideRamp(k){
  const {solid,draw}=k;
  const a=7.026,b=11.178,centre=-2.548,deep=1.787;
  const left=centre-deep/2,right=centre+deep/2;
  const high=.27,low=.032;
  const top=x=>high+(low-high)*(x-a)/(b-a);
  solid((a+b)*.5,centre,b-a,deep,high).lowEnd=low;
  draw(CEMENT,F.kota,.6).quad([a,high,left],[a,high,right],[b,low,right],[b,low,left]);
  draw(chalkGrey,F.cement,.42).quad([a,0,right],[b,0,right],[b,low,right],[a,high,right]);
  draw(chalkGrey,F.cement,.42).quad([b,0,left],[a,0,left],[a,high,left],[b,low,left]);
  for(let j=0;j<14;j++){
    const x=a+.117+.296*j;
    draw(sRGB(0x6e706c),F.tread).quad([x,top(x)+.002,left],[x,top(x)+.002,right],
      [x+.024,top(x+.024)+.002,right],[x+.024,top(x+.024)+.002,left]);
  }
  for(const s of both){
    const z=centre+s*.822;
    solid((a+b)*.5,z,b-a,.069,high+.888);
    // Polished top rail, lower cross tubes and round base plates.
    for(const h of [.2,.424,.64,.894]){
      draw(steelClad,F.metal,.19).tube([a,high+h,z],[b,low+h,z],h>.86?.03:.014,8);
    }
    for(let i=0;i<5;i++){
      const x=a+.043+i*(b-a-.086)*.25,y=top(x);
      draw(steelClad,F.metal,.24).post(x,z,.026,.025,y,y+.899,8);
      draw(INK,F.metal,.29).post(x,z,.061,.059,y+.006,y+.026,8);
      draw(steelClad,F.metal,.2).post(x,z,.063,.05,y+.026,y+.041,8);
    }
  }
}

function colonnade(k) {
  const {box,at,draw,solid,windowBay}=k;
  // Main bay projects beyond the two accommodation wings. The tall
  // lower colonnade opens directly onto the circular lawn.
  k.pass(0,-3.942,12.091,12.201);
  box(0,0,-7.296,13.928,6.794,4.681,sRGB(0xa99f90),F.plaster,.311);
  solid(0,-7.264,13.847,4.673,6.813);
  k.door(0,.278,-4.903,3.852,2.729,INK,.522);
  for(const s of both){
    k.door(4.326*s,.278,-4.902,2.618,2.711,INK,.373);
    windowBay(s*3.38,3.981,-4.909,5.868,1.346,{colour:gray,pattern:1,lit:.163,hood:0});
    for (let j=0;j<2;j++) {
      const x=s*(2.061+j*4.126);
      draw(WHITE,F.plaster,.272).post(x,-.609,.351,.348,.262,6.761,16);
      draw(steelClad,F.metal,.427).post(x,-.609,.358,.353,.272,1.151,16);
      draw(KOTA,F.tread).post(x,-.609,.39,.394,.257,.351,14);
      k.post(x,-.609,.369,6.779);
      k.downlight(x,6.646,-2.738,.244,j===1?.641:0,8.199);
    }
    for(let j=0;j<3;j++)k.pot(s*(5.63-.676*j),.11,.264,.199,.438);
  }
  box(0,.017,-2.307,14.067,.252,5.413,CEMENT,F.kota,.661);
  for(const x of [-4.731,-1.159,1.159,4.731])for(const z of [-.758,-3.467]){
    at(x,z,Math.PI/4,()=>{
      box(0,.271,0,.916,.008,.916,INK,F.granite);
      box(0,.281,0,.621,.008,.621,white,F.granite);
      box(0,.291,0,.352,.008,.352,INK,F.tread);
    });
  }
  solid(0,-2.308,14.075,5.411,.273);
  k.steps(0,.403,14.131,3,.091,.348,CEMENT);
  box(0,6.719,-5.224,13.974,13.231,9.172,white,F.plaster,.328);
  for(let layer=0;layer<4;layer++){
    const y=6.725+3.348*layer;
    box(0,y,-.148,14.535,1.152,1.661,WHITE,F.plaster,.318);
    box(0,y+1.124,-.108,14.722,.11,1.714,CEMENT,F.tread);
    for(let i=-1;i<=1;i++)windowBay(i*4.411,y+1.286,-.611,3.876,1.848,{colour:INK,pattern:1,lit:layer===0?.17:.081,hood:.031});
    for(const s of both)for(let i=0;i<2;i++){
      const x=s*(2.212+i*4.39);
      draw(white,F.plaster,.173).post(x,.037,.242,.241,y+1.226,y+3.354,9);
    }
    k.downlight(.196,y+.91,.73,1.222,.28,5.714);
  }
  // Exposed coffers and the dark return beneath the gallery make the
  // bright round columns legible from the east-facing approach.
  for(const u of [-6.4,-2.15,2.15,6.4])
    box(u,6.463,-2.938,.197,.271,4.978,chalkGrey,F.tread);
  for(const v of [-4.717,-2.223,-.723])
    box(0,6.451,v,13.951,.283,.218,white,F.plaster,.247);
  k.sign('kalpana',0,6.779,.705,7.933,.854);
  k.sign('kalpanaHindi',0,10.142,.703,6.005,.871);
  roof(k,0,19.951,-4.592,14.672,10.486,WHITE,.931);
  roofTank(k,-3.965,20.157,-6.933,.593);
  roofTank(k,3.965,20.157,-6.933,.593);
  festival(k,0,7.961,1.035,14.328,12.336);
}

const steelClad=sRGB(0xbbc1be);
function forecourt(k) {
  const {at,draw,box}=k;
  const z=16.523;
  draw(sRGB(0x839450),F.lawn,.681).flat(ring(0,z,14.48,44),.032);
  draw(sRGB(0xbb6957),F.paver).flat(ring(0,z,16.721,44),.042,[ring(0,z,14.52,44)]);
  draw(sRGB(0xb96e5d),F.paver).flat(rect(0,35.111,4.175,5.487),.041);
  draw(CEMENT,F.slab,2.88).flat(rect(0,-1.749,54.837,6.222),.031);
  for(const s of both) {
    draw(sRGB(0xbcb7ab),F.slab,3.666).flat(rect(s*21.45,8.01,11.723,21.457),.034);
    at(s*15.726,z,-Math.PI/2*s,()=>bench(k,0,0,.044,2.287));
    for(let j=0;j<14;j++) {
      const a=(j+.182)*Math.PI/14, a2=a+.204;
      const x=s*16.793*Math.sin(a), u=s*16.793*Math.sin(a2);
      const y=z+16.793*Math.cos(a),v=z+16.793*Math.cos(a2);
      draw(white,F.tread).wall(x,y,u,v,.016,.137,.142);
    }
    for (const x of [9.14,16.683]){
      const z=s>0&&x===9.14?-.697:-1.842;
      k.pot(s*x,z,.037,.281,.84);
    }
    for(const a of [.743,2.328]){
      const x=s*16.874*Math.sin(a), t=z+16.874*Math.cos(a);
      draw(INK,F.enamel).post(x,t,.077,.059,.034,3.042,7);
      draw(INK,F.enamel).post(x,t,.239,.284,3.061,3.154,8);
      draw(white,F.lamp,1.831).post(x,t,.197,.232,2.969,3.065,8);
      k.post(x,t,.097,3.031);
      k.m.light([x,2.922,t],{colour:[1,.838,.578],reach:8.2,power:.783,head:.761});
    }
  }
  at(-24.458,-9.418,0,()=>{
    box(0,.024,.231,6.074,17.741,.774,sRGB(0xb49c92),F.masonry);
    box(0,17.643,.292,6.159,.195,.91,chalkGrey,F.tread);
    for (let j=0;j<5;j++) k.windowBay(0,1.579+j*3.187,.623,4.913,.839,{pattern:1,hood:0,colour:WHITE});
  });
}

const chalkGrey=sRGB(0xc5bfb1);
export function kalpana(field,entry) {
  const k=kit(field), f=entry.footprint;
  if(f.length!==28||entry.holes.length!==2)return raise(field,entry).build();
  terrace(k,entry.holes[0],-330.558,250.388);
  terrace(k,entry.holes[1],-291.898,255.921);
  const perimeter=[...f.slice(0,15)];
  k.at(-254.56,262.96,rad(82),()=>{
    // Recess the wall behind the colonnade instead of closing the front.
    perimeter.push(k.world(-5.56,-6.126),...f.slice(17));
    colonnade(k);
    forecourt(k);
    sideRamp(k);
    for(const z of [-74.021,-36.146]){
      for(const x of [-19.025,22.813])k.at(x,z,-Math.PI/2,()=>{
        solarRack(k,0,15.974,-1.471,12);
        solarRack(k,0,15.97,3.068,7);
      });
    }
    for(const x of [-20.38,22.432])for(const z of [-94.152,-12.039]){
      for(let i=0;i<3;i++)roofTank(k,x+.426,15.949,z+1.596*(i-1),.654);
      k.AC(x-1.929,16.216,z,1.319);
    }
    for (const z of [-96.51,-56.737,-15.672])for(let j=0;j<3;j++)solarRack(k,1.43,15.988,z-4.743+j*4.214,9);
    for(const s of both)for(let i=0;i<5;i++){
      const z=s<0?-9.642:-6.118;
      k.AC(s*(11.26+3.171*(i%2)),.753+i*3.097,z+1.031,.947);
      if(i%2===1)k.AC(s*(17.696+3.61*(i%3)),.494+i*3.099,z+.941,.903);
    }
    drain(k,19.551,16.528,-5.353,STEEL);
    drain(k,-19.617,16.528,-8.755,STEEL);
  });
  const block=raise(field,{...entry,footprint:perimeter,roof:'flat',tanks:false});
  const group=k.build();
  group.add(galleryFrame(block,true,{steppedFront:true}));
  return group;
}

function entranceGate(k,kind,z) {
  const {at,box,solid,draw}=k;
  const coral=kind===3?sRGB(0xc97975):burnt, finish=kind===3?F.plaster:F.brick;
  const steel=kind===2?sRGB(0x85929e):sRGB(0x2c303a);
  const run=kind===3?21.1:11.334;
  at(0,z,0,()=>{
    for(const s of both) {
      const x=s*(run/2+3.043);
      box(x,0,0,run,2.046,.322,coral,finish,.316);
      box(x,2.031,0,run+.135,.087,.441,tone(coral,.9),F.cement,.432);
      box(s*3.199,0,0,.516,2.433,.543,coral,finish,.294);
      box(s*3.199,2.409,0,.556,.131,.601,chalkGrey,F.tread);
      solid(x,0,run,.376,2.633);
      box(x,.087,.896,run,.381,.412,sRGB(0x619036),F.leaf,.297);
      for (let i=0;i<2;i++)box(x,2.221+i*.338,0,run,.033,.044,INK,F.enamel);
      for (let j=0;j<run/.612;j++)box(s*(3.061+j*.612),2.09,0,.039,.661,.044,INK,F.metal,.133);
      // Folding leaves parked against the inside of each pier.
      at(s*2.939,-1.379,s*(Math.PI*.394),()=>{
        box(0,.09,0,2.812,2.358,.099,steel,F.metal,.173);
        for(let i=0;i<9;i++)box(-1.364+i*.34,.126,.051,.028,2.266,.034,tone(steel,1.221),F.metal,.186);
        box(0,2.43,0,2.833,.068,.148,INK,F.metal,.211);
        box(0,2.851,0,2.839,.042,.096,INK,F.metal,.216);
        for(let i=0;i<14;i++)box(-1.324+i*.204,2.441,0,.021,.581,.041,INK,F.metal,.192);
        solid(0,0,2.812,.121,2.567);
      });
      const d=s*2.989;
      for(let n=0;n<9;n++){
        box(d,.044,-(n+.5)*z/9,.151,.176,z/9+.007,n%2?INK:WHITE,F.tread);
      }
    }
    if(kind===3) {
      for(const s of both) {
        box(s*3.673,.016,.213,2.685,2.497,.353,steel,F.tread);
        k.sign(s<0?'cauveryHindi':'cauvery',s*3.686,1.864,.405,2.617,.493,true);
      }
    } else plaques(k,-4.951,1.344,.374,3.244,.924,'bhagirathi',INK,true);
  });
}

// A low brick frontage encloses the deep pale gallery. Its story count
// follows the shared residence profile, including the earlier low wing.
function alaknandaFront(k,w,floors) {
  const {box,solid,draw,at}=k;
  const colour=sRGB(0xa24031), cream=sRGB(0xeadbc0), door=sRGB(0x657987);
  const n=11, span=w/n, total=.45+3.25*floors;
  box(0,.012,.114,w,total+.604,.244,cream,F.plaster,.327);
  box(0,.009,1.069,w,.147,2.257,KOTA,F.kota,.591);
  solid(0,1.037,w,2.197,.153);
  for(let i=0;i<=n;i++){
    const x=span*(i-n*.5), centre=x+span*.5;
    box(x,.081,1.694,.302,total-.021,.366,colour,F.brick);
    solid(x,1.694,.309,.369,total-.03);
    box(x,.151,1.941,.356,3.317,.209,cream,F.plaster,.437);
    box(x,.152,1.955,.368,.247,.239,CEMENT,F.granite);
    if(i===n)continue;
    for(let j=0;j<floors;j++){
      const y=.155+j*3.25;
      if(i===5&&j===0)continue;
      box(centre-.68,y,.266,1.108,2.345,.198,tone(door,.466),F.enamel);
      box(centre-.68,y+.035,.372,.978,2.234,.067,door,F.enamel);
      box(centre-.321,y+1.167,.423,.071,.164,.034,STEEL,F.enamel);
      k.windowBay(centre+.649,y+.837,.29,.893,1.364,{colour:door,pane:GLASS,barred:true,hood:.098,lit:.214});
      box(centre+.673,y+2.399,.321,1.108,.391,.106,cream,F.jali,.176);
      if(j>0) {
        box(centre,y,1.843,span-.069,.886,.196,colour,F.brick);
        box(centre,y+.864,1.833,span-.043,.087,.274,ivory,F.cement,.37);
      }
      if(i%3===2)k.downlight(centre,y+2.979,1.096,1.327,.228,5.018);
    }
    if(i%4===0)drain(k,x-.16,total-.34,1.922,gray);
  }
  for(let j=1;j<=floors;j++){
    const y=.155+j*3.25;
    box(0,y-.211,1.028,w+.224,.211,2.217,cream,F.plaster,.382);
    box(0,y-.224,2.059,w+.263,.295,.226,colour,F.brick);
  }
  box(0,total-.235,1.949,w+.087,.883,.211,colour,F.brick);
  box(0,total+.636,1.946,w+.161,.098,.283,CEMENT,F.plaster,.521);
  box(0,total+.087,1.109,w+.017,.144,1.999,STONE,F.roof,.528);
  k.door(0,.258,.273,3.305,2.641,door,.531);
  box(0,.141,1.354,3.798,.115,2.343,KOTA,F.kota,.611);
  solid(0,1.435,3.852,2.232,.262);
  k.steps(0,2.539,3.816,3,.087,.332,KOTA);
  box(0,3.008,1.699,5.274,.364,2.933,cream,F.plaster,.347);
  plaques(k,0,3.076,3.218,4.414,1.079,'alaknanda',colour,true);
  k.downlight(0,2.952,1.916,1.241,.665,6.26);
  for(const d of both){
    k.pot(d*2.513,2.447,.037,.26,.474);
    at(d*8.459,2.619,0,()=>bench(k,0,0,.038,1.971));
    // The mirrored tour shows a white rectangular Hindi gate plaque.
    const x=d*12.742;
    box(x,.011,6.493,19.432,1.664,.324,colour,F.brick);
    solid(x,6.499,19.464,.344,1.679);
    box(x,1.635,6.493,19.501,.107,.443,cream,F.cement,.718);
    box(d*3.174,.019,6.497,.438,2.174,.46,colour,F.brick);
    box(d*3.174,2.172,6.494,.569,.087,.569,cream,F.granite);
    box(x,.033,7.011,18.416,.596,.459,sRGB(0x658632),F.leaf,.244);
    for(let i=0;i<4;i++){
      const a=d*(6.671+i*4.758);
      box(a,0,6.499,.356,1.896,.463,colour,F.brick);
      box(a,1.879,6.499,.414,.068,.492,cream,F.tread);
    }
  }
  plaques(k,-4.931,.956,6.783,2.846,.531,'alaknandaHindi',WHITE,false);
  festival(k,0,3.776,2.338,w,total-3.271);
}

// The older institute photograph shows yellow paint. The later walk
// shows dusty-pink piers and white jali strips with a blue lower course.
// Its narrow lawns match the four gaps between the parallel wings of A5.
function cauveryGardens(k) {
  const {box,draw,at}=k;
  for(const d of both)for(const [a,b] of [[-18.485,-7.711],[-39.797,-27.202]]){
    const x=d<0?-15.225:16.871,w=d<0?27.181:25.213,z=(a+b)*.5;
    draw(sRGB(0x618348),F.lawn,.269).flat(rect(x,z,w,b-a),.041);
    for(const s of both) at(x,s<0?b:a,s<0?Math.PI:0,()=>{
      draw(CEMENT,F.slab,1.174).flat(rect(0,.769,w,1.381),.051);
      const n=8,span=w/n;
      for(let i=0;i<n;i++){
        const u=(i-(n-1)*.5)*span;
        box(u-span*.49,.021,.087,.263,10.525,.372,pink,F.plaster,.445);
        for(let j=0;j<3;j++){
          const y=j*3.25+.346;
          box(u,y,.082,span-.228,.682,.265,j===0?panel:ivory,F.plaster,.252);
          box(u,y+.667,.076,span-.227,2.286,.261,ivory,F.jali,.217);
          box(u,y+2.977,.163,span+.013,.237,.371,pink,F.plaster,.444);
        }
      }
    });
  }
}

function residentialFront(k,w,id,floors){
  if(id===1)return alaknandaFront(k,w,floors);
  const {draw,box,at,sign}=k;
  const paint=id===2?brick:sRGB(0xe4cab5);
  const S=3.25, total=floors*S+.45;
  const count=id===3?14:9;
  // The pale horizontal courses and deep piers are visible in both photos.
  box(0,.011,.144,w,total+.733,.317,paint,id===3?F.plaster:F.brick,.421);
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*w/count, along=-w/2+i*w/count;
    const lintel=Math.abs(along)<1.43?3.313:.023;
    box(along,lintel,.325,id===2?.425:.387,total+.771-lintel,.584,id===2?brick:pink,id===2?F.brick:F.plaster,.253);
    if(i%4===0)drain(k,along+.183,total+.54,.544,id===3?WHITE:STEEL);
    for(let j=0;j<floors;j++){
      const y=.461+j*S;
      if (j===0&&Math.abs(x)<2.41) continue;
      const isJali=(i%4===1||i%4===2)&&id===3;
      if(!isJali)k.windowBay(x,y+.53,.332,Math.min(w/count*.569,2.163),1.786,{colour:WHITE,pattern:1,lit:(i+3*j)%7===0?.443:.17,barred:id===3,hood:.247});
      else{
        box(x,y+.059,.424,1.731,2.873,.249,WHITE,F.jali,.212);
        box(x,y+.045,.436,1.832,.104,.287,CEMENT,F.tread);
        if(!j)box(x,y+.052,.574,1.719,.637,.114,panel,F.plaster,.244);
      }
      if(id===3&&!isJali&&j>0){
        box(x,y+.017,.573,3.631,.403,.638,WHITE,F.plaster,.397);
        for(const v of [.417,.683,.927])box(x,y+v,.819,3.479,.041,.041,WHITE,F.enamel);
        for(const d of both)box(x+1.677*d,y+.412,.819,.043,.542,.043,WHITE,F.enamel);
        box(x,y-.112,.566,3.687,.137,.741,pink,F.plaster,.354);
      }
      if(!isJali&&(i+j*9)%13===2)k.AC(x+.21,y-.193,.477,.9);
    }
  }
  for(let j=0;j<=floors;j++){
    box(0,j*S+.225,.273,w+.238,j===0?.227:.136,.544,id===2?burnt:WHITE,F.cement,.286);
  }
  k.door(0,.288,.31,3.221,2.647,id===3?steelClad:INK,.37);
  box(0,0,1.243,4.644,.272,1.981,KOTA,F.slab,-.626);
  k.solid(0,1.243,4.644,1.981,.272);
  k.steps(0,2.239,4.639,3,.091,.338,KOTA);
  box(0,2.991,1.468,5.173,.414,2.557,id===2?brick:WHITE,F.plaster,.326);
  for (const s of both) {
    draw(id===2?brick:WHITE,id===2?F.brick:F.plaster,.28).post(s*2.186,1.977,.141,.14,.267,3.191,9);
    k.post(s*2.186,1.977,.151,3.285);
    k.pot(1.936*s,2.065,.289,.216,.538);
    k.pot(s*3.016,1.321,.037,.23,.53);
  }
  if(id===3) {
    box(0,2.925,2.779,4.54,.669,.14,panel,F.metal,.16);
    for(const d of both)sign('cauveryCurtains',d*1.193,.57,.536,.656,1.812);
    sign('cauvery',0,2.984,2.881,4.393,.568,true);
  }
  k.downlight(0,2.91,1.492,1.566,.786,6.478);
  for (const s of both)at(7.437*s,1.408,0,()=>bench(k,0,0,.038,1.881));
  festival(k,0,3.437,.799,w,7.257);
}

function drive(k,z,w=19.316) {
  k.draw(sRGB(0xb6b6af),F.slab,2.424).flat(rect(0,z*.516,5.872,z*1.025),.039);
  k.draw(CEMENT,F.slab,2.478).flat(rect(0,2.153,w,4.31),.036);
  for(const s of both)k.box(s*4.524,.011,z*.569,2.31,.177,z*.43,GREEN,F.leaf,.35);
}

export function lowerResidences(field,entry){
  const k=kit(field);
  const id=entry.label==='A4'?1:entry.label==='A5'?3:2;
  const {at,box,draw}=k;
  const style=id===3?{colour:'#dfc0b4',trim:'#eee2d1',wall:'plaster'}:{};
  const core=raise(field,{...entry,...style,door:false,tanks:false,roof:'flat',storey:3.25});
  const [x,z,yaw,w]={
    A4:[-239.09,174.26,-6.18,46.02], A5:[-193.9,273.9,-98.74,57.852],
    A12:[-170.34,171.52,-96.9,32.022], A14:[-171.83,137.18,-98.33,26.998], A20:[-183.28,209.37,-98.454,27.166],
  }[entry.label];
  at(x,z,rad(yaw),()=>{
    residentialFront(k,w,id,entry.levels);
    if(id===3) {
      cauveryGardens(k);
      entranceGate(k,3,14.367);
      drive(k,19.97,34.765);
      // The three long dark strips and shorter solar arrays over the
      // connecting spine are distinguishable from the neighbouring roofs.
      for(const u of [-3.816,-22.767,-44.113]){
        for(const a of [-17.793,17.692])solarRack(k,a,10.278,u,16);
        solarRack(k,-2.098,10.281,u,6);
        roofTank(k,26.609,10.234,u,.672);
        roofTank(k,-26.342,10.234,u,.618);
      }
      for(const u of [-12.72,-33.79])at(1.502,u,-Math.PI/2,()=>solarRack(k,0,10.277,0,7));
      // Cycle shed against the inner boundary, with a ribbed sheet and
      // a low kick rail.
      box(-15.451,2.386,6.682,9.556,.133,3.127,sRGB(0x4d7c80),F.shutter);
      for(const x of [-19.886,-15.618,-11.086])for(const z of [5.206,7.949]) {
        draw(STEEL,F.metal,.318).post(x,z,.047,.047,.021,2.392,6);
        k.post(x,z,.057,2.37);
      }
      box(-15.457,.472,5.213,8.911,.049,.077,STEEL,F.enamel);
    } else if (id===1) {
      drive(k,6.22);
      roof(k,9.427,core.H+.013,-32.4,8.914,6.305,CEMENT,.333);
      for(const side of both)roofTank(k,9.431+side,core.H+.228,-32.409,.795);
      k.AC(-11.047,3.944,2.034,1.051);
    } else {
      if(entry.label==='A12'){
        entranceGate(k,2,12.257);
        drive(k,23.319);
      } else drive(k,7.448);
      const cx=entry.label==='A12'?-11.996:-10.493;
      for(let i=0;i<3;i++)roofTank(k,cx,10.222,-3.996-i*1.667,.644);
    }
  });
  if(id===2&&entry.holes[0])draw(sRGB(0x648345),F.lawn,.642).flat(entry.holes[0],.035);
  const group=k.build(); group.add(core.build());
  return group;
}
