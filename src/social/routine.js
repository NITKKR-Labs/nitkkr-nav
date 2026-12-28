// A continuous floor phrase in stage coordinates. One point is a wrist,
// not the end of the fingers. +x is the performer's left and +z is downstage.
// Hands use shoulder-relative centimetres, feet use fixed marks on the floor.
import {Vector3,Matrix4,Quaternion,MathUtils} from 'three';
import {compactFit} from './ensembles.js';
import {clothing} from './appearance.js';
import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';

const {sin,cos,PI,abs}=Math;
const floor=COURTS.basketball;
// Face the south hoop from midcourt. Screen-right is negative court X.
const stage=fieldPoint(floor,-1.83,7.41);
const facing=PI-.182-floor.yaw*PI/180;
const height=compactFit.scale;
export const period=40;

// Outward, height, forward. The last three values describe a relaxed
// finger direction, followed by elbow lift and a turn of the palm.
const hands={
  free:[26,-44,11, .06,-1,.18, -.55,-.13],
  hem:[12,-31,18, -.55,-.86,.02, .01,-.42],
  hip:[19,-29,6, -.16,-1,.14, .12,-.27],
  centre:[10,-27,20, -.64,-.75,.01, -.11,-.55],
  lap:[15,-39,22, -.1,-1,-.08, -.28,-.14],
  away:[38,-36,-9, .65,-.77,.05, -.17,-.33],
  trail:[29,-29,-26, .16,-.89,-.5, -.73,-.3],
  wing:[66,4,10, .97,.11,.15, -.38,.49],
  breeze:[55,-20,17, .88,-.43,.15, -.52,.32],
  fly:[57,31,12, .84,.51,.13, -.08,.28],
  reach:[51,46,12, .61,.78,.03, -.12,.1],
  point:[26,57,5, .14,1,-.05, -.18,.37],
  overhead:[4,54,13, -.55,.82,-.1, .4,.28],
  crest:[-15,41,25, -.83,.4,.26, .91,.19],
  crown:[9,34,1, -.92,.14,.29, .83,-.35],
  hair:[13,23,7, -.37,.91,-.09, .81,.37],
  ear:[18,21,15, .21,1,.08, .49,.91],
  cheek:[13,17,17, -.42,.88,-.14, -.48,.47],
  salute:[10,28,19, -.99,.09,-.14, .62,.46],
  beckon:[34,14,31, -.11,.81,.57, -.82,1.38],
  pop:[46,12,17, .02,1,.16, -.79,1.17],
  throw:[21,9,47, .19,-.18,1, -.52,.77],
  invite:[7,-9,44, -.12,-.51,.82, -.82,1.94],
  meet:[3,7,46, -.14,-.08,1, -.51,.21],
  cross:[-3,1,27, -.91,.22,-.11, -.73,-.57],
  hug:[-3,11,32, -.91,.24,-.26, -.71,-.51],
  shoulder:[-3,11,27, -.97,.21,-.31, -.38,-.59],
  heart:[16,0,20, -.87,.37,-.17, -.28,-.56],
  clasp:[6,6,23, -.74,.71,.04, -.61,-.29],
  roll:[4,-11,23, -.81,.52,-.17, -.37,-.58],
  pump:[18,9,17, -.82,.51,-.06, .69,-.44],
  fold:[5,18,19, -.35,.89,-.06, .13,.12],
  wrist:[-15,29,31, -.46,.91,.04, .16,.31],
  high:[27,36,16, -.44,.91,-.14, .74,.11],
  rise:[7,47,25, .12,.82,.51, .09,.2],
  follow:[-9,2,29, -.41,.86,.11, -.45,.12],
  down:[-7,-19,26, -.32,-.93,.32, -.42,.41],
  drop:[20,-3,45, .17,-.24,.97, -.58,.09],
};

// Forearm rotation, in degrees about the local X axis. Palm direction
// has its own curve so a hand crossing the body never spins by 180°
// when the fingers pass through a vertical direction.
const rollAt={
  free:-41, hem:3, hip:-63, centre:-24, lap:6, away:-36, trail:-27,
  wing:-72, breeze:-51, fly:-87, reach:-94, point:-97, overhead:-92,
  crest:-86, crown:-78, hair:-61, ear:-62, cheek:-41, salute:-24,
  beckon:-43, pop:-35, throw:-89, invite:-17, meet:-67, cross:-44,
  hug:-76, shoulder:-58, heart:-50, clasp:-52, roll:9, pump:-67,
  fold:-48, wrist:-57, high:-86, rise:-87, follow:25, down:-92, drop:-68,
};
const frames=[];
const turn=(angle,base)=>angle+360*Math.round((base-angle)/360);
const foot=(x,z,lift=0,yaw=0,pitch=0)=>[x,z,lift,yaw,pitch];
const R=foot(-13,0,0,-9),L=foot(13,2,0,9);
const WR=foot(-33,-3,0,-16),WL=foot(34,1,0,16);
// Pivot about the ball of the left foot. These are the bind distances
// from the ankle in centimetres. As the heel comes up the ankle follows
// a circle, leaving the point of support fixed throughout the turn.
function pivotLeft(a,j){
  const yaw=a[j+3]*PI/180,tilt=a[j+4]*PI/180;
  const forward=13.267*cos(tilt)-6.623*sin(tilt);
  a[j]=18+13.267-forward*sin(yaw)-.289*cos(yaw);
  a[j+1]=-14-.289-forward*cos(yaw)+.289*sin(yaw);
  a[j+2]=0;
  return a;
}
// time, wrists, right and left ankle, centre x/z, pelvis height,
// heading, fold, side bend, chest twist, head turn, nod, head roll.
function key(t,r,l,rf,lf,x=0,z=0,h=94,yaw=0,dip=0,roll=0,twist=0,look=0,nod=0,tilt=0){
  const last=frames.at(-1)?.v;
  const v=[x,z,h,turn(yaw,last?.[3]??yaw),dip,roll,twist,look,nod,tilt,...rf,...lf,
    ...hands[r],...hands[l],rollAt[l],rollAt[r]];
  for(const i of [13,18])v[i]=turn(v[i],last?.[i]??v[3]);
  // Leave room for the other hand during a two-hand shape.
  if(l===r){v[21]-=1.8;v[29]+=1.6;v[30]+=2.4;}
  frames.push({t,v});
}

// The downbeat follows a turn, with the weight already on the right foot.
key(0,'hair','crown',R,foot(16,-28,24,-12,52),-8,-6,82,-26,81,13,-19,-21,18,14);
key(.28,'crown','hair',R,foot(14,-19,9,-8,27),-7,-7,80,-20,73,5,-16,-12,25,2);
key(.49,'crown','crown',R,L,-3,-6,87,-8,39,-11,0,7,28,-20);
key(.81,'wing','fly',R,foot(23,2,8,16,24),-4,0,97,3,-12,-12,9,0,-24,3);
key(1.16,'away','breeze',R,WL,-5,0,90,7,1,9,-22,-13,-1,-12);
key(1.44,'free','hip',R,WL,12,-1,89,0,5,-9,11,7,4,-9);
key(1.64,'breeze','away',foot(-24,8,12,-12,7),WL,21,-4,94,-5,-3,-8,16,-8,-5,4);
const cross=foot(21,18,0,25);
key(1.92,'hem','away',cross,WL,21,8,91,14,7,13,-25,-8,9,10);
key(2.15,'hip','hip',cross,foot(11,-4,0,12),14,6,95,9,0,3,-12,-12,-3,7);
key(2.33,'pump','pump',foot(-12,10,6,-21,19),foot(27,1,6,25,19),7,5,99,-1,4,-4,1,2,-3,3);
key(2.52,'hip','hip',foot(-21,6,0,-26),foot(32,1,0,25),6,4,81,0,9,1,3,8,6,-4);
key(2.73,'hem','hem',foot(3,11,4,8,13),foot(15,-4,4,-4,14),7,3,99,4,1,5,-7,0,3,5);
key(2.93,'hip','hip',foot(8,14),foot(3,-5),6,4,91,5,4,9,-11,-3,0,-9);
key(3.13,'pump','pump',foot(-8,6,7,-8,15),foot(19,-2,7,14,12),6,4,99,-3,-3,-6,14,7,-9,4);
key(3.39,'roll','down',WR,WL,0,-4,82,-9,14,-12,12,6,12,-11);
key(3.66,'high','wrist',WR,WL,-10,-3,79,-8,7,14,-15,-9,-4,4);
key(3.98,'point','hem',WR,WL,-13,1,87,-9,-4,8,13,2,-7,-10);
key(4.24,'cross','overhead',foot(-16,1,7,0,16),WL,5,2,92,5,6,-7,-8,15,-4,-12);
key(4.54,'point','follow',R,L,0,1,96,5,1,4,-6,-2,0,7);
key(4.85,'point','cross',foot(1,13,0,21),L,5,9,91,13,4,0,-18,-1,5,-6);
key(5.14,'reach','invite',foot(1,13,0,21),foot(15,27,6,4,17),4,14,94,0,2,5,8,0,0,3);
key(5.44,'throw','meet',foot(1,13,0,21),foot(12,32),9,24,91,-6,8,-4,4,-4,5,-3);
key(5.68,'meet','meet',foot(-3,19,8,-3,23),foot(12,32),9,29,95,-4,2,4,4,0,0,0);
key(5.93,'pump','heart',foot(-7,47,35,-10,39),foot(12,32),10,31,95,-4,-6,12,-5,6,-7,9);
key(6.22,'salute','away',foot(-8,52,10,3,-10),foot(12,32),4,33,89,9,4,-2,-9,1,5,4);
const step=foot(-11,46,0,-4),next=foot(13,43,0,9);
key(6.49,'salute','hip',step,foot(12,32),-3,39,92,8,-2,4,-14,-3,6,1);
key(6.79,'lap','lap',step,next,1,39,90,0,15,0,0,0,7,3);
key(7.05,'drop','drop',step,next,0,29,81,1,74,3,-2,0,24,3);
key(7.27,'drop','drop',step,next,0,29,79,-4,84,5,-5,-5,20,0);
key(7.53,'hem','hem',foot(-23,31,7,-11,19),foot(21,29,7,12,18),1,24,99,0,-9,-7,5,9,-24,-8);
const wideR=foot(-31,22,0,-12),wideL=foot(33,19,0,14);
key(7.83,'centre','centre',wideR,wideL,4,21,86,0,3,-6,16,11,-10,12);
key(8.08,'centre','centre',wideR,wideL,12,14,82,-6,7,-12,7,1,3,-13);
key(8.36,'centre','centre',wideR,wideL,4,18,91,-7,-4,-6,-3,9,-6,-7);
key(8.67,'centre','centre',wideR,wideL,-10,19,84,9,4,9,-18,-18,2,6);
key(8.99,'hem','centre',wideR,wideL,-3,13,87,1,5,4,5,-3,8,11);
key(9.31,'centre','centre',wideR,wideL,10,19,82,-4,0,-12,15,4,2,-7);
key(9.57,'roll','roll',wideR,wideL,2,22,90,-8,3,-5,4,-4,-4,0);
key(9.83,'high','wrist',wideR,wideL,-12,20,83,-10,5,12,-12,-12,4,9);
key(10.12,'rise','rise',wideR,wideL,0,18,89,2,-8,0,2,7,-14,2);
key(10.39,'wrist','high',wideR,wideL,13,16,83,13,2,-17,12,19,2,-8);
key(10.64,'down','hem',wideR,wideL,6,9,82,21,19,-10,-4,5,11,9);
key(10.94,'fly','away',foot(-7,7,10,23,26),wideL,21,12,90,31,7,10,-29,-9,-6,10);

// The second pass is slightly looser. The heel lift and the round turn
// stay on the same counts while the shoulders counter the stepping foot.
function phrase(offset,again){
  const k=(t,r,l,rf,lf,x,z,h,yaw,dip,roll,twist,look,nod,tilt)=>{
    key(t+offset,r,l,rf,lf,x,z,h,yaw,dip,roll,twist,look,nod,tilt);
  };
  const left=foot(26,0,0,19),right=foot(-30,2,0,-18);
  k(11.22,'breeze','fly',foot(12,20,0,26),left,19,9,92,31,4,-11,-17,14,2,-6);
  k(11.52,'reach','breeze',foot(12,20,0,26),foot(33,0,11,31,23),16,13,93,33,-2,8,-26,-16,-4,4);
  k(11.81,'wing','away',foot(-5,14,5,-9,13),left,13,6,89,6,7,-11,-14,-10,3,6);
  const take=foot(-16,1,0,-8);
  k(12.05,'pump','heart',take,foot(14,22,27,5,36),-8,3,95,-11,0,6,-17,-13,0,5);
  k(12.21,'high','pump',foot(-23,2,7,-12,20),foot(22,15,18,12,31),-7,4,101,-7,-5,8,-4,4,-11,5);
  k(12.42,'reach','heart',right,WL,-5,3,82,1,-6,10,-7,-12,-13,7);
  k(12.65,'reach','heart',right,WL,-12,4,87,4,-7,11,-11,-14,-9,9);
  k(12.94,'shoulder','free',right,WL,-16,0,85,15,7,-4,17,12,8,-7);
  k(13.23,'heart','trail',right,foot(5,-34,35,-23,65),-24,-3,95,-16,6,12,-17,-31,-5,17);
  k(13.51,'hem','hem',right,foot(19,-9,5,18,21),-8,-5,88,-6,9,-7,15,5,2,-9);
  k(13.82,'centre','centre',right,WL,11,-4,79,1,14,-10,8,14,5,-14);
  k(14.05,'centre','centre',right,WL,0,1,90,0,-9,7,-5,-9,-13,13);
  k(14.32,'hem','centre',right,WL,-10,-4,83,2,6,11,-14,-12,8,-8);
  k(14.57,'breeze','away',foot(-12,-6,7,38,27),WL,15,2,86,44,7,3,-8,-36,-4,8);
  const back=foot(-5,8,0,73),pivot=foot(18,-14,0,90);
  k(14.84,'throw','trail',back,pivot,6,-4,87,73,3,-7,-38,-32,-7,-7);
  k(15.09,'throw','hip',back,pivot,8,-3,81,80,9,1,-39,-36,7,3);
  k(15.35,'away','trail',back,pivot,3,-4,92,80,-5,4,3,-45,-8,4);
  k(15.58,'trail','away',foot(-5,8,4,83,22),pivot,0,-5,88,84,9,6,13,-34,5,-4);
  k(15.82,'breeze','trail',back,pivot,7,-5,81,76,13,-6,-17,-38,5,8);
  k(16.05,'trail','hem',back,pivot,9,-5,91,89,-6,-4,8,-23,-4,-5);
  const spinning=(...args)=>{k(...args);frames.at(-1).pivot=true;};
  spinning(16.29,'pump','away',foot(0,9,12,123,24),pivot,14,-9,91,120,9,10,20,44,4,5);
  spinning(16.51,'heart','hip',foot(33,18,39,169,65),foot(18,-14,2,175,13),17,-11,95,185,6,-9,21,36,-3,-7);
  spinning(16.69,'heart','heart',foot(39,-32,24,-75,43),foot(18,-14,3,-77,15),17,-13,96,284,3,4,21,36,3,3);
  k(16.93,'heart','heart',WR,pivotLeft(foot(18,-14,0,6),0),3,-6,84,2,5,7,-12,-4,6,4);
  k(17.14,'heart','heart',WR,left,-9,-2,84,0,7,12,-18,-6,9,3);
  k(17.44,'heart','heart',WR,left,-5,3,91,-5,-14,7,0,3,-9,9);
  k(17.73,'heart','heart',WR,left,11,2,85,6,-4,-13,18,7,4,-14);
  k(17.99,'roll','roll',WR,left,6,-3,81,2,15,-8,15,8,5,-6);
  k(18.28,'breeze','breeze',WR,left,0,-2,92,0,-4,7,-5,-10,-8,4);
  const out=foot(43,6,0,16),together=foot(19,4,0,9);
  k(18.53,'shoulder','away',WR,out,9,3,82,21,4,-11,9,11,-2,-8);
  k(18.82,'cross','breeze',foot(-2,9,7,11,18),out,27,5,91,17,-5,-8,-7,-18,1,-11);
  k(19.08,'free','away',together,out,29,4,87,2,7,4,-18,-17,6,1);
  k(19.36,'away','shoulder',foot(-11,3,6,-19,23),out,20,-2,91,-13,-1,12,-12,-6,-7,11);
  k(19.7,'breeze','cross',right,out,-3,0,78,-19,9,8,-9,-18,6,5);
  k(19.94,'away','free',right,foot(9,4,6,-3,26),-17,0,91,-13,-4,9,7,7,-5,8);
  k(20.22,'hem','breeze',right,foot(-2,2),-13,2,87,3,7,-7,11,-3,4,-6);
  k(20.47,'pop','pop',foot(-22,9,10,-21,26),foot(4,2),-2,2,90,-5,2,4,-9,5,-1,-3);
  k(20.74,'beckon','beckon',foot(-13,29,41,-17,51),foot(4,2),3,3,97,0,-9,9,-15,-5,-5,11);
  k(20.96,'invite','invite',foot(-17,16,12,-13,16),foot(5,3,6,11,21),1,5,101,-7,3,5,14,7,3,3);
  k(21.18,'heart','heart',R,L,-2,3,85,-2,10,13,-13,-13,6,12);
  k(21.5,'heart','heart',R,L,2,2,95,1,-13,2,4,9,-10,8);
  k(21.78,'heart','heart',R,L,5,2,89,3,-3,-12,16,7,4,-14);
  k(22.06,'roll','roll',R,L,0,-2,84,3,9,-3,-5,-4,5,-7);
  k(22.38,'ear','pop',R,foot(28,6,0,21),11,4,88,5,-3,-14,8,4,3,-11);
  k(22.66,'ear','ear',R,foot(28,6,0,21),14,2,90,-3,8,-6,-8,8,-5,-4);
  k(22.91,'pop','ear',foot(-19,3,0,-13),left,2,-6,84,-5,4,13,-7,-11,4,12);
  if(!again){
    k(23.21,'ear','pop',R,left,3,3,90,4,-2,-12,18,6,-7,-12);
    k(23.44,'clasp','clasp',R,left,9,1,86,7,7,-3,6,2,8,-4);
  }
}
phrase(0,false);
phrase(12.4,true);

key(35.54,'ear','ear',R,L,3,6,90,-8,-2,-12,16,-3,-6,-11);
key(35.83,'down','breeze',R,foot(21,24,0,16),7,15,85,8,15,-9,-6,6,9,-10);
key(36.1,'hug','cross',R,foot(21,24,0,16),13,22,91,2,5,8,-9,-7,-4,12);
key(36.43,'breeze','away',foot(-11,48,21,-9,-9),foot(21,24,0,16),10,24,95,-5,-4,7,13,8,-2,-6);
key(36.73,'wing','breeze',foot(-17,40,0,-7),foot(21,24,0,16),-4,28,88,0,3,12,-10,-7,6,11);
key(37.05,'fly','wing',foot(-17,40,0,-7),foot(14,47,8,16,11),-4,37,95,-9,-5,4,1,-8,-9,3);
key(37.29,'wing','fly',foot(-17,40,0,-7),foot(18,47,0,4),7,42,88,4,4,-13,17,5,6,-9);
key(37.54,'cross','hug',foot(-6,31,0,23),foot(18,47,0,4),7,36,94,17,3,7,22,10,4,5);
key(37.77,'hip','hug',foot(13,34,9,108,18),foot(11,22,0,76),8,25,93,92,8,3,19,47,4,1);
key(37.98,'heart','hip',foot(27,18,0,171),foot(-3,11,6,159,21),10,14,89,187,6,-7,6,21,4,-5);
key(38.2,'hem','away',foot(18,4,6,-95,17),foot(-9,19,0,-77),4,6,91,281,2,6,24,42,4,3);
key(38.44,'breeze','free',foot(-19,0,0,-9),foot(13,15,0,11),-4,7,88,-5,-3,13,-9,-12,-6,4);
key(38.73,'free','hip',R,foot(13,15,0,11),-5,8,95,-2,-6,6,9,6,-5,8);
key(39.03,'hem','free',R,L,4,0,91,7,2,-8,11,9,1,-4);
key(39.38,'away','away',R,L,2,-2,94,-6,-9,5,-11,-4,-12,9);
key(39.68,'hair','ear',R,foot(14,-6,8,-7,24),-6,-3,91,-11,23,9,-12,-21,7,7);
// Wind the final spin into the next cycle rather than snapping back.
const first=frames[0],last=frames.at(-1);
const closing=first.v.slice();
for(const i of [3,13,18])closing[i]=turn(closing[i],last.v[i]);
frames.push({t:period,v:closing});

function tangent(k,i){
  const prev=k===0?frames.length-2:k-1;
  const next=k===frames.length-1?1:k+1;
  const frame=frames[k];
  const winding=closing[i]-first.v[i];
  const wrapPrev=prev>k,wrapNext=next<k;
  const before=(frame.v[i]-frames[prev].v[i]+(wrapPrev?winding:0))/(frame.t-frames[prev].t+(wrapPrev?period:0));
  const after=(frames[next].v[i]-frame.v[i]+(wrapNext?winding:0))/(frames[next].t-frame.t+(wrapNext?period:0));
  // A held ankle is a constant segment. Do not let neighbouring kicks
  // pull it sideways, and never overshoot the apex of a hop.
  return before*after<=0?0:2*before*after/(before+after);
}
// Blend complete hand orientations. Interpolating just the finger
// directions through opposing vectors could snap the wrist by half a turn.
function wrist(v,j,s){
  const x=new Vector3(v[j+3],s*v[j+4],s*v[j+5]).normalize();
  const back=v[j+7]<0&&v[j]<19;
  const y=new Vector3(.82*s,.24,back?1:-.52);
  const z=new Vector3().crossVectors(x,y).normalize();
  y.crossVectors(z,x).normalize();
  const level=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
  return level.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),s*v[j+7]*.51));
}
for(let k=0;k<frames.length;k++){
  const f=frames[k];
  f.slope=f.v.map((_,i)=>tangent(k,i));
  f.hands=[wrist(f.v,28,1),wrist(f.v,20,-1)];
}

const smooth=MathUtils.smoothstep;

// A pair of flat marks are two contacts, not a request to slide the
// shoe from one to the other. Draw the short transfer between them
// once. On a double step the two windows meet at double support.
function stepWindow(a,b,j,other){
  const distance=Math.hypot(b[j]-a[j],b[j+1]-a[j+1]);
  const angle=abs(b[j+3]-a[j+3]);
  if(distance<.01&&angle<.01)return;
  const flat=!a[j+2]&&!b[j+2];
  const partner=!a[other+2]&&!b[other+2]&&
    (a[other]!==b[other]||a[other+1]!==b[other+1]||a[other+3]!==b[other+3]);
  if(!flat&&!partner&&a[j+2]&&b[j+2])return;
  const first=flat?partner?j===10:!a[other+2]:!!a[j+2];
  const crossing=a[j+2]&&!b[j+2]&&!a[other+2]&&b[other+2]||
    !a[j+2]&&b[j+2]&&a[other+2]&&!b[other+2];
  const split=partner||(flat&&(a[other+2]||b[other+2]))||crossing;
  const leaving=!a[j+2]&&!a[other+2]&&b[j+2]&&b[other+2];
  const landing=a[j+2]&&a[other+2]&&!b[j+2]&&!b[other+2];
  return {j,flat,from:split&&!first?.42:leaving?.174:0,to:split&&first?.58:landing?.826:1,
    rise:Math.min(8,3.2+.097*distance+.024*angle)};
}
for(let k=0;k<frames.length-1;k++){
  const a=frames[k],b=frames[k+1];
  a.steps=[stepWindow(a.v,b.v,10,15),stepWindow(a.v,b.v,15,10)].filter(Boolean);
}
function transfers(a,b,t,out){
  for(const {j,from,to,flat,rise} of a.steps){
    const u=MathUtils.clamp((t-from)/(to-from),0,1);
    // Unload the shoe before it travels sideways and finish the reach
    // before landing. An already airborne end keeps its incoming velocity.
    const start=a.v[j+2]?0:.092,end=b.v[j+2]?1:.908;
    for(let i=j;i<j+5;i++){
      const horizontal=i===j||i===j+1||i===j+3;
      const v=horizontal?MathUtils.clamp((u-start)/(end-start),0,1):u;
      const dt=(b.t-a.t)*(to-from)*(horizontal?end-start:1);
      const arrive=start?0:a.slope[i]*v*(1-v)*(1-v);
      const leave=end===1?b.slope[i]*v*v*(v-1):0;
      out[i]=a.v[i]+(b.v[i]-a.v[i])*v*v*(3-2*v)+dt*(arrive+leave);
    }
    const lift=16*u*u*(1-u)*(1-u);
    out[j+2]+=(flat?rise:2.8)*lift;
    if(flat)out[j+4]=lift*(11-15*u);
  }
}
// The lower the stance, the further the seat travels behind the heels.
// Tilt the trunk into the step so that balance still falls between the
// feet. Both ankle marks remain in floor space.
function balance(p){
  const heading=p[3]*PI/180,tx=cos(heading),tz=-sin(heading);
  const width=abs((p[15]-p[10])*tx+(p[16]-p[11])*tz);
  const split=smooth(width,26,59);
  // A narrow crouch in profile also needs to counter the travel of
  // the knees. A high knee or a step already has its own balance pose.
  const both=1-smooth(Math.max(p[12],p[17]),1,12);
  const depth=1-smooth(p[2],73,96);
  const squat=split*depth*(1-smooth(abs(p[4]),19,53));
  const sink=both*(1-smooth(p[2],80,95))*(1-smooth(abs(p[4]),10,35));
  const bias=((2*p[0]-p[10]-p[15])*tx+(2*p[1]-p[11]-p[16])*tz)/Math.max(width,26);
  const loaded=Math.max(-1,Math.min(1,bias*1.437));
  const one=smooth(p[12],3,22)-smooth(p[17],3,22);
  const transfer=5.1*loaded*squat+2.4*one;
  const behind=14.5*squat+8.6*sink+1.24*abs(one);
  p[0]+=transfer*tx+behind*tz;
  p[1]+=transfer*tz-behind*tx;
  p[4]+=17.9*squat+13.2*sink+1.7*abs(one);
  p[5]+=4.25*loaded*squat+1.1*one;
  p[6]-=3.2*loaded*squat;
  p[8]-=13.46*squat+9.15*sink;
  p[9]-=2.64*loaded*squat;
}
export function samplePhrase(time,out,hands){
  let low=0,high=frames.length-1;
  while(high-low>1){
    const m=(low+high)>>1;
    if(frames[m].t<=time)low=m;else high=m;
  }
  const a=frames[low],b=frames[high],dt=b.t-a.t;
  const t=(time-a.t)/dt,w=t*t*(3-2*t);
  if(hands)for(let i=0;i<2;i++)hands[i].slerpQuaternions(a.hands[i],b.hands[i],w*.73+t*.27);
  const enter=t*(1-t)*(1-t)*dt,leave=t*t*(t-1)*dt;
  for(let i=0;i<out.length;i++)out[i]=a.v[i]+(b.v[i]-a.v[i])*w+enter*a.slope[i]+leave*b.slope[i];
  transfers(a,b,t,out);
  if(a.pivot)pivotLeft(out,15);
  balance(out);
  return !!a.pivot;
}

export function performer(){
  const style=clothing({skin:5,body:1,hair:7,shirt:0,pants:0,bottom:5,glasses:false,pack:false});
  return {x:stage.x,z:stage.z,y:floor.surfaceY,yaw:facing,speed:0,ground:true,style:.137,
    look:{...style,...compactFit},
    routine:{pose:new Float64Array(first.v.length),lag:new Float64Array(first.v.length),
      hands:[new Quaternion(),new Quaternion()],flow:[0,0,0],time:0},color:'#82accc',phase:0};
}
export function sampleRoutine(actor,seconds){
  const {routine:r}=actor,t=(seconds%period+period)%period;
  r.pivot=samplePhrase(t,r.pose,r.hands);
  samplePhrase((t+period-.168)%period,r.lag);
  const [x,z,,yaw,fold,lean,twist]=r.pose;
  const rotation=((yaw+twist-r.lag[3]-r.lag[6]+1980)%360-180)*PI/180;
  const whip=(fold-r.lag[4])/78;
  r.flow[0]=.29*sin(rotation*.86)+.122*(lean-r.lag[5])/29;
  r.flow[1]=Math.min(1,Math.max(0,(fold+.33*(r.lag[4]-fold)-20)/54));
  r.flow[2]=Math.max(-.23,Math.min(.32,-.23*whip));
  // Stage translation must use the same scale as the instanced skeleton,
  // otherwise a locked ankle follows the hips as the weight shifts.
  const sideways=x*compactFit.width;
  actor.x=stage.x+.01*height*(sideways*cos(facing)+z*sin(facing));
  actor.z=stage.z+.01*height*(z*cos(facing)-sideways*sin(facing));
  actor.phase=t/period;
  r.time=t;
  return actor;
}
