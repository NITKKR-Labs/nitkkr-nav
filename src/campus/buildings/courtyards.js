// Visvesvaraya and Vivekananda Bhawans. The local origin is the named
// portico on each surveyed outline. Its positive v points toward the road.
// One shared material per kind, including the lettering on every wing.
import { raise } from './plain.js';
import { kit, rad, rect, INK, STEEL, WHITE, STONE, GLASS, sRGB, tone } from '../architecture/kit.js';
import { both, CEMENT, KOTA, GREEN, bench, drain, festival, plaques, roof, roofTank } from '../architecture/parts.js';
import { FINISH as F } from '../things/paint.js';

const chalk=sRGB(0xe6e4da), putty=sRGB(0xd5c9b8), walnut=sRGB(0x685246), red=sRGB(0xbb7363), cream=sRGB(0xd9c3a6);

// Split only the two crossed wall segments. The visible cut and the walker
// colliders use the same projection even on slightly skewed survey edges.
function passage(k, points, width, top=3.07) {
  return (ax,az,bx,bz,d)=>{
    const u=(bx-ax)/d, v=(bz-az)/d;
    for(const [x,z] of points) {
      const h=(x-ax)*u+(z-az)*v;
      if(h<width/2||h>d-width/2||Math.abs((x-ax)*v-(z-az)*u)>.19) continue;
      const lo=h-width/2,hi=h+width/2;
      for(const [a,b] of [[0,lo],[hi,d]])k.solid(ax+u*(a+b)/2,az+v*(a+b)/2,b-a,.282,6,-Math.atan2(v,u));
      return {lo,hi,top};
    }
  };
}

// Keep the small doors, laundry and internal shadows of the hostel shader.
// Give each long run real depth at the columns, lintels and parapets.
export function galleryFrame(b,openRail,{steppedFront=false}={}) {
  for(const loop of b.rings) {
    loop.forEach(([ax,az],i)=>{
      const [bx,bz]=loop[(i+1)%loop.length], length=Math.hypot(bx-ax,bz-az);
      if(length<9.2)return;
      const u=[(bx-ax)/length,(bz-az)/length], n=[u[1],-u[0]];
      const bay=b.bayOf(length), count=Math.round(length/bay);
      const stepped=steppedFront&&loop===b.rings[0]&&n[0]>.88;
      const paint=openRail?chalk:putty, depth=stepped?.868:openRail?.697:1.02;
      const away=(a,c,y,t,l,r,colour=paint)=>b.against([ax,az],u,n,a,c,y,t,l,r,colour);
      for(let m=1;m<count;m++) {
        const x=bay*m,w=openRail?.243:.111;
        const here=[ax+u[0]*x,az+u[1]*x];
        const low=b.settings.cutPoints?.some(([x,z])=>Math.hypot(x-here[0],z-here[1])<1.9)?3.311:.21;
        away(x-w,x+w,low,b.H+.141,.001,depth,paint);
        if(m%6===2)away(x-.049,x+.049,low,b.H+.539,depth-.006,depth+.087,sRGB(0x92918d));
      }
      for(let y=3.55;y<=b.H+.01;y+=b.S) {
        away(.021,length-.021,y-.219,y+.022,-.034,depth+.105);
        if(y>b.H-.1)continue;
        if(stepped){
          // White stepped balustrades and slim dark bars on the two
          // lawn-facing wings in the Kalpana Chawla hostel photograph.
          away(.042,length-.042,y-.048,y+.457,depth-.102,depth+.069);
          away(.109,length-.109,y+.631,y+.671,depth-.047,depth-.008,INK);
          const split=bay*.218;
          for(let j=0;j<count;j++){
            const centre=(j+.5)*bay;
            away(centre-split,centre+split,y+.396,y+.977,depth-.087,depth+.085);
            away(centre-split-.032,centre+split+.032,y+.96,y+1.026,depth-.106,depth+.107);
            for(const side of [-1,1]){
              const p=centre+side*bay*.323;
              away(p-.024,p+.024,y+.427,y+.911,depth-.063,depth-.018,INK);
            }
          }
        }
        if(!openRail)away(.111,length-.111,y+.01,y+.838,depth-.11,depth,putty);
        const rail=openRail?INK:chalk;
        away(.111,length-.111,y+.871,y+.922,depth-.084,depth+.015,rail);
        if(openRail)away(.112,length-.112,y+.369,y+.416,depth-.077,depth-.028,rail);
      }
    });
  }
  return b.build();
}

export function solarRack(k,x,y,z,n=5) {
  const dark=sRGB(0x344d69), w=n*1.093;
  k.at(x,z,0,()=>{
    for (const a of both){
      k.box(w*.41*a,y,0,.093,.476,3.213,STEEL,F.metal,.2);
      k.box(0,y+.374,1.438*a,w,.116,.093,STEEL,F.metal,.2);
    }
    for(let i=0;i<n;i++) {
      const px=i*1.093-w/2;
      k.draw(dark,F.enamel).quad([px,y+.87,1.86],[px+1.079,y+.87,1.86],[px+1.079,y+.326,-1.86],[px,y+.326,-1.86]);
      k.draw(STEEL,F.metal,.12).tube([px,y+.867,1.86],[px,y+.338,-1.86],.021,4);
    }
    for(const a of [-1,0,1]) k.box(0,y+.599+.267*a,a*1.856,w,.053,.041,STEEL);
  });
}

function services(k,x,y,z) {
  k.at(x,z,0,()=>{
    for(let j=-1;j<=1;j++)roofTank(k,1.489*j,y,0,.611);
    for(let i=0;i<2;i++)k.AC(-1.4+1.49*i,y+.217,1.177,1.136);
    k.draw(WHITE,F.metal,.15).tube([-2.35,y+.308,.77],[2.52,y+.308,.77],.062,5);
  });
}

function portico(k) {
  const {box,draw,at,face,sign,solid,post,pot,windowBay}=k;
  // High glazed stair axis. Open central doors continue through the lower
  // level to the grass quadrangle visible in the high drone pass.
  const top=21.921;
  for(const s of both) {
    box(s*4.423,0,2.596,5.659,3.597,5.363,putty,F.plaster,.24);
    solid(s*4.423,2.596,5.659,5.363,4.423);
    box(s*1.65,0,-2.079,.135,3.169,4.45,putty,F.plaster,.13);
    solid(s*1.65,-2.079,.135,4.448,3.257);
    windowBay(2.864*s,.284,5.277,2.454,2.684,{hood:0,pattern:2,lit:.61,colour:INK,pane:tone(GLASS,.38)});
    box(2.912*s,.254,5.487,.088,2.858,.101,INK,F.metal,.24);
    at(s*1.441,4.582,-s*Math.PI*.465,()=>{
      windowBay(0,.152,0,1.472,2.532,{hood:0,pattern:2,colour:INK,pane:tone(GLASS,.51)});
      draw(STEEL,F.enamel).post(.411,.197,.024,.024,.981,1.583,6);
    });
    box(s*5.144,.189,4.638,.297,2.915,1.403,walnut,F.timber);
    sign(s===1?'notice':'campusPosters',s*5.221,1.073,5.424,1.058,1.173);
    windowBay(s*2.039,.515,5.33,.737,1.396,{colour:INK,hood:0});
  }
  box(0,3.327,2.632,14.516,top-3.334,5.272,putty,F.plaster,.26);
  box(0,2.996,.522,3.319,.338,9.661,chalk,F.plaster,.13);
  box(0,2.709,5.312,3.211,.303,.141,INK,F.timber);
  roof(k,0,top-.21,2.492,14.418,5.418,putty,.593);
  box(0,4.418,5.532,8.892,14.982,.538,walnut,F.plaster,.22);
  face(0,4.613,5.818,8.174,14.389,sRGB(0x28626b),F.panes,2,.19);
  for(let j=-3;j<=3;j++)box(j*1.079,4.586,5.849,.033,14.422,.05,INK,F.metal,.27);
  for(let i=0;i<=12;i++)box(0,4.599+i*1.199,5.851,8.153,.036,.052,INK,F.metal,.27);
  for(const s of both)box(s*4.28,4.438,5.819,.443,14.862,.769,walnut,F.plaster,.21);
  box(0,18.969,5.889,8.953,.457,.683,walnut,F.plaster,.21);
  // Walnut fascia, recessed downlights and a bilingual blue board.
  box(0,3.747,10.209,11.588,.671,10.277,chalk,F.plaster,.286);
  roof(k,0,4.392,10.192,11.516,10.246,walnut,.112);
  box(0,3.688,15.34,11.724,.891,.271,walnut,F.timber);
  for(const s of both) {
    box(s*5.712,3.687,10.214,.238,.886,10.382,walnut,F.timber);
    const x=s*4.404;
    for(const z of [7.077,14.248]) {
      draw(WHITE,F.plaster,.171).post(x,z,.366,.343,.309,3.759,16);
      draw(CEMENT,F.metal,.28).post(x,z,.397,.395,.291,.564,16);
      post(x,z,.398,4.011);
    }
    at(5.839*s,12.472,Math.PI/2*s,()=>plaques(k,0,3.584,.072,3.054,1.116,'vivekanand',STEEL,true));
    for (const i of [0,1,2])pot(s*(3.879+.638*i),15.132,.309,.224,i*.26);
    for (const i of [0,1,2,3])pot(s*(2.997+.661*i),5.971,.31,.224,.47);
  }
  plaques(k,0,3.573,15.583,4.984,1.199,'vivekanandaHindi',STEEL,true);
  for(const x of [-3.755,-1.372,1.372,3.755])for(const z of [6.644,10.161,13.863]) {
    draw(INK,F.enamel).post(x,z,.172,.182,3.702,3.75,8);
    k.downlight(x,3.675,z,.179,x>0&&x<2?.618:0,7);
  }
  k.downlight(0,2.921,.33,1.42,.785,6.114);
  k.downlight(0,2.917,-3.661,1.17,.788,5.257);
  draw(KOTA,F.slab,.642).flat(rect(0,-.882,3.214,10.914),.063);
  box(0,0,10.056,11.821,.306,10.941,sRGB(0xbf9781),F.slab,-.571);
  solid(0,10.056,11.819,10.945,.307);
  k.steps(0,15.53,11.822,3,.102,.337,sRGB(0xbb8e76));
  // Fade to the same level within the doorway to the court.
  for(let i=0;i<3;i++){
    box(0,0,3.58+i*.422,3.205,.099*(i+1),.421,KOTA,F.tread);
    solid(0,3.58+i*.422,3.205,.422,.099*(i+1));
  }
  festival(k,0,4.593,5.976,8.245,14.473);
}

function innerGreen(k) {
  const {draw,box,at,pot}=k;
  // Mown rectangular panels, a hedge between them and worn diagonal
  // shortcuts from the corners. Keep a gap for a continuous walking route.
  const green=rect(-4.344,-33.359,26.846,49.607);
  draw(sRGB(0x647c3c),F.lawn,.75).flat(green,.023);
  draw(sRGB(0xb0a89d),F.paver).flat(rect(-4.337,-33.311,35.841,58.31),.038,[green]);
  for(const s of both){
    const x=-4.344+s*13.427;
    const z=-33.359+s*24.8;
    draw(red,F.paver).flat(rect(x+s*1.174,-33.359,.41,52.137),.046);
    draw(red,F.paver).flat(rect(-4.344,z+s*1.175,29.535,.41),.046);
    box(x,.003,-33.363,.176,.127,49.777,chalk,F.cement,.5);
    for(let i=0;i<8;i++){
      const p=-55+i*6.052;
      if(i%2===0)pot(x+s*.375,p,.038,.245,.46);
      else at(x+s*1.17,p,s*Math.PI/2,()=>bench(k,0,0,.035,1.945));
    }
    for(const w of both){
      const a=w>0?1:-1;
      const dx=a*8.903, dz=-6.149*s;
      const ox=-4.344-13.375*a;
      draw(sRGB(0x9e8662),F.slab,14.668).flat([[ox,z],[ox+dx,z+dz],[ox+dx+.677*a,z+dz+.557*s],[ox+.733*a,z]],.027);
    }
    box(-4.344+s*7.413,.045,-33.891,11.753,.653,1.071,GREEN,F.leaf,.04);
    k.solid(-4.344+s*7.413,-33.891,11.75,1.067,.63);
  }
  at(-4.335,-62.438,0,()=>{
    box(0,0,-.064,4.403,22.216,1.113,putty,F.plaster,.453);
    box(0,0,.613,2.339,18.739,.464,INK,F.plaster,.271);
    for(let i=0;i<6;i++)k.windowBay(0,.49+i*3.11,.848,1.879,2.579,{pattern:2,lit:.43,hood:0});
    roof(k,0,22.171,-1.148,4.701,4.371,putty,.352);
    k.solid(0,.547,4.38,1.097,6.133);
  });
}

export function vivekananda(field,entry) {
  const k=kit(field);
  const {at,box,draw,solid}=k;
  const targets=[];
  at(251.1,446.7,rad(155),()=>{
    k.pass(-1.36,-2.129,10.773,5.2);
    // The porch canopy is also mapped separately as A87. Clear all
    // perimeter midpoints, including those exactly on one of its edges.
    k.pass(0,13.46,12.45,6.43);
    targets.push(k.world(0,0),k.world(0,-4.208));
    portico(k);
    innerGreen(k);
    // A cream and red interlocking apron, patterned in wide stripes.
    draw(cream,F.paver).flat(rect(-2.631,10.739,66.177,21.507),.034);
    draw(cream,F.paver).flat(rect(0,27.554,9.787,12.141),.034);
    for (let i=-5;i<=4;i++)draw(red,F.paver).flat(rect(i*6.316+.053,10.724,.431,21.489),.043);
    for (const z of [5.82,12.136,18.452])draw(red,F.paver).flat(rect(-2.631,z,66.141,.421),.047);
    for(const s of both){
      const x=s*10.161;
      box(x,.035,16.351,2.477,.149,2.471,CEMENT,F.tread);
      box(x,.182,16.351,2.308,.039,2.309,sRGB(0x82603e),F.cement,.09);
      draw(red,F.paver).flat(rect(s*4.117,27.434,.945,12.177),.043);
      for (let i=0;i<3;i++){
        const x=s*(8.682+i*5.846);
        for(let j=0;j<3;j++)drain(k,x+.162*j,19.93,.994,j===2?walnut:STEEL);
        for(let j=0;j<5;j++)box(x+.157,3.392+j*3.1,1.079,.539,.156,.253,walnut,F.timber);
      }
      services(k,s*23.835,19.049,-7.044);
      services(k,s*23.836,19.049,-75.272);
      for (const z of [-19,-37,-54])at(-3.456+s*28.328,z,Math.PI/2,()=>solarRack(k,0,19.06,0,7));
      const wing=-3.463+s*34.61;
      box(wing,0,.088,4.338,19.83,.557,putty,F.plaster,.372);
      solid(wing,.17,4.334,.399,5.587);
      for(let i=0;i<6;i++)k.windowBay(wing,1+i*3.084,.493,1.149,1.983,{colour:chalk,lit:.21,hood:.189});
    }
    for(const x of [-19.12,16.191])festival(k,x,1.13,1.389,16.928,18.348);
  });
  const group=k.build();
  const core=raise(field,{...entry,tanks:false,roof:'flat',cutPoints:targets,passage:passage(k,targets,3.167)});
  group.add(galleryFrame(core,false));
  return group;
}

function reception(k) {
  const {box,draw,at,solid,windowBay,pot}=k;
  k.pass(0,-1.937,8.071,5.574);
  // Single-storey mess and its open portico. On the original unbroken
  // survey ring this little projection inherited all five residential floors.
  box(.582,.031,-15.162,19.791,3.472,21.351,chalk,F.plaster,.41);
  box(.54,.011,-4.501,19.804,.236,.177,KOTA,F.slab,-.512);
  roof(k,.571,3.472,-15.133,19.866,21.408,WHITE,.597);
  k.door(-.046,.088,-4.421,3.711,2.875,INK,.62);
  for(const x of [-7.486,-4.835,4.917,7.779])
    windowBay(x,.832,-4.482,1.98,1.692,{colour:STEEL,pane:GLASS,barred:true});
  for(const s of both) {
    const x=s*3.514;
    box(x,.015,-2.179,.317,3.197,4.616,WHITE,F.plaster,.212);
    solid(x,-2.172,.312,4.605,3.185);
    box(x,0,-2.194,.362,.192,4.649,CEMENT,F.cement,.398);
    at(.572+s*9.895,-15.161,s*Math.PI/2,()=>{
      for(let i=-2;i<=2;i++)windowBay(i*3.828,.971,.019,2.154,1.659,{hood:.359,barred:true});
    });
    for(let i=0;i<4;i++)pot(s*3.037,.404-1.011*i,.041,.216,.44);
  }
  solid(.585,-4.798,19.789,.537,4.109);
  box(0,3.088,-2.19,7.606,.882,4.962,WHITE,F.plaster,.224);
  roof(k,0,3.941,-2.206,7.614,4.947,WHITE,.133);
  plaques(k,0,2.893,.396,4.436,1.327,'visvesvaraya',STEEL,true);
  k.downlight(-.053,3.012,-1.628,1.427,.829,8.072);
  // Courtyard planting, black and white kerbs and cast parking slabs.
  draw(sRGB(0xb1afa4),F.slab,3.174).flat([[-12,-4.48],[27.95,-4.48],[27.95,12.291],[10.357,12.291],[6.734,18.491],[-11.99,18.491]],.044);
  draw(sRGB(0xb1afa4),F.slab,3.227).flat(rect(-30.925,-.914,37.936,6.914),.039);
  draw(KOTA,F.slab,1.223).flat(rect(28.907,7.242,2.476,10.337),.042);
  box(-7.238,.029,7.456,.189,.176,13.852,WHITE,F.blocks,.923);
  box(-9.271,.027,7.434,3.967,.128,13.874,sRGB(0x748347),F.leaf,.08);
  for (let i=0;i<12;i++){
    const x=-7.718-.417*(i%2), z=1.33+i*1.029;
    draw(sRGB(0x637c41),F.leaf,1.487).post(x,z,.193,.478,.109,.828+.099*(i%4),7);
  }
  for (const x of [16.319,21.651]){
    box(x,.043,-.41,3.033,.144,2.646,STONE,F.tread);
    box(x,.186,-.411,2.821,.041,2.424,sRGB(0x815d4b),F.cement,.4);
    bench(k,x,1.435,.036);
  }
  at(-9.746,-6.861,-Math.PI/2,()=>plaques(k,0,.813,.121,1.516,1.912,'notice',STEEL));
}

function badminton(k,x,z) {
  k.at(x,z,0,()=>{
    const {box,draw}=k;
    draw(sRGB(0x8d7361),F.slab,3.087).flat(rect(0,0,7.454,14.737),.051);
    draw(sRGB(0x795749),F.slab,2.971).flat(rect(0,0,6.129,13.416),.055);
    for(const s of both) {
      for(const u of [2.592,3.05])draw(WHITE,F.white).flat(rect(s*u,0,.047,13.421),.063);
      for(const v of [1.982,5.946,6.7])draw(WHITE,F.white).flat(rect(0,s*v,6.126,.048),.062);
      draw(WHITE,F.white).flat(rect(0,4.35*s,.043,4.754),.061);
      draw(STEEL,F.metal,.37).post(3.273*s,0,.039,.039,.03,1.599,6);
      k.post(3.273*s,0,.069,1.612);
    }
    k.face(0,.819,.01,6.553,.736,INK,F.net,.034);
    box(0,1.542,0,6.614,.045,.044,WHITE,F.tread);
    k.solid(0,0,6.504,.038,1.556);
  });
}

function quadrangle(k) {
  const {box,at,draw}=k;
  // The eastern court in the north pair has a lined hard surface and a
  // net. Its neighbour has a second panel of earth with small trees.
  badminton(k,47.787,8.741);
  badminton(k,-11.778,-68.113);
  draw(sRGB(0xb9b4aa),F.slab,1.759).flat(rect(33.348,8.652,8.993,3.479),.074);
  for(const s of both) {
    box(33.424,.006,8.652+s*1.669,7.498,3.181,.163,chalk,F.plaster,.236);
    k.solid(33.424,8.652+s*1.669,7.496,.151,3.183);
    at(33.434,8.652+s*1.57,s>0?Math.PI:0,()=>{
      k.sign(s===1?'campusPosters':'notice',0,.852,.039,.939,1.321);
    });
  }
  box(33.366,3.059,8.652,8.275,.219,3.469,WHITE,F.plaster,.476);
  k.downlight(33.481,2.97,8.651,1.362,.687,5.551);
  for(const s of both){
    draw(KOTA,F.slab,2.861).flat(rect(47.827,8.742+11.878*s,21.29,1.677),.043);
    draw(KOTA,F.slab,2.997).flat(rect(47.827+9.838*s,8.742,1.547,22.189),.041);
    at(47.72,8.789+s*10.275,s===1?Math.PI:0,()=>{
      bench(k,0,0,.032,2.271);
      bench(k,3.763,0,.032,2.271);
      k.pot(-1.781,0,.034,.27,.48);
    });
  }
  for(const p of [[42.447,19.254],[54.093,-1.553],[82.239,18.862],[82.068,-1.362]]){
    draw(CEMENT,F.cement,.315).post(p[0],p[1],.788,.78,.035,.149,12);
    draw(sRGB(0x7d5948)).post(p[0],p[1],.648,.642,.15,.16,12);
  }
}

// Each independent residential range has a different number of bays.
// Keep all seven surveyed court outlines and restore the low connecting
// roofs between them. The corners are the original B2 survey vertices.
export function visvesvaraya(field,entry) {
  const k=kit(field), ranges=[], targets=[];
  const p=entry.footprint, holes=entry.holes;
  if(p.length!==64 || holes?.length!==7)return raise(field,entry).build();
  k.at(106.8,510.8,rad(170.9),()=>{
    reception(k);
    quadrangle(k);
    k.pass(33.379,8.651,8.524,7.253);
    targets.push(k.world(29.769,8.652),k.world(37.029,8.652));
    ranges.push(
      {footprint:[k.world(29.81,-16.089),...p.slice(45),p[0]],holes:[holes[5],holes[6]]},
      {footprint:[...p.slice(10,35),k.world(41.116,-43.092)],holes:[holes[2],holes[3]]},
      {footprint:[...p.slice(35,44),k.world(58.302,-37.511)],holes:[holes[4]],levels:2,roof:'flat'},
    );
    for(const [x,z,w,d] of [[20.147,-10.952,19.507,5.047],[2.679,-34.459,3.346,17.294],[33.833,-29.61,6.898,27.069],[62.186,-26.843,7.563,21.499],[49.398,-49.689,17.344,4.757]]){
      k.box(x,.003,z,w,3.443,d,chalk,F.plaster,.386);
      roof(k,x,3.442,z,w,d,chalk,.211);
      k.solid(x,z,w,d,3.517);
      k.at(x,z+d/2,0,()=>{for(let u=-w/2+1.57;u<w/2-1.51;u+=3.214)k.windowBay(u,.892,.017,1.724,1.653,{barred:true});});
    }
    const h=15.95;
    for(const [x,z] of [[49.428,28.231],[81.717,28.232],[59.376,-10.724],[85.456,-10.724],[14.841,-87.431],[-8.227,-48.775],[21.641,-48.765],[-13.831,-87.277]]){
      solarRack(k,x,h,z,12);
    }
    for(const [x,z] of [[62.32,29.636],[32.467,-11.568],[91.456,29.929],[-19.382,-46.441],[33.738,-88.718],[6.822,-88.554]]){
      services(k,x,h,z);
    }
    // Ventilated jali stair ends, contrasted with the white galleries.
    for(const x of [30.805,61.459,99.275]){
      k.box(x,.13,35.484,4.621,16.637,2.268,chalk,F.plaster,.518);
      k.face(x,1.213,36.644,2.454,14.898,CEMENT,F.jali,.211);
      roof(k,x,16.719,33.872,4.761,5.642,chalk,.233);
    }
  });
  const group=k.build();
  for(const r of ranges) {
    const b=raise(field,{...entry,tanks:false,roof:'flat',...r,cutPoints:targets,passage:passage(k,targets,3.269)});
    group.add(galleryFrame(b,true));
  }
  return group;
}
