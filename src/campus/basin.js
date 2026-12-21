// Remove the two landscape sheets inside the pool. Pushing all the
// court decals closer made lane ropes and feet disappear at 20–50 m.
import { COURTS } from './architecture/sports-layout.js';
const {x,z,yaw,width,length}=COURTS.swimming;
const radians=yaw*Math.PI/180;
const c=Math.cos(radians),s=Math.sin(radians);
export const poolOpening=/* glsl */ `
  {
    vec2 basin=vWorld.xz-vec2(${x.toFixed(4)},${z.toFixed(4)});
    vec2 fromCentre=abs(mat2(${c},-${s},${s},${c})*basin);
    if (fromCentre.x<${width/2-.003} && fromCentre.y<${length/2-.003}) discard;
  }
`;
