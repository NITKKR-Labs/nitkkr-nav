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
  low:[28,-54,6, .14,-1,-.07, -.41,-.06],
  behind:[31,-49,-24, .28,-.79,-.57, -.44,-.26],
  swing:[23,-49,-24, .26,-.79,-.57, -.44,-.26],
  gather:[8,-32,17, -.34,-.94,.12, .02,-.38],
  pocket:[24,-20,13, -.3,-.93,.08, .78,-.52],
  palm:[31,24,22, .21,.94,.13, -.16,.52],
  diagonal:[65,44,14, .76,.68,.2, -.36,.72],
  level:[68,-6,7, .98,-.08,.09, -.41,.56],
  overheadGrip:[1,27,44, -.29,.96,.09, .31,.48],
  braceHigh:[9,8,46, -.3,.91,.25, -.53,.11],
  arc:[-3,50,20, .15,.97,.03, .32,.53],
  brace:[1,6,40, -.9,.1,.16, -.09,-.53],
  pass:[-20,8,42, -.93,.13,.15, -.39,-.52],
  show:[32,-34,25, .61,.16,.82, -.9,1.93],
  cup:[25,-20,26, .42,.17,.88, -1.1,1.79],
  chest:[8,-6,22, -.92,.2,-.02, -.82,-.18],
  riseSide:[31,33,23, .09,.97,.2, -.18,.47],
  backhand:[61,6,25, .83,-.12,.76, -.62,-.46],
  signal:[60,13,34, .79,-.04,.95, -.82,-.43],
  elbow:[22,-18,21, .08,-.97,.23, 1.16,.18],
  brow:[14,27,23, -.66,.69,.17, .51,.37],
  free:[31,-51,14, .06,-1,.18, -.55,-.13],
  hem:[12,-31,18, -.55,-.86,.02, .01,-.42],
  hip:[19,-34,6, -.16,-1,.14, .12,-.27],
  lap:[15,-39,22, -.1,-1,-.08, -.28,-.14],
  away:[39,-45,-14, .65,-.77,.05, -.17,-.33],
  trail:[37,-43,-30, .16,-.89,-.5, -.73,-.3],
  breeze:[65,-26,17, .88,-.43,.15, -.52,.32],
  crown:[9,34,1, -.92,.14,.29, .83,-.35],
  ear:[18,21,15, .21,1,.08, .49,.91],
  salute:[10,28,19, -.99,.09,-.14, .62,.46],
  beckon:[34,14,31, -.11,.81,.57, -.82,1.38],
  pop:[46,12,17, .02,1,.16, -.79,1.17],
  invite:[7,-9,44, -.12,-.51,.82, -.82,1.94],
  meet:[3,7,46, -.14,-.08,1, -.51,.21],
  cross:[-3,1,27, -.91,.22,-.11, -.73,-.57],
  hug:[-3,11,32, -.91,.24,-.26, -.71,-.51],
  shoulder:[-3,11,27, -.97,.21,-.31, -.38,-.59],
  heart:[16,0,20, -.87,.37,-.17, -.28,-.56],
  roll:[4,-11,23, -.81,.52,-.17, -.37,-.58],
  pump:[18,9,17, -.82,.51,-.06, .69,-.44],
  fold:[5,18,19, -.35,.89,-.06, .13,.12],
  rise:[7,47,25, .12,.82,.51, .09,.2],
  follow:[-9,2,29, -.41,.86,.11, -.45,.12],
  down:[-7,-19,26, -.32,-.93,.32, -.42,.41],
  drop:[24,17,41, .19,.07,.94, -.58,.09],
  dip:[15,8,33, -.18,.49,.87, -.42,.15],
  scoop:[20,-26,22, .16,.64,.34, -.92,.67],
  draw:[21,-9,19, -.04,.68,.49, -.72,.46],
  pull:[25,-44,19, .47,.19,.51, -.77,1.76],
  lift:[19,17,21, -.32,.71,.45, -.44,.24],
  whirl:[62,15,7, .98,.17,.19, -.11,.56],
  reach:[8,16,44, -.21,.67,.5, -.43,-.21],
};

// Forearm rotation, in degrees about the local X axis. Palm direction
// has its own curve so a hand crossing the body never spins by 180°
// when the fingers pass through a vertical direction.
const rollAt={
  low:-42, behind:-34, swing:-34, gather:-21, pocket:-63, palm:-41, diagonal:-90,
  level:-76, overheadGrip:-47, braceHigh:-39, arc:-78, brace:-41, pass:-51,
  show:-94, cup:-89, chest:-51, riseSide:-49, backhand:-50, signal:-62,
  elbow:-51, brow:-42, free:-41, hem:3, hip:-63, lap:6,
  away:-36, trail:-27, breeze:-51, crown:-78, ear:-62, salute:-24,
  beckon:-43, pop:-35, invite:-17, meet:-67, cross:-44, hug:-76,
  shoulder:-58, heart:-50, roll:9, pump:-67, fold:-48, rise:-87,
  follow:25, down:-92, drop:-68, dip:-62, scoop:-26, draw:-28, pull:-76, lift:-41, whirl:-64, reach:-48,
};
// Independent of reach: a close point can use the same finger shape
// as an extended one. Negative values lead with the index finger.
const grip={signal:-1,backhand:-.95,diagonal:.92,pump:.86,ear:.46,braceHigh:-.71,
  meet:-.82,invite:-.47,cup:.16,elbow:.28,salute:-.45};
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
// A planted heel rise uses the ball as its centre, not the ankle.
// Account for the horizontal part of the same arc as the leg solver.
function rollOverToe(p,j){
  if(p[j+2]!==0||!p[j+4])return;
  const yaw=p[j+3]*PI/180,tilt=p[j+4]*PI/180;
  const travel=13.267*(1-cos(tilt))+6.623*sin(tilt);
  p[j]+=travel*sin(yaw);
  p[j+1]+=travel*cos(yaw);
}
// time, wrists, right and left ankle, centre x/z, pelvis height,
// heading, fold, side bend, chest twist, head turn, nod, head roll.
function key(t,r,l,rf,lf,x=0,z=0,h=94,yaw=0,dip=0,roll=0,twist=0,look=0,nod=0,tilt=0,kneeR=0,kneeL=0){
  const last=frames.at(-1)?.v;
  const v=[x,z,h,turn(yaw,last?.[3]??yaw),dip,roll,twist,look,nod,tilt,...rf,...lf,
    ...hands[r],...hands[l],rollAt[l],rollAt[r],grip[l]??0,grip[r]??0,kneeR,kneeL];
  for(const i of [13,18])v[i]=turn(v[i],last?.[i]??v[3]);
  // Leave room for the other hand during a two-hand shape.
  if(l===r){
    v[21]-=1.8;v[29]+=1.6;
    v[30]+=l==='gather'?18:13;
  }
  // Keep the upper hand on a separate plane until both hands open.
  if(l==='roll'&&r==='heart')v[30]+=20;
  if(l==='pocket'&&r==='hem')v[30]+=14;
  if(l==='hug'&&r==='hip')v[30]+=14;
  frames.push({t,v});
}

// Unfold, side reach, cross the ankles and open on the hop.
const lead=foot(-17,3,0,-27),close=foot(2,-7,0,-27),long=foot(37,-15,0,-13);
key(0,'dip','drop',lead,close,-5,-6,82,-52,87,1,-13,-8,19,6);
key(.23,'dip','pump',lead,foot(9,-20,21,-36,39),-8,-5,79,-50,84,6,-10,-7,23,5);
key(.41,'away','crown',lead,foot(31,-14,5,-18,8),-6,-6,90,-38,49,13,-18,-8,10,9);
key(.62,'behind','riseSide',lead,long,-2,-5,94,-27,-11,13,-13,18,-20,8);
key(.81,'behind','breeze',lead,long,0,-5,93,-24,-12,6,-16,27,-6,-3);
key(1.04,'trail','behind',lead,long,1,-4,92,-18,-7,-4,-15,25,3,-7);
key(1.29,'low','low',lead,long,2,-6,91,-11,-4,-11,-4,12,7,-4);
key(1.47,'away','pocket',lead,foot(37,-5,3,3,10),11,-4,91,-4,3,-6,2,13,5,-5);
const cross=foot(29,35,0,19),support=foot(24,1,0,11);
key(1.62,'away','pop',foot(-17,11,6,-17,6),support,15,1,94,1,1,1,6,0,2,2);
key(1.81,'trail','lap',foot(15,30,11,11,-6),support,20,9,91,4,4,5,-11,-3,-2,7);
key(1.99,'behind','lap',cross,support,25,12,87,6,6,5,-14,-8,-5,9);
key(2.16,'hip','hem',cross,foot(23,-8,5,-7,21),22,11,91,11,4,-2,-15,-6,0,0);
const inside=foot(9,8,0,-14),side=foot(39,7,0,7);
key(2.34,'free','pocket',foot(18,28,8,2,4),side,23,14,92,2,6,-4,-1,3,0,-2);
key(2.50,'pump','pump',inside,side,23,11,85,1,2,2,-3,2,-1,-6);
key(2.68,'low','free',inside,foot(30,2,6,-8,12),22,12,94,3,1,1,-6,-6,-3,6);
key(2.84,'lap','behind',foot(8,21,7,-13,-5),foot(25,3,0,-7),19,10,87,4,14,-4,-12,-5,6,-4);
const narrowR=foot(-7,14,0,-11),narrowL=foot(19,6,0,7);
key(3.04,'hem','trail',narrowR,foot(24,11,6,-3,16),9,11,93,7,5,-7,-17,-7,-5,2);
key(3.21,'elbow','behind',narrowR,narrowL,6,9,84,3,7,-7,-5,1,0,-4);
key(3.41,'palm','roll',foot(-25,6,8,-16,13),foot(30,3,6,12,11),2,5,100,-3,1,-6,-5,-3,-6,1);
key(3.62,'riseSide','pass',WR,WL,-4,0,91,-6,2,-4,-8,6,-3,-6);
key(3.85,'palm','pass',WR,WL,-6,-2,84,-5,2,-2,-13,4,1,-3);
key(4.02,'pop','down',WR,WL,-5,-3,86,-4,0,1,-11,1,-11,5);

// The two overhead arcs overlap. Keep the second wrist in front as the
// arms meet, then point upwards through the loop formed by the forearms.
key(4.23,'arc','breeze',foot(-20,0,6,-4,13),WL,5,1,96,-4,-5,1,-7,-7,-13,1);
key(4.43,'breeze','arc',R,foot(23,4,5,9,13),5,1,94,0,1,2,-2,3,1,-1);
key(4.61,'hem','salute',R,L,1,3,92,3,4,4,-3,-4,5,-3);
key(4.82,'braceHigh','cross',R,L,1,3,94,3,1,2,-5,-2,1,1);
key(5,'braceHigh','cross',R,L,1,4,92,2,4,0,-6,1,1,-2);
const front=foot(11,28,0,9);
key(5.22,'arc','cross',foot(-5,23,11,4,21),L,3,12,95,-2,1,-3,-4,3,1,-3);
key(5.41,'arc','cross',foot(-2,15,0,3),foot(12,23,7,9,14),4,16,95,-2,0,-5,-3,2,-5,0);
key(5.62,'rise','cross',foot(-2,15,0,3),front,6,21,93,-4,4,-6,0,2,-1,-2);
key(5.79,'meet','cross',foot(-2,15,0,3),front,6,22,96,-4,5,-4,2,3,0,0);
key(6.08,'hem','heart',foot(-3,40,41,2,49),front,9,29,95,-4,-3,2,-1,5,-7,5,27);
const step=foot(-6,52,0,-6),next=foot(8,50,0,4);
key(6.24,'elbow','away',foot(-6,58,16,-3,1),front,6,38,94,4,0,-2,-3,2,-4,2,9);
key(6.47,'diagonal','low',step,foot(8,32,11,-2,18),2,43,93,5,-2,-1,-5,1,-3,2);
key(6.71,'salute','low',step,foot(9,47,3,4,8),0,47,94,4,-1,-2,-6,-2,2,-3);
key(6.89,'pop','low',step,next,0,46,93,1,0,-3,-3,0,-3,5);
key(7.06,'hip','hip',step,next,0,37,90,1,40,-6,-5,1,12,2);
key(7.31,'drop','drop',step,next,1,31,88,-2,88,-4,-5,-3,24,0);
key(7.46,'drop','drop',step,next,1,32,88,-2,80,-4,-4,-3,22,0);
key(7.68,'hem','hem',foot(-18,39,6,-6,12),foot(18,37,6,9,12),2,36,99,-1,3,-4,0,4,-21,1);

// Settle after the hair toss. The slow rotation of the ribcage carries
// both hands past the hip before they sweep back up together.
const wideR=foot(-23,31,0,-8),wideL=foot(24,30,0,10);
key(7.88,'gather','gather',wideR,wideL,2,29,90,-1,-4,-6,5,7,-13,3);
key(8.18,'gather','gather',wideR,wideL,4,30,93,-3,-6,-5,2,-6,-8,-1);
key(8.53,'gather','gather',wideR,wideL,3,29,93,-7,-3,-4,-3,-15,-1,0);
key(8.96,'gather','gather',wideR,wideL,0,27,92,-10,3,0,-13,1,3,1);
key(9.41,'gather','gather',wideR,wideL,-1,27,94,-11,3,1,-16,5,2,-4);
key(9.79,'gather','gather',wideR,wideL,-3,26,93,-13,4,1,-16,7,0,2);
key(9.98,'elbow','down',wideR,wideL,-4,26,90,-9,3,2,-13,3,2,5);
key(10.23,'brow','overheadGrip',wideR,wideL,-4,26,93,-2,-3,-2,-8,5,-3,2);
key(10.53,'overheadGrip','palm',wideR,wideL,-1,24,94,11,1,2,22,-17,1,-3);
key(10.71,'follow','ear',wideR,wideL,4,24,91,9,2,0,8,-9,0,-3);
key(10.9,'free','away',wideR,wideL,12,24,91,4,2,-3,-11,-5,-5,-7);

// Passing step into a travelling jump.
const crossFront=foot(22,62,0,19),land=foot(-12,12,0,-8);
key(11.067,'pop','away',foot(18,56,17,18,19),wideL,18,26,93,9,0,-1,-25,-31,-5,3);
key(11.33,'level','breeze',crossFront,foot(39,19,6,14,20),13,23,91,12,-3,-4,-25,-29,0,-4);
key(11.52,'breeze','pop',crossFront,foot(38,18,0,15),16,23,91,7,-3,-2,-16,-21,2,3);
key(11.73,'level','breeze',foot(-5,26,7,-4,15),foot(38,18,0,15),12,23,93,-1,-1,0,7,7,-3,1);
key(11.94,'pop','away',land,foot(5,-4,7,-4,21),-1,13,92,-5,-1,3,6,-3,1,3);
key(12.02,'away','breeze',land,foot(3,-3,9,4,23),-6,12,92,-4,-4,-2,1,-3,-5,5);
key(12.22,'draw','scoop',land,foot(5,29,41,7,34),-7,13,96,-8,0,-3,3,0,-1,0);
key(12.37,'lift','chest',foot(-19,5,9,-12,13),foot(21,6,20,14,19),-5,8,102,-3,-2,-5,1,2,-4,-2);

// The two passes have independent accents. In particular the turn and
// high knees fall a little earlier on the return. Keep the foot marks
// shared so each pivot still resolves to the same patch of court.
function phrase(repeat){
  const k=(first,second,...pose)=>key(repeat?second:first,...pose);
  const left=foot(26,0,0,19),right=foot(-30,2,0,-18);
  k(12.56,25.2,'diagonal','chest',right,WL,-4,3,87,1,3,-6,-8,-8,4,-4);
  k(12.78,25.39,'diagonal','chest',right,WL,-7,1,94,2,-4,-9,-7,4,-9,-4);
  k(12.97,25.59,'pop','heart',right,WL,-4,3,89,1,-1,-4,3,2,-2,2);
  k(13.14,25.75,'cross','away',right,WL,-7,0,85,9,6,-3,12,2,2,1);
  k(13.36,25.93,'shoulder','away',right,foot(23,-8,7,4,18),-13,0,94,-1,1,-6,-10,-30,-3,4);
  k(13.57,26.15,'pump','away',right,foot(-6,-35,51,-14,54),-18,-4,96,-6,-7,-10,-9,-24,-9,9,0,7);
  k(13.77,26.36,'hem','away',right,foot(11,-12,33,3,21),-13,-3,93,-8,3,-5,5,-11,5,-2);
  k(13.98,26.57,'gather','gather',right,WL,-3,-3,87,1,7,-2,-6,11,2,-16);
  k(14.17,26.78,'gather','gather',right,WL,3,1,93,1,-1,-3,-10,6,-5,-11);
  k(14.37,26.98,'gather','gather',right,WL,-2,1,90,0,-3,0,-5,-3,-3,11);
  k(14.57,27.14,'hip','gather',right,WL,5,1,87,4,4,-4,6,4,0,3);
  k(14.76,27.29,'ear','low',foot(-16,8,6,24,19),WL,14,1,93,34,-3,1,-2,-22,-3,5);
  const back=foot(6,9,0,75),pivot=foot(18,-14,0,90);
  k(14.97,27.49,'signal','hip',back,pivot,12,-4,94,73,3,-4,-16,-49,-1,-3);
  k(15.14,27.64,'signal','hip',back,pivot,10,-3,88,81,6,1,-22,-52,4,4);
  k(15.32,27.72,'backhand','hip',back,pivot,8,-2,94,82,-3,4,-13,-55,-7,4);
  k(15.61,28.02,'behind','palm',foot(6,9,0,75,16),pivot,7,-4,91,82,4,-3,-11,-55,0,-6);
  k(15.83,28.21,'trail','swing',back,pivot,7,-4,92,82,-3,-4,8,-51,1,1);
  k(16.02,28.38,'invite','behind',back,pivot,6,-3,89,84,11,-1,5,-44,3,-2);
  k(16.2,28.55,'elbow','hip',back,pivot,11,-2,94,80,-4,2,-14,-51,-6,6);
  k(16.37,28.74,'trail','away',back,pivot,9,-3,89,76,0,-11,-24,-42,-4,2);
  const spinning=(...args)=>{k(...args);frames.at(-1).pivot=true;};
  spinning(16.49,28.87,'away','behind',foot(7,11,4,84,15),pivot,11,-4,92,95,4,-7,12,-23,0,-5);
  spinning(16.65,29.03,'whirl','hip',foot(24,19,26,156,48),foot(18,-14,2,148,14),17,-10,96,163,6,-5,20,34,0,-2);
  spinning(16.83,29.25,'reach','chest',foot(48,4,61,218,54),foot(18,-14,2,218,17),21,-11,96,226,4,3,21,34,3,1,1);
  spinning(17.00,29.42,'heart','roll',foot(14,-34,33,304,40),foot(18,-14,2,292,12),15,-14,93,312,6,5,13,23,1,1);
  k(17.2,29.6,'chest','chest',WR,pivotLeft(foot(18,-14,0,6),0),0,-6,90,1,-1,0,1,2,-3,1);
  k(17.42,29.79,'chest','chest',WR,left,-9,-3,89,1,-4,-13,-8,-3,-6,-6);
  k(17.62,29.98,'chest','chest',WR,left,-9,-1,91,1,-4,-15,-6,1,-5,-5);
  k(17.85,30.23,'chest','chest',WR,left,0,1,94,0,-11,-2,3,1,-10,6);
  k(18.08,30.43,'chest','chest',WR,left,9,1,88,5,-5,14,7,-1,0,9);
  k(18.28,30.66,'hem','pocket',WR,left,6,0,91,2,4,11,-3,-6,-1,4);
  k(18.51,30.91,'low','away',WR,foot(19,5,6,7,14),1,2,92,-3,-3,5,-9,-10,-4,5);
  const out=foot(39,12,0,13),reach=foot(-29,20,0,-9);
  k(18.75,31.12,repeat?'trail':'cross','behind',WR,out,5,6,91,12,3,-1,13,-13,5,-3);
  k(18.96,31.31,repeat?'behind':'hem','behind',WR,out,11,8,90,7,-1,-8,12,-8,-5,-3);
  k(19.24,31.49,repeat?'lap':'behind',repeat?'low':'away',foot(-9,-4,9,5,23),out,17,7,88,5,3,-10,-4,-4,-3,-4);
  k(19.46,31.69,repeat?'hem':'low',repeat?'away':'lap',foot(-21,8,6,-6,9),out,12,11,91,-6,-2,-7,-15,-12,-3,-2);
  k(19.72,31.93,'behind',repeat?'behind':'low',reach,out,0,11,90,-17,5,7,-21,1,-3,6);
  k(19.95,32.10,'behind','low',reach,foot(31,-6,5,-5,24),-11,10,86,-18,4,12,-18,6,-2,5);
  k(20.22,32.32,'behind','roll',reach,foot(26,4,0,4),-12,11,91,-15,6,3,-14,2,0,3);
  k(20.44,32.49,'breeze','hem',reach,foot(26,4,0,4),-4,11,92,-2,3,-7,4,4,0,-5);
  k(20.64,32.68,'free','free',reach,foot(26,10,6,7,14),7,12,89,4,2,-7,2,4,-5,-3);

  // A high knee, a short plant, then a second, lighter pickup on the
  // same side. Use one support foot until both trainers settle.
  const plant=foot(17,28,0,8),tap=foot(-5,29,0,-5);
  k(20.82,32.86,'cup','cup',foot(-10,24,18,-11,28),plant,12,17,94,-2,0,-4,-3,-3,-3,3,9);
  k(20.97,33.02,'show','pull',foot(1,45,47,6,47),plant,12,24,96,-1,-6,-3,1,1,-11,6,23);
  k(21.17,33.21,'cup','cup',tap,plant,8,25,92,0,1,-3,-4,2,-2,11);
  k(21.29,33.34,'cup','cup',tap,plant,8,26,93,0,-3,-1,-4,-3,-2,12);
  k(21.45,33.5,'cup',repeat?'pull':'scoop',foot(-2,43,29,-4,40),plant,12,26,96,1,-4,-2,0,3,-3,10,12);
  k(21.65,33.69,'cup','cup',tap,plant,7,25,92,1,1,-5,4,4,-2,7);
  k(21.89,33.94,'chest','chest',tap,plant,0,24,88,0,-1,-16,-6,-3,-5,-6);
  k(22.11,34.16,'chest','chest',tap,plant,0,24,93,0,-7,-13,-7,-2,-7,-4);
  k(22.31,34.36,'chest','chest',tap,plant,12,24,92,1,-8,7,0,1,-4,8);
  k(22.48,34.54,'hem','pocket',tap,plant,11,24,89,0,3,5,5,1,3,6);
  k(22.68,34.75,'breeze','pop',tap,plant,-2,24,88,4,5,-14,-6,-3,-5,-6);
  k(22.91,34.97,'palm','palm',tap,plant,1,24,91,0,-6,-13,0,2,-6,-6);
  k(23.13,35.15,'palm','palm',tap,plant,8,24,94,1,-6,3,-2,-1,-4,5);
  k(23.34,35.36,'pop','ear',tap,plant,13,24,89,-2,2,11,-5,-5,1,10);
  if(!repeat){
    key(23.61,'riseSide','chest',tap,plant,1,24,88,1,0,-18,-6,-1,-5,-8);
    key(23.86,'palm','chest',tap,plant,3,24,91,0,-9,-5,-9,-4,-5,2);
    key(24.07,'breeze','chest',tap,plant,12,24,91,-2,-6,9,-9,-7,-2,9);
    key(24.3,'beckon','chest',tap,plant,10,24,94,5,1,2,4,8,-3,2);
    key(24.57,'fold','chest',tap,plant,7,24,90,3,4,-1,6,4,1,-3);
    key(24.77,'cup','chest',foot(-13,12,5,-9,12),plant,3,17,88,-1,2,-3,3,-5,1,-3);
    key(24.98,'palm','heart',foot(-19,6,0,-13),foot(25,10,7,12,18),0,9,97,0,-3,-4,-2,4,-3,2);
  }
}
phrase(false);
phrase(true);

// Travel into the crossed wrists, extend the left leg and skip onto
// the other toe. The final turn has alternating support, unlike the spins.
const come=foot(17,51,0,6),approach=foot(-8,50,0,-7);
key(35.54,'away','chest',foot(-5,29,0,-5),foot(17,28,0,8),8,24,93,0,-4,3,-6,-4,-4,5);
key(35.77,'low','hem',foot(-5,29,0,-5),foot(17,51,10,2,-9),4,31,91,6,7,1,-6,-4,3,4);
key(36.02,'hem','brace',foot(-2,27,22,-9,27),come,10,39,94,0,3,-4,3,3,0,2,10);
key(36.21,'cross','braceHigh',approach,come,4,42,89,1,6,2,2,-2,3,2);
key(36.49,'low','lap',approach,foot(6,70,14,4,-8),-2,47,96,0,6,8,-6,-1,3,9);
key(36.82,'behind','level',approach,foot(4,18,41,4,52),-6,45,94,3,6,18,-13,-7,6,12,0,-14);
key(37.01,'behind','level',approach,foot(13,58,21,13,12),-4,47,96,-1,3,19,-12,-3,3,13);
key(37.21,'level','level',approach,foot(15,54,0,7),1,52,90,-3,4,16,-9,-6,6,13);
key(37.35,'breeze','away',foot(-6,45,27,-13,28),foot(15,54,0,7),8,49,95,1,2,11,-6,1,3,7,11);
key(37.52,'down','shoulder',foot(-10,40,0,23),foot(15,54,0,7),6,42,94,16,2,10,25,6,3,4);
key(37.74,'hip','hug',foot(13,44,9,108,18),foot(1,12,0,48),8,25,93,92,8,3,19,47,4,1);
key(37.96,'chest','hip',foot(33,18,0,171),foot(-11,10,6,159,21),10,14,89,187,6,-7,6,21,4,-5);
key(38.18,'hem','hip',foot(18,-4,6,-95,17),foot(-7,24,0,-77),4,6,91,281,2,6,24,42,4,3);
key(38.44,'free','pocket',foot(-21,-12,0,-9),foot(13,15,0,11),-4,7,91,-16,-3,7,-17,11,-6,4);
key(38.73,'hip','pocket',R,foot(13,15,0,11),-5,8,95,-5,-4,5,-5,6,-5,5);
key(39.03,'low','hip',R,L,4,0,93,2,2,-6,1,5,1,-4);
key(39.34,'low','free',lead,L,2,-2,94,-9,-4,2,-3,-4,-6,5);
key(39.64,'hem','free',lead,close,-3,-4,89,-38,14,4,-12,-19,4,4);
key(39.86,'dip','drop',lead,close,-5,-6,83,-50,63,3,-14,-15,17,7);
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
  // Keep the contacts monotone. The trunk and arms can round a corner
  // without losing momentum each time a single axis reverses direction.
  const slope=before*after<=0?0:2*before*after/(before+after);
  if((i>=10&&i<20)||i>=40)return slope;
  return slope*.34+(before+after)*.33;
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
function stepWindow(a,b,j,other,seconds){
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
  // A short transfer needs more of the available beat and less lift.
  const splitAt=.24+.18*smooth(seconds,.14,.33);
  const from=split&&!first?splitAt:leaving?.11:0;
  const to=split&&first?1-splitAt:landing?.89:1;
  return {j,flat,from,to,rise:Math.min(8,seconds*(to-from)*27,3.2+.097*distance+.024*angle)};
}
for(let k=0;k<frames.length-1;k++){
  const a=frames[k],b=frames[k+1];
  a.steps=[stepWindow(a.v,b.v,10,15,b.t-a.t),stepWindow(a.v,b.v,15,10,b.t-a.t)].filter(Boolean);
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
    if(flat)out[j+4]=lift*(11-15*u)*Math.min(1,rise/6);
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
function segment(time){
  let low=0,high=frames.length-1;
  while(high-low>1){
    const m=(low+high)>>1;
    if(frames[m].t<=time)low=m;else high=m;
  }
  return low;
}
function interpolate(low,time,out,hands){
  const a=frames[low],b=frames[low+1],dt=b.t-a.t;
  const t=(time-a.t)/dt,w=t*t*(3-2*t);
  if(hands)for(let i=0;i<2;i++)hands[i].slerpQuaternions(a.hands[i],b.hands[i],w*.73+t*.27);
  const enter=t*(1-t)*(1-t)*dt,leave=t*t*(t-1)*dt;
  for(let i=0;i<out.length;i++)out[i]=a.v[i]+(b.v[i]-a.v[i])*w+enter*a.slope[i]+leave*b.slope[i];
  return t;
}
export function samplePhrase(time,out,hands){
  const low=segment(time);
  const a=frames[low],b=frames[low+1];
  const t=interpolate(low,time,out,hands);
  transfers(a,b,t,out);
  rollOverToe(out,10);
  if(a.pivot)pivotLeft(out,15);
  else rollOverToe(out,15);
  balance(out);
  return !!a.pivot;
}

function upperBody(time,out){
  const at=time<0?time+period:time;
  interpolate(segment(at),at,out);
}
function turnSince(head,early){
  return ((head[3]+head[6]-early[3]-early[6]+1980)%360-180)*PI/180;
}
// Weight the previous 130 ms of motion. Short locks react first, long
// tips complete their arc as the shoulders slow. Using the playhead also
// keeps the motion continuous when the actor returns to camera.
const inertia=[.2,.33,.28,.15,.04];
function hairMotion({head,lag,tips,flow},t){
  let side=0,fall=0,carry=0;
  for(let i=0;i<inertia.length;i++){
    const at=t-i*.0325,w=inertia[i];
    upperBody(at,head);
    upperBody(at-.168,lag);
    upperBody(at-.269,tips);
    const rotation=turnSince(head,lag),arc=turnSince(head,tips);
    const lift=.31*lag[4]+.69*tips[4]-head[4]+.39*(tips[8]-head[8]);
    const swing=smooth(.31*abs(rotation)+.69*abs(arc),.76,1.94);
    side+=w*(.99*sin(rotation*.86)+.37*(head[5]-lag[5])/29);
    fall+=w*Math.min(1,Math.max(0,(head[4]+.22*(lag[4]-head[4])-20)/54));
    carry+=w*Math.max(2.44*smooth(lift,13,96),1.66*swing);
  }
  flow[0]=side;flow[1]=fall;flow[2]=carry;
}

export function performer(){
  const style=clothing({skin:5,body:1,hair:7,shirt:0,pants:0,bottom:5,glasses:false,pack:false});
  return {x:stage.x,z:stage.z,y:floor.surfaceY,yaw:facing,speed:0,ground:true,style:.137,
    look:{...style,...compactFit},
    routine:{pose:new Float64Array(first.v.length),head:new Float64Array(9),lag:new Float64Array(9),tips:new Float64Array(9),
      hands:[new Quaternion(),new Quaternion()],flow:[0,0,0],time:0},color:'#82accc',phase:0};
}
export function sampleRoutine(actor,seconds){
  const {routine:r}=actor,t=(seconds%period+period)%period;
  r.pivot=samplePhrase(t,r.pose,r.hands);
  const [x,z]=r.pose;
  hairMotion(r,t);
  // Stage translation must use the same scale as the instanced skeleton,
  // otherwise a locked ankle follows the hips as the weight shifts.
  const sideways=x*compactFit.width;
  actor.x=stage.x+.01*height*(sideways*cos(facing)+z*sin(facing));
  actor.z=stage.z+.01*height*(z*cos(facing)-sideways*sin(facing));
  actor.phase=t/period;
  r.time=t;
  return actor;
}
