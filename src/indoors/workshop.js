// The round student workshop is based on a dated photograph. This kart,
// benches and wall cards are illustrative rather than an official floor plan.
import {plaster,wood,steel,paint,fabric,stone,emit,glass,right,pi} from './kit.js';
import {fan,table,fluorescent,exterior,rack} from './props.js';
import {poster} from './student-art.js';
const dark='#303333',rubber='#252625',metal='#8b948e',scarlet='#ba3c25',
  cream='#e5d6ae',panel='#efe9de',navy='#163148';
function chassis(k,x,z,frame,complete){
  const {box,line,tube}=k;
  // Two low trestles hold an unfinished second frame.
  const y0=complete?0:.263;
  const at=(a,b,h)=>[x+a,y0+h,z+b];
  const tubeBetween=(a,b,th=.026)=>line(...at(...a),...at(...b),th,frame,steel);
  for(const s of [-1,1]){
    const flank=[[.754*s,1.43,.238],[.631*s,.432,.266],[.608*s,-.709,.286],[.551*s,-1.31,.284],
      [.434*s,-1.195,.841],[.501*s,-.677,1.302],[.443*s,-.415,1.724],[.506*s,.174,1.692],[.667*s,.777,.841],[.754*s,1.43,.238]];
    for(let i=1;i<flank.length;i++)tubeBetween(flank[i-1],flank[i]);
    for(const [i,j] of [[2,5],[2,8],[8,1],[8,2],[1,5],[1,7]])tubeBetween(flank[i],flank[j],.019);
    if(s>0)for(const [u,v,h] of flank)tubeBetween([u,v,h],[-u,v,h]);
    if(!complete)box(x,.22,z+s*.97,1.211,.43,.433,'#856c52',wood);
  }
  if(complete){
    for(const v of [-1.19,1.136]) {
      tube(x,.332,z+v,.044,1.963,dark,steel,0,right,0);
      for(const s of [-1,1]){
        const xx=x+.866*s;
        tube(xx,.337,z+v,.336,.272,rubber,paint,0,right,0);
        tube(xx+s*.131,.337,z+v,.189,.047,metal,steel,0,right,0);
        tube(xx+s*.158,.337,z+v,.079,.026,dark,steel,0,right,0);
        for(let j=0;j<19;j++){
          const a=pi*2*j/19;
          box(xx,.337+.325*Math.cos(a),z+v+.325*Math.sin(a),.259,.032,.076,'#343535',paint,false,0,0,a);
        }
      }
    }
    box(x,.335,z,.821,.074,1.624,metal,steel);
    box(x,.528,z-.184,.591,.147,.57,scarlet,fabric);
    box(x,.858,z-.571,.578,.862,.139,scarlet,fabric,false,0,0,-.248);
    box(x,1.256,z-.639,.391,.247,.108,dark,fabric);
    for(const d of [-1,1])box(x+d*.291,.662,z-.219,.069,.299,.55,'#983420',fabric);
    line(x,.391,z+1.043,x,.892,z+.357,.032,dark);
    k.form('ring',x,.931,z+.354,.434,.434,.643,dark,paint,false,0,0,.483);
    box(x,.927,z+.359,.417,.045,.041,metal);
    box(x,.465,z+1.183,.842,.261,.668,scarlet,paint);
    k.sign(x,.46,z+1.522,0,.36,'07',navy,panel,.186);
  }
  k.obstacle(x,z,complete?2.11:1.63,3.111,0,true,1.633);
}
export function workshop(k,config){
  const {box,tube,sign,height:h,action}=k;
  const r=7.78,steps=18,half=pi/steps;
  const w=2*r*Math.tan(half);
  tube(0,-.117,0,8.541,.234,'#a29988',stone);
  tube(0,h+.11,0,8.774,.221,cream,plaster);
  for(let i=0;i<steps;i++){
    const a=i*2*half,c=Math.cos(a),s=Math.sin(a);
    const build=(u,v,y,width,height,depth,tone,kind=paint,solid=false)=>
      box(c*u+(v-r)*s,y,-s*u+(v-r)*c,width,height,depth,tone,kind,solid,a);
    const plaque=(u,v,y,t,ww,hh,bg,fg)=>sign(c*u+(v-r)*s,y,-s*u+(v-r)*c,a,ww,t,bg,fg,hh);
    const opening=i===4||i===13;
    if(opening){
      build(-w*.412,0,2,w*.191,4,.284,cream,plaster);
      build(w*.412,0,2,w*.191,4,.284,cream,plaster);
      build(0,0,3.443,w,1.229,.271,cream,plaster);
      build(0,0,1.517,.05,2.944,.234,dark);
      build(0,0,1.112,w,.058,.211,dark);
      k.obstacle(-r*s,-r*c,w,.248,a);
    }else build(0,0,2.16,w+.038,4.32,.238,cream,plaster,true);
    build(w*.487,.075,2.183,.269,4.374,.476,'#72685a',plaster,true);
    build(0,.18,3.854,w+.038,.624,.443,panel,plaster);
    build(0,.119,4.832,w+.19,1.353,.27,'#bfae91',plaster);
    build(0,.142,.132,w,.261,.136,'#756c60',stone);
    if(i===0){
      plaque(0,.411,3.906,'AutoKriti',2.266,.465,panel,'#278d61');
      plaque(0,.158,2.81,'STUDENT  WORKSHOP',2.369,.362,navy,panel);
    }else if(i===9){
      build(0,.176,1.277,1.832,2.553,.11,dark);
      for(const d of [-1,1]){
        build(d*.434,.247,1.28,.839,2.518,.058,'#446472',paint);
        build(d*.434,.288,1.668,.691,1.034,.048,'#597e83',glass);
        build(d*.061,.359,.96,.031,.254,.044,metal);
      }
      plaque(0,.241,2.739,'EXIT',.963,.246,'#216354',panel);
    }else if(i===1||i===2){
      if(i===1)plaque(0,.147,2.515,'WALL  OF  GLORY',2.261,.389,panel,navy);
      for(let n=-2;n<=2;n++)for(let j=0;j<2;j++){
        build(n*.462,.168,1.482+j*.476,.413,.394,.057,dark);
        plaque(n*.462,.206,1.481+j*.476,poster(['fest','track','music','sun'][(n+j+2)%4]),.369,.346);
      }
    }else if(!opening&&i%2){
      for(const d of [-1,1])plaque(d*.59,.164,2.33,poster(d===1?'fest':'track'),.591,.78);
    }
  }
  for(let j=0;j<7;j++)for(const s of [-1,1]){
    const x=s*1.705;
    tube(x,.091+j*.179,-6.551,.398,.164,rubber,paint);
    k.form('ring',x,.178+j*.179,-6.551,.689,.689,.64,'#54514d',paint,false,0,0,right);
  }
  for(const d of [-1,1]){
    k.obstacle(d*1.705,-6.551,.798,.797);
    table(k,d*3.844,-4.789,2.383,.797,.848,'#856646');
    rack(k,d*3.844,-5.527,4,2.019,dark);
    for(let i=0;i<4;i++){
      const x=d*3.847-.731+.45*i;
      box(x,.937,-4.822,.337,.17,.362,i%2?navy:scarlet);
      box(x,1.031,-4.822,.354,.036,.374,metal,steel);
      box(x,1.071,-4.822,.166,.044,.035,dark);
    }
    for(const sign of [-1,1]){
      fan(k,2.611*d,2.69*sign,1.016,dark);
      fluorescent(k,1.996*d,3.788*sign,h-.617);
    }
  }
  chassis(k,2.048,-1.671,scarlet,true);
  chassis(k,-2.332,-1.952,'#41463e',false);
  tube(0,h-.148,0,1.738,.328,'#838276',steel);
  tube(0,h-.326,0,1.633,.064,'#f5edd9',emit);
  const pod=k.animated(0,0,2.161,()=>{chassis(k,0,2.161,'#393d3b',true);});
  // Circular clearance for a rotating exhibit, separate from the two static rigs.
  k.obstacle(0,2.161,3.848,3.812);
  tube(0,.006,2.161,1.941,.026,'#5d6563',stone);
  let free=false;
  action(0,4.201,'Turn the display kart',()=>{free=!free;return free?'Display rotating':'Display paused';},1.82,'RotateCw');
  k.movements.push(dt=>{if(free)pod.turn(pod.angle+.389*dt);});
  action(0,7.309,'Leave building',config.leave,1.14,'LogOut');
  action(1.831,7.028,'Choose space',config.chooser,1.464,'Layers');
  exterior(k,config.level,{lawn:true});
  k.start={x:.144,z:5.965,yaw:0,pitch:-.132};
}

