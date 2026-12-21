// Institute Health Centre. Furnishings follow the institute photographs
// (services.md, pp. 3–5). This is an interpreted, connected ground floor.
// The directory selects a starting view without splitting visitors into
// different multiplayer rooms. No patient files or medical prompts.
import {createKit,paint,plaster,stone,steel,wood,glass,fabric,terrazzo,tile,emit,right,pi} from './kit.js';
import {chair,table,fan,plant,exterior,fluorescent,windowBay,notice,cooler} from './props.js';
const white='#f3f0e5',linen='#f8f6ec',light='#e4e2d9',grey='#a8b0b4',bronze='#6a5644',
 black='#303438',silver='#b2b7b5',chrome='#d5dbdc',blue='#204c95',turquoise='#2fb2c7',
 cabinet='#94a9a4',green='#335e53',honey='#b89057',navy='#19466b',curtain='#e6bc75',rust='#994c3c';
const w=9.12,h=3.45,d=10.32,span=6.88,hall=1.763,sides=[-1,1];
const bays=[
  ['ward','Ward 1',-1,-span],['ward2','Ward 2',1,-span],
  ['dental','Dental room',-1,0],['pathology','Laboratory',1,0],
  ['office','Consultation',-1,span],['dispensary','Pharmacy',1,span]
];
// Door and transom at the end of each short passage. The side facing
// the waiting area has a window for the dispensary counter.
function partition(k,side,z,label,opening){
  const x=hall*side,{box}=k;
  const inside=x-side*.095;
  for(const v of sides){
    const len=span/2-opening*.5;
    const c=z+v*(opening*.5+len*.5);
    box(x,h/2,c,.138,h,len,white,plaster,true);
    box(inside,.687,c,.057,1.374,len,'#d4c3aa',tile);
    box(inside,.065,c,.063,.129,len,bronze,stone);
    box(inside,1.375,c,.069,.041,len,bronze,wood);
    box(x,1.134,z+v*opening*.5,.202,2.268,.068,bronze,wood);
    box(x-side*.04,1.162,z+v*(opening*.5-.016),.144,2.316,.034,'#b69879',wood);
    box(x+side*.078,.56,c,.028,1.12,len,z<0?'#b99488':'#d6cdbd',terrazzo);
  }
  box(x,2.269,z,.208,.083,opening+.124,bronze,wood);
  box(x,h-.316,z,.157,.632,opening+.133,white,plaster);
  for(let j=-1;j<=1;j++){
    box(x,2.551,z+j*opening/3,.045,.603,opening*.319,'#adbfbd',glass);
    box(x-side*.018,2.554,z+(j+.5)*opening/3,.038,.568,.041,bronze);
  }
  k.sign(inside-side*.009,3.073,z,-side*right,Math.min(1.64,opening),label.toUpperCase(),navy,white,.293);
  // Paper on the door frame, with no names, timings or other live details.
  box(inside+side*.018,1.636,z+opening*.5+.277,.019,.314,.231,linen);
  for(let i=0;i<5;i++)box(inside+side*.006,1.708-i*.034,z+opening*.5+.278,.006,.008,.17-.021*(i%3),grey);
}
function shell(k,clock){
  const {box,sign}=k;
  box(0,-.095,0,2*w+.24,.19,2*d+.24,'#c6bfac',terrazzo);
  box(0,h+.112,0,2*w+.24,.224,2*d+.24,white,plaster);
  for(const side of sides){
    const x=side*(w+hall)*.5;
    box(0,h*.5,side*d,2*w,h,.155,white,plaster,true);
    box(0,.682,side*(d-.091),2*w,1.364,.039,side>0?'#cec3b2':'#be9889',terrazzo);
    box(side*(hall-.263),.006,.0,.064,.012,2*d,'#938572',stone);
    k.obstacle(side*w,0,.206,2*d);
    for(let j=-1;j<=1;j++){
      const z=j*span;
      box(x,.003,z,w-hall,.006,span,j<0?'#ae9187':'#c5bfb0',j<0?terrazzo:stone);
      for(const section of sides){
        const zz=z+section*span*.25;
        windowBay(k,side*w,zz,span*.5,white,'#dad8ca',{
          sill:.989,head:2.717,opening:1.92,front:-side,drape:j<1?curtain:null});
        box(side*(w-.11),.435,zz,.038,.87,span*.5,j<0?'#ba9385':'#cec4b4',terrazzo);
        if(j<1)for(const s of sides)box(side*(w-.149),2.847,zz+s*1.075,.271,.034,.052,silver,steel);
        fluorescent(k,x,zz,h-.091);
      }
      if(j<1){
        const row=z+span*.5;
        box(x,h*.5,row,w-hall,h,.138,white,plaster,true);
        box(x,.641,row-.079,w-hall,1.282,.029,j<0?'#bb978c':'#c8bcaa',terrazzo);
        box(x,.641,row+.079,w-hall,1.282,.029,'#cbc1b2',tile);
        box(0,h-.115,row,hall*2,.23,.24,white,plaster);
      }
      fan(k,x,z-.366,.492,'#e9e5d9');
    }
  }
  for(const [id,label,side,z] of bays)partition(k,side,z,label,z===span?2.98:1.885);
  for(let i=-2;i<=2;i++){
    box(0,h-.083,i*3.91,.424,.166,.074,light);
    fluorescent(k,0,i*3.91,h-.185);
  }
  for(const s of sides){
    const x=.524*s;
    box(x,1.148,d-.119,1.053,2.296,.112,'#916c49',wood);
    box(x,1.458,d-.188,.889,1.42,.035,'#789298',glass);
    box(s*.108,1.178,d-.249,.038,.294,.049,chrome,steel);
    for(const y of [1.068,1.288])box(s*.108,y,d-.214,.031,.03,.072,silver,steel);
    box(s*1.091,1.139,d-.119,.119,2.274,.107,bronze);
  }
  sign(0,2.583,d-.135,pi,1.23,'EXIT     ↗','#265d4a');
  k.action(0,d-.314,'Leave Health Centre',k.context.leave,1.435,'LogOut');
  sign(-hall+.133,1.54,9.189,right,1.121,'HEALTH  CENTRE|DIRECTORY',navy,white,.353);
  k.action(-hall+.282,9.208,'Health Centre directory',k.context.chooser,1.31,'Layers');
  sign(0,2.153,-d+.112,0,2.694,'INSTITUTE  HEALTH  CENTRE|NIT   KURUKSHETRA',navy,white,.668);
  clock(k,0,2.868,-d+.116);
  for(const s of sides){
    plant(k,s*1.19,-d+.582,.708);
    for(let i=-1;i<=1;i++)chair(k,s*(hall-.412),span*.5+i*.634,s*right,'#335d91',true,0,.531);
  }
  sign(0,2.691,span*.5,0,2.556,'←    DENTAL         LABORATORY    →',navy,white,.332);
  sign(0,2.681,-span*.5,0,2.195,'←    WARD  1           WARD  2    →',navy,white,.333);
  for(const z of [-span*.5,span*.5])for(const s of sides)k.tube(s*.819,h-.379,z,.011,.731,grey);
  box(0,2.689,span*.5-.024,2.56,.338,.046,navy);
  box(0,2.684,-span*.5-.024,2.214,.34,.046,navy);
  sign(0,2.689,-span*.5-.049,pi,2.215,'RECEPTION    ↑     EXIT',navy,white,.332);
  sign(0,2.689,span*.5-.049,pi,2.56,'←     PHARMACY          OPD     →',navy,white,.333);
}
// All desk props start at the top face of the slab. The table helper
// uses a 46 mm top centred 22 mm below the nominal desk height.
function desk(k,x,z,width,depth,height,finish){
  table(k,x,z,width,depth,height,finish);
  return height+.001;
}

// The thin items use the existing room label atlas instead of modelling
// a hundred individual keys or printing anything resembling a record.
const keys={
  name:'clinic-keycaps',
  draw(ctx){
    ctx.fillStyle='#171c1e';ctx.fillRect(0,0,512,128);
    for(let row=0;row<6;row++)for(let col=0;col<22;col++){
      if(row===5&&col>2&&col<10)continue;
      if(col===15||row===0&&col%5===4)continue;
      const x=4+col*23,y=4+row*20,w=row===5&&col===2?181:20;
      ctx.fillStyle='#41494c';ctx.fillRect(x,y,w,17);
      ctx.fillStyle='#61696b';ctx.fillRect(x,y,w,2);
      ctx.fillStyle='#c1c8cc';ctx.fillRect(x+4,y+4,5,4);
    }
  }
};
function papers(k,x,y,z,angle,colour){
  const c=Math.cos(angle),s=Math.sin(angle);
  const page=(u,v,h,w,t,d,col,turn=0)=>k.box(x+c*u+s*v,y+h,z-s*u+c*v,w,t,d,col,paint,false,angle+turn);
  page(0,0,.003,.251,.006,.336,colour);
  page(.008,-.004,.012,.216,.012,.303,linen,.036);
  page(-.011,.01,.02,.209,.004,.299,'#fffcef',-.041);
  page(-.104,.007,.024,.039,.004,.313,colour);
  page(.106,.088,.01,.043,.006,.067,'#e7ba65');
  page(-.007,.13,.024,.065,.004,.021,silver);
  page(.035,.004,.028,.011,.012,.141,navy,-.286);
  page(.014,.073,.027,.009,.009,.021,silver,-.286);
}
function cord(k,points,r=.004,colour=black){
  for(let j=1;j<points.length;j++)k.line(...points[j-1],...points[j],r,colour,paint);
}
function screen(k,x,y,z,angle){
  // Staff sit on the -Z side. Turn the display, feet, keyboard and
  // mouse together so the vents and cable sockets face the visitors.
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=(u,h,v)=>[x+c*u+s*v,y+h,z-s*u+c*v];
  const place=(u,h,v,w,t,d,col,kind=paint)=>k.box(...at(u,h,v),w,t,d,col,kind,false,angle);
  place(0,.015,0,.261,.03,.179,black);
  place(0,.173,.033,.059,.294,.039,'#3b4245');
  place(0,.299,.026,.119,.112,.048,black);
  place(0,.324,-.012,.493,.299,.048,black);
  place(0,.327,-.038,.462,.262,.007,'#233944',glass);
  place(.208,.184,-.037,.009,.003,.003,'#73b7b1',emit);
  place(0,.317,.014,.333,.191,.027,'#242a2d');
  for(let i=0;i<4;i++)place(0,.396-.009*i,.029,.281,.005,.004,'#101517');
  place(.106,.233,.031,.066,.019,.011,'#111619');
  const kb=at(0,.021,-.249);
  place(0,.01,-.249,.405,.02,.138,'#3b4247');
  const top=k.sign(...kb,0,.391,keys,black,white,.122);
  top.matrix.makeRotationY(angle+pi).multiply(
    top.matrix.clone().makeRotationX(-right)
  ).scale({x:.391,y:.122,z:1}).setPosition(...kb);
  k.oval(...at(-.286,.021,-.254),.064,.042,.103,black,paint,angle);
  place(-.286,.041,-.235,.008,.005,.017,grey);
  // Leads meet the actual sockets, including a shallow loop on the desk.
  cord(k,[at(.088,.011,-.183),at(.089,.004,-.146),at(.153,.004,-.081),at(.14,.004,.074),at(.104,.051,.094),at(.104,.233,.035)]);
  if(!k.context.phone)cord(k,[at(-.286,.013,-.21),at(-.299,.004,-.148),at(-.254,.004,-.107),
    at(-.163,.004,-.116),at(-.127,.005,-.066)],.003);
}

// The consultation photograph shows a folded blue cuff, black tubing
// and a green file. Blank paper and unlabelled props preserve privacy.
function consultationKit(k,x,y,z){
  const {box,tube}=k;
  box(x,y+.014,z,.247,.028,.149,'#274965',fabric,false,.16);
  box(x-.006,y+.036,z+.008,.228,.023,.132,'#507998',fabric,false,.16);
  box(x-.038,y+.051,z+.012,.052,.007,.138,'#243c56',fabric,false,.16);
  tube(x+.043,y+.056,z+.003,.034,.021,silver);
  tube(x+.043,y+.067,z+.003,.028,.005,linen);
  box(x+.041,y+.071,z,.005,.003,.036,black,paint,false,-.41);
  const cable=[[.074,.034,.063],[.135,.009,.112],[.229,.005,.117],[.317,.005,.086],[.352,.005,.003],[.307,.005,-.079],[.229,.005,-.094],[.195,.005,-.046]];
  cord(k,cable.map(([u,t,v])=>[x+u,y+t,z+v]),.005);
  k.oval(x+.186,y+.022,z-.01,.04,.044,.091,'#2e3442',paint,-.194);
  tube(x+.18,y+.018,z+.039,.009,.034,silver,steel,0,0,right);
}

function wheels(k,x,y,z,dx,dz){
  for(const a of sides)for(const b of sides){
    const u=x+a*dx,v=z+b*dz;
    k.tube(u,.058,v,.057,.034,black,paint,0,right);
    k.tube(u,.058,v,.025,.04,silver,steel,0,right);
    k.tube(u,.087+y*.5,v,.014,y+.061,silver);
  }
}
function bed(k,x,z,side){
  // A low tubular frame, folded sheet, two castors at each end and
  // separate split rails. The pillow always faces the outside wall.
  const {box,tube,oval}=k;
  k.obstacle(x,z,1.024,2.195,0,true,.951);
  wheels(k,x,.47,z,.431,.921);
  box(x,.49,z,.986,.062,2.098,light,steel);
  box(x,.558,z,.928,.094,2.03,'#f0ede4',fabric);
  box(x,.614,z,.939,.026,2.012,linen,fabric);
  box(x,.633,z-.52*side,.954,.023,.564,'#d9dfda',fabric);
  box(x,.644,z-.255*side,.949,.022,.049,'#bfc9c1',fabric);
  oval(x,.692,z+side*.755,.721,.168,.386,'#eee9da');
  for(const i of sides){
    const t=z+1.064*i;
    const height=side===i?.976:.827;
    for(const u of sides)tube(x+u*.421,(height+.42)*.5,t,.024,height-.42,light);
    tube(x,height,t,.024,.892,light,steel,0,right);
    box(x,height-.136,t,.824,.225,.05,'#eae8dd');
    box(x,height-.124,t-i*.027,.641,.118,.011,'#d0dfdc');
    for(const r of sides){
      box(x+i*.49,.537,z+r*.479,.067,.081,.049,silver,steel);
      tube(x+i*.51,.68,z+r*.479,.014,.262,chrome);
    }
    tube(x+i*.51,.816,z,.016,1.001,chrome,steel,0,0,right);
    tube(x+i*.51,.718,z,.013,1.003,chrome,steel,0,0,right);
  }
  const u=x+.917*(x>0?1:-1),v=z+side*.744;
  box(u,.036,v,.501,.063,.402,grey);
  box(u,.397,v,.574,.662,.485,light,paint,true);
  box(u,.736,v,.612,.034,.533,'#dde1dc',steel);
  for(const t of [.38,.617])box(u,t,v-.248*side,.101,.024,.026,grey,steel);
  for(const b of [-.103,.073]){
    tube(u+b,.854,v,.036,.202,'#bbd1ca',glass);
    tube(u+b,.968,v,.022,.027,white);
  }
}
function ward(k,side){
  const z=-span;
  for(const u of [3.621,7.091])for(const a of sides)bed(k,side*u,z+a*1.902,a);
  const x=side*5.331;
  // Screens hang in folds beside the beds and leave the centre aisle clear.
  for(const end of sides){
    const pos=z+end*2.136;
    k.line(x,2.84,pos-1.18,x,2.84,pos+1.18,.017,silver);
    for(let j=0;j<14;j++){
      const u=pos+end*(1.077-j*.071);
      k.box(x+.033*Math.sin(1.6*j),1.63,u,.026,2.272,.094,j%2?'#deb273':curtain,fabric,false,Math.sin(j*1.63)*.635);
      k.tube(x,2.798,u,.008,.093,grey);
    }
    k.tube(x,3.138,pos,.014,.612,white);
    k.box(side*5.199,2.711,z+end*3.293,1.052,.334,.188,light);
    k.box(side*5.199,2.608,z+end*3.196,.88,.048,.019,'#707574');
  }
  chair(k,side*8.423,z,side*right,'#373d40',true);
}
// The scale and colour breaks follow the institute's room photographs.
// No labels, instructions or patient names are simulated on the bottles.
function bottle(k,x,y,z,h,tone,cap,wide=.068){
  const r=wide*.5;
  k.tube(x,y+h*.42,z,r,h*.84,tone,paint);
  k.tube(x,y+h*.918,z,r*.71,h*.178,cap,paint);
  k.box(x,y+h*.438,z+r,.95*r,.268*h,.004,linen);
}
function supplyTray(k,x,y,z,width,depth){
  k.box(x,y+.007,z,width,.014,depth,'#b2b9b9',steel);
  k.box(x,y+.015,z,width-.037,.003,depth-.037,'#b1c9cc');
  for(const s of sides){
    k.box(x+s*(width-.01)*.5,y+.026,z,.01,.038,depth,chrome,steel);
    k.box(x,y+.026,z+s*(depth-.01)*.5,width-.018,.038,.01,chrome,steel);
  }
}
function dentalCounter(k){
  const {box,tube}=k;
  const x=-4.625,z=-2.961;
  const top=desk(k,x,z,3.421,.682,.89,light);
  // One cabinet is open between two glass fronts. The shelf behind
  // the lip carries the small dark bottles visible above the trolley.
  for(let i=-1;i<=1;i++){
    const q=x+1.135*i;
    box(q,1.887,-3.305,1.123,.838,.145,bronze,wood);
    if(i){
      box(q,1.884,-3.064,1.117,.837,.414,bronze,wood);
      box(q,1.884,-2.849,1.034,.751,.024,'#3a4646',glass);
      box(q-.431*i,1.862,-2.819,.027,.193,.038,silver,steel);
    }else{
      for(const s of sides)box(q+s*.531,1.884,-3.06,.057,.837,.411,bronze,wood);
      for(const t of [1.49,1.876,2.284])box(q,t,-3.056,1.067,.048,.423,bronze,wood);
      box(q,1.681,-3.231,.986,.334,.023,'#493e33',wood);
      for(let j=0;j<6;j++)bottle(k,q-.421+.118*j,1.514,-2.984+(j%2)*.027,
        [.183,.137,.197][j%3],j%3?'#885234':white,j%2?rust:white,.087);
      for(let j=0;j<3;j++){
        const u=q+.279-j*.286,t=1.9;
        box(u,t+.084,-3.063,.251,.168,.228,j===0?'#d3e7de':white);
        box(u,t+.068,-2.946,.231,.042,.008,j===2?blue:cabinet);
      }
    }
  }
  // Instrument trays and wash bottles sit entirely on the back counter.
  supplyTray(k,-5.808,top,-2.934,.629,.361);
  for(let i=0;i<3;i++){
    const u=-6.008+.109*i,v=-2.97+.079*(i%2);
    bottle(k,u,top+.0165,v,[.226,.187,.26][i],i===1?'#986040':white,i===2?navy:green,.088);
  }
  tube(-5.614,top+.079,-2.924,.071,.125,silver);
  tube(-5.614,top+.155,-2.924,.074,.027,chrome);
  tube(-5.614,top+.18,-2.924,.018,.024,grey);
  supplyTray(k,-4.82,top,-2.842,.549,.298);
  for(let i=0;i<3;i++){
    const u=-4.923+i*.091;
    box(u,top+.025,-2.86,.013,.017,.196,chrome,steel,false,.24);
    box(u+.023,top+.027,-2.768,.029,.016,.039,silver,steel,false,.24);
  }
  // A covered worktop unit, grounded feet and a lead to the wall.
  const q=-3.578;
  box(q,top+.016,-2.967,.565,.032,.416,grey);
  box(q,top+.172,-2.967,.647,.292,.467,white);
  box(q,top+.311,-2.967,.663,.052,.489,silver,steel);
  box(q,top+.201,-2.728,.415,.143,.019,'#657077',glass);
  box(q,top+.079,-2.714,.266,.027,.053,grey,steel);
  box(q+.258,top+.203,-2.717,.042,.069,.041,'#7aa291');
  box(q+.531,1.243,-3.34,.152,.111,.052,white);
  box(q+.558,1.243,-3.305,.046,.047,.046,grey);
  cord(k,[[q+.3,1.025,-3.145],[q+.427,.9,-3.172],[q+.53,.904,-3.204],[q+.558,1.243,-3.29]],.006,'#595654');
  // A low wheeled trolley and red pail tuck under the existing table.
  for(const h of [.177,.668])box(-5.672,h,-2.938,.776,.037,.511,silver,steel);
  for(const s of sides)for(const t of sides){
    const u=-5.672+s*.352,v=-2.938+t*.211;
    tube(u,.401,v,.016,.696,chrome);
    tube(u,.056,v,.05,.038,black,paint,0,right);
  }
  box(-5.811,.283,-2.963,.308,.175,.339,'#b59465');
  box(-5.479,.262,-2.936,.293,.133,.289,white);
  tube(-4.668,.197,-2.93,.157,.382,'#be493d',paint);
  tube(-4.668,.387,-2.93,.172,.041,'#933831',paint);
  tube(-4.668,.411,-2.93,.137,.016,'#542f32',paint);
}

function dental(k){
  const {box,oval,tube,line}=k,x=-5.82,z=-.186;
  k.obstacle(x,z,1.076,2.27,0,true,1.355);
  box(x,.078,z,.773,.144,1.324,light);
  box(x,.349,z,.492,.474,.687,white);
  box(x,.553,z,.648,.148,.911,grey,steel);
  box(x,.681,z,.661,.165,.866,turquoise,fabric);
  oval(x,.74,z,.664,.162,.815,turquoise);
  // The rounded footrest sits above a narrow sloping chassis. Both
  // terminate inside the existing footprint of the reclining chair.
  box(x,.461,z+.649,.394,.073,.824,light,paint,false,0,0,.431);
  oval(x,.54,z+.694,.497,.164,.947,turquoise,fabric,0,0,.431);
  oval(x,.451,z+.907,.469,.158,.447,turquoise,fabric,0,0,.431);
  box(x,.062,z+.849,.457,.112,.472,light);
  box(x-.067,.13,z+.934,.211,.028,.125,grey,steel);
  box(x-.067,.151,z+.953,.176,.039,.088,'#474c4c',paint,false,0,0,-.18);
  box(x,.958,z-.566,.522,.837,.135,white,paint,false,0,0,-.563);
  oval(x,1.021,z-.493,.612,.964,.226,turquoise,fabric,0,0,-.574);
  tube(x,1.391,z-.809,.028,.37,chrome);
  oval(x,1.496,z-.803,.345,.282,.172,turquoise,fabric,0,0,-.432);
  for(const i of sides){
    line(x+i*.332,.693,z+.065,x+i*.332,.949,z-.077,.021,silver);
    box(x+i*.332,.942,z-.066,.094,.052,.533,grey);
  }
  const u=x-.731;
  // The mast, two pivots and handles connect the overhead lamp to
  // the off-white base beside the turquoise seat.
  box(x-.486,.097,z,.813,.181,.426,light);
  tube(u,1.086,z,.055,2.091,light);
  tube(u,2.071,z,.083,.181,white);
  line(u,2.094,z,x+.17,2.134,z+.29,.059,white);
  tube(x+.17,2.073,z+.29,.066,.184,silver);
  box(x+.17,1.957,z+.29,.337,.158,.13,white,paint,false,0,0,-.56);
  box(x+.17,1.906,z+.359,.286,.107,.063,'#fff0d4',glass,false,0,0,-.56);
  for(const s of sides){
    box(x+.17+.183*s,1.967,z+.296,.054,.033,.06,silver,steel);
    tube(x+.17+.213*s,1.966,z+.293,.019,.153,white,paint,0,0,-.56);
  }
  line(u,1.051,z,x+.331,1.12,z+.536,.042,chrome);
  box(x+.438,1.11,z+.611,.471,.089,.344,linen);
  box(x+.439,1.164,z+.571,.376,.021,.207,silver,steel);
  box(x+.439,1.177,z+.571,.342,.008,.168,'#bdcecb');
  for(const s of sides)box(x+.44,1.189,z+.571+s*.039,.244,.016,.015,chrome,steel,false,.052);
  box(x+.442,1.115,z+.785,.289,.054,.018,'#456579');
  for(let j=0;j<3;j++){
    const v=x+.341+.071*j;
    tube(v,1.195,z+.723,.013,.094,chrome);
    tube(v,1.164,z+.723,.023,.027,grey);
    const t=z+.673+.059*j;
    // Docked leads return to the base in three separate hanging loops.
    cord(k,[[v,1.076,z+.723],[v+.044,.753,t+.119],[v+.096,.402,t+.136],
      [v+.089,.337,t],[v+.036,.369,t-.136],[x+.327,.594,z+.24]],.009,j===1?white:grey);
  }
  line(u,.76,z,x-.704,.924,z+.197,.064,light);
  tube(x-.704,.969,z+.197,.179,.126,white);
  tube(x-.704,1.029,z+.197,.145,.022,grey);
  tube(x-.704,1.042,z+.197,.039,.011,chrome);
  line(u,1.243,z,u,1.243,z+.168,.011,chrome);
  tube(u,1.215,z+.168,.011,.066,chrome);
  dentalCounter(k);
  k.tube(-4.692,.651,.925,.218,.102,turquoise,fabric);
  k.tube(-4.692,.342,.925,.041,.588,chrome);
  k.tube(-4.692,.032,.925,.239,.052,silver);
  k.obstacle(-4.692,.925,.43,.43,0,true,.73);
}
function worktops(k,side,z){
  const {box}=k;
  for(let j=0;j<4;j++){
    const x=side*(3.166+j*1.387);
    box(x,.022,z,1.269,.032,.547,bronze);
    box(x,.447,z,1.368,.831,.636,honey,wood,true);
    for(const u of sides){
      box(x+u*.327,.431,z+.332,.624,.719,.041,'#c6a676',wood);
      box(x+u*.121,.655,z+.372,.087,.021,.039,silver,steel);
    }
    box(x,.882,z,1.397,.063,.732,'#605548',stone);
  }
}
function lab(k){
  const {box}=k;
  worktops(k,1,-2.967);
  // The photograph shows a low angular hood and, beside it, a smaller
  // unit on a warm timber return. Their controls are deliberately blank.
  const top=.9135;
  const x=5.51;
  box(x,top+.152,-2.955,1.014,.304,.57,light);
  box(x,top+.306,-2.953,1.049,.049,.585,'#40484b');
  box(x,top+.394,-3.076,1.013,.168,.291,'#45484b');
  box(x,top+.402,-2.842,1.016,.06,.308,'#53585b',glass,false,0,0,.529);
  box(x,top+.308,-2.644,.654,.029,.079,silver,steel);
  box(x-.182,top+.171,-2.665,.511,.13,.028,'#555d61');
  box(x-.211,top+.194,-2.649,.264,.052,.009,'#b3dedd',emit);
  for(let j=0;j<3;j++)box(x+.165+.058*j,top+.172,-2.664,.036,.036,.028,j?navy:rust);
  const q=7.293;
  box(q,top+.089,-2.974,.759,.178,.501,white);
  box(q,top+.191,-3.075,.794,.076,.327,black);
  box(q,top+.297,-3.092,.609,.141,.039,white,paint,false,0,0,-.239);
  box(q,top+.079,-2.678,.511,.031,.201,grey);
  box(q,top+.091,-2.733,.466,.022,.02,black);
  box(q,top+.102,-2.674,.269,.009,.121,linen);
  for(const u of [3.408,7.302]){
    for(let j=0;j<3;j++)box(u-.071+j*.069,1.498,-3.327,.032,.077,.039,grey);
    box(u,1.499,-3.362,.309,.132,.061,white);
    cord(k,[[u+.264,top+.155,-3.179],[u+.413,top+.073,-3.183],[u+.498,top+.198,-3.29],[u+.361,1.398,-3.309],[u,1.498,-3.309]],.006,'#42474a');
  }
  const centre=3.416;
  box(centre,top+.273,-2.94,.878,.546,.55,light);
  box(centre,1.267,-2.63,.685,.347,.119,'#424f5a',glass,false,0,0,.257);
  box(centre,1.003,-2.52,.49,.057,.317,grey);
  box(centre-.238,1.245,-2.553,.157,.079,.018,'#9ac5c6',emit,false,0,0,.257);
  for(let j=0;j<5;j++)box(centre+.117+.048*j,1.051,-2.658,.021,.013,.038,black);
  supplyTray(k,4.377,top,-2.958,.497,.341);
  for(let j=0;j<4;j++)bottle(k,4.198+j*.111,top+.0165,-2.971+(j%2)*.059,
    j%2?.139:.195,j%2?'#a4c8b8':'#e7e5dd',j===3?green:'#788aa4');
  const y=desk(k,5.401,.824,2.813,1.011,.788,'#c59b61');
  screen(k,5.841,y,.912,.369);
  papers(k,4.808,y,.707,.096,'#d0ad6e');
  for(const x of [4.894,5.807])chair(k,x,1.756,0,'#5b493f',true);
  chair(k,5.202,-.117,pi,'#366978',true);
  box(5.665,2.671,-3.226,1.402,.341,.304,white);
  box(5.661,2.557,-3.062,1.19,.057,.051,grey);
  for(let j=0;j<4;j++)box(5.656,2.708+j*.016,-3.067,1.19,.005,.018,grey);
}
function dispensary(k){
  const {box}=k;
  worktops(k,1,span-2.935);
  const colors=['#edeae1','#d6ebf0','#e7b7bd','#f4efca','#c6dbd1','#e1e9e3'];
  for(let i=0;i<3;i++){
    const x=3.601+i*1.769;
    box(x,1.632,span-3.233,1.724,1.412,.207,'#697976',paint);
    for(const s of sides){
      box(x+s*.84,1.633,span-2.948,.046,1.48,.464,cabinet,steel);
      box(x+.034*s,1.633,span-2.655,.039,1.42,.042,cabinet,steel);
    }
    for(let j=0;j<5;j++){
      const y=.972+j*.341;
      box(x,y,span-2.929,1.688,.036,.523,cabinet,steel);
      if(j===4)break;
      for(let l=0;l<9;l++){
        const width=.112+k.rng()*.051;
        const height=.106+k.rng()*.163;
        const px=x-.736+l*.181;
        const depth=span-2.833+k.rng()*.076;
        const col=colors[(l*3+j+i*2)%colors.length];
        box(px,y+height*.5+.018,depth,width,height,.145,col);
        box(px,y+height*.371+.022,depth+.074,width,.026,.003,[green,navy,rust,grey][(l+j)%4]);
        box(px,y+height*.653+.022,depth+.075,width*.776,.012,.003,grey);
      }
    }
  }
  const y=desk(k,5.377,span+.054,4.537,.849,.873,'#93754c');
  box(5.377,.423,span+.337,4.387,.811,.163,cabinet,paint);
  for(const x of [3.179,5.296,7.581])box(x,1.58,span+.383,.046,1.443,.051,cabinet,steel);
  box(5.377,2.292,span+.383,4.513,.043,.051,cabinet);
  for(let j=0;j<2;j++)k.sign(4.238+j*2.151,2.102,span+.418,0,.784,'COUNTER  '+(j+1),green,white,.181);
  screen(k,6.794,y,span+.134,.115);
  papers(k,4.236,y,span+.026,.157,'#8db6ac');
  supplyTray(k,5.346,y,span+.012,.532,.286);
  for(let i=0;i<3;i++)bottle(k,5.184+i*.11,y+.0165,span-.019+.056*(i%2),
    [.172,.216,.14][i],i===1?'#a46643':white,i===0?green:navy,.081);
  for(const s of sides){
    box(5.861,y+.059,span+.116*s,.237,.118,.164,s>0?white:'#bfdbce');
    box(5.861,y+.053,span+.116*s+.084,.214,.026,.005,s>0?blue:green);
  }
  k.sign(5.31,2.704,span-3.307,0,2.156,'PHARMACY',green,white,.357);
}
function office(k,clock){
  const {box}=k;
  const y=desk(k,-5.424,6.842,2.183,.973,.763,'#bd9d6c');
  screen(k,-4.976,y,6.972,.427);
  papers(k,-5.697,y,6.733,-.184,'#65a091');
  consultationKit(k,-6.258,y,7.049);
  // A slim wood return and drawer cabinet leave the centre free for knees.
  box(-6.191,.061,6.842,.364,.11,.639,bronze,wood);
  box(-6.191,.391,6.842,.399,.563,.689,'#aa865d',wood);
  for(let i=0;i<3;i++){
    box(-6.191,.211+i*.181,6.489,.369,.163,.023,'#bfa174',wood);
    box(-6.191,.247+i*.181,6.467,.111,.018,.034,silver,steel);
  }
  box(-5.424,.555,7.248,1.927,.199,.034,'#a4815e',wood);
  chair(k,-5.577,6.008,pi,blue,true,0,.569);
  k.oval(-5.577,.903,5.818,.561,.521,.111,blue);
  for(const s of sides){
    const x=-5.577+s*.278;
    box(x,.548,6.026,.036,.227,.056,black);
    box(x,.661,6.011,.072,.048,.307,black);
  }
  for(const u of sides)chair(k,-5.596+u*.396,7.764,0,'#4a4440',true);
  clock(k,-5.807,2.542,3.539);
  notice(k,-3.821,3.534,0,'CONSULTATION');
  box(-7.934,.659,5.713,.876,.132,2.182,linen,fabric,true);
  for(const u of sides)for(const v of sides)k.tube(-7.934+.379*u,.304,5.713+v*.991,.025,.607,grey);
  k.oval(-7.934,.751,4.981,.671,.141,.37,white);
  cooler(k,-8.429,9.633);
}
export function buildHealthCentre(config,clock){
  const k=createKit({...config,bounds:{x0:-w,x1:w,z0:-d,z1:d},height:h,tiles:[6.541,-4.86,2.729],strip:1.047});
  k.context=config;
  shell(k,clock);
  office(k,clock);dispensary(k);dental(k);lab(k);
  for(const side of sides)ward(k,side);
  exterior(k,0,{lawn:true,levels:1});
  const views={
    clinic:[0,8.237,0,-.077],office:[-3.12,8.593,.851,-.19],dispensary:[4.388,8.638,-.404,-.168],
    dental:[-3.516,1.675,.851,-.135],pathology:[3.041,2.527,-.63,-.143],
    ward:[-2.313,-6.893,1.593,-.071],ward2:[2.314,-6.893,-1.596,-.066],
  };
  // Leave space behind the shoulder camera and put the workstation
  // beside the avatar, including at narrow portrait aspect ratios.
  if(config.third?.())Object.assign(views,{
    office:[-3.464,7.963,1.357,-.24],dispensary:[4.451,8.18,-.661,-.179],
    dental:[-4.139,1.716,1.087,-.191],pathology:[3.637,1.568,-.853,-.16],
  });
  const [x,z,yaw,pitch]=views[config.space]||views.clinic;
  k.start={x,z,yaw,pitch};
  return k.finish();
}
