import { flowerBorder } from './flower-border.js';
import { parkFloor } from './wading.js';
import { shrub } from './shrubs.js';
// Central Park, at the pin in the west green. Blue tubular rail, worn basin,
// whitewashed ashoka, globe lamps and benches from the supplied park photo.
// The precise basin alignment and the play equipment layout are inferred.
import * as THREE from 'three';
import { FINISH as F } from '../things/paint.js';
import { kit, rad, WHITE, INK, STEEL, STONE, rect, sRGB, ring, tone } from './kit.js';
import { bench, both, CEMENT, KOTA, TIMBER } from './parts.js';
import { fountainWater } from './fountain.js';
import { parkBasin, jetCount, plumeCount, nozzle } from './fountain-layout.js';

const pool=[parkBasin.x,parkBasin.z,parkBasin.angle], play=[-488.24,199.71,-rad(7.11)];
const blue=sRGB(0x2d7dac), pink=sRGB(0xd6948a), maroon=sRGB(0xa94639);
const powder=sRGB(0x88bccc), lime=sRGB(0xa4b950), yellow=sRGB(0xe4ab39);
const lawn=sRGB(0x759149), soot=sRGB(0x383a33);

function globe(k,x,z,lit=true) {
  const y=2.513;
  k.box(x,.019,z,.359,.39,.339,maroon,F.cement,.457);
  k.box(x,.417,z,.377,.061,.363,pink,F.tread);
  k.draw(soot,F.enamel).post(x,z,.039,.036,.445,y-.091,7);
  k.draw(soot,F.enamel).post(x,z,.092,.069,y-.217,y-.112,8);
  // Near-spherical opal glass with flat metal join at the bottom.
  const r=.156;
  for(let j=0;j<6;j++){
    const a=(j-3)*Math.PI/6,b=(j-2)*Math.PI/6;
    k.draw(sRGB(0xffddab),F.lamp,1.413).post(x,z,r*Math.cos(a),r*Math.cos(b),y+r*Math.sin(a),y+r*Math.sin(b),8,false);
  }
  k.post(x,z,.079,y);
  if(lit)k.m.light([x,y,z],{colour:[1,.693,.397],power:.64,reach:8.45,head:1.78});
}

function steelRail(k,x,z,length,turn=0) {
  k.at(x,z,turn,()=>{
    const count=Math.max(1,Math.ceil(length/1.46));
    for(let i=0;i<=count;i++){
      const cx=length*(i/count-.5);
      k.draw(blue,F.enamel).post(cx,0,.028,.028,.036,.99,7);
      k.box(cx,.037,0,.111,.073,.111,tone(blue,.668),F.enamel);
    }
    for(const y of [.3,.624,.978])k.draw(blue,F.enamel).tube([-length*.5,y,0],[length*.5,y,0],y<.95?.019:.032,6);
    k.solid(0,0,length,.074,.978);
  });
}

function slats(k,x,z,w,angle=0) {
  k.at(x,z,angle,()=>{
    for(const s of both) {
      k.box(s*.663,.042,0,.141,.388,.531,maroon,F.cement,.41);
      k.box(s*.663,.318,-.24,.138,.562,.091,pink,F.tread);
      k.box(s*.663,.049,0,.226,.076,.619,maroon,F.tread);
    }
    for(let j=0;j<3;j++) {
      k.box(0,.412,.145-j*.161,w,.063,.148,tone(pink,.93+j*.037),F.cement,.44);
      k.box(0,.563+j*.137,-.179,w,.109,.071,tone(pink,1.181-j*.086),F.cement,.39);
    }
    k.solid(0,0,w,.541,.892);
  });
}

// The projecting lip protects the plaster. Keep the joints clear of
// the reflection plane, particularly at the two corners nearest the path.
function cap(k,x,z,length,yaw){
  k.at(x,z,yaw,()=>{
    const pieces=Math.round(length/.619),w=length/pieces;
    k.box(0,.49,0,length,.092,.487,tone(powder,.56),F.cement,.363);
    const blueStone=sRGB(0x89c3d2);
    for(let i=0;i<pieces;i++){
      const at=(i+.5)*w-.5*length;
      const fix=.961+.049*Math.sin(i*3.74+z)+.025*Math.cos(i*4.8+x);
      k.draw(tone(blueStone,fix),F.cement,.31).flat(rect(at,0,w-.009,.485),.588);
      k.box(at,.522,.243,w-.009,.064,.009,tone(blueStone,fix*.839),F.tread);
    }
    k.box(0,.327,-.233,length,.039,.015,tone(blueStone,.57),F.cement,.47);
  });
}

function sprayHead(k,bank){
  const {draw}=k;
  const brass=sRGB(0xb18555),cast=sRGB(0x465456);
  const x=parkBasin.spacing*bank;
  draw(KOTA,F.cement,.71).post(x,0,.289,.245,.048,.437,18);
  draw(cast,F.enamel).post(x,0,.246,.24,.435,.488,18);
  draw(STEEL,F.alloy,.61).post(x,0,.244,.232,.485,.533,18);
  draw(soot,F.metal,.61).post(x,0,.22,.214,.531,.546,18);
  draw(CEMENT,F.lamp,1.09).post(x,0,.055,.051,.541,.569,11);
  for(let j=0;j<jetCount+plumeCount;j++){
    const a=nozzle(bank,j),r=a.r,h=parkBasin.lip;
    const tilt=a.reach/a.duration/a.lift;
    const at=t=>[x+a.x*(r-t*tilt),h-t,a.z*(r-t*tilt)];
    draw(STEEL,F.alloy,.74).tube(at(.061),at(.006),.022,6);
    draw(brass,F.metal,.34).tube(at(.023),at(.0007),.028,8);
  }
}

function central(k,lite) {
  const {draw,box,at,solid}=k;
  at(...pool,()=>{
    draw(lawn,F.lawn,.388).flat(rect(0,-.841,38.37,25.471),.019);
    draw(sRGB(0xb6a08a),F.slab,1.383).flat(rect(0,0,23.977,11.631),.036);
    draw(sRGB(0xba8175),F.paver).flat(rect(0,0,22.336,10.304),.046);
    draw(sRGB(0xae9d85),F.slab,1.114).flat(rect(0,9.337,3.281,8.198),.047);
    draw(sRGB(0xb7aa8a),F.slab,1.073).flat(rect(0,-9.443,2.631,8.226),.048);
    draw(sRGB(0xbca78b),F.slab,1.422).flat(rect(0,.029,38.54,2.735),.044);
    // A thin exposed brick edging keeps the mown panels separate
    // from the outer lawn. Gaps take each walk through to the grass.
    for(const s of both)for(const t of both){
      box(s*10.423,.015,-.841+t*12.731,17.391,.096,.181,maroon,F.brick);
      box(s*19.166,.015,-.826+t*7.214,.183,.099,10.917,maroon,F.brick);
      box(s*11.381,.021,-.473+t*5.909,1.19,.168,.176,pink,F.tread);
      flowerBorder(k.m,s*7.524,-.838+t*12.139,10.34,.489,lite);
    }
    // Stone cap, lighter repairs, chipped lime-blue wall and splash strip.
    for(const s of both){
      solid(0,s*3.31,17.593,.476,.588);
      solid(s*8.592,0,.472,6.357,.588);
      box(0,.043,s*3.31,17.493,.449,.444,powder,F.cement,.827);
      box(s*8.592,.044,0,.453,.451,6.377,powder,F.cement,.854);
      cap(k,0,s*3.312,17.644,s>0?0:Math.PI);
      cap(k,s*8.582,0,6.136,s*Math.PI/2);
      box(0,.042,s*3.599,17.672,.081,.168,KOTA,F.tread);
      box(s*8.916,.044,0,.173,.083,7.377,KOTA,F.tread);
      steelRail(k,s*9.429,.002,7.858,Math.PI/2);
      steelRail(k,s*6.827,3.914,5.225);
      steelRail(k,s*6.827,-3.914,5.225);
    }
    // A submerged base and three separate nozzles. Only the narrow
    // coping and actual fountain equipment rise above the waterline.
    solid(0,0,2*parkBasin.rx,2*parkBasin.rz,parkFloor);
    for(let i=-1;i<=1;i++){
      k.post(parkBasin.spacing*i,0,.26,.548);
      sprayHead(k,i);
    }
    for(const s of both){
      for(const x of [4.326,8.604,11.795])globe(k,s*x,-5.731,x!==8.604);
      globe(k,s*11.819,5.913);
      slats(k,s*5.376,-6.17,1.787);
      slats(k,s*9.488,-6.16,1.779);
      at(s*12.668,3.52,-s*Math.PI/2,()=>bench(k,0,0,.031,1.927,TIMBER));
      at(s*12.631,-3.212,-s*Math.PI/2,()=>bench(k,0,0,.031,1.962,TIMBER));
      for(let j=0;j<4;j++){
        const x=s*(3.106+3.447*j);
        draw(sRGB(0x806345),F.cement,.65).flat(ring(x,-7.541,.481,9),.037);
      }
      // Low planted edges drawn to the park, with breaks at the walks.
      for(const z of both) {
        const x=17.947*s;
        box(x,.018,z*6.442,.669,.385,9.275,sRGB(0x547e32),F.leaf,.289);
        for(let j=0;j<4;j++){
          const t=(2.407+j*2.719)*z;
          shrub(k.m,x,t,.066,.531,.82,sRGB(0x658c3a),.48,44);
        }
      }
    }
  });
}

function slide(k) {
  const {box,draw,solid}=k;
  // Steps on one side, a broad steel slide on the other. The collider band
  // follows the incline in small steps so both walking controllers can climb.
  const high=1.191, depth=3.541;
  box(0,1.079,0,1.937,.112,1.894,sRGB(0xc26238),F.tread);
  solid(0,0,1.939,1.898,high);
  k.steps(0,.948,1.477,14,.085,.257,sRGB(0xae6939));
  const loc=t=>[-.951-depth*t,high-(high-.104)*t];
  for(let i=0;i<15;i++){
    const [a,y]=loc(i/15), [b,v]=loc((i+1)/15);
    draw(STEEL,F.enamel).quad([-.72,y,a],[.72,y,a],[.72,v,b],[-.72,v,b]);
    solid(0,(a+b)*.5,1.469,a-b,(v+y)*.5);
  }
  box(0,.071,-4.793,1.464,.039,.604,STEEL,F.enamel);
  for(const s of both){
    for(const t of both){
      const x=.893*s,z=.874*t;
      draw(blue,F.enamel).post(x,z,.071,.069,.028,3.626,7);
      k.post(x,z,.087,3.643);
    }
    for(const y of [1.284,1.556,1.925]){
      draw(yellow,F.enamel).tube([.883*s,y,-.921],[.883*s,y,.921],.037,7);
    }
    draw(maroon,F.enamel).tube([.831*s,1.936,.926],[.831*s,.729,4.671],.039,7);
    draw(maroon,F.enamel).post(.831*s,4.681,.041,.041,.056,.754,7);
    draw(yellow,F.enamel).tube([.731*s,high+.133,-.896],[.731*s,.211,-4.481],.074,8);
    draw(maroon,F.enamel).quad([.738*s,high-.049,-.899],[.738*s,.046,-4.465],[.738*s,.217,-4.465],[.738*s,high+.145,-.9]);
    draw(blue,F.enamel).tube([.916*s,1.059,0],[.912*s,.098,1.45],.041,6);
    solid(.929*s,0,.066,1.821,1.979);
  }
  // Four bright hipped roof panels and a round finial.
  for(let i=0;i<4;i++){
    k.at(0,0,i*Math.PI*.5,()=>{
      draw(i%2?blue:maroon,F.enamel).quad([-1.163,3.373,1.163],[1.163,3.373,1.163],[.075,4.254,.075],[-.075,4.254,.075]);
      box(0,3.269,1.123,2.31,.119,.077,yellow,F.enamel);
    });
  }
  draw(yellow,F.enamel).post(0,0,.159,.065,4.224,4.552,8);
}

function swings(k,actors) {
  const {draw,solid,box}=k, high=2.769;
  for(const s of both) {
    for(const t of both) {
      draw(blue,F.enamel).tube([s*2.231,.021,t*1.284],[s*2.13,high,0],.063,7);
      draw(WHITE,F.cement,.37).post(s*2.23,t*1.284,.129,.121,.016,.192,7);
      k.post(s*2.23,t*1.284,.124,1.113);
    }
    draw(maroon,F.enamel).tube([s*2.213,.884,-.898],[s*2.213,.884,.898],.042,6);
    const [x,z]=k.world(s*.949,0);
    actors.push({x,z,y:high,phase:s,turn:play[2]-.284,shape:q=>{
      q.box(0,.517-high,0,.737,.086,.348,s<0?maroon:yellow,F.enamel);
      for(const d of both){
        const at=d*.334;
        q.draw(STEEL,F.metal,.18).tube([at,.605-high,0],[at,.049,0],.013,5);
        q.draw(soot,F.enamel).tube([at-.084,0,0],[at+.084,0,0],.087,7);
      }
    }});
    solid(s*.946,0,.699,.331,.591);
  }
  draw(yellow,F.enamel).tube([-2.347,high,0],[2.347,high,0],.077,8);
}

function roundabout(k) {
  const {draw}=k;
  draw(maroon,F.enamel).post(0,0,.225,.225,.027,1.176,9);
  draw(blue,F.tread).post(0,0,1.355,1.355,.184,.273,18);
  draw(yellow,F.enamel).post(0,0,1.371,1.371,.239,.263,18,false);

  for(let i=0;i<6;i++)k.at(0,0,i*Math.PI/3,()=>{
    draw(i%2?yellow:maroon,F.enamel).tube([0,.967,.035],[0,.94,1.095],.032,6);
    draw(i%2?yellow:maroon,F.enamel).post(0,1.093,.032,.032,.261,.966,6);
    k.box(.32,.315,.769,.461,.101,.321,i%2?lime:yellow,F.enamel);
  });
}
function children(k,actors) {
  const {draw,at}=k;
  at(...play,()=>{
    draw(lawn,F.lawn,.436).flat(rect(0,0,27.639,18.053),.022);
    draw(sRGB(0xc8af84),F.slab,11.403).flat(rect(0,0,21.376,14.539),.06);
    draw(sRGB(0xab9683),F.slab,.966).flat(rect(.242,10.718,2.116,7.012),.047);
    for(const s of both) {
      k.box(s*10.735,.018,.012,.196,.089,14.739,maroon,F.brick);
      k.box(s*5.992,.021,7.318,9.201,.093,.162,maroon,F.brick);
    }
    k.box(0,.015,-7.315,21.388,.092,.161,maroon,F.brick);
    for(const s of both){
      globe(k,s*11.321,6.885);
      globe(k,s*11.355,-6.863,false);
      at(s*11.392,1.016,-s*Math.PI/2,()=>bench(k,0,0,.034,1.963));
      slats(k,6.196*s,-7.706,1.871);
    }
    at(-2.281,0,.077,()=>slide(k));
    at(5.829,-3.102,-.284,()=>swings(k,actors));
    const [x,z]=k.world(5.373,3.384);
    actors.push({x,z,y:0,phase:0,turn:0,shape:roundabout});
    k.post(5.373,3.384,1.332,.889);
    // A tubular climbing frame in bright enamel.
    at(-7.415,-1.176,0,()=>{
      for(const s of both){
        const x=.749*s,z=s*1.241;
        for(const t of both)draw(blue,F.enamel).post(x,z*t,.047,.047,.032,2.047,7);
        draw(yellow,F.enamel).tube([x,2.061,-1.241],[x,2.061,1.241],.037,6);
        for(let i=0;i<5;i++)draw(maroon,F.enamel).tube([-.741,.392+i*.314,z],[.741,.392+i*.314,z],.022,6);
      }
      for(let i=0;i<8;i++)draw(lime,F.enamel).tube([-.784,2.065,1.241-i*.354],[.784,2.065,1.241-i*.354],.028,6);
      for(const s of both)k.solid(0,1.236*s,1.567,.116,1.985);
    });
  });
}

export function createParks(field) {
  const k=kit(field),actors=[];
  central(k,field.liteMaps);children(k,actors);
  const group=k.build();
  // The pendulums swing about their upper pivots. A deliberately small
  // angular range keeps each seat within its own static collision band.
  const nearPlay=new THREE.LOD();
  nearPlay.position.set(play[0],0,play[1]);
  const toys=new THREE.Group();
  for(const {x,y,z,phase,turn,shape} of actors){
    const model=kit(field);
    shape(model);
    const mesh=model.build().children[0];
    mesh.position.set(x-play[0],y,z-play[1]);
    mesh.rotation.order='YXZ';
    mesh.onBeforeRender=()=>{
      const t=field.uniforms.uTime.value;
      if(phase){
        const a=Math.sqrt(9.81/2.208)*t+phase*2.172;
        const breeze=.34+.66*Math.min(1.,Math.abs(field.uniforms.uWind.value.z??field.uniforms.uWind.value[2]??1)*.168);
        mesh.rotation.set(.091*breeze*Math.cos(a),turn,0,'YXZ');
      } else mesh.rotation.y=t*.278;
      mesh.updateMatrixWorld(true);
    };
    toys.add(mesh);
  }
  nearPlay.addLevel(toys,0);
  nearPlay.addLevel(new THREE.Group(),109,.098);
  group.add(nearPlay);
  const lod=new THREE.LOD();
  lod.position.set(pool[0],0,pool[1]);lod.rotation.y=pool[2];
  const water=fountainWater(field);
  lod.addLevel(water,0);
  // The pump retains an opaque pool at distance, without simulating jets.
  const basin=new THREE.PlaneGeometry(16.71,6.174);
  basin.rotateX(-Math.PI*.5);
  const distant=new THREE.Mesh(basin,new THREE.MeshBasicMaterial({color:0x386b79}));
  distant.position.y=parkBasin.level;
  distant.userData.waterSurface=true;
  lod.addLevel(distant,132,.093);
  group.add(lod);
  group.name='Central Park and Children Park';
  return group;
}
