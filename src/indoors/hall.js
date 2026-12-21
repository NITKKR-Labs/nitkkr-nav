import * as THREE from 'three';
import {createTable} from '../activities/index.js';
import { createKit, brick,rubber,emit,fabric,glass,leaf,paint,pi,plaster,right,steel,stone,stripe,terrazzo,tile,wood } from './kit.js';
import { chair,bed,table,books,fan,fluorescent,plant,notice,cooler,windowBay,exterior,pick,rack } from './props.js';
import {campusGym} from './gym.js';
import {buildGuestHouse} from './guesthouse.js';
import {buildHealthCentre} from './health-centre.js';
import {buildLibrary} from './library.js';
import {dining,diningPlan} from './dining.js';
import {buildLecture,lectureSize} from './lecture.js';
import {studio,studioShell,studioSpaces} from './workbenches.js';
import {workshop} from './workshop.js';
import {academicRoom,labs} from './academics.js';
import { USES,floorName } from './directory.js';
const white='#eeeae1',cream='#edd8b7',iron='#293234',steelGrey='#adb4b5',navy='#173856',mahogany='#79472e',green='#324d46',coal='#212b35';
const colors=['#4b6656','#876643','#295c77','#704941','#2c6367','#525869'];
const is=(s,...args)=>args.includes(s);
function theatre(k,s){
  const {box,sign,action,bounds:{x1:a,z0:back,z1:max}}=k;
  const wide=s==='theatre'||s==='stage';
  const podium=back+1.4;
  box(0,2.46,back+.164,a*.94,3.52,.137,coal);
  box(0,2.52,back+.255,a*.88,3.18,.093,'#f4efde',paint);
  const display=box(0,2.52,back+.313,a*.849,3.02,.025,'#9db2bc',emit);
  display.info=1.52;
  sign(0,2.6,back+.338,0,a*.76,'NIT  KURUKSHETRA|'+(s==='seminar'?(k.context.entry.label==='A25'?'S E N A T E':k.context.entry.label==='B13'?'B U S I N E S S    A D M I N I S T R A T I O N':'S E M I N A R'):'C L A S S   O F   2 0 2 6'),navy,'#edd4a1',a*.225);
  for(const d of [-1,1]) {
    for(let j=0;j<19;j++){
      box(d*(a*.494+j*a*.0254),k.height/2,back+.2+.29*Math.sin(j*2),a*.0364,k.height,.394,
        j%2?'#852b22':'#681c22',fabric,false,j*.86);
    }
    for(let j=0;j<3;j++)box(d*(a-1.06),k.height-1.04-.297*j,back+.816,.53,.26,.376,iron);
    for(let j=0;j<5;j++)box(d*(a-.108),1.36,back+3.1+j*2.73,.16,1.71,1.82,'#b88761',wood);
  }
  table(k,a*.42,podium+.16,.71,.6,1.09,mahogany);
  box(a*.42,.527,podium+.407,.701,1.044,.106,mahogany,wood);
  k.line(a*.43,1.08,podium+.142,a*.46,1.427,podium-.025,.014,iron);
  k.oval(a*.46,1.427,podium-.039,.037,.057,.121,iron);
  if(s==='stage'){
    for(let i=0;i<9;i++)box(-a+1,1.34,back+2.3+1.04*i,.086,2.68,.046,iron);
    return;
  }
  for(let row=0;row<(wide?10:6);row++){
    const z=back+4.75+row*(wide?1.21:1.06);
    for(const d of [-1,1])for(let i=0;i<(wide?8:5);i++){
      const x=d*(1.02+i*.744);
      chair(k,x,z,0,'#275d61',true,0,.62);
      box(x,.973,z+.24,.616,.415,.122,'#226368',fabric);
      for(const j of [-1,1])box(x+j*.31,.61,z,.056,.083,.36,iron);
    }
  }
  // Keep a clear centre aisle in line with the entrance.
}
function clock(k,x,y,z){
  k.tube(x,y,z,.269,.061,iron,steel,0,0,right);
  k.tube(x,y,z+.034,.229,.023,white,paint,0,0,right);
  for(let i=0;i<12;i++)k.box(x+Math.sin(i*pi/6)*.197,y+Math.cos(i*pi/6)*.197,z+.048,.009,.029,.002,iron,paint,false,0,-i*pi/6);
  const hour=k.box(x,y,z+.052,.014,.119,.005,iron);
  const minute=k.box(x,y,z+.058,.008,.2,.005,'#9a4634');
  const matrix=new THREE.Matrix4();
  let prev=-1;
  k.movements.push(()=>{
    const h=k.context.time();
    if(prev===h)return;
    function hand(t,angle,len,off){
      matrix.makeRotationZ(-angle).scale(new THREE.Vector3(off,len,.005));
      matrix.setPosition(x+Math.sin(angle)*len*.5,y+Math.cos(angle)*len*.5,z+.061+off);
      t.mesh.setMatrixAt(t.ix,matrix);t.mesh.instanceMatrix.needsUpdate=true;
    }
    hand(hour,h*pi/6,.129,.013);hand(minute,h*2*pi,.19,.008);prev=h;
  });
}
function monitor(k,x,z){
  const {box,rng}=k;
  box(x,.788,z,.28,.022,.19,'#33383b',paint);
  box(x,.924,z,.055,.276,.046,'#555455');
  box(x,1.112,z,.562,.338,.051,coal,paint);
  box(x,1.113,z+.028,.54,.303,.008,pick(k,['#224054','#233741','#182943','#274761']),emit);
  const code=['#89bdba','#faae6b','#d5dde0'];
  for(let j=0;j<11;j++)box(x-.103+Math.floor(j/3)*.014,1.22-j*.019,z+.034,.032+rng()*.24,.005,.002,pick(k,code),emit);
  box(x-.032,.785,z+.221,.38,.016,.124,iron,paint);
  k.oval(x+.224,.791,z+.222,.055,.034,.089,iron,paint);
}
function learning(k,s){
  const {box,sign,bounds:{x1:a,z0:back,z1:end},rng}=k;
  const whiteboard=is(s,'computing','seminar','office','lab');
  const front=back+.13;
  const board=whiteboard?'#e9e6de':'#244638',ink=whiteboard?navy:'#e5e5cf';
  box(0,1.743,front,5.23,1.86,.102,'#746954',wood);
  box(0,1.743,front+.054,5.131,1.788,.023,board,paint);
  box(0,.835,front+.138,5.221,.084,.178,'#795e45',wood);
  for(let i=0;i<5;i++)box(rng()*3-1.5,.892,front+.18,.071,.018,.017,white);
  clock(k,3.289,2.4,front);
  box(-1.066,1.793,front+.069,.012,1.4,.007,ink);
  box(.1,1.551,front+.069,2.634,.012,.007,ink);
  const functionY=x=>1.551+.54*Math.sin(6.7*x);
  for(let i=0;i<80;i++){
    const x=2.342*i/80;
    k.line(x-1.066,functionY(x),front+.073,x+.0293-1.066,functionY(x+.0293),front+.073,.0077,ink,paint);
  }
  sign(-1.877,2.139,front+.084,0,1.01,'y = A sin(ωt)',board,ink,.236);
  sign(1.918,2.138,front+.083,0,1.029,'T = 2π / ω',board,ink,.217);
  if(!is(s,'exam','study','library'))table(k,2.061,back+1.31,1.84,.838);
  if(s==='library'){
    for(let i=0;i<5;i++)for(const side of [-1,1]){
      const z=back+2.312+i*2.149;
      for(let j=0;j<2;j++)rack(k,(a-1.18-j*1.6)*side,z,5,1.574,mahogany);
      sign((a-2.181)*side,2.079,z+.245,0,1.283,['MECHANICS','PHYSICS','CIVIL','COMPUTING','ARTS'][i]+'    /    '+(i*2+(side>0?1:2)));
    }
    for(const d of [-1,1]){
      table(k,d*2.281,end-2.668,2.534,1.241);
      for(let i=-1;i<=1;i++){
        chair(k,d*2.281+.767*i,end-1.79,0,pick(k,colors),true);
        box(d*2.281+.767*i,.779,end-2.31,.272,.013,.191,pick(k),wood,false,rng()*.4);
      }
    }
    return;
  }
  const work=is(s,'workshop','mechanical','physics','lab','civil');
  const levels=work?3:s==='exam'?7:5;
  for(let j=0;j<levels;j++)for(const d of [-1,1]){
    const z=back+3.04+j*(2*end-4.96)/levels;
    const x=d*(a*.53);
    if(s==='exam'){
      for(let i=-1;i<=1;i++){
        const xx=x+i*1.48;
        table(k,xx,z,.796,.556,.762,'#a68358');
        chair(k,xx,z+.488,0,'#5f4939',true);
        box(xx,.775,z,.219,.012,.281,white);
      }
    }else if(work){
      table(k,x,z,3.521,1.531,.936,s==='civil'?'#c5a479':'#46555d',s==='civil'?wood:steel);
      for(const dir of [-1,1]){
        const xx=x+dir*.912;
        if(s==='civil'){
          box(xx,.975,z,1.47,.066,.974,'#ead3ae',wood);
          box(xx,1.013,z,1.23,.008,.84,white);
          box(xx,1.022,z,1.391,.012,.032,'#995831',wood,false,-.23);
          for(let q=0;q<3;q++){
            box(xx-.5+q*.22,1.022,z,.014,.006,.55,'#466276');
            box(xx-.32,1.022,z-.19+.113*q,.61,.005,.011,'#466276');
          }
        }else if(s==='physics'){
          for(const u of [-.39,.39])k.tube(xx+u,1.352,z,.019,.792,steelGrey);
          box(xx,1.757,z,.812,.031,.054,iron,steel);
          for(let n=-2;n<=2;n++){
            k.line(xx+n*.084,1.723,z,xx+n*.084,1.262,z,.004,iron);
            k.oval(xx+n*.084,1.22,z,.082,.082,.082,'#aac2c7',steel);
          }
        }else if(s==='lab'){
          box(xx,1.118,z,.738,.359,.498,'#81867d',steel);
          box(xx-.076,1.119,z+.26,.407,.26,.021,'#264141',glass);
          for(let t=0;t<37;t++)box(xx-.261+t*.01,1.114+.068*Math.sin(t*.52),z+.274,.013,.029,.005,'#7dea86',emit);
          for(let t=0;t<3;t++)k.tube(xx+.21,1.029+.086*t,z+.277,.029,.048,'#474b4b',paint,0,0,right);
        }else{
          const co=pick(k,['#59817a','#425d59','#757c78']);
          box(xx,1.068,z,.916,.259,.566,co,steel);
          for(let n=0;n<5;n++)k.tube(xx-.244+n*.131,1.378+n*.043,z,.048,.46+n*.066,steelGrey,steel);
          box(xx,1.759,z,.836,.112,.369,co,steel);
          k.form('ring',xx,1.065,z+.345,.286,.286,.286,'#ce5736',steel);
        }
      }
    }else{
      table(k,x,z,a*.69,.761,.763,s==='computing'?'#cdbba2':'#a67a52');
      for(let i=-1;i<=1;i++){
        const xx=x+i*1.063;
        if(s==='computing')monitor(k,xx,z-.109);
        if(rng()>.34&&s!=='computing')box(xx,.782,z,.301,.025,.201,pick(k),wood,false,rng()*.24);
        chair(k,xx,z+.612,0,s==='class'?'#794b2c':pick(k,colors),true);
      }
    }
  }
}

function food(k,s){
  const {box,sign,rng,tube,bounds:{x1:a,z0:back,z1:end}}=k;
  const cafe=s==='cafe'||s==='market';
  const n=cafe?3:4;
  box(0,.475,back+1.7,2*a-2.67,.956,.831,'#997153',cafe?wood:tile,true);
  box(0,.964,back+1.7,2*a-2.604,.056,.898,'#999b95',stone);
  for(let i=0;i<n;i++){
    const x=(2*i-n+1)*(a-1.01)/n;
    sign(x,2.569,back+.116,0,(a-1.33)*1.7/n,
      (cafe?['TEA & COFFEE','FRESH JUICE','SNACKS']:['RICE','DAL','ROTI','SABZI'])[i],
      cafe?['#934132',navy,'#197467'][i]:'#165756',white);
    if(!cafe){
      tube(x,1.171,back+1.6,.34,.354,steelGrey);
      tube(x,1.343,back+1.6,.36,.039,'#d3dcda');
      tube(x,1.383,back+1.6,.05,.059,iron);
      for(let j=0;j<6;j++)tube(x+.656,1+j*.024,back+1.892,.167,.022,steelGrey);
      continue;
    }
    for(let row=0;row<4;row++){
      box(x,.391+row*.491,back+.364,2.334,.052,.511,'#484b43');
      for(let j=0;j<14;j++){
        const xx=x-1.023+j*.159,zz=back+.484;
        if(i===1){
          const co=pick(k,['#f69b37','#b5af53','#ab3919','#d45b48']);
          tube(xx,.571+row*.491,zz,.049,.292,co,glass);
          tube(xx,.691+row*.491,zz,.028,.156,co,steel);
          tube(xx,.568+row*.491,zz,.051,.078,white,paint);
        }else{
          box(xx,.546+row*.491,zz,.125,.268,.119,pick(k));
          box(xx,.569+row*.491,zz+.071,.08,.042,.009,white);
        }
      }
    }
    if(i===0){
      box(x,1.262,back+1.672,1.078,.469,.571,'#313c42',steel);
      box(x,1.371,back+1.971,.855,.142,.028,iron);
      for(let j=0;j<3;j++)tube(x+.287*j-.284,1.121,back+1.94,.049,.126,white,paint);
    }
  }
  for(let i=0;i<(cafe?2:4);i++)for(const dir of [-1,1]){
    const z=back+4.395+i*(2*end-6)/(cafe?2:4),x=dir*(a*.52);
    table(k,x,z,cafe?1.963:3.86,.957,.763,cafe?'#88553a':'#e0cfad',cafe?wood:paint);
    const num=cafe?2:4;
    for(let j=0;j<num;j++)for(const side of [-1,1]){
      const xx=x+(j-(num-1)*.5)*.86;
      chair(k,xx,z+side*.746,side<0?pi:0,cafe?pick(k,colors):'#3d443f',true);
      if(rng()>.65){
        tube(xx,.779,z+.246*side,.171,.015,'#b6bec1',steel);
        tube(xx,.788,z+.246*side,.155,.009,'#899298',steel);
        tube(xx+.215,.837,z+.176*side,.049,.147,'#bdc6c8',steel);
      }
    }
  }
  cooler(k,a-.972,end-1.608,-right);
  if(s==='mess')notice(k,-2.27,end-.158,pi,'THIS WEEK');
}

function games(k,s){
  const {box,sign,tube,line,bounds:{x1:a,z0:b,z1:d}}=k;
  if(s==='games'){
    const table=createTable(k.context.field);
    k.group.add(table);
    const remove=k.dispose;
    k.dispose=()=>{table.removeFromParent();table.userData.dispose?.();remove();};
    k.tt=table;
    k.obstacle(0,0,1.56,2.76,0,true,.913,.455);
    k.action(0,1.95,'Play table tennis',()=>k.context.tableTennis(),2.69,'CirclePlay');
    for(const side of [-1,1]){
      const x=side*3.32;
      chair(k,x,.944,0,'#a14d44',true);
      chair(k,x,-.944,pi,'#a14d44',true);
      box(x,.749,0,1.022,.056,1.022,mahogany,wood,true);
      box(x,.372,0,.301,.743,.301,mahogany,wood);
      if(side<0){
        for(let i=0;i<8;i++)for(let j=0;j<8;j++){
          const xx=x+(i-3.5)*.112,zz=(j-3.5)*.112;
          box(xx,.781,zz,.112,.009,.112,(i+j)%2?coal:cream);
          if(j<2||j>5){
            const h=j===1||j===6?.073:.111;
            tube(xx,.782+h/2,zz,.027,h,j<2?iron:white,paint);
            k.oval(xx,.782+h,zz,.055,.046,.055,j<2?iron:white,paint);
          }
        }
      }else{
        box(x,.783,0,.908,.015,.908,'#d6ac76',wood);
        for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2)tube(x+i*.41,.794,j*.41,.038,.004,iron,paint);
        for(let i=0;i<17;i++)tube(x+.202*Math.cos(i*1.3),.803,.22*Math.sin(i*.97),.02,.012,i%2?coal:white,paint);
      }
    }

    return;
  }
  if(s==='sports'){
    for(const x of [-3,-2.57,0,2.57,3])box(x,.009,0,.04,.009,13.4,white);
    for(const z of [-6.67,-6.03,-2,2,6.03,6.67])box(0,.009,z,6,.009,.041,white);
    for(const x of [-3.137,3.137])tube(x,.785,0,.035,1.57,iron);
    for(let i=0;i<38;i++)box(0,.812+i*.019,0,6.29,.007,.008,iron);
    for(let i=0;i<120;i++)box(-3.106+i*.052,1.163,0,.006,.722,.005,iron);
    box(0,1.547,0,6.262,.036,.023,white);
    k.obstacle(0,0,6.31,.054);
    sign(0,3.31,b+.15,0,3.4,'NIT  /  SPORTS');
    return;
  }
}
function reception(k,s){
  const {box,action,sign,bounds:{x1:a,z1:end,z0:b},rng,height:h}=k;
  if(s==='store'||s==='shed'){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const x=(a-.73)*side,z=b+1.32+i*1.65;
      if(s==='shed'){
        const c=pick(k);
        for(const d of [-.529,.529]){
          k.form('ring',x,.363,z+d,.693,.693,.693,coal,paint,false,right);
          for(let j=0;j<6;j++)box(x,.363,z+d,.009,.686,.009,steelGrey,steel,false,0,0,j*pi/6);
        }
        for(const p of [[0,.38,-.529,.0,.682,.24],[0,.38,.529,0,.44,-.26],[0,.382,.529,0,1.042,.281],[0,.383,-.523,0,.848,-.231]]){
          k.line(x+p[0],p[1],z+p[2],x+p[3],p[4],z+p[5],.023,c,steel);
        }
        box(x,.847,z-.246,.194,.076,.282,iron);
        box(x,1.071,z+.284,.517,.03,.041,coal);
        k.obstacle(x,z,.57,1.62);
      }else{
        box(x,.26,z,.991,.52,1.15,'#997555',wood,true);
        for(let j=0;j<3;j++)box(x,.69+.32*j,z,.728,.303,.811,'#b89569',wood,false,rng()*.17);
      }
    }
    return;
  }
  if(s==='guest'||s==='home'){
    bed(k,-2.093,b+1.331,true,s==='guest'?1.84:1.23);
    table(k,2.12,b+1.316,1.771,.79);chair(k,2.109,b+2,0,navy,true);
    rack(k,2.64,end-1.8,4);
  }
  if(s==='shrine'){
    for(let i=0;i<4;i++)box(0,.142+i*.231,b+1.94,3.32-.384*i,.243,2.213-.28*i,'#e4d4b9',stone,true);
    for(let i=0;i<11;i++)k.tube(i*.19-.91,1.178,b+2.31,.037,.138,'#f7b94d',emit);
    for(let i=0;i<3;i++)box(0,.03,b+4.21+i*1.38,4.074,.03,.956,'#913e2f',stripe);
  }else if(s==='gallery'||s==='lobby'){
    for(let i=0;i<3;i++)for(const side of [-1,1]){
      const x=(a-1.67)*side,z=b+2.18+i*3.05;
      k.tube(x,h/2,z,.269,h,white,plaster);
      k.tube(x,.644,z,.282,1.292,'#adb4b2',steel);
      k.obstacle(x,z,.56,.56);
      if(s==='gallery'){
        box(x-side*.646,1.079,z,.781,.926,.906,'#905f35',wood,true);
        for(let l=0;l<=6;l++)box(x-side*.646,1.69+l*.092,z,.514,.02,.653,'#ccb998',wood,false,.256*l);
      }
    }
    notice(k,-2.153,b+.154,0);
    cooler(k,2.031,b+.55);
    clock(k,.0,2.274,b+.122);
  }else if(!is(s,'guest','home','lounge')){
    table(k,0,b+1.421,2*a-3.945,.962,.77,mahogany);
    box(0,.359,b+1.86,2*a-3.981,.673,.102,'#996d43',wood);
    for(let j=-1;j<=1;j++){
      monitor(k,j*1.42,b+1.296);
      if(s==='postal'||s==='bank'){
        box(j*1.42,1.531,b+1.833,.065,1.5,.079,steelGrey);
        k.sign(j*1.42,1.851,b+1.904,0,.813,'COUNTER '+(j+2));
      }
    }
    clock(k,-a+1.322,2.184,b+.128);
  }
  if(s!=='shrine'){
    for(const side of [-1,1])for(let i=0;i<3;i++)chair(k,side*(a-1.478),end-2.014-i*.735,side*right,side>0?'#975735':'#92a2a5',true);
  }
  if(s==='lounge'){
    box(0,1.568,b+.212,3.11,1.79,.126,iron);
    box(0,1.57,b+.294,3.015,1.69,.046,'#386686',emit);
    sign(0,1.603,b+.33,0,2.526,'CAMPUS  RADIO|NIT KURUKSHETRA','#294669');
    notice(k,3.284,b+.198,0,'CAMPUS EVENTS');
    for(let i=0;i<3;i++)chair(k,(i-1)*.83,b+3.385,0,'#975735',true,0,.74);
  }
}

export function buildHall(config){
  const guestHouse=buildGuestHouse(config);
  if(guestHouse)return guestHouse;
  const {entry:e,level,space:s,leave,chooser}=config;
  if(e.label==='B31')return buildHealthCentre(config,clock);
  if(e.label==='B21'){
    const library=buildLibrary(config);
    if(library)return library;
  }
  const lecture=(s==='class'&&({B7:'lblock',B14:'lhc',B13:'mba'})[e.label])||
    (s==='seminar'&&({A25:'senate',B13:'mba'})[e.label]);
  if(lecture){
    const [w,d,height]=lectureSize(lecture);
    const k=createKit({...config,height,bounds:{x0:-w,x1:w,z0:-d,z1:d},tiles:[w*.55,-d+1.4,3.24],strip:.69});
    k.context=config;
    buildLecture(k,config,lecture);
    return k.finish();
  }
  if(s==='workshop'&&e.label==='B38'){
    const k=createKit({...config,height:5.303,bounds:{x0:-8.23,x1:8.23,z0:-8.23,z1:8.23},tiles:[3.44,-5.71,3.905]});
    k.context=config;
    workshop(k,config);
    return k.finish();
  }
  const mess=s==='mess'?diningPlan(e):null;
  const theatreType=s==='seminar';
  const academy=studioSpaces.includes(s)||labs.includes(s)||is(s,'class','exam','workshop','mechanical','civil','computing','physics','lab','study','library');
  const outdoor=is(s,'stage','shed');
  const width=s==='gym'?6.824:theatreType?8.122:s==='mess'?7.138:s==='shed'?3.42:s==='store'?3.21:academy?6.269:s==='sports'?6.37:5.26;
  const depth=s==='gym'?8.546:is(s,'library','sports')?9.516:theatreType?9.21:s==='mess'?8.87:academy?8.17:is(s,'store','shed')?4.745:6.486;
  const height=theatreType||s==='sports'?5.97:mess?mess.height:s==='gym'?3.57:3.408;
  const k=createKit({...config,height,bounds:{x0:-width,x1:width,z0:-depth,z1:depth},tiles:[3.61,-depth+1.41,3.24],strip:.69});
  k.context=config;
  const {box,sign,action,obstacle}=k;
  const tone=mess?mess.wall:e.profile?.wall??(s==='gym'?'#eeeae3':pick(k,['#eee4d3','#ecdfc5','#e8e1d2','#ece7df']));
  const trim=mess?mess.trim:s==='library'?'#8d3e30':e.profile?.trim??(s==='gym'?'#dcdad2':pick(k,['#45372c','#326473','#504844','#754433']));
  const floor=mess?mess.floor:s==='gym'?'#62443a':s==='sports'?'#546653':e.id==='gh4'?'#a4917d':pick(k,['#8e8d85','#978f81','#837f74']);
  box(0,-.103,0,width*2+.462,.206,depth*2+.352,floor,s==='gym'?rubber:is(s,'sports','theatre')?wood:mess?.id==='gh3'?terrazzo:stone);
  if(s!=='stage')box(0,height+.115,0,width*2+.537,.23,depth*2+.449,tone,plaster);
  const ends=[-depth,depth];
  for(const z of ends){
    if(s==='shed')continue;
    if(s==='stage'&&z>0)continue;
    box(0,height*.5,z,2*width,height,.172,tone,plaster,true);
    box(0,.102,z*.988,2*width,.204,.16,'#686559',stone);
  }
  if(!outdoor){
    for(const x of [-width,width]){
      const count=Math.ceil(2*depth/3.422),span=2*depth/count;
      obstacle(x,0,.188,depth*2);
      for(let j=0;j<count;j++){
        const z=-depth+(j+.5)*span;
        if(theatreType||s==='chemistry'&&x<0){
          box(x,height*.5,z,.18,height,span,tone,plaster);
          continue;
        }
        if(s==='mess'&&height>=5){
          // Two ranks of windows above the long tables.
          const h=k.height;k.height=2.801;
          windowBay(k,x,z,span,tone,trim,{front:x<0?1:-1,drape:e.profile?.style==='brick'?['#7b3538','#c3995f']:'#b55e34'});
          k.height=h;
          box(x,2.974,z,.258,.353,span,white,plaster);
          box(x,4.976,z,.25,.51,span,tone,plaster);
          for(const u of [-1,1])box(x,3.949,z+u*span*.408,.242,1.631,span*.188,tone,plaster);
          for(let t=-6;t<=6;t++)box(x,3.937,z+t*.136,.097,1.6,.026,trim);
          box(x,4.34,z,.074,.046,span*.651,trim);
        }else windowBay(k,x,z,span,tone,trim,{front:x<0?1:-1,diamonds:s==='gym',opening:s==='gym'?span*.902:span*.626,
          sill:s==='gym'?.525:s==='robotics'?2.51:1.013,head:s==='gym'?2.969:Math.min(3.4,height-.427),drape:mess?.id==='h3'?'#164b4b':is(s,'guest','home')?'#aa764d':null});
      }
      box(x*.984,.063,.0,.107,.126,depth*2,'#6c6b63',stone);
    }
  }else{
    for(const x of [-width,width])for(let z=-depth;z<=depth;z+=2.9)box(x,height*.5,z,.154,height,.154,steelGrey,steel,true);
  }
  let i=0;
  const lightX=width*.604,lightY=Math.min(4.368,height-.362);
  const firstRow=-depth+1.63,rowStep=3.242,lampOffset=.442;
  for(let z=firstRow;z<depth-.426;z+=rowStep){
    box(0,height-.112,z,2*width,.224,.257,tone,plaster);
    for(let j=-1;j<=1;j++){
      if((theatreType||s==='sports')&&j===0)continue;
      const x=j*lightX;
      if(j!==0)fluorescent(k,x,z+lampOffset,lightY);
      if(!theatreType&&s!=='shed'&&s!=='sports'&&j===0)fan(k,x,z+.463,Math.max(.614,height-3.423));
      if(mess&&j!==0)fan(k,x,z-.453,Math.max(.612,height-3.117));
    }
    i++;
  }
  if(!outdoor){
    // The lamps hang below the beams in two banks, with fans down
    // the centre aisle. Match the analytic lights to their actual height.
    k.uniforms.tubeRows.value.set(lightX,lightY-.038,firstRow+lampOffset,i);
    k.uniforms.floorSet.value.z=firstRow+lampOffset;
    k.uniforms.floorSet.value.w=rowStep;
    for(const side of [-1,1]){
      box(side*.496,1.134,depth-.178,.979,2.262,.132,trim,wood);
      box(side*.497,1.533,depth-.269,.759,1.109,.07,'#344546',glass);
      box(side*.119,1.119,depth-.329,.031,.252,.039,steelGrey,steel);
    }
    sign(0,2.574,depth-.127,pi,1.27,'EXIT     ↗','#23614a');
    sign(0,height-.421,-depth+.241,0,Math.min(3.401,width*.66),USES[s].toUpperCase()+'|'+(config.destination?.name||e.name),navy,white,.549);
    sign(1.921,1.551,depth-.117,pi,1.11,'DIRECTORY|'+floorName(level),navy);
    plant(k,-1.838,depth-.571,.85);
  }
  action(0,depth-.22,'Leave building',leave,1.358,'LogOut');
  action(1.921,depth-.494,'Choose space',chooser,1.786,'Layers');
  studioShell(k,s);
  if(theatreType)theatre(k,s);
  else if(studioSpaces.includes(s))studio(k,s,monitor);
  else if(labs.includes(s))academicRoom(k,s,monitor);
  else if(academy)learning(k,s);
  else if(mess)dining(k,mess);
  else if(is(s,'cafe','market'))food(k,s);
  else if(s==='gym')campusGym(k);
  else if(is(s,'sports','games'))games(k,s);
  else reception(k,s);
  exterior(k,level,{court:s==='games',lawn:s==='gym'||s==='sports',sport:s==='gym'});
  k.start={x:0,z:depth-2.23,yaw:0,pitch:-.045};
  return k.finish();
}
