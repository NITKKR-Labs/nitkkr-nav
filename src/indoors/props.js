import {surrounds} from './neighbourhood.js';
import {createWindowCrowns} from '../nature/window-crowns.js';
import {blockPrint,checks,curtain,brick,emit,fabric,glass,leaf,paint,pi,plaster,right,steel,stone,stripe,terrazzo,tile,wood } from './kit.js';
const iron='#292e32', silver='#a8afaf', paper='#ede9d8', cream='#e5dfd3';
const palette=['#a64631','#37566c','#d9b558','#28736b','#804356','#65523a','#405a45','#d3c3aa'];
export const pick=(k,colors=palette)=>colors[Math.floor(k.rng()*colors.length)];

export function fan(k,x,z,drop=.51,shade='#dedbd1'){
  const {height:h,tube,box,oval}=k,y=h-drop;
  tube(x,h-.064,z,.103,.119,shade,paint);
  tube(x,h-drop*.5,z,.017,drop,iron);
  tube(x,y,z,.13,.09,shade,paint);
  oval(x,y-.048,z,.244,.087,.244,shade,paint);
  const rotor=k.animated(x,y,z,()=>{
    for(let i=0;i<3;i++){
      const angle=2*pi*i/3;
      box(x+Math.sin(angle)*.41,y,z+Math.cos(angle)*.41,.105,.018,.607,shade,paint,false,angle,-.1);
    }
  });
  const rate=4.4+2.2*k.rng();
  rotor.spinning=true;
  (k.fans??=[]).push({x,y,z,rotor});
  k.movements.push(dt=>{if(rotor.spinning)rotor.turn(rotor.angle+rate*dt);});
  return rotor;
}
export function fluorescent(k,x,z,y=k.height-.12,angle=0){
  const {box,tube,height:h}=k;
  if(h-y>.25)for(const s of [-.42,.42])tube(x+Math.cos(angle)*s,(h+y)/2,z-Math.sin(angle)*s,.009,h-y,silver);
  box(x,y,z,1.23,.055,.106,cream,paint,false,angle);
  const strip=box(x,y-.038,z,1.18,.029,.077,'#e0faff',emit,false,angle);
  strip.info=3.12;
}
export function plant(k,x,z,sz=1,y=0){
  const {form,tube,line,rng}=k;
  form('bowl',x,y+.167*sz,z,.44*sz,.334*sz,.44*sz,'#ae5e44',plaster,false);
  tube(x,y+.32*sz,z,.228*sz,.05*sz,'#ae5843',paint);
  tube(x,y+.351*sz,z,.202*sz,.016*sz,'#413325',plaster);
  if(y===0)k.obstacle(x,z,.36*sz,.36*sz);
  for(let j=0;j<14;j++){
    const a=j*2.39,b=rng(),r=(.065+b*.19)*sz;
    const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
    const yy=y+sz*(.96-.31*b+rng()*.22);
    line(x,y+.35*sz,z,xx,yy,zz,.008*sz,'#517343',paint);
    form('oval',xx,yy,zz,.134*sz,.324*sz,.049*sz,pick(k,['#77894c','#456538','#4d722b','#7b9d3d']),leaf,false,-a,-.4-b*.84,.24);
  }
}
export function books(k,x,y,z,n=12,face=0,detail=true){
  const {box,rng}=k;
  let dx=-n*.021;
  for(let i=0;i<n;i++){
    const w=.021+.048*rng(),h=.18+.119*rng(),front=.111+rng()*.012;
    const co=pick(k),u=dx+w/2;
    const add=(du,dv,dh,width,height,depth,color)=>{
      box(x+(u+du)*Math.cos(face)+dv*Math.sin(face),y+dh,z-(u+du)*Math.sin(face)+dv*Math.cos(face),
        width,height,depth,color,paint,false,face);
    };
    add(0,0,h/2,w-.002,h,front*2,co);
    if(detail){
      add(0,front,h*.29,w*.9,h*.082,.003,cream);
      if(rng()>.52)add(0,front,h*.89,w*.92,.005,.003,'#cfb683');
      add(0,0,h,w*.81,.002,.174,paper);
    }
    dx+=w;
  }
}
export function chair(k,x,z,direction=0,c='#284f5a',solid=false,y=0,wide=.46){
  const {box}=k;
  // Front faces -Z, backrest lies on the positive side.
  const c0=Math.cos(direction),s0=Math.sin(direction);
  const place=(u,v,h,a,b,d,col,ty,tilt=0)=>box(x+c0*u+s0*v,y+h,z-s0*u+c0*v,a,b,d,col,ty,false,direction,0,tilt);
  place(0,0,.444,wide,.066,.416,c,fabric);
  place(0,.2,.688,wide,.34,.056,c,fabric,.084);
  for(const u of [-1,1])for(const v of [-1,1])place(u*wide*.408,v*.177,v===1?.28:.206,.029,v===1?.56:.411,.028,iron,steel);
  if(solid)k.obstacle(x,z,wide,.46,direction,true,.87,y+.435);
  k.seat(x,y+.477,z,direction);
}
export function table(k,x,z,w,d,h=.77,top='#b78351',mat=wood,solid=true){
  const {box}=k;
  box(x,h-.022,z,w,.046,d,top,mat);
  box(x,h-.083,z,w-.097,.081,d-.115,iron,paint);
  for(const u of [-1,1])for(const v of [-1,1])box(x+u*(w*.5-.064),(h-.054)*.5,z+v*(d*.5-.066),.043,h-.055,.043,iron,steel);
  if(solid)k.obstacle(x,z,w,d,0,true,h,h/2);
}
export function bed(k,x,z,bedding=true,wide=.92,pattern=false){
  const {box,oval,rng}=k;
  const co=pick(k),steelFrame=pick(k,[iron,'#72543e','#544337']);
  box(x,.36,z,1.97,.087,wide,'#906343',wood);
  k.obstacle(x,z,1.97,wide,0,true,.56,.28);
  for(const u of [-1,1]){
    for(const v of [-1,1])box(x+u*.913,.19,z+v*(wide*.5-.045),.054,.38,.054,steelFrame,steel);
    box(x,.35,z+u*wide*.5,1.968,.089,.026,steelFrame,steel);
  }
  box(x+.95,.531,z,.042,.49,wide,steelFrame,wood);
  if(!bedding)return;
  const sheet=pick(k,['#e0dbca','#96b0bb','#ecd7d0','#a78e89','#aeb7a0','#617b92']);
  k.form('mattress',x,.465,z,1.904,.137,wide-.012,sheet,pattern?checks:fabric);
  k.form('cushion',x+.649,.598,z-.021,.446,.149,wide*.705,paper,fabric,false,(rng()-.5)*.2);
  const quilt=pick(k,[stripe,blockPrint,checks,fabric,blockPrint]);
  k.form('quilt',x-.558,.584,z,.671,.092,wide*1.393,co,quilt,false,(rng()-.5)*.059);
  if(rng()>.59){
    box(x-.121,.801,z,.406,.037,.599,'#c5837f',paint);
    for(const du of [-.169,.169])for(const dv of [-.249,.249])box(x-.12+du,.661,z+dv,.018,.24,.018,iron,steel);
    box(x-.11,.83,z,.256,.017,.19,paper,paint,false,.136);
  } else if(rng()>.49){
    for(let i=0;i<3;i++)box(x+.1,.55+i*.033,z+.1,.261,.037,.252,pick(k),fabric,false,rng()*.4);
  }
}
export function cooler(k,x,z,face=0){
  const {box,tube}=k;
  const c=Math.cos(face),s=Math.sin(face);
  const add=(a,b,y,w,h,d,co,mat=steel)=>box(x+a*c+b*s,y,z-a*s+b*c,w,h,d,co,mat,false,face);
  add(0,0,.078,1.22,.156,.94,'#8e877b',stone);
  add(0,0,.767,.98,1.199,.68,'#adb5b6');
  k.obstacle(x,z,1.12,.87,face,true,1.45,.72);
  add(0,.36,.89,.946,.063,.19,'#747c7c');
  for(let i=0;i<15;i++)add(0,.343,.26+i*.033,.785,.015,.012,'#434b4f');
  for(const a of [-.286,0,.286]){
    add(a,.39,1.122,.041,.041,.125,'#c4d2da');
    add(a,.453,1.09,.047,.061,.04,'#d9d4d1');
    add(a,.39,1.163,.079,.018,.081,'#326097',paint);
  }
  add(0,-.204,1.726,.41,.353,.196,'#e0ded6',paint);
  tube(x-s*.21,1.47,z-c*.21,.027,.36,iron);
  k.sign(x+s*.352,1.295,z+c*.352,face,.454,'WATER','#15626f','#eff3ea',.091);
}
export function notice(k,x,z,face=0,title='NOTICE BOARD'){
  const {box,rng}=k,c=Math.cos(face),s=Math.sin(face);
  const add=(a,b,y,w,h,d,co,knd=paint,ang=0)=>box(x+a*c+b*s,y,z-a*s+b*c,w,h,d,co,knd,false,face,ang);
  add(0,0,1.544,1.85,1.141,.06,'#5a4535',wood);
  add(0,.031,1.544,1.777,1.071,.02,'#203932',fabric);
  for(let i=0;i<16;i++){
    const px=i%8*.213-.74+(rng()-.5)*.077,py=1.34+Math.floor(i/8)*.36+(rng()-.5)*.095;
    const dz=.042+i*.00059;
    add(px,dz,py,.196,.282,.004,rng()>.21?paper:pick(k,['#ebce87','#94bdc8','#db9782']),paint,(rng()-.5)*.116);
    for(let j=0;j<6;j++)add(px,dz+.0029,py+.087-.028*j,j===0?.097:.14,.004,.001,'#77766b');
    add(px,dz+.004,py+.111,.011,.011,.008,'#ab3422');
  }
  k.sign(x+s*.061,2.125,z+c*.061,face,.98,title,'#2f4656','#f2efdf',.15);
}

// A rectangular window in a wall parallel to Z. Its bars are real casters.
// Windows on opposing sides never use an opaque sky texture.
export function windowBay(k,x,z,width,wall,frame,options={}){
  const {box,height:h}=k;
  const {sill=.89,head=Math.min(h-.38,2.69),opening=width*.67,drape,diamonds=false,front=1,style=plaster}=options;
  const side=(width-opening)*.5;
  for(const d of [-1,1]){
    if(side>0)box(x,h*.5,z+d*(width-side)/2,.18,h,side,wall,style);
    box(x,(head+sill)/2,z+d*opening/2,.163,head-sill,.058,frame,paint);
  }
  if(sill>0)box(x,sill/2,z,.18,sill,opening,wall,style);
  box(x,(h+head)/2,z,.18,h-head,opening,wall,style);
  box(x+.04*front,sill,z,.351,.086,opening+.094,'#9a998e',stone);
  for(const y of [sill+.057,head,head-.368])box(x,y,z,.14,.056,opening,frame,paint);
  for(const d of [-.25,0,.25])box(x,(head+sill)/2,z+opening*d,.064,head-sill,.031,frame,paint);
  const n=Math.ceil(opening/.184);
  for(let i=0;i<=n;i++) {
    let zz=z+opening*(i/n-.5);
    box(x+.082*front,(head+sill)*.5,zz,.012,head-sill-.05,.012,'#d8d5c9',steel);
    if(diamonds&&i<n)for(const frac of [.25,.71]){
      const y=sill+(head-sill)*frac;
      for(const s of [-1,1])for(const b of [-1,1]){
        box(x+.094*front,y+s*.052,zz+opening/n*(.5+b*.25),.012,.147,.013,'#d6d5c9',steel,false,0,0,-b*s*.78);
      }
    }
  }
  if(!diamonds)for(let j=1;j<=4;j++)box(x+.073*front,sill+j*(head-sill)/5,z,.014,.014,opening,'#bfbeb3',steel);
  if(drape){
    box(x+.26*front,head+.13,z,.03,.03,opening+.41,'#736353',steel);
    for(const sign of [-1,1]){
      const end=sill>.6?.713:.12;
      const reach=Math.min(opening*.44,.293+k.rng()*.298);
      const xx=x+.253*front,zz=z+sign*(opening*.5+.095-reach/2);
      const shade=Array.isArray(drape)?drape[sign===1?0:1]:drape;
      k.form('pleat',xx,(head+.107+end)*.5,zz,reach,head+.107-end,.112,shade,curtain,false,front*right);
      for(let i=0;i<6;i++)k.form('ring',xx,head+.121,zz+reach*((i+.5)/6-.5),.062,.063,.063,'#9d8867',steel);
    }
  }
}
export function exterior(k,level,{court=false,lawn=false,co='#eee4d4',levels=3,sport=false}={}){
  const {box,line,form,rng,bounds:b}=k;
  const buds=[];
  const ground=-(level*3.25+.15);
  box(0,ground-.12,0,390,.24,370,sport?'#627544':'#73864a',16);
  for(const side of [1,-1]){
    const outer=side<0?b.x0:b.x1;
    box(outer+side*1.24,ground+.02,0,2.6,.039,b.z1-b.z0+40,'#9c9488',terrazzo);
    if(side<0&&court){
      box(outer-9,ground+.05,.2,6.44,.093,13.8,'#b19f92',terrazzo);
      for(const x of [-3.01,-2.531,0,2.531,3.01])box(outer-9+x,ground+.106,.2,.037,.013,13.37,paper,paint);
      for(const z of [-6.65,-5.92,-1.97,1.97,5.92,6.65])box(outer-9,ground+.107,z+.2,6.014,.013,.039,paper,paint);
      for(const x of [-12.26,-5.74])k.tube(outer+x,ground+.79,.21,.033,1.58,iron);
      for(let j=0;j<24;j++)box(outer-9,ground+.91+j*.026,.21,6.48,.004,.007,iron);
      box(outer-9,ground+1.536,.21,6.48,.035,.03,cream);
    }
    if(side<0&&!lawn){
      const x=outer-23.6;
      box(x-2,ground+levels*1.62,0,4,levels*3.24,b.z1-b.z0+51,co,plaster);
      for(let j=0;j<levels;j++){
        const y=ground+j*3.24;
        box(x+.6,y+.12,0,1.51,.21,b.z1-b.z0+49,'#d7c8b2',plaster);
        for(let i=-12;i<=12;i++){
          box(x+.066,y+1.39,i*3.3,.12,2.31,1.38,'#293846',glass);
          box(x+1.24,y+.71,i*3.3,.13,.928,2.79,co,plaster);
          box(x+1.24,y+1.25,i*3.3,.032,.042,3.3,iron);
          box(x+1.22,y+1.61,i*3.3+1.52,.249,3.2,.3,co,plaster);
          if(rng()>.63)box(x+1.322,y+.99,i*3.3,.031,.69,.63,pick(k),fabric);
        }
      }
    }
    // A row of tree crowns gives real parallax behind window bars.
    for(let i=-6;i<=6;i++){
      const x=outer+side*(sport?(i%3===1?6.8+rng()*1.7:17.8+rng()*6.7):6.6+rng()*9);
      const z=i*5.4+rng()*1.5;
      if(court&&side<0&&Math.abs(z)<7.1)continue;
      const h=3.4+rng()*6.4;
      const stem={x,z,h},radius=.073+.012*h;
      k.tube(x,ground+h*.47,z,radius,h,'#614e40',wood);
      k.tube(x,ground+.65,z,radius+.007,1.3,'#d2d1ba',plaster);
      for(let j=0;j<6;j++){
        const a=j*2.399,d=1.3+rng()*1.96;
        const xx=x+Math.cos(a)*d*.69,zz=z+Math.sin(a)*d*.69,yy=ground+h+(rng()-.4)*2.89;
        line(x,ground+h*.56,z,xx,yy,zz,.065,'#57463b',wood);
        buds.push([xx,yy,zz,1.74,a,stem]);
      }
    }
  }
  surrounds(k,ground,buds,{sport,lawn});
  k.group.add(createWindowCrowns(k.uniforms,buds));
}
export function rack(k,x,z,rows=5,width=1.38,co='#97734c'){
  const {box,rng}=k;
  box(x,.18*rows,z-.156,width,.36*rows,.027,co,wood);
  for(let j=0;j<=rows;j++)box(x,.06+j*.356,z,width,.027,.35,co,wood);
  for(const sign of [-1,1])box(x+sign*width*.49,.18*rows,z,.046,rows*.375,.35,co,wood);
  k.obstacle(x,z,width,.35);
  for(let j=0;j<rows;j++)books(k,x,.078+j*.356,z+.035,Math.floor((.68+rng()*.19)*width/.047),0,j===1||j===3);
}
