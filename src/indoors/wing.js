import { createKit, brick,emit,fabric,glass,leaf,paint,pi,plaster,right,steel,stone,stripe,terrazzo,tile,wood } from './kit.js';
import { chair,bed,table,books,fan,fluorescent,plant,notice,cooler,windowBay,exterior,pick } from './props.js';
import {poster} from './student-art.js';
import { roomBeds } from '../campus/residences.js';
const steelGrey='#abb3b3',white='#ebe7dc',iron='#37322c',dark='#212927',navy='#153656';
function studyDesk(k,x,z,laptop,lamp,opposite=null){
  const {box,tube,line,oval,rng}=k;
  table(k,x,z,.64,1.21,.765,'#a67b54');
  chair(k,x-.637,z-.02,-right+.063,pick(k,['#5c4638','#273a41','#783931']),true);
  if(laptop){
    box(x-.06,.778,z,.291,.016,.392,'#606b74',steel);
    box(x+.08,.887,z,.019,.222,.386,'#293039',steel,false,0,-.183);
    box(x+.067,.893,z,.008,.199,.362,'#394c57',emit,false,0,-.183);
    for(let i=0;i<7;i++)box(x+.042+.0057*i,.938-.0143*i,z-.01-i*.008,.003,.004,.14+rng()*.128,i===0?'#f3ae83':'#a7d1cf',emit,false,0,-.183);
    for(let i=0;i<5;i++)box(x-.094+.025*i,.789,z,.019,.003,.319,dark);
  }else{
    box(x-.04,.776,z,.298,.013,.381,'#ece6d4',paint,false,.05);
    for(let j=0;j<16;j++)box(x+.028-j*.009,.783,z+.076,.001,.002,.109,'#91969a');
    box(x,.797,z-.079,.137,.005,.008,'#316582',paint,false,.18);
  }
  for(let i=0;i<3;i++)box(x+.02,.78+.029*i,z-.421,.261,.024,.173,pick(k),fabric,false,rng()*.21);
  const c=pick(k);
  tube(x-.159,.83,z+.394,.051,.123,c,paint);
  tube(x-.159,.893,z+.394,.043,.006,'#473224',paint);
  k.form('ring',x-.156,.831,z+.45,.079,.079,.079,c,paint,false,right);
  if(lamp){
    const xx=x+.177,zz=z+.426;
    tube(xx,.786,zz,.087,.032,iron);
    line(xx,.78,zz,xx+.04,1.1,zz,.01,iron);
    line(xx+.04,1.1,zz,xx-.15,1.17,zz-.074,.011,iron);
    k.form('bowl',xx-.156,1.126,zz-.074,.115,.139,.114,'#1a4d4b',paint,false,0,pi-.42);
    const bulb=oval(xx-.18,1.067,zz-.074,.092,.045,.093,white,paint);
    const pos=k.uniforms.fixture.value;
    let on=false;
    k.action(x-.16,z,'Desk lamp',()=>{
      on=!on;
      const back=opposite!==null;
      pos.set(back?.28-xx:xx-.28,1.077,back?2*opposite-zz+.074:zz-.074,on?.42:0);
      bulb.mesh.setColorAt(bulb.ix,on?{toArray:(arr,i)=>{arr[i]=3;arr[i+1]=2;arr[i+2]=.8;}}:{toArray:(arr,i)=>{arr[i]=arr[i+1]=arr[i+2]=.48;}});
      bulb.mesh.instanceColor.needsUpdate=true;
      return on?'Desk lamp on':'Desk lamp off';
    },1.8,'LampDesk');
  }
}
function cupboard(k,x,z,color,face=1){
  const {box}=k;
  box(x,1,z,.778,2,.518,color,paint,true);
  for(const a of [-1,1]){
    box(x+a*.191,1.04,z+face*.271,.367,1.84,.032,color,paint);
    box(x+a*.193,1.795,z+face*.291,.327,.267,.018,color,paint);
    box(x+a*.061,1.046,z+face*.32,.014,.174,.029,steelGrey,steel);
    for(let j=0;j<5;j++)box(x+a*.192,1.846-j*.024,z+face*.302,.186,.008,.011,'#383e40',paint);
    for(const s of [.96,1.13])box(x+a*.061,s,z+face*.307,.026,.014,.055,steelGrey,steel);
  }
}
function storage(k,x,z,enclosed,h){
  const {box}=k,face='#658594',trim='#adbdbe',mocha='#413126';
  box(x,1.384,z+.057,1.131,2.736,.085,'#48606e',paint);
  for(const sign of [-1,1]){
    box(x+sign*.562,h/2,z+.284,.092,h,.596,'#dad0b5',plaster);
    box(x+sign*.52,1.36,z+.305,.02,2.704,.462,face,steel);
  }
  box(x,1.412,z+.297,.032,2.549,.46,face,steel);
  for(const u of [.117,2.126,2.694])box(x,u,z+.292,1.035,.041,.502,face,steel);
  box(x,(h+2.75)/2,z+.311,1.177,h-2.7,.57,'#e8dcbc',plaster);
  if(enclosed){
    for(const d of [-1,1])for(const [v,ht] of [[1.118,1.952],[2.412,.49]]){
      box(x+.259*d,v,z+.528,.495,ht,.038,face,steel);
      box(x+.067*d,v,z+.573,.029,.151,.046,trim,steel);
      box(x+.094*d,v-.134,z+.551,.032,.024,.016,mocha,steel);
    }
  }else{
    for(let j=1;j<5;j++){
      box(x-.26,.113+j*.419,z+.295,.492,.029,.462,face,steel);
      if(j===2)books(k,x-.26,.132+j*.419,z+.303,7);
    }
    box(x+.25,1.981,z+.337,.47,.024,.023,trim,steel);
  }
  k.obstacle(x,z+.301,1.186,.603);
}
function insideRoom(k,config,index,z,span,edge,side=1){
  const {entry:e,section}=config,profile=e.profile;
  const {box,height:h,rng,tube,form}=k;
  const num=section.start+index,beds=roomBeds(e.id,num),shared=beds>1,legacy=['h1','h2','h3'].includes(e.id);
  const h7=e.id==='h7',h4=e.id==='h4',h5=e.id==='h5';
  const bayColor=legacy?'#20658b':h7?'#5f3830':e.id==='h9'?'#387e7b':profile.trim;
  const interior=h7?'#9cbfcc':profile.wall;
  const border=z-span/2+.088,far=z+span/2-.089;
  const rx=1.39;
  box((rx+edge)*.5,h*.5,border-.089,edge-rx,h,.158,interior,plaster,true);
  if(h7){
    box((rx+edge)*.5,h-.18,border+.046,edge-rx,.357,.186,'#f3eddd',plaster);
    box(rx+.183,h*.5,border+.031,.31,h,.184,'#e8e4d9',plaster);
    box((rx+edge)*.5,.084,border+.034,edge-rx,.168,.054,'#3f3733',stone);
  }
  for(const side of [-1,1])box((rx+edge)*.5,.069,z+side*(span*.5-.101),edge-rx,.138,.032,'#777064',stone);
  const end=rx+.064;
  const roomHalf=(span-1.218)*.25;
  const style=profile.style==='brick'?brick:plaster;
  const hallColor=style===brick?profile.tone:profile.wall;
  for(const sign of [-1,1]){
    const zp=z+sign*(roomHalf+.609);
    box(rx,h/2,zp,.182,h,roomHalf*2,hallColor,style,true);
    box(rx-.103,.079,zp,.038,.158,roomHalf*2,'#706a5d',stone);
    if(e.id==='h9'){
      box(rx-.095,.752,zp,.012,1.206,roomHalf*2,'#98cabc',plaster);
      box(rx-.105,1.364,zp,.023,.041,roomHalf*2,'#5e9d93',paint);
    }
    box(rx+.099,h/2,zp,.025,h,roomHalf*2,interior,plaster);
    box(rx,1.141,z+.559*sign,.216,2.282,.084,bayColor,paint,true);
  }
  box(rx,2.237,z,.224,.109,1.193,bayColor,paint);
  box(rx,2.73,z,.197,.074,1.21,bayColor,paint);
  box(rx,(h+2.789)/2,z,.18,h-2.76,1.22,hallColor,style);
  if(h7)box(rx+.026,2.51,z,.012,.389,1.074,'#566c72',glass);
  if(h5){
    box(rx-.101,2.919,z,.037,.162,.461,'#3d3733',paint);
    k.sign(rx-.123,2.919,z,-right,.403,'ROOM   '+num,'#242623',white,.118);
  }
  // Actual ventilator grid and a small number plate, separate from the door leaf.
  for(let i=-6;i<=6;i++)box(rx,2.51,z+i*.084,.023,.404,.013,iron,steel);
  for(let j=0;j<4;j++)box(rx,2.34+j*.103,z,.017,.012,1.076,iron,steel);
  const id=section.block+' '+String(num).padStart(3,'0');
  box(rx-.104,1.721,z-.864,.064,.194,.421,iron,paint);
  k.sign(rx-.139,1.722,z-.864,-right,.398,id,navy,white,.153);
  const door=k.animated(rx,.0,z+.515,()=>{
    box(rx,1.105,z,.05,2.169,1.026,bayColor,wood);
    if(h7){
      for(const d of [-1,1]){
        box(rx-.031,1.14,z+.252*d,.029,1.95,.44,'#694538',wood);
        box(rx-.05,1.16,z+.255*d,.026,1.75,.358,'#5d392f',wood);
        box(rx-.07,1.061,z+.076*d,.028,.182,.018,'#b59d76',steel);
      }
      box(rx-.032,1.116,z,.03,2.144,.022,'#342a24',wood);
    }else box(rx-.031,1.193,z,.022,1.694,.836,bayColor,wood);
    for(const d of [-1,1]){
      box(rx+.074*d,1.071,z-.36,.022,.211,.019,steelGrey,steel);
      for(const y of [.972,1.172])box(rx+.05*d,y,z-.36,.061,.019,.02,steelGrey,steel);
    }
    box(rx-.079,1.297,z-.421,.031,.047,.151,'#b6aa84',steel);
  });
  const obstacle=k.obstacle(rx,z,.077,1.04);
  const room={id,num,z,x:rx*side,side,span,open:index===0||index%5===4,motion:door,obstacle,beds};
  const action=k.action(rx,z,'Open '+id,()=>{
    if(room.open && Math.abs(config.player.x-side*rx)<.35&&Math.abs(config.player.z-z)<.79)return 'Step clear of the door';
    room.open=!room.open;
    return (room.open?'Opened ':'Closed ')+id;
  },1.93,'DoorOpen',{room});
  room.action=action;
  let applied=-10;
  k.movements.push((dt,p)=>{
    // Doors open for an approaching visitor, including a friend in this room.
    const gap=Math.abs(p.z-z),delta=p.x*side-rx;
    if(gap<.43 && Math.abs(delta)<1.06 && p.vx*side*(delta>0?-1:1)>.5)room.open=true;
    if(config.peers?.().some(peer=>peer.indoor===config.key&&Math.abs(peer.z-z)<.49&&Math.abs(peer.x-side*rx)<.79))room.open=true;
    const wanted=room.open?-1.559:0;
    if(Math.abs(wanted-door.angle)>.001){
      const a=door.angle+Math.sign(wanted-door.angle)*Math.min(dt*4.4,Math.abs(door.angle-wanted));
      door.turn(a);
      if(Math.abs(a-applied)>.45||a===wanted){applied=a;k.redraw();}
    }
    obstacle.active=door.angle>-.89;
    action.title=(room.open?'Close ':'Open ')+id;
  });
  // Desk, individual iron bed and cupboards, with a clear centre aisle.
  const swapped=beds===1&&!h4&&(e.id==='h9'||e.id==='gh2'||(e.id==='h11'||e.id==='h10'||h7)&&num%3!==0);
  const lean=swapped?-1:1, bedside=swapped?far:border, pinWall=swapped?border:far;
  bed(k,edge-1.315,bedside+.599*lean,!(h4&&num%3===1),.928,!legacy&&rng()>.44);
  if(beds>=2)bed(k,edge-1.315,far-.57,true,.92);
  if(beds>=3)bed(k,rx+1.254,border+.599,true,.924,true);
  if(h4||h5)storage(k,rx+.76,border,h4,h);
  else if(beds<3)cupboard(k,rx+.653,border+.33,legacy?'#1c638b':h7?'#804438':pick(k,[profile.trim,'#859590','#5b7177']));
  else{
    for(let i=0;i<3;i++)cupboard(k,rx+.643+i*.815,far-.308,'#1a5f89',-1);
  }
  studyDesk(k,edge-.52,z+(shared?0:lean*.484),rng()>.29,true,side===1?null:z);
  if(beds===3){
    for(const side of [-1,1]){
      table(k,rx+2.15,z+side*.729,.57,.83,.736);
      chair(k,rx+1.528,z+side*.7,-right,profile.trim);
      box(rx+2.11,.75,z+side*.863,.309,.022,.221,pick(k),fabric,false,.143*side);
      box(rx+2.104,.765,z+side*.867,.289,.007,.215,'#d6d0bb',paint,false,.147*side);
      for(let j=0;j<8;j++)box(rx+2.189-.023*j,.771,z+side*.844,.003,.002,.118,'#787878',paint,false,.095);
    }
  }
  windowBay(k,edge,z,span,interior,bayColor,{opening:span*.592,front:-1,
    drape:e.id==='gh4'?['#ad3542','#c1a29c']:legacy?(num%2?'#783039':'#c58d25'):rng()>.26?pick(k,['#466477','#b4764f','#65243e','#c1a067','#584f58']):null});
  const light=fan(k,(rx+edge)/2+.13,z,.55,legacy?'#6e5541':'#e6e3d6');
  fluorescent(k,(rx+edge)/2,z+span*.34,h-.121);
  k.action(rx+1.56,z-.55, 'Ceiling fan',()=>{light.spinning=!light.spinning;return light.spinning?'Fan on':'Fan off';},1.13,'Fan');
  const xx=rx+.972;
  // Exposed wiring, a yellowed socket bank and hand-worn switches.
  if(h4||h5){
    if(h4)for(let j=-1;j<=1;j++){
      const vx=edge-1.37+j*.391;
      box(vx,2.797,border+.022,.316,.327,.04,'#d2c8ad',plaster);
      box(vx,2.797,border+.047,.254,.269,.018,'#2a3233',paint);
      for(const d of [-.08,0,.08])box(vx+d,2.797,border+.064,.013,.264,.016,'#757970',steel);
    }
    if(h5){
      for(const d of [-.043,.043])box(xx+d,2.02,far-.032,.018,2.38,.033,'#b5aa96');
      box(xx,1.039,far-.067,.189,.178,.055,'#d5cdb7',paint);
      fluorescent(k,xx+.056,far-.1,2.59);
    }
  }
  if(!h4&&!h5)box(xx,2.16,border+.026,.019,2.092,.021,'#bab19e');
  if(!h4&&!h5)box(xx,1.216,border+.055,.289,.167,.05,'#d9cfb7');
  if(!h4&&!h5)for(let i=-2;i<=2;i++)box(xx+i*.045,1.22,border+.089,.029,.056,.016,i===2?'#832d28':'#f4eadc');
  const print=pick(k,['music','track','sun','fest']);
  const art=(wall,pos,x,y,width,id)=>{
    const f=pos>0?0:pi,hh=width*1.314;
    box(x,y,wall+pos*.012,width+.017,hh+.023,.012,'#f1e7d3',paint);
    k.sign(x,y,wall+pos*.021,f,width,poster(id),undefined,undefined,hh);
    for(const u of [-.417,.417])box(x+u*width,y+hh*.49,wall+pos*.027,.072,.032,.005,'#cdbd95',paint,false,0,u*.31);
  };
  if(!h4||num%3!==1){
    const rails=h7||h5?1:2;
    const shelf=rng()>.53?1.465:1.577;
    const trim=legacy?'#557d82':e.id==='h9'?'#475b5a':h7?'#6f452e':'#956e4d';
    for(let i=0;i<rails;i++){
      const sy=shelf+i*.377;
      box(edge-1.326,sy,bedside+lean*.147,1.192,.049,.294,trim,wood);
      for(const u of [-.45,.45]){
        box(edge-1.326+u,sy-.108,bedside+lean*.037,.036,.207,.021,iron,steel);
        k.line(edge-1.326+u,sy-.185,bedside+lean*.047,edge-1.326+u,sy-.031,bedside+lean*.231,.012,iron,steel);
      }
      const n=5+Math.floor(rng()*10);
      books(k,edge-1.489,sy+.026,bedside+lean*.146,n,swapped?pi:0);
      if(!i&&rng()>.28)plant(k,edge-.911,bedside+lean*.158,.318,sy+.024);
    }
    if(rng()>.29)art(pinWall,-lean,edge-1.172,1.831,.621,print);
    if(beds===1&&rng()>.32)art(pinWall,-lean,edge-1.809,1.792,.403,'plan');
    const notes=Math.floor(3+rng()*7);
    for(let i=0;i<notes;i++){
      const xx=edge-1.629+.161*(i%3),yy=1.234-Math.floor(i/3)*.141;
      const co=pick(k,['#edd06e','#df8474','#a6cfbb','#e5be9b','#aed677']);
      box(xx,yy,pinWall-lean*.013,.137,.118,.006,co,paint,false,0,(rng()-.5)*.18);
      if(i%2)for(let j=0;j<3;j++)box(xx-.014,yy+.023-j*.013,pinWall-lean*.018,.033+rng()*.063,.003,.002,'#76563c');
    }
  }
  if(h7){
    const rack=rx+1.693;
    box(rack,1.688,far-.062,.86,.063,.025,'#4a7897',paint);
    for(const u of [-.282,-.096,.096,.282]){
      box(rack+u,1.689,far-.112,.028,.025,.099,'#4389a4',paint);
      box(rack+u,1.711,far-.156,.028,.054,.024,'#4389a4',paint);
    }
    if(rng()>.34){
      const bag=pick(k,['#243242','#466255','#7f3c2d']);
      k.form('cushion',rack+.11,1.311,far-.179,.369,.565,.286,bag,fabric);
      box(rack+.106,1.218,far-.303,.265,.172,.066,bag,fabric);
      box(rack+.11,1.292,far-.339,.23,.014,.009,'#908a78',steel);
      k.form('ring',rack+.101,1.593,far-.16,.163,.192,.146,iron,fabric);
    }
  }
  if(num%4===2||e.id==='gh4'||e.id==='h9'){
    // A sagging string of copper fairy lights tacked above a dorm window.
    const total=16,dy=j=>h-.29-.156*Math.sin(pi*j/total);
    for(let j=0;j<=total;j++){
      const sz=z+span*.876*(j/total-.5),x=edge-.217;
      if(j)k.line(x,dy(j-1),sz-span*.876/total,x,dy(j),sz,.0042,dark,steel);
      const glimmer=k.oval(x,dy(j)-.023,sz,.029,.045,.029,j%6?'#ffbb6b':'#fdebcc',emit);
      glimmer.info=3.68;
    }
  }
  if(e.id.startsWith('gh')||rng()>.63){
    const x=rx+1.02,zz=far-.37;
    if(beds===1){
      box(x,.443,zz,.544,.824,.496,'#e8e4d9',paint,true);
      tube(x,.524,zz-.254,.224,.036,'#454848',paint,0,0,right);
      for(let j=0;j<13;j++){
        const y=j*.032-.196;
        box(x,.524+y,zz-.282,Math.sqrt(.045-y*y)*2,.009,.02,'#a5aaa6');
      }
      for(const d of [-.15,0,.15])box(x+d,.494,zz-.286,.011,.287,.03,'#bdb6a8');
      for(const d of [-.07,.07])tube(x+d,.862,zz,.021,.036,'#566670',paint);
    }
  }
  const sandals=pick(k,[iron,'#315d69','#5e332a']);
  for(const d of [0,.133]){
    k.oval(1.084,.026,z-.862+d,.263,.04,.097,sandals,paint,-.11);
    box(1.126,.053,z-.862+d,.088,.033,.098,profile.trim,paint,false,-.11);
  }
  return room;
}

function courtyardScreen(k,style,id,level,z,bay,wall,tone) {
  const {height:h,box,tube,obstacle}=k;
  const x=-1.412;
  obstacle(x,z,.194,bay);
  if(style==='brick'&&id==='h1') tube(x,h/2,z-bay/2,.153,h,'#e0ddd3',plaster);
  else box(x,h/2,z-bay/2,.371,h,.354,style==='brick'?tone:wall,style==='brick'?brick:plaster);
  box(x,h-.129,z,.42,.265,bay,wall,plaster);
  if(style==='jali'){
    // Alternating half-bricks leave actual holes and broken shafts of sunlight.
    const cols=Math.max(4,Math.floor(bay/.238)),pitch=(bay-.25)/cols;
    box(x,.174,z,.22,.341,bay,wall,plaster);
    for(let i=0;i<12;i++){
      const y=.357+i*.207;
      box(x,y,z,.139,.068,bay-.196,tone,brick);
      for(let j=0;j<cols;j++)box(x,y+.101,z-bay/2+.121+pitch*(j+.306+(i%2)*.365),.14,.141,pitch*.468,tone,brick);
    }
  } else if(style==='gallery'){
    const pier='#ce8f80';
    box(x+.018,h*.5,z-bay/2,.428,h,.423,pier,plaster);
    box(x,.409,z,.19,.833,bay,'#d5b5a1',plaster);
    box(x,.839,z,.329,.038,bay,'#734638',stone);
    box(x+.101,.408,z,.025,.731,bay-.61,'#517885',paint);
    for(let j=0;j<3;j++){
      const y=h-.237-j*.18;
      box(x,y,z,.125,.076,bay-.24,'#efdcbd',plaster);
      for(let i=0;i<13;i++)box(x,y-.099,z+(i-6)*.226,.127,.134,.061,'#efdcbd',plaster);
    }
  } else if(style==='tower'){
    windowBay(k,x,z,bay,wall,'#d7d6cc',{sill:.79,opening:bay-.433});
  } else if(level>0||style==='round'){
    box(x,.424,z,.24,.852,bay,wall,plaster);
    box(x,.867,z,.34,.052,bay,'#aaa499',stone);
    for(const u of [-bay*.335,0,bay*.335])tube(x,.954,z+u,.022,.2,'#989895');
    box(x,1.074,z,.042,.046,bay,'#62534c',steel);
  }
}
// H9 lobby cues from the 02:12 entrance and 08:27 corridor in the
// Indivar walk. Newspaper stands use typeset decorative pages only.
function indivarLobby(k,section,edge,z1) {
  const {height:h,box}=k;
  const middle=(edge-1.45)/2,z=z1-2.088;
  box(middle,.003,z,edge+1.448,.012,4.18,'#414744',stone);
  for(let i=0;i<5;i++)box(-1.08+i*1.469,.011,z,.028,.005,4.1,'#e6dfc8',stone);
  for(const d of [-1.65,0,1.65])box(middle,.011,z+d,edge+1.363,.005,.032,'#e5e4d4',stone);
  for(const v of [-.12,0,.12])box(.261+v,h-.035,z,.053,.036,4.2,'#717b75',steel);
  box(middle,h-.18,z-.857,edge+1.6,.34,.206,'#e7dac0',plaster);
  const pine='#6c422c';
  const x=-.978;
  for(const dz of [-.462,.462]){
    const v=z+dz;
    for(const a of [-.216,.216])for(const d of [-.332,.332])box(x+a,.444,v+d,.047,.844,.056,pine,wood);
    box(x,.863,v,.622,.04,.802,pine,wood,false,0,-.133);
    box(x+.292,.861,v,.041,.125,.79,'#71452e',wood);
    box(x,.329,v,.523,.056,.735,pine,wood);
    for(const a of [-.149,0,.162])box(x-.041,.892,v+a,.451,.014,.232,'#c0b499',paint,false,0,-.133);
    box(x-.064,.912,v,.452,.02,.624,'#e0dccc',paint,false,0,-.133);
    for(let j=0;j<14;j++){
      const a=-.232+j*.026;
      for(const d of [-.148,.148]){
        box(x+a,.92-a*.134,v+d,j===0?.018:.006,.005,.19+k.rng()*.074,j===0?'#3a413d':'#939081',paint,false,0,-.133);
      }
    }
    k.obstacle(x,v,.608,.814,0,true,.895);
  }
  for(const v of [z-.437,z+.469])box(-1.31,1.781,v,.02,1.517,.032,'#267e7b',paint);
  for(const v of [-1.6,1.6])box(-1.32,1.797,z+v,.031,1.619,.028,'#2e7674');
  // A glazed division alongside the stair bay.
  for(let j=0;j<3;j++){
    const px=1.4+j*.348;
    box(px,1.12,z1-.046,.332,2.27,.096,'#efe9da',paint);
    box(px,1.514,z1-.102,.288,1.26,.022,'#8caaac',glass);
    box(px,1.765,z1-.127,.301,.034,.02,'#eeeae1',paint);
  }
}
function wingLobby(k,config,edge,z1){
  const {entry,section,change,leave,chooser}=config;
  const {box,tube,height:h}=k;
  const count=entry.levels;
  const tower=entry.profile.style==='tower';
  const z=z1-2.1;
  box((edge-1.5)*.5,h*.5,z1+.094,edge+1.69,h,.188,entry.profile.wall,plaster,true);
  box(edge,h*.5,z,.174,h,4.22,entry.profile.wall,plaster,true);
  const h9=entry.id==='h9';
  const gh1=entry.id==='gh1',gh3=entry.id==='gh3';
  windowBay(k,-1.412,z,4.18,entry.profile.wall,h9?'#2c8181':gh3?'#abb3ad':entry.profile.trim,
    {sill:gh1||gh3?.22:.9,opening:3.59,drape:gh3?'#3f7288':null});
  if(gh3){
    box(-1.266,1.376,z,.096,2.751,.109,steelGrey,steel);
    box(-1.321,2.152,z,.084,.088,3.781,steelGrey,steel);
    for(let i=-3;i<=3;i++)box(-1.301,.413,z+.51*i,.038,.655,.486,'#4c778e');
    k.sign(-1.217,2.019,z,right,1.695,'CAUVERY     /     RECEPTION','#794836',white,.294);
  }
  if(h9)indivarLobby(k,section,edge,z1);
  k.obstacle(-1.412,z,.192,4.25);
  for(const x of [-.43,.43]){
    box(x,1.12,z1-.054,.846,2.24,.1,entry.profile.trim,wood);
    box(x,1.52,z1-.124,.65,1.12,.035,'#39484b',glass);
    box(x*.21,.949,z1-.18,.027,.31,.043,'#b9b4ae',steel);
  }
  k.sign(0,2.499,z1-.033,pi,1.19,'EXIT    ↗','#17604b',white,.299);
  k.action(0,z1-.285,'Leave building',leave,1.52,'LogOut');
  const facing=z1-4.19;
  box((1.39+edge)*.5,h*.5,facing,edge-1.39,h,.17,entry.profile.wall,plaster,true);
  notice(k,2.877,facing+.132,0,entry.id==='h6'?'FANIBHUSHAN BHAWAN':'NOTICE BOARD');
  cooler(k,edge-.753,facing+.722,0);
  fluorescent(k,1.94,z);
  if(entry.id==='h6'){
    k.sign(4.232,1.53,facing+.105,0,.728,'HOSTEL  6|FANIBHUSHAN','#4d332a',white,1.25);
  }
  if(tower){
    for(const s of [-1,1]) {
      box(2.77+s*.41,1.165,z1-.14,.811,2.329,.116,'#a1a4a1',steel);
      box(2.78+s*.89,1.21,z1-.172,.161,2.42,.21,'#465260',steel);
    }
    box(2.778,2.406,z1-.12,1.93,.116,.186,'#475057',steel);
    k.sign(2.778,2.623,z1-.031,pi,1.097,'LIFT   ·   '+(section.level||'G'),dark,'#f7b657',.245);
    box(3.955,1.25,z1-.088,.149,.324,.04,'#656b6e',steel);
    for(const y of [1.198,1.312])tube(3.955,y,z1-.132,.033,.027,'#c3c4c0',steel,0,0,right);
  }else{
    // Visible stair bay marks the transition between streamed floor sections.
    for(let i=0;i<7;i++){
      const h0=(i+1)*.172;
      box(edge-2.23+i*.302,h0/2,z1-1.034,.305,h0,1.78,'#77716a',stone,true);
    }
    for(const end of [-.162,-1.94]){
      k.line(edge-2.341,.875,z1+end,edge-.17,2.129,z1+end,.034,'#7e7971');
      for(let i=0;i<4;i++)tube(edge-2.224+i*.605,.622+i*.342,z1+end,.024,.832,steelGrey);
    }
    k.sign(edge-.091,2.27,z1-1.07,-right,1.21,'FLOORS   ↑','#25436a');
  }
  k.action(2.75,z1-1.18,tower?'Call lift':'Choose floor',chooser,2.06,'Layers');
  k.action(2.6,z1-3.84,'Hostel directory',chooser,1.44,'BookOpen');
  if(entry.id.startsWith('gh'))plant(k,1.026,z1-3.85,.875);
  const next=section.index+1,hasNext=section.level<count-1||next<config.sections.length;
  const endZ=k.bounds.z0;
  const title=hasNext?'NEXT WING   →':'DIRECTORY';
  if(gh1||entry.id==='h8'){
    const trim=gh1?'#52646b':'#60483a';
    for(const d of [-1,1])box(d*1.278,h*.5,endZ-.051,.409,h,.175,entry.profile.wall,plaster,true);
    box(0,.304,endZ,2.213,.608,.19,entry.profile.wall,plaster);
    for(let j=-5;j<=5;j++)box(j*.213,1.872,endZ,.023,2.606,.069,trim);
    for(const y of [.647,1.531,2.316,h-.141])box(0,y,endZ,2.25,.046,.082,trim);
    k.sign(0,1.542,endZ+.065,0,1.727,title,navy);
  }else{
    box(0,h*.5,endZ-.08,3.179,h,.16,entry.profile.wall,plaster,true);
    k.sign(0,1.52,endZ+.032,0,1.81,title,navy);
  }
  k.action(0,endZ+.42,hasNext?'Next section':'Hostel directory',hasNext?()=>change({section:next}):chooser,1.85,'ArrowRight');
  plant(k,-.93,endZ+.46);
  if(entry.id==='gh4'){
    const width=2.768;
    box(0,.004,z,width,.013,width,'#313232',stone);
    box(0,.012,z,2.572,.007,2.572,'#ded4bf',stone);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      if((i+j)%2===0)box(i*.359,.017,z+j*.359,.35,.005,.354,'#36332e',stone);
    }
    for(const [w,y,co] of [[1.584,.021,'#232620'],[1.453,.026,'#e6ddc8'],[1.081,.031,'#282b2a'],[.661,.036,'#d0b994']])box(0,y,z,w,.006,w,co,stone,false,pi*.25);
    tube(1.225,h/2,z,.257,h,white,plaster);
    tube(1.225,.621,z,.265,1.249,'#9ca3a0',steel);
    k.obstacle(1.225,z,.52,.52);
  }
}
export function buildWing(config){
  const {entry,section}=config,p=entry.profile;
  const maxBeds=roomBeds(entry.id,section.start);
  const bay=maxBeds>=3?4.79:maxBeds===2?4.12:p.style==='tower'?3.065:3.372;
  const paired=entry.id==='h7';
  const bays=paired?Math.ceil(section.count/2):section.count;
  const depth=bay*bays,edge=maxBeds>=3?7.066:maxBeds===2?6.11:5.574;
  const first=depth/2;
  const left=paired?-edge:-1.42;
  const bounds={x0:left,x1:edge,z0:-first,z1:first+4.195};
  const k=createKit({...config,bounds,height:p.style==='tower'?3.05:3.29,tiles:[(edge+1.39)*.5,first-bay*.5,bay]});
  const {box,height:h}=k;
  const floorTone=entry.id==='gh3'?'#d4c5ae':entry.id==='gh1'?'#67615a':entry.id==='h9'?'#6b6a62':p.style==='tower'?'#a4a09a':p.style==='round'?'#87897e':'#96948c';
  box((edge+left)/2,-.092,2.097,edge-left+.31,.184,depth+4.34,floorTone,p.style==='tower'?stone:terrazzo);
  box((edge+left)/2,h+.114,2.097,edge-left+.358,.228,depth+4.41,'#ebe3d7',plaster);
  box(1.172,h-.16,2.012,.098,.078,depth+4.275,'#cac5ad',paint);
  box(1.161,h-.208,2.012,.034,.022,depth+4.275,'#706754',paint);
  if(entry.id==='gh3'||entry.id==='h8'||entry.id==='gh4')for(const d of [-1,1]){
    box(d*1.167,.003,2.091,.125,.012,depth+4.15,entry.id==='gh3'?'#603628':'#68625d',stone);
    box(d*1.061,.003,2.091,.022,.012,depth+4.08,'#733e30',stone);
  }
  const rooms=[];
  for(let j=0;j<bays;j++){
    const z=first-(j+.5)*bay;
    if(!paired){
      courtyardScreen(k,p.style,entry.id,section.level,z,bay,p.wall,p.tone);
      rooms.push(insideRoom(k,config,j,z,bay,edge));
    }else{
      rooms.push(insideRoom(k,config,2*j,z,bay,edge));
      if(2*j+1<section.count)rooms.push(k.opposite(z,()=>insideRoom(k,config,2*j+1,z,bay,edge,-1)));
      else{
        windowBay(k,-1.412,z,bay,p.wall,p.trim,{sill:1.06,opening:bay-.51});
        k.obstacle(-1.412,z,.211,bay);
      }
      box(0,h-.155,z+bay*.5,2.961,.314,.194,'#ebe9dc',plaster);
      for(const d of [-1,1])box(1.211*d,h*.5,z+bay*.5,.173,h,.323,'#efeadd',plaster);
    }
    if(entry.id==='h8'){
      box(0,h-.177,z+bay*.5,2.83,.357,.25,'#ebe4d3',plaster);
      if(j%4!==2){
        box(-1.324,h*.5,z,.176,h,bay+.004,'#e4e3d1',plaster);
        box(-1.221,.082,z,.037,.164,bay,'#544f44',stone);
      }
    }
    if(j%2===0)fluorescent(k,.21,z,h-.093,right);
    if((j+1)%4===0 && p.style!=='tower')plant(k,-.981,z-bay*.44,.79);
    if(j===0){
      const signZ=z+bay/2+.225;
      k.sign(.046,h-.531,signZ,0,1.77,
        entry.id==='h9'?section.block+'  BLOCK    →':
        entry.id.toUpperCase()+'   /   BLOCK '+section.block+'|'+(section.level?'FLOOR '+section.level:'GROUND FLOOR')+'    ·    '+section.start+' – '+section.end,
        navy,white,.439);
      for(const x of [-.652,.67])k.tube(x,h-.16,signZ-.006,.009,.331,iron);
    }
  }
  if(paired){
    const flank=-(edge+1.39)/2;
    const end=-first+(section.count%2?bay:0);
    box(flank,h*.5,end-.08,edge-1.39,h,.16,'#bad1d2',plaster,true);
    // Bound the end of the left row even when the last bay is unpaired.
    k.obstacle(-1.41,first+2.12,.19,4.36);
  }
  wingLobby(k,config,edge,bounds.z1);
  exterior(k,section.level,{court:['h6','h10','gh4'].includes(entry.id),co:p.style==='brick'?p.tone:p.wall,levels:entry.levels});
  k.rooms=rooms;
  k.start={x:0,z:first+1.964,yaw:0,pitch:-.039};
  k.aimFor=n=>{
    const r=rooms.find(r=>r.num===n);
    if(!r)return k.start;
    r.open=true;r.motion.turn(-1.559);r.obstacle.active=false;k.redraw();
    return {x:2.136*r.side,z:r.z,yaw:-right*r.side,pitch:-.13};
  };
  return k.finish();
}
