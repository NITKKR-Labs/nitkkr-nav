import { revealTrim } from './stonework.js';
import { clippedBed } from './shrubs.js';
// Measurements in metres, storeys from the pavement. Local +z faces the
// visitor, +x to their right. Geometry, furniture collisions, and lights go
// through exactly the same transform. Only the sign atlas is a texture.
import { FINISH, maker } from '../things/paint.js';
import { signShape } from '../things/signs.js';

export const rad = d => d * Math.PI / 180;
export const sRGB = hex => [16, 8, 0].map(s => (((hex >> s) & 255) / 255) ** 2.2);
export const WHITE = sRGB(0xf1ede4);
export const CREAM = sRGB(0xe6c7a8);
export const BRICK = sRGB(0xb44638);
export const BRASS = sRGB(0xaa8353);
export const STEEL = sRGB(0x879199);
export const INK = sRGB(0x282f33);
export const GLASS = sRGB(0x335366);
export const STONE = sRGB(0x9d9994);
export const tone = (c, k) => c.map(v => v * k);
export const ring = (x, z, radius, n = 24, angle = 0) => Array.from({ length: n }, (_, i) => {
  const a = angle + (i / n) * Math.PI * 2;
  return [x + radius * Math.cos(a), z + radius * Math.sin(a)];
});
export const rect = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];

export function kit(field) {
  const m = maker(field);
  const solids = [], open = [], seats = [];
  let pose = { x: 0, z: 0, turn: 0, c: 1, s: 0 };
  const world = (x, z) => [pose.x + x * pose.c + z * pose.s, pose.z - x * pose.s + z * pose.c];
  function at(x, z, angle, fn) {
    const old = pose;
    const [wx, wz] = world(x, z);
    const a = pose.turn + angle;
    pose = { x: wx, z: wz, turn: a, c: Math.cos(a), s: Math.sin(a) };
    m.at(x, z, angle, fn);
    pose = old;
  }
  const solid = (x, z, wide, deep, high, turn = 0) => {
    const [wx, wz] = world(x, z);
    const collider={x:wx,z:wz,wide,deep,high,turn:turn+pose.turn};
    solids.push(collider);
    return collider;
  };
  // Anchor the hips at the seat surface. Most local benches face +z.
  // Yaw uses the walker's -z convention, with zero looking north.
  const seat = (x, y, z, yaw = Math.PI) => {
    const [wx, wz] = world(x, z);
    const angle = yaw + pose.turn;
    seats.push({ x: wx, y, z: wz, yaw: Math.atan2(Math.sin(angle), Math.cos(angle)) });
  };
  const post = (x, z, radius, high) => {
    const [wx, wz] = world(x, z);
    solids.push({ x: wx, z: wz, radius, high });
  };
  const pass = (x, z, wide, deep) => open.push(rect(x, z, wide, deep).map(([u, v]) => world(u, v)));
  const draw = (colour, finish = FINISH.plain, param = 0, glow = 0) => {
    m.colour = colour; m.finish = finish; m.param = param; m.glow = glow;
    return m;
  };
  const box = (x, y, z, w, h, d, colour = WHITE, finish, param, glow) => {
    draw(colour,finish,param,glow);
    if(finish===FINISH.leaf&&Math.min(w,d)>.3&&Math.max(w,d)>1&&h>.16)
      return clippedBed(m,x,y,z,w,h,d,field.liteMaps);
    m.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, y > 0.07 ? '' : 'b');
  };
  const face = (x, y, z, w, h, colour, finish, param, glow) =>
    draw(colour, finish, param, glow).quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], x - w / 2, y);
  function sign(name, x, y, z, w, h = w / signShape(name), lit = false) {
    m.sign(name, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], lit);
  }
  // A lintel, reveal, sill and glazed bays. The fine mullions and mesh are
  // in the shader so a distant repeated window never costs bars of polygons.
  function windowBay(x, y, z, w, h, { colour = WHITE, pane = GLASS, pattern = 0, lit = 0.18, hood = 0.15, reveal = 0.105, barred = false } = {}) {
    box(x, y, z + reveal * 0.4, w, h, reveal, tone(colour, 0.61));
    revealTrim(api,x,y,z,w,h,colour,reveal);
    face(x, y + 0.08, z + reveal + 0.012, w - 0.15, h - 0.16, pane, FINISH.panes, barred ? -1 : pattern, lit);
    if (hood) {
      box(x, y + h, z + hood / 2, w + 0.19, 0.095, hood + 0.09, colour, FINISH.cement, 0.22);
      box(x, y - 0.055, z + reveal, w + 0.10, 0.064, reveal * 2.2, colour);
    }
  }
  function door(x, y, z, w = 3, h = 2.85, trim = WHITE, lit = .38) {
    windowBay(x, y, z + 0.04, w, h, { pane: tone(GLASS, .63), colour: trim, pattern: 2, lit, hood: 0 });
    box(x, y, z + 0.18, 0.046, h, 0.052, trim);
    box(x, y+.019, z+.209, w-.08, .034, .143, STEEL, FINISH.alloy, .29);
    for(const u of [.243,.265])box(x,y+.05,z+u,w-.126,.006,.009,INK);
    box(x, y + h * 0.8, z + 0.18, w, 0.065, 0.06, trim);
    for (const side of [-1, 1]) {
      box(x + side * w * 0.26, y, z + 0.19, 0.054, h * 0.8, 0.06, trim);
      box(x + side * w * 0.133, y + 0.042, z + 0.19, w * 0.246, 0.16, 0.055, STEEL, FINISH.alloy);
      for(const h0 of [.89,1.42])box(x+side*.125,y+h0-.038,z+.189,.086,.098,.023,INK,FINISH.enamel);
      draw(STEEL, FINISH.alloy).post(x + side * .125, z + 0.27, 0.019, 0.019, y + .84, y + 1.47, 6);
      for (const height of [.89, 1.42]) box(x + side * .125, y + height, z + 0.24, 0.04, 0.025, 0.1, STEEL, FINISH.alloy);
    }
  }
  function AC(x, y, z, w = .9) {
    box(x, y, z + .18, w, .57, .36, WHITE, FINISH.enamel, .1);
    const u = (w - .07)/2;
    draw(WHITE, FINISH.aircon, w).quad([x-u,y+.04,z+.368],[x+u,y+.04,z+.368],[x+u,y+.52,z+.368],[x-u,y+.52,z+.368]);
    for (const a of [-.32, .32]) box(x + a * w, y - .048, z + .18, .047, .05, .45, STEEL, FINISH.alloy, .3);
  }
  function downlight(x, y, z, w = .36, power = .45, reach = 6, colour = [1, .91, .76]) {
    box(x, y, z, w, .045, w > .8 ? .09 : w, colour, FINISH.lamp, 1.8);
    if (power) m.light([x, y - .04, z], { colour, power, reach, bare: false });
  }
  function pot(x, z, y = 0, r = .24, flowers = 0) {
    draw(sRGB(0x993e2b), FINISH.cement, .26).post(x, z, .67 * r, r, y, y + r * 1.55, 9, false);
    draw(sRGB(0xad5238)).post(x, z, r * 1.07, r * 1.07, y + r * 1.45, y + r * 1.69, 9);
    // Loose sprays rather than a solid cone. Start each leaf just inside
    // the pot. Its tip bends over the lip, with smaller upright ones in
    // the centre and older, darker growth at the outside.
    draw(sRGB(0x54382b),FINISH.cement,.56).post(x,z,.922*r,.913*r,y+1.678*r,y+1.703*r,9);
    const rotation=x*1.918+z*1.552;
    const green=sRGB(0x638436);
    for(let j=0;j<22;j++){
      const a=rotation+j*2.399963, dx=Math.sin(a)*r,dz=Math.cos(a)*r;
      const lift=1.27+.042*j+.34*Math.sin(4.1*j+rotation);
      const spread=1.63-.058*j;
      const base=y+r*1.688, mid=base+r*lift*.748;
      const k=spread*.64,w=.247+.103*Math.cos(j*2.76+rotation);
      const c=tone(green,.52+.027*j+.16*Math.sin(j*9.4-rotation));
      const bud=flowers>.51&&j>16&&j%3===0;
      draw(bud?sRGB(0xc8543b):c,FINISH.leaf,-1).quad(
        [x+dx*spread*.27,base,z+dz*spread*.27],
        [x+dx*k+dz*w,mid,z+dz*k-dx*w],
        [x+dx*spread,base+r*lift,z+dz*spread],
        [x+dx*k-dz*w,mid+r*.051,z+dz*k+dx*w]);
    }
  }
  function steps(x, z, w, levels = 3, rise = .085, run = .31, colour = STONE) {
    for (let i = 0; i < levels; i++) {
      const y = i * rise, at = z + (levels - i - .5) * run;
      box(x, y, at, w, rise, run + .001, colour, FINISH.granite);
      box(x, y + rise - .021, at + run * .5, w + .01, .021, .044, tone(colour, 1.28));
      if (y + rise > .05) solid(x, at, w, run, y + rise);
    }
  }
  function build() {
    const g = m.build();
    Object.assign(g.userData, { solids, open, seats });
    return g;
  }
  // A freestanding prop is transformed a second time by the things layer,
  // whose input collider records are local to its origin.
  function asThing() {
    const g=m.build();
    g.userData.seats=seats;
    g.userData.solids=solids.map(q=>q.radius ? {post:[q.x,q.z,q.radius,q.high]} :
      {box:[q.x,q.z,q.wide,q.deep,q.high,q.turn]});
    return g;
  }
  const api={ m, asThing, world, at, solid, seat, post, pass, draw, box, face, sign, windowBay, door, AC, pot, steps, downlight, build };
  return api;
}
