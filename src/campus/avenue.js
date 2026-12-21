import {maker,FINISH as F} from './things/paint.js';
import {sRGB} from './architecture/kit.js';
import {avenuePoint,crossings,pavement,pavementHeight,returnTurn,southReturn} from './avenue-plan.js';
const cream=sRGB(0xdbcdb3),border=sRGB(0x9d998d),steel=sRGB(0x343c3c);
export function layAvenue(field,things){
  const m=maker(field),width=1.94;
  let previous;
  for(const {x,z,u} of pavement){
    const y=pavementHeight(x);
    const row=[-1,1].map(side=>{
      const [a,b]=avenuePoint(x,side*width*.5);
      return [a,y,b,u,side*width*.5];
    });
    if(previous&&!crossings.some(([lo,hi])=>x>lo&&x<=hi)){
      m.finish=F.avenue;m.colour=cream;
      m.face([previous[0],row[0],row[1],previous[1]],[0,1,0]);
      m.finish=F.paver;m.colour=border;
      for(let j=0;j<2;j++){
        const [a,b]=j?[previous[j],row[j]]:[row[j],previous[j]];
        m.quad(a.slice(0,3),b.slice(0,3),[b[0],.003,b[2]],[a[0],.003,a[2]]);
      }
    }
    previous=row;
  }
  // Short, slant-cut garden lights visible beside the Golden Jubilee lawn.
  // The four lights against the raised flower bed are part of that building.
  for(const x of [52.5,59,67.5,76.2,84.9,93.5,101.8]){
    const [a,b]=avenuePoint(x,-1.133);
    const t=Math.atan2(avenuePoint(x-1)[1]-avenuePoint(x+1)[1],2);
    m.at(a,b,t,()=>{
      m.finish=F.paver;m.colour=border;
      m.post(0,0,.135,.127,.003,.071,8);
      m.finish=F.metal;m.colour=steel;m.param=.29;
      m.post(0,0,.075,.071,.07,.13,10);
      m.post(0,0,.054,.053,.12,.626,10);
      m.tube([0,.607,0],[0,.688,-.069],.054,10);
      m.finish=F.lamp;m.colour=[1,.828,.59];m.param=1.26;
      m.tube([0,.682,-.063],[0,.696,-.077],.044,10);
      m.light([0,.677,-.109],{colour:[1,.784,.54],power:.28,reach:3.82,top:1.87,bare:false});
      m.param=0;
    });
    things.solids.push({x:a,z:b,radius:.07,high:.68});
  }
  gateReturn(m,things);
  const group=m.build();
  group.name='Main Gate to NIT Chowk';
  things.group.add(group);
  things.lights.push(...m.lights);
  return group;
}

// Drone 0001, 02:12–02:40. The older tiles turn away from the
// southern kerb and meet the set-back pavers behind the trees.
function gateReturn(m,things){
  const [cx,cz]=southReturn(0,0);
  m.at(cx,cz,returnTurn,()=>{
    const grey=[.427,.383,.409],red=[.442,.314,.351];
    function slab(x0,z0,x1,z1,colour,y=.019,finish=F.tile){
      m.finish=finish;m.colour=colour;
      m.box(x0,.002,z0,x1,y,z1);
    }
    // Overlap each end by half a cell. The older surfaces are painted
    // in a one-metre road atlas, so a snapped butt joint can leave a gap.
    slab(-.68,.028,1.24,6.57,grey);
    slab(-1.46,5.02,-.674,6.59,[.493,.458,.472],.019,F.paver);
    slab(-.68,.03,-.491,6.58,red,.021);
    slab(1.061,1.54,1.245,6.58,red,.021);
    slab(-.49,.03,1.28,.21,red,.021);
    slab(-.49,6.4,1.061,6.58,red,.021);
    for(const z of [1.56,4.84])slab(-.49,z,1.062,z+.156,red,.021);
    // Weathered inspection lids just off both corners.
    for(const [x,z] of [[-1.75,.52],[2.3,2.54]]){
      slab(x-.65,z-.38,x+.65,z+.38,[.296,.274,.247],.034,F.paver);
      slab(x-.592,z-.328,x+.592,z+.328,[.475,.444,.417],.049,F.plain);
      m.finish=F.metal;m.colour=steel;
      for(const s of [-1,1])m.box(x+s*.375-.052,.049,z-.012,x+s*.375+.052,.052,z+.012);
    }
    for(let i=0;i<6;i++){
      const x=4.16+i*2.52,z=2.43;
      slab(x-.138,z-.14,x+.138,z+.14,[.375,.357,.339],.074,F.plain);
      m.finish=F.plain;
      for(let b=0;b<5;b++){
        m.colour=b%2?sRGB(0x353532):sRGB(0xd4cbb8);
        m.post(x,z,.056,.056,.074+b*.155,.074+(b+1)*.155,8,b===4);
      }
      const [wx,wz]=southReturn(x,z);
      things.solids.push({x:wx,z:wz,radius:.056,high:.85});
    }
  });
}

