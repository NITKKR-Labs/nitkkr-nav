// Compare research/residences.md. The service arrangements are interpretations
// of the hatches, metal wells, wash points and tables visible in the tours.
import { chair,cooler,notice,pick,table } from './props.js';
import { emit,glass,paint,pi,plaster,right,steel,stone,terrazzo,tile,wood } from './kit.js';
const paper='#eeeae0',ink='#253237',metal='#b2b6b5',pale='#e2e0d6';
const group={
  early:['#eedbbf','#755448','#988b78',3.72,'#678084','#dec493','#664233'],
  court:['#f0dec1','#425e65','#8c887e',4.12,'#46635b','#bba688','#485952'],
  round:['#f7e9d0','#653e2b','#90877d',5.22,'#444b47','#e2d3b2','#8f452a'],
  tower:['#eeeae2','#324957','#9a9186',4.02,'#4a5260','#c4b798','#3a5663'],
  gh1:['#e9dcc7','#52646b','#69635d',3.68,'#805b45','#bca486','#476075'],
  gh2:['#f5d5bd','#e8e7e1','#9c8a7a',4.25,'#6b3530','#e3cbb6','#983e34'],
  gh3:['#f4bc96','#4f696d','#908f89',3.88,'#e6dab9','#e4d5b5','#293d41'],
  gh4:['#f1ede5','#303436','#a59480',3.72,'#212727','#955f3e','#3b4d59']
};
export function diningPlan(e) {
  const id=e.id.replace(/-mess$/,'');
  const family=group[id]?id:/^h[1-3]$/.test(id)?'early':/^h[4-6]$/.test(id)?'court':/^h[789]$/.test(id)?'round':'tower';
  // The 27/31 October 2026 doorway tours show different furnishings
  // even though these two early residences share the same footprint type.
  const [wall,trim,floor,height,seat,top,accent]=id==='h2'?
    ['#ece4d6','#50666d','#9e948a',3.72,'#2f3334','#bd9d73','#546e78']:
    id==='h3'?['#efe7db','#e2d9be','#9b8d7f',3.72,'#282927','#ba8051','#9d6038']:group[family];
  const woodTop=['gh1','gh4','early'].includes(family);
  const square=['early','court','gh1','gh2'].includes(family);
  const steelTop=['tower','gh4'].includes(family);
  const glazed=id==='h2'||['gh2','gh3','court'].includes(family);
  return {id,family,wall,trim,floor,height,seat,top,accent,woodTop,square,steelTop,glazed};
}

// Stamped metal thalis and chai tumblers show a dark lip at grazing angles.
export function tumbler(k,x,y,z,chai=false) {
  k.form('bowl',x,y+.054,z,.081,.108,.081,chai?'#b76636':metal,chai?plaster:steel);
  k.tube(x,y+.108,z,.042,.008,chai?'#ab5a2c':pale,chai?paint:steel);
  k.tube(x,y+.113,z,.037,.003,chai?'#c0854e':'#44555a',chai?paint:glass);
}
function placeSetting(k,x,z,side,fed=true){
  const {tube,rng}=k,y=.765;
  tube(x,y+.012,z,.171,.016,metal);
  tube(x,y+.021,z,.164,.006,'#7e8788');
  if(!fed)return;
  for(const u of [-1,0,1]){
    const xx=x+u*.095,zz=z-side*(.108-.043*Math.abs(u));
    k.form('bowl',xx,y+.046,zz,.091,.046,.091,pale,steel);
    tube(xx,y+.068,zz,.039,.005,['#af561e','#e3a737','#557537'][u+1],paint);
  }
  const n=rng()>.3?2:1;
  for(let j=0;j<n;j++){
    const xx=x+(rng()-.5)*.034,zz=z+side*.055+(rng()-.5)*.019;
    tube(xx,y+.03+j*.005,zz,.079,.004,j?'#dcb57c':'#bc9056',plaster);
    if(j===n-1)for(let i=0;i<8;i++){
      const a=rng()*2*pi,d=rng()*.066;
      tube(xx+d*Math.cos(a),y+.033+j*.005,zz+d*Math.sin(a),.0018+rng()*.005,.001,'#88552d',paint);
    }
  }
  tumbler(k,x+.217,y,z-side*.04);
  k.line(x-.19,y+.006,z+.075*side,x-.185,y+.007,z-.034*side,.0055,metal);
  k.oval(x-.185,y+.008,z-.053*side,.032,.009,.049,metal,steel);
}

function wash(k,x,z,n){
  const {box,tube,oval}=k;
  const w=.867*n+.25;
  box(x,.755,z,w,.098,.646,'#3f4243',stone,true);
  box(x,.957,z-.298,w,.348,.052,pale,tile);
  for(let i=0;i<n;i++){
    const xx=x+.857*(i-(n-1)*.5);
    box(xx,1.589,z-.316,.636,.809,.029,metal,steel);
    box(xx,1.589,z-.295,.602,.772,.018,'#8aadb9',glass);
    oval(xx,.779,z+.03,.552,.191,.42,'#eaece3',paint);
    oval(xx,.857,z+.034,.463,.067,.34,'#a5aaa9',paint);
    tube(xx,.889,z+.031,.027,.007,ink,steel);
    tube(xx,.924,z-.158,.019,.244,metal);
    tube(xx,1.036,z-.077,.017,.179,metal,steel,0,0,right);
    tube(xx,1.017,z+.009,.021,.05,metal);
    tube(xx,.379,z+.034,.034,.727,'#d8d2bf',paint);
    box(xx+.285,.874,z-.084,.062,.14,.092,'#74b1ad',glass);
    box(xx+.285,.965,z-.084,.022,.055,.036,paper);
  }
}
function kitchen(k,p){
  const {box,sign,tube,bounds:{x1:a,z0:b}}=k;
  const half=a-1.33,front=b+1.717;
  const {accent,id,glazed,steelTop}=p;
  // A separate hatch on either side of the central pier at Bhagirathi.
  const double=id==='gh2';
  if(glazed||id==='gh4'){
    box(0,1.038,b+.108,a*2-.14,2.076,.049,pale,tile);
    if(id==='gh3')box(0,2.09,b+.116,a*2-.14,.081,.064,ink);
  }
  for(const d of double?[-1,1]:[0]){
    const w=double?half-.69:2*half,mid=d*(half+.69)*.5;
    box(mid,.459,front,w,.918,.742,steelTop?metal:pale,steelTop?steel:tile,true);
    box(mid,.925,front,w+.12,.082,.873,steelTop?'#b3b7b5':'#343436',steelTop?steel:stone);
    if(glazed){
      for(let j=0;j<=(double?5:9);j++){
        const x=mid+w*(j/(double?5:9)-.5);
        box(x,1.862,front-.121,.047,1.827,.064,metal,steel);
      }
      for(const y of [1.715,2.327,2.76])box(mid,y,front-.12,w,.052,.071,pale,steel);
      box(mid,2.54,front-.16,w,.413,.031,id==='h2'?'#637e8a':'#647a80',id==='h2'?paint:glass);
      box(mid,1.735,front-.061,w+.15,.041,.246,'#424f4f',steel);
      for(let j=0;j<(double?3:7);j++){
        const xx=mid+w*((j+.5)/(double?3:7)-.5);
        tube(xx,.437,b+.439,.246,.704,'#979c99');
        tube(xx,.788,b+.439,.252,.036,pale);
        for(let u=0;u<4;u++)tube(xx,1.769+u*.032,front-.076,.081,.028,metal);
      }
    }else{
      box(mid,1.157,b+.312,w-.05,.064,.404,accent);
      for(let j=0;j<12;j++){
        const xx=mid+(j-5.5)*.853;
        tube(xx,1.365,b+.341,.136,.336,metal);
        tube(xx,1.542,b+.341,.144,.027,ink);
        box(xx,1.387,b+.473,.116,.06,.013,pale);
      }
    }
    for(const a of [-1,1])box(mid+a*(w*.5-.074),.43,front+.377,.066,.739,.056,accent);
    box(mid,.084,front+.377,w,.11,.065,accent);
  }
  const foods=['RICE','DAL','ROTI','SABZI'];
  for(let i=0;i<4;i++){
    const x=(i-1.5)*(half-.574)*.532;
    const y=glazed?2.539:2.25;
    sign(x,y,glazed?front-.074:b+.163,0,1.378,foods[i],accent,paper,.294);
    if(steelTop){
      for(const d of [-.351,.351]){
        const xx=x+d;
        box(xx,.974,front,.614,.021,.488,'#d2d4d6',steel);
        box(xx,.985,front,.567,.012,.436,'#485256',steel);
        box(xx,.992,front,.53,.009,.404,d<0?['#dec79a','#b88238','#a57c49','#6e7c42'][i]:'#9fa9aa',d<0?paint:steel);
        if(d>0)box(xx,1.013,front,.142,.044,.026,ink);
        else k.line(xx+.134,1.009,front+.063,xx+.243,1.153,front+.23,.016,metal);
      }
      for(let j=0;j<4;j++)tube(x+.958,.982+j*.024,front+.11,.153,.019,metal);
    }else{
      tube(x,1.14,front+.055,.266,.341,metal);
      tube(x,1.305,front+.055,.276,.033,pale);
      tube(x,1.342,front+.055,.037,.058,ink);
      for(const d of [-1,1])box(x+d*.283,1.211,front+.055,.113,.04,.16,ink);
      for(let j=0;j<6;j++)tube(x+.556,.986+j*.024,front+.126,.161,.022,metal);
    }
  }
  if(double){
    box(0,k.height*.5,front+.023,.681,k.height,.682,p.wall,tile,true);
    box(0,.47,front+.029,.694,.945,.696,accent,stone);
  }
  for(const side of [-1,1]){
    const x=side*(a-.751);
    box(x,1.109,b+.163,1.128,2.226,.133,p.trim,wood);
    box(x,1.578,b+.253,.752,.713,.021,'#465657',glass);
    box(x-side*.394,1.099,b+.308,.043,.292,.055,metal,steel);
  }
}
function supports(k,p){
  const {box,tube,height:h,bounds:{z0:b,z1:end,x1:a}}=k;
  if(p.id==='gh3'){
    for(const s of [-1,1]){
      box(s*(a-.114),.51,0,.057,1.024,end*2,pale,tile);
      box(s*(a-.118),.125,0,.073,.251,end*2,ink,stone);
      box(s*(a-.131),3.14,0,.104,.089,end*2,paper);
      box(s*(a-.131),2.972,0,.104,.046,end*2,'#cc8666');
    }
  }
  for(const s of [-1,1]){
    const x=s*(p.square?1.211:1.142);
    box(x,h-.14,0,.378,.285,end*2,paper,plaster);
    for(let i=0;i<3;i++){
      const z=b+3.71+i*5.539;
      if(p.id==='gh4'||p.family==='early'){
        tube(x,h/2,z,.199,h,paper,plaster);
        tube(x,.571,z,.214,1.145,p.id==='gh4'?metal:'#617261',p.id==='gh4'?steel:paint);
        for(const y of [.062,1.109])tube(x,y,z,.223,.047,ink);
        tube(x,h-.308,z,.276,.157,pale,plaster);
        k.obstacle(x,z,.422,.422);
      }else{
        box(x,h*.5,z,.358,h,.358,paper,plaster,true);
        box(x,.511,z,.372,1.026,.373,p.id==='gh3'?'#222728':p.accent,stone);
        box(x,1.059,z,.397,.076,.397,metal,steel);
      }
      if(i===1){
        box(x-s*.204,1.342,z,.066,.197,.192,paper);
        box(x-s*.206,(h+1.42)/2,z,.024,h-1.42,.024,pale);
        for(const d of [-1,0,1])box(x-s*.238,1.338,z+d*.045,.017,.064,.028,ink);
      }
    }
  }
}
export function dining(k,p){
  const {box,rng,bounds:{x1:a,z0:b,z1:end}}=k;
  kitchen(k,p);supports(k,p);
  if(p.id==='h3')chakradhar(k,a,end);
  const n=p.square?3:p.id==='gh4'?5:4;
  const stride=(end-b-6.322)/n;
  for(const dir of [-1,1]){
    for(let i=0;i<n;i++){
      const z=b+4.643+i*stride,x=dir*a*.525;
      const w=p.square?3.287:p.family==='tower'?3.494:3.967;
      table(k,x,z,w,.907,.763,p.top,p.woodTop?wood:paint);
      if(p.square||p.id==='gh3')box(x,.74,z,w+.014,.013,.921,p.accent);
      const count=p.square?3:4;
      for(let j=0;j<count;j++)for(const s of [-1,1]){
        const xx=x+(j-(count-1)*.5)*(w/count);
        const angle=(s<0?pi:0)+.118*(rng()-.5);
        const front=z+s*(.734+rng()*.093);
        const c=p.family==='early'&&p.id==='h1'?pick(k,[p.seat,'#843c34',p.seat]):p.seat;
        if(p.id==='gh3'){
          // One continuous scoop backed by four splayed legs.
          k.form('scoop',xx,.443,front,.465,.412,.448,c,paint,false,angle);
          for(const u of [-1,1])for(const v of [-1,1]){
            k.line(xx+.192*u,.013,front+.173*v,xx+.153*u,.447,front+.135*v,.025,c,paint);
          }
          k.obstacle(xx,front,.453,.46,angle,true,.876,.438);
          k.seat(xx,.463,front,angle);
        }else chair(k,xx,front,angle,c,true);
        const f=rng();
        if(f<.242){
          placeSetting(k,xx,z+s*.183,s,f<.118);
          k.meals??=[];
          k.meals.push({seat:k.seats.at(-1).anchor,x:xx,y:.765,z:z+s*.183,fed:f<.118});
        }
        else if(f<.442)tumbler(k,xx+.118,.765,z+s*.146);
      }
      if(rng()<.73){
        const xx=x+(rng()-.5)*.224;
        k.tube(xx,.918,z,.092,.303,metal,steel);
        k.tube(xx,1.069,z,.099,.024,pale,steel);
        k.tube(xx,1.086,z,.017,.019,ink,paint);
        box(xx+.134,.942,z,.035,.151,.031,metal,steel);
        for(const y of [.861,1.019])box(xx+.11,y,z,.078,.023,.027,metal,steel);
      }
    }
  }
  k.opposite(end,()=>wash(k,4.098,end+.509,p.id==='gh3'?4:3));
  cooler(k,a-.623,end-1.309,-right);
  notice(k,3.729,end-.135,pi,'MESS COMMITTEE');
}


// Chakradhar Bhawan, 31 October tour at 01:34–01:44. The dispenser
// contents are a local interaction. They are not a current menu.
function chakradhar(k,a,end) {
  const {box,sign,action,animated,movements}=k;
  const x=5.074,z=end-.578;
  const trim='#dfded4',dark='#1b2123';
  box(x,1.014,z,1.113,2.022,.743,dark,paint,true);
  box(x,1.273,z-.38,.988,1.299,.027,'#495454',glass);
  box(x,1.949,z-.387,1.051,.132,.043,'#deded1',emit);
  sign(x,1.949,z-.417,pi,.926,'SNACKS','#203638','#e3deca',.115);
  const hues=['#c83220','#eaa328','#2c714f','#416b82','#cacb94','#9c583a'];
  const names=['Salted chips','Aloo bhujia','Masala peanuts','Mint crisps','Cashews','Chocolate biscuits'];
  for(let j=0;j<5;j++){
    const y=.64+j*.242;
    box(x,y,z-.401,.981,.028,.069,metal,steel);
    for(let m=0;m<6;m++){
      const xx=x+(m-2.5)*.155;
      box(xx,y+.119,z-.404,.129,.196,.067,hues[(m+j*5)%6],paint,false,0,0,.08*Math.sin(m+j));
      box(xx,y+.163,z-.441,.106,.027,.003,'#f3deb3');
      box(xx,y+.048,z-.441,.088,.012,.004,metal,steel);
      box(xx,y+.077,z-.454,.105,.009,.005,ink,steel);
    }
  }
  box(x,.379,z-.386,.791,.207,.021,'#0e1112');
  box(x,.263,z-.414,.802,.021,.094,metal,steel);
  const packet=animated(x,.328,z-.301,()=>box(x,.328,z-.152,.213,.102,.046,hues[1]),'x');
  let n=0,t=0;
  action(x,end-1.127,'Try the snack machine',()=>{
    t=3.31;
    const label=names[n];n=(n+1)%names.length;
    return label;
  },1.396,'Coffee');
  movements.push(dt=>{
    if(t<=0)return;
    t=Math.max(0,t-dt);
    packet.turn(pi*Math.min(1,(3.31-t)/.275,t/.306));
  });
  for(const side of [-1,1]){
    for(const row of [-1,1]){
      const z=row*4.205,edge=side*(a-.227);
      box(edge,3.18,z,.321,.381,1.213,trim,paint);
      box(edge-side*.157,3.082,z,.041,.109,1.036,dark);
      for(let j=0;j<3;j++)box(edge-side*.192,3.039+j*.039,z,.086,.014,1.037,pale);
      box(edge-side*.17,3.206,z+.455,.021,.038,.084,'#91caac',emit);
      box(edge,3.331,z+.796,.083,.063,.404,paper);
    }
  }
}
