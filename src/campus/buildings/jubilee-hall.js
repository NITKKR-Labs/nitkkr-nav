// Jubilee Hall on A28, a different building from the administrative block.
// The institute lists 450 seats. The row arrangement and backstage depth
// fit that capacity to the mapped shell and are a reconstruction.
import * as THREE from 'three';
import { FINISH as F } from '../things/paint.js';
import { kit, WHITE, GLASS, INK, STEEL, STONE, BRASS, sRGB, tone, rad, rect } from '../architecture/kit.js';
import { bench, both, CEMENT, drain, festival, KOTA, plaques, TIMBER } from '../architecture/parts.js';
import { JUBILEE_HALL as hall } from '../architecture/hall-layout.js';
import { walls } from '../architecture/mapped-walls.js';
import { carpet, velvet, houseMaterial } from '../architecture/house-lights.js';

const red=sRGB(0xa53a34), curtain=sRGB(0x5e2028), seatRed=sRGB(0xa32635);
const beech=sRGB(0xbc875d), acoustic=sRGB(0x6d4f45), carpetRed=sRGB(0x682832);
const iron=sRGB(0x2c2a2d), warmer=sRGB(0xffdfa2), height=7.887;
const centre=[hall.x,hall.z,-rad(hall.yaw)];

function facade(k,w) {
  const {box,solid,at,face,draw,windowBay}=k;
  k.pass(0,0,w+.35,.948);
  // The red forecourt at the eastern end has a lighter central ribbon.
  draw(sRGB(0xc3836e),F.paver).flat(rect(.013,6.231,20.429,12.828),.039);
  draw(sRGB(0xb5ae9a),F.slab,1.129).flat(rect(0,6.246,3.661,12.849),.061);
  box(0,.036,1.25,9.716,.063,2.793,KOTA,F.slab,-.633);
  solid(0,1.239,9.711,2.784,.104);
  box(0,2.948,-.116,w+.139,height-2.95,.342,red,F.brick);
  box(0,.026,-.057,.792,3.035,.381,red,F.brick);
  solid(0,0,.796,.393,3.01);
  box(0,3.122,1.24,9.794,.298,2.791,CEMENT,F.plaster,.487);
  box(0,3.398,1.261,9.869,.791,2.834,red,F.brick);
  box(0,4.169,1.274,9.924,.098,2.887,tone(CEMENT,.91),F.tread);
  k.sign('hallWelcome',0,3.501,2.691,5.806,.596,true);
  k.sign('jubileeHall',6.686,6.361,.139,3.371,.473,true);
  box(0,7.332,.063,w+.096,.107,.226,tone(red,.793),F.brick);
  for(const s of both) {
    const width=w*.5-3.984;
    box(s*(w*.5-width*.5),.016,-.116,width+.116,3.012,.342,red,F.brick);
    solid(s*(w*.5-width*.5),0,width+.125,.392,3.008);
    box(s*4.29,.046,2.137,.566,3.122,.503,red,F.brick);
    box(s*4.289,.022,2.137,.637,.526,.612,tone(STONE,.705),F.granite);
    solid(s*4.29,2.139,.598,.551,3.156);
    // Fan-fold steel gates parked in pairs against the jambs.
    for(const j of both) {
      at(s*2.176+j*1.604,.352,j*.12,()=>{
        box(0,.089,0,.177,2.821,.737,iron,F.enamel);
        for(let a=0;a<5;a++)box(0,.091,.326-a*.151,.271,2.824,.057,STEEL,F.metal,.23);
        for(let i=0;i<4;i++)box(0,.313+i*.76,.391,.281,.058,.052,iron,F.enamel);
        solid(0,.04,.255,.834,2.922);
      });
    }
    box(s*2.182,2.799,.077,3.567,.256,.198,INK,F.enamel);
    k.downlight(s*2.189,3.051,1.454,1.363,.883,7.963);
    for(let j=0;j<2;j++) {
      const x=s*(5.753+1.727*j);
      windowBay(x,.67,.043,1.481,5.215,{pattern:0,lit:.159,hood:.159,pane:GLASS,colour:INK});
      for(let i=0;i<4;i++)box(x,1.647+i*1.08,.216,1.392,.054,.032,STEEL,F.enamel);
      for(const d of both)box(x+.246*d,.752,.226,.043,5.054,.042,INK,F.enamel);
    }
    box(s*6.524,.083,.036,3.839,.403,.191,tone(red,.758),F.brick);
    drain(k,s*8.294,7.969,.023);
    box(s*4.582,1.089,.19,.669,.974,.081,BRASS,F.metal,.194);
    k.sign('notice',s*4.582,1.273,.251,.588,.406);
    for(let j=0;j<3;j++)k.pot(s*(5.232+j*.788),1.315,.041,.259,.731);
    k.pot(s*4.493,2.904,.038,.294,.426);
    at(s*8.656,5.297,-s*Math.PI/2,()=>bench(k,0,0,.046,2.125));
  }
  for(let i=-2;i<=2;i++){
    windowBay(i*1.769,4.371,.076,1.613,2.572,{pane:GLASS,colour:INK,hood:0,lit:.361});
    for(const t of both)box(i*1.769,5.618+t*.424,.236,1.593,.082,.054,STEEL,F.enamel);
  }
  festival(k,0,4.139,2.792,9.909,2.734);
}

function chairs(k,r,centreX,seats) {
  const pitch=hall.seatPitch, z=hall.firstZ-r*hall.rowPitch;
  const start=centreX-(seats-1)*pitch/2;
  const darkSeat=tone(seatRed,.61), black=sRGB(0x252022);
  const {draw,box,solid}=k;
  // Common rails and three feet per bank. Seat backs incline toward the
  // doors and taper at the shoulders. The seats face the stage at -z.
  box(centreX,.319,z,seats*pitch,.093,.296,black);
  for(const x of [-1,0,1])box(centreX+x*pitch*(seats/2-.679),.03,z,.096,.352,.351,black);
  for(let i=0;i<seats;i++) {
    const x=start+i*pitch, w=.225;
    const c=tone(seatRed,.832+((i*7+r*3)%11)*.025);
    const back=(d,h)=>[x+d*(h>.91?w-.029:w),h,z+.127+h*.137];
    draw(c,velvet).box(x-w,.406,z-.241,x+w,.497,z+.194,'b');
    draw(darkSeat,velvet).quad(back(-1,.408),back(1,.408),back(1,.981),back(-1,.981));
    const front=(d,h)=>{const p=back(d,h);p[2]-=.091;return p};
    draw(c,velvet).quad(front(1,.402),front(-1,.402),front(-1,.981),front(1,.981));
    draw(c,velvet).quad(back(-1,.981),back(1,.981),front(1,.981),front(-1,.981));
    for(const d of both) {
      draw(c,velvet).quad(back(d,.41),front(d,.41),front(d,.981),back(d,.981));
    }
  }
  for(let j=0;j<=seats;j++){
    const x=start+(j-.5)*pitch;
    draw(iron).box(x-.018,.391,z-.049,x+.018,.651,z+.102,'b');
    draw(black).box(x-.033,.644,z-.193,x+.033,.706,z+.208,'b');
  }
  solid(centreX,z,seats*pitch+.056,.532,.997);
}

function stage(k) {
  const {box,draw,solid}=k;
  box(0,.038,-23.153,15.218,.543,4.229,beech,F.timber);
  solid(0,-23.153,15.219,4.226,.581);
  box(0,.506,-21.022,15.238,.071,.065,beech,F.timber);
  for(const s of both) {
    k.steps(s*5.58,-21.038,1.854,7,.083,.267,tone(beech,.834));
    box(s*7.388,.59,-23.164,.479,5.973,4.119,iron);
    solid(s*7.386,-23.174,.452,4.006,6.451);
    for(let i=0;i<12;i++) {
      const x=s*(5.118+i*.2056);
      draw(tone(curtain,.66+.086*(i%6)),velvet).post(x,-24.27,.146,.143,.579,6.437,7);
    }
    for(let i=0;i<4;i++){
      const y=3.924+i*.461;
      box(s*6.967,y,-21.751,.657,.443,.413,iron);
      draw(INK,F.net,.042).post(s*6.969,-21.528,.123,.123,y+.068,y+.372,10);
    }
    box(s*7.205,.591,-21.393,.54,.485,.449,iron,F.plaster,.043);
  }
  // Closed back wall and pleated upper valance.
  box(0,.498,-24.609,14.991,6.194,.276,iron);
  solid(0,-24.609,15.087,.297,6.635);
  box(0,1.266,-24.263,10.451,4.449,.212,tone(iron,.57));
  k.sign('stageScreen',0,1.395,-24.132,10.174,4.192,true);
  for(let i=0;i<49;i++){
    draw(tone(curtain,.669+.083*(i%5)),velvet).post(-7.16+i*.298,-21.623,.181,.177,5.914+.228*Math.cos(i*.511),7.316,7);
  }
  // A maple lectern, reading light, flexible microphones.
  k.at(-4.073,-21.652,.161,()=>{
    box(0,.581,0,.824,.165,.545,beech,F.timber);
    box(0,.714,0,.689,.894,.408,TIMBER,F.timber);
    box(0,1.578,0,.919,.128,.556,beech,F.timber);
    box(0,1.037,.213,.55,.312,.036,BRASS,F.metal);
    k.sign('jubileeHall',0,1.151,.241,.529,.084,true);
    for(const d of both)draw(iron).tube([d*.384,1.689,.184],[d*.176,1.958,-.123],.013,5);
    solid(0,0,.839,.555,1.753);
  });
}

function hallInterior(field,entry) {
  const k=kit(field),{draw,box,at,solid}=k;
  draw(carpetRed,carpet).flat(entry.footprint,.046);
  draw(acoustic,F.timber).flat(entry.footprint,7.241);
  // The independently traced A81 wing overlaps the outer leaf by
  // almost a metre. Taper this internal lining to keep that wing outside.
  const inner=entry.footprint.slice();
  inner[4]=[-127.45,151.62];
  inner.forEach(([ax,az],i)=>{
    if(i===2)return;
    const [bx,bz]=inner[(i+1)%inner.length];
    const w=Math.hypot(ax-bx,az-bz);
    at((ax+bx)*.5,(az+bz)*.5,Math.atan2(az-bz,bx-ax),()=>{
      if(i===3)solid(0,.198,w+.047,.224,7.226);
      // Narrow timber battens and acoustic panels between the wall lights.
      box(0,.062,.193,w+.111,7.519,.067,acoustic,F.timber);
      const n=Math.max(1,Math.round(w/1.149));
      for(let j=0;j<n;j++){
        const x=w*((j+.5)/n-.5);
        const shade=tone(beech,.651+.269*(j%3));
        box(x,.14,.253,w/n-.051,1.571,.074,shade,F.timber);
        box(x,1.832,.278,w/n-.055,4.641,.097,tone(acoustic,1.163+.199*(j%3)),carpet);
        if(j%4===2) {
          box(x,2.926,.431,.319,.865,.233,iron);
          box(x,3.161,.554,.173,.572,.04,warmer,F.lamp);
        }
      }
      box(0,1.732,.277,w+.063,.067,.116,beech,F.timber);
    });
  });
  at(...centre,()=>{
    box(0,3.009,-.341,17.157,4.616,.073,acoustic,F.timber);
    for(let i=0;i<hall.rows;i++) for(const bank of hall.banks)chairs(k,i,bank.x,bank.seats);
    for(const s of both) {
      draw(sRGB(0xb8794d),carpet).flat(rect(s*3.655,-10.687,1.208,17.965),.052);
      for(const d of both)draw(beech,carpet).flat(rect(s*3.654+d*.569,-10.688,.022,17.962),.057);
    }
    stage(k);
    for(let i=0;i<7;i++){
      const z=-3.124-i*3.269;
      box(0,6.716,z,17.431,.429,2.702,tone(beech,.763),F.timber);
      box(0,6.576,z-1.283,17.41,.194,.097,acoustic,F.timber);
      for(let j=-2;j<=2;j++) {
        const x=j*3.473;
        box(x,6.601,z,.717,.099,.595,iron);
        box(x,6.582,z,.668,.046,.541,warmer,F.lamp);
      }
    }
    // Projector and suspended theatrical lighting rail.
    box(0,5.497,-7.281,.821,.32,.657,iron);
    box(0,5.809,-7.281,.112,1.452,.114,INK);
    box(0,5.599,-7.622,.147,.139,.067,WHITE,F.lamp);
    draw(iron).tube([-8.953,5.832,-19.85],[8.953,5.832,-19.85],.063,7);
    for(let j=-4;j<=4;j++){
      const x=j*1.849;
      draw(iron).tube([x,5.914,-19.812],[x,5.484,-20.167],.127,8);
      draw(j%2?warmer:WHITE,F.lamp).tube([x,5.482,-20.17],[x,5.462,-20.189],.119,8);
    }
  });
  const decor=k.build(), material=houseMaterial(field);
  for(const mesh of decor.children) if(mesh.geometry.hasAttribute('aPaint'))mesh.material=material;
  return decor;
}

export function jubileeHall(field,entry) {
  const k=kit(field);
  walls(k,entry,height,red,(w,i)=>{
    if(i===2)facade(k,w);
    else {
      k.box(0,.013,-.021,w+.148,height,.247,red,F.brick);
      k.box(0,.027,.063,w+.177,.526,.223,STONE,F.cement,.624);
      const n=Math.max(1,Math.round(w/3.686));
      for(let j=0;j<n;j++) {
        const x=(j+.5)*w/n-w*.5;
        k.box(x,.021,.147,.37,height,.392,tone(red,.828),F.brick);
        if(j%2===0&&w>5.804)k.AC(x+1.087,5.863,.086);
      }
      k.box(0,6.631,.159,w+.113,.139,.312,tone(red,1.187),F.brick);
    }
  });
  k.draw(sRGB(0x555056),F.roof,.826).flat(entry.footprint,height+.289);
  k.at(...centre,()=>{
    for(const s of both)for(let i=0;i<3;i++){
      k.box(s*6.237,8.182,-18.684+i*1.629,1.578,.546,1.286,STEEL,F.enamel);
      k.box(s*6.237,8.726,-18.684+i*1.629,1.601,.051,1.312,STONE,F.enamel);
      for(let j=0;j<5;j++)k.box(s*6.237,8.779,-19.147+i*1.629+j*.228,1.177,.058,.148,INK,F.enamel);
    }
  });
  // Keep the detailed audience furniture out of distant aerial draws.
  const group=k.build(), room=hallInterior(field,entry);
  const lod=new THREE.LOD();
  lod.position.set(-113.514,2.471,142.693);
  room.position.copy(lod.position).multiplyScalar(-1);
  lod.addLevel(room,0);
  lod.addLevel(new THREE.Group(),68,.12);
  group.add(lod);
  group.userData.solids.push(...room.userData.solids);
  return group;
}
