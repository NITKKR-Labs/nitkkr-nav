// Hair is built in the metre-scale bind pose. The hairline goes behind
// the ears, the crown is supported by measured head sections, and longer
// locks follow both the neck and upper back instead of acting as a helmet.
import * as T from 'three';
const {PI,cos,sin,abs}=Math;
const turn=2*PI;
const smooth=T.MathUtils.smoothstep;
const mix=T.MathUtils.lerp;
const cube=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-3*c+d-a)));

// [height, radius, front, back] relative to the figure, in millimetres.
const sections=[
  [1625,52,96,-59],[1641,59,100,-66],[1659,64,99,-76],[1678,71,102,-89],
  [1691,74,102,-98],[1713,76,101,-104],[1738,79,106,-108],[1759,79,109,-107],
  [1777,77,106,-104],[1794,73,103,-98],[1811,67,94,-86],[1827,57,84,-68],
  [1839,44,71,-47],[1846,32,58,-28],[1851,20,45,-11],[1853,.8,18,16]
];
const margin=[
  [0,1780],[.142,1782],[.312,1783],[.437,1786],[.551,1784],[.692,1776],
  [.817,1769],[.954,1763],[1.091,1747],[1.145,1725],[1.192,1706],
  [1.248,1704],[1.285,1712],[1.351,1731],[1.493,1740],[1.628,1743],
  [1.792,1732],[1.944,1704],[2.164,1667],[2.391,1657],[2.564,1647],[PI,1641]
];
function sample(points,t,k){
  const end=points.length-1;
  if(t<=points[0][0])return points[0][k];
  if(t>=points[end][0])return points[end][k];
  let i=1;
  while(points[i][0]<t)i++;
  const q=(t-points[i-1][0])/(points[i][0]-points[i-1][0]);
  return cube(points[Math.max(0,i-2)][k],points[i-1][k],points[i][k],points[Math.min(i+1,end)][k],q);
}
function boundary(angle){
  const a=abs(Math.atan2(sin(angle),cos(angle)));
  return sample(margin,a,1)+1.01*sin(19*angle)+.673*cos(37*angle)+.8*sin(9*angle)+1.19*sin(2*angle);
}
function shell(angle,q,outset=0){
  const s=sin(angle),c=cos(angle);
  const hairline=boundary(angle);
  const height=mix(hairline,1853,sin(q*PI*.5));
  const radius=sample(sections,height,1),face=sample(sections,height,2),back=sample(sections,height,3);
  const shape=mix(.79,.981,smooth(height,1774,1836));
  const style=smooth(height,1692,1793)*(1-smooth(height,1813,1853));
  const flow=angle+.47*q+.034*sin(9*q+3*angle);
  const ridge=style*(.78*sin(28*flow)+.64*sin(14*flow));
  const fade=(1.-smooth(height,1663,1705))*smooth(-c,.12,.89);
  const volume=outset+ridge-7.17*fade;
  return [
    Math.sign(s)*abs(s)**shape*(radius+volume)*.001,
    height*.001,
    ((face+back)*.5+Math.sign(c)*abs(c)**shape*((face-back)*.5+volume))*.001
  ];
}
function portions(x,y,z,head,back){
  const share=.839*smooth(1.688-y,0,.212);
  return [x,y,z,[head,back,0,0],[1-share,share,0,0]];
}

export function headHair(b,J,P,loft){
  const head=J.Head,back=J.spine_03;
  const posture=(x,y,z)=>portions(x,y,z,head,back);
  function ribbon(part,steps,width,path,direction=1){
    const g=loft(1,steps+1,(u,i)=>{
      const t=i/steps;
      const edge=(u-.5)*width*(.044+.94*sin((.25+.75*t)*PI));
      const [x,y,z]=path(t);
      return posture(x+direction*edge,y+edge*.491,z+edge*.543);
    },direction<0,true);
    b.append(g,part,head);
  }
  function lock(part,points,width,steps=12,twist=.3){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const frame=path.computeFrenetFrames(steps,false);
    const centre=path.getSpacedPoints(steps);
    const g=loft(6,steps+1,(u,i)=>{
      const t=i/steps,a=u*turn+t*twist;
      const r=width*(.013+.987*Math.pow(Math.max(0,sin((.112+.888*t)*PI)),.592));
      const p=centre[i].clone().addScaledVector(frame.normals[i],r*sin(a))
        .addScaledVector(frame.binormals[i],r*.764*cos(a));
      return posture(p.x,p.y,p.z);
    });
    b.append(g,part,head);
  }
  const cap=loft(80,16,(u,i)=>{
    // Tuck the inner edge under the forehead. The first two rings give
    // the hairline a bevel even at a glancing camera angle.
    const q=i===0?0:i===1?.013:(i-1)/14;
    const a=u*turn;
    const [x,y,z]=shell(a,q,i===0?-12.8:0);
    return [x,y,z,[head,0,0,0],[1,0,0,0]];
  },true);
  b.append(cap,P.HAIR,head);

  // Wind the surface locks back from the part. The tapered ends of these
  // follow the same section curve as the scalp, leaving no floating cards.
  for(let j=0;j<21;j++){
    const seed=Math.sin(j*498.797);
    const a=j/21*turn+.058*seed;
    ribbon(P.HAIR,7,.00291+.00152*seed,t=>{
      const q=.833-.197*t-.617*t*t;
      const trail=.052*sin(4.37*t+1.62*seed);
      return shell(a-.614*q+trail,q,.72+1.12*sin(PI*t));
    });
  }
  // Group a mixture of full and fine wisps along the leading edge.
  // Each root overlaps the scalp. The free tip bends back toward the
  // forehead so the profile stays soft at both temples.
  for(let j=0;j<38;j++){
    const seed=sin(j*18.117+3.12),a=(j-18.5)*.052+.032*seed;
    const broad=.5+.5*cos(j*2.273);
    const side=a<.217?1:-1;
    ribbon(P.HAIR,5,.00081+.00291*broad,t=>{
      const q=(1-t)*(.128+.104*broad);
      const edge=.00023+.00092*broad+.00064*seed+.00022*abs(a);
      const theta=a+side*(1-t)*(.079+.068*broad)+.023*sin(6.1*t+seed);
      const [x,y,z]=shell(theta,q,-.67+2.94*sin(PI*t)-.37*t);
      return [x,y-edge*t*t,z-.0024*t*t*t];
    });
  }
  for(const side of [-1,1])for(let j=0;j<8;j++){
    const a=side*(.991+.041*j),seed=sin(6.866*j+1.17*side);
    ribbon(P.HAIR,5,.00214+.00128*seed,t=>{
      const f=(1-t)*.154;
      const [x,y,z]=shell(a+side*(.062*(1-t)+.017*sin(5*t+seed)),f,1.31*sin(PI*t));
      return [x-.0008*side*t,y-(.0024+.00191*seed)*t*t,z+.00086*t];
    },side);
  }
  // Short ringlets with different radii, orientation and arc lengths.
  // The vertex shader adds matching volume underneath on the curls style.
  for(let i=0;i<34;i++){
    const a=i*turn/34;
    const q=.16+.145*sin(i*15.32)+.129*(i%2);
    ribbon(P.CURLS,11,.0045+.0018*sin(i*9.7),t=>{
      const arc=turn*t*.826+i*1.8;
      const theta=a+.107*sin(arc)+.059*t;
      const [x,y,z]=shell(theta,Math.max(.01,q+.082*cos(arc)),1.52);
      const bloom=smooth(y,1.724,1.812);
      return [x*(1+bloom*.155),y+.012*bloom,z*(1+bloom*.147)];
    },cos(a)<0?-1:1);
  }
  // Side part winds from one temple to the other.
  for(let i=0;i<5;i++){
    const t=i/4;
    lock(P.SIDE,[[.041,1.828,.052-.053*t],[.027,1.841,.077-.058*t],
      [-.021,1.842+.014*t,.083-.061*t],[-.061,1.814+.009*t,.061-.046*t],[-.073,1.771,.027]],
      .014-.003*t,9);
  }

  // The tail gathers in a small elastic before it opens out into six
  // locks. Let them fan up over the band, then turn down under gravity.
  // The far tips break at different lengths and never share a flat edge.
  const elastic=loft(12,5,(u,i)=>{
    const r=[.017,.024,.023,.024,.016][i],a=u*turn;
    return posture(sin(a)*r,1.747+cos(a)*r-.001*i,-.101-.0053*i);
  });
  b.append(elastic,P.TAIL,head);
  for(let i=0;i<6;i++){
    const a=i*turn/6,s=sin(a),c=cos(a);
    lock(P.TAIL,[[.004*s,1.747+.004*c,-.094],[.005*s,1.745+.006*c,-.117],
      [.021*s,1.743+.021*c,-.149],[.024*s,1.71+.006*c,-.172-.021*c],
      [.028*s,1.639,-.15-.027*c],[.027*s+.012,1.584,-.15-.023*c],
      [.034*s-.011,1.524+.029*c+.009*sin(5.11*i),-.178-.019*c]],.023+.003*s,13);
    ribbon(P.TAIL,11,.0012+.0014*(1+c),t=>{
      const arc=3.41*t;
      const fall=smooth(t,0,.421);
      const f=sin(PI*t);
      return [s*(.008+.029*fall)+f*.009*cos(7.*t+i)-.011*sin(PI*2*t)-.011*t*t,
        1.747+.024*c*f-.244*t*t+.027*s*t,
        -.109-.057*fall-.03*fall*c-.011*sin(2.74*arc-.41*i)*f];
    },s<0?-1:1);
  }

  // Fine, irregular strands at the temples and along the nape break up
  // the smooth outer section of the head on a backlit pitch.
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const a=s*(1.135+.043*j);
      const seed=sin(s*2.19+j*1.83);
      ribbon(P.TAIL,7,.00147+.00086*(1+seed),t=>{
        const [x,y,z]=shell(a+.059*s*sin(t*8.62),(1-t)*.42,.97+1.48*sin(PI*t));
        return [x+.003*s*t,y-.019*t*t*(.79+.39*seed),z+.007*t*t];
      },s);
    }
    for(let j=0;j<4;j++){
      const a=s*(2.14+j*.192);
      ribbon(P.HAIR,4,.0018+.00024*j,t=>{
        const [x,y,z]=shell(a-.11*s*t,(1-t)*.13,.56+1.9*sin(PI*t));
        return [x,y-t*t*(.006+.004*cos(2.12*j+s)),z+.002*t];
      },s);
    }
  }

  // The long cuts share a parting, with different lengths and a more
  // pronounced S bend near the tips of the waves.
  for(const part of [P.WAVE,P.BOB,P.BRAID]){
    const bob=part===P.BOB,braid=part===P.BRAID;
    const rows=braid?12:bob?13:16;
    const layer=loft(36,rows,(u,i)=>{
      const q=(i/(rows-1))**1.54,a=turn*u;
      const front=.5+.5*cos(a);
      const fringe=smooth(front,.638,.943);
      const rear=1-front;
      const fall=(braid?.118:bob?.224:.347)*(1-fringe);
      const depth=sin(PI*Math.min(1,q*1.19));
      const curl=(.003+.0031*q)*cos(11*a+q*4.7)+(!bob&&!braid?.009:0)*sin(q*13+2*a)*q;
      const taper=1.-(braid?.382:.125)*smooth(q,.66,1);
      const radius=.088+.017*q+(braid?-.014:.006)*q+curl;
      const x=sin(a)*radius*taper-.004*(1-q)+.008*sin(a*3)*q;
      const z=-.008-(braid?.025:bob?.043:.06)*q*rear+cos(a)*(.117+curl)*taper+.006*q*fringe;
      const ends=.0064*sin(11.*a+.17)+.0045*sin(15.*a-.929);
      let y=1.864-q*(.084+fall)+.008*sin(4*a+q)*q-.002*q*fringe+.003*depth+ends*(1-fringe)*smooth(q,.86,1);
      // Let each lock lift from the head instead of cutting a flat ring
      // at the part. Over the forehead, follow the scalp to its hairline.
      const edge=boundary(a)*.001;
      const sweep=sin(a+.113);
      const parting=.0043*Math.exp(-181*sweep*sweep);
      y=mix(y,1.864+(edge-1.863+parting+.00161*sin(19*a))*q,fringe);
      const w=T.MathUtils.clamp((y-edge)/(1.864-edge),0,1);
      const loft=.0026+.0058*sin(w*PI)+.0016*sin(11*a+q*3.1)-.86*parting;
      const top=shell(a,Math.asin(w)*2/PI,loft*1000*smooth(1-w,0,.125));
      const form=Math.max(fringe,smooth(y,1.695,1.795));
      return posture(mix(x,top[0]-.005*w,form),y,mix(z,top[2],form));
    });
    b.append(layer,part,head);
  }
  for(const s of [-1,1]){
    for(const part of [P.WAVE,P.BOB,P.BRAID]){
      const wave=part===P.WAVE;
      const length=part===P.BRAID?.068:part===P.BOB?.113:.204;
      const tip=1.731-length;
      const a=s<0?.013:0;
      lock(part,[[s*.016,1.841,.053],[s*.042,1.817+a,.086],[s*.064,1.783,.077],
        [s*.079,1.739,.044],[s*.079,1.712,.049],[s*.083,1.712-length*.48,.033],
        [s*.075,tip,.064]],wave?.014:.011,13);
      // Frame the cheek with one larger swoop and a few tapered tips.
      // Their paths tuck back toward the ear before separating again.
      for(let j=0;j<4;j++){
        const seed=sin(7.97*j+1.83*s), waveLength=wave?.012:.006;
        ribbon(part,9,.0018+.0011*(1+seed),f=>{
          const sweep=smooth(f,0,.39);
          const drift=waveLength*sin(9.84*f+1.71*seed)*f;
          return [s*(.034+.046*sweep+.004*seed+drift),
            1.832+.007*cos(j*2.19)-f*(.103+length*(.88+.218*seed)),
            .078+.006*sin(12*f+.22*j)-.045*sweep+(.032+.013*seed)*f*f+.62*drift];
        },s);
      }
    }
    for(let j=0;j<3;j++){
      const d=j*.016;
      lock(P.WAVE,[[s*.041,1.813,.065-d],[s*.078,1.768,.024-d],
        [s*.086,1.688,.033-d],[s*.091,1.622,.011-d],[s*.087,1.543,.066-d],
        [s*.079,1.476+j*.019,.084-d]],.0125-.0015*j,14);
    }
    lock(P.BOB,[[s*.04,1.819,.051],[s*.08,1.736,.041],
      [s*.091,1.675,.039],[s*.068,1.597,.037]],.017,11);

    for(const phase of [0,PI]){
      const path=[];
      for(let j=0;j<20;j++){
        const f=j/19,t=f*7*PI+phase,r=.010-.004*f;
        path.push([s*(.074+.025*f+sin(t)*r),1.719-.349*f,-.032+.222*smooth(f,0,.928)+cos(t)*r]);
      }
      lock(P.BRAID,path,.016,24);
    }
    b.oval(P.BRAID,back,[s*.095,1.365,.191],[.013,.03,.014],7);
    b.oval(P.TIE,back,[s*.096,1.39,.189],[.018,.007,.016],7);
  }
}
