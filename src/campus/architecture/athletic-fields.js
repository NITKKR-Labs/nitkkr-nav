// The southern sports enclosure and the northern practice nets share the
// same local grid as their surfaces. Each opening has room for a player
// capsule with a following camera. Court counts follow the sports office.
import { FINISH as F } from '../things/paint.js';
import { pottedPlant } from './planters.js';
import { WHITE, STEEL, INK, STONE, sRGB, tone, rect, rad } from './kit.js';
import { both, CEMENT, plaques } from './parts.js';
import { BADMINTON_PAIR, LAWN_COURTS, HANDBALL, PRACTICE_NETS, KABADDI, KHO_KHO, BALL_BADMINTON, COURTS, fieldPoint, PITCH_LIGHTS } from './sports-layout.js';

const lightBlue=sRGB(0x69b1c7),blue=sRGB(0x257fab),navy=sRGB(0x215375),grey=sRGB(0x818a87);
const red=sRGB(0xb64931),green=sRGB(0x407965),cream=sRGB(0xe5d8ae),sand=sRGB(0xcbaa86);
const metal=sRGB(0x373b3b);
function fence(k,x0,z0,x1,z1,h=3.06,{mesh=metal,frame=metal,curb=0,space=2.759}={}){
  const length=Math.hypot(x1-x0,z1-z0),n=Math.ceil(length/space);
  k.at(x0,z0,Math.atan2(z0-z1,x1-x0),()=>{
    const {box,face,draw,solid}=k;
    if(curb>0)box(length*.5,.013,0,length,curb,.145,WHITE,F.cement,.293);
    face(length*.5,.067+curb,0,length,h-.131-curb,mesh,F.net,-.089);
    box(length*.5,h-.043,0,length,.042,.042,frame,F.enamel);
    box(length*.5,.093+curb,0,length,.029,.029,frame,F.enamel);
    if(h>3.4)box(length*.5,h*.49,0,length,.028,.033,frame,F.enamel);
    for(let i=0;i<=n;i++){
      const x=length*i/n;
      draw(frame,F.metal,.147).post(x,0,.047,.041,curb,h+.028,6);
      if(i===0||i===n||i%4===0)box(x,.016,0,.154,curb+.121,.162,STONE,F.cement,.316);
    }
    solid(length*.5,0,length+.034,.082,h);
  });
}
function opening(k,x,z,turn=0){
  k.at(x,z,turn,()=>{
    const w=1.071,h=2.271;
    k.at(-1.103,0,-1.371,()=>{
      const {box,face}=k;
      face(w*.5,.073,0,w,h,metal,F.net,-.071);
      for(const a of [0,w])box(a,.073,0,.049,h,.054,INK,F.metal,.155);
      for(const y of [.081,1.182,h+.051])box(w*.5,y,0,w,.046,.043,INK,F.enamel);
      for(const y of [.311,1.983])k.draw(STEEL,F.metal,.153).post(0,0,.051,.051,y,y+.167,6);
      box(w-.077,1.066,.047,.179,.126,.059,STEEL,F.metal,.316);
      k.solid(w*.5,0,w,.089,h);
    });
  });
}
function flood(k,x,z,bearing=0,h=12.267,football=false){
  k.at(x,z,bearing,()=>{
    const {box,post,draw}=k;
    const pale=sRGB(0xc2c4b4);
    box(0,.016,0,.466,.299,.421,CEMENT,F.cement,.478);
    box(0,.314,0,.349,.036,.351,STEEL,F.metal,.278);
    draw(pale,F.metal,.138).post(0,0,.099,.059,.343,h,7);
    box(0,.647,-.093,.184,.369,.145,grey,F.enamel);
    for(const s of both){
      draw(STEEL,F.metal,.374).tube([0,h-.666,.014],[s*.445,h,.142],.037,6);
      box(s*.426,h-.198,.147,.562,.344,.448,metal,F.enamel);
      k.face(s*.426,h-.177,.378,.501,.294,WHITE,F.lamp,1.017);
      k.downlight(s*.426,h-.212,.162,.381,0);
    }
    // Aim the tall paired heads inwards. A narrow band of spill
    // remains below the fittings and past the touchline.
    const wash=football?{reach:74,beam:{x:Math.sin(bearing),z:Math.cos(bearing),throw:30,width:25.4,depth:24}}:{reach:26.893};
    k.m.light([0,h-.262,.743],{colour:[.794,.931,1],power:1.621,...wash,head:1.831});
    post(0,0,.149,h);
  });
}
function pair(k){
  // Two hard courts occupy the light patch once interpreted as a roof.
  // The aerial resolves a continuous ground slab under both court lines.
  const {draw,box}=k,west=-119.327,east=-100.637,north=-283.683,south=-267.935;
  draw(tone(CEMENT,1.22),F.slab,3.126).flat(rect(-109.97,-275.816,19.346,16.083),.036);
  const opt={curb:.127,space:2.083};
  fence(k,west,north,east,north,3.173,opt);
  fence(k,west,north,west,south,3.173,opt);
  fence(k,east,north,east,-271.368,3.173,opt);
  fence(k,east,-269.161,east,south,3.173,opt);
  opening(k,east,-270.265,-Math.PI*.5);
  for(const [x0,x1] of [[west,-111.614],[-109.408,east]])fence(k,x0,south,x1,south,3.173,opt);
  opening(k,-110.511,south);
  for(const s of both){
    const x=s>0?east:west;
    flood(k,x,-275.838,-s*Math.PI/2,6.81);
    for(let j=0;j<10;j++)box(x,.032,north+.811+j*1.546,.213,.123,.744,j%2?WHITE:INK,F.tread);
  }
  for(let i=0;i<5;i++){
    const x=-102.29-i*2.815;
    draw(STONE,F.cement,.538).post(x,north-.774,.183,.242,.025,.399,8);
    k.post(x,north-.774,.213,.399);
    k.m.planting(x,.392,north-.774,.905,.905,.732,'pot');
    pottedPlant(k.m,x,north-.774,.398,.431,.732,0,2,green);
  }
  k.at(-108.428,south+.055,0,()=>plaques(k,0,1.426,0,1.725,.415,'badmintonOpen',navy));
}
function practice(k){
  const {draw,box,at}=k;
  const width=3.985,len=24.334,h=3.83;
  const n=8;
  for(const x of [-width,0,width]){
    for(let i=0;i<=n;i++){
      const z=len*(i/n-.5);
      draw(lightBlue,F.enamel).post(x,z,.038,.038,0,h+.033,7);
      k.post(x,z,.056,h);
      if(x===0)box(0,h-.012,z,2*width,.066,.061,lightBlue,F.enamel);
    }
    box(x,h-.038,0,.066,.074,len,lightBlue,F.enamel);
    draw(green,F.net,.085).quad([x,.021,-len/2],[x,.021,len/2],[x,h,len/2],[x,h,-len/2]);
    k.solid(x,0,.07,len,h);
  }
  k.face(0,.042,-len/2,width*2,h,green,F.net,.082);
  k.solid(0,-len/2,2*width,.078,h);
  draw(green,F.net,.09).quad([-width,h,-len/2],[width,h,-len/2],[width,h,len/2],[-width,h,len/2]);
  for(const s of both)at(s*width*.5,0,0,()=>{
    draw(sand,F.cement,.648).flat(rect(0,0,3.862,len),.047);
    draw(s===1?green:tone(green,.724),F.tread).flat(rect(0,0,2.519,len-.933),.061);
    for(const z of [-10.132,-8.903,9.99])box(0,.064,z,2.371,.006,.04,WHITE);
    for(const x of [-.099,0,.099])draw(cream,F.timber).post(x,-10.132,.02,.02,.048,.772,6);
    box(0,.773,-10.132,.231,.019,.019,WHITE,F.timber);
  });
}
function goal(k){
  const {box,draw,solid}=k;
  for(const s of both){
    const x=1.539*s;
    box(x,.022,0,.083,2.074,.083,WHITE,F.blocks,-.402);
    solid(x,0,.093,.084,2.084);
    draw(INK,F.metal,.331).tube([x,2.018,0],[x,2.018,-.729],.022);
    draw(WHITE,F.blocks,-.399).tube([x,2.018,-.729],[x,.04,-1.086],.033);
    draw(WHITE,F.net,.087).quad([x,.048,0],[x,.048,-1.086],[x,2.008,-.729],[x,2.008,0]);
  }
  box(0,2.02,0,3.161,.082,.083,WHITE,F.blocks,.403);
  draw(WHITE,F.net,.089).quad([-1.539,.048,-1.086],[1.539,.048,-1.086],[1.539,2.008,-.729],[-1.539,2.008,-.729]);
  draw(WHITE,F.net,.089).quad([-1.539,2.008,-.729],[1.539,2.008,-.729],[1.539,2.008,0],[-1.539,2.008,0]);
}
function courts(k){
  const west=-63.929,east=42.307,north=-161.664,south=-117.681;
  const opt={space:3.165,curb:.061};
  // The gate opens on the oval side.
  for(const [a,b] of [[west,-43.823],[-41.617,-9.023],[-6.817,26.831],[29.037,east]])fence(k,a,north,b,north,3.71,opt);
  for(const x of [-42.72,-7.92,27.934])opening(k,x,north,Math.PI);
  fence(k,west,north,west,-132.877,3.71,opt);
  fence(k,west,-130.671,west,south,3.71,opt);
  fence(k,east,north,east,-132.877,3.71,opt);
  fence(k,east,-130.671,east,south,3.71,opt);
  for(const [a,b] of [[west,-56.075],[-43.515,-16.131],[-13.926,22.384],[24.759,east]])fence(k,a,south,b,south,3.653,opt);
  fence(k,-41.253,-157.966,-41.253,-118.212,3.253,opt);
  fence(k,25.903,-152.578,25.903,-119.149,3.253,opt);
  for(const x of [-41.325,-14.061,12.155,39.218]){
    flood(k,x,-150.888,0,8.717);
    flood(k,x,-117.423,Math.PI,8.717);
  }
  // White practice wall at the eastern edge of the courts.
  k.box(32.644,.014,-118.025,10.873,2.882,.236,WHITE,F.plaster,.271);
  k.box(32.644,.937,-118.153,10.886,.024,.031,INK,F.enamel);
  k.solid(32.644,-118.025,10.879,.258,2.91);
  for(const s of both){
    // Four floodlight poles stand beside the exposed southern courts.
    for(const x of [-117.193,-102.233,-93.121,-77.767])flood(k,x,-124.071+s*10.47,s>0?Math.PI:0,9.211);
  }
}
export function additionalFields(k,net,surfaces){
  const on=(p,f)=>k.at(p.x,p.z,-rad(p.yaw),f);
  pair(k);
  courts(k);
  on(PRACTICE_NETS,()=>practice(k));
  on(HANDBALL,()=>{
    for(const s of both)k.at(0,s*20,s<0?0:Math.PI,()=>goal(k));
  });
  for(const p of BADMINTON_PAIR){
    on(p,()=>net(k,3.318,1.584,.752,metal));
    surfaces.push([p,11,7.78,14.67,.052]);
  }
  for(const p of LAWN_COURTS){
    on(p,()=>net(k,6.085,1.066,.964,green));
    surfaces.push([p,10,13.294,29.73,.043]);
  }
  for(const p of KABADDI)surfaces.push([p,12,12.918,16.522,.052]);
  surfaces.push([KHO_KHO,13,17.68,31.059,.044],[BALL_BADMINTON,14,15.71,27.16,.041],[HANDBALL,15,21.545,41.776,.052]);
  on(KHO_KHO,()=>{
    for(const z of [-11.776,11.776]){
      k.draw(cream,F.timber).post(0,z,.055,.055,.044,1.238,7);
      k.draw(red,F.enamel).post(0,z,.056,.056,1.131,1.248,7);
      k.post(0,z,.056,1.245);
    }
  });
  on(BALL_BADMINTON,()=>net(k,6.75,1.85,1.,green,true));
  // The mast row on the oval side runs beyond the south line. Turn
  // each pair independently to light the field, not the footpath.
  for(const [x,z,aim] of PITCH_LIGHTS){
    const at=fieldPoint(COURTS.football,0,aim);
    flood(k,x,z,Math.atan2(at.x-x,at.z-z),8.38,true);
  }
}
