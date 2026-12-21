// These are playable teaching exhibits. The departments are documented,
// the equipment, room plans and labels below are original reconstructions.
import {emit,glass,paint,pi,plaster,right,steel,stone,tile,wood} from './kit.js';
import {books,chair,pick,table} from './props.js';
const ivory='#e5e2d5',paper='#f9f4e0',charcoal='#283432',ink='#172b3b',
  rust='#a45931',argent='#b4bfc2',alum='#849796',oak='#a07048',red='#c9402d',teal='#356763';
const titles={
  chemistry:'Molecular geometry',energy:'Solar energy',robotics:'Robot kinematics',
  mathematics:'Geometry of waves',vlsi:'Logic design'
};
export const labs=Object.keys(titles);

function wall(k,s){
  const {box,sign,bounds:{z0}}=k;
  const z=z0+.178;
  const chalk=s==='mathematics',board=chalk?'#233f39':'#dedfd8',pen=chalk?'#dedabf':'#263847';
  box(0,1.682,z,5.41,1.932,.096,chalk?oak:argent,steel);
  box(0,1.69,z+.057,5.312,1.824,.031,board,paint);
  box(0,.727,z+.12,5.46,.046,.19,argent,steel);
  const words={
    chemistry:['H₂O','104.5°','O = C = O'],
    mathematics:['sin (x)','cos (x)','2π'],
    vlsi:['A ⊕ B','0  1  1  0','XOR'],
    energy:['P = V × I','kW h','η'],
    robotics:['θ₁   θ₂   θ₃','Δx   Δy','φ']
  }[s];
  for(let i=0;i<3;i++)sign(-1.72+i*1.72,2.331,z+.079,0,1.364,words[i],board,pen,.304);
  const line=(x,y,u,v)=>k.line(x,y,z+.081,u,v,z+.081,.009,pen,paint);
  line(-2.29,1.52,2.29,1.52);line(-2.21,.99,-2.21,2.09);
  if(s==='chemistry'){
    for(const u of [-1.34,.24,1.51]){
      for(const d of [-1,1]){
        k.oval(u+.469*d,1.616,.09+z,.193,.191,.037,'#8db3c6');
        line(u,1.359,u+.461*d,1.616);
      }
      k.oval(u,1.359,z+.09,.276,.276,.049,red);
    }
  }else for(let j=0;j<64;j++){
    const g=i=>s==='vlsi'?(i%16<8?.266:-.263):.431*Math.sin(i*pi/16);
    const x=-2.21+.069*j;
    line(x,1.52+g(j),x+.069,1.52+g(j+1));
  }
  for(let i=0;i<4;i++)box(-1.73+.176*i,.77,z+.16,.118,.029,.022,[red,ink,ivory,teal][i]);
  for(const side of [-1,1]){
    const px=side*4.61;
    box(px,1.487,z,1.862,2.551,.211,ivory,paint);
    sign(px,2.44,z+.12,0,1.68,titles[s].toUpperCase(),ink,ivory,.367);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const xx=px+.507*(i-1),y=.697+.554*j;
      box(xx,y,z+.128,.464,.52,.023,[teal,'#c08543',rust][(i+2*j)%3]);
      box(xx,y-.13,z+.148,.38,.039,.022,ivory);
      k.oval(xx,y+.059,z+.144,.215,.215,.029,ivory);
    }
  }
}

function chemistryBench(k,x,z,ix){
  const {box,tube}=k;
  const base='#c59644';
  table(k,x,z,3.74,1.309,.929,'#e9e2d2',tile);
  for(let c=-2;c<=2;c++){
    const a=x+.704*c;
    box(a,.424,z,.691,.811,1.083,ivory,paint);
    for(const d of [-1,1]){
      box(a,.662,z+.545*d,.676,.23,.031,base,paint);
      box(a,.659,z+.587*d,.185,.025,.046,argent,steel);
      for(const sx of [-.169,.169])box(a+sx,.318,z+.552*d,.331,.417,.031,'#bfcac2');
    }
  }
  box(x,1.24,z,3.653,.063,.239,ivory,paint);
  for(const side of [-1,1]){
    box(x+side*1.644,1.1,z,.074,.324,.239,ivory,steel);
    for(let i=0;i<5;i++){
      const a=x+side*(.374+.255*i);
      const h=.191+k.rng()*.121;
      const tone=pick(k,['#e2b834','#4899ad','#455364','#e1bd50']);
      tube(a,1.265+h/2,z,.06,h,tone,glass);
      tube(a,1.265+h*.49,z,.063,h*.39,'#ede9d9');
      tube(a,1.279+h,z,.043,.045,side<0?red:ink);
    }
    const a=x+side*1.385;
    box(a,.939,z+.37,.589,.023,.376,'#2e3435',steel);
    box(a,.953,z+.37,.482,.017,.281,'#152525',paint);
    tube(a,1.097,z+.14,.023,.329,ink);
    for(let j=0;j<9;j++){
      const u=pi*(j/9),v=pi*((j+1)/9);
      k.line(a,1.247+.094*Math.sin(u),z+.234-.094*Math.cos(u),
             a,1.247+.094*Math.sin(v),z+.234-.094*Math.cos(v),.021,ink);
    }
    tube(a,1.222,z+.327,.024,.086,ink);
    tube(x+side*.76,1.32,z-.382,.012,.763,ink);
    box(x+side*.76,.954,z-.382,.349,.033,.271,ink,steel);
    box(x+side*.626,1.534,z-.382,.305,.031,.024,'#45535c');
  }
  const m=k.animated(x,.943,z+.408,()=>{
    const a=x,y=1.271,b=z+.374;
    k.oval(a,y,b,.158,.158,.159,red,paint);
    for(const d of [-1,1]){
      k.line(a,y,b,a+.164*d,y-.125,b,.019,ivory,steel);
      k.oval(a+.164*d,y-.125,b,.104,.104,.106,ivory,paint);
    }
    tube(a,1.083,b,.011,.298,argent);
    tube(a,.948,b,.144,.036,ink);
  });
  let spinning=false;
  k.action(x,z+.63,'Rotate molecule',()=>{spinning=!spinning;return spinning?'Water · bent molecular shape':'Model paused';},1.7,'Orbit');
  k.movements.push(dt=>{if(spinning)m.turn(m.angle+dt*.96);});
  k.sign(x,.679,z+.61,0,.52,'LAB  '+String(ix).padStart(2,'0'),ink,paper,.142);
}

function solar(k,x,z,n){
  const {box,line}=k;
  const beta=.32+n*.064;
  box(x,.101,z,2.587,.194,1.419,'#849081',steel,true);
  for(const d of [-1,1]){
    box(x+d*.912,.653,z,.113,1.127,.108,argent,steel);
    line(x+d*.912,.197,z-.518,x+d*.912,1.306,z+.012,.038,argent);
    line(x+d*.912,.197,z+.518,x+d*.912,1.127,z+.178,.038,argent);
  }
  const panel=k.animated(x,0,z,()=>{
    box(x,1.236,z,2.46,.053,1.464,argent,steel,false,0,0,beta);
    const t=Math.sin(beta),c=Math.cos(beta);
    for(let i=0;i<8;i++)for(let j=0;j<5;j++){
      const b=(j-2)*.277,px=x+(i-3.5)*.302,py=1.236+.038*c-t*b,pz=z+b*c+.038*t;
      box(px,py,pz,.293,.023,.271,pick(k,['#1c4a78','#15335c','#153961']),glass,false,0,0,beta);
      box(px,py+.014*c,pz+.014*t,.006,.003,.271,'#9ca0b4',steel,false,0,0,beta);
    }
  });
  k.obstacle(x,z,2.667,1.696,0,true,1.66);
  const action=k.action(x,z+.83,'Turn panel east',()=>{target=target<.1?.521:-.411;action.title=target<0?'Turn panel east':'Turn panel west';return 'Panel angle · '+Math.round(Math.abs(target)*180/pi)+'°';},1.68,'Sun');
  let target=0;
  k.movements.push(dt=>{if(Math.abs(panel.angle-target)>.002){panel.turn(panel.angle+(target-panel.angle)*Math.min(1,dt*3));k.redraw();}});
}

function robotics(k,x,z,n,monitor){
  const {box,line,tube}=k,orange='#cc6625';
  table(k,x,z,3.52,1.346,.817,'#9d9a85',steel);
  for(const d of [-1,1]){
    box(x+1.683*d,.843,z,.082,.035,1.31,charcoal);
    for(let i=0;i<6;i++)box(x+1.678*d,.863,z-.517+.21*i,.083,.016,.091,'#daa531');
  }
  monitor(k,x-1.185,z-.108);
  const a=x+.211;
  tube(a,.899,z,.336,.168,charcoal);
  const arm=k.animated(a,0,z,()=>{
    tube(a,1.034,z,.275,.187,orange,paint);
    const hinge=(px,y,r)=>{
      tube(px,y,z,r,2*r,orange,paint,0,0,right);
      tube(px,y,z,r*.668,2*r+.037,charcoal,steel,0,0,right);
      tube(px,y,z,r*.379,2*r+.048,argent,steel,0,0,right);
    };
    hinge(a,1.278,.201);
    line(a,1.278,z,a-.341,1.965,z,.136,orange,paint);
    hinge(a-.341,1.965,.176);
    line(a-.341,1.965,z,a+.44,1.78,z,.12,orange,paint);
    hinge(a+.44,1.78,.133);
    for(const sign of [-1,1]){
      line(a-.341,1.965,z+.07*sign,a-.365,2.201,z+.071*sign,.022,charcoal);
      line(a-.365,2.201,z+.072*sign,a+.445,1.942,z+.072*sign,.022,charcoal);
      line(a+.445,1.942,z+.072*sign,a+.542,1.735,z+.072*sign,.022,charcoal);
    }
    line(a+.44,1.78,z,a+.671,1.469,z,.078,orange,paint);
    tube(a+.672,1.424,z,.071,.108,charcoal);
    box(a+.672,1.34,z,.238,.065,.071,alum,steel);
    for(const sign of [-1,1])box(a+.672+.087*sign,1.272,z,.043,.108,.048,alum,steel);
  });
  for(let i=0;i<3;i++)box(x+1.041,.917,z+(i-1)*.297,.213,.202,.217,[teal,rust,orange][i]);
  let active=n%4===0,t=n;
  k.movements.push(dt=>{if(active){t+=dt;arm.turn(.739*Math.sin(1.27*t));}});
  k.action(x,z+.618,'Robot demo',()=>{active=!active;return active?'Demo running':'Demo paused';},1.924,'Settings');
}

function chips(k,x,z,monitor){
  const {box,tube}=k;
  table(k,x,z,3.84,1.03,.777,'#b89163',wood);
  for(const i of [-1,1]){
    const cx=x+i*.942;
    monitor(k,cx-.312,z-.156);
    box(cx-.31,.793,z+.279,.512,.028,.157,charcoal);
    for(let j=0;j<4;j++)box(cx-.321,.815,z+.228+j*.034,.402,.012,.024,'#585b5d');
    chair(k,cx-.21,z+.812,0,'#254b6d',true);
    const ax=cx+.448;
    box(ax,.815,z+.02,.659,.082,.572,'#2c5750');
    for(let j=0;j<6;j++){
      const a=ax-.26+(j%3)*.229,b=z-.077+.204*Math.floor(j/3);
      box(a,.872,b,.159,.038,.113,'#111d1b');
      for(let u=0;u<5;u++)for(const v of [-1,1]){
        box(a+(u-2)*.026,.869,b+v*.061,.011,.03,.037,argent,steel);
      }
    }
    for(let j=0;j<6;j++){
      tube(ax-.263+j*.096,.892,z+.245,.016,.079,j%2?'#71d992':red,emit);
    }
    box(ax,1.008,z-.382,.669,.411,.201,ivory);
    box(ax-.06,1.015,z-.275,.412,.281,.017,charcoal);
    for(let j=0;j<28;j++){
      box(ax-.23+j*.012,1.028+.042*(j%12<6?1:-1),z-.26,.013,j%6===0?.116:.013,.009,'#67e1c1',emit);
    }
    for(let j=-1;j<=1;j++)tube(ax+.219,1.013+j*.097,z-.248,.034,.051,alum,steel,0,0,right);
  }
}

function waveDisplay(k,x,z,row){
  const {box,line,oval}=k;
  const c='#a7834e';
  table(k,x,z,3.64,1.117,.765,oak,wood);
  box(x,.819,z-.126,2.91,.116,.573,charcoal);
  const list=[];
  for(let j=0;j<=15;j++){
    const xx=x-1.27+.169*j;
    const a=(j-7.5)*pi/16;
    const v=1.543+.411*Math.abs(Math.sin(a));
    line(xx,.846,z-.217,xx,v,z-.221,.012,c,steel);
    oval(xx,v,z-.22,.116,.112,.112,j%2?teal:'#cadaee',paint);
    list.push([xx,v]);
  }
  for(let j=1;j<list.length;j++){
    line(list[j-1][0],list[j-1][1],z-.221,list[j][0],list[j][1],z-.221,.016,'#cc9541',steel);
  }
  for(let j=0;j<2;j++){
    box(x+j*.215,.779,z+.253,.211,.021,.272,paper,paint,false,k.rng()*.34);
  }
  books(k,x+1.48,.774,z+.159,9);
  for(const d of [-1,1])chair(k,x+.816*d,z+.848,.02,teal,true);
}
export function academicRoom(k,s,monitor){
  wall(k,s);
  const depth=k.bounds.z0;
  const pairs=s==='energy'?3:4;
  let n=0;
  for(let j=0;j<pairs;j++)for(const side of [-1,1]){
    const x=side*3.286,z=depth+3.27+j*(pairs===3?3.85:2.883);
    if(s==='chemistry')chemistryBench(k,x,z,++n);
    if(s==='energy')solar(k,x,z,(n++)%4);
    if(s==='robotics')robotics(k,x,z,n++,monitor);
    if(s==='vlsi')chips(k,x,z,monitor);
    if(s==='mathematics'){
      if(j===0)waveDisplay(k,x,z,0);
      else {
        table(k,x,z,3.84,.903,.756,oak,wood);
        for(let i=-1;i<=1;i++){
          chair(k,x+1.178*i,z+.743,k.rng()*.21,teal,true);
          if(k.rng()>.54)k.box(x+1.178*i,.768,z,.323,.024,.231,paper,paint,false,k.rng()*.4);
        }
      }
    }
  }
}
