// Roads do not extend all the way to most doors and sports fields. Test
// the links to them against the same stationary bodies as the walker.
// Only blocked links need a local search, when planning or rerouting.
const CELL = 5;
const PAD = .42; // 28 cm capsule, 2 cm controller skin, 12 cm steering room
const steps = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

// Small priority queue shared by the campus road graph and local searches.
export class Frontier {
  values = [];
  push(value, score) {
    const q = this.values;
    let i = q.length;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (q[p].score <= score) break;
      q[i] = q[p];
      i = p;
    }
    q[i] = { value, score };
  }
  pop() {
    const q = this.values;
    if (!q.length) return null;
    const first = q[0], last = q.pop();
    if (q.length) {
      let i = 0;
      while (i * 2 + 1 < q.length) {
        let j = i * 2 + 1;
        if (j + 1 < q.length && q[j + 1].score < q[j].score) j++;
        if (last.score <= q[j].score) break;
        q[i] = q[j];
        i = j;
      }
      q[i] = last;
    }
    return first.value;
  }
}

function intersects(s, ax, az, dx, dz) {
  const x = ax - s.x, z = az - s.z;
  if (s.r) {
    const f = Math.max(0, Math.min(1, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)));
    return (x + f * dx) ** 2 + (z + f * dz) ** 2 < s.r * s.r;
  }
  // Separating axes of a segment and an oriented box. Includes endpoints
  // and thin fences even when neither end of a step lies inside the box.
  const u = x * s.c - z * s.n, v = x * s.n + z * s.c;
  const du = dx * s.c - dz * s.n, dv = dx * s.n + dz * s.c;
  return Math.abs(2 * u + du) < 2 * s.w + Math.abs(du)
    && Math.abs(2 * v + dv) < 2 * s.d + Math.abs(dv)
    && Math.abs(u * dv - v * du) <= s.w * Math.abs(dv) + s.d * Math.abs(du);
}

export function createPassages({
  solids, trees, trunkOf, hedgeRuns, flowerRuns, buildings, open, inRing, water,
}) {
  const bins = new Map();
  const cell = v => Math.floor(v / CELL);
  function put(s, rx, rz) {
    for (let j = cell(s.z - rz); j <= cell(s.z + rz); j++) {
      for (let i = cell(s.x - rx); i <= cell(s.x + rx); i++) {
        const key = i + j * 1024;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(s);
      }
    }
  }
  function disk(x, z, radius) {
    const r = radius + PAD;
    put({ x, z, r }, r, r);
  }
  function box(x, z, wide, deep, turn) {
    const c = Math.cos(turn), n = Math.sin(turn);
    const w = wide / 2 + PAD, d = deep / 2 + PAD;
    put({ x, z, w, d, c, n }, w * Math.abs(c) + d * Math.abs(n), w * Math.abs(n) + d * Math.abs(c));
  }
  function wall(ax, az, bx, bz, depth) {
    const len = Math.hypot(bx - ax, bz - az);
    if (len > .001) box((ax + bx) / 2, (az + bz) / 2, len, depth, Math.atan2(az - bz, bx - ax));
  }
  for (const s of solids) {
    if (s.high <= .30 || s.lowEnd !== undefined) continue;
    if (s.radius !== undefined) disk(s.x, s.z, s.radius);
    else box(s.x, s.z, s.wide, s.deep, s.turn);
  }
  for (const t of trees) {
    const r = trunkOf(t);
    if (r) disk(t[0], t[1], r);
  }
  // Prefer a path through the openings, even though the player can
  // physically part the leaves. GPS directions should stay on the path.
  for (const [a,b,c,d] of [...hedgeRuns, ...flowerRuns]) wall(a,b,c,d,.7);
  for (const b of buildings) for (const ring of [b.footprint, ...(b.holes ?? [])]) {
    ring.forEach(([a,b], i) => {
      const [c,d] = ring[(i + 1) % ring.length];
      if (!open.some(o => inRing((a+c)/2, (b+d)/2, o))) wall(a,b,c,d,.3);
    });
  }
  for (const { polygon } of water) polygon.forEach((p,i) => wall(...p, ...polygon[(i+1) % polygon.length], .2));

  function free(ax, az, bx = ax, bz = az) {
    const dx = bx - ax, dz = bz - az;
    // A long diagonal visits only the cells along it, not every tree in
    // the rectangle spanned by its ends.
    if (Math.abs(dx) > CELL*2 && Math.abs(dz) > CELL*2) {
      const x = (ax+bx)/2, z = (az+bz)/2;
      return free(ax,az,x,z) && free(x,z,bx,bz);
    }
    const i0 = cell(Math.min(ax,bx)), i1 = cell(Math.max(ax,bx));
    const j0 = cell(Math.min(az,bz)), j1 = cell(Math.max(az,bz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const bin = bins.get(i + j * 1024);
      if (bin) for (const s of bin) if (intersects(s, ax, az, dx, dz)) return false;
    }
    return true;
  }

  // The player may be standing right against a wall when asking the way.
  function near(p) {
    if (free(...p)) return p;
    for (let r = .17; r < 3; r += .17) for (let i = 0; i < 16; i++) {
      const q = [p[0] + r * Math.cos(i*Math.PI/8), p[1] + r * Math.sin(i*Math.PI/8)];
      if (free(...q)) return q;
    }
    return p;
  }
  function follow(points) {
    const line = [near(points[0])];
    for (let i = 1; i < points.length; i++) {
      const start = line.at(-1);
      while (i < points.length-1 && !free(...points[i])) i++;
      const end = near(points[i]);
      if (free(...start,...end)) {
        line.push(end);
        continue;
      }
      const long = Math.hypot(start[0]-end[0],start[1]-end[1]) > 150;
      const bypass = (long ? search(start, end, free, 1.65, 36) : null)
        ?? search(start, end, free, .85, 24)
        ?? search(start, end, free, 1.2, 110)
        ?? search(start, end, free, .48, 36);
      // A road node may lie behind a closed boundary. Try the next link
      // from here instead of drawing through that barrier.
      if (!bypass) continue;
      line.push(...bypass);
    }
    return line;
  }
  return { follow, free };
}

// A* in a window around a single blocked stretch. Test whole strides so a
// diagonal crossing a railing can never skip to the far side. Once a way
// through is found, join visible corners directly for smooth directions.
function search([ax,az], end, free, step, pad) {
  const [bx,bz] = end;
  const left = Math.ceil((Math.max(0,ax-bx) + pad) / step);
  const top = Math.ceil((Math.max(0,az-bz) + pad) / step);
  const width = left + 1 + Math.ceil((Math.max(0,bx-ax) + pad) / step);
  const height = top + 1 + Math.ceil((Math.max(0,bz-az) + pad) / step);
  const x = i => ax + (i % width - left) * step;
  const z = i => az + (Math.floor(i / width) - top) * step;
  const dist = new Float64Array(width * height).fill(Infinity);
  const prev = new Int32Array(width * height).fill(-1);
  const closed = new Uint8Array(width * height);
  const queue = new Frontier();
  const first = top * width + left;
  dist[first] = 0;
  queue.push(first, 0);
  for (let i; (i = queue.pop()) !== null;) {
    if (closed[i]) continue;
    closed[i] = 1;
    const u = x(i), v = z(i);
    // Check distant sight lines sparsely. Near the target try every node
    // so a gate that happens to fall between grid points is usable.
    if ((Math.abs(u-bx) + Math.abs(v-bz) < 5 || i % 53 === 0) && free(u,v,bx,bz)) {
      const path = [end];
      for (let j = i, next = i; j !== -1; next = j, j = prev[j]) {
        const p = [x(j),z(j)];
        if (!free(...p,...path.at(-1))) path.push([x(next),z(next)]);
      }
      return path.reverse();
    }
    for (const [dx,dz] of steps) {
      const j = i + dx + dz * width;
      if (closed[j] !== 0 || i % width + dx < 0 || i % width + dx >= width) continue;
      const d = dist[i] + (dx && dz ? Math.SQRT2 : 1) * step;
      if (d >= dist[j]) continue;
      const a = x(j), b = z(j);
      if (!free(u,v,a,b)) {
        if (!free(a,b)) closed[j] = 1;
        continue;
      }
      prev[j] = i;
      dist[j] = d;
      queue.push(j, d + 1.08 * Math.hypot(a-bx,b-bz));
    }
  }
  return null;
}
