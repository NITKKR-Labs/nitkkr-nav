// CPU only. Use the same grid and accumulation order in the worker
// and the fallback so clipped colours and heights match byte for byte.
import {smoothstep} from 'three/src/math/MathUtils.js';

/** How high a lamp can hang and still be told in the map's alpha, metres. */
const HIGHEST = 32;

/** The map: lamplight's colour as its square root (so the dim edge of a pool keeps its steps fine), and the lamp's height. */
export function bakeLightPixels({lights,land,built,N,MIN}) {
  const data = new Uint8Array(N * N * 4);
  for (const light of lights) {
    const [lx, ly, lz] = light.at;
    const reach = light.reach ?? 22;
    const power = light.power ?? 1;
    const beam=light.beam;
    const height=Math.round((Math.min(light.top ?? ly, HIGHEST) / HIGHEST) * 255);
    const i0 = Math.max(0, Math.floor(lx - reach - MIN[0]));
    const i1 = Math.min(N - 1, Math.ceil(lx + reach - MIN[0]));
    const j0 = Math.max(0, Math.floor(lz - reach - MIN[1]));
    const j1 = Math.min(N - 1, Math.ceil(lz + reach - MIN[1]));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = MIN[0] + i + 0.5;
        const z = MIN[1] + j + 0.5;
        const dx=x-lx,dz=z-lz;
        const d = Math.hypot(dx,dz);
        if (d >= reach) continue;
        // as light falls on level ground from a lamp so high, and gone by its reach
        let give = power * (1 + (d * d) / (ly * ly)) ** -1.5 * (1 - smoothstep(d, reach * 0.7, reach));
        if(beam){
          // An elongated pool projected onto level turf. Blend opposite
          // banks at midfield. Leave the back of each mast in shadow.
          const a=dx*beam.x+dz*beam.z,b=dz*beam.x-dx*beam.z;
          const profile=((a-beam.throw)/beam.depth)**2+(b/beam.width)**2;
          const spill=smoothstep(a,-5,5);
          give=give*.19+.366*Math.exp(-profile)*spill*(1-smoothstep(d,.83*reach,reach));
        }
        if (give < 0.004) continue;
        let shut = false;
        for (let s = 1; s < d; s++) {
          const a=Math.floor(lx+dx*s/d-MIN[0]);
          const b=Math.floor(lz+dz*s/d-MIN[1]);
          if(a>=0&&a<N&&b>=0&&b<N&&land[a+b*N]===built){
            shut=true;
            break;
          }
        }
        if (shut) continue;
        const k = (i + j * N) * 4;
        const was = Math.max(data[k], data[k + 1], data[k + 2]);
        for(let n=0;n<3;n++){
          const sum=(data[k+n]/255)**2+light.colour[n]*give;
          data[k+n]=Math.round(Math.sqrt(Math.min(1,sum))*255);
        }
        // (the height is that of whichever lamp gives a place the most)
        if (Math.sqrt(give) * 255 >= was) data[k + 3] = height;
      }
    }
  }
  return data;
}
