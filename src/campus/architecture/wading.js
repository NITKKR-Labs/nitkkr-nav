// Local, shallow ornamental water only. The lake is a closed shoreline
// and the swimming pool has its own controlled entry and swimming rig.
import {aeLocal,bridge,gardenPools,waterLine} from './ae-layout.js';
import {parkBasin as park} from './fountain-layout.js';
import {senateBasin} from './senate-layout.js';

const c=Math.cos(park.angle),s=Math.sin(park.angle);
function ease(t){
  const w=Math.min(1,Math.max(0,t));
  return w*w*(3-2*w);
}
export const parkFloor=.125;
export const pondMargin=[.91,1.091];
export function parkInside(x,z){
  const dx=x-park.x,dz=z-park.z;
  return Math.abs(dx*c-dz*s)<park.rx&&Math.abs(dx*s+dz*c)<park.rz;
}
export function senateInside(x,z){
  if(x<116||x>135||z< -5||z>13)return false;
  const [u,v]=aeLocal(x,z),a=Math.abs(u-senateBasin.u),b=Math.abs(v-senateBasin.v);
  return (a<senateBasin.neck&&b<senateBasin.end)||a*a+b*b<senateBasin.radius**2;
}
// Include partial 1 m cells around the traced Senate bowl. Its physical
// rim handles entry at finer resolution than the lake exclusion raster.
export function nearSenateWater(x,z){
  if(x<120||x>131||z<.1||z>13)return false;
  const [u,v]=aeLocal(x,z);
  return Math.abs(u-senateBasin.u)<senateBasin.radius+.77&&
    Math.abs(v-senateBasin.v)<senateBasin.end+.77;
}
// Positive on the wet interior of a bed, negative on the dry tiled
// margin. The two different margins follow the depth in garden-water.
export function gardenDepth(x,z){
  if(x< -28||x>18||z< -12||z>46)return -Infinity;
  const [u,v]=aeLocal(x,z);
  const idx=u< -4.75?0:1;
  const b=gardenPools[idx];
  if(!idx&&Math.abs(v-bridge.z)<bridge.width*.5)return -Infinity;
  const gap=Math.min(u-b.x0,b.x1-u,v-b.z0,b.z1-v);
  if(gap<.189)return -Infinity;
  return gap-pondMargin[idx];
}
export function wetBed(x,z,y,flow=0){
  if(y>.4)return 0;
  if(x< -350)return y<.277&&parkInside(x,z)?park.level:0;
  if(y>.168)return 0;
  if(x>116)return flow>.15&&senateInside(x,z)?.075:0;
  return gardenDepth(x,z)>0?waterLine:0;
}
// The solver's zero is the tiled apron. Lower the rendered soles with
// the dished profile of the tile, instead of snapping up to the mirror.
export function gardenFooting(x,z,y){
  if(y>.152)return null;
  const d=gardenDepth(x,z);
  if(d===-Infinity)return null;
  return waterLine+.003-.104*ease((d+.045)/1.188);
}
