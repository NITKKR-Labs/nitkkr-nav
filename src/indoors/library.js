// Central Library. The open red door, study desks, divided reading tables,
// transoms and mezzanine beam follow two public tours. See services.md.
// Coordinates, shelf catalogue and locations within each floor are virtual.
import { createKit,paint,plaster,steel,wood,stone,glass,fabric,emit,right,pi,terrazzo,seeded } from './kit.js';
import { exterior,fan,fluorescent,plant,notice,pick,table,chair } from './props.js';
const cream='#ede9dd',white='#fbf9f0',paper='#e4daca',iron='#202322',metal='#a8acab',
  rust='#ad3b29',deep='#783124',honey='#b78554',oak='#88552f',dark='#4e2c20',
  rail='#312e2e',navy='#1c3c57',sage='#689386',trim='#dcc580',ink='#252c32';
const sides=[-1,1];
const half=9.982,depth=12.473,partition=2.637,deck=8.711,upper=3.293,stairEdge=-8.03;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
// Local x goes along the desk. Positive depth faces the reader.
function place(k,x,y,z,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return (u,v,h,w,d,b,tone,mat=paint,lean=0,turn=0,tilt=0)=>{
    return k.box(x+u*c+v*s,y+h,z-u*s+v*c,w,b,d,tone,mat,false,yaw+turn,tilt,lean);
  };
}
function lintel(k,x,y,z,yaw,w,h,color=rust) {
  const put=place(k,x,y,z,yaw);
  for(const s of sides)put(s*w*.5,0,h*.5,.056,.096,h,color);
  put(0,0,h,w+.05,.088,.051,color);
}
function access(k,x,z,space,label,level,radius=1.25){
  k.action(x,z,label,()=>k.context.change({space,level}),radius,'Footprints');
}
function exit(k){
  const {bounds:{z1:d},action,context:c}=k;
  const put=place(k,0,0,d-.168,pi);
  lintel(k,0,0,d-.168,pi,2.05,2.32,'#c2bfae');
  for(const s of sides){
    const x=s*.51;
    put(x,0,1.137,1.005,.089,2.247,'#d3d2c9');
    put(x,.052,1.302,.914,.036,1.803,'#52605e',glass);
    put(x,.08,1.042,.915,.037,.052,'#c9c7bf',steel);
    put(s*.109,.123,1.121,.025,.049,.384,metal,steel);
    for(let row=0;row<8;row++)for(let j=-1;j<=1;j++)for(const q of sides){
      put(x+j*.284,.089,.531+.214*row,.017,.016,.341,'#d6d6d3',steel,0,0,q*.896);
    }
  }
  k.sign(0,2.544,d-.287,pi,1.088,'EXIT    ↗','#205846',white,.272);
  k.sign(1.731,1.547,d-.19,pi,1.148,'CENTRAL LIBRARY|DIRECTORY',navy,white,.296);
  action(0,d-.211,'Leave building',c.leave,1.44,'LogOut',{y:0});
  action(1.735,d-.295,'Choose space',c.chooser,1.491,'Layers3',{y:0});
}
function opening(k,side,z,w,sill,top){
  const x=side*k.bounds.x1,h=k.height,put=place(k,x,0,z,-side*right);
  const glassW=w*.679;
  put(0,0,sill*.5,glassW,.211,sill,cream,plaster);
  put(0,0,(top+h)/2,glassW,.211,h-top,cream,plaster);
  for(const dir of sides)put(dir*(w+glassW)/4,0,h*.5,(w-glassW)/2,.21,h,cream,plaster);
  for(let i=-1;i<=1;i++)put(i*glassW*.5,.022,(top+sill)/2,.056,.136,top-sill,rust);
  const n=Math.ceil((top-sill)/1.416);
  for(let i=0;i<=n;i++)put(0,.015,sill+(top-sill)*i/n,glassW,.137,.054,rust);
  put(0,.017,sill-.017,glassW+.118,.417,.076,'#afa792',stone);
  for(const i of sides){
    put(i*glassW*.486,.129,(top+sill)*.5,.021,.023,top-sill,deep,steel);
    put(i*.081,.09,sill+.426,.039,.026,.218,metal,steel);
  }
}
function shell(k,computer=false){
  const {box,obstacle,height:h,bounds:{x1:a,z0:b,z1:d}}=k;
  box(0,-.096,0,a*2+.221,.192,d*2+.221,computer?'#acaeaa':'#c5bfb0',stone);
  box(0,h+.139,0,a*2+.221,.278,d*2+.221,cream,plaster);
  for(const s of sides){
    const z=d*s;
    box(0,h*.5,z,a*2,h,.209,white,plaster,true);
    box(0,.079,z-s*.111,a*2,.158,.04,'#aba596',stone);
    box(0,.93,z-s*.126,a*2,.08,.03,trim);
    box(0,.001,z-s*1.122,a*2-2.182,.005,.256,'#673e31',stone);
    const x=a*s;
    obstacle(x,0,.229,2*d,0,true,h,h/2);
    const count=computer?5:7,w=d*2/count;
    for(let i=0;i<count;i++){
      const zz=b+(i+.5)*w;
      const study=zz>partition;
      if(study&&(!computer)&&(s<0||zz>7))box(x,h*.5,zz,.21,h,w,white,plaster);
      else opening(k,s,zz,w,1.032,computer?h-.338:h-.519);
    }
    box(x-s*.102,.071,0,.074,.142,2*d,'#938977',stone);
    box(x-s*.13,.932,0,.052,.07,2*d,trim);
    box(x-s*1.088,.001,0,.233,.007,2*d-2.018,'#653c2d',stone);
  }
  if(!computer){
    box(0,.002,partition-1.024,2*a-2.228,.006,.264,'#663e31',stone);
    box(0,.002,partition+1.262,2*a-2.237,.006,.26,'#663e31',stone);
  }
  exit(k);
}
function partitionWall(k){
  const {box,height:h}=k,z=partition,door=1.171;
  const top=2.407;
  for(const s of sides){
    // A low ochre protective strip continues down the square white piers.
    for(const xx of [1.38,5.749,9.709]){
      box(s*xx,h/2,z,.414,h,.473,cream,plaster,true);
      box(s*xx,.073,z,.432,.146,.503,'#998f80',stone);
      box(s*xx,.915,z,.451,.083,.52,trim);
    }
    if(s<0){
      // The gallery is reached through a second opening in the left bay.
      lintel(k,-8.764,0,z,0,1.461,top);
      for(const y of [3.859,5.39,h-.079])box(-8.767,y,z,1.443,.052,.096,rust);
      box(-8.764,(top+h)*.5,z,.046,h-top,.091,rust);
      box(-8.766,top+.195,z,1.369,.286,.092,deep);
      k.sign(-8.766,top+.195,z-.056,pi,1.264,'MEZZANINE   ↗',deep,paper,.224);
    }
    for(const [mid,w,bays] of [[3.568,3.971,3],s>0?[7.731,3.59,3]:[6.986,2.1,2]]){
      box(s*mid,.392,z,w,.784,.196,cream,plaster,true);
      box(s*mid,.778,z,w+.012,.067,.294,'#9e9187',stone);
      k.obstacle(s*mid,z,w,.168,0,true,h,h/2);
      for(let i=0;i<=bays;i++){
        const x=s*(mid+w*(i/bays-.5));
        box(x,(h+.756)*.5,z,.048,h-.756,.093,rust);
      }
      for(const y of [.786,top,3.859,5.39,h-.079]){
        box(s*mid,y,z,w,.046,.096,rust);
        box(s*mid,y+.043,z-.008,w,.009,.061,deep);
      }
    }
    // Open leaves swing into the lobby exactly as in the tour.
    const yaw=s*1.494,d=door-.048;
    const x=s*(door-.5*d*Math.cos(yaw)),zz=z+.5*d*s*Math.sin(yaw);
    const put=place(k,x,0,zz,yaw);
    const edge=-s*(d*.5-.15);
    for(const u of sides)put(u*d*.5,0,top*.5,.062,.075,top,rust);
    for(const y of [.054,1.002,top-.049])put(0,0,y,d,.079,.092,rust);
    for(const v of sides){
      put(edge,v*.119,1.181,.029,.036,.386,metal,steel);
      for(const y of [1.003,1.357])put(edge,v*.074,y,.029,.119,.029,metal,steel);
    }
    k.obstacle(x,zz,d,.17,yaw,true,top,top/2);
  }
  lintel(k,0,0,z,0,door*2,top);
  for(const y of [3.859,5.39,h-.079])box(0,y,z,door*2,.052,.096,rust);
  for(const x of [-door,0,door])box(x,(top+h)*.5,z,.046,h-top,.091,rust);
  k.sign(0,top+.199,z+.057,0,1.322,'READING HALL',deep,white,.222);
  k.sign(0,top+.199,z-.057,pi,1.322,'STUDY HALL',deep,white,.222);
  box(0,top+.191,z,1.361,.277,.091,deep);
  box(0,h-.241,z,2*half,.482,.424,white,plaster);
}
function wallClock(k,x,y,z){
  const {box,tube}=k;
  tube(x,y,z,.288,.063,rail,steel,0,0,right);
  tube(x,y,z+.04,.261,.028,white,paint,0,0,right);
  for(let i=0;i<60;i++){
    const a=pi*i/30;
    box(x+Math.sin(a)*.23,y+Math.cos(a)*.23,z+.058,i%5?.004:.011,i%5?.013:.039,.002,iron,paint,false,0,-a);
  }
  const hand=(len,breadth,c)=>k.animated(x,y,z,()=>{
    box(x,y+len*.44,z+.071,breadth,len,.009,c);
  },'z');
  const m=hand(.21,.012,iron),hr=hand(.141,.014,iron),sec=hand(.236,.006,'#ab3225');
  let prev;
  k.movements.push(()=>{
    const now=k.context.time();
    if(now===prev)return;
    hr.turn(-pi*now/6);m.turn(-2*pi*now);sec.turn(-120*pi*now);
    prev=now;
  });
}
function upperVents(k){
  const {box,bounds:{z0:b}}=k;
  const z=b+.148;
  for(let i=-2;i<=2;i++){
    const x=i*3.273;
    box(x,4.866,z,1.998,1.826,.221,'#dad8c9');
    box(x,4.866,z+.113,1.867,1.701,.022,'#454439',glass);
    for(let j=-5;j<=5;j++)box(x,4.88+j*.144,z+.151,1.856,.024,.031,'#a8a491',steel);
    for(let j=-3;j<=3;j++)box(x+j*.291,4.876,z+.151,.028,1.693,.039,'#a09e90',steel);
    box(x+.351,4.328,z+.265,.859,.486,.357,'#d6d3cb',paint);
    for(let j=0;j<10;j++)box(x+.191+j*.057,4.331,z+.452,.029,.424,.043,'#666462');
    box(x+.677,4.327,z+.451,.199,.096,.033,iron);
    box(x+.675,4.33,z+.469,.056,.032,.009,'#72b8af',emit);
  }
  box(0,3.737,z,2*half,.041,.052,'#bbb4a3');
  wallClock(k,.583,3.061,b+.176);
  for(const s of sides){
    box(1.584*s,3.082,b+.148,.503,.686,.042,dark,wood);
    box(1.584*s,3.087,b+.175,.45,.636,.014,s<0?'#a74c28':'#22604d');
    k.oval(1.584*s,3.145,b+.19,.292,.307,.014,'#e0c483',paint);
    for(let j=0;j<3;j++)box(1.584*s,2.962-j*.047,b+.19,.291,.019,.012,paper);
  }
  for(const s of sides){
    box(s*.491,1.13,b+.143,.975,2.239,.073,'#c6bfae',wood);
    box(s*.083,1.117,b+.22,.027,.282,.057,metal,steel);
  }
}

// Use the current foot height to tell the underside of the mezzanine from
// its deck. The step heights are the same figures used to build the mesh.
function balcony(k){
  const {box,line,obstacle}=k;
  const start=3.103,count=20,rise=upper/count,stride=(deck-start)/count;
  const w=half+stairEdge,mid=-half+w/2;
  const height=z=>rise*clamp(Math.floor((z-start)/stride)+1,0,count);
  k.ground=(x,z,feet=0)=>{
    if(z>=deck)return feet>=upper-.24?upper:0;
    if(x<stairEdge&&z>=start)return height(z);
    return 0;
  };
  const long=depth-deck;
  box(0,upper-.113,deck+long/2,2*half,.226,long,'#b5a990',stone);
  // The slab needs camera collision, but its surface must remain walkable.
  obstacle(0,deck+long/2,2*half,long,0,true,.244,upper-.17);
  const a=(half-stairEdge)/2,centre=half-a;
  box(centre,upper-.271,deck+.096,2*a,.522,.271,cream,plaster);
  box(centre,upper+.031,deck+.096,2*a,.113,.306,'#73695b',stone);
  obstacle(centre,deck+.081,2*a,.248,0,true,1.532,upper+.23);
  for(let i=0;i<19;i++)box(stairEdge+i*2*a/18,upper+.536,deck+.07,.054,1.032,.073,iron,steel);
  for(const h of [.448,1.041])box(centre,upper+h,deck+.069,2*a,.079,.083,rail,steel);
  for(let i=0;i<count;i++){
    const y=(i+1)*rise,z=start+(i+.5)*stride;
    box(mid,y*.5,z,w,y,stride+.002,'#a99783',terrazzo);
    box(mid,y-.017,z-stride*.5,w,.037,.057,'#55443a',stone);
    box(mid,y+.002,z-stride*.34,w,.005,.016,cream,paint);
    if(i%3===0){
      box(stairEdge-.04,y+.521,z,.048,1.079,.051,iron);
      box(-half+.105,y+1.009,z,.217,.04,.057,iron);
    }
  }
  for(const dy of [.438,1.007]){
    line(stairEdge-.04,dy+rise,start,stairEdge-.04,dy+upper,deck,.033,rail);
    if(dy>1)line(-half+.186,dy+rise,start,-half+.186,dy+upper,deck,.031,oak,wood);
  }
  obstacle(stairEdge-.04,(start+deck)*.5,.125,deck-start,0,true,upper+1.086);
  // Prevent walking straight through the closed underside from behind.
  obstacle(mid,deck-.028,w,.08,0,true,upper-.399);
  for(const x of [-7.737,-2.94,3.127,7.938]){
    box(x,(upper-.214)*.5,deck+.117,.376,upper-.214,.374,cream,plaster,true);
    box(x,.11,deck+.117,.405,.22,.398,'#988a7e',stone);
  }
  for(const x of [-5.87,-1.95,1.95,5.89]){
    const y=upper,z=10.213;
    box(x,y+.755,z,3.58,.051,.766,honey,wood);
    for(const s of sides)box(x+s*1.677,y+.363,z,.091,.727,.723,dark,wood);
    obstacle(x,z,3.576,.77,0,true,.781,y+.393);
    for(let j=-1;j<=1;j++)slatChair(k,x+j*.989,y,z+.711,0);
  }
  k.sign(stairEdge+.101,1.964,4.164,right,1.39,'MEZZANINE    ↗',navy,white,.317);
  k.sign(stairEdge-.101,1.964,4.164,-right,1.39,'READING HALL   ↙',navy,white,.317);
  box(stairEdge-.011,1.957,4.164,.155,.358,1.453,navy);
  // Two supports from the edge of the flight carry the direction board.
  for(const z of [3.539,4.77])box(stairEdge-.043,(1.88+height(z))*.5,z,.034,1.88-height(z),.034,iron);
  k.sign(1.409,upper-.264,deck-.057,pi,1.558,'STUDY GALLERY',dark,paper,.264);
}
function slatChair(k,x,y,z,yaw) {
  const put=place(k,x,y,z,yaw);
  const colour=pick(k,[oak,'#704327','#795032','#724228']);
  put(0,0,.413,.462,.445,.071,colour,wood);
  put(0,-.017,.462,.417,.381,.048,'#32322f',fabric);
  for(const s of sides){
    put(.199*s,-.174,.214,.043,.046,.424,colour,wood);
    put(.205*s,.198,.442,.044,.044,.889,colour,wood,.046);
    put(.201*s,0,.183,.029,.387,.032,colour,wood);
  }
  put(0,.216,.521,.423,.034,.052,colour,wood);
  put(0,.237,.843,.447,.047,.095,colour,wood,.05);
  for(let i=-1;i<=1;i++)put(i*.097,.225,.682,.04,.027,.256,colour,wood,.054);
  k.obstacle(x,z,.454,.46,yaw,true,.897,y+.451);
  k.seat(x,y+.485,z,yaw,'Read here');
}
function studyDesk(k,x,z,shade) {
  // Black welded rectangular frame, low open shelf and a wooden back rail.
  const yaw=-right,put=place(k,x,0,z,yaw),w=2.318;
  put(0,0,.768,w,.518,.045,shade,wood);
  put(0,-.19,.614,w-.046,.046,.271,'#674831',wood);
  put(0,0,.496,w-.052,.456,.031,'#8f5934',wood);
  put(0,.648,.448,w,.31,.048,shade,wood);
  put(0,.796,.767,w,.051,.196,shade,wood,.063);
  for(const side of sides){
    const t=side*(w*.5-.051);
    for(const v of [-.182,.193,.749]){
      const h=v>.5?.821:.748;
      put(t,v,h*.5,.034,.043,h,iron,steel);
    }
    put(t,.318,.041,.044,1.144,.055,iron,steel);
    put(t,.654,.403,.039,.322,.044,iron,steel);
    for(const h of [.428,.784])put(t*.969,.774,h,.019,.019,.014,metal,steel);
  }
  k.obstacle(x-.278,z,w,1.129,yaw,true,.876,.439);
  for(const d of [-.594,.594])k.seat(x-.642,.471,z+d,yaw,'Sit at the desk');
}
function study(k){
  const {box}=k;
  for(const s of sides)for(let row=0;row<4;row++){
    for(const z of [4.477,7.592,10.684]){
      const x=s<0?-1.229-row*1.675:2.251+row*1.674;
      if(z===7.592&&row===3)continue;
      const shade=pick(k,['#b68a54','#b98751','#845434','#956740']);
      studyDesk(k,x,z,shade);
      if(k.rng()>.81){
        box(x,.802,z-.337,.226,.024,.286,paper,paint,false,k.rng()*.138);
        box(x,.823,z-.346,.018,.013,.157,navy);
      }
    }
  }
  const put=place(k,half-.174,1.887,8.065,-right);
  put(0,0,0,4.232,.104,1.847,'#553928',wood);
  put(0,.06,0,4.134,.033,1.737,'#325545');
  put(0,.134,-.863,4.137,.167,.052,oak,wood);
  for(let j=0;j<13;j++)put(1.41+k.rng()*.587,.145,-.827,.058,.018,.013,white);
  // Fine, erased chalk traces that fade at grazing angles.
  k.sign(half-.272,1.891,8.065,-right,4.11,{
    name:'library-blackboard',draw(c){
      const rand=seeded('reading-study-slate');
      c.fillStyle='#345543';c.fillRect(0,0,512,128);
      for(let i=0;i<184;i++){
        const x=rand()*555-44,y=rand()*139;
        c.beginPath();c.moveTo(x,y);
        c.bezierCurveTo(x+12,y+rand()*7,x+37,y-rand()*7,x+11+rand()*101,y+rand()*14);
        c.lineWidth=.4+rand()*7.2;c.strokeStyle='rgba(226,238,223,'+(.012+rand()*.06)+')';c.stroke();
      }
      c.fillStyle='#dbe8d598';c.textAlign='left';c.font='italic 14px serif';
      for(const [i,t] of ['Signals and systems','x(t)  =  A cos (2π f t + φ)','T = 1 / f','x(t + T) = x(t)'].entries())c.fillText(t,27,27+i*23);
      c.strokeStyle='#dcf1e2ad';c.lineWidth=1.2;
      c.beginPath();c.moveTo(254,68);c.lineTo(469,68);c.moveTo(260,28);c.lineTo(260,109);
      for(let x=260;x<461;x++)c.lineTo(x,68+29*Math.cos((x-260)*Math.PI/44));c.stroke();
    }
  },'','',1.692);
  notice(k,3.289,depth-.167,pi,'LIBRARY NOTICES');
}
function readingTables(k){
  const {box,rng}=k;
  for(const side of sides)for(const [row,z] of [-1.284,-4.911,-8.538].entries()){
    const x=side*3.391,w=4.09;
    box(x,.749,z,w,.071,1.348,'#a36b3b',wood);
    box(x,.662,z,w-.046,.097,1.291,'#663719',wood);
    for(const a of [-1,0,1])for(const d of sides)box(x+a*(w*.5-.086),.33,z+d*.564,.093,.667,.091,dark,wood);
    box(x,1.092,z,w-.074,.632,.04,'#89532e',wood);
    box(x,1.413,z,w-.046,.023,.061,'#683a21',wood);
    for(let j=0;j<37;j++){
      const xx=x+(rng()-.5)*(w-.214);
      box(xx,1.4+rng()*.021,z,.008+rng()*.05,.004+rng()*.01,.065,'#cd9863',wood);
    }
    for(const d of [-1,0,1])box(x+d*1.007,.942,z,.038,.949,.992,oak,wood);
    k.obstacle(x,z,w,1.356,0,true,.792,.396);
    k.obstacle(x,z,w,.059,0,true,.618,1.101);
    for(const d of sides)for(let j=0;j<4;j++){
      const xx=x+(j-1.5)*1.003,zz=z+.383*d;
      slatChair(k,xx+(rng()-.5)*.076,0,z+d*(.931+rng()*.112),(d<0?pi:0)+(rng()-.5)*.215);
      if((j+row+(side<0?3:0)+(d<0?1:0))%5!==0)continue;
      // An open textbook with a stitched spine, thumbed corners and pencil.
      box(xx,.817,zz,.438,.061,.279,pick(k),fabric);
      for(const sign of sides){
        box(xx+sign*.107,.848,zz,.212,.042,.265,paper,paint,false,0,.072*sign);
        for(let r=0;r<8;r++)box(xx+sign*.107,.875,zz+.026*r-.096,.143+rng()*.031,.003,.0036,'#7c765e',paint,false,0,.072*sign);
      }
      box(xx+.289,.796,zz-.066,.016,.015,.182,rng()>.5?'#c8902f':navy,paint,false,.18);
    }
  }
}

// The shelf puzzle is an original campus reading trail. Bindings move as one
// rigid volume. The hidden note and call number change together.
const subjects=[
  ['PHYSICS','Optics','In still water the reflected sun lies as far below the horizon as the sun lies above it.'],
  ['ENGINEERING','Structures','A triangle holds its shape even when its three corners are hinges.'],
  ['COMPUTING','Networks','A route between buildings can be found by comparing distances along linked paths.'],
  ['MATHEMATICS','Geometry','Measuring the angle around a full circle gives 2π radians.'],
];
function shelf(k,side,z,no,opened){
  const x=side*7.714,yaw=side<0?right:-right,put=place(k,x,0,z,yaw);
  const offset=(u,v)=>[x+Math.cos(yaw)*u+Math.sin(yaw)*v,z+Math.cos(yaw)*v-Math.sin(yaw)*u];
  const [name,title,detail]=subjects[no];
  const w=3.09,h=2.229,c=pick(k,['#596e6b','#527174','#637771','#606d67']);
  put(0,0,h*.5,w,.048,h,c,steel);
  k.obstacle(x,z,w,.671,yaw,true,h);
  for(const s of sides)put(s*w*.49,0,h*.5,.068,.622,h+.069,c,steel);
  for(let i=0;i<=6;i++)put(0,0,.122+i*.339,w,.662,.029,c,steel);
  const titles=['#774433','#a86b34','#c9a16e','#1f4447','#294763','#a89d7d','#4e6858','#8a3237','#554d44','#d8c6ac'];
  for(let row=0;row<6;row++){
    const base=.138+row*.339;
    let u=-w*.474;
    while(u<w*.472){
      const width=.036+k.rng()*.052;
      const tall=.219+k.rng()*.087;
      const xx=u+width*.5;
      u+=width+.0035;
      if(row===4&&Math.abs(xx)<.299||u>w*.483)continue;
      const front=.287+k.rng()*.022;
      put(xx,front*.5,base+tall*.5,width,front,tall,pick(k,titles),paint);
      // Half the spines include a yellowed label or a gilt title rule.
      if(k.rng()>.55)put(xx,front+.002,base+.063,width*.93,.005,.032,paper);
      if(k.rng()>.78)put(xx,front+.001,base+.16,width*.68,.005,.01,trim);
    }
    // The short depth-facing side reads as tightly packed journals.
    for(let i=0;i<21;i++)put((i-10)*.134,-.149,base+.127,.131,.226,.252,
      titles[(i+row+no)%titles.length]);
  }
  const [sx,sz]=offset(0,.339);
  put(0,.332,2.271,1.841,.032,.244,navy);
  const [lx,lz]=offset(0,.36);
  k.sign(lx,2.271,lz,yaw,1.827,name+'    /    0'+(no+1),navy,paper,.24);
  const by=1.498;
  const pivot=k.animated(sx,by,sz,()=>{
    const [cx,cz]=offset(-.037,.204);
    put(0,.201,by+.137,.064,.252,.272,'#f9d896',paint);
    put(.002,.206,by+.137,.052,.221,.247,'#eddfc0',paint);
    put(0,.331,by+.137,.068,.027,.272,'#cf8227',wood);
    for(const y of [.042,.184,.204])put(0,.348,by+y,.061,.006,.009,paper,emit);
    k.sign(cx,by+.141,cz,yaw-right,.234,title.toUpperCase()+'|NIT   •   0'+(no+1),deep,'#ffdd9c',.176);
  });
  const [ax,az]=offset(0,.723);
  let showing=false;
  const action=k.action(ax,az,'Read '+title,()=>{
    showing=!showing;
    action.title=showing?'Return '+title:'Read '+title;
    if(!showing)return;
    opened.add(no);
    if(opened.size===subjects.length)return 'All four reading notes found. '+detail;
    return detail+'    '+opened.size+' / 4';
  },1.392,'BookOpen');
  k.movements.push(dt=>{
    const wanted=showing?1.597:0;
    const delta=wanted-pivot.angle;
    if(Math.abs(delta)<.0007)return;
    pivot.turn(pivot.angle+delta*(1-Math.exp(-dt*11)));
    if(Math.abs(delta)<.012)k.redraw();
  });
}
function desktop(k,x,z,wide=.511,title=0){
  const {box}=k,y=.787;
  box(x,y+.013,z,.262,.028,.196,ink);
  box(x,y+.138,z,.052,.242,.044,iron);
  box(x,y+.341,z,wide,.333,.055,ink);
  box(x,y+.34,z+.031,wide-.03,.293,.009,'#194054',emit);
  box(x,y+.192,z+.032,.038,.008,.009,'#698580',emit);
  box(x,y+.465,z+.038,wide-.037,.026,.006,title%2?sage:navy);
  for(let i=0;i<6;i++){
    const b=.083+k.rng()*.136;
    box(x-.113+b/2,y+.422-i*.03,z+.038,b,.007,.006,i===0?'#d7bf67':'#8cc7c3',emit);
  }
  box(x,y+.021,z+.246,.337,.033,.133,'#343638');
  for(let i=0;i<4;i++)box(x,y+.04,z+.201+i*.027,.309,.008,.007,'#989d9e');
  k.oval(x+.248,y+.032,z+.252,.05,.043,.092,ink,paint);
  if(title%3===0){
    box(x+.419,.354,z,.17,.428,.421,iron);
    box(x+.419,.354,z+.218,.153,.403,.019,'#373a3e');
    box(x+.419,.477,z+.235,.091,.009,.021,'#55958d',emit);
  }
}
function circulation(k){
  const {box,sign}=k,b=-depth;
  table(k,-5.113,b+1.288,4.16,.898,.785,honey);
  box(-5.113,.389,b+1.697,4.062,.73,.051,'#745137',wood);
  box(-5.113,1.027,b+1.697,4.134,.504,.059,'#7f5630',wood);
  box(-5.113,1.299,b+1.698,4.193,.061,.36,honey,wood);
  sign(-5.113,.993,b+1.74,0,1.651,'BOOK BANK',deep,'#ffe8ac',.354);
  sign(-5.113,2.59,b+.17,0,2.744,'CENTRAL LIBRARY|CIRCULATION   ·   RETURNS',navy,paper,.561);
  desktop(k,-5.113,b+1.165,.503,0);
  for(let i=0;i<7;i++){
    box(-6.364,.822+.049*i,b+1.33,.311,.048,.273,pick(k),wood,false,(k.rng()-.5)*.4);
  }
  const [x,z]=[.0,b+.206];
  sign(x,2.47,z,0,1.49,'E-RESOURCES  ↗',navy,paper,.271);
  access(k,0,b+.545,'computing','Visit the e-resource lab',1);
  k.action(-5.113,b+2.022,'Browse the catalogue',()=>{
    return 'Four gold books are on the side shelves. Read a note in each subject.';
  },1.466,'BookOpen');
  for(const x of [-2.392,2.392])plant(k,x,b+.518,1.037);
  notice(k,4.276,b+.209,0,'BOOK BANK');
  const open=new Set();
  for(const s of sides)for(let i=0;i<2;i++)shelf(k,s,-2.014-i*5.462,(s<0?0:2)+i,open);
}
function lamps(k){
  const {box,height:h}=k;
  for(const z of [-10.588,-6.839,-3.05,.976,5.358,9.193]){
    const cross=z>deck;
    box(0,h-.169,z,2*half,.338,.312,white,plaster);
    for(const x of [-6.524,-3.255,0,3.255,6.524]){
      if(cross){
        k.height=upper-.226;
        fluorescent(k,x,z+.76,upper-.393);k.height=h;
        fluorescent(k,x,z+.862,h-.322);
        continue;
      }
      if(z>partition&&x<-6)continue;
      fluorescent(k,x,z+.512,3.819);
      if(x===0||Math.abs(x)>6)fan(k,x,z-.734,h-3.212,'#e8e1c9');
    }
  }
  for(const x of [-5.845,-2.552,2.028,5.886]){
    k.height=upper-.226;
    fan(k,x,11.271,k.height-2.503,'#c0b597');k.height=h;
    fan(k,x,11.271,h-6.109,'#e7e4da');
  }
}
function computerRoom(k){
  const {box,sign,bounds:{z0:b,z1:d}}=k;
  shell(k,true);
  sign(0,2.516,b+.144,0,3.684,'E-RESOURCE CENTRE|CENTRAL LIBRARY',navy,paper,.635);
  for(const x of [-3.674,3.674]){
    box(x,1.567,b+.172,2.312,1.212,.068,'#384b4f');
    box(x,1.571,b+.224,2.226,1.114,.048,'#e4ebe9');
    sign(x,1.758,b+.261,0,1.854,x<0?'BOOK BANK':'E-JOURNALS','#e4ebe9',navy);
    for(let i=0;i<3;i++)box(x,1.516-.112*i,b+.261,1.139,.014,.016,'#57838a');
  }
  for(const s of sides)for(let row=0;row<5;row++){
    const z=-5.569+row*2.436,x=2.847*s;
    table(k,x,z,3.609,1.099,.786,'#b39871');
    for(let i=-1;i<=1;i++){
      const xx=x+i*1.138;
      desktop(k,xx,z-.107,.534,row+i+1);
      chair(k,xx,z+.773,(k.rng()-.5)*.13,'#923437',true);
      box(xx,.992,z-.369,.574,.429,.017,'#475856',paint);
      for(const side of sides)box(xx+side*.189,.719,z+.36,.107,.021,.049,metal,steel);
    }
    fluorescent(k,x,z+.414,3.286);
  }
  for(let i=0;i<4;i++)fan(k,0,-4.894+i*3.092,.757);
  wallClock(k,0,1.735,b+.177);
  sign(0,2.134,b+.166,0,1.961,'READING HALL  ↓',navy,paper,.225);
  access(k,0,b+.668,'library','Return to the reading hall',0);
  plant(k,-2.414,d-.564,.96);
  k.start={x:0,z:d-2.035,yaw:0,pitch:-.074};
}
export function buildLibrary(config){
  if(config.entry.label!=='B21'||!['library','study','computing'].includes(config.space))return null;
  const computer=config.space==='computing';
  const a=computer?6.162:half,d=computer?7.768:depth;
  const k=createKit({...config,height:computer?3.579:6.873,bounds:{x0:-a,x1:a,z0:-d,z1:d},
    tiles:computer?[2.847,-5.182,2.436]:[3.255,-10.104,3.821],strip:computer?.773:.95});
  k.context=config;
  if(computer)computerRoom(k);
  else{
    shell(k);partitionWall(k);upperVents(k);balcony(k);
    study(k);readingTables(k);circulation(k);lamps(k);
    k.start=config.space==='study'?{x:0,z:7.965,yaw:-.396,pitch:.042}:{x:0,z:1.578,yaw:0,pitch:.076};
  }
  exterior(k,config.level,{lawn:true});
  return k.finish();
}
