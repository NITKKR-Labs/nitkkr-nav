// Keep the large colour regions and precise anchors when a student
// occupies only a few dozen pixels. Each ring has a particular job.
import {surface,circle,skin,smooth} from './lines.js';
import {armSkin} from '../arm-frames.js';
import {trunk} from './top.js';

export function atDistance(b,J,P){
  const head=skin(J.Head);
  function lathe(part,n,rows,weight){
    b.append(surface(n,rows.length,(u,j)=>{
      const [y,r,d,z=0,x=0]=rows[j],a=u*circle;
      return [x+r*Math.sin(a),y,z+d*Math.cos(a),weight(x,y,j)];
    },true),part,0);
  }
  lathe(P.EYE,10,[[1594,24,28,62],[1637,77,94,10],[1694,106,116,-9],
    [1740,109,121,-10],[1818,85,93,-10],[1855,29,32,-8]],()=>head);
  lathe(P.SKIN,6,[[1508,66,68,-18],[1591,44,49,-22],[1650,47,52,-19]],
    (_,y)=>skin(J.neck_01,J.Head,smooth(y,1580,1650)));
  b.append(surface(10,5,(u,j)=>{
    const a=u*circle,c=Math.cos(a),f=1-j*.247;
    const v=f*(1.116+.721*(1-smooth(c,.19,.86))+.51*smooth(-c,.0,.91));
    return [136*Math.sin(v)*Math.sin(a),1740+149*Math.cos(v),-13+155*Math.sin(v)*c,head,[0,0,-1]];
  },true),P.HAIR,J.Head);
  lathe(P.WAVE,6,[[1301,29,11,-159],[1403,184,43,-163],[1569,159,67,-91],[1728,113,56,-88]],
    (_,y)=>skin(J.spine_03,J.Head,smooth(y,1517,1710)));
  lathe(P.CAP,6,[[1773,133,168,14],[1833,126,144,-4],[1893,21,30,-15]],()=>head);
  lathe(P.TURBAN,6,[[1753,122,134,-11],[1827,144,155,-14],[1913,57,61,7]],()=>head);
  lathe(P.TAIL,5,[[1430,28,16,-161],[1618,67,58,-147],[1752,38,57,-121]],()=>head);
  lathe(P.UNIFORM,9,[[956,214,165,-19],[1108,193,146,-28],[1367,209,164,-14],
    [1503,218,143,-32],[1553,152,113,-28],[1569,53,75,-20]],(x,y)=>trunk(J,x,y));
  lathe(P.PLEAT,8,[[373,293,252,-22],[875,239,173,-18],[1062,165,136,-26]],
    (_,y)=>skin(J.pelvis,J.spine_01,smooth(y,990,1124)));
  for(const s of [-1,1]){
    const end=s>0?'_l':'_r',foot=J['foot'+end],calf=J['calf'+end],thigh=J['thigh'+end];
    function reach(part,rows){
      b.append(surface(6,rows.length,(u,j)=>{
        const a=circle*u,[x,r,d=r]=rows[j];
        return [s*x,1509+r*Math.sin(a),-75+d*Math.cos(a),armSkin(J,s,x),[0,0,x]];
      },s<0),part,0);
    }
    reach(P.SLEEVE,[[118,57],[202,96],[384,98]]);
    reach(P.SKIN,[[281,48],[441,37],[516,39],[721,23,27],[790,21,46],[899,11,28],[912,1,2]]);
    reach(P.LONG,[[362,81],[516,67],[632,42]]);
    lathe(P.TROUSER,7,[[99,91,98,-18,s*115],[155,99,105,-17,s*115],[471,94,112,-4,s*115],
      [554,103,113,0,s*114],[796,110,134,-13,s*108],[925,122,166,-32,s*97],
      [1066,100,113,-24,s*85]],(_,y)=>y<415?skin(foot,calf,smooth(y,67,209)):
        y<713?skin(calf,thigh,smooth(y,455,643)):skin(thigh,J.pelvis,smooth(y,783,1007)));
    lathe(P.SHOE,7,[[4,69,157,42,s*115],[49,76,159,44,s*115],[118,62,96,-2,s*115]],()=>skin(foot));
  }
}
