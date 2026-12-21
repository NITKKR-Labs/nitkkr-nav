// B7. The round roof void matches the L-3 film at 00:04. Through-route
// and galleries are a reconstruction, not a surveyed room plan. See
// research/architecture.md and research/walkthroughs.md.
import { FINISH as F } from '../things/paint.js';
import { kit, rad, rect, ring, WHITE, STEEL, STONE, INK, sRGB, tone } from '../architecture/kit.js';
import { both, drain, plaques, roofTank, CEMENT, KOTA } from '../architecture/parts.js';
import { walls } from '../architecture/mapped-walls.js';

const ox=-133.82, oz=-24.49, angle=-rad(8.765);
const brick=sRGB(0x923a2e), pillar=sRGB(0xb54c53), cream=sRGB(0xe6d6b9);
const stiles=sRGB(0x4e5350), grey=sRGB(0x94a5a8), navy=sRGB(0x163d68);
const apron=sRGB(0xa8a38f), dark=sRGB(0x555758);
const roof=7.884, floor=4.019;
const edgeOpenings=new Map([[11,-.213],[1,2.181]]);
const end=39.445, west=-8.529;

function blockWindows(k,w,i,y) {
  const {box,windowBay}=k;
  box(0,y,-.136,w+.089,3.927,.272,brick,F.brick,.51);
  box(0,y+.027,-.034,w+.07,.397,.18,stiles,F.granite);
  if(w<2.)return;
  const n=Math.max(1,Math.round(w/3.662)), span=w/n;
  for(let j=0;j<n;j++) {
    const x=span*(j+.5)-w*.5;
    const pane=i===24?2.726:2.318, ww=Math.min(span*.788,pane);
    windowBay(x,y+.943,.012,ww,1.982,{colour:cream,hood:.515,lit:.32});
    if(i===24 || i===1) {
      box(x+span*.45,y-.013,.112,.268,3.977,.74,brick,F.brick);
      box(x+span*.45,y+3.96,.141,.347,.063,.815,cream,F.plaster,.36);
    }
    if ((i===24 || i===2 || i===11 || i===14 || i===9) && j%4===1) {
      k.AC(x+.183,y+.267,.095,.914);
    }
  }
  if(!y&&w>=14.3)drain(k,w*.5-.29,roof,.066,stiles);
}

function shell(k,entry) {
  const {box,at,solid}=k;
  walls(k,entry,roof,cream,(w,i)=>{
    const opening=edgeOpenings.get(i);
    if(opening!==undefined){
      for(const s of both) {
        const outer=w*s*.5,inner=opening+s*1.946;
        const width=Math.abs(outer-inner), c=(outer+inner)*.5;
        at(c,0,0,()=>blockWindows(k,width,i,0));
        solid(c,-.077,width,.342,6);
      }
      box(opening,3.322,-.021,4.21,.549,.316,cream,F.plaster,.68);
    } else blockWindows(k,w,i,0);
    box(0,3.812,.041,w+.14,.217,.37,cream,F.plaster,.54);
    box(0,4.015,.063,w+.175,.059,.372,stiles,F.cement,.68);
    blockWindows(k,w,i,floor);
    if(i===24){
      // CCN forms the long northern face against the tree-lined lane.
      at(-.903,.068,0,()=>{
        box(0,.087,.21,4.776,3.506,.37,cream,F.plaster,.364);
        k.door(0,.105,.419,3.697,2.967,WHITE,.74);
        box(0,3.504,1.841,7.691,.286,3.897,WHITE,F.plaster,.716);
        plaques(k,0,3.59,3.899,7.268,.841,'ccnEntrance',navy,true);
        for(const s of both){
          const x=s*3.07;
          box(x,0,3.042,.411,3.528,.47,brick,F.brick);
          solid(x,3.042,.421,.47,3.52);
          box(x,.018,3.042,.55,.29,.573,CEMENT,F.cement,.65);
          k.pot(s*2.216,1.138,.12,.288,.147);
        }
        box(0,.019,2.01,7.283,.081,4.244,CEMENT,F.slab,-.73);
        solid(0,2.01,7.287,4.242,.1);
        k.downlight(0,3.44,2.171,1.45,.51,6.624);
        k.draw(apron,F.slab,1.932).flat(rect(0,9.421,6.413,12.886),.041);
      });
    }
  });
}

function slabBench(k) {
  const {box}=k;
  for(const s of both) {
    box(s*.827,.056,0,.148,.309,.374,CEMENT,F.cement,.54);
    box(s*.827,.058,0,.267,.075,.428,STONE,F.granite);
  }
  box(0,.362,0,2.229,.117,.517,WHITE,F.cement,.252);
  box(0,.481,0,2.211,.018,.499,CEMENT,F.granite);
  k.solid(0,0,2.23,.52,.499);
  for(const i of [-1,0,1])k.seat(i*.718,.499,-.032,0);
}

function court(k) {
  const {box,draw,at,solid}=k;
  // A full-width ground-floor gallery opens to a sky-lit atrium. The
  // original 16-point hole is left clear all the way through the roof.
  const radius=4.491, gallery=rect(-.321,.183,16.412,14.796);
  const aperture=ring(0,0,radius,48);
  draw(grey,F.kota,.674).flat(gallery,.054);
  draw(tone(brick,1.41),F.slab,-.284).flat(ring(0,0,radius+.15,48),.064);
  draw(tone(brick,.832),F.tread).flat(ring(0,0,4.411,48),.069,[ring(0,0,4.198,48)]);
  for(const y of [3.669,7.652])draw(WHITE,F.plaster,.314).flat(gallery,y,[aperture]);
  draw(KOTA,F.slab,-.663).flat(gallery,floor,[aperture]);
  draw(cream,F.plaster,.88).prism(aperture,3.382,4.079,false);
  draw(cream,F.cement,.741).prism(aperture,7.441,8.361,false);
  draw(cream,F.plaster,.629).prism(ring(0,0,4.819,48),8.12,8.356,false);
  draw(STONE,F.cement,.71).prism(ring(0,0,4.442,48),3.342,3.407,false);
  for(const y of [3.399,4.079,7.449,8.363]){
    draw(y>8?STONE:cream,F.granite).flat(ring(0,0,4.823,48),y,[ring(0,0,4.442,48)]);
  }
  const handrail=ring(0,0,4.586,32);
  for(const [i,[x,z]] of handrail.entries()){
    const [u,v]=handrail[(i+1)%handrail.length];
    draw(stiles,F.metal,.247).post(x,z,.02,.02,4.052,4.932,5);
    for(const y of [4.31,4.598,4.916])draw(stiles,F.metal,.428).tube([x,y,z],[u,y,v],y>4.87?.041:.016,5);
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4;
    // Keep the central axis clear of piers and seats in both directions.
    const x=Math.cos(a)*4.559,z=Math.sin(a)*4.559;
    draw(pillar,F.plaster,.316).post(x,z,.197,.197,.049,7.69,14);
    draw(dark,F.granite).post(x,z,.219,.219,.053,.227,14);
    for(const h of [3.263,7.366])draw(tone(pillar,.87),F.plaster,.629).post(x,z,.205,.263,h,h+.132,14);
    k.post(x,z,.211,7.67);
    if (i%4!==0) {
      const t=(i-2)*Math.PI/4;
      at(Math.sin(t)*4.069,Math.cos(t)*4.069,t,()=>slabBench(k));
    }
    const sx=5.836*Math.cos(a),sz=5.836*Math.sin(a);
    at(sx,sz,Math.PI/2-a,()=>{
      box(0,3.563,0,1.437,.106,.183,stiles,F.enamel);
      k.downlight(0,3.501,0,1.398,.363,5.28,[.847,.94,1]);
    });
  }
  // Deep red walls behind the fretwork, timber doors and a dark kickplate.
  for(const s of both)at(-.274,s>0?-7.046:7.332,s>0?0:Math.PI,()=>{
    const w=16.128;
    box(0,0,-.056,w,7.753,.194,brick,F.brick);
    solid(0,-.024,w,.21,6);
    for(const y of [0,floor]){
      box(0,y+.044,.073,w,.198,.142,stiles,F.granite);
      box(0,y+3.319,.118,w,.337,.336,cream,F.plaster,.78);
      for(const x of [-5.661,0,5.661]){
        if(!y&&x===0){
          k.door(0,.058,.076,2.557,2.729,sRGB(0x74422a),.239);
          plaques(k,0,2.804,.213,1.064,.392,s>0?'lectureDoor':'lBlock',INK,true);
          for(const t of both){
            box(t*1.394,.037,.097,.186,3.26,.237,cream,F.plaster,.552);
            k.pot(t*1.902,.464,.049,.226,.292);
          }
        } else {
          k.windowBay(x,y+.797,.089,3.716,2.307,{pane:sRGB(0x305051),colour:stiles,lit:.153,hood:.25});
          for(let i=-3;i<=3;i++)box(x+i*.486,y+.865,.253,.038,2.153,.067,stiles,F.enamel);
          for(let i=0;i<4;i++)box(x,y+1.064+i*.539,.261,3.58,.034,.066,stiles,F.enamel);
        }
      }
    }
  });
  for(const [x,s] of [[west,1],[7.823,-1]])at(x,0,s*Math.PI*.5,()=>{
    for(const side of both) {
      const w=side*s>0?5.103:5.461;
      const a=side*(1.962+w*.5);
      box(a,0,.056,w,7.72,.181,brick,F.brick);
      solid(a,.03,w,.21,5.598);
      for(const y of [0,floor]) {
        k.windowBay(a,y+.912,.164,3.143,1.998,{lit:.14,colour:stiles,barred:false,hood:.138});
        box(a,y+.079,.182,w,.189,.123,stiles,F.granite);
      }
    }
    box(0,3.232,.054,4.292,4.512,.252,cream,F.plaster,.712);
    k.windowBay(0,4.971,.161,3.229,2.118,{colour:stiles,lit:.41});
    plaques(k,0,2.791,.194,3.737,.591,'lBlock',INK,true);
  });
}

// The ECE banner shows a row of black waiting seats under a glass notice
// case and a dark L BLOCK board over white leaves. The leaves stand open.
function waiting(k,x,z) {
  k.at(x,z,0,()=>{
    const {box}=k;
    for(const t of both) {
      box(t*1.221,.052,.007,.082,.394,.399,stiles,F.enamel);
      box(t*1.221,.051,.005,.268,.055,.529,STEEL,F.enamel);
    }
    box(0,.359,-.02,3.143,.109,.157,STEEL,F.metal,.23);
    for(let i=0;i<5;i++){
      const x=(i-2)*.602;
      box(x,.404,.036,.521,.082,.428,INK,F.enamel);
      k.seat(x,.486,.069);
      box(x,.471,-.151,.515,.467,.072,INK,F.enamel);
      box(x,.474,-.196,.262,.414,.039,stiles,F.metal);
      box(x,.536,-.107,.433,.338,.055,tone(INK,.632),F.tread);
    }
    k.solid(0,.016,3.12,.47,.944);
    plaques(k,0,1.211,-.207,2.742,1.371,'facultyNotices',navy,false);
  });
}
function passage(k) {
  const {box,draw,solid,at}=k;
  const from=7.71,w=end-from,x=(end+from)/2;
  draw(grey,F.kota,.674).flat(rect(x,.012,w,4.059),.049);
  box(x,3.51,0,w,.174,4.023,WHITE,F.plaster,.148);
  for(const s of both){
    const z=s*2.041;
    box(x,0,z,w,3.511,.171,cream,F.plaster,.123);
    solid(x,z,w,.173,3.511);
    box(x,.048,z-s*.077,w,.251,.099,stiles,F.granite);
    box(x,2.871,z-s*.129,w,.266,.241,WHITE,F.plaster,.37);
    for(let i=0;i<7;i++){
      const a=10.543+i*4.31;
      at(a,z-s*.151,s<0?0:Math.PI,()=>{
        if(i%2===0) k.door(0,.051,.019,1.723,2.627,WHITE,.154);
        else if(s>0)k.windowBay(0,.997,.038,2.491,1.661,{colour:stiles,hood:.124,lit:.186});
        box(1.926,.029,.036,.188,3.478,.194,WHITE,F.plaster,.186);
      });
    }
  }
  for(const i of [1,3,5]) waiting(k,10.543+i*4.31,-1.552);
  for(let i=0;i<7;i++){
    const x=9.774+i*4.406;
    box(x,3.421,0,.21,.094,3.987,WHITE,F.plaster,.45);
    k.downlight(x,3.369,0,1.456,.513,5.99,[.875,.904,1.]);
  }
  at(8.821,0,Math.PI*.5,()=>{
    for(const s of both) {
      box(s*1.746,.058,0,.323,3.48,.196,WHITE,F.plaster,.184);
      box(s*1.535,.063,-.622,.091,2.558,1.219,WHITE,F.enamel);
      box(s*1.448,.912,-.958,.064,.171,.043,STEEL,F.enamel);
    }
    box(0,2.67,0,3.909,.846,.248,cream,F.plaster,.662);
    plaques(k,0,2.79,.127,3.021,.517,'lBlock',INK,true);
  });
}
function porch(k,east) {
  k.at(east?end:west,0,(east?1:-1)*Math.PI/2,()=>{
    const {box,draw,solid}=k,w=east?8.039:6.923;
    draw(apron,F.slab,.988).flat(rect(0,8.531,w,17.217),.037);
    draw(grey,F.kota,.674).flat(rect(0,1.914,w,3.969),.046);
    box(0,3.27,1.763,w,.251,4.218,cream,F.plaster,.439);
    box(0,3.512,1.804,w+.065,.071,4.184,STONE,F.cement,.637);
    plaques(k,0,3.079,3.918,w-.222,.752,east?'eceEntrance':'lBlock',INK,true);
    for(const s of both){
      const x=s*(w*.5-.694);
      box(x,0,2.961,.379,3.294,.458,brick,F.brick);
      solid(x,2.961,.39,.467,3.29);
      box(x,.038,2.961,.491,.291,.545,STONE,F.cement,.681);
      k.pot(x-s*.64,2.479,.056,.31,.393);
      k.downlight(s*1.041,3.231,2.163,.359,.51,6.669);
    }
  });
}
export function lectureBlock(field,entry) {
  const k=kit(field);
  shell(k,entry);
  k.at(ox,oz,angle,()=>{
    // Remove the default blockers on the court and the two long elevations.
    // shell() restores their solid parts and passage() keeps the route clear.
    k.pass(-.232,.143,16.841,14.246);
    k.pass(15.53,0,49.491,3.913);
    k.pass(39.441,2.18,1.001,1.082);
    court(k);
    passage(k);
    porch(k,true);
    porch(k,false);
    for(const [x,z] of [[-7.6,-42.063],[-4.84,-42.063],[31.45,-24.687],[33.953,-24.687],[7.911,13.273]]) roofTank(k,x,roof+.287,z,.76);
    for(const x of [28.7,30.92,33.17]) k.AC(x,roof+.298,-29.71,1.102);
  });
  return k.build();
}
