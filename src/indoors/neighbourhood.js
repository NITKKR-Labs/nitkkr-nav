// A window should face a neighbourhood, not a painted horizon. Choose a
// room-local bearing from the long wall. Opposing wings are estimated.
import {glass,plaster,paint,stone,steel,pi,seeded} from './kit.js';
export function alignment(entry,section) {
  const wall=entry.building.footprint;
  let length=0,bearing=0;
  for(let i=0;i<wall.length;i++){
    const [x,z]=wall[i],[a,b]=wall[(i+1)%wall.length];
    const d=Math.hypot(a-x,b-z);
    if(d>length){bearing=Math.atan2(a-x,z-b);length=d;}
  }
  // A number of short facade returns can dominate a stair-rich outline.
  // The eastern hostel grouping has a common grid bearing.
  if(['h1','h2','h3','h4','h5','h6','h7','h8','h9'].includes(entry.id))bearing=-66*pi/180;
  if(Math.cos(bearing)>0)bearing+=pi;
  if(section?.wing%2)bearing+=pi;
  return bearing;
}
// The centre and dominant orientation of surrounding buildings come from
// the mapped polygons. Keep only the distant outer volume at window scale.
function ranges(k,y0){
  const {entry,heading,directory,box}=k;
  const c=Math.cos(heading),s=Math.sin(heading);
  for(const other of directory.structures){
    if(entry===other||other.building.area_m2<110)continue;
    const dx=other.x-entry.x,dz=other.z-entry.z;
    const x=dx*c+dz*s,z=-dx*s+dz*c;
    if(Math.abs(x)>151||Math.abs(z)>112||Math.abs(x)<29)continue;
    const angle=alignment(other,null),cc=Math.cos(angle),ss=Math.sin(angle);
    let x0=9999,x1=-9999,z0=9999,z1=-9999;
    for(const [u,v] of other.building.footprint){
      const ax=(u-other.x)*cc+(v-other.z)*ss,az=-(u-other.x)*ss+(v-other.z)*cc;
      x0=Math.min(x0,ax);x1=Math.max(x1,ax);z0=Math.min(z0,az);z1=Math.max(z1,az);
    }
    const w=Math.min(26,x1-x0),l=Math.min(75,z1-z0);
    const turn=heading-angle;
    const reaches=Math.abs(Math.cos(turn))*w+Math.abs(Math.sin(turn))*l;
    if(Math.abs(x)-reaches*.5<27.4)continue;
    const h=other.levels*3.24, tone=other.profile?.tone||other.building.colour||'#c39272';
    const tint=typeof tone==='string'&&tone.startsWith('#')?tone:'#c39272';
    box(x,y0+h/2,z,w,h,l,tint,18,false,turn);
    box(x,y0+h+.128,z,w+.355,.31,l+.355,'#d6c5b3',plaster,false,turn);
    if(Math.abs(x)<80&&h>5)for(let j=0;j<3;j++){
      const d=(j-1)*l*.29;
      k.tube(x+Math.sin(turn)*d,y0+h+.756,z+Math.cos(turn)*d,.841,1.232,'#46484a',paint);
    }
  }
}
function bike(k,x,y,z,bearing,tone){
  const c=Math.cos(bearing),s=Math.sin(bearing);
  const place=(u,v,h)=>[x+u*c+v*s,y+h,z-u*s+v*c];
  const line=(a,b,color,th=.021)=>k.line(...place(...a),...place(...b),th,color,steel);
  const black='#253035',grey='#adb6ae';
  for(const a of [-.524,.524]){
    k.form('ring',...place(0,a,.347),.68,.68,.62,black,paint,false,bearing+pi*.5);
    k.form('ring',...place(0,a,.347),.61,.61,.41,grey,steel,false,bearing+pi*.5);
    for(let i=0;i<4;i++){
      const angle=i*pi/4;
      const dv=Math.sin(angle)*.314,h=Math.cos(angle)*.314;
      line([0,a+dv,.347+h],[0,a-dv,.347-h],grey,.0048);
    }
  }
  const front=[0,-.34,.83],seat=[0,.202,.874],pedal=[0,.075,.298];
  line([0,-.524,.347],[0,-.246,1.039],tone);line(front,pedal,tone);
  line(seat,front,tone);line(seat,pedal,tone);line(seat,[0,.524,.347],tone);
  line(pedal,[0,.524,.347],tone);line([-.238,-.246,1.039],[.238,-.246,1.039],black);
  k.box(...place(0,.215,.91),.168,.083,.218,black,paint,false,bearing);
}
export function surrounds(k,ground,buds,{sport,lawn}){
  const {box,tube,bounds:b,entry}=k;
  const random=seeded('weathered '+entry.label),h=ground;
  ranges(k,h);
  for(const sign of [1,-1]){
    const edge=sign>0?b.x1:b.x0;
    const u=d=>edge+sign*d;
    const courtside=entry.profile&&['h7','h8','h9','h10','gh4'].includes(entry.id);
    if(sign>0&&courtside){
      // Recessed ranks of balconies and the dark flush lines left by rain.
      const levels=entry.profile.floors,tone=entry.profile.wall;
      const depth=29.5;
      box(u(depth+2.4),h+levels*1.62,0,4.8,levels*3.24,91,tone,plaster);
      for(let j=0;j<levels;j++){
        const y=h+j*3.24;
        box(u(depth-.88),y+.15,0,1.83,.232,91,'#8b7970',stone);
        box(u(depth-1.598),y+.564,0,.257,.78,91,tone,plaster);
        box(u(depth-1.61),y+1,0,.274,.097,91,'#938b76',stone);
        for(let i=-13;i<=13;i++){
          const z=i*3.28;
          box(u(depth-.066),y+1.39,z,.14,2.214,1.48,entry.profile.trim,paint);
          box(u(depth-.151),y+1.54,z+.08,.036,1.626,1.04,'#425359',glass);
          box(u(depth-1.474),y+1.622,z+1.567,.314,3.24,.329,tone,plaster);
          if(random()>.74)box(u(depth-1.762),y+.845,z,.037,.487,.695,random()>.51?'#335d7d':'#ab6a43',paint);
        }
      }
    }
    // A concrete service lane and alternating white kerb blocks. Keep
    // athletic courts free and place the lane beyond them.
    if((!sport&&(sign===1||lawn))||(sport&&sign===1)){
      const d=sport?14.2:courtside?16.76:13.15;
      box(u(d),h+.027,0,4.9,.044,123,'#888579',stone);
      for(const ds of [-2.41,2.41]){
        for(let j=-29;j<=29;j++){
          box(u(d+ds),h+.082,j*1.237,.187,.149,1.235,j%2?'#dfdccd':'#3f4240',paint);
        }
      }
      for(let j=-2;j<=2;j++){
        const x=u(d-2.89),z=j*14.55+3.88;
        tube(x,h+2.994,z,.058,5.992,'#788282',steel);
        k.line(x,h+5.597,z,x+sign*1.41,h+6.11,z,.049,'#788282',steel);
        box(x+sign*1.367,h+6.105,z,.74,.115,.286,'#43545a');
        box(x+sign*1.367,h+6.032,z,.665,.031,.229,'#ffeead',17);
        box(x,h+.44,z,.272,.85,.311,'#e9decb',plaster);
      }
      if(entry.profile)for(let i=0;i<6;i++)bike(k,u(3.8+random()*.33),h+.011,(i-2.5)*.864+5.1,1.41+random()*.18,i%2?'#334044':'#96473f');
      for(let j=0;j<5;j++){
        const z=-32+14*j;
        box(u(d-3.73),h+.361,z,1.34,.73,12.476,'#486537',16);
        for(let i=0;i<6;i++)buds.push([u(d-3.73),h+.64,z-5+i*2,.946,.6]);
      }
    }
    if(sport){
      // Low beds and the sunlit strip of dry earth beneath the hedge
      // break up the view through the lower panes of the gym windows.
      const bed=sign>0?10.3:12.1;
      for(let j=-5;j<=5;j++){
        const z=j*5.7+(random()-.5)*.63;
        if(Math.abs(z-7)<2.4)continue;
        const a=u(bed+(random()-.5)*.81);
        box(a,h+.017,z,1.647,.026,5.93,'#756043',16);
        for(let n=0;n<4;n++){
          const b=z+n*1.417-2.11,t=.59+random()*.413;
          box(a,h+t*.43,b,1.14,t*.83,1.53,n%2?'#445c25':'#465d31',11);
          buds.push([a,h+t*.537,b,.751+random()*.186,t]);
        }
      }
    }
    // A second line of canopy breaks the horizon even on the upper levels.
    for(let j=0;j<19;j++){
      const x=u(28+random()*28),z=(j-9)*5.98+(random()-.5)*4;
      const y=h+5+random()*11;
      tube(x,(h+y)/2,z,.257,y-h,'#695344',paint);
      const stem={x,z,h:y-h};
      for(let n=0;n<3;n++)buds.push([x+random()*2.56-1.29,y+random()*3.4,z+random()*3.6-1.78,3+random()*2.44,n*.74,stem]);
    }
    // Unresolved tree lines stop here, far beyond the mapped windows.
    for(let j=-6;j<=6;j++){
      const height=3+random()*4;
      box(u(93+random()*6),h+height*.5,j*12.29,16,height,13,j%2?'#394933':'#3d5033',16);
    }
  }
}

