// Institute Guest House. Confirmed room totals and amenities plus the tour
// references are catalogued in research/services.md. All room numbers,
// circulation, guest artwork and allocation across storeys are invented.
import { createKit,paint,plaster,steel,wood,stone,glass,fabric,emit,right,pi,blockPrint,curtain } from './kit.js';
import { exterior,fan,fluorescent,plant,notice,table,chair,windowBay } from './props.js';
import { tumbler } from './dining.js';

const cream='#ede8dc',white='#f9f6ec',paper='#eadfca',satin='#dddad0',brass='#bf9560',metal='#a9a795',black='#25282b',
  ash='#6f6456',tan='#c9b398',oak='#885333',teak='#633521',dark='#492a1d',rose='#a14a36',green='#315748',
  navy='#1f435e',ink='#273037',pale='#d5b886';
const sides=[-1,1];
function local(k,x,y,z,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return (u,v,h,w,d,b,tone,mat=paint,tilt=0,turn=0,lean=0)=>
    k.box(x+u*c+v*s,y+h,z-u*s+v*c,w,b,d,tone,mat,false,yaw+turn,tilt,lean);
}
function cornice(k,x,z,w,yaw,depth=.16){
  const h=k.height,put=local(k,x,0,z,yaw);
  put(0,0,h*.5,w,depth,h,cream,plaster);
  put(0,0,.529,w,depth+.024,1.063,tan,stone);
  put(0,0,1.102,w,depth+.036,.064,'#986844',wood);
  put(0,0,.071,w,depth+.044,.142,'#6d5b4b',stone);
  put(0,0,h-.125,w,depth+.133,.249,white,paint);
  put(0,0,h-.243,w,depth+.172,.056,white,paint);
  k.obstacle(x,z,w,depth+.031,yaw,true,h);
}
function downlight(k,x,z,drop=.018){
  const y=k.height-drop;
  k.tube(x,y,z,.139,.041,satin,paint);
  k.tube(x,y-.023,z,.106,.023,metal,steel);
  k.tube(x,y-.039,z,.092,.011,'#fff3d4',emit).info=2.8;
}
function go(k,x,z,label,space,r=1.436){
  k.action(x,z,label,()=>k.context.change({space,level:space==='guest'?1:0}),r,'Footprints');
}
function door(k,x,z,yaw,label,color=teak,width=1.989){
  const put=local(k,x,0,z,yaw);
  put(0,0,1.182,width+.154,.112,2.362,dark,wood);
  for(const s of sides){
    const mid=s*.25*width;
    put(mid,.064,1.143,width*.481,.086,2.286,color,wood);
    put(mid,.108,1.428,width*.378,.032,1.381,'#303e40',glass);
    put(mid,.122,.421,width*.379,.043,.404,color,wood);
    put(mid,.111,.113,width*.472,.032,.158,metal,steel);
    put(s*.127,.184,1.132,.032,.038,.394,brass,steel);
    for(const y of [.937,1.331])put(s*.127,.146,y,.034,.085,.036,brass,steel);
  }
  k.sign(x+.086*Math.sin(yaw),2.528,z+.086*Math.cos(yaw),yaw,1.361,label,navy,white,.282);
  put(0,0,2.532,1.399,.166,.308,oak,wood);
}
function base(k){
  const {box,bounds:{x1:a,z0:b,z1:d},height:h,context:c}=k;
  if(c.space==='guest'){
    const far=b+3.305;
    box(0,-.087,(far+d)*.5,2*a+.278,.174,d-far,'#b9ae9e',stone);
    box((a-1.45)*.5,-.087,(b+far)*.5,a+1.45,.174,far-b,'#b9ae9e',stone);
    box((-a-1.45)*.5,-1.414,(b+far)*.5,a-1.45,.163,far-b,'#716861',stone);
  }else box(0,-.087,0,a*2+.278,.174,d*2+.278,'#b9ae9e',stone);
  box(0,h+.109,0,a*2+.278,.218,d*2+.278,cream,plaster);
  for(const z of [d,b])cornice(k,0,z,a*2,z>0?pi:0);
  for(const s of sides){
    box(s*1.313,.001,0,.092,.006,d*2,'#64402e',stone);
    box(s*1.216,.001,0,.022,.005,d*2,'#937541',stone);
  }
  door(k,0,d-.174,pi,'EXIT   ↗',oak,2.331);
  k.sign(1.816,1.577,d-.123,pi,1.018,'GUEST HOUSE|DIRECTORY',navy,white,.262);
  k.action(0,d-.194,'Leave building',c.leave,1.413,'LogOut');
  k.action(1.78,d-.311,'Choose space',c.chooser,1.395,'Layers3');
}

function register(k,x,z){
  const {box,sign,tube}=k;
  box(x,.419,z,4.733,.838,1.084,teak,wood,true);
  box(x,.856,z,4.871,.077,1.164,'#50443c',stone);
  box(x,1.024,z+.481,4.752,.353,.162,teak,wood);
  box(x,1.221,z+.481,4.856,.068,.336,'#645754',stone);
  for(let i=-26;i<=26;i++)box(x+i*.087,.432,z+.556,.031,.709,.033,oak,wood);
  for(const s of sides)box(x+s*2.284,.528,z+.556,.013,.902,.039,brass,steel);
  const put=local(k,x-.759,.898,z-.168,0);
  put(0,0,.018,.283,.232,.021,black);
  put(0,0,.132,.071,.071,.246,black);
  put(0,0,.334,.612,.053,.378,black);
  put(0,.048,.347,.555,.048,.283,ink);
  put(0,-.225,.029,.436,.157,.033,ink);
  for(const s of sides){
    const xx=x+.484+s*.135;
    box(xx,.929,z-.061,.287,.071,.374,dark,wood);
    box(xx,.961,z-.06,.264,.046,.359,paper);
    for(let i=0;i<9;i++)box(xx,.988,z-.199+i*.036,.198,.003,.003,'#847a73');
  }
  tube(x+.181,1.27,z+.487,.103,.027,ink);
  k.oval(x+.181,1.298,z+.487,.151,.1,.151,brass,steel);
  tube(x+.181,1.359,z+.487,.019,.034,brass);
  sign(x,1.016,z+.567,0,1.524,'RECEPTION',navy,paper,.263);
  k.action(x,z+1.033,'Read the guest guide',()=>{
    k.context.notify('Guest rooms on both floors. Dining is on the ground floor.');
  },1.359,'Hotel');
}
function loungeChair(k,x,z,yaw,c){
  const put=local(k,x,0,z,yaw);
  for(const s of sides){
    for(const r of sides)put(s*.306,r*.282,.143,.067,.061,.289,dark,wood);
    put(s*.315,.026,.412,.071,.659,.455,oak,wood);
    put(s*.306,.024,.623,.084,.674,.064,teak,wood);
  }
  put(0,.29,.682,.689,.143,.577,c,fabric,0,0,.11);
  put(0,-.018,.387,.601,.557,.163,c,fabric);
  k.obstacle(x,z,.684,.713,yaw,true,.96);
  k.seat(x,.469,z,yaw);
}


// Three original screen prints in the shared sign atlas. The narrow scenes
// are visible in the lobby, in the dining room and above a few of the beds.
function print(k,x,y,z,yaw,w,version=0){
  const put=local(k,x,y,z,yaw);
  put(0,0,0,w+.1,.059,w*.32+.094,dark,wood);
  put(0,.033,0,w+.042,.013,w*.32+.041,paper,paint);
  k.sign(x+.042*Math.sin(yaw),y,z+.042*Math.cos(yaw),yaw,w,{
    name:'lake-'+version,
    draw(c){
      const colors=[
        ['#e7a565','#ffe1a6','#955d40','#694844','#362e34'],
        ['#87ada6','#efe1b8','#758776','#30544e','#193a39'],
        ['#dea3a1','#fbd7b6','#8d7881','#46546e','#1a2c49']
      ][version];
      const wash=c.createLinearGradient(0,0,0,94);
      wash.addColorStop(0,colors[0]);wash.addColorStop(.96,colors[1]);
      c.fillStyle=wash;c.fillRect(0,0,512,128);
      const disk=(u,v,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(u,v,r,0,pi*2);c.fill();};
      const centre=[352,237,132][version];
      disk(centre,43,19,'#fff7d3');
      for(let i=0;i<3;i++){
        c.fillStyle=colors[2+i];c.beginPath();c.moveTo(0,92);
        for(let u=0;u<=512;u+=2)c.lineTo(u,62+i*12+7*Math.sin(u*.019+4*i+version)+1.5*Math.cos(u*.13));
        c.lineTo(512,96);c.lineTo(0,96);c.fill();
      }
      const cx=version===2?351:146;
      c.fillStyle=colors[4];
      for(const m of [-1,0,1]){
        const u=cx+m*45,v=m===0?42:57,r=m===0?20:13;
        for(const s of sides)c.fillRect(u+s*r*.73-2,v+6,4,85-v);
        c.fillRect(u-r-3,v,2*r+6,6);
        disk(u,v,r,colors[4]);c.fillRect(u-1,v-r-7,2,9);
        c.fillRect(u-r-4,76,2*r+8,16);
      }
      for(let j=0;j<176;j++){
        c.fillStyle=j%5?colors[2+j%3]:colors[1];
        c.fillRect((j*89)%512,94+(j*11)%35,2+j%23,1);
      }
      c.fillStyle='#ffe4a1';
      for(let j=0;j<12;j++)c.fillRect(centre-11+Math.sin(j*41)*6,95+j*3,18-j,1);
    }
  },dark,paper,w*.32);
}

const aisle=1.462,bay=4.184,half=7.67;
const suites=[
  ['#b76239','#7f4839','#5e3121'],['#a64433','#764a38','#603627'],
  ['#836235','#766044','#512f20'],['#2f736e','#486459','#593828']
];
function cupboard(k,x,z,shade){
  const {box}=k;
  box(x,1.573,z,1.625,3.146,.573,shade,wood,true);
  for(const y of [.082,2.264,2.354,3.108])box(x,y,z+.311,1.642,.015,.021,brass,steel);
  for(const s of sides){
    const a=x+.398*s;
    for(const [cy,h] of [[1.187,2.108],[2.722,.699]]){
      box(a,cy,z+.297,.784,h,.033,shade,wood);
      box(a-.315*s,cy,z+.343,.018,.179,.028,metal,steel);
      for(const r of sides)box(a-.315*s,cy+.088*r,z+.328,.018,.012,.031,metal,steel);
    }
    box(x+.792*s,1.59,z+.308,.015,3.089,.016,brass,steel);
  }
}
function telephone(k,x,z){
  const {box}=k;
  box(x,.621,z,.203,.047,.174,ink,paint);
  box(x-.063,.664,z,.034,.029,.165,black,paint);
  for(const s of sides)box(x-.063,.656,z+s*.067,.058,.035,.047,black);
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)box(x+.002+i*.027,.648,z-.026+j*.024,.018,.008,.013,'#b8b9ad');
}
function nightStand(k,x,z,phone,room){
  const {box,tube}=k;
  box(x,.301,z,.519,.578,.505,dark,wood,true);
  box(x,.578,z,.536,.038,.523,teak,wood);
  for(const y of [.169,.424]){
    box(x,y,z+.251,.489,.236,.033,teak,wood);
    box(x,y+.043,z+.286,.11,.019,.038,metal,steel);
  }
  if(phone){
    telephone(k,x,z);
    return;
  }
  tube(x,.622,z,.114,.046,oak,wood);
  tube(x,.824,z,.023,.402,brass);
  k.form('bowl',x,1.041,z,.303,.24,.303,'#fed399',fabric,false,0,pi);
  const {side,grade}=room;
  const lamp=room.lamp={x:side*x,z:room.z+side*(z-room.z),on:grade!=='Standard'};
  const light=tube(x,.933,z,.136,.015,'#ffe0a1',lamp.on?emit:paint);
  light.info=1.428;
  const title=()=>lamp.on?'Turn off bedside lamp':'Turn on bedside lamp';
  const sw=k.action(x,z+.223,title(),()=>{
    lamp.on=!lamp.on;
    sw.title=title();
    const surface=light.mesh.geometry.getAttribute('surface');
    surface.setX(light.ix,lamp.on?emit:paint);
    surface.needsUpdate=true;
  },1.067,'LampDesk');
}
function doubleBed(k,room,colors){
  const {box,form}=k,{z,grade}=room;
  const x=5.332,back=z-bay*.5+.149,hue=colors[2];
  const center=back+1.114;
  box(x,.248,center,1.978,.451,2.146,hue,wood,true);
  box(x,.256,center+1.088,2.016,.479,.062,dark,wood);
  for(const s of sides){
    box(x+.937*s,.284,center,.057,.479,2.202,hue,wood);
    box(x+.968*s,.73,back,.074,1.427,.099,dark,wood);
  }
  box(x,.701,back,1.945,1.363,.103,hue,wood,true);
  for(const y of [.64,1.336])box(x,y,back+.055,1.954,.071,.043,dark,wood);
  // The video shows a stepped joint between two rows of dark wood panels.
  for(let j=0;j<2;j++){
    let u=-.908;
    const stop=j?[.397,.263,.491,.334,.332]:[.291,.441,.311,.485,.289];
    for(const w of stop){
      box(x+u+w*.5,.821+j*.314,back+.068,w-.012,.303,.036,dark,wood);
      box(x+u+w*.5,.821+j*.314,back+.086,w-.052,.256,.028,hue,wood);
      u+=w;
    }
  }
  form('mattress',x,.539,center,1.91,.201,2.079,white,fabric,false,right);
  for(const s of sides){
    form('cushion',x+s*.459,.71,back+.374,.452,.176,.836,white,fabric,false,right+s*.04);
    nightStand(k,x+s*1.276,back+.281,s<0,room);
  }
  // A short folded blanket leaves a broad white area of the sheet visible.
  const fold=back+1.777;
  for(let i=0;i<2;i++)form('mattress',x,.663+i*.044,fold-.017*i,1.674-i*.034,.056,.489,colors[i],i?blockPrint:fabric);
  for(const u of [-.741,-.701,.701,.741])box(x+u,.737,fold-.019,.011,.006,.454,pale,fabric);
  if(grade!=='Standard'){
    for(const s of sides)form('cushion',x+s*.365,.802,back+.59,.379,.136,.389,colors[0],blockPrint,false,right,.893);
    print(k,x,2.118,back-.013,0,1.86,grade==='VVIP'?2:1);
  }else{
    box(x,2.463,back-.004,1.094,.036,.089,metal,steel);
    box(x,2.433,back+.013,1.039,.026,.046,white,emit).info=1.313;
  }
  const panel=x+1.253;
  box(panel,1.28,back-.008,.219,.165,.018,paper);
  for(let i=0;i<3;i++)box(panel-.061+i*.059,1.28,back+.007,.031,.039,.022,white);
}


function consoleDesk(k,z,top,grade){
  const {box,tube,oval}=k;
  const x=4.503,front=z+bay*.5-.474;
  const put=local(k,x,0,front,pi);
  put(0,0,.809,3.718,.734,.059,top,wood);
  for(const s of sides)put(s*1.76,0,.39,.066,.703,.786,top,wood);
  put(0,-.318,.555,3.512,.055,.393,dark,wood);
  k.obstacle(x,front,3.719,.734,0,true,.85);
  // A recessed minibar on one end, the other end left clear for the chair.
  put(-1.287,.026,.394,.648,.61,.788,'#b2b6ae',steel);
  put(-1.287,.292,.412,.641,.091,.722,'#b2b6ae',paint);
  put(-1.287,.355,.517,.645,.028,.024,ash);
  put(-1.043,.372,.322,.038,.033,.281,black);
  put(-.31,.044,.687,1.062,.574,.182,teak,wood);
  put(-.31,.345,.687,.21,.036,.021,metal,steel);
  put(.302,.056,.36,.055,.551,.719,dark,wood);
  put(1.023,-.113,.848,.246,.218,.029,black);
  put(1.023,-.133,.972,.044,.055,.23,ink);
  put(1.023,-.127,1.133,.554,.044,.352,black);
  put(1.023,-.101,1.14,.511,.013,.303,'#192832',glass);
  put(1.034,.154,.86,.424,.167,.023,black,paint,0,.057);
  for(let i=0;i<4;i++)put(1.046,.104+.035*i,.875,.39,.019,.009,'#4b5050',paint,0,.057);
  oval(x-.711,.862,front-.152,.058,.041,.092,ink,paint);
  const screen=local(k,5.231,0,z+bay*.5-.142,pi);
  screen(0,0,1.786,1.183,.124,.697,black);
  screen(0,.068,1.795,1.116,.019,.626,'#1d2b31',glass);
  screen(-.376,.073,1.449,.021,.015,.008,'#e15142',emit);
  screen(.321,-.033,1.127,.014,.027,.581,black);
  screen(.32,.002,1.145,.098,.031,.126,paper);
  screen(.138,.052,2.672,1.326,.233,.364,satin);
  screen(.138,.182,2.595,1.2,.026,.134,ink);
  for(let i=0;i<3;i++)screen(.138,.197,2.541+i*.045,1.177,.037,.016,metal,steel);
  screen(.138,.046,2.91,1.372,.26,.018,satin);
  screen(.12,.194,2.773,.104,.008,.019,metal);
  const kettle=x+1.196;
  box(kettle,.851,front,.647,.024,.305,tan,wood);
  tube(kettle+.116,.962,front,.083,.196,white,steel);
  tube(kettle+.116,1.064,front,.087,.021,ink,paint);
  box(kettle+.24,.971,front,.016,.115,.023,ink);
  for(const s of sides)box(kettle+.212,.97+s*.053,front,.064,.014,.023,ink);
  box(kettle+.029,1.019,front,.044,.037,.04,satin,paint,false,0,-.609);
  for(const u of [-.214,-.099])tumbler(k,kettle+u,.874,front,grade==='VVIP');
  chair(k,x-1.184,front-.693,pi-.128,top,true,0,.516);
}
function opening(k,x,z,w,opts){
  const {drape,...window}=opts,front=x>0?-1:1;
  windowBay(k,x,z,w,cream,'#d0c8b9',{front,...window});
  k.obstacle(x,z,.186,w,0,true,k.height);
  if(!drape)return;
  const span=window.opening??w*.67,rod=window.head+.124,xx=x+.274*front;
  k.box(xx,rod,z,.031,.031,span+.493,ash,steel);
  for(const s of sides){
    const width=.497+k.rng()*.309,zz=z+s*(span*.5+.141-width/2);
    const hem=.104+k.rng()*.046;
    k.form('pleat',xx,(rod+hem)*.5-.024,zz,width,rod-hem-.048,.148,drape,curtain,false,front*right);
    // Rectangular fabric tabs keep the curtain hanging naturally without a
    // full torus mesh for each eyelet across fourteen simultaneous rooms.
    for(let i=0;i<6;i++)k.box(xx,rod-.025,zz+width*((i+.5)/6-.5),.051,.104,.035,drape,fabric);
    k.box(xx,rod,z+s*(span*.5+.224),.059,.063,.043,brass,steel);
  }
}
function roomDecor(k,room,index){
  const {box,height:h}=k,{z,grade}=room;
  const colors=suites[index%suites.length];
  opening(k,half,z,bay,{sill:.537,head:2.719,opening:2.729,drape:colors[1]});
  cupboard(k,2.723,z-bay*.5+.387,colors[2]);
  doubleBed(k,room,colors);
  consoleDesk(k,z,colors[2],grade);
  for(const s of sides){
    box(4.606,h-.083,z+s*1.767,6.122,.166,.607,white,plaster);
    box(4.606,h-.147,z+s*1.467,6.121,.042,.071,satin,paint);
    box(4.604,.074,z+s*2.014,6.081,.145,.041,ash,stone);
    box(4.606,2.961,z+s*2.015,6.089,.026,.044,white,paint);
    for(const x of [2.172,4.702,6.716])downlight(k,x,z+s*1.668,.183);
  }
  const r=fan(k,4.624,z,.596,'#c9bba6');
  r.spinning=index%4!==2;
  box(1.587,1.322,z+.963,.063,.163,.179,white);
  for(const u of [-.039,.039])box(1.627,1.322,z+.963+u,.029,.054,.031,ash);
  const label=()=>r.spinning?'Stop the ceiling fan':'Start the ceiling fan';
  const sw=k.action(1.993,z+.977,label(),()=>{r.spinning=!r.spinning;sw.title=label();},.823,'Fan');
  if(grade==='VVIP'){
    loungeChair(k,6.894,z+1.533,.964,colors[1]);
    box(5.356,.009,z-.471,3.088,.018,2.554,colors[1],blockPrint);
  }
}
function guestDoor(k,room){
  const {box,height:h}=k,{z,id,side,grade}=room;
  const x=aisle,w=1.137;
  for(const s of sides){
    const width=(bay-w)/2;
    cornice(k,x,z+s*(width+w)/2,width,right);
    box(x,1.155,z+s*.594,.277,2.311,.066,teak,wood);
    box(x,1.175,z+s*.634,.23,2.351,.039,white);
  }
  box(x,(h+2.292)*.5,z,.178,h-2.292,w,cream,plaster,true);
  box(x,2.286,z,.269,.093,1.235,teak,wood);
  box(x,2.351,z,.234,.037,1.286,white);
  box(x,.009,z,.307,.014,1.129,ash,stone);
  box(x-.127,1.617,z+.883,.068,.237,.427,brass,steel);
  k.sign(x-.166,1.617,z+.883,-right,.408,id+(grade==='Standard'?'':'|'+grade),grade==='Standard'?dark:navy,paper,.216);
  box(x-.122,1.254,z+.752,.051,.136,.104,paper);
  box(x-.159,1.254,z+.752,.022,.058,.038,metal,steel);
  const hinge=z-w*.5;
  const leaf=k.animated(x,0,hinge,()=>{
    box(x,1.126,z,.062,2.234,w-.019,teak,wood);
    box(x,1.126,z,.074,2.155,w-.1,dark,wood);
    box(x,1.126,z,.078,2.136,w-.129,'#68402b',wood);
    for(const face of sides){
      box(x+face*.048,1.026,z+.441,.026,.191,.079,metal,steel);
      box(x+face*.086,1.059,z+.445,.089,.032,.03,metal,steel);
      box(x+face*.128,1.059,z+.372,.032,.035,.167,metal,steel);
    }
  });
  const blocker=k.obstacle(x,z,.084,w,0,true,2.236);
  room.open=false;
  const prompt=()=> (room.open?'Close ':'Open ')+id;
  let direction=1;
  const set=v=>{
    if(v)direction=k.context.player.x*side>x?-1:1;
    room.open=v;act.title=prompt();
  };
  const act=k.action(x,z,prompt(),()=>{
    const p=k.context.player;
    const offset=(p.x*side-x)*direction;
    if(room.open&&offset>=-.283&&offset<w+.281&&Math.abs(p.z-z)<.816)return 'Step clear of the door';
    set(!room.open);
  },1.599,'DoorOpen');
  k.movements.push((dt,p)=>{
    // A walker heading straight into a door can enter using only the stick.
    // Passing down the corridor keeps neighbouring rooms closed.
    const offset=side*p.x-x;
    if(!room.open&&Math.abs(p.z-z)<.426&&Math.abs(offset)<(offset>0?1.86:.918)&&offset*p.vx*side<-.095)set(true);
    const goal=room.open?direction*right:0;
    if(leaf.angle===goal)return;
    const angle=leaf.angle+Math.sign(goal-leaf.angle)*Math.min(dt*5.916,Math.abs(leaf.angle-goal));
    const c=Math.cos(angle),s=Math.sin(angle);
    // Rotate the collider with the leaf so the camera also sees the open door.
    blocker.x=side*(x+s*w*.5);blocker.z=z+side*(c-1)*w*.5;
    blocker.c=c;blocker.s=s;
    leaf.turn(angle);
    if(angle===goal)k.redraw();
  });
}


function waitingBench(k,x,z,yaw,n=3){
  const put=local(k,x,0,z,yaw),c=Math.cos(yaw),s=Math.sin(yaw);
  const width=n*.594;
  put(0,.034,.334,width,.094,.103,ash,steel);
  for(const u of [-.36,.36]){
    put(width*u,.031,.154,.077,.087,.325,metal,steel);
    put(width*u,0,.039,.063,.482,.069,metal,steel);
  }
  for(let i=0;i<n;i++){
    const u=(i-(n-1)/2)*.594;
    k.form('scoop',x+c*u,.449,z-s*u,.558,.503,.541,'#a3a8a5',steel,false,yaw);
    for(let j=0;j<7;j++)put(u,.188,.605+j*.035,.371,.008,.013,ash,steel,0,0,.12);
    k.seat(x+c*u,.46,z-s*u,yaw);
  }
  k.obstacle(x,z,width,.553,yaw,true,.962);
}
function foyer(k,first,upper){
  const {box,height:h,bounds:{z1:d}}=k;
  const span=(d-first)/(upper?1:2);
  for(const s of sides){
    for(let i=0;i<(upper?1:2);i++){
      const z=first+span*(i+.5);
      opening(k,s*half,z,span,{sill:.55,head:2.825,opening:span*.742});
      downlight(k,s*5.793,z);
      if(!upper)fan(k,s*3.602,z+1.14,.59);
    }
  }
  if(upper){
    door(k,4.36,d-.184,pi,'RECEPTION   ↓',oak);
    go(k,4.36,d-.619,'Return to reception','lodge');
    notice(k,-4.44,d-.147,pi,'GUEST HOUSE');
    waitingBench(k,-4.298,d-.576,0);
    for(const s of sides)plant(k,s*6.917,d-.712,1.312);
    fluorescent(k,0,d-1.163);
    return;
  }
  // The west bay of this row is open behind the reception desk.
  const z=first-bay;
  opening(k,-half,first-bay/2,bay,{sill:.817,head:2.7});
  cornice(k,-aisle,first-bay*.5,bay,right);
  for(let i=0;i<3;i++){
    const x=-6.756+i*1.617;
    box(x,1.015,z+.38,1.551,2.029,.497,teak,wood,true);
    for(let j=0;j<2;j++){
      const xx=x+(j-.5)*.754;
      box(xx,1.047,z+.627,.725,1.911,.036,oak,wood);
      box(xx-.284*(j*2-1),1.126,z+.665,.019,.246,.052,metal,steel);
    }
  }
  register(k,-4.528,12.346);
  chair(k,-5.287,10.769,pi-.186,green,true);
  // A blue canopy marks the check-in counter above the side passage.
  for(const s of sides){
    const x=-4.528+s*2.276;
    k.tube(x,h*.5,first,.17,h,satin,plaster);
    k.tube(x,.125,first,.201,.249,ash,stone);
    k.obstacle(x,first,.341,.341,0,true,h);
  }
  box(-4.528,h-.331,first,5.832,.662,.449,white,plaster);
  k.sign(-4.528,h-.371,first+.226,0,4.075,'INSTITUTE GUEST HOUSE|NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA',navy,paper,.491);
  for(let i=0;i<3;i++)downlight(k,-6.601+2.041*i,first,.679);
  door(k,3.57,first+.158,0,'DINING HALLS',teak);
  go(k,3.57,first+.653,'Visit the dining halls','mess');
  print(k,6.141,1.827,first+.126,0,2.131,1);
  k.sign(0,2.829,first+.144,0,2.514,'GUEST ROOMS   ↑   |STAIRS AT FAR END',navy,white,.483);
  box(0,2.83,first+.106,2.554,.523,.071,metal,steel);
  for(const s of sides){
    box(s*.943,3.236,first+.122,.02,.362,.021,ash,steel);
    plant(k,s*1.684,first+1.855,1.127);
    downlight(k,s*1.606,first+2.968);
    downlight(k,s*1.606,first+7.258);
  }
  waitingBench(k,6.994,16.481,right,4);
  plant(k,6.891,18.779,1.283);
  plant(k,6.493,12.434,1.01);
  notice(k,4.693,d-.147,pi,'CAMPUS EVENTS');
  print(k,-4.652,1.753,d-.147,pi,3.124,0);
  const nook=17.854;
  box(-4.949,.011,nook,3.784,.022,3.697,'#8c5745',blockPrint);
  for(const s of sides){
    loungeChair(k,-5.583,nook+s*1.261,s===1?-.351:pi+.325,rose);
    loungeChair(k,-4.472,nook+s*1.261,s===1?.231:pi-.213,green);
  }
  table(k,-5.001,nook,1.773,.829,.479,oak);
  for(let i=0;i<3;i++)box(-5.534,.492+.017*i,nook,.378,.013,.268,[dark,green,paper][i],paint,false,i*.053);
  plant(k,-4.641,nook,.356,.481);
  tumbler(k,-5.128,.482,nook+.154,true);
  plant(k,-6.872,d-.761,1.454);
  waitingBench(k,-4.427,14.147,pi);
}

const stairWidth=2.182,run=.322,steps=8,landing=1.328,stepRise=landing/steps,foot=1.45;
function stairs(k,upper){
  const {box,bounds:{z0:b},height:h}=k;
  const sign=upper?-1:1,z=b+3.305/2,edge=stairWidth*.5;
  const top=foot+steps*run;
  if(upper){
    // The upper kit has a cut-out floor for the descending half-flight.
    for(const s of sides){
      box(-(foot+half)*.5,-.113,z+s*(3.305+stairWidth)*.25,half-foot,.226,(3.305-stairWidth)*.5,'#aba69a',stone);
      box(-(foot+half)*.5,-.657,z+s*edge,half-foot,1.336,.085,tan,plaster,true);
    }
    box(-half,-.668,z,.174,1.348,3.305,cream,plaster,true);
  }
  for(let j=0;j<steps;j++){
    const x=-foot-(j+.5)*run,y=sign*stepRise*(j+1);
    const low=upper?-landing-.16:-.05;
    box(x,(y+low-.042)*.5,z,run,y-low-.042,stairWidth,'#c9c5b9',stone);
    box(x,y-.021,z,run+.016,.042,stairWidth,ash,stone);
    for(const offset of [.037,.062])box(x+sign*(run*.5-offset),y+.001,z,.007,.003,stairWidth,metal,steel);
  }
  const y=landing*sign;
  box(-(half+top)*.5,y-.066,z,half-top,.132,stairWidth,'#c9c2b8',stone);
  if(!upper)box(-(half+top)*.5,(y-.132)*.5,z,half-top,y-.132,stairWidth,cream,plaster);
  for(const s of sides){
    const zz=z+s*(edge-.024);
    for(let j=0;j<=steps;j++){
      const x=-foot-j*run,rise=sign*stepRise*j;
      k.tube(x,rise+.381,zz,.024,1.042,metal,steel);
    }
    k.line(-foot,.902,zz,-top,y+.902,zz,.054,dark,wood);
    k.line(-top,y+.902,zz,-half,y+.902,zz,.054,dark,wood);
    for(let j=0;j<5;j++)k.tube(-top-.667*(j+1),y+.45,zz,.026,.902,metal,steel);
    k.obstacle(-(foot+half)*.5,zz,half-foot,.144,0,true,h+1.44,(h-1.44)*.5);
    // Keep the narrow strip behind the rail out of the route.
    k.obstacle(-(foot+half)*.5,z+s*(3.305+stairWidth)*.25,half-foot,(3.305-stairWidth)*.5,0,true,h+1.44,(h-1.44)*.5);
  }
  k.ground=(x,v)=>{
    if(x>=-foot||Math.abs(v-z)>edge)return 0;
    return sign*Math.min(steps,Math.ceil((-x-foot)/run))*stepRise;
  };
  const text=upper?'RECEPTION   ↓':'GUEST ROOMS   ↑';
  const target=upper?'lodge':'guest';
  const put=local(k,-half+.126,y,z,right);
  put(0,0,.994,1.437,.066,1.986,dark,wood);
  put(0,.044,.972,1.295,.046,1.949,teak,wood);
  put(0,.079,1.274,1.164,.023,.851,'#3a4848',glass);
  put(.466,.122,.794,.038,.112,.238,brass,steel);
  k.sign(-half+.227,1.368+y,z,right,1.124,text,navy,white,.252);
  k.action(-5.615,z,upper?'Go down to reception':'Go upstairs to the guest rooms',
    ()=>k.context.change({space:target,level:upper?0:1}),2.049,'Footprints',{y});
  k.sign(0,2.952,b+.216,0,2.195,upper?'←   GROUND FLOOR':'←   FIRST FLOOR',navy,white,.354);
  downlight(k,-5.246,z);
}
function corridor(k,upper){
  const {box,height:h,bounds:{z0:b}}=k;
  const first=b+3.305+7*bay;
  foyer(k,first,upper);
  stairs(k,upper);
  const zEnd=b+3.305/2;
  door(k,0,b+.164,0,'DINING HALLS',metal);
  go(k,0,b+.582,'Visit the dining halls','mess');
  waitingBench(k,4.492,b+.713,pi);
  print(k,4.471,1.878,b+.116,0,2.466,2);
  plant(k,6.525,b+.811,1.188);
  downlight(k,4.494,zEnd);
  fluorescent(k,0,zEnd);
  for(const s of sides){
    if(s===1)opening(k,half,zEnd,3.305,{sill:.726,head:2.74});
    else cornice(k,-half,zEnd,3.305,right);
    for(let j=0;j<=7;j++){
      if(!upper&&s<0&&j===0)continue;
      box((aisle+half)*.5*s,h*.5,first-j*bay,half-aisle+.031,h,.128,cream,plaster,true);
    }
  }
  // Reception occupies one bay on the ground floor. The two storeys
  // otherwise use the same module to fit the public room totals.
  k.guestRooms=[];
  for(let j=0;j<7;j++){
    const z=first-(j+.5)*bay;
    downlight(k,0,z);downlight(k,0,z-1.993);
    for(const s of [1,-1]){
      if(!upper&&j===0&&s<0)continue;
      const index=k.guestRooms.length+1;
      const id=(upper?'F':'G')+String(index).padStart(2,'0');
      const grade=upper?(index>12?'VVIP':index>8?'VIP':'Standard'):index===13?'VIP':'Standard';
      const room={id,grade,z,side:s};
      k.guestRooms.push(room);
      const build=()=>{guestDoor(k,room);roomDecor(k,room,index+(upper?0:1));};
      if(s===1)build();else k.opposite(z,build);
    }
  }
  const light=k.uniforms.fixture.value;
  k.movements.push((dt,p)=>{
    const room=k.guestRooms.find(q=>p.x*q.side>aisle&&Math.abs(p.z-q.z)<bay*.5);
    const lamp=room?.lamp;
    if(lamp)light.set(lamp.x,.978,lamp.z,lamp.on?1.078:0);
    else light.w=0;
  });
  k.start=upper?{x:2.759,z:k.guestRooms[0].z+.342,yaw:-1.238,pitch:-.123}:
    {x:.305,z:18.891,yaw:.319,pitch:-.061};
}


// Guest dining is separate from the hostel mess. Two small halls open
// directly off the same passage, with a long group table beyond them.
const servingHeight=.795;
function cover(k,x,z,s,formal){
  const {box,tube}=k,y=servingHeight;
  const plate=formal?'#f2ebdc':'#e2dfcf';
  tube(x,y+.011,z,.168,.018,plate,paint);
  tube(x,y+.022,z,.155,.007,formal?brass:'#7b9190',paint);
  tube(x,y+.028,z,.151,.008,plate,paint);
  box(x-.208,y+.009,z,.062,.015,.18,formal?rose:green,fabric,false,.067);
  k.line(x+.204,y+.015,z+s*.092,x+.204,y+.015,z-s*.051,.005,metal);
  k.oval(x+.204,y+.016,z-s*.083,.038,.008,.057,metal,steel);
  if(formal||k.rng()>.639)tumbler(k,x+.121,y,z-s*.197,formal);
}
function tureen(k,x,z,y,hue){
  const {tube,oval,box}=k;
  tube(x,y+.022,z,.206,.044,ash);
  k.form('bowl',x,y+.116,z,.444,.156,.444,metal,steel);
  tube(x,y+.185,z,.227,.022,white,steel);
  oval(x,y+.192,z,.437,.175,.437,metal,steel);
  tube(x,y+.292,z,.035,.047,hue,paint);
  for(const s of sides)box(x+s*.237,y+.156,z,.101,.027,.118,ink);
}
function diningTable(k,x,z,color,formal=false){
  const {box}=k,w=formal?6.348:2.411,d=formal?1.569:1.304;
  const n=formal?6:2,y=servingHeight;
  table(k,x,z,w,d,y,formal?dark:teak);
  for(const s of sides){
    for(let j=0;j<n;j++){
      const xx=x+(j-(n-1)*.5)*(formal?.962:1.103);
      const zz=z+s*(d*.5+.307);
      if(formal)loungeChair(k,xx,zz,s<0?pi:0,color);
      else{
        const turn=(k.rng()-.5)*.129+(s<0?pi:0);
        chair(k,xx,zz,turn,color,true,0,.516);
      }
      cover(k,xx,z+s*(d*.5-.243),s,formal);
    }
  }
  box(x,y+.009,z,w+.008,.016,.386,color,blockPrint);
  for(const s of sides){
    box(x+s*(w*.5+.006),y-.223,z,.021,.439,.386,color,blockPrint);
    box(x+s*(w*.5+.022),y-.396,z,.009,.019,.38,pale,fabric);
  }
  if(formal){
    for(const j of [-2,-1,1,2])tureen(k,j*.846,z,y+.016,rose);
    plant(k,x,z,.414,y+.016);
  }else{
    for(const u of [-.064,.064]){
      k.tube(x+u,y+.074,z,.034,.11,u>0?paper:ash,paint);
      k.tube(x+u,y+.135,z,.034,.015,metal,steel);
    }
  }
}
function sideboard(k,x,z,w){
  const {box,tube}=k;
  box(x,.464,z,w,.928,.806,teak,wood,true);
  box(x,.946,z,w+.064,.061,.876,'#635346',stone);
  const span=(w-.1)/4;
  for(let i=0;i<4;i++){
    const xx=x+(i-1.5)*span;
    box(xx,.473,z+.415,span-.034,.797,.029,oak,wood);
    box(xx,.733,z+.451,.119,.018,.038,brass,steel);
    if(i===0){
      for(let j=0;j<7;j++)tube(xx,.993+j*.019,z,.183,.023,white,paint);
    }else tureen(k,xx,z,.982,teak);
  }
}
function pendant(k,x,z){
  const y=k.height;
  k.tube(x,y-.067,z,.112,.129,ash);
  k.tube(x,y-.484,z,.011,.844,ash);
  k.form('bowl',x,y-.924,z,.581,.306,.581,oak,wood,false,0,pi);
  k.tube(x,y-1.071,z,.296,.019,brass);
  k.tube(x,y-1.089,z,.267,.024,'#ffe0a3',emit).info=2.293;
}
function dining(k){
  const {box,height:h,bounds:{x1:a,z0:b,z1:d}}=k;
  const wall=-2.582,gap=.982,center=1.761;
  for(const s of sides){
    const name=s<0?'DINING HALL   I':'DINING HALL   II',tone=s<0?green:rose;
    const width=a-gap;
    cornice(k,s*(width*.5+gap),wall,width,0);
    cornice(k,aisle*s,(wall+center-gap)*.5,center-gap-wall,right);
    cornice(k,aisle*s,(center+gap+d)*.5,d-center-gap,right);
    box(s*aisle,(h+2.459)*.5,center,.201,h-2.459,gap*2,cream,plaster,true);
    box(s*aisle,2.443,center,.279,.095,gap*2+.134,teak,wood);
    for(const q of sides){
      box(s*aisle,1.214,center+q*gap,.245,2.427,.091,teak,wood,true);
      box(s*aisle,1.224,center+q*(gap+.034),.297,2.431,.027,brass,steel);
    }
    k.sign(s*(aisle-.116),2.726,center,-s*right,1.718,name,tone,white,.338);
    k.sign(s*(aisle-.123),1.59,center+1.754,-s*right,1.161,name,tone,white,.302);
    const w=(d-wall)/3;
    for(let j=0;j<3;j++){
      const z=wall+(j+.5)*w;
      opening(k,s*a,z,w,{sill:.855,head:2.792,drape:s<0?'#65775e':'#87503f'});
      for(const u of [3.365,7.104]){
        diningTable(k,s*u,z,tone);
        fluorescent(k,s*u,z,h-.242);
      }
      fan(k,s*5.248,z,.671);
    }
    print(k,s*5.273,1.907,wall+.121,0,2.848,s<0?1:2);
    k.sign(s*5.273,2.742,wall+.118,0,2.116,name,tone,white,.359);
    print(k,s*5.347,1.943,d-.128,pi,2.919,s<0?2:1);
    const roomSpan=wall-b;
    for(let j=0;j<2;j++)opening(k,s*a,b+(j+.5)*roomSpan*.5,roomSpan*.5,
      {sill:.719,head:2.774,drape:'#834632'});
    sideboard(k,s*5.814,b+.678,3.706);
    k.sign(s*5.814,1.901,b+.118,0,1.577,s<0?'BREAKFAST':'DINNER',green,paper,.27);
    plant(k,s*(a-.813),b+.749,1.254);
    plant(k,s*6.238,wall-.785,1.087);
    for(let j=0;j<2;j++)downlight(k,s*5.481,b+1.691+j*4.235);
    fan(k,s*5.827,b+3.773,.584);
    box(s*gap,1.217,wall,.097,2.433,.257,teak,wood,true);
    box(s*gap,1.212,wall+.138,.041,2.38,.029,brass,steel);
  }
  box(0,(h+2.437)*.5,wall,gap*2,h-2.437,.219,cream,plaster,true);
  box(0,2.443,wall,gap*2+.135,.119,.264,teak,wood);
  k.sign(0,2.771,wall+.131,0,1.923,'VIP DINING',navy,paper,.383);
  const event=b+3.721;
  print(k,0,1.888,b+.136,0,3.833,0);
  diningTable(k,0,event,rose,true);
  for(const x of [-2.077,0,2.077])pendant(k,x,event);
  k.uniforms.fixture.value.set(0,h-1.133,event,1.054);
  for(let j=0;j<4;j++)downlight(k,0,wall+1.609+j*3.194);
  k.sign(-aisle+.126,1.688,d-1.529,right,1.517,'RECEPTION   ↗',navy,paper,.337);
  go(k,-aisle+.454,d-1.528,'Return to reception','lodge',1.12);
  k.start={x:1.013,z:center+.132,yaw:-1.519,pitch:-.091};
}

export function buildGuestHouse(config){
  if(config.entry.label!=='B16'||!['lodge','guest','mess'].includes(config.space))return null;
  const dine=config.space==='mess',upper=config.space==='guest';
  const a=dine?9.158:half,d=dine?10.223:upper?17.943:21.406;
  const k=createKit({...config,height:3.47,bounds:{x0:-a,x1:a,z0:-d,z1:d},
    tiles:dine?[3.617,-.445,4.268]:[4.616,-d+3.305,bay*.5],strip:.88});
  k.context=config;
  base(k);
  if(dine)dining(k);else corridor(k,upper);
  exterior(k,config.level,{lawn:true,levels:2});
  return k.finish();
}
