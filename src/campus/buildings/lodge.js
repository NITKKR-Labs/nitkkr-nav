// The lodge at the main gate (the drone's clip 0001, 0 s to 40 s): one low storey of pink plaster under a flat roof
// that sticks out all round, its edge faced in dark pink tile, and a band of wall painting along the side towards
// the gate. The painting's words were not read, so it is shapes only. `mural` is the bearing that side faces.
import { FINISH } from '../things/paint.js';
import { kit, sRGB, WHITE } from '../architecture/kit.js';
import { inset } from './plain.js';
import { turning } from '../map.js';

export function lodge(field, entry) {
  const k=kit(field);
  const {m,box}=k;
  const ring = turning(entry.footprint) > 0 ? entry.footprint : [...entry.footprint].reverse();
  const high = entry.height ?? 3.912;
  const towards = ((entry.mural ?? 0) * Math.PI) / 180;
  let best = null;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const L = Math.hypot(bx - ax, bz - az);
    const n = [(bz - az) / L, -(bx - ax) / L];
    const facing = n[0] * Math.sin(towards) - n[1] * Math.cos(towards);
    m.colour = [0.84, 0.58, 0.46];
    m.finish = FINISH.plaster;
    m.param = .31;
    m.face([[ax, 0, az, 0, 0], [bx, 0, bz, L, 0], [bx, high, bz, L, high], [ax, high, az, 0, high]], [n[0], 0, n[1]]);
    if (entry.mural !== undefined && (!best || facing > best.facing)) best = { facing, ax, az, bx, bz, L, n };
  });
  if (best) {
    const { ax, az, bx, bz, L, n } = best;
    const p = (s, y) => [ax + ((bx - ax) * s) / L + n[0] * 0.04, y, az + ((bz - az) * s) / L + n[1] * 0.04];
    // (after dark a bulb burns under the eave on this side, where the guards sit: a guess, no frame shows the gate at night)
    m.light([ax + (bx - ax) * 0.5 + n[0] * 0.7, high - 0.15, az + (bz - az) * 0.5 + n[1] * 0.7], { colour: [1.0, 0.72, 0.4], reach: 11, power: 0.8, head: 0.8, moths: 3 });
    m.sign('lodgePainting',p(L*.974,high-1.5),p(L*.03,high-1.5),p(L*.03,high-.103),p(L*.974,high-.103));
    k.at((ax+bx)/2,(az+bz)/2,Math.atan2(bz-az,ax-bx),()=>{
      const steel=sRGB(0x624d4a), timber=sRGB(0x803b45);
      box(0,high-.115,.691,L+.728,.079,.142,steel,FINISH.metal);
      for(let i=-2;i<=2;i++){
        box(i*1.982,high-.18,.698,1.732,.061,.083,WHITE,FINISH.lamp,.51);
      }
      k.at(-L/2,-3.036,-Math.PI/2,()=>{
        k.AC(0,2.106,.024,1.038);
        box(.688,2.2,.087,.206,.41,.17,WHITE);
        box(.635,.029,.067,.073,2.427,.134,steel);
        k.windowBay(-2.671,1.359,.019,1.814,1.487,{pane:steel,colour:timber,lit:.42});
        k.windowBay(-4.712,1.359,.019,1.414,1.487,{pane:steel,colour:timber,lit:.42});
      });
    });
  }
  // the roof: a slab reaching out past the walls
  const eave = inset(ring, -0.9);
  m.colour = [0.55, 0.2, 0.26];
  m.finish = FINISH.tile;
  m.prism(eave, high, high + 0.42, false);
  m.colour = [0.46, 0.44, 0.41];
  m.finish = FINISH.plain;
  m.flat(eave, high + 0.42);
  m.colour = [0.7, 0.56, 0.5];
  m.flat(eave, high);
  return m.build();
}
