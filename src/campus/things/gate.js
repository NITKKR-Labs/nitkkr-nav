// The main gate, as the drone saw it from the road outside (clip 0001, 0 s to 110 s): two towers of salmon tile,
// the taller on the entering side, a rust-orange canopy across them with the institute's name on its fascia, a
// guard's cabin on an island in the middle held to the canopy by crossed steel struts, sliding gates of steel with
// red bars, a tiled footpath through each tower, and granite walls running out to the public road on both sides,
// the southern one carrying the white name panel. What the drone could not see is from the photographs taken at
// eye level and after dark (h8-refs/web-refs/images/main-gate, night/gate-night-full-front-warm-wash.jpg): the
// cabin's notice and speed chart, the island's brick planters, ball-topped bollards and chain, the row of rumble
// blocks, and the lighting. Its own metres: x to the north (the leaving side), z out towards the public road, the
// canopy's middle at the origin.
import { entryDetails } from '../architecture/gate-detail.js';
import { gatePlanter, medianFlowers } from '../architecture/flower-beds.js';
import { FINISH, maker } from './paint.js';
import { signShape } from './signs.js';

const PINK = [0.77, 0.398, 0.327];
const RUST = [0.557, 0.193, 0.065];
const STONE = [0.6, 0.54, 0.46];
const GREY = [0.5, 0.48, 0.47];
const ROSE = [0.72, 0.55, 0.52];
const STEEL = [0.55, 0.56, 0.57];
const BAR = [0.72, 0.1, 0.12];
const PATH = [0.76, 0.6, 0.54];
const WHITE = [0.8, 0.8, 0.76];
// After dark (night/gate-night-full-front-warm-wash.jpg, main-gate/gate-night-cabin-island.jpg): hidden floods wash
// the whole beam and the towers above their doorways in amber and leave the towers' feet dark; the lanterns on the
// north wall's posts, the small lamps in the walls' arches and the short lamps on the island are warm; the round
// lamps let into the beam's soffit are a neutral white and light only the lanes under it; the road outside is dark.
const GLOBE = [1.0, 0.72, 0.4];
const WARM = [1.0, 0.8, 0.52];
const SOFFIT = [0.96, 0.97, 1.0];
const BRICK = [0.5, 0.17, 0.11];

export const GATE = { span: 7, tower: 3, lane: 5.8, path: 3.1, inside: -30, outside: 26 };

/** The road's middle inside the gate, which bears a little south of the gate's own line. */
const bend = (z) => (z < 0 ? 0.044 * z : 0);
/** Where the kerb is, to one side of the gate's line, at z: the road is widest at the gate and flares to the public road. */
export function kerbAt(z, side) {
  if (z < -9) return bend(z) + side * (GATE.lane - ((-9 - z) / 21) * 2.3);
  if (z < 1.6) return bend(z) + side * GATE.lane;
  return side * (GATE.lane + (side > 0 ? (z - 1.6) * 0.13 : 0) + Math.max(0, z - 20) ** 2 * 0.12);
}

// A ball has to show the ground and the sky on opposite sides. The post
// generator uses vertical normals, so give the curved caps their own rings.
function cap(m,x,z,lite) {
  const sides=lite?6:9;
  let prev;
  for(const [dy,r] of [[.86,.03],[.901,.068],[.947,.073],[.986,.043],[1,.008]]){
    const ring=Array.from({length:sides},(_,j)=>{
      const a=Math.PI*2*j/sides;
      return [x+r*Math.cos(a),dy,z+r*Math.sin(a)];
    });
    if(prev)for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      m.quad(prev[j],prev[i],ring[i],ring[j]);
    }
    prev=ring;
  }
  m.flat(prev.map(([a,,b])=>[a,b]),1);
}

export function gate(field) {
  const m = maker(field);
  const { span, tower, lane, path, inside, outside } = GATE;
  const half = tower / 2;

  // ---- the ground: asphalt from the public road to where the campus road takes over, a footpath each side ----
  const steps = [];
  for (let z = inside; z <= outside + 1e-6; z += 2) steps.push(z);
  m.finish = FINISH.asphalt;
  // A two-metre taper meets the street without a sudden step. Start
  // both triangle fans at full height so the walking support map keeps
  // the slope. Ground depth bias keeps the last edge above the street.
  const asphalt=(z,side)=>[kerbAt(z,side),z===inside||z===outside ? .0011 : .02,z];
  for(let i=1;i<steps.length;i++){
    const inner=i===1;
    const a=steps[inner?i:i-1],b=steps[inner?i-1:i];
    const side=inner?1:-1;
    m.quad(asphalt(a,side),asphalt(b,side),asphalt(b,-side),asphalt(a,-side));
  }
  for (const side of [-1, 1]) {
    const run = steps.filter((z) => z <= 22);
    for (let i = 1; i < run.length; i++) {
      const [z0, z1] = [run[i - 1], run[i]];
      const [k0, k1] = [kerbAt(z0, side), kerbAt(z1, side)];
      const out = (k, by) => k + side * by;
      // the kerb in its black and white blocks: its face to the road, then its top
      m.colour = WHITE;
      m.finish = FINISH.blocks;
      m.param = 1;
      const face = [[k0, 0, z0], [k1, 0, z1], [k1, 0.15, z1], [k0, 0.15, z0]];
      const top = [[k0, 0.15, z0], [k1, 0.15, z1], [out(k1, 0.3), 0.15, z1], [out(k0, 0.3), 0.15, z0]];
      for (const q of [face, top]) m.face(q.map((p) => [...p, p[2], p[1]]), q === face ? [-side, 0, 0] : [0, 1, 0]);
      // Drone 0001, 02:12. Keep the centre motif aligned to the bending kerb.
      const w=path-.52;
      m.colour = PATH;
      m.finish = FINISH.footpath;
      m.param = 1;
      m.face([[out(k0,.52),.15,z0,0,z0],[out(k1,.52),.15,z1,0,z1],
        [out(k1,path),.15,z1,w,z1],[out(k0,path),.15,z0,w,z0]], [0,1,0]);
      m.colour = [0.44, 0.17, 0.14];
      m.param = 0;
      m.face([[out(k0,.30),.15,z0,-.22,z0],[out(k1,.30),.15,z1,-.22,z1],
        [out(k1,.52),.15,z1,0,z1],[out(k0,.52),.15,z0,0,z0]], [0,1,0]);
    }
  }
  // (a walker steps up onto the footpaths: each is a low slab to him, in three straight pieces)
  for (const side of [-1, 1]) {
    for (const [z0, z1] of [[inside, -9], [-9, 1.6], [1.6, 22]]) {
      const [a, b] = [kerbAt(z0, side) + (side * path) / 2, kerbAt(z1, side) + (side * path) / 2];
      m.solids.push({ box: [(a + b) / 2, (z0 + z1) / 2, path, Math.hypot(b - a, z1 - z0), 0.15, Math.atan2(b - a, z1 - z0)] });
    }
  }
  // paint on the road: a line along each kerb, a zebra outside with the hump before it, a zebra inside
  m.colour = WHITE;
  m.finish = FINISH.white;
  for (const side of [-1, 1]) {
    for (let i = 1; i < steps.length; i++) {
      const [z0, z1] = [steps[i - 1], steps[i]];
      if (z1 > 22) continue;
      m.face([[kerbAt(z0, side) - side * 0.35, 0.04, z0, 0, 0], [kerbAt(z1, side) - side * 0.35, 0.04, z1, 0, 0], [kerbAt(z1, side) - side * 0.5, 0.04, z1, 0, 0], [kerbAt(z0, side) - side * 0.5, 0.04, z0, 0, 0]], [0, 1, 0]);
    }
  }
  const zebra = (z0, z1, gap) => {
    for (let x = kerbAt(z0, -1) + 0.9; x < kerbAt(z0, 1) - 1.2; x += 1.0) {
      if (Math.abs(x + 0.25) < gap) continue;
      m.face([[x, 0.04, z0, 0, 0], [x + 0.5, 0.04, z0, 0, 0], [x + 0.5, 0.04, z1, 0, 0], [x, 0.04, z1, 0, 0]], [0, 1, 0]);
    }
  };
  zebra(15.2, 18.2, 0.9);
  zebra(-22, -19, 0);
  // the rumble strip before the zebra: a row of blocks bolted across each lane, pink, white and black by turns
  // (street-view/sv-gate-zoom-in-out-labels.jpg)
  m.finish = FINISH.plain;
  for (const [x0, x1] of [[kerbAt(13, -1) + 0.3, -1.2], [1.2, kerbAt(13, 1) - 0.3]]) {
    let n = 0;
    for (let x = x0; x + 0.3 <= x1; x += 0.36) {
      m.colour = [[0.82, 0.6, 0.58], [0.82, 0.82, 0.78], [0.06, 0.06, 0.06]][n++ % 3];
      m.box(x, 0.02, 12.4, x + 0.3, 0.07, 12.56);
    }
  }

  // ---- the island: a kerb round it, planters with dark red leaves, a bush of red flowers at its outer tip ----
  const island = [[-1.5, -8], [-0.9, -9.2], [0.9, -9.2], [1.5, -8], [1.5, 3], [1.15, 8], [0.85, 12.6], [0, 13.7], [-0.85, 12.6], [-1.15, 8], [-1.5, 3]];
  m.colour = WHITE;
  m.finish = FINISH.blocks;
  m.param = 1;
  m.prism(island, 0, 0.2, false);
  m.colour = [0.5, 0.48, 0.45];
  m.finish = FINISH.plain;
  m.flat(island, 0.2);
  for (const [x0, z0, x1, z1] of [[-1.05, 2.5, 1.05, 6.7], [-0.75, 7.1, 0.75, 10.7], [-1.05, -6.6, 1.05, -2.4]]) {
    // a planter of red brick under a grey stone coping, purple-red leaves in it
    m.colour = BRICK;
    m.finish = FINISH.brick;
    m.box(x0, 0.2, z0, x1, 0.58, z1);
    m.colour = GREY;
    m.finish = FINISH.granite;
    m.box(x0 - 0.03, 0.58, z0 - 0.03, x1 + 0.03, 0.64, z1 + 0.03, '');
    gatePlanter(m,x0,z0,x1,z1,field.liteMaps);
  }
  medianFlowers(m,field.liteMaps);
  // steel bollards with a ball on each down both sides of the island, a chain hung from one to the next
  m.colour = STEEL;
  m.finish = FINISH.alloy;
  m.param = 0.05;
  for (const side of [-1, 1]) {
    let last = null;
    for (let z = -6.8; z <= 10.9; z += 1.6) {
      const x = side * (z > 7 ? 1.0 : 1.3);
      m.post(x, z, 0.03, 0.03, 0.2, 0.86, 5, false);
      cap(m,x,z,field.liteMaps);
      if (last && Math.abs(z - 0.9) > 2.6) {
        let start=[last[0],.8,last[1]];
        const pieces=field.liteMaps?4:7;
        for(let j=1;j<=pieces;j++){
          const t=j/pieces;
          const end=[last[0]+(x-last[0])*t,.8-.8*t*(1.-t),last[1]+(z-last[1])*t];
          m.tube(start,end,.012,3);
          start=end;
        }
      }
      last = [x, z];
    }
  }
  // and the island's short lamps: a frosted head on a steel stem, warm
  for (const [x, z] of [[0, 3.1], [-0.3, 5.9], [0.3, 7.6], [-0.2, 9.9], [0.4, -3.0]]) {
    m.colour = STEEL;
    m.finish = FINISH.alloy;
    m.param = 0.05;
    m.post(x, z, 0.035, 0.035, 0.64, 1.0, 5, false);
    m.colour = WARM;
    m.finish = FINISH.lamp;
    m.param = 2.2;
    m.post(x, z, 0.055, 0.055, 1.0, 1.2, 6);
    m.light([x, 1.1, z], { colour: WARM, reach: 4.5, power: 0.32, top: 1.6, head: 0.9 });
  }
  // The beds, lamps and chains share one blocker along the same kerb.
  m.solids.push({ box: [0, 2.2, 3, 23, 1.2, 0] });

  // ---- the towers ----
  for (const side of [-1, 1]) {
    const x = side * span;
    const top = side < 0 ? 7.7 : 5.05;
    m.colour = PINK;
    m.finish = FINISH.tile;
    // (the front and back faces are laid in two pieces round a doorway; the footpath goes through)
    // (above its doorway a tower stands in the floods' amber after dark; below, in the dark)
    for (const [z, face] of [[half, 's'], [-half, 'n']]) {
      const skip = 'tbnsew'.replace(face, '');
      m.box(x - half, 0.15, z, x - 0.7, 2.35, z, skip);
      m.box(x + 0.7, 0.15, z, x + half, 2.35, z, skip);
      m.glow = 0.75;
      m.box(x - half, 2.35, z, x + half, top, z, skip);
      m.glow = 0;
    }
    m.box(x - half, 0.15, -half, x + half, 2.35, half, 'tbns');
    m.glow = 0.75;
    m.box(x - half, 2.35, -half, x + half, top, half, 'bns');
    m.glow = 0;
    // the doorway's inside, in shadow
    m.colour = [0.34, 0.3, 0.27];
    m.finish = FINISH.plain;
    m.box(x - 0.7, 0.15, -half + 0.05, x + 0.7, 2.35, half - 0.05, 'bns');
    // its side to the road: a tall panel of stone set in, pierced in two places
    const inner = x - side * (half + 0.03);
    m.colour = STONE;
    m.finish = FINISH.granite;
    m.quad([inner, 0.3, side * 0.75], [inner, 0.3, -side * 0.75], [inner, 4.7, -side * 0.75], [inner, 4.7, side * 0.75]);
    m.finish = FINISH.jali;
    m.param = 0.16;
    for (const y of [1.3, 3.1]) m.quad([inner - side * 0.02, y, side * 0.5], [inner - side * 0.02, y, -side * 0.5], [inner - side * 0.02, y + 1.1, -side * 0.5], [inner - side * 0.02, y + 1.1, side * 0.5]);
    m.solids.push({ box: [x - side * 1.1, 0, 0.8, tower, 5, 0] }, { box: [x + side * 1.1, 0, 0.8, tower, 5, 0] });
  }
  // (the entering side's tower goes on up through the canopy, stepped in at its head, two stubs beside it)
  m.colour = PINK;
  m.finish = FINISH.tile;
  m.glow = 0.75;
  m.box(-span - half + 0.2, 7.7, -half + 0.2, -span + half - 0.2, 8.0, half - 0.2);
  for (const x of [-span + half + 0.5, -span + half + 1.3]) m.box(x, 6.3, -1.2, x + 0.5, 6.95, -0.7);
  m.glow = 0;

  // ---- the canopy: a flattened roof, wider at its top than at its soffit, the name on its outer fascia ----
  const [bx, bz, tx, tz, y0, y1] = [9.5, 2.3, 10.9, 2.85, 5.0, 6.3];
  m.colour = RUST;
  m.finish = FINISH.alloy;
  m.param = 0.5;
  m.glow = 1;
  m.quad([-bx, y0, bz], [bx, y0, bz], [tx, y1, tz], [-tx, y1, tz]);
  m.quad([bx, y0, -bz], [-bx, y0, -bz], [-tx, y1, -tz], [tx, y1, -tz]);
  m.quad([bx, y0, bz], [bx, y0, -bz], [tx, y1, -tz], [tx, y1, tz]);
  m.quad([-bx, y0, -bz], [-bx, y0, bz], [-tx, y1, tz], [-tx, y1, -tz]);
  m.glow = 0;
  m.colour = [0.24, 0.07, 0.03];
  m.quad([-bx, y0, -bz], [bx, y0, -bz], [bx, y0, bz], [-bx, y0, bz]);
  m.colour = [0.6, 0.46, 0.38];
  m.finish = FINISH.plain;
  m.quad([-tx, y1, tz], [tx, y1, tz], [tx, y1, -tz], [-tx, y1, -tz]);
  // (the fascia leans: the letters stand on its slope)
  const lean = (y) => bz + ((y - y0) / (y1 - y0)) * (tz - bz) + 0.04;
  const wide = 1.061 * signShape('gateName');
  m.sign('gateName', [-wide/2,5.107,lean(5.107)], [wide/2,5.107,lean(5.107)], [wide/2,6.179,lean(6.179)], [-wide/2,6.179,lean(6.179)],3);
  for(const x of [-6.799,6.799])m.sign('gateCrest',[x-.598,5.077,lean(5.077)],[x+.598,5.077,lean(5.077)],[x+.598,6.209,lean(6.209)],[x-.598,6.209,lean(6.209)],3);
  // the round lamps let into its soffit, two over each lane: their light falls on the lanes and goes no further
  for (const x of [-5.4, -3.0, 3.0, 5.4]) {
    m.colour = SOFFIT;
    m.finish = FINISH.lamp;
    m.param = 2.4;
    m.post(x, 0, 0.14, 0.14, y0 - 0.03, y0 - 0.02, 8);
    m.light([x, y0 - 0.05, 0], { colour: SOFFIT, reach: 7, power: 0.5, top: 3, head: 0.9 });
  }

  // ---- the guard's cabin, and the struts that hold the canopy over it ----
  m.colour = PINK;
  m.finish = FINISH.tile;
  m.box(-1.35, 0.2, -1.6, 1.35, 1.15, 1.9);
  m.box(-1.35, 2.25, -1.6, 1.35, 2.6, 1.9);
  for (const [x, z] of [[-1.35, -1.6], [1.05, -1.6], [-1.35, 1.6], [1.05, 1.6]]) m.box(x, 1.15, z, x + 0.3, 2.25, z + 0.3, 'tb');
  // (the guard sits in it all night with the tube on)
  m.colour = [0.2, 0.26, 0.26];
  m.finish = FINISH.glass;
  m.param = 0.8;
  m.glow = 1;
  m.box(-1.3, 1.15, -1.55, 1.3, 2.25, 1.85, 'tb');
  m.glow = 0;
  m.light([0, 2.2, 0.15], { colour: [0.82, 0.95, 1.0], reach: 6, power: 0.35, bare: false });
  // the notice on its front, and the chart of speed limits under it
  m.colour = WHITE;
  m.finish = FINISH.plain;
  m.box(-1.0, 0.72, 1.9, -0.36, 2.02, 1.964, '');
  m.sign('noRoad', [-1.0, 1.48, 1.97], [-0.36, 1.48, 1.97], [-0.36, 2.02, 1.97], [-1.0, 2.02, 1.97]);
  m.sign('speedChart', [-0.98, 0.74, 1.97], [-0.38, 0.74, 1.97], [-0.38, 1.4, 1.97], [-0.98, 1.4, 1.97]);
  m.colour = [0.62, 0.36, 0.36];
  m.finish = FINISH.tile;
  m.box(-1.65, 2.6, -1.9, 1.65, 2.95, 2.2);
  m.colour = STEEL;
  m.finish = FINISH.alloy;
  m.param = 0.25;
  for (const z of [-1.2, 1.4]) {
    for (const [a, b] of [[-1.4, 0], [0, -1.4], [0, 1.4], [1.4, 0]]) m.tube([a, 2.95, z], [b, y0, z * 0.6], 0.07);
  }
  m.solids.push({ box: [0, 0.15, 3.3, 3.8, 3, 0] });

  // ---- the sliding gates, stood open: a steel frame with red bars, beside each tower and each side of the cabin ----
  for (const x of [-span + half + 0.25, span - half - 0.25, -1.85, 1.85]) {
    m.colour = STEEL;
    m.finish = FINISH.alloy;
    m.param = 0.3;
    for (const z of [-0.4, 1.1, 2.6]) m.box(x - 0.04, 0.05, z - 0.04, x + 0.04, 1.75, z + 0.04);
    for (const y of [0.1, 1.7]) m.box(x - 0.04, y, -0.4, x + 0.04, y + 0.08, 2.6);
    m.colour = BAR;
    m.finish = FINISH.metal;
    m.param = 0.15;
    for (let y = 0.4; y < 1.6; y += 0.24) m.box(x - 0.025, y, -0.36, x + 0.025, y + 0.09, 2.56);
  }

  // ---- the walls out to the public road ----
  /** A stretch of wall along a kerb's far side, in bays: a grey post with a lamp on it, a rose panel with a grey arch set in. */
  const wall = (side, z0, z1, high, bays) => {
    const at = (z) => [kerbAt(z, side) + side * (path + 0.2), z];
    const bay = (z1 - z0) / bays;
    for (let i = 0; i <= bays; i++) {
      const [x, z] = at(z0 + i * bay);
      m.colour = GREY;
      m.finish = FINISH.granite;
      m.box(x - 0.3, 0.15, z - 0.3, x + 0.3, high + 0.7, z + 0.3);
      // a lantern on each post; those of the north wall are seen lit
      m.colour = GLOBE;
      m.finish = side > 0 ? FINISH.lamp : FINISH.plain;
      m.param = 1.8;
      m.box(x - 0.16, high + 0.7, z - 0.16, x + 0.16, high + 0.98, z + 0.16);
      if (side > 0) m.light([x, high + 0.84, z], { colour: GLOBE, reach: 6, power: 0.4, top: high + 1.2, head: 1.1 });
      if (i === bays) break;
      // (and a small warm lamp in the head of each arch, shining down the panel)
      {
        const [ax, az] = at(z0 + (i + 0.5) * bay);
        m.colour = WARM;
        m.finish = FINISH.lamp;
        m.param = 2;
        m.box(ax - side * 0.22 - 0.04, high * 0.66, az - 0.05, ax - side * 0.22 + 0.04, high * 0.7, az + 0.05, '');
        m.light([ax - side * 0.8, high * 0.68, az], { colour: WARM, reach: 3, power: 0.3, top: high, head: 0.5 });
      }
      const [nx, nz] = at(z0 + (i + 1) * bay);
      m.colour = ROSE;
      m.finish = FINISH.granite;
      m.wall(x, z + 0.3, nx, nz - 0.3, 0.15, high, 0.3);
      // (the arch: a grey panel on the road's side, its top a low curve drawn as three steps)
      m.colour = GREY;
      const L = bay - 0.6;
      const lift = [0.62, 0.74, 0.62];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [0.14 + (k * 0.72) / 3, 0.14 + ((k + 1) * 0.72) / 3];
        const px = (t) => x + (nx - x) * t - side * 0.17;
        const pz = (t) => z + 0.3 + L * t;
        const pts = side > 0 ? [[px(a), 0.2, pz(a)], [px(b), 0.2, pz(b)], [px(b), high * lift[k], pz(b)], [px(a), high * lift[k], pz(a)]] : [[px(b), 0.2, pz(b)], [px(a), 0.2, pz(a)], [px(a), high * lift[k], pz(a)], [px(b), high * lift[k], pz(b)]];
        m.quad(...pts);
      }
    }
    const [ax, az] = at(z0);
    const [bx2, bz2] = at(z1);
    m.solids.push({ box: [(ax + bx2) / 2, (az + bz2) / 2, 0.6, z1 - z0, 2.2, Math.atan2(bx2 - ax, bz2 - az)] });
  };
  wall(1, 2.2, 21.4, 1.9, 4);
  wall(-1, 2.2, 7.6, 1.7, 1);
  wall(-1, 16.4, 21.4, 1.7, 1);
  // the name panel's own wall, between two pairs of posts: tan tile round a white arched panel, the crest over it
  {
    const x = kerbAt(12, -1) - path - 0.2;
    m.colour = [0.66, 0.58, 0.5];
    m.finish = FINISH.tile;
    m.box(x - 0.2, 0.15, 8.2, x + 0.2, 2.75, 15.8);
    m.colour = ROSE;
    m.finish = FINISH.granite;
    m.box(x - 0.2, 0.15, 8.2, x + 0.24, 0.8, 15.8, 'tb');
    for (const z of [7.9, 16.1]) {
      m.colour = GREY;
      m.box(x - 0.32, 0.15, z - 0.32, x + 0.32, 3.2, z + 0.32);
      // (a lantern on each; no photograph taken after dark shows this wall, and they are left unlit)
      m.colour = GLOBE;
      m.finish = FINISH.plain;
      m.box(x - 0.16, 3.2, z - 0.16, x + 0.16, 3.48, z + 0.16);
      m.finish = FINISH.granite;
    }
    const long = 1.62 * signShape('gatePanel');
    m.sign('gatePanel', [x + 0.23, 0.85, 12 + long / 2], [x + 0.23, 0.85, 12 - long / 2], [x + 0.23, 2.47, 12 - long / 2], [x + 0.23, 2.47, 12 + long / 2]);
    m.solids.push({ box: [x, 12, 0.6, 8.6, 2.6, 0] });
  }
  // the two stone tablets on the low wall beside the entering tower
  m.colour = [0.3, 0.29, 0.28];
  m.finish = FINISH.lines;
  m.param = 0.07;
  {
    const x = kerbAt(5, -1) - path - 0.02;
    for (const z of [3.6, 5.3]) m.quad([x, 0.6, z], [x, 0.6, z + 1.3], [x, 1.45, z + 1.3], [x, 1.45, z]);
  }
  entryDetails(m,kerbAt);
  return m.build();
}
