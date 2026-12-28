import { FINISH as F } from '../things/paint.js';
import { kit, WHITE, INK, STEEL, STONE, rad, sRGB, rect, tone } from './kit.js';
import { COURTS as C, HOSTEL_BASKETBALL, HARIHAR_SAND, fieldPoint } from './sports-layout.js';
import { courtSurfaces } from './surfaces.js';
import { basketballCourt } from './court-hardware.js';
import { additionalFields } from './athletic-fields.js';
import { swimmingPool } from './pool.js';
import { openGym } from './open-gym.js';

const BLUE = sRGB(0x285a84), RED = sRGB(0xd74925);
const both = [-1, 1];

// The residential court retains its original painted, opaque boards.
function hostelBasket(k) {
  const { box, draw, solid, face } = k;
  const { rimY: y, rimR } = C.basketball;
  // White folded steel standards, behind the glass as seen at 02:03.
  // Their square mounting plate and four anchor bolts sit in the runoff.
  box(0,0,-3.31,.723,.207,.684,STONE,F.cement,.32);
  box(0,.207,-3.31,.397,.063,.405,STEEL,F.metal,.17);
  for(const sx of both)for(const sz of both)
    draw(INK,F.metal,.26).post(sx*.149,-3.31+sz*.153,.019,.019,.268,.299,6);
  box(0,.269,-3.31,.233,1.798,.249,WHITE,F.enamel);
  box(0,.285,-3.31,.248,.073,.273,STEEL,F.enamel);
  solid(0,-3.31,.281,.287,2.914);
  const arm=(u,v,w,d)=>{
    const q=([z,h],s,t)=>[s*w,h+t*d,z];
    const sides=[[-1,-1],[1,-1],[1,1],[-1,1]];
    for(let i=0;i<4;i++){
      const a=sides[i],b=sides[(i+1)%4];
      draw(WHITE,F.enamel).quad(q(u,...a),q(u,...b),q(v,...b),q(v,...a));
    }
  };
  arm([-3.429,1.941],[-1.939,3.428],.112,.146);
  arm([-2.019,3.421],[-.497,3.363],.091,.082);
  draw(WHITE,F.enamel).tube([0,1.697,-3.31],[0,3.36,-1.38],.042,7);
  box(0,3.432,-.516,1.643,.082,.069,STEEL,F.enamel);
  for(const dx of both) {
    draw(WHITE,F.enamel).tube([0,3.36,-1.9],[dx*.71,3.368,-.496],.038,6);
    draw(WHITE,F.enamel).tube([0,3.36,-1.4],[0,3.36+dx*.438,-.496],.036,6);
  }
  box(0,y-.15,-.449,1.80,1.05,.068,sRGB(0xe8ddba),F.skylight,.042);
  for(const t of both){
    box(t*.875,y-.15,-.487,.043,1.05,.033,STEEL,F.enamel);
    box(0,y+.367+t*.498,-.49,1.81,.044,.031,STEEL,F.enamel);
    for(const a of both)draw(INK,F.metal,.179).tube([t*.747,y+.392+a*.404,-.469],[t*.747,y+.392+a*.404,-.396],.017,5);
  }
  for (const side of both) {
    box(side*.868,y-.15,-.404,.056,1.05,.018,BLUE);
    box(0,y+.375+side*.495,-.404,1.79,.056,.018,BLUE);
    box(side*.27,y,-.399,.047,.45,.02,RED);
    box(0,y+.225+side*.2,-.4,.588,.05,.02,RED);
  }
  box(0,y-.11,-.349,.15,.118,.146,RED,F.enamel);
  box(0,y-.018,-.291,.12,.032,.16,RED,F.enamel);
  const corner = (j,r,h,phase = 0) => [r*Math.sin(j*Math.PI/10+phase),y+h,r*Math.cos(j*Math.PI/10+phase)];
  for (let j=0;j<20;j++) {
    draw(RED,F.enamel).tube(corner(j,rimR,0),corner(j+1,rimR,0),.011,6);
    // Knotted, tapered net. Twisted strands retain the open centre.
    if (j%2) continue;
    for (const a of both) {
      draw(WHITE).tube(corner(j,rimR,-.01),corner(j+a,.144,-.212),.0048,3);
      draw(WHITE).tube(corner(j+a,.144,-.212),corner(j,.119,-.422),.0048,3);
    }
  }
}

function wicket(k, separateBails) {
  const { draw, box } = k;
  const y = C.cricket.wicketY, willow = sRGB(0xdab07b);
  for (const x of [-.095, 0, .095]) {
    draw(willow,F.cement,.07).post(x,0,.019,.019,0,y,9);
    for (const pos of [.135, .166, .568, .59]) draw(RED).post(x,0,.0195,.0195,pos,pos+.013,9,false);
  }
  if(separateBails)return;
  for (const i of both) {
    draw(willow).tube([0,y,0],[i*.101,y,0],.007);
    box(i*.048,y-.011,0,.068,.023,.024,WHITE);
  }
}

function goal(k) {
  const { draw, post } = k;
  const w=C.football.goalWidth/2, h=C.football.goalY;
  for (const x of [-w,w]) {
    draw(WHITE,F.blocks,-.532).post(x,0,.06,.06,0,h,9);
    draw(STEEL,F.metal,.266).post(x,0,.085,.082,.062,.146,9);
    draw(WHITE,F.enamel).tube([x,h-.571,0],[x,h,-.609],.023);
    for(let j=0;j<4;j++){
      const y=.52*j+.232;
      draw(tone(WHITE,.67),F.enamel).tube([x,y,0],[x,y,-.168],.011,5);
    }
    draw(WHITE,F.metal,.17).tube([x,h,0],[x,h,-.93],.033);
    draw(WHITE,F.metal,.17).tube([x,h,-.93],[x,.04,-2.03],.03);
    draw(WHITE,F.metal,.27).tube([x,.04,-2.03],[x,.04,0],.027);
    draw(WHITE,F.net,.125).quad([x,.06,-2.03],[x,.06,0],[x,h,0],[x,h,-.93]);
    post(x,0,.069,h);
  }
  draw(WHITE,F.blocks,-.543).tube([-w-.059,h,0],[w+.059,h,0],.06,9);
  draw(STEEL,F.metal,.11).tube([-w,.042,-2.03],[w,.042,-2.03],.022);
  draw(WHITE,F.net,.128).quad([-w,.04,-2.03],[w,.04,-2.03],[w,h,-.93],[-w,h,-.93]);
  draw(WHITE,F.net,.128).quad([-w,h,-.93],[w,h,-.93],[w,h,0],[-w,h,0]);
}

// Clip 0009, 150 s. Three tiered benches beyond the west light poles
// and a separate enclosure around the southern sand fields.
function courtside(k) {
  const { box, draw, solid, at, face }=k;
  function fence(length) {
    box(0,.018,0,length,.396,.226,WHITE,F.cement,.483);
    box(0,.397,0,length,.069,.254,WHITE,F.tread);
    box(0,2.951,0,length,.049,.045,INK,F.enamel);
    face(0,.453,0,length,2.512,INK,F.net,-.091);
    const count=Math.ceil(length/2.742);
    for(let i=0;i<=count;i++){
      const x=length*(i/count-.5);
      draw(INK,F.enamel).post(x,0,.043,.039,.391,3.043,5);
      box(x,.42,0,.116,.239,.119,INK,F.enamel);
    }
    solid(0,0,length,.213,3.052);
  }
  // The southern fields' north boundary. Leave two approaches through.
  for(const [x,w] of [[-23.46,12.63],[-2.75,22.094],[17.16,11.323]]) {
    at(x,35.93,0,()=>fence(w));
  }
  at(-29.74,51.42,Math.PI/2,()=>fence(30.98));
  at(22.782,51.42,Math.PI/2,()=>fence(30.98));
  for(const offset of [-2.748,.075,7.608]) at(-13.067,offset,Math.PI/2,()=>{
    const blue=sRGB(0x207c9d);
    for(let i=0;i<3;i++) {
      const x=0,y=.186+i*.344,z=.63-i*.654;
      box(x,.018,z,2.492,y,.683,WHITE,F.tread);
      box(x,y+.017,z,2.528,.119,.627,blue,F.enamel);
      box(x,y+.136,z+.271,2.543,.032,.074,tone(blue,1.314),F.tread);
      for(let j=-1;j<=1;j++)box(j*.936,y+.152,z,.026,.009,.615,STEEL,F.metal,.312);
      solid(x,z,2.512,.667,y+.149);
      for(const j of [-1,0,1])k.seat(j*.751,y+.154,z+.087);
    }
    for(const s of both){
      draw(INK,F.enamel).tube([1.267*s,.941,.95],[1.267*s,1.775,-.956],.028,6);
      for(const z of both)draw(INK,F.enamel).post(1.267*s,.906*z,.031,.031,.016,1.371-.434*z,6);
      solid(1.263*s,0,.051,1.942,1.68);
    }
  });
}

function net(k, half, height, depth, colour, ballBadminton=false) {
  const { draw, post, solid } = k;
  for (const x of [-half,half]) {
    const finish=ballBadminton?draw(WHITE,F.blocks,-.41):draw(colour,F.metal,.32);
    finish.post(x,0,.043,.043,0,height+.15,7);
    draw(STONE,F.cement,.22).post(x,0,.116,.095,0,.14,7);
    if(ballBadminton)draw(STEEL,F.metal,.23).post(x,0,.051,.051,1.48,1.52,7);
    else draw(WHITE).post(x,0,.044,.044,height-.32,height-.14,7);
    post(x,0,.075,height+.1);
  }
  if(ballBadminton)draw(WHITE,F.enamel).post(0,0,.018,.018,0,height-.02,6);
  if(height>2){
    for(const s of both){
      draw(sRGB(0xb44425),F.blocks,-.213).post(s*4.51,0,.013,.013,height-.92,height+.766,6);
      draw(WHITE,F.enamel).post(s*4.51,0,.029,.029,height-.933,height+.009,6);
      draw(BLUE,F.enamel).post(s*half,0,.099,.097,.186,1.782,8);
    }
  }
  const n = 6;
  const end = (i,y) => {
    const t=2*i/n -1;
    return [half*t,y-(ballBadminton?.02:.083)*(1.-t*t),0];
  };
  for (let i=0;i<n;i++){
    if(ballBadminton){
      // The render grid is coarser than the actual net to stay legible
      // at walking distance. The two colours meet halfway down the net.
      const mid=height-depth*.5;
      draw(BLUE,F.net,.042).quad(end(i,height-depth),end(i+1,height-depth),end(i+1,mid),end(i,mid));
      draw(WHITE,F.net,.042).quad(end(i,mid),end(i+1,mid),end(i+1,height),end(i,height));
    }else draw(INK,F.net,height > 2 ? .087 : .046).quad(end(i,height-depth),end(i+1,height-depth),end(i+1,height),end(i,height));
    draw(ballBadminton?RED:WHITE).quad(end(i,height-.05),end(i+1,height-.05),end(i+1,height+.013),end(i,height+.013));
    draw(WHITE).tube(end(i,height-depth),end(i+1,height-depth),.009,4);
  }
  solid(0,0,half*2,.06,height);
}

function hariharNet(k){
  // No padding, aerials or painted boundary visible in clip 0019.
  const {post,solid,draw}=k,bar=sRGB(0x70483a),tape=sRGB(0xc1b498);
  const h=2.4,half=5.08;
  for(const s of both){
    const x=s*half;
    draw(bar,F.metal,.36).post(x,0,.039,.036,0,h+.276,8);
    draw(STONE,F.cement,.46).post(x,0,.102,.093,0,.103,7);
    post(x,0,.06,h+.276);
    for(const v of [h,h-.995]){
      draw(tape,F.enamel).post(x,0,.046,.046,v-.043,v+.021,7);
      draw(tape,F.enamel).tube([x,v,0],[x-s*.303,v-.037,.011],.008,5);
    }
  }
  const node=(i,y)=>[(i/5-1)*4.83,h+y-.138*(1-((i-5)/5)**2),.031*Math.sin(i*.82)];
  for(let i=0;i<10;i++){
    draw(INK,F.net,.092).quad(node(i,-1),node(i+1,-1),node(i+1,0),node(i,0));
    draw(tape,F.tread).quad(node(i,-.046),node(i+1,-.046),node(i+1,.006),node(i,.006));
    draw(tape,F.enamel).tube(node(i,-1),node(i+1,-1),.008,5);
  }
  solid(0,0,9.689,.085,h);
}

// Curved steel pole and separate square floodlight by the Indivar court.
function courtLamp(k) {
  const {draw,box,post}=k;
  const steel=sRGB(0x747a80);
  box(0,.015,0,.42,.581,.377,STONE,F.cement,.413);
  box(0,.593,0,.329,.607,.265,steel,F.enamel);
  post(0,0,.187,4.113);
  draw(steel,F.metal,.231).post(0,0,.081,.041,1.158,5.212,8);
  const bend=t=>[.782*(1-Math.cos(t)),5.211+.921*Math.sin(t),0];
  for(let i=0;i<7;i++)draw(steel,F.metal,.26).tube(bend(i*.222),bend((i+1)*.222),.037,6);
  box(.916,6.093,0,.429,.089,.181,steel,F.enamel);
  box(.929,6.052,0,.335,.033,.154,WHITE,F.lamp,1.53);
  box(-.203,5.017,0,.453,.084,.074,steel,F.enamel);
  box(-.428,4.984,0,.532,.462,.131,INK,F.enamel);
  k.face(-.428,5.031,.074,.452,.373,WHITE,F.lamp,2.04);
  k.m.light([-.428,5.22,1.365],{colour:[.831,.934,1],reach:15.539,power:1.058,head:1.68});
}

export function createSports(field) {
  // A single campus-wide bounding sphere would keep pool hardware in
  // every hostel view and every sports fixture in the pool reflection.
  // Split only the heavy assemblies. Court paint remains one draw.
  const k=kit(field),pool=kit(field),gym=kit(field),residence=kit(field);
  const place=(site,layout,fn)=>site.at(layout.x,layout.z,-rad(layout.yaw),fn);
  const on=(layout,fn)=>place(k,layout,fn);
  let glass;
  on(C.basketball,()=>{
    courtside(k);
    glass=basketballCourt(k,field);
  });
  place(residence,HOSTEL_BASKETBALL,()=>{
    for(const i of both)residence.at(0,i*C.basketball.rimZ,i>0?Math.PI:0,()=>hostelBasket(residence));
  });
  on(C.cricket,()=>{
    for(const i of both) k.at(0,i*C.cricket.wicketZ,0,()=>wicket(k,i>0));
  });
  on(C.football,()=>{
    for(const i of both) {
      k.at(0,i*C.football.goalZ,i>0?Math.PI:0,()=>goal(k));
      for(const side of both) {
        const x=side*30, z=i*51;
        k.draw(WHITE).post(x,z,.018,.018,.025,1.62,5);
        k.draw(RED).quad([x,1.36,z],[x+.24,1.41,z],[x+.38,1.56,z+.09],[x,1.62,z]);
      }
    }
  });
  place(pool,C.swimming,()=>swimmingPool(pool));
  openGym(gym);
  const surfaces=[];
  additionalFields(k,net,surfaces);
  const fanibhushan = { x:382.6, z:186.6, yaw:114.5 };
  const ban1 = { x:421.51, z:53.26, yaw:100 };
  const ban2 = { x:254.5, z:193.5, yaw:99 };
  const sand = { x:139.75, z:486, yaw:6 };
  const ban3 = { x:53.25, z:636.5, yaw:100 };
  const ban4 = { x:87.63, z:650.416, yaw:113.8 };
  residence.at(70.157,645.588,-rad(23.8),()=>{
    residence.draw(sRGB(0xaeada9),F.slab,2.435).flat(rect(-.73,.23,54.344,14.324),.027);
    for(const s of both)residence.at(s*18.609,2.594,Math.PI,()=>courtLamp(residence));
  });
  for (const layout of [C.volleyball,C.volleyballEast])on(layout,()=>net(k,5.47,2.43,1.,BLUE));
  place(residence,sand,()=>net(residence,5.47,2.43,1.,BLUE));
  place(residence,HARIHAR_SAND,()=>hariharNet(residence));
  for (const layout of [fanibhushan,ban1,ban2,ban3,ban4])place(residence,layout,()=>net(residence,3.26,1.57,.77,BLUE));
  on(C.tennis,()=>net(k,6.13,1.05,.99,INK));
  const group = k.build();
  group.add(glass);
  // Bails are separate moving bodies only at the batting end. Keep their
  // pivots centred so a deflection can spin them away from the stumps.
  for(const i of both){
    const bail=kit(field);
    bail.draw(sRGB(0xdab07b)).tube([-.051,0,0],[.051,0,0],.007);
    bail.box(0,-.011,0,.068,.023,.024,WHITE);
    const part=bail.build();
    part.name='Cricket bail '+i;
    const {x,z}=fieldPoint(C.cricket,i*.048,C.cricket.wicketZ);
    part.position.set(x,C.cricket.wicketY,z);
    part.rotation.y=-rad(C.cricket.yaw);
    group.add(part);
  }
  for(const [site,name] of [[pool,'Swimming deck'],[gym,'Exercise machines'],[residence,'Residential courts']]){
    const part=site.build();
    part.name=name;
    for(const key of ['solids','lights','seats']){
      group.userData[key].push(...part.userData[key]);
      delete part.userData[key];
    }
    group.add(part);
  }
  group.add(courtSurfaces(field,[
    [C.basketball,0,18.7,32.4,C.basketball.surfaceY], [C.cricket,1,4.2,55.8,C.cricket.surfaceY],
    [C.football,2,64,106,C.football.surfaceY], [C.track,3,96,174,C.track.surfaceY],
    ...surfaces,[HOSTEL_BASKETBALL,16,16.879,31.927,HOSTEL_BASKETBALL.surfaceY],
    [C.swimming,4,C.swimming.width+.02,C.swimming.length+.02,C.swimming.surfaceY], [C.tennis,5,13,24.6,C.tennis.surfaceY],
    [C.volleyball,6,17.3,30.3,C.volleyball.surfaceY], [C.volleyballEast,6,19,25.9,C.volleyballEast.surfaceY],
    [HARIHAR_SAND,17,HARIHAR_SAND.width,HARIHAR_SAND.length,HARIHAR_SAND.surfaceY],
    [fanibhushan,8,7.27,15.1,.042], [ban1,7,7.6,14.3,.052], [ban2,7,9.6,16.9,.052], [sand,6,15,20.2,.036], [ban3,9,6.84,14.04,.052], [ban4,9,6.84,14.044,.052]
  ]));
  group.name = 'Sports grounds';
  return group;
}
