// The narrow north projection between the H6 wings matches the proportions
// of the single-storey reception block in the institute hostel booklet.
// The upper residential slab starts behind it, at the neighbouring wing.
import { gate } from '../architecture/hostel-gates.js';
import { shoots } from '../architecture/shrubs.js';
import { slab } from './slab.js';
import { kit, WHITE, GLASS, STEEL, INK, STONE, sRGB, rect } from '../architecture/kit.js';
import { bench, CEMENT, drain, plaques, roof } from '../architecture/parts.js';
import { FINISH as F } from '../things/paint.js';

const red=sRGB(0x9f4237), cream=sRGB(0xeadbc6), blue=sRGB(0x456588);
export function fanibhushan(field,entry) {
  const k=kit(field);
  const { box, at, solid, pass, face, draw, sign, pot, windowBay }=k;
  // The front two survey vertices are at either end of the projecting
  // fascia. Find their offsets on the original ring rather than retyping
  // the remainder of the hand-traced perimeter.
  const path=entry.footprint, i=path.findIndex(([x,z])=>Math.hypot(x-406.32,z-170.28)<.25);
  if(i<0) return slab(field,entry);
  const [a,b]=path[i], [c,d]=path[i+1];
  const heading=Math.atan2(d-b,c-a);
  const north=[c-5.61*Math.sin(heading), d+5.61*Math.cos(heading)];
  const rear=slab(field,{...entry,footprint:[...path.slice(0,i),north,...path.slice(i+2)]});
  at((a+c)/2,(b+d)/2,Math.PI-heading,()=>{
    pass(0,-.383,13.513,5.701);
    box(0,.017,-4.007,11.52,4.218,3.429,red,F.brick);
    box(-3.403,0,-1.133,4.669,3.639,2.334,red,F.brick);
    box(5.635,0,-1.123,.266,4.23,2.59,red,F.brick);
    box(2.181,.001,-2.292,6.743,3.789,.161,cream,F.plaster,.12);
    solid(5.636,-1.103,.272,2.658,4.294);
    solid(-3.423,-1.217,4.695,2.535,4.294);
    solid(.05,-2.516,11.5,.677,4.27);
    windowBay(-3.696,1.045,.052,1.871,1.328,{colour:blue,lit:.43,barred:true,hood:.11});
    k.AC(-3.238,.676,.168);
    sign('notice',-1.974,.936,.047,.71,1.456);
    k.door(2.248,.297,-2.182,2.438,2.919,STEEL,.49);
    for(const x of [-.077,4.488])windowBay(x,.318,-2.181,2.171,2.949,{colour:WHITE,pane:GLASS,hood:0,pattern:2});
    box(2.176,0,-1.159,6.566,.292,2.391,CEMENT,F.slab,-.619);
    solid(2.176,-1.159,6.566,2.391,.292);
    k.steps(.911,.036,3.951,3,.097,.359,CEMENT);
    k.steps(4.791,.036,1.322,3,.097,.359,CEMENT);
    draw(STONE,F.cement,.27).quad([2.958,.039,1.79],[4.032,.039,1.79],[4.032,.296,.022],[2.958,.296,.022]);
    box(0,3.275,-2.763,11.577,.991,5.674,WHITE,F.plaster,.29);
    roof(k,0,4.227,-2.782,11.572,5.649,red,.191);
    plaques(k,2.199,3.331,.17,6.442,1.039,'fanibhushan',STEEL,true);
    box(-.518,4.519,-2.541,1.498,.976,.17,red,F.jali,.101);
    drain(k,-5.421,4.284,.062,red);
    k.downlight(2.164,3.198,-1.201,1.42,.82,6.18);
    draw(INK,F.metal,.15).tube([5.657,4.18,-.19],[5.768,4.623,.675],.043);
    box(5.755,4.563,.701,.289,.141,.65,STEEL,F.metal,.23);
    box(5.755,4.529,.708,.263,.048,.592,WHITE,F.lamp,1.693);
    k.m.light([5.756,4.46,.711],{reach:8.237,power:.831,colour:[1,.854,.669]});
    draw(STONE,F.asphalt).flat([[-6.976,-.014],[10.778,-.011],[10.731,9.023],[4.449,12.561],[-.137,12.031],[-7.43,8.003]],.029);
    draw(WHITE,F.white).flat(rect(1.332,4.253,16.128,.078),.038);
    for (const x of [-6.179,-1.198,5.464])pot(x,.488,.039,.253,.238);
    for(const x of [6.27,7.115,8.106,9.017])pot(x,-.432,.034,.267,.551);
    bench(k,8.868,1.252,.031,2.21);
    draw(STONE,F.asphalt).flat([[-13.779,-1.038],[-6.909,-1.036],[-6.49,5.8],[-6.465,8.282],[.956,10.4],[.934,15.924],[-11.773,16.076],[-13.871,13.644]],.028);
    for(const x of [-12.16,-5.874])draw(WHITE,F.white).flat(rect(x,7.36,.079,8.92),.044);
    for(const s of [-1,1])draw(WHITE,F.white).flat(rect(-9.031+1.985*s,11.79,2.329,.079),.044);

    at(-9.031,6.534,0,()=>courtyardShrine(k));
    at(-9.031,36.593,0,()=>hostelDrive(k));
  });
  const group=k.build();
  group.add(rear);
  group.userData.solids.push(...(rear.userData.solids??[]));
  group.userData.lights.push(...(rear.userData.lights??[]));
  return group;
}

// A small pale, open pavilion with a gated centre. Three scalloped
// openings face the drive in rcHOk9eawBM at 03:35. No deity is inferred
// from the nearby map pin, which falls on a residential gallery.
function courtyardShrine(k){
  const {box,draw,at,solid}=k;
  const pale=sRGB(0xf5ebd6), marble=sRGB(0xd6ceba), stone=sRGB(0xb2ab9d);
  const brass=sRGB(0xa57831), rail=sRGB(0xABA994), trim=sRGB(0xbd7739);
  box(0,.036,0,4.581,.293,4.086,stone,F.granite);
  box(0,.321,0,4.673,.064,4.168,marble,F.granite);
  solid(0,0,4.655,4.138,.385);
  k.steps(0,2.084,1.723,3,.128,.34,marble);
  box(0,.376,-1.802,4.143,2.641,.261,pale,F.plaster);
  solid(0,-1.802,4.141,.251,3.061);
  function marbleWall(x,z,w,top){
    const count=Math.round(w/.492);
    for(let i=0;i<count;i++){
      const c=(i%3===1?marble:i%3===0?stone:sRGB(0xd9cabc));
      const u=x+((i+.5)/count-.5)*w;
      box(u,.046,z,w/count-.006,top-.046,.156,c,F.granite);
    }
  }
  // Marble panels return along both sides. The apron is open only at
  // the stair, with a wrought scroll railing over the stonework.
  for(const dir of [-1,1]){
    marbleWall(dir*1.551,2.044,1.429,.645);
    at(dir*2.233,0,dir*Math.PI/2,()=>marbleWall(0,0,4.107,.645));
    marbleWall(dir*1.311,1.783,1.076,.645);
  }
  const post=(x,z)=>{
    box(x,.37,z,.206,2.546,.206,pale,F.granite);
    for(const [y,w,h,c] of [[.379,.304,.15,marble],[.529,.265,.062,stone],[.591,.246,.099,marble],[2.262,.237,.066,stone],[2.328,.289,.092,pale]]){
      box(x,y,z,w,h,w,c,F.granite);
    }
    solid(x,z,.263,.263,3.018);
  };
  // Sweep each segment across the thickness of the opening and return
  // a raised trim strip down both jambs.
  const arch=(x,z,r)=>{
    const n=24, y=2.369, h=.468, q=.104;
    const edge=i=>{
      const a=Math.PI*i/n;
      const scale=1+.114*Math.abs(Math.sin(a*6));
      return [x-r*Math.cos(a)*scale, y+h*Math.sin(a)*scale];
    };
    for(let i=0;i<n;i++){
      const [a,u]=edge(i),[b,v]=edge(i+1);
      draw(pale,F.plaster).quad([a,u,z+q],[b,v,z+q],[b,2.944,z+q],[a,2.944,z+q]);
      draw(pale,F.plaster).quad([b,v,z-q],[a,u,z-q],[a,2.944,z-q],[b,2.944,z-q]);
      draw(marble,F.granite).quad([a,u,z-q],[b,v,z-q],[b,v,z+q],[a,u,z+q]);
      draw(trim,F.metal).tube([a,u,z+q],[b,v,z+q],.018,5);
    }
  };
  const railing=(x,w,z)=>{
    for(const h of [.65,1.267])draw(brass,F.metal).tube([x-w/2,h,z],[x+w/2,h,z],.023,6);
    const n=w>1.2?3:2;
    for(let j=0;j<=n;j++){
      const u=x+w*(j/n-.5);
      draw(rail,F.metal).post(u,z,.015,.015,.651,1.27,6);
      if(j===n)continue;
      for(const side of [-1,1]){
        let last;
        for(let i=0;i<=12;i++){
          const r=.135-.009*i,a=i*7.8/12;
          const p=[u+w/(2*n)+r*Math.cos(a),.957+side*r*Math.sin(a),z];
          if(last)draw(rail,F.metal).tube(last,p,.0115,4);
          last=p;
        }
      }
    }
    solid(x,z,w,.094,1.269);
  };
  for(const x of [-1.913,-.724,.724,1.913])post(x,1.783);
  arch(0,1.783,.629);
  for(const dir of [-1,1]){
    arch(1.319*dir,1.783,.501);
    railing(1.319*dir,.983,1.783);
    at(dir*1.913,0,dir*Math.PI/2,()=>{
      for(const x of [-1.677,0])post(x,0);
      for(const s of [-1,1])railing(.867*s,1.569,0);
    });
    // Brass bells hang from the outer soffit on either side of the
    // centre gate. The side of each arch carries a slim ochre edge.
    const bellX=dir*1.316, bellZ=2.091;
    draw(brass,F.metal).post(bellX,bellZ,.012,.012,2.483,3.154,6);
    draw(brass,F.metal).post(bellX,bellZ,.043,.019,2.417,2.506,8);
    draw(brass,F.metal).post(bellX,bellZ,.084,.041,2.312,2.421,10);
    draw(brass,F.metal).post(bellX,bellZ,.109,.083,2.276,2.317,10);
    draw(brass,F.metal).post(bellX,bellZ,.021,.013,2.231,2.276,6);
    at(dir*.312,1.783,0,()=>{
      for(const x of [-.282,0,.282])box(x,.402,0,.042,1.169,.044,brass,F.metal);
      for(const y of [.417,.883,1.314,1.549])box(0,y,0,.594,.036,.044,rail,F.metal);
      for(const x of [-.194,-.093,.093,.194]){
        draw(rail,F.metal).post(x,0,.012,.012,.481,1.537,5);
        draw(brass,F.metal).post(x,0,.034,.003,1.537,1.616,6);
      }
      draw(brass,F.metal).post(-dir*.211,.052,.023,.023,1.078,1.302,6);
    });
  }
  solid(0,1.783,1.319,.1,1.628);
  // Thin projecting slab with a fine warm line under the marble fascia.
  box(0,2.938,0,4.14,.227,3.83,pale,F.plaster);
  box(0,3.155,0,4.46,.047,4.149,trim,F.enamel);
  box(0,3.199,0,4.69,.108,4.366,marble,F.granite);
  box(0,3.294,0,4.782,.051,4.457,pale,F.granite);
  box(0,2.908,1.948,1.674,.292,.085,pale,F.granite);
  k.sign('shrine',0,2.91,1.995,1.297,.277);
  k.downlight(0,2.924,.722,.722,.381,2.225);
  k.pot(2.509,2.25,.044,.258,.764);
  // Two plain floor lamps against the rear wall.
  for(const s of [-1,1]){
    const x=s*1.055;
    draw(brass,F.metal).post(x,-1.204,.135,.049,.387,.462,8);
    draw(brass,F.metal).post(x,-1.204,.038,.025,.462,.823,8);
    draw(brass,F.metal).post(x,-1.204,.045,.124,.821,.902,10);
  }
}

// rcHOk9eawBM at 02:49 and 02:59. The shrine, rather than the door to
// reception, is on the axis of the path. The red temporary tent is omitted.
function hostelDrive(k){
  const {draw,box}=k;
  const foliage=sRGB(0x6c8739),yellow=sRGB(0xe7d4ac);
  draw(STONE,F.asphalt).flat([[-2.169,-22.49],[2.169,-22.49],[2.169,1.949],[2.934,3.694],[-2.873,4.975],[-2.169,2.567]],.035);
  gate(k,6,1.064);
  for(const side of [-1,1]){
    draw(WHITE,F.footpath).flat(rect(1.71*side,-9.243,.088,24.292),.046);
    for(let j=0;j<24;j++)box(2.059*side,.036,-2.763-.721*j,.195,.166,.719,j%2?yellow:INK,F.tread);
    box(2.42*side,.065,-11.07,.495,.284,17.39,foliage,F.leaf,.539);
    shoots(k.m,2.42*side,-11.07,.348,.495,17.39,foliage);
    for(const d of [8.418,12.156,15.691,19.583])k.pot(side*1.682,-d,.036,.214,.117);
  }
}
