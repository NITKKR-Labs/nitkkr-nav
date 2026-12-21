import { WEST_FACE, drivePier, walkZ } from '../architecture/sports-approach.js';
import { shrub } from '../architecture/shrubs.js';
// West entrance and east bleachers from the two consecutive aerial passes
// (0008 and 0009). The flight mostly sees the top of the stand. The tread
// heights and fixtures under the awning are inferred.
import { kit, sRGB, rect, tone, WHITE, INK, STEEL, STONE } from '../architecture/kit.js';
import { both, CEMENT, GREEN, drain, plaques, pillar, railing, roof, roofTank } from '../architecture/parts.js';
import { FINISH as F } from '../things/paint.js';

const paint=sRGB(0xb95051), blue=sRGB(0x3288ca), sill=sRGB(0xcab7a1);

function entrance(k) {
  const {box,face,draw,solid,windowBay}=k;
  const {width,project,signWidth,signHeight,signBase,front,rear,bay}=WEST_FACE;
  const brick=sRGB(0xc45a5d),drip=sRGB(0x91504a),clay=sRGB(0x773a32);
  // The thin upper band projects beyond the seven lower bays. A return
  // connects the measured west facade to the existing stand and roof.
  box(0,0,-1.93,width,6.51,3.86,brick,F.brick);
  solid(0,-1.93,width,3.86,6.51);
  box(0,2.787,.151,width,.523,.311,tone(brick,.91),F.brick);
  box(0,3.30,.084,width,3.21,.181,brick,F.brick);
  box(0,6.45,-1.84,width+.064,.095,4.036,drip,F.cement,.42);
  box(0,.041,.027,width,.113,.081,clay,F.brick);
  box(0,3.296,.215,width,.054,.239,drip,F.enamel,.213);
  const step=width/7;
  for (let n=-3;n<=3;n++){
    const x=n*step;
    // At the blue stair only a fan vent breaks the last bay.
    if(n===3){
      face(x,2.073,.04,2.974,.671,tone(INK,1.45),F.shutter);
      box(x,2.026,.058,3.091,.051,.132,drip,F.plaster,.4);
      k.AC(x+.62,2.118,.07,.79);
      for(let j=-4;j<=4;j++)box(x+j*.302,2.072,.115,.014,.67,.013,STEEL);
    }else if(n!==0){
      windowBay(x,.92,.018,1.91,1.281,{barred:true,hood:0,colour:sill,lit:.23,reveal:.051});
      box(x,.87,.053,1.993,.06,.143,sill,F.cement,.74);
      for(let j=-3;j<=3;j++)box(x+j*.24,.955,.087,.019,1.205,.026,tone(STEEL,.71),F.metal,.4);
      box(x,1.561,.105,1.883,.021,.025,STEEL);
    }
    // Tall, narrow upper lights alternate with the square vents.
    const vent=x-1.291, light=x+.427;
    windowBay(light,4.006,.175,.566,1.334,{colour:WHITE,hood:0,lit:.128,reveal:.073});
    face(vent,5.17,.187,.366,.393,tone(INK,1.3),F.shutter);
    box(vent,5.133,.223,.399,.041,.09,drip,F.cement,.41);
    if(n===3)continue;
    const l=x+step/2;
    box(l,.033,.185,.313,2.756,.384,WHITE,F.plaster,.25);
    box(l,.018,.191,.354,.123,.409,clay,F.cement,.31);
    box(l,2.569,.207,.346,.207,.446,WHITE,F.plaster,.28);
  }
  // Uncovered air conditioner hoses, conduit elbows and shadow line.
  for(const x of [-7.36,-4.109,4.233,7.304])k.AC(x,2.857,.324,1.004);
  for(const x of [-11.93,-5.6,5.314,11.95])drain(k,x,3.306,.241,drip);
  for(const s of both){
    const wire=draw(tone(WHITE,.73),F.metal,.29);
    wire.tube([1.81*s,.295,.118],[5.31*s,.295,.118],.018,5);
    wire.tube([5.31*s,.295,.118],[5.31*s,3.46,.406],.018,5);
    wire.tube([5.31*s,3.46,.406],[7.29*s,3.46,.406],.018,5);
    wire.tube([.24*s,3.57,.348],[8.83*s,3.57,.348],.013,5);
    const conduit=draw(tone(STEEL,.58),F.metal,.24);
    for(const x of [2.447,6.875])conduit.tube([x*s,3.42,.341],[(x-.12)*s,6.52,.236],.017,5);
    box(s*1.508,.318,.159,.078,2.351,.19,sill,F.plaster,.42);
  }
  // Two dark hinged leaves, side grilles and a continuous glass transom.
  const door=sRGB(0x35433e);
  face(.276,.055,.083,2.951,2.728,INK,F.panes,2,.18);
  box(.298,.045,.197,2.76,.09,.534,sill,F.slab,-1.8);
  for(const s of both){
    const x=.287+s*.423;
    box(x,.122,.121,.835,2.159,.085,tone(door,s<0?1.15:.97),F.enamel,.043);
    box(.288+s*.068,.981,.187,.027,.37,.049,STEEL,F.metal,.38);
    for(const y of [.249,1.67,2.011])box(.287+s*.831,y,.175,.068,.109,.028,STEEL);
    for(let n=0;n<4;n++)box(.277+s*(.931+.127*n),.128,.149,.021,2.13,.043,tone(STEEL,.61));
  }
  box(.276,2.252,.147,2.86,.082,.084,door,F.enamel);
  for(let i=-8;i<=8;i++)box(.28+i*.164,2.29,.169,.019,.388,.027,STEEL);
  // Paired front and rear columns. The nameboard covers the fascia.
  for(const s of both){
    for(const [x,z] of [[s*bay/2,front],[.099+s*bay/2,rear]])
      pillar(k,x,z,.037,2.736,.325,WHITE);
  }
  box(0,2.748,2.597,6.826,.44,5.062,WHITE,F.plaster,.183);
  box(0,3.173,2.57,6.943,.086,5.153,tone(WHITE,.93),F.tread);
  plaques(k,0,signBase,project,signWidth,signHeight,'sportsComplex',STEEL,true);
  // Two suspended tubes and a cable across the porch soffit.
  for(const z of [1.659,4.233])k.downlight(0,2.712,z,1.188,.657,6.8);
  box(.03,2.719,2.911,.026,.034,3.836,tone(WHITE,.67));
  for(const x of [-1.567,1.443]){
    draw(STEEL,F.metal,.42).post(x,4.914,.024,.019,3.243,5.313,6);
    box(x,3.355,4.914,.085,.34,.079,tone(WHITE,.71));
  }
}

function stands(k) {
  const {box,draw,at,solid}=k;
  const depth=.815, rise=.218, levels=13, top=rise*levels;
  // A broad pale stand overlooking the running oval. A dark central aisle
  // has intermediate steps, with a continuous landing at the top.
  for(let i=0;i<levels;i++){
    const y=i*rise, z=-(i+.5)*depth;
    box(0,0,z,24.57,y+rise,depth,CEMENT,F.tread);
    box(0,y+rise-.039,z+depth/2,24.57,.039,.072,WHITE,F.tread);
    solid(0,z,24.56,depth+.002,y+rise);
    // Sitting across two 218 mm risers leaves the central stair unobstructed.
    if(i%2===1)for(const side of both)for(let j=0;j<12;j++)
      k.seat(side*(2.015+j*.85),y+rise,z+.221);
    draw(STONE,F.slab,-1.13).flat(rect(0,z,2.718,depth),y+rise+.009);
    box(0,y+.013,z+.413,2.719,rise/2,.174,STONE,F.tread);
    for(const s of both) {
      box(12.159*s,.022,z,.31,y+.341,depth,paint,F.cement,.491);
      box(12.159*s,y+.319,z,.319,.051,depth,WHITE,F.tread);
    }
  }
  box(0,0,-11.51,24.58,top,1.835,STONE,F.slab,-2.7);
  solid(0,-11.51,24.57,1.833,top);
  for (const side of both) {
    const x=side*12.164;
    draw(INK,F.metal,.14).tube([x,1.145,.035],[x,top+1.129,-10.631],.044,6);
    for(let i=0;i<7;i++)
      draw(INK,F.metal,.14).post(x,-i*depth*2-.19,.035,.033,2*i*rise,1.203+i*2*rise,5);
    solid(x,-5.176,.087,10.511,top+1.114);
    railing(k,side*1.407,-10.532,side*1.407,-12.109,top,.846,INK);
  }
  k.door(-.05,top,-12.327,2.46,2.873,STEEL);
  for (let i=-3;i<=3;i++) if(i) k.windowBay(i*3.427,top+.526,-12.304,2.41,1.932,{hood:.441,barred:true});
  box(0,6.412,-11.43,24.588,.312,1.968,WHITE,F.cement,.41);
  plaques(k,0,6.693,-10.417,20.05,1.252,'physicalEducation',WHITE,true);
  for(const x of [-8.86,-4.447,0,4.447,8.86]){
    box(x,6.681,-10.603,.112,1.344,.181,INK);
    k.downlight(x,6.344,-11.277,1.46,x===0?.58:0,9.5);
  }
  // The blue return stair seen at the far right of the entrance.
  const setback=22.296,landing=setback-depth*levels;
  at(-13.226,-setback,Math.PI,()=>{
    const run=.394, levels=17, length=run*levels;
    for(let i=0;i<levels;i++){
      const y=(i+1)*top/levels, z=(levels-i-.5)*run;
      box(0,0,z,1.924,y,run,blue,F.tread);
      box(0,y-.023,z+run/2,1.948,.023,.062,tone(blue,1.41),F.enamel);
      solid(0,z,1.919,run+.003,y);
    }
    // Carry the return across the entire depth of the stand's upper
    // aisle. Its inner edge meets the slab along the full width of the turn.
    const mid=-landing/2,end=-landing+.044;
    box(.0105,0,mid,1.903,top,landing,blue,F.tread);
    solid(.008,mid,1.918,landing,top);
    railing(k,.915,0,.915,end,top,.924,INK);
    solid(.915,mid,.077,landing,top+.996);
    railing(k,.915,end,-.94,end,top,.924,INK);
    solid(-.012,end,1.891,.077,top+.996);
    for(const s of both){
      draw(INK,F.enamel).tube([.915*s,.993,length],[.915*s,top+.924,0],.032,6);
      for(let i=0;i<=4;i++) draw(INK,F.metal,.09).post(.915*s,length*(1-i/4),.031,.031,top*i/4,.997+top*i/4,6);
      solid(.915*s,length/2,.077,length,top+.997);
    }
  });
}

function approach(k) {
  const {box,draw,at,solid}=k;
  const path=[[-118.44,-268.461],[-98.8,-268.461],[-98.8,-240.441],[-85.36,-240.441],
    [-85.36,-238.265],[-72.117,-238.265],[-72.117,-232.181],[-92.688,-232.181],
    [-92.688,-226.238],[-118.44,-226.238]];
  draw(sRGB(0xbeb9ae),F.slab,3.423).flat(path,.036);
  const start=-128.62;
  const lane=x=>x< -121?1.79+(x+128.62)*.018:1.927;
  draw(sRGB(0xb7b1a5),F.slab,3.21).flat([[start,walkZ(start)-lane(start)],
    [-118.22,walkZ(-118.22)-1.931],[-118.22,walkZ(-118.22)+1.931],
    [start,walkZ(start)+lane(start)]],.034);
  // Thin control joints cross the outdoor slabs, including under the awning.
  const joint=sRGB(0x777067);
  for(let j=0;j<6;j++){
    const x=-117.404+j*2.71;
    box(x,.036,-251.726,.011,.003,26.024,joint,F.cement,.261);
  }
  for(let n=0;n<10;n++)box(-110.081,.036,-263.686+n*2.935,16.64,.003,.016,joint,F.cement,.32);
  for(const s of both){
    const [x,z]=drivePier(s);
    // Brick piers seen in front of the sports office in 0008 00:42–01:02.
    // Fold the two picket panels open along the path into the court.
    box(x,.018,z,.791,1.465,1.193,paint,F.brick);
    box(x,1.483,z,.837,.048,1.232,STONE,F.tread);
    solid(x,z,.831,1.213,1.52);
    at(x+1.36,z-s*.667,Math.PI+s*.118,()=>{
      const white=tone(WHITE,.84);
      for(const y of [.173,.73,1.251])box(0,y,0,1.938,.039,.046,white,F.metal,.28);
      for(let j=0;j<=13;j++){
        const u=-.93+1.86*j/13;
        const edge=j===0||j===13;
        box(u,.135,0,edge?.041:.021,edge?1.198:1.266,.032,white,F.enamel,.33);
      }
      solid(0,0,1.932,.052,1.37);
    });
    // Short painted kerbs and individually pruned round shrubs.
    for(let j=0;j<14;j++){
      const x=start+.358+j*.715;
      at(x,walkZ(x)+s*(lane(x)+.079),.05,()=>{
        box(0,0,0,.722,.142,.155,j%2?INK:WHITE,F.tread);
      });
    }
    for(let j=0;j<3;j++){
      const x=-126.55+j*3.074,z=walkZ(x)+s*(3.141+(j%2)*.269);
      shrub(k.m,x,z,.037,.504+j*.041,.781+.059*j,GREEN,.013,50);
    }
    // Slender leaning uprights with three wires. Leave the driveway free.
    const end=s<0?-267.95:-229.871;
    const from=z+s*.626;
    const metal=tone(STEEL,.741);
    const segments=Math.ceil(Math.abs(end-from)/2.233);
    for(let i=0;i<=segments;i++){
      const t=i/segments,q=from+(end-from)*t,v=x-.284+Math.sin(t*2.134)*.123;
      draw(metal,F.enamel,.11).tube([v,.02,q],[v-.181,1.016,q+s*.035],.026,4);
      if(i>0){
        const d=q-(end-from)/segments;
        for(let j=0;j<3;j++)draw(metal,F.metal,.131).tube(
          [x-.284+.123*Math.sin((i-1)*2.134/segments)-j*.064,.388+j*.271,d],
          [v-j*.064,.388+j*.271,q],.011,4);
      }
    }
    solid(x-.296,(from+end)/2,.087,Math.abs(end-from),.962);
  }
  for(const z of [-232.001,-267.101]){
    for(let i=0;i<13;i++){
      const x=-74.2-i*1.527;
      for(let j=0;j<2;j++)box(x+j*.73-.36,.004,z,.736,.157,.182,j?WHITE:INK,F.tread);
      if(z< -256&&x< -85.2)continue;
      const a=z+Math.sign(z+248)*.646;
      draw(sRGB(0x66543c)).post(x,a,.07,.054,0,.51,6);
      shrub(k.m,x,a,.263,.551,.897+(i%3)*.079,GREEN,.09,41);
    }
  }
}

export function sportsComplex(field){
  const k=kit(field);
  const {box,at,pass,solid}=k;
  pass(-90,-259.73,42,51);
  box(-92.097,0,-252.933,13.442,6.612,24.62,paint,F.brick);
  solid(-92.097,-252.933,13.442,24.62,6.922);
  roof(k,-92.097,6.602,-252.933,13.45,24.62,paint,.499);
  for(const z of [-262.691,-243.711]) roofTank(k,-92.419,6.798,z,.697);
  // The northern pale rectangle is a pair of outdoor hard courts,
  // confirmed in 0009 at 01:42. Their fence replaces the old solid roof.
  at(-92.098,-265.244,Math.PI,()=>{
    for(const x of [-4.612,0,4.612]){
      k.windowBay(x,.882,.014,2.841,1.994,{barred:true,hood:.319});
      k.windowBay(x,4.118,.021,1.114,1.723,{hood:.162});
    }
  });
  at(-92.098,-240.622,0,()=>{
    for(const x of [-4.612,0,4.612]) {
      k.windowBay(x,.889,.018,3.021,1.963,{barred:true});
      k.windowBay(x,4.132,.018,1.146,1.818);
    }
  });
  at(WEST_FACE.x,WEST_FACE.z,WEST_FACE.turn,()=>entrance(k));
  at(-73.04,-252.565,Math.PI/2,()=>stands(k));
  approach(k);
  // Southern covered parking visible to the left in the overhead pass.
  at(-112.814,-228.942,0,()=>{
    for(const s of both){
      for(const j of [-1,0,1]){
        const x=j*4.327;
        k.draw(STEEL,F.metal,.393).post(x,s*1.352,.044,.044,.028,2.681,7);
        k.post(x,s*1.352,.057,2.684);
        k.draw(STEEL,F.metal,.421).tube([x,2.213,s*1.352],[x,2.824,.121*s],.031,5);
      }
      const m=k.draw(s<0?GREEN:tone(GREEN,1.291),F.roof,.521);
      m.quad([-4.802,2.837,0],[4.802,2.837,0],[4.802,2.619,s*1.659],[-4.802,2.619,s*1.659]);
      box(0,2.561,s*1.651,9.641,.068,.038,STEEL,F.enamel);
    }
  });
  return k.build();
}
