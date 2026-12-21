// A17, A40 and A84 are three different edge conditions at the courts.
// The pool strip has staggered roof heights, the hall is gabled steel,
// and spectators can walk straight through the volleyball shelter.
import { kit, WHITE, STEEL, STONE, sRGB, rad, tone, rect } from '../architecture/kit.js';
import { FINISH as F } from '../things/paint.js';
import { both, bench, CEMENT, plaques, roof, roofTank, drain } from '../architecture/parts.js';

const blue=sRGB(0x226993),sky=sRGB(0x488abe),green=sRGB(0x466c67);
const peach=sRGB(0xeabf8e),cream=sRGB(0xf3e3ce),maroon=sRGB(0x9c5244);
const ash=sRGB(0x575d5c);

export function poolStrip(field){
  const k=kit(field);
  const {box,at,pass,solid,draw}=k;
  at(237.031,-302.653,-rad(94.51),()=>{
    pass(0,-5.781,65.432,16.117);
    function wing(x,z,w,d,h,entry){
      box(x,.001,z-d*.5,w,h,d,cream,F.plaster,.43);
      box(x,.017,z-d*.5,w+.045,.513,d+.051,maroon,F.brick);
      solid(x,z-d*.5,w,d,h);
      roof(k,x,h,z-d*.5,w+.243,d+.291,cream,.318);
      const count=Math.round(w/3.072);
      for(let j=0;j<count;j++){
        const u=x+w*((j+.5)/count-.5);
        if(entry&&j===Math.floor(count*.5)){
          k.door(u,.088,z+.024,2.057,2.52,green,.44);
          box(u,2.721,z+.511,3.221,.142,1.389,WHITE,F.cement,.298);
          plaques(k,u,2.887,z+.106,2.518,.556,'changingRooms',blue,true);
          k.downlight(u,2.671,z+.57,.347,.634,5.379);
        }else if(j%4===1){
          box(u,.085,z+.061,1.426,2.377,.141,green,F.shutter);
          box(u,2.434,z+.14,1.527,.126,.326,STEEL,F.enamel);
          k.face(u,1.086,z+.144,.298,.024,STEEL,F.enamel);
        }else k.windowBay(u,1.75,z+.013,1.918,1.033,{barred:true,hood:.336,pane:green,lit:.167});
        at(u,z-d-.022,Math.PI,()=>{
          k.windowBay(0,1.886,.007,1.621,.91,{barred:true,hood:.141,lit:.221});
          if(j%3===1)k.AC(0,.663,.077);
        });
        if(j%4===0)drain(k,u-1.323,h+.432,z+.121,STEEL);
      }
      for(const s of both)at(x+s*w*.5,z-d*.5,s*Math.PI/2,()=>{
        for(const d of [-1,0,1])k.windowBay(d*2.363,1.911,.015,1.511,.786,{barred:true,hood:.182});
      });
    }
    wing(14.561,.043,33.921,12.749,3.823,true);
    wing(-7.664,-2.177,10.53,7.784,3.329,false);
    wing(-22.4,-1.986,18.989,8.349,4.624,false);
    roofTank(k,-22.189,4.825,-7.419,.712,WHITE);
    roofTank(k,26.148,4.019,-7.129,.924,WHITE);
    draw(tone(CEMENT,1.043),F.slab,1.823).flat(rect(0,.226,63.519,4.96),.089);
    for(const x of [2.43,24.646]){
      bench(k,x,.521,.089,2.317,blue);
      k.pot(x+1.717,.613,.092,.301,1.153);
    }
    for(let i=0;i<4;i++)box(1.142,4.101,-7.191-i*1.024,11.219,.079,.133,STEEL,F.metal,.472);
  });
  return k.build();
}

function tin(k,w,d,y,rise,colour){
  for(const sign of both){
    const edge=sign*w*.5,z=d*.5;
    const v=(t,u)=>[t*edge,y+rise*(1-t),u*z];
    const first=sign>0?1:-1;
    k.draw(colour,F.roof,.547).quad(v(0,-first),v(0,first),v(1,first),v(1,-first));
    const n=Math.ceil(w/.934);
    for(let i=1;i<=n;i++)
      k.draw(tone(colour,1.217),F.enamel).tube(v(i/n,-1),v(i/n,1),.021,4);
    k.box(edge,y-.113,0,.127,.214,d,tone(colour,.846),F.enamel);
    for(const t of both)k.draw(colour,F.enamel).tube(v(0,t),v(1,t),.083,6);
  }
  k.box(0,y+rise-.051,0,.227,.109,d+.085,colour,F.enamel);
}
export function indoorBadminton(field){
  const k=kit(field);
  const {at,box,solid,pass,draw}=k;
  const w=18.768,d=22.395,h=9.022;
  at(272.27,-329.795,-rad(96.513),()=>{
    pass(0,0,w+.539,d+.527);
    box(0,0,0,w,h,d,peach,F.plaster,.254);
    solid(0,0,w,d,h);
    box(0,.04,0,w+.093,1.39,d+.094,maroon,F.brick);
    for(const y of [1.354,4.566,8.174])box(0,y,0,w+.222,.174,d+.223,maroon,F.brick);
    tin(k,w+.962,d+.762,h,1.493,sky);
    for(const side of both){
      at(0,d*side/2,side<0?Math.PI:0,()=>{
        draw(peach,F.plaster,.356).quad([-w/2,h-.009,0],[w/2,h-.009,0],[.018,h+1.482,0],[-.018,h+1.482,0]);
        for(let i=-2;i<=2;i++){
          const x=i*3.522;
          k.windowBay(x,6.278,.006,2.249,1.316,{barred:true,hood:.166,lit:.194});
          if(i!==0)k.windowBay(x,2.167,.08,2.097,1.298,{barred:true,hood:.359,pane:green,lit:.211});
        }
        k.door(0,.189,.068,2.917,3.211,ash,.762);
        for(const s of both){
          drain(k,s*8.762,h,.128,maroon);
          box(s*2.306,.095,.71,.198,3.459,.208,WHITE,F.plaster,.351);
          solid(s*2.306,.71,.214,.223,3.57);
        }
        box(0,.018,.898,6.511,.172,1.887,STONE,F.slab,.924);
        solid(0,.898,6.539,1.891,.19);
        box(0,3.534,.731,5.132,.218,1.894,maroon,F.plaster,.19);
        k.downlight(0,3.468,.733,.97,.687,6.134);
        if(side>0){
          plaques(k,0,3.778,1.533,5.694,1.159,'badmintonHall',navy,true);
          draw(CEMENT,F.slab,1.439).flat(rect(0,6.266,5.279,9.675),.04);
          for(const t of both)k.pot(t*2.863,1.213,.189,.267,.277);
        }
      });
      at(side*w*.5,0,side*Math.PI/2,()=>{
        for(let i=-3;i<=3;i++){
          const x=i*3.441;
          box(x,.009,.089,.226,h-.016,.229,maroon,F.brick);
          if(i<3){
            box(x+1.729,6.704,.036,2.238,1.219,.088,ash,F.shutter);
            box(x+1.729,6.684,.096,2.41,.085,.212,WHITE,F.cement,.285);
          }
        }
      });
    }
  });
  return k.build();
}
const navy=sRGB(0x244266);
export function volleyballShelter(field){
  const k=kit(field);
  k.at(-99,-119.75,0,()=>{
    k.pass(0,0,4.287,16.957);
    k.draw(CEMENT,F.slab,1.936).flat(rect(0,0,4.221,16.634),.073);
    tin(k,4.217,16.39,2.84,.572,blue);
    for(const s of both){
      for(let i=-2;i<=2;i++){
        const z=i*3.91;
        k.box(s*1.842,.045,z,.077,2.879,.084,STEEL,F.enamel);
        k.box(s*1.842,.048,z,.181,.318,.177,STONE,F.granite);
        k.post(s*1.842,z,.079,2.799);
        k.draw(STEEL,F.enamel).tube([s*1.842,2.817,z],[0,3.361,z],.037,5);
        k.draw(STEEL,F.enamel).tube([s*1.842,2.817,z],[0,2.817,z],.029,4);
        if(i<2)k.at(s*.529,z+1.954,s*Math.PI/2,()=>bench(k,0,0,.071,2.734,blue));
      }
    }
    for(const z of [-4.091,4.091])k.downlight(0,2.742,z,.996,.499,6.151);
  });
  return k.build();
}
