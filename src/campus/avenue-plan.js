// NIT Chowk to the pedestrian passage on the sports side of Main Gate.
// The known approach paving and admin lawn bound this inferred alignment.
// Each pair is campus X (metres), then distance north of the traced axis.
// tools/fit-avenue.mjs keeps the interpolated path clear of surveyed trees.
import offsets from './data/avenue.json';
import {ROADS} from './map.js';

export const MAIN_AVENUE='way/258374580';
const avenue=ROADS.find(r=>r.id===MAIN_AVENUE);
function value(points,x){
  const i=points.findIndex((p,k)=>k>0&&p[0]>=x);
  if(i<0)return points.at(-1)[1];
  const [a,b]=points[i-1],[c,d]=points[i];
  return b+(d-b)*(x-a)/(c-a);
}
const axis=x=>value(avenue.pts,x);
const east=[[526,7.13],[527.2,7.32],[529.8,7.23],[531.8,6.33],[534,5.76],[540,5.77],[544,5.8],[547.4,5.55]];
// Tangent transitions are averaged over one metre, shorter than a footstep
// either side. The north/south road cuts through at the hostel junction.
const centre=x=>axis(x)-(x<=526?value(offsets,x):value(east,x));
const smooth=x=>(centre(x-1.24)+2*centre(x-.62)+4*centre(x)+2*centre(x+.62)+centre(x+1.24))*.1;
export function avenuePoint(x,side=0){
  const z=smooth(x),slope=smooth(x+.5)-smooth(x-.5);
  const k=side/Math.hypot(1,slope);
  return [x+k*slope,z-k];
}
export const pavement=[];
let length=0;
for(let i=0;i<=1350;i++){
  const x=-149+i*.5,[,z]=avenuePoint(x);
  if(i)length+=Math.hypot(.5,z-pavement[i-1].z);
  pavement.push({x,z,u:length});
}
const approach=[526,527.2,529.8,531.8,534,540,544,547.4].map(x=>avenuePoint(x));
// North passage of the recorded gate. Follow its bend, then the crosswalk.
// These points are on paving modelled as part of the gate, outside the new work.
const angle=76.5*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
const gate=(l,t)=>[575+l*c+t*s,11.8-l*s+t*c];
export const promenade=[
  ...pavement.filter((p,i)=>i%6===0&&p.x<526).map(({x,z})=>[x,z]),
  ...approach,
  ...[-27,-23,-19,-15,-11,-8,-4,-2,0,2,5,10,16.6].map(t=>
    gate(t< -9?.044*t+7.31-(-9-t)/21*2.3:t< -2?7.17+.044*t:t<2?7:7.20+(t-1.6)*.13,t)),
  gate(4.26,16.6),gate(0,16.6),[601.25,21.56],
];
export const crossings=[[34,48],[248.5,253.5]];
export function pavementHeight(x){
  let edge=Math.min(x+149,526-x);
  for(const [a,b] of crossings)edge=Math.min(edge,Math.max(a-x,x-b));
  return .017+.033*Math.min(1,Math.max(0,edge/1.5));
}

// The south path changes offset at the meeting of the two surveyed
// surfaces. Build in the tangent frame so it still fits if the road moves.
const southEnd=avenue.sides.find(s=>s.side==='south'&&s.what==='footpath'&&s.old).from;
const j=avenue.marks.findIndex(mark=>mark>southEnd);
const [ax,az]=avenue.pts[j-1],[bx,bz]=avenue.pts[j];
const lengthOfLeg=avenue.marks[j]-avenue.marks[j-1];
const dx=(bx-ax)/lengthOfLeg,dz=(bz-az)/lengthOfLeg;
const fromA=southEnd-avenue.marks[j-1];
export const returnTurn=-Math.atan2(dz,dx);
export function southReturn(along,across){
  const d=avenue.half+avenue.kerb+across;
  return [ax+dx*(fromA+along)-dz*d,az+dz*(fromA+along)+dx*d];
}

