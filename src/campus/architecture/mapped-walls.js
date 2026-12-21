// The map winds clockwise in x,z viewed from above. A rule for every edge
// can place windows, stairs, kerbs and signs in local metres or replace one
// elevation altogether. Collision still follows the original polygon.
import { FINISH as F } from '../things/paint.js';
import { STONE, sRGB } from './kit.js';

export function walls(k,entry,height,trim,renderEdge) {
  const {box,draw}=k, ring=entry.footprint;
  draw(sRGB(0xa5a295),F.roof,.83).flat(ring,height+.277,entry.holes ?? []);
  ring.forEach(([ax,az],i)=>{
    const [bx,bz]=ring[(i+1)%ring.length];
    const length=Math.hypot(ax-bx,az-bz);
    k.at((ax+bx)*.5,(az+bz)*.5,Math.atan2(bz-az,ax-bx),()=>{
      box(0,height+.219,0,length+.131,.497,.192,trim,F.plaster,.581);
      box(0,height+.713,0,length+.223,.077,.273,STONE,F.cement,.437);
      box(0,height,0,length+.227,.236,.417,trim,F.plaster,.312);
      box(0,height-.072,.104,length+.258,.075,.252,STONE,F.cement,.488);
      renderEdge(length,i);
    });
  });
}
