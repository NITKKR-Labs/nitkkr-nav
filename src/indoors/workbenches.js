// Interactive teaching models: fixture colours and layouts are informed by
// the institute galleries and student films. These are visual simulations.
import {paint,wood,glass,emit,steel,plaster,stone,fabric,tile,pi,right} from './kit.js';
import {chair,table,plant,notice} from './props.js';

const ink='#182430',ash='#6c746d',pale='#eee9d9',copper='#986841',red='#b63222',
  sky='#5596af',bright='#9ad9e1',teal='#287e81',sun='#edb73a',dark='#313231',light='#c1c4bc';
const names={ccn:'COMPUTING  &  NETWORKING',data:'DATA  SCIENCE',siemens:'SIEMENS  CENTRE',mechanics:'APPLIED  MECHANICS',electrical:'ELECTRICAL  MEASUREMENTS',workshop:'STUDENT  WORKSHOP'};
export const studioSpaces=Object.keys(names);

export function studioShell(k,s){
  const {bounds:{x1:w,z0:back,z1:end},height,box,sign}=k;
  if(s==='robotics'){
    box(0,.004,0,w*2-.17,.012,end*2-.19,'#387452',stone);
    for(const side of [-1,1]){
      box(side*1.279,.012,0,.094,.004,end*2-.4,'#f5cc32',paint);
      for(let j=0;j<4;j++){
        const x=side*5.716,z=back+2+j*4.086;
        box(x,height*.5,z,.421,height,.451,'#f2edce',plaster,true);
        box(x,.546,z,.435,1.092,.465,'#8e432f');
        box(x,1.224,z,.441,.266,.466,'#332d26');
        box(x,1.35,z,.458,.024,.492,light,steel);
        box(x-side*.81,height-.243,z,.716,.077,.68,pale,paint);
        box(x-side*.81,height-.29,z,.657,.034,.616,'#efefdc',emit).info=3.14;
        const zz=z+1.926;
        box(x,1.302,zz,.058,2.604,3.76,pale,paint);
        box(x-side*.041,1.731,zz,.047,1.221,3.461,'#6a8a90',glass);
        for(let i=0;i<3;i++)box(x-side*.074,1.72,zz+(i-1)*.89,.028,1.31,.049,pale);
        box(x-side*.051,.13,zz,.045,.249,3.8,dark);
        k.obstacle(x,zz,.113,3.8);
      }
    }
  }
  if(s==='chemistry'||s==='library'||s==='ccn'){
    for(const d of [-1,1]){
      const x=d*(w-.121);
      box(x,.417,0,.069,.842,end*2-.19,s==='chemistry'?'#c5c69e':s==='library'?'#89bbad':'#9eaca1',s==='chemistry'?tile:paint);
      box(x,.859,0,.078,.044,end*2-.2,s==='library'?'#65372c':light,paint);
    }
  }
  if(s==='electrical'){
    const x=w-.9;
    box(x,1.536,back+.866,.265,3.145,1.71,'#962a22',paint);
    for(let j=0;j<10;j++){
      const z=back+.697+j*1.166;
      box(x,1.623,z,.059,3.247,.059,'#973a2e',paint);
      box(x,1.765,z,.084,.045,1.183,'#973a2e',paint);
      box(x,.552,z,.119,1.03,1.201,'#623824',wood);
    }
    k.obstacle(x,back+5.852,.141,12.034);
  }
}

function display(k,title,subtitle,s){
  const {box,sign,bounds:{z0}}=k;
  const panel=s==='electrical'?'#522f24':s==='mechanics'?'#22453b':ink;
  box(0,1.762,z0+.125,6.31,2.139,.088,light,steel);
  box(0,1.762,z0+.191,6.211,2.047,.081,panel,paint);
  box(0,.721,z0+.276,6.282,.065,.211,ash,steel);
  sign(0,2.463,z0+.238,0,3.693,title,panel,pale,.449);
  sign(0,2.092,z0+.239,0,1.89,subtitle,panel,bright,.187);
  notice(k,-4.379,z0+.153,0,'PRACTICALS');
  plant(k,4.386,z0+.729,1.24);
}
function meter(k,x,y,z,r=.147){
  const back='#222226';
  k.box(x,y,z,r*2.385,r*1.964,.234,back,paint);
  k.box(x,y+.031,z+.121,r*2.1,r*1.208,.012,pale);
  const base=y-r*.336;
  for(let j=0;j<=12;j++){
    const a=j*.1583-.95,u=x+Math.sin(a)*r*.853,v=base+Math.cos(a)*r*.853;
    k.box(u,v,z+.132,.006,j%3===0?.031:.017,.006,j>=10?red:dark,paint,false,0,-a);
  }
  const needle=k.animated(x,base,z+.144,()=>{
    k.box(x,base+r*.406,z+.142,.009,r*.834,.009,red);
  },'z');
  k.tube(x,base,z+.142,.027,.017,dark,steel,0,0,right);
  for(const sign of [-1,1])k.tube(x+sign*r*.609,base-.062,z+.141,.019,.04,sign>0?red:'#343737',paint,0,0,right);
  return needle;
}
function cable(k,from,to,tone,depth=0){
  const p=t=>[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t-.174*Math.sin(pi*t),
    from[2]+(to[2]-from[2])*t+(.141+depth)*Math.sin(pi*t)];
  for(let j=1;j<=10;j++)k.line(...p((j-1)/10),...p(j/10),.008,tone,paint);
}
function bench(k,x,z,kind,index){
  const {box,tube,sign,line}=k;
  const demo=kind==='siemens',frame=demo?'#9eada9':sky;
  table(k,x,z,3.436,1.152,.837,demo?'#c4aa87':'#d6cbb2',demo?wood:paint);
  for(const s of [-1,1]){
    box(x+s*1.631,1.563,z-.433,.074,1.458,.093,frame,steel);
    box(x+s*1.631,.422,z+.51,.066,.83,.062,frame,steel);
  }
  const face=z-.366;
  box(x,1.616,z-.429,3.216,1.291,.104,demo?'#b9bbb8':'#532d20');
  box(x,2.142,face,3.164,.173,.017,demo?'#236c70':'#75a4ad');
  sign(x,2.143,face+.014,0,1.505,(demo?'STATION':'BENCH')+'   '+String(index).padStart(2,'0'),demo?teal:sky,pale,.143);
  if(demo){
    for(let i=0;i<7;i++){
      box(x,1.027+i*.148,face,3.06,.05,.047,'#9ca9ab',steel);
      box(x,1.039+i*.148,face+.022,3.06,.009,.022,dark,steel);
    }
    for(let i=0;i<4;i++){
      const u=x-1.217+.532*i;
      box(u,1.294,face+.067,.265,.238,.148,ink,paint);
      box(u,1.803,face+.066,.286,.171,.152,light,steel);
      tube(u,1.805,face+.155,.051,.042,i===2?sun:teal,paint,0,0,right);
      cable(k,[u,1.807,face+.164],[u+.334,1.279,face+.132],sky,i*.02);
    }
    box(x+.863,1.559,face+.085,.822,.741,.157,teal);
    box(x+1.176,1.383,face+.184,.15,.167,.06,sun);
    tube(x+1.176,1.383,face+.226,.06,.053,red,paint,0,0,right);
  }else{
    for(let q=-1;q<=1;q++){
      const u=x+q*.972;
      box(u,1.751,face+.018,.843,.009,.009,pale);
      box(u,1.331,face+.018,.843,.009,.009,pale);
      for(const d of [-1,1]){
        box(u+.417*d,1.54,face+.018,.009,.422,.009,pale);
        k.form('ring',u+.275*d,1.751,face+.022,.154,.154,.154,pale);
      }
      for(let j=0;j<=6;j++){
        const x0=u-.17+j*.05;
        line(x0,1.542+(j%2?.064:-.064),face+.018,x0+.05,1.542+(j%2?-.064:.064),face+.018,.006,pale);
      }
    }
  }
  const instrument=meter(k,x+(demo?.781:.093),demo?1.619:1.024,demo?face+.261:z+.117,.191);
  for(let j=0;j<2+(demo?0:2);j++){
    const u=x+(j%2?-1:1)*(j<2?.677:1.247);
    meter(k,u,1.006,z+.049);
    cable(k,[u-.061,.934,z+.164],[u-.42,1.224,face+.079],j%2?'#4778bc':red);
    box(u,.919,z+.359,.338,.139,.143,dark);
    for(const q of [-1,1])tube(u+.087*q,.927,z+.455,.032,.069,q===1?red:light,paint,0,0,right);
  }
  let target=.716;
  k.action(x,z+.548,demo?'Run demonstration':'Change dial reading',()=>{
    target=target>0?-.583:.716;return target>0?'Low reading':'High reading';
  },1.91,'Activity');
  k.movements.push(dt=>{if(Math.abs(target-instrument.angle)>.001)instrument.turn(target+(instrument.angle-target)*Math.exp(-dt*5.41));});
}


function structure(k,x,z,index){
  const {box,tube,line}=k;
  table(k,x,z,3.63,1.261,.891,'#986944',wood);
  const material=[teal,'#475765','#9c5b47'][index%3];
  // A Warren truss across twin bearing blocks, with a bob at midspan.
  for(const s of [-1,1]){
    box(x+1.46*s,1.044,z,.236,.31,.822,'#8c8d81',stone);
    tube(x+1.455*s,1.222,z,.042,.735,ash,steel,0,0,right);
    box(x,1.25,z+.267*s,3.105,.038,.041,material);
    box(x,1.911,z+.267*s,2.41,.034,.046,material);
    for(let i=0;i<10;i++){
      const a=x-1.5+i*.3;
      line(a,i%2?1.91:1.249,z+s*.267,a+.3,i%2?1.249:1.91,z+s*.267,.014,material);
      tube(a,i%2?1.91:1.249,z+.276*s,.036,.049,light,steel,0,0,right);
      if(i%2===1)box(a,1.899,z,.029,.032,.53,material);
    }
  }
  for(let i=-6;i<=6;i++)box(x+i*.236,1.294,z,.211,.041,.577,light,steel);
  const pendulum=k.animated(x,1.887,z+.39,()=>{
    line(x,1.887,z+.39,x,1.116,z+.39,.007,dark);
    k.oval(x,1.177,z+.39,.168,.159,.16,sun,steel);
  },'z');
  let time=index*1.6,active=false;
  k.movements.push(dt=>{if(active){time+=dt;pendulum.turn(Math.sin(time*3.511)*.631);}});
  k.action(x,z+.571,'Swing pendulum',()=>{
    active=!active;return active?'Pendulum in motion':'Pendulum paused';
  },1.84,'Activity');
}
function computers(k,s,monitor){
  const {box,sign,bounds:{x1:w,z0:back},rng}=k;
  const data=s==='data';
  if(data){
    const z=back+.25;
    box(0,1.391,z,5.314,.99,.023,'#142d36',glass);
    for(let i=0;i<11;i++)box(-2.51+i*.502,1.471,z+.015,.006,.802,.008,'#3c676d');
    for(let i=0;i<4;i++)box(0,1.222+i*.173,z+.018,5.021,.011,.011,'#3c676d');
    for(let i=0;i<68;i++){
      const x=rng()*4.95-2.48,y=1.387+x*.115+(rng()-.5)*.332;
      k.oval(x,y,z+.033,.041,.041,.029,i%3?'#6cbba2':'#f1a448',emit);
    }
    const fit=k.animated(0,1.39,z+.061,()=>{
      box(0,1.39,z+.061,4.98,.012,.012,'#e68155',emit);
    },'z');
    let beta=0;
    k.action(0,back+.723,'Fit the line',()=>{
      beta=beta===0?.1145:0;return beta?'Fitted least-squares example':'Reset plot';
    },2.35,'Activity');
    k.movements.push(dt=>{if(Math.abs(beta-fit.angle)>.001)fit.turn(beta+(fit.angle-beta)*Math.exp(-dt*4.9));});
  }else {
    sign(0,1.296,back+.246,0,2.405,'C C N',ink,bright,.768);
    for(let n=-1;n<=1;n++)for(const side of [-1,1]){
      const x=side*(w-.715),z=n*1.139-4.228;
      box(x,1.01,z,.958,2.02,.868,'#393f40',paint,true);
      for(let j=0;j<16;j++){
        const y=.211+j*.106;
        box(x-side*.491,y,z,.039,.096,.793,dark);
        box(x-side*.514,y,z-.163,.019,.024,.413,ash);
        for(let p=0;p<4;p++)box(x-side*.519,y,z+.116+.046*p,.017,.016,.022,
          (p+j)%3?'#94cc6a':'#ffd183',emit);
      }
    }
  }
  for(const side of [-1,1])for(let j=0;j<5;j++){
    const x=side*(data?3.36:2.916),z=back+3.255+j*2.129;
    table(k,x,z,data?3.841:3.578,.871,.77,data?'#b7835f':'#d3c2aa',wood);
    for(let i=-1;i<=1;i++){
      const u=x+i*(data?1.21:1.148);
      monitor(k,u,z-.112);
      chair(k,u+.035,z+.789,(rng()-.5)*.18,data?teal:'#4e5351',true);
      box(u+.364,.466,z,.207,.369,.396,dark,steel);
      box(u+.364,.579,z+.2,.178,.018,.009,ash);
      box(u+.418,.491,z+.209,.013,.014,.008,'#40b5c5',emit);
      box(u,.999,z+.983,.447,.352,.031,'#394542',fabric);
    }
    sign(x,.685,z+.442,0,.468,(side===1?'B':'A')+'   0'+(j+1),ink,pale,.139);
  }
}
export function studio(k,s,monitor){
  const title=names[s];
  display(k,title,s==='data'?'REGRESSION':s==='mechanics'?'STRUCTURES':'LABORATORY',s);
  if(s==='data'||s==='ccn')return computers(k,s,monitor);
  if(s==='electrical'||s==='siemens'){
    for(let c=0;c<3;c++){
      const x=(c-1)*1.598;
      k.sign(x,1.475,k.bounds.z0+.254,0,1.19,['V','A','Ω'][c],s==='electrical'?'#522f24':ink,c===0?bright:pale,.668);
    }
  }else{
    for(let j=0;j<10;j++){
      const x=-2.5+j*.5;
      k.line(x,j%2?1.874:1.041,k.bounds.z0+.254,x+.5,j%2?1.041:1.874,k.bounds.z0+.254,.011,pale,paint);
    }
    for(const y of [1.037,1.877])k.box(0,y,k.bounds.z0+.254,5.07,.013,.019,pale);
  }
  let n=0;
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const x=side*(s==='electrical'?2.976:3.264),z=k.bounds.z0+3.349+j*3.141;
    if(s==='mechanics')structure(k,x,z,n++);
    else if(s==='siemens'&&j===0){
      table(k,x,z,3.42,.916,.77,'#c6a37c',wood);
      for(const i of [-1,0,1]){
        const u=x+i*1.074;monitor(k,u,z-.163);
        chair(k,u,z+.789,0,dark,true);
        k.box(u,1.019,z+.977,.484,.498,.023,dark,fabric);
      }
    }else bench(k,x,z,s,++n);
  }
}

