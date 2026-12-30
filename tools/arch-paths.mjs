import { checkContext } from './arch-context.mjs';
// Physical access checks, using the live character controller in a separate
// browser. Keep the DOM and simulation running but skip GPU drawing once ready.
import { marketPlan, stair, centreOf } from '../src/campus/architecture/market-plan.js';
import { start } from './browser.mjs';
import { fieldPoint, COURTS, HANDBALL, KHO_KHO, BALL_BADMINTON, GYM_STATIONS, H1_GYM_STATIONS } from '../src/campus/architecture/sports-layout.js';
const local=(x,z,yaw)=>(u,v,y=0)=>{const p=fieldPoint({x,z,yaw},u,v);return [p.x,p.z,y]};
const library=local(-93,62.5,-81.2), market=local(151.77,-108.95,8.3);
const h10=local(106.8,510.8,-170.9),h11=local(251.1,446.7,-155);
const gh1=local(-239.09,174.26,6.18),gh2=local(-170.34,171.52,96.9),
      gh3=local(-193.9,273.9,98.74),gh4=local(-254.56,262.96,-82);
const gol=local(122.9,337.64,5.6),nescafe=local(164.986,536.7,98.4),walk=local(251.607,76.132,95.7);
const h6=local(411.545,172.675,-155.373);
const kuk=local(-107.82,-402.1,-178.62);
const foodPoint=local(209.25,112.7,-10.6),juice=local(-65.251,95.554,98.4);
const guest=local(-204.582,-212.42,-81),health=local(-259.462,-264.681,8.91);
const drives=[[394.6,286.11,9.414,54.6],[269.816,265.547,9.414,55.14],[302.17,126.638,9.607,56.2],[327.15,-10.65,8.771,35.21],[441.7,7.321,8.621,29.18]];
const approaches=Object.fromEntries(drives.map(([x,z,angle,d],i)=>{
  const a=local(x,z,angle);
  return ['h'+(i+1)+'drive',[a(0,-8.36),a(0,-.97),a(0,3.7),a(0,d-7.52),a(0,d-3.051,.169)]];
}));
const hall=local(-99.7,143.45,-88);
const aisle=s=>[hall(s*2.018,11.32),hall(s*2.021,3.61),hall(s*2.021,-1.15),hall(s*3.659,-1.842),hall(s*3.66,-18.91),hall(s*5.589,-18.88),hall(s*5.589,-22.883,.581),hall(s*.026,-22.896,.581)];
const play=local(-488.24,199.71,7.11),park=local(-369.55,-46.17,-172);
const lblock=local(-133.82,-24.49,8.765);
const lhc=local(28.991,315.855,8.765);
function lectureStairs(d){
  const a=3.674,b=7.296,z=11.325*d;
  return [lhc(-29.186,0),lhc(0,0),lhc(d*6.47,0),lhc(d*6.48,z),lhc(d*3.966,z),
    lhc(-d*4.14,z,a),lhc(-d*6.28,z,a),lhc(-d*6.175,0,a),lhc(0,0,a),lhc(d*6.16,0,a),
    lhc(d*6.223,z,a),lhc(d*3.957,z,a),lhc(-d*4.113,z,b),lhc(-d*6.324,z,b),lhc(-d*6.19,0,b),lhc(0,0,b)];
}
const storefronts=Object.fromEntries(marketPlan.stalls.filter(([,n,id])=>!['market','sbiStair','atm'].includes(id)).map(([i,n,id])=>{
  const x=centreOf(i,n),approach=n===2?x+marketPlan.bay*.41:x;
  return ['shop-'+id,[market(approach,9.685),market(approach,4.855,.276),market(x,4.845,.276),market(x,.477,.276)]];
}));
function marketStair(){
  const {x,lane,front,back,half}=stair;
  const a=x-lane,b=x+lane,y=marketPlan.level;
  const post=centreOf(4),bank=centreOf(10);
  return [market(a,12.67),market(a,4.457,.276),market(a,front+.345,.276),
    market(a,back-.491,half),market(a,back-.911,half),market(b,back-.91,half),market(b,back-.361,half),
    market(b,front+.447,y),market(b,4.663,y),market(post,4.673,y),market(post,1.041,y),
    market(post,4.687,y),market(bank,4.666,y),market(bank,1.14,y)];
}
const court=({x,z,yaw})=>local(x,z,yaw);
const pool=court(COURTS.swimming),pitch=court(COURTS.football);
const hand=court(HANDBALL),kho=court(KHO_KHO),ball=court(BALL_BADMINTON);
const ladders=side=>[pool(.591,27.223),pool(side*13.818,27.223),...[17,-4,-20].map(z=>pool(side*13.818,z))];
const sportsRoutes={
  gym:[[-106.41,-301.82,0],...GYM_STATIONS.flatMap(p=>[[-106.39,p.z,0],[p.x,p.z,0],[-106.41,p.z,0]])],
  // The stone planters sit on the north edge of the badminton fence.
  // Visit both ends of the row, looping out around the last pot to use
  // the east opening. The old straight chord went through the planter.
  gymWalk:[[-106.618,-301.79,0],[-104.36,-301.79,0],[-104.38,-284.313,0],
    [-103.611,-285.682,0],[-100.693,-285.674,0],[-98.775,-284.324,0],
    [-98.807,-270.313,0],[-104.811,-270.297,0],[-110.434,-270.344,0],[-110.434,-265.407,0]],
  hardBadminton:[[-110.522,-265.527,0],[-110.57,-271.571,0],[-114.37,-271.571,0],[-114.336,-274.614,0]],
  indoorBadminton:[[254.284,-332.187,0],[255.515,-331.703,0],[259.754,-331.119,.19]],
  swimWest:ladders(-1),swimEast:ladders(1),
  swimGate:[pool(-23.22,24.146),pool(-14.719,24.146),pool(-14.253,27.274),pool(.482,27.291)],
  tennis:[[27.86,-165.818,0],[27.86,-155.371,0],[30.33,-151.67,0],[30,-142,0],[30.759,-134.619,0]],
  lawn:[[-7.914,-164.388,0],[-7.894,-155.527,0],[-7.4,-146.74,0],[-7.368,-134.61,0]],
  handball:[hand(-3.7,-13.09),hand(0,0),hand(.1,18),hand(.1,20.34)],
  ballBadminton:[[-42.72,-166.31,0],[-42.72,-154.15,0],ball(.005,-7.99),ball(-8.2,-4.3),ball(-8.2,5.99),ball(0,14.26)],
  khoKho:[kho(2.4,11.5),kho(2.4,-13.55)],
  practice:[[128.62,-335.93,0],[125.893,-340.172,0],[127.569,-358.362,0]],
  volley:[[-91,-130,0],[-93.54,-131.006,0],[-94.377,-116.933,0],[-98.773,-109.538,0],[-103.667,-111.418,0],[-110.221,-116.622,0]],
  soccer:[pitch(14.0566,-14.01468),pitch(.21,2.99),pitch(-.028,48.07),pitch(.026,51.306)],
  ghBasket:[[-246.43,286.65,0],[-247.73,292.73,0],[-237.827,293.934,0]],
  basketball:[[-99,-189,0],[-99,-180,0],[-99,-171,0],[-106.17,-171.021,0]],
};
const academic=local(0,0,8.8),business=local(0,0,9.9);
const academicRoutes={
  mainLobby:[academic(48.073,-2.843),academic(48.093,1.859),academic(49.034,3.72)],
  northLink:[[45.03,28.794],[45.02,45.157],[45.06,68.19]].map(p=>academic(...p)),
  eastSpur:[academic(85.379,46.482),academic(85.386,28.319)],
  mainLink:[
    [44.972,96.317],[44.995,92.205],[44.953,118.11],[44.287,118.115],[44.954,118.116],
    [44.951,120.907],[52.323,120.912],[57.103,120.925],[44.916,120.916],
    [44.815,156.09],[44.213,156.092],[44.805,156.092],
    [44.786,158.128],[56.833,158.132],[44.786,158.128],[44.717,193.928],
    [44.122,193.944],[44.709,193.939],[44.553,214.854],[44.192,233.546],
    [37.958,233.565],[44.18,233.562],[44.104,256.21],[44.113,278.992],[38.69,278.976]
  ].map(p=>academic(...p)),
  siemensWest:[[-90.091,267.814,0],academic(-36.733,278.431),academic(-32.518,278.442)],
  management:[business(15.386,352.691),business(15.387,346.829)]
};
const academicDoors={
  mainLobby:['main-building'],northLink:['electrical'],
  mainLink:['electrical','mechanical','workshops','civil','applied-mechanics','energy','siemens'],
  siemensWest:['siemens'],management:['mca-mba']
};
const routes={
  ...academicRoutes,
  marketStair:marketStair(), ...storefronts, ...sportsRoutes,
  lectureStairsSouth:lectureStairs(1),lectureStairsNorth:lectureStairs(-1),
  lectureCross:[lhc(.716,41),lhc(.715,13.416),lhc(6.261,13.38),lhc(6.241,.02),lhc(24.7,0)],
  colonnade:[lhc(-34.753,28),lhc(-34.704,0),lhc(-34.676,-23.5)],
  lecture:[-17,-6,0,7,21,37,46].map(x=>lblock(x,0)),
  lectureDoor:[lblock(0,0),lblock(4.859,0),lblock(5.65,-4.364),lblock(5.17,-5.714),lblock(0,-5.983)],
  ...approaches,
  slide:[play(-1.87,6.027),play(-2.28,0,1.19),play(-2.705,-5.767)],
  park:[park(0,10.421),park(0,4.962),park(10.72,4.962),park(10.72,-4.861),park(0,-4.861)],
  jubileeR:aisle(1),jubileeL:aisle(-1),
  guest:[guest(-.051,12.349),guest(0,6.839),guest(0,1.289,.13)],
  health:[health(0,11.212),health(0,5.51),health(0,1.125,.167)],
  gol:[gol(-1.227,20.43),gol(-1.227,9.515),gol(-1.227,2.191),gol(-1.227,-3.88)],
  nescafe:[nescafe(0,8.21),nescafe(0,-.986)],
  walk:[walk(0,8.483),walk(0,-.987)],
  sharma:[[201.567,169.686,0],[197.482,171.8,0]],
  foodPoint:[[207.85,117.254,0],foodPoint(0,1.022)],
  milk:[foodPoint(4.015,6.461),foodPoint(4.015,.619)],
  h1gym:[[376.22,300.702,0],[370.174,302.713,0],[364.189,302.721,0],...H1_GYM_STATIONS.map(p=>[p.x,p.z,0])],
  h1lawn:[[401.674,351.423,0],[401.318,341.383,0],[403.221,337.421,0]],
  h6drive:[h6(-9.031,43.438),h6(-9.031,35.721),h6(-9.031,25.392),h6(-9.031,13.747),h6(2.26,6.774),h6(2.26,-1.379,.292)],
  shiv:[[-456.409,-224.483,0],[-459.633,-225.307,0],[-461.471,-225.296,0]],
  shrine:[[425.543,163.819,0],h6(-9.031,13.122),h6(-9.031,9.992),h6(-9.031,8.958,.31)],
  kuk:[kuk(0,14.51),kuk(0,6.8),kuk(0,-2.632),kuk(0,-13.781)],
  kukPortal:[kuk(-4.602,6.14),kuk(-4.602,.1),kuk(-4.375,-1.46),kuk(-4.131,-6.035)],
  juice:[juice(0,8.822),juice(0,1.106)],
  gh1front:[gh1(0,11.72),gh1(0,1.488,.262)],
  gh2front:[gh2(0,19.641),gh2(0,9.31),gh2(0,1.477,.27)],
  gh3front:[gh3(0,20.71),gh3(0,11.46),gh3(0,1.479,.27)],
  gh4front:[gh4(0,26.373),gh4(0,5.3),gh4(0,-3.61,.278)],
  h10gate:[h10(0,10.88),h10(0,-3.42)],
  h10court:[h10(0,10.88),h10(11.81,7.831),h10(25.66,8.651),h10(40.55,8.651),h10(41.233,5.221),h10(47.044,5.305)],
  h11court:[h11(0,25.79),h11(0,12.44,.304),h11(0,5.721,.304),h11(0,1.07,.052),h11(0,-7.34),h11(-4.338,-17.007),h11(-4.338,-54.176)],
  stands:[[-70.55,-247.238,0],[-84.2,-247.238,2.834]],
  // Start beyond the blue flight, then turn north from its return
  // landing. Both directions must stay above the ground on the bend.
  blueStairs:[[-104.12,-239.339,0],[-94.88,-239.339,2.834],[-84.55,-239.339,2.834],[-84.55,-243.8,2.834]],
  entrance:[library(0,19.15),library(4.3,12.43),library(4.02,9.93),library(2.11,8.319),library(0,6.43),library(0,1.21),library(0,-17.13)],
  gallery:[market(centreOf(8),11.551),market(centreOf(8),4.88,.276),market(centreOf(1),4.875,.276),market(centreOf(13),4.885,.276)],
  // Active works site. Approach the signed perimeter from the north
  // service lane without crossing the temporary fence.
  oatFront:[[133.3,109.36,0],[142,109.25,0],[150,109.25,0],[155.4,109.18,0],[159.55,105.3,0],[164.221,101.435,0]],
  oatWorks:[[149.81,88.27,0],[146.63,102.72,0],[148.24,110.44,0],[153.67,110.44,0]],
};
const {page,browser,errors}=await start({width:620,height:348,query:'step&quality=low&dpr=1&nopad&hour=13'});
const wanted=process.argv.slice(2);
let failures=0;
try {
 await checkContext(page);
 for(const [name,path] of Object.entries(routes)){
  if(wanted.length&&!wanted.includes(name)&&!(wanted.includes('academic')&&Object.hasOwn(academicRoutes,name))&&!(wanted.includes('sports')&&Object.hasOwn(sportsRoutes,name)))continue;
  const status=await page.evaluate(({path,name,third,doors})=>{
    const a=window.__tg, p=a.player;
    a.renderer.render=()=>{};
    const idle=()=>({move:{x:0,y:0},walk:false,sprint:false,strafe:false,jump:false,look:{x:0,y:0},zoom:0,device:'keyboard'});
    a.input.override=idle;
    a.setThird(third);
    const [sx,sz,sy]=path[0];
    Object.assign(p,{x:sx,y:sy,z:sz,vx:0,vz:0});
    a.standAt(sx,sz,0,sy);
    for(let j=0;j<16;j++)a.tick(1/30);
    const stops=[],visits=[];
    let obstructed=0,frames=0;
    const target=doors?(name==='management'?'B13':'B1'):name==='marketStair'||name==='shop-pizza'?'B35':null;
    const entrance=target?a.buildings.getObjectByName(target).userData.entrances:[];
    for(const [x,z,y] of [...path.slice(1),...path.slice(0,-1).reverse()]){
      let last=Infinity,idleFrames=0;
      let pass=false;
      for(let j=0;j<650;j++){
        const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
        if(d<.17 && Math.abs(y-p.y)<.205){pass=true;break}
        if(Math.abs(last-d)<.0002)idleFrames++;else idleFrames=0;
        if(idleFrames>23)break;
        last=d;p.yaw=Math.atan2(-dx,-dz);
        if(third)a.follow.yaw=p.yaw+Math.PI;
        // Approach the door in strafe mode. On the short lateral turns
        // the character otherwise circles a waypoint while turning.
        a.input.override=()=>({...idle(),strafe:!!doors&&third&&d<1.75,move:{x:0,y:d>.5?.93:.54}});
        a.tick(1/30);
        if(third) {frames++;if(a.eyeAmong()==='solid')obstructed++;}
      }
      if(!pass){
        const near=[];
        a.physics.forEachCollider(c=>{
          const q=c.projectPoint({x:p.x,y:p.y+.6,z:p.z},true).point;
          if(Math.hypot(q.x-p.x,q.z-p.z)<.5&&Math.abs(q.y-p.y)<2.151&&c.shape.halfExtents) {
            near.push([c.translation(),c.shape.halfExtents]);
          }
        });
        return {pass:false,at:[p.x,p.z,p.y],target:[x,z,y],stops,near:near.slice(0,2)};
      }
      stops.push(Number(p.y.toFixed(3)));
      const door=entrance.find(d=>!visits.includes(d.destination)&&Math.abs(p.y-d.y)<.129&&Math.hypot(d.x-p.x,d.z-p.z)<.967);
      if(door){
        a.input.override=idle;
        for(let j=0;j<12;j++)a.tick(1/30);
        const from=[p.x,p.z,p.y];
        a.ui.act();
        const current=a.indoor.current;
        if(current?.space!==door.space||current?.level!==door.level||current?.destination?.id!==door.destination)
          return {pass:false,from,door,actual:current?.key,place:current?.destination?.id};
        visits.push(door.destination);
        a.indoor.leave();
        for(let j=0;j<16;j++)a.tick(1/30);
        const returned=[p.x,p.z,p.y];
        if(Math.hypot(p.x-from[0],p.z-from[1],p.y-from[2])>.236)return {pass:false,door,from,returned};
      }
    }
    if(name==='oatWorks'){
      // Try walking through the middle of the hoarding, including a jump.
      // The transit check above separately proves access along its face.
      const x=148.24, z=111.46;
      Object.assign(p,{x,y:0,z:z-4.52,vx:0,vz:0});
      a.standAt(x,z-4.52,Math.PI,0);
      a.input.override=idle;
      for(let j=0;j<12;j++)a.tick(1/30);
      let closest=Infinity;
      for(let j=0;j<94;j++){
        p.yaw=Math.PI;
        if(third)a.follow.yaw=0;
        a.input.override=()=>({...idle(),move:{x:0,y:1},sprint:true,jump:j===13});
        a.tick(1/30);
        closest=Math.min(closest,z-p.z);
      }
      if(closest<.15||closest>1||Math.abs(x-p.x)>.97)
        return {pass:false,closest,at:[p.x,p.z,p.y]};
    }
    if(doors?.some(d=>!visits.includes(d)))return {pass:false,stops,visits,expected:doors};
    if(name==='marketStair'&&visits.length!==2||name==='shop-pizza'&&visits.length!==1)return {pass:false,stops,visits};
    return {pass:true,stops,visits,...(third?{frames,obstructed}:{})};
  },{path,name,third:!!process.env.THIRD,doors:academicDoors[name]});
  console.log(name,JSON.stringify(status)); if(!status.pass)failures++;
 }
 if(failures||errors.length)throw Error(failures+' route failures, '+errors.length+' browser errors');
}finally{await browser.close()}
