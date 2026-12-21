// Shared by the room server and in-world graphics. Positions are virtual metres.
import {COURTS} from '../campus/architecture/sports-layout.js';

export const TAG = Object.freeze({
  x:COURTS.football.x,z:COURTS.football.z,
  radius:17, floor:COURTS.football.surfaceY, seconds:60, countdown:4,
  reach:1.85, grace:2.65, maxSilent:5,
});
export function tagSpot(slot) {
  // Reserve opposite spots for the first two friends, then bisect the gaps.
  const n=slot%16;
  const sector=((n&1)<<3)|((n&2)<<1)|((n&4)>>1)|((n&8)>>3);
  const a=sector*Math.PI/8;
  return {x:TAG.x+Math.sin(a)*7.25,z:TAG.z+Math.cos(a)*7.25,face:-a*180/Math.PI};
}
export const rangeFromCentre=p=>Math.hypot(p.x-TAG.x,p.z-TAG.z);
export const insideTag=p=>!p.indoor && p.y>=-0.25 && p.y<3.8 && rangeFromCentre(p)<=TAG.radius;
