// The four teaching spaces draw on the footage and institute galleries in
// research/walkthroughs.md. Row counts and dimensions are virtual layouts.
import {paint,plaster,steel,wood,stone,glass,fabric,emit,right,pi,seeded} from './kit.js';
import {exterior,fan,fluorescent,plant,windowBay} from './props.js';

const cream='#ede9dc',white='#faf9f1',iron='#20282c',steelGrey='#a8b0af',teak='#985936',navy='#16334e';
const sides=[-1,1];
const layouts={
  lblock:{size:[6.74,8.48,5.12],rows:8,pitch:1.23,rise:.161,first:-4.15,title:'L-3',floor:'#83938b'},
  lhc:{size:[6.15,8.96,5.21],rows:9,pitch:1.22,rise:.163,first:-4.76,title:'LECTURE HALL COMPLEX',floor:'#416797'},
  mba:{size:[5.88,7.42,4.49],rows:6,pitch:1.29,rise:.117,first:-3.18,title:'BUSINESS ADMINISTRATION',floor:'#ad9d88'},
  senate:{size:[9.46,9.46,6.08],rows:4,pitch:1.39,rise:.165,first:1.62,title:'SENATE HALL',floor:'#545054'}
};
export function lectureSize(variant){return [...layouts[variant].size];}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const part=(k,x,y,z,yaw=0)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return (u,v,h,w,d,b,tone,kind=paint,lean=0)=>k.box(x+u*c+v*s,y+h,z-u*s+v*c,w,b,d,tone,kind,false,yaw,0,lean);
};
function lit(k,x,y,z,w,h,d,colour='#fff8df',brightness=2.7,yaw=0){
  k.box(x,y,z,w,h,d,colour,emit,false,yaw).info=brightness;
}

// On curved rows the edges of the treads follow the same discrete chords
// as the collision surface. No ramp is hidden under the visible steps.
function floor(k,v){
  const {bounds:{x1:a,z0:b,z1:d},box}=k;
  const {rows,pitch,rise,first,floor}=layouts[v],drum=v==='senate';
  const strips=drum?84:1,width=2*a/strips;
  const camber=x=>drum?.036*(((clamp(Math.floor((x+a)/width),0,strips-1)+.5)*width-a)**2):0;
  const boardwalk=x=>2.67-.028*x*x;
  k.tiers=Array.from({length:rows},(_,i)=>({z0:first+i*pitch,z1:i===rows-1?d:first+(i+1)*pitch,y:(i+1)*rise}));
  k.ground=(x,z)=>{
    if(v==='lblock'&&Math.abs(x)<4.46&&z<=b+boardwalk(x))return .156;
    return rise*clamp(Math.floor((z+camber(x)-first)/pitch)+1,0,rows);
  };
  box(0,-.123,0,2*a+.185,.246,2*d+.185,floor,drum?fabric:stone);
  for(let j=0;j<strips;j++){
    const x=(j+.5)*width-a,dz=camber(x);
    for(const tier of k.tiers){
      const z0=tier.z0-dz,z1=tier.z1===d?d:tier.z1-dz,dy=tier.y;
      if(drum&&Math.hypot(Math.max(0,Math.abs(x)-width/2),Math.max(0,z0))>a+.15)continue;
      box(x,dy*.5,(z0+z1)*.5,width,dy,z1-z0,floor,drum?fabric:v==='lhc'?paint:stone);
      box(x,dy-rise*.5,z0-.011,width,rise,.018,drum?'#382d2a':v==='lhc'?'#203f64':'#514d43');
      box(x,dy-.009,z0+.009,width,.026,.062,v==='lhc'?'#e0e6e9':'#bcb29a',paint);
      if(!drum)for(const side of sides){
        box(side*(a-.97),dy+.002,z0+.092,1.347,.004,.031,'#45484d');
        box(side*.44,dy+.002,z0+.092,.872,.004,.031,'#45484d');
      }
    }
  }
  if(v==='lblock'){
    for(let j=0;j<56;j++){
      const w=8.92/56,x=(j-27.5)*w,len=boardwalk(x);
      box(x,.078,b+len/2,w,.156,len,'#81948c',stone);
      box(x,.064,b+len,w,.128,.026,'#303a37');
    }
  }
}
function door(k,config,v){
  const {box,sign,action,bounds:{z1:d}}=k;
  const senate=v==='senate',z=(senate?-1:1)*(d-.154),yaw=senate?0:pi,y=k.ground(0,z);
  const put=part(k,0,y,z,yaw);
  const whiteDoor=v==='lblock',oak=whiteDoor?'#f5f2e7':'#784c32';
  put(0,0,1.14,2.224,.124,2.295,'#4b443a',wood);
  for(const s of sides){
    put(s*.513,.065,1.119,1.014,.092,2.224,oak,whiteDoor?paint:wood);
    put(s*.57,.12,1.53,.664,.054,.89,whiteDoor?'#b5b3ad':'#c4ae8d');
    put(s*.57,.154,1.53,.596,.019,.818,'#324244',glass);
    put(s*.57,.173,1.493,.596,.03,.043,oak);
    put(s*.57,.173,1.5,.038,.03,.821,oak);
    put(s*.146,.181,1.12,.041,.048,.364,steelGrey,steel);
    put(s*.516,.119,.134,1.001,.027,.227,steelGrey,steel);
  }
  const facing=senate?1:-1;
  sign(0,y+2.531,z+facing*.126,yaw,whiteDoor?.96:1.34,whiteDoor?'L-3':'EXIT   ↗',whiteDoor?'#222629':'#205846',white,.316);
  sign(1.872,y+1.593,z+facing*.064,yaw,1.186,layouts[v].title+'|DIRECTORY',navy,white,.282);
  action(0,z,'Leave building',config.leave,1.367,'LogOut');
  action(1.871,z,'Choose space',config.chooser,1.382,'Layers3');
}
function shell(k,config,v){
  const {bounds:{x1:a,z0:b,z1:d},box,height:h,obstacle}=k;
  const lecture=v==='lblock',mba=v==='mba';
  const tone=lecture?'#f2e7cc':mba?'#f5ecdc':'#e0e5e3',frame=lecture?'#6b6861':'#535e65';
  box(0,h+.108,0,a*2+.5,.216,d*2+.55,cream,plaster);
  for(const z of [b,d]){
    box(0,h*.5,z,2*a,h,.174,tone,plaster,true);
    box(0,k.ground(0,z)+.087,z-Math.sign(z)*.105,2*a,.174,.073,frame,stone);
  }
  const bays=mba?4:5,span=2*d/bays;
  for(const side of sides){
    const x=a*side;
    obstacle(x,0,.25,2*d,0,true,h,h*.5);
    for(let j=0;j<bays;j++){
      const z=b+(j+.5)*span;
      const sill=lecture?2.19:mba?1.226+.14*j:1.44+.25*j;
      const head=h-(lecture?.689:mba?.54:.743);
      windowBay(k,x,z,span,tone,frame,{front:-side,sill,head,opening:span*(lecture?.81:mba?.67:.422)});
      if(lecture){
        for(let t=-3;t<=3;t++)box(x-side*.102,(head+sill)/2,z+t*.342,.043,head-sill,.023,'#4f585d',steel);
      }
      if(mba){
        box(x-side*.328,head+.149,z,.043,.042,span-.246,'#8e6d46',steel);
        for(const dir of sides)for(let t=0;t<14;t++){
          const end=k.ground(x,z+dir*.948)+.2;
          box(x-side*(.289+.037*(t%2)),(end+head+.09)/2,z+dir*(span*.385-t*.064),.054,head+.09-end,.123,
            ['#88523f','#a07962','#dccab1','#a97759'][t%4],fabric,false,(t%2===0?1:-1)*.72);
        }
      }
      if(j!==0)box(x-side*.11,h/2,z-span/2,.316,h,.38,tone,plaster);
    }
    for(const {y,z0,z1} of k.tiers)box(x-side*.093,y+.081,(z0+z1)/2,.132,.162,z1-z0,'#807766',stone);
    if(!lecture){
      const px=x*.634,y=h-.71;
      box(px,y,d-.257,1.566,.444,.374,'#deded8');
      box(px,y+.063,d-.453,1.439,.178,.019,'#ecece3');
      for(let j=0;j<5;j++)box(px,y-.167+j*.033,d-.458,1.387,.018,.045,'#60696a');
      lit(k,px+.609,y+.052,d-.47,.033,.017,.014,'#6ed08e');
      box(px+.841*side,y+.099,d-.135,.142,.061,.066,cream);
    }
  }
  exterior(k,config.level);
  // A sunlit academic gallery encloses the opposite side of the court.
  const ground=-3.25*config.level;
  const x=a+24;
  box(x+1,ground+4.95,0,2,10,60,lecture?'#a46951':'#ccb89f',plaster);
  for(let f=0;f<3;f++){
    const y=ground+f*3.32;
    box(x-.834,y+.106,0,2,.212,57,cream);
    for(let j=-8;j<=8;j++){
      const z=j*3.35;
      box(x-.049,y+1.663,z,.112,1.679,2.003,'#385165',glass);
      box(x-1.594,y+1.657,z+1.62,.206,3.324,.206,cream);
      box(x-1.559,y+.593,z,.161,.804,3.35,cream);
      box(x-1.548,y+1.099,z,.069,.071,3.35,'#51545a',steel);
    }
  }
  const rotors=[];
  if(!lecture){
    for(let x=-Math.floor(a/.654);x<=Math.floor(a/.654);x++)box(x*.654,h-.014,0,.014,.027,2*d,'#a8ada9');
    for(let z=-Math.floor(d/.654);z<=Math.floor(d/.654);z++)box(0,h-.015,z*.654,2*a,.027,.015,'#a8ada9');
  }
  for(let j=0;j<5;j++){
    const z=lecture?b+1.318+j*3.515:(j-2)*3.27+.327;
    if(lecture){
      box(0,h-.218,z,a*2,.436,.337,tone,plaster);
      for(const x of [-3.544,0,3.544])fluorescent(k,x,z+.483,h-.55);
    }else{
      for(const x of [-3.597,-.327,3.597]){
        box(x,h-.031,z,.652,.053,.653,'#828b8b');
        lit(k,x,h-.064,z,.588,.024,.591,'#effaff',2.19);
      }
    }
    if(j<4)for(const s of sides)rotors.push(fan(k,s*(lecture?2.98:2.73),z+1.416,lecture?.97:.781,white));
  }
  const panelX=a-1.26;
  box(panelX,1.312,b+.176,.404,.247,.07,cream);
  for(let j=0;j<5;j++)box(panelX-.138+j*.069,1.338,b+.214,.037,.068,.026,'#6e685d');
  const control=k.action(panelX,b+.559,'Turn fans off',()=>{
    const on=!rotors[0].spinning;
    rotors.forEach(m=>m.spinning=on);
    control.title=on?'Turn fans off':'Turn fans on';
    return on?'Fans on':'Fans off';
  },1.29,'Wind');
}

// Tile one continuous lesson across the room's existing label atlas. The
// lecturer can change the slide without allocating another material or mesh.
function lesson(k,v,z,w,y,h){
  const tex=k.uniforms.tInk.value,atlas=tex.image,ctx=atlas.getContext('2d');
  const cells=[],cols=3,rows=4;
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const item=k.sign(w*((j+.5)/cols-.5),y+h*(.5-(i+.5)/rows),z,0,w/cols+.0002,'lesson '+i+' '+j,iron,cream,h/rows+.0002);
    const idx=item.tag-1;
    cells.push([j,i,idx%4,Math.floor(idx/4)]);
  }
  const page=document.createElement('canvas');
  page.width=1536;page.height=512;
  const c=page.getContext('2d');
  function plot(points,co,width=4){
    c.strokeStyle=co;c.lineWidth=width;c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.stroke();
  }
  function label(text,x,y,size,co,academic=false){
    c.font=(academic?'italic ':'600 ')+size+'px '+(academic?'Georgia, serif':'Manrope, sans-serif');
    c.fillStyle=co;c.fillText(text,x,y);
  }
  function draw(next){
    const mba=v==='mba',logic=v==='lblock',dark=!(mba||next);
    const ink=dark?'#ecefe6':navy,accent=dark?'#f5d997':'#bd6033';
    const bg=c.createLinearGradient(0,0,0,512);
    bg.addColorStop(0,dark?'#38665b':'#edf0ea');bg.addColorStop(1,dark?'#193731':'#d8dedf');
    c.fillStyle=bg;c.fillRect(0,0,1536,512);
    if(dark){
      const rand=seeded(v);
      for(let j=0;j<170;j++){
        const a=rand()*1536,b=rand()*512;
        plot([[a,b],[a+rand()*197,b+rand()*29-14]],'rgba(230,245,238,.022)',rand()*31);
      }
    }
    const title=mba?(next?'Demand and supply':'Break-even analysis'):logic?(next?'Sampling a signal':'Signals and systems'):(next?'Circular motion':'Simple harmonic motion');
    label(title,68,109,66,ink,dark);
    plot([[70,133],[580,133]],accent,4);
    const notes=mba?(next?['Demand    Q = 90 − 2P','Supply      Q = 3P − 10','P* = 20       Q* = 50']:['Total cost   =   F + vQ','Revenue     =   pQ','Q*   =   F / (p − v)']):logic?(next?['x[n] = x(nTₛ)','Tₛ = 1 / fₛ','fₛ > 2 fₘₐₓ']:['x(t) = A sin(ωt)','ω = 2π f','T = 1 / f']):(next?['x = r cos(ωt)','y = r sin(ωt)','x² + y² = r²']:['x(t) = A cos(ωt)','a(t) = −ω² x(t)','T = 2π / ω']);
    for(let j=0;j<3;j++)label(notes[j],90,217+121*j,52,j===2?accent:ink,true);
    plot([[725,55],[725,449]],dark?'#77938b':'#bac4c6',3);
    if(mba){
      plot([[852,65],[852,432],[1447,432]],ink,5);
      label(next?'P':'₹',810,90,44,ink);label('Q',1421,484,44,ink);
      plot(next?[[852,80],[1392,432]]:[[852,432],[1392,72]],'#047576',8);
      plot(next?[[852,406],[1392,171]]:[[852,300],[1392,194]],accent,8);
      const x=next?1152:1133,t=next?276:245;
      c.setLineDash([13,10]);plot([[x,t],[x,432]],ink);c.setLineDash([]);
      c.beginPath();c.arc(x,t,12,0,2*pi);c.fillStyle=navy;c.fill();
      label('Q*',x-17,478,39,ink);
    }else if(!logic&&next){
      plot([[875,258],[1420,258]],ink);plot([[1148,52],[1148,463]],ink);
      c.beginPath();c.arc(1148,258,157,0,2*pi);c.lineWidth=6;c.strokeStyle='#288778';c.stroke();
      plot([[1148,258],[1259,147],[1259,258]],accent,7);
    }else{
      plot([[814,251],[1457,251]],ink);plot([[860,68],[860,431]],ink);
      const wave=x=>250-138*(logic?Math.sin(x):Math.cos(x));
      const pts=Array.from({length:165},(_,i)=>[860+i*3.42,wave(i*pi/60)]);
      plot(pts,accent,6);
      if(next)for(let i=0;i<=160;i+=10){
        const [x,y]=pts[i];
        plot([[x,250],[x,y]],ink,4);
        c.fillStyle=ink;c.beginPath();c.arc(x,y,9,0,pi*2);c.fill();
      }
      label('A',806,120,39,ink,true);label('t',1458,265,42,ink,true);
      label('T',1258,442,40,ink,true);
      c.setLineDash([11,10]);plot([[1270,80],[1270,394]],ink,2);c.setLineDash([]);
    }
    const sw=atlas.width/4,sh=atlas.height/16;
    for(const [x,y,col,row] of cells)ctx.drawImage(page,512*x,128*y,512,128,col*sw,row*sh,sw,sh);
    tex.needsUpdate=true;
  }
  draw(false);
  return draw;
}
function front(k,v){
  const {bounds:{z0:b,x1:a},box,sign,tube,height:h}=k;
  const mba=v==='mba',l3=v==='lblock',width=l3?6.48:mba?5.41:4.82;
  const y=l3?1.978:1.836,hBoard=width*.323,z=b+.267,base=l3?.156:0;
  const oak=l3?'#985634':mba?'#975f3f':'#493229';
  if(mba){
    box(0,1.696,b+.107,a*2,3.389,.079,'#b8895e',wood);
    for(let j=-8;j<=8;j++)box(j*.67,1.696,b+.155,.026,3.389,.019,'#7b4d32');
    box(-3.825,1.664,b+.212,1.909,1.66,.069,steelGrey,steel);
    box(-3.825,1.664,b+.256,1.82,1.572,.033,white);
    for(let i=0;i<4;i++)sign(-3.835,2.231-.304*i,b+.281,0,1.27,['P R O D U C T','P R I C E','P L A C E','P R O M O T I O N'][i],white,navy,.226);
    for(let i=0;i<2;i++){
      const x=3.731+i*1.048;
      box(x,1.998,b+.219,.994,1.38,.06,cream);
      const tone=i===1?'#995b33':'#1e5e63';
      box(x,2.13,b+.254,.924,.988,.027,tone);
      for(let j=0;j<6;j++)box(x-.343+.137*j,1.803+.049*j,b+.273,.087,.188+.098*j,.015,'#ebd8b8');
      sign(x,1.486,b+.259,0,.884,i===1?'FINANCE':'MARKETING',white,navy,.231);
    }
  }
  box(0,y,z,width+.18,hBoard+.159,.131,l3?'#67442b':'#383e42',l3?wood:steel);
  box(0,y,z+.068,width+.066,hBoard+.072,.033,mba?'#dedfcf':'#1c3530');
  const draw=lesson(k,v,z+.088,width,y,hBoard);
  const tray=y-hBoard*.5-.062;
  box(0,tray,z+.155,width+.156,.047,.192,l3?teak:steelGrey,l3?wood:steel);
  for(let j=0;j<8;j++)box(-1.81+.288*j,tray+.038,z+.193,.093,.021,.026,j%3===0?'#e6c05d':cream,paint,false,j*.042);
  box(1.281,tray+.065,z+.171,.223,.081,.121,'#8d6442',wood);
  if(l3){
    for(let j=-1;j<=1;j++)fluorescent(k,j*1.77,b+.696,3.397);
  }else{
    box(0,2.974,b+.308,width+.67,.143,.207,iron);
    tube(0,2.964,b+.367,.068,width+.31,iron,steel,0,right);
    for(const side of sides)box((width*.5+.225)*side,2.936,b+.331,.094,.247,.263,steelGrey,steel);
  }
  sign(0,h-.735,b+.176,0,l3?1.158:3.616,l3?'L-3':layouts[v].title,navy,'#fff7da',l3?.358:.476);
  const px=l3?2.77:mba?2.471:2.99,pz=b+(l3?1.867:1.602);
  const put=part(k,px,base,pz);
  put(0,0,.054,.848,.691,.105,iron);
  put(0,0,.595,.715,.524,1.066,oak,wood);
  put(0,.279,.568,.566,.047,.845,l3?'#a36642':'#603926',wood);
  put(0,0,1.125,.905,.682,.071,oak,wood,-.133);
  for(const s of sides)put(.342*s,.277,.581,.044,.092,1.073,steelGrey,steel);
  k.obstacle(px,pz,.871,.717,0,true,1.23,base+.615);
  sign(px,base+.812,pz+.313,0,.514,l3?'L  /  3':'NIT KKR',navy,white,.141);
  k.line(px-.266,base+1.154,pz+.17,px-.266,base+1.393,pz+.171,.01,iron);
  k.line(px-.266,base+1.393,pz+.171,px-.191,base+1.466,pz-.087,.012,iron);
  k.oval(px-.192,base+1.466,pz-.088,.051,.049,.096,iron);
  if(!l3){
    put(0,.033,1.184,.462,.31,.049,iron,paint,-.133);
    put(0,.033,1.214,.414,.268,.015,'#296491',emit,-.133);
    for(let i=0;i<4;i++)put(.274+i%2*.053,-.056+Math.floor(i/2)*.061,1.177,.043,.041,.024,i?'#d7cfbc':'#6cdb99',emit);
    const z=mba?-1.503:-.644;
    tube(0,h-.226,z,.026,.417,iron);
    box(0,h-.504,z,.548,.183,.414,'#c4c0b1');
    if(mba){
      for(const s of sides){
        for(const t of sides)box(s*.319,h-.492,z+.259*t,.017,.301,.019,iron,steel);
        box(0,h-.636,z+.259*s,.651,.023,.022,iron,steel);
        box(s*.319,h-.636,z,.022,.02,.536,iron,steel);
      }
      for(let j=-3;j<=3;j++)box(j*.082,h-.646,z,.013,.016,.524,iron,steel);
    }
    tube(-.111,h-.51,z-.231,.077,.087,iron,paint,0,0,right);
    tube(-.111,h-.51,z-.281,.057,.022,'#d5eaff',emit,0,0,right).info=3.2;
    for(let i=0;i<7;i++)box(.012+i*.031,h-.504,z-.211,.017,.117,.016,'#3e4448');
  }
  let next=false;
  const action=k.action(px,pz,l3?'Show sampling example':'Next slide',()=>{
    next=!next;draw(next);
    action.title=next?'Previous slide':l3?'Show sampling example':'Next slide';
    return next?(l3?'Discrete samples':mba?'Demand and supply':'Circular motion'):(l3?'Continuous signal':mba?'Break-even analysis':'Simple harmonic motion');
  },1.925,'GalleryHorizontalEnd');
  const clockX=l3?4.841:-4.243,clockY=mba?3.62:2.819;
  tube(clockX,clockY,b+.223,.291,.095,iron,paint,0,0,right);
  tube(clockX,clockY,b+.281,.258,.025,cream,paint,0,0,right);
  for(let j=0;j<12;j++)box(clockX+.225*Math.sin(j*pi/6),clockY+.225*Math.cos(j*pi/6),b+.298,.012,.03,.008,iron,paint,false,0,-j*pi/6);
  const hands=[.128,.197].map((len,i)=>({item:box(clockX,clockY,b+.305+i*.009,.013,len,.007,iron),len}));
  let last=-1;
  k.movements.push(()=>{
    const minute=Math.floor(k.context.time()*60);
    if(minute===last)return;
    last=minute;
    hands.forEach(({item,len},i)=>{
      const angle=minute*pi/(i?30:360);
      item.matrix.makeRotationZ(-angle).scale({x:.013,y:len,z:.007});
      item.matrix.setPosition(clockX+.5*len*Math.sin(angle),clockY+.5*len*Math.cos(angle),b+.305+i*.009);
      item.mesh.setMatrixAt(item.ix,item.matrix);
      item.mesh.instanceMatrix.needsUpdate=true;
    });
  });
  if(mba)plant(k,-a+1.29,b+.827,1.21);
}

function benches(k,v){
  const {box,rng,bounds:{x1:a}}=k;
  const l3=v==='lblock',mba=v==='mba',lhc=v==='lhc';
  const length=a-2.293,oak=l3?'#9f5f39':lhc?'#c78f4e':'#aa754c';
  k.tiers.forEach(({z0,y},i)=>{
    for(const side of sides){
      const x=side*(.878+length/2),z=z0+.299;
      const put=part(k,x,y,z);
      put(0,0,.747,length,.465,.066,oak,wood);
      put(0,.227,.727,length,.037,.05,l3?'#724025':'#a36936',wood);
      if(mba)put(0,-.205,.793,length,.037,.034,'#673f2a',wood);
      put(0,-.061,.674,length-.06,.09,.057,iron);
      put(0,-.204,.476,length-.097,.042,l3?.448:mba?.382:.196,l3?'#86482c':oak,wood);
      put(0,.641,.444,length-.019,.366,.07,oak,wood);
      put(0,.631,.387,length-.072,.073,.063,iron);
      if(!lhc)put(0,.842,.74,length,.065,.268,mba?'#32404c':'#8a4c2e',mba?fabric:wood,.091);
      for(const u of [-.47,0,.47]){
        for(const dist of [-.036,.801]){
          const back=dist>0,tall=back&&!lhc?.857:back?.416:.721;
          put(u*length,dist,tall*.5,.044,.049,tall,iron,steel);
          if(lhc)for(let j=0;j<4;j++)put(u*length+.006,dist+.026,.073+rng()*(tall-.183),.031,.004,.016+rng()*.064,'#9c9583',steel);
        }
        put(u*length,.362,.056,.065,.991,.068,iron,steel);
      }
      k.obstacle(x,z+.314,length,1.093,0,true,.887,y+.4435);
      const places=Math.max(1,Math.floor(length/.623));
      for(let n=0;n<places;n++)k.seat(x+length*((n+.5)/places-.5),y+.479,z+.641);
      for(let t=0;t<7;t++)put((rng()-.5)*(length-.18),(rng()-.5)*.416,.781,.021+rng()*.119,.004,.002,'#d6ae77',paint);
      if((i+(side>0?1:0))%3===0){
        const dx=.46*side+(rng()-.5)*.4;
        put(dx,-.013,.794,.297,.219,.024,['#2d535f','#964632','#6c7c5f'][i%3],fabric);
        put(dx,-.013,.809,.288,.211,.011,cream);
        put(dx-.137,-.013,.811,.016,.218,.009,iron,steel);
        put(dx+.198,.004,.788,.016,.163,.014,'#1a4062');
      }
    }
  });
}

function seat(k,x,y,z,yaw,red){
  k.seat(x,y+.489,z,yaw);
  const put=part(k,x,y,z,yaw),colour=red?'#bc343b':'#1e5cb0';
  put(0,0,.268,.118,.153,.456,'#262932',steel);
  put(0,0,.047,.401,.344,.065,iron,steel);
  put(0,0,.433,.523,.481,.111,colour,fabric);
  put(0,.237,.739,.536,.147,.611,colour,fabric,.089);
  put(0,.167,.762,.473,.043,.476,red?'#b42d33':'#225fbb',fabric,.089);
  k.tube(x+.263*Math.sin(yaw),y+1.025,z+.263*Math.cos(yaw),.072,.525,colour,fabric,yaw,right);
  put(0,.28,.849,.536,.103,.154,colour,fabric,.089);
  for(const s of sides){
    put(s*.267,.041,.548,.032,.081,.281,iron,steel);
    put(s*.267,.036,.683,.058,.409,.058,'#482f26',wood);
  }
}
function conference(k){
  const {box,tube,line,obstacle,bounds:{x1:a},height:h}=k;
  // A faceted drum with aligned vertical joints, inset grilles and a
  // stepped soffit. The side wall strips double as the camera boundary.
  const sections=36,span=2*a*Math.tan(pi/sections);
  box(0,h+.124,0,2*a+.61,.248,2*a+.61,'#efebdb',paint);
  for(let i=0;i<sections;i++){
    const yaw=2*pi*i/sections,s=Math.sin(yaw),c=Math.cos(yaw);
    const x=a*s,z=a*c,put=part(k,x,0,z,yaw);
    put(0,0,h/2,span+.043,.187,h,'#dacebc',paint);
    obstacle(x,z,span+.076,.211,yaw,true,h,h/2);
    for(const u of [-.5,0,.5])put(u*span,-.112,h/2,.012,.031,h,'#ad9f8e');
    for(let j=1;j<=7;j++)put(0,-.112,j*.797,span,.03,.012,'#b1a492');
    put(0,-.117,.748,span,.084,1.486,'#9a6546',wood);
    put(0,-.152,1.509,span,.096,.047,'#452e24',wood);
    put(0,-.129,h-.42,span,.14,.448,'#a3734d',wood);
    if(i%3===1){
      put(0,-.144,4.758,1.282,.081,.432,'#aeac9c');
      put(0,-.191,4.758,1.181,.024,.346,'#1d2227');
      for(let j=-2;j<=2;j++)put(0,-.213,4.758+j*.059,1.148,.024,.016,'#4b4a44');
    }
    if(i%6===3){
      put(0,-.154,3.08,.566,.227,.986,'#262326');
      for(let j=0;j<8;j++)put(0,-.275,2.707+j*.108,.503,.029,.008,'#484448');
    }
  }
  const circles=[1.361,3.062,4.908,6.784,8.626];
  for(const [j,r] of circles.entries()){
    const y=h-.096-j*.052,count=Math.round(2*pi*r/1.67);
    k.form('ring',0,y,0,r*2,r*2,3.72,'#e7dfca',paint,false,0,0,right);
    k.form('ring',0,y-.014,0,2*r-.319,2*r-.319,2.089,'#97795a',wood,false,0,0,right);
    for(let i=0;i<count;i++){
      const angle=2*pi*(i+.5*(j%2))/count;
      const x=r*Math.sin(angle),z=r*Math.cos(angle);
      tube(x,y-.103,z,.141,.076,'#655d50',steel);
      tube(x,y-.146,z,.104,.021,'#fff1ce',emit).info=3.31;
    }
  }
  tube(0,h-.034,0,.928,.111,'#c4b091',paint);
  tube(0,h-.099,0,.854,.034,'#fcf3de',emit).info=1.84;
  // The delegate rows are chords of shallow nested arcs. Leave a centre
  // opening and a perimeter stair on both sides at every level.
  const desk='#dcc19d',rim='#523327';
  for(const [row,tier] of k.tiers.entries()){
    const count=9-row;
    for(const side of sides){
      for(let j=0;j<count;j++){
        const x=side*(1.093+j*.706),yaw=Math.atan(.072*x),z=tier.z0+.301-.036*x*x;
        const w=.706/Math.cos(yaw),put=part(k,x,tier.y,z,yaw);
        put(0,0,.761,w+.028,.489,.072,rim,wood);
        put(0,-.011,.805,w+.004,.396,.021,'#c59765',wood);
        put(0,-.14,.412,w+.018,.145,.632,desk,wood);
        put(0,-.221,.412,w-.056,.028,.543,'#e4ceaf');
        put(0,-.149,.087,w+.012,.164,.092,rim,wood);
        put(0,.172,.462,.047,.123,.622,iron,steel);
        seat(k,x+.656*Math.sin(yaw),tier.y,z+.656*Math.cos(yaw),yaw,false);
        obstacle(x+.346*Math.sin(yaw),z+.346*Math.cos(yaw),w,1.149,yaw,true,1.075,tier.y+.538);
      }
    }
  }
  // Break the circular table on both sides of the main aisle.
  const radius=2.249,centre=-2.591,n=22;
  for(let i=0;i<n;i++){
    if(i%(n/2)<2)continue;
    const theta=(i-.5)*2*pi/n,x=radius*Math.sin(theta),z=centre+radius*Math.cos(theta);
    const put=part(k,x,0,z,theta),w=2*radius*Math.tan(pi/n);
    put(0,0,.768+(i%2)*.002,w+.122,.747,.063,rim,wood);
    put(0,.023,.808+(i%2)*.002,w+.09,.603,.023,'#be8957',wood);
    put(0,-.231,.401,w-.056,.131,.669,desk,wood);
    put(0,-.311,.398,w-.119,.047,.544,'#c6996f',wood);
    put(0,-.222,.075,w-.033,.156,.101,rim,wood);
    put(0,.147,.823,.451,.269,.012,'#423c35');
    if(i%2===0)put(.031,.144,.832,.293,.204,.011,cream);
    const sx=Math.sin(theta),cz=Math.cos(theta);
    const px=x-.159*sx,pz=z-.159*cz;
    tube(px,.837,pz,.062,.034,iron);
    line(px,.848,pz,px,1.069,pz,.01,iron);
    line(px,1.069,pz,x+.056*sx,1.194,z+.056*cz,.011,iron);
    k.oval(x+.072*sx,1.199,z+.072*cz,.034,.044,.092,iron,fabric,theta,0,-.46);
    seat(k,x+.883*sx,0,z+.883*cz,theta,true);
    obstacle(x+.412*sx,z+.412*cz,w+.066,1.584,theta,true,1.076,.538);
  }
  for(const s of sides){
    const x=s*4.95,z=-4.43;
    plant(k,x,z,1.25);
    k.action(s*3.58,centre,'Applaud',()=>{k.context.social.emote('clap');},1.29,'Hand');
  }
  box(0,3.631,a-.549,4.491,1.039,.096,'#655344',wood);
  k.sign(0,3.631,a-.615,pi,4.307,'SENATE HALL|NIT KURUKSHETRA','#302d2d','#f5dda5',.93);
  k.uniforms.fixture.value.set(0,3.56,centre,1.284);
}

export function buildLecture(k,config,variant){
  const {bounds:{z1:d},height:h}=k;
  const senate=variant==='senate';
  k.uniforms.strip.value=senate?1.56:.98;
  k.uniforms.floorSet.value.set(h,3.27,.327,3.27);
  floor(k,variant);
  if(senate)conference(k);
  else{
    shell(k,config,variant);
    front(k,variant);
    benches(k,variant);
  }
  door(k,config,variant);
  const z=senate?-d+2.511:d-2.179;
  k.start={x:0,z,y:k.ground(0,z),yaw:senate?pi:0,pitch:senate?.043:-.108};
  return k.start;
}
