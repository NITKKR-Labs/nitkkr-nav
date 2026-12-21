// Public-facing service buildings. Brick colours, the blue fascias,
// projecting piers and grilles come from the photograph sets. The less
// visible elevations repeat their fenestration along the actual outlines.
import { coping } from '../architecture/stonework.js';
import { FINISH as F } from '../things/paint.js';
import { kit, WHITE, INK, STONE, BRICK, STEEL, sRGB, tone, rad, rect } from '../architecture/kit.js';
import { both, bench, CEMENT, drain, festival, KOTA, plaques, roofTank, screen } from '../architecture/parts.js';
import { walls } from '../architecture/mapped-walls.js';

const plaster=sRGB(0xe3d4b9), brick=sRGB(0x9e352d), granite=sRGB(0x635b56);

function residential(k,w,index,ground,floor,paint) {
  const {box,windowBay}=k, count=Math.max(1,Math.round(w/4.17)),span=w/count;
  box(0,ground,-.131,w+.115,floor+.022,.263,paint,paint===brick?F.brick:F.plaster,.487);
  if(ground===0)box(0,.011,.015,w+.044,.417,.137,granite,F.granite);
  if(w<2.025)return;
  for(let i=0;i<count;i++){
    const x=span*(i+.5)-w*.5, ww=Math.min(span*.705,3.03);
    const high=paint===brick?1.817:1.934;
    windowBay(x,ground+1.021,.012,ww,high,{pane:sRGB(0x495e62),colour:WHITE,barred:ground===0,hood:.497,lit:.361});
    if(ground===0 || paint===brick) {
      screen(k,x,ground+1.082,.236,ww-.168,high-.155,WHITE,.184);
      for(const dx of both)box(x+dx*ww*.158,ground+1.086,.246,.047,high-.153,.041,WHITE,F.enamel);
    } else box(x,ground+.389,.057,ww,.522,.142,tone(plaster,.822),F.plaster,.583);
    if(i===count-1&&w>8.2)drain(k,x+span*.471,ground+floor,.059);
    if((i+index)%3===1 && ground===0&&w>5.3)k.AC(x+ww*.271,ground+high+1.185,.046,.946);
  }
}

function pier(k,x,z) {
  const skirt=.628, cap=1.465, half=.617;
  const layer=(a,y,b)=>[x+skirt*a,y,z+half*b];
  const high=(a,b)=>[x+cap*a,3.719,z+half*b];
  for(const s of both){
    k.draw(brick,F.brick).quad(layer(-s,.112,s),layer(s,.112,s),high(s,s),high(-s,s));
    k.draw(tone(brick,.792),F.brick).quad(layer(s,.112,s),layer(s,.112,-s),high(s,-s),high(s,s));
  }
  // The brick taper continues underneath a boxed fascia. The dark
  // plinth and fine corner returns follow the same slant as the pier.
  for(const side of both)for(const d of both){
    k.draw(tone(brick,.879),F.tread).tube(layer(side,.123,d),high(side,d),.015,4);
  }
  coping(k,x,.023,z,1.358,.228,1.29,tone(brick,.732),F.cement,.031);
  k.box(x,3.551,z,2.95,.191,1.301,tone(brick,.82),F.brick);
  k.solid(x,z,1.953,1.235,3.691);
}
function guestPortico(k) {
  const {box,draw,solid}=k;
  const roof=sRGB(0xeee6d6);
  draw(sRGB(0x91877a),F.slab,1.804).flat(rect(-.723,6.561,14.216,13.115),.036);
  box(0,.023,2.117,9.506,.107,4.381,CEMENT,F.slab,-1.09);
  solid(0,2.127,9.496,4.375,.13);
  coping(k,0,.026,4.533,9.641,.041,.438,STONE,F.granite,.009);
  // Porcelain anti-slip nosing, dark threshold and two drainage channels.
  for(let j=0;j<3;j++)box(0,.071,4.592+.039*j,9.557,.006,.012,granite,F.tread);
  box(0,.126,.696,2.303,.017,.838,tone(granite,.367),F.tread);
  for(const side of both){
    box(side*4.669,.131,2.276,.148,.008,3.694,granite,F.metal,.222);
    for(let j=0;j<24;j++)box(side*4.669,.138,.478+.148*j,.129,.006,.029,INK,F.tread);
  }
  k.door(0,.125,.018,3.131,2.856,WHITE,.436);
  box(0,3.021,.062,3.083,.373,.151,WHITE,F.jali,.193);
  box(0,3.711,2.114,10.362,.373,5.715,roof,F.plaster,.439);
  coping(k,0,4.069,2.117,10.418,.087,5.777,CEMENT,F.tread,.017);
  box(0,3.691,4.882,10.373,.055,.076,tone(roof,.698),F.tread);
  for(let i=0;i<9;i++){
    const at=j=>[.027-j*.407,5.648-.139*j-.398*Math.sin(j*.349),4.645];
    draw(INK,F.metal).tube(at(i),at(i+1),.009,4);
  }
  draw(sRGB(0x989286),F.roof,.682).flat(rect(0,2.123,10.27,5.606),4.166);
  plaques(k,0,4.108,4.859,9.553,1.449,'guestHouse',STEEL,true);
  draw(STEEL,F.metal,.24).tube([.04,4.13,4.485],[.04,5.85,4.658],.036,6);
  box(.04,5.699,4.712,.316,.373,.164,INK,F.enamel);
  k.face(.04,5.734,4.803,.259,.288,WHITE,F.lamp,1.235);
  for(const s of both) {
    pier(k,s*2.73,3.342);
    k.downlight(s*1.763,3.65,1.863,.391,.85,8.653);
    k.pot(s*1.974,1.091,.142,.311,.262);
    k.pot(s*4.458,3.669,.131,.233,.846);
    box(s*4.694,.127,4.652,.106,.068,.782,granite,F.tread);
    box(s*4.795,4.182,4.619,.047,1.341,.057,STEEL,F.enamel);
    for(const u of [1.676,4.541]){
      const x=u*s;
      draw(STEEL,F.metal).tube([x,4.136,3.713],[x,5.354,4.77],.023,6);
      for(const y of [4.193,5.464])box(x,y,4.943,.036,.034,.018,WHITE,F.metal);
    }
    // Narrow white louvre along the porch's glazed side bays.
    box(2.156*s,1.038,.053,.732,1.016,.141,tone(plaster,.893),F.plaster);
    k.windowBay(2.156*s,1.064,.131,.647,.916,{colour:WHITE,hood:0,pattern:2});
    for(let i=0;i<5;i++)box(2.156*s,1.192+.147*i,.263,.611,.028,.047,WHITE,F.enamel);
  
  }
  festival(k,-.004,3.965,5.041,10.26,1.28);
}
export function guestHouse(field,entry) {
  const k=kit(field),{box,at}=k;
  walls(k,entry,7.644,plaster,(w,i)=>{
    if(i===6) {
      box(w*.5-3.302,.013,-.131,6.876,3.89,.262,plaster,F.plaster,.492);
      at(-3.329,.012,0,()=>residential(k,w-6.658,1,0,3.9,plaster));
    } else residential(k,w,i,0,3.902,plaster);
    residential(k,w,i,3.912,3.726,plaster);
    box(0,3.776,.011,w+.153,.151,.332,WHITE,F.plaster,.426);
    box(0,3.899,.026,w+.14,.049,.34,granite,F.cement,.311);
  });
  at(-204.582,-212.42,rad(81),()=>{
    guestPortico(k);
    bench(k,-10.713,1.316,.034,2.145);
    roofTank(k,-16.341,7.928,-4.335,.714);
    roofTank(k,-41.572,7.928,-24.571,.659);
    for(let i=0;i<7;i++)k.pot(-5.276-i*.641,.671,.041,.203,.894);
    for(let i=0;i<5;i++)k.pot(4.61,.614+i*.571,.151,.182,.43);
  });
  return k.build();
}

function reception(k,w) {
  const {box,solid,windowBay,draw}=k;
  box(0,.015,-.148,w+.117,4.293,.295,brick,F.brick);
  box(0,.343,.027,10.559,2.861,.172,plaster,F.plaster,.375);
  k.door(0,.176,.121,2.638,2.832,WHITE,.716);
  for(const s of both){
    windowBay(s*3.09,.443,.141,3.465,2.546,{pane:sRGB(0x4f7078),colour:WHITE,pattern:1,hood:.131,lit:.486});
    box(s*5.389,.014,.413,.873,3.523,.866,brick,F.brick);
    solid(s*5.389,.413,.85,.86,3.527);
    box(s*5.393,.011,.392,.935,.361,.945,granite,F.granite);
    k.AC(s*6.638,2.585,.141);
    k.downlight(s*2.562,3.265,.972,.287,.731,6.144);
    for(let j=0;j<4;j++)k.pot(s*(1.931+.771*j),1.571,.174,.212,j*.272);
    k.pot(s*6.12,1.328,.049,.285,.379);
  }
  box(0,3.361,1.004,11.773,.348,2.273,plaster,F.plaster,.313);
  box(0,3.684,1.137,11.803,.127,2.239,tone(brick,.782),F.brick);
  plaques(k,0,3.555,2.132,8.652,1.482,'healthCentre',STEEL,true);
  draw(sRGB(0xac9f91),F.slab,1.567).flat(rect(0,5.514,17.581,11.032),.039);
  box(0,.028,1.053,10.059,.139,2.112,KOTA,F.slab,-.812);
  solid(0,1.053,10.059,2.112,.167);
  box(0,.029,2.328,10.144,.052,.445,STONE,F.granite);
  for(const s of both) {
    box(s*7.457,.036,3.828,.451,.051,6.104,plaster,F.tread);
    k.at(s*7.644,5.948,-s*Math.PI/2,()=>bench(k,0,0,.047,2.329));
    box(s*8.741,.039,4.168,.878,.759,10.442,sRGB(0x557332),F.leaf,.173);
  }
}
export function healthCentre(field,entry) {
  const k=kit(field);
  walls(k,entry,4.319,brick,(w,i)=>{
    if(i===12)reception(k,w);
    else residential(k,w,i,0,4.327,brick);
    k.box(0,3.553,.021,w+.119,.15,.247,plaster,F.cement,.197);
  });
  k.at(-259.462,-264.681,-rad(8.91),()=>{
    roofTank(k,-9.734,4.598,-15.212,.693);
    roofTank(k,25.168,4.598,-13.272,.567);
  });
  return k.build();
}
