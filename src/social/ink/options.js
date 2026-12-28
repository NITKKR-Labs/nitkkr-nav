import {TorusGeometry} from 'three';
import {surface,circle,skin,smooth,stroke,bell} from './lines.js';
const {sin,cos,abs,PI}=Math;

// Small pieces share the same drawing coordinates as the face and hair.
export function options(b,J,P){
  const h=J.Head,head=skin(h);
  const lock=(part,points,n,steps,other={})=>b.append(
    stroke(points,{joint:h,n,steps,depth:.91,accent:.58,...other}),part,h);
  const sway=(x,y,z)=>{
    const f=1-smooth(y,1485,1694);
    return [[h,J.neck_01,J.spine_03,0],[1-f,f*.19,f*.81,0]];
  };
  const dome=(part,r,d,level,top,profile)=>{
    b.append(surface(16,6,(u,j)=>{
      const a=circle*u,c=cos(a),f=.997-j*.198;
      const v=profile(c,sin(a))*f;
      return [r*sin(a)*sin(v),level+top*cos(v),-11+d*c*sin(v),head,[sin(a),f,c]];
    },true),part,h);
  };
  dome(P.CAP,139,156,1753,149,c=>1.55-.204*c);
  b.append(surface(16,4,(u,j)=>{
    const a=(u*2-1)*1.372,c=cos(a),v=[0,.62,1,1][j];
    return [(120+7*v)*sin(a),1767+13*c-v*(11+8*(1-c*c))-(j===3?6:0),
      -12+(141+88*v)*c,head,[u,v,1]];
  },false,true),P.BRIM,h);
  b.oval(P.CAP,h,[0,1.904,-.011],[.014,.008,.014],7);
  dome(P.TURBAN,153,165,1771,156,(c,s)=>1.92-.435*c-.12*abs(s));
  b.oval(P.TURBAN,h,[.0,1.915,.035],[.073,.055,.075],9);
  const knot=[[0,1857,-61,12],[3,1901,-104,62],[8,1914,-113,68],[22,1891,-77,31],[5,1886,-85,2]];
  lock(P.BUN,knot,10,10,{axis:[1,0,0]});
  lock(P.TAIL,[[1,1808,-107,7],[0,1805,-164,58],[-7,1759,-218,69],[-19,1658,-207,63],
    [14,1543,-184,53],[5,1448,-172,25],[-42,1434,-195,1]],9,18,{weight:sway});
  lock(P.TAIL,[[18,1799,-167,6],[44,1731,-203,37],[47,1631,-189,31],
    [71,1535,-175,19],[48,1483,-186,.13]],6,12,{weight:sway});
  b.oval(P.TIE,h,[0,1.804,-.151],[.065,.057,.02],8);
  dome(P.CURLS,137,154,1747,150,c=>1.741-.48*c);
  for(let j=0;j<15;j++){
    const a=circle*j/15,c=cos(a),s=sin(a),f=1+sin(4*a)*.19;
    const v=1.41-.385*c+.071*sin(3*a);
    b.oval(P.CURLS,h,[s*.116*sin(v),1.746+.145*cos(v),c*.136*sin(v)-.009],
      [f*.04,.039,f*.044],7);
  }
  for(const s of [-1,1]){
    const braid=[];
    for(let i=0;i<=9;i++)braid.push([s*(76+41*bell(i-5,2.5)+5*cos(i*PI)),1725-i*33,
      -96-94*smooth(i,1,7),[18,31,32,27,26,24,21,18,14,.5][i]]);
    lock(P.BRAID,braid,7,19,{weight:sway,depth:1.27});
    const lens=new TorusGeometry(.036,.00365,8,28);
    lens.scale(1.121,.865,1).rotateY(s*.205).translate(.049*s,1.711,.122);
    b.append(lens,P.GLASSES,h);
    b.bar(P.GLASSES,h,[s*.088,1.718,.112],[s*.111,1.711,.01],.004,.0033,5);
    b.oval(P.LENS,h,[s*.045,1.708,.102],[.041,.032,.021],9);
    b.bar(P.STRAP,h,[s*.073,1.71,.103],[s*.122,1.726,-.041],.012,.01,6);
  }
  b.bar(P.GLASSES,h,[-.014,1.719,.129],[.014,1.719,.129],.0034,.0034,6);
  dome(P.SWIMCAP,125,142,1741,149,c=>1.68-.463*c);
  b.bar(P.STRAP,h,[-.014,1.71,.117],[.014,1.71,.117],.009,.009,5);

  const panels=[[369,292,251],[378,294,251],[454,288,234],[562,276,213],[655,267,198],[744,257,184],[846,234,164],
    [937,211,157],[1025,184,148],[1074,162,119]];
  b.append(surface(48,panels.length,(u,j)=>{
    const a=circle*u,s=sin(a),c=cos(a),[y,r,d]=panels[j];
    const ridge=cos(12*a)+.69*sin(12*a),fall=1-smooth(y,389,1047);
    // Draw the waistband inside the shirt. Below its hem the fabric
    // opens back out to the original pleats.
    const tuck=smooth(y,836,956);
    const x=s*(r+12*fall*ridge-17*tuck),z=-19+c*(d+11*fall*ridge-25*tuck);
    // The waistband follows the pelvis. Below the knees the rear panel
    // also follows the calf as the heel lifts during a running stride.
    const side=smooth(s,-.52,.52),wrap=1-smooth(y,562,1000);
    const shin=(1-smooth(y,354,562))*(.29+.49*smooth(-c,-.75,.67));
    const weights=y<562?
      [[J.thigh_l,J.thigh_r,J.calf_l,J.calf_r],[(1-shin)*side,(1-shin)*(1-side),shin*side,shin*(1-side)]]:
      [[J.pelvis,J.thigh_l,J.thigh_r,0],[1-wrap,wrap*side,wrap*(1-side),0]];
    return [x,y+fall*7*cos(5*a),z,weights,[s,c,ridge]];
  },true),P.PLEAT,J.pelvis);
}
