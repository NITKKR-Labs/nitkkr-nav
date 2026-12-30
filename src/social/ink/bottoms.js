import { BufferGeometry, Float32BufferAttribute, Uint8BufferAttribute, Vector3 } from 'three'

// Pattern dimensions are in mm. The conversion to bind-space metres happens once.
const V = (x, y, z) => new Vector3(x, y, z)
const span = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const lerp = (a, b, t) => a + (b - a) * t
function ease(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function piece() {
  const points = [], faces = [], stitches = []
  const vertex = p => points.push(p) - 1
  function triangle(a, b, c, dir) {
    if (dir > 0) faces.push(a, b, c)
    else faces.push(a, c, b)
  }
  function strip(a, b, dir, closed = false) {
    for (let i = 0; i < a.length - (closed ? 0 : 1); ++i) {
      const j = (i + 1) % a.length
      triangle(a[i], b[i], a[j], dir)
      triangle(a[j], b[i], b[j], dir)
    }
  }
  function surface(rows, dir, closed = false) {
    const ids = rows.map(row => row.map(vertex))
    for (let i = 1; i < ids.length; ++i) strip(ids[i - 1], ids[i], dir, closed)
    return ids
  }
  function cap(ring, dir) {
    const center = ring.reduce((p, i) => p.add(points[i]), V(0, 0, 0)).divideScalar(ring.length)
    const mid = vertex(center)
    for (let i = 0; i < ring.length; ++i) triangle(mid, ring[i], ring[(i + 1) % ring.length], dir)
  }
  function emit(b, id, joint, skin, shapeNormal) {
    const g = new BufferGeometry()
    g.setIndex(faces)
    g.setAttribute('position', new Float32BufferAttribute(points.flatMap(p => [p.x / 1000, p.y / 1000, p.z / 1000]), 3))
    if (stitches.length) {
      const ink = new Float32Array(points.length * 3)
      stitches.forEach((uv, i) => ink.set(uv, i * 3))
      g.setAttribute('aInk', new Float32BufferAttribute(ink, 3))
    }
    if (skin) {
      const indices = [], weights = []
      for (const p of points) {
        const [i, j, k, u, v] = skin(p)
        indices.push(i, j, k, 0)
        weights.push(1 - u - v, u, v, 0)
      }
      g.setAttribute('skinIndex', new Uint8BufferAttribute(indices, 4))
      g.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
    }
    g.computeVertexNormals()
    if (shapeNormal) {
      const n = new Vector3()
      const normals = g.attributes.normal
      for (let i = 0; i < points.length; ++i) {
        shapeNormal(n.fromBufferAttribute(normals, i), points[i])
        normals.setXYZ(i, n.x, n.y, n.z)
      }
    }
    b.append(g, id, joint)
  }
  return { points, vertex, strip, surface, cap, emit, stitches }
}

// Interpolate on the same triangles as the garment. A pocket stays on its
// curved support even where a crease cuts obliquely across the stitch line.
function sample(rows, r, c) {
  const i = Math.min(rows.length - 2, Math.floor(r))
  const j = Math.min(rows[i].length - 2, Math.floor(c))
  const v = r - i, u = c - j
  const [a, b] = rows[i].slice(j, j + 2), [d, e] = rows[i + 1].slice(j, j + 2)
  return u + v <= 1
    ? a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(d, v)
    : e.clone().multiplyScalar(u + v - 1).addScaledVector(b, 1 - v).addScaledVector(d, 1 - u)
}

// A turned edge on all four sides gives the inset panels thickness in profile.
function panel(part, rows, dir, lift, inset = 1) {
  const m = rows.length - 1, n = rows[0].length - 1
  const normal = rows.map((row, i) => row.map((_, j) => {
    const along = rows[Math.min(i + 1, m)][j].clone().sub(rows[Math.max(0, i - 1)][j])
    const across = row[Math.min(j + 1, n)].clone().sub(row[Math.max(0, j - 1)])
    return along.cross(across).normalize().multiplyScalar(dir)
  }))
  const top = part.surface(rows.map((row, i) => row.map((p, j) =>
    p.clone().addScaledVector(normal[i][j], typeof lift === 'number' ? lift : lift(i, j)))), dir)
  if (n === 5 && m === 4) top.forEach((line, i) => line.forEach((idx, j) => {
    part.stitches[idx] = [j / n, i / m, 1]
  }))
  const edge = [
    ...span(m, i => [i, 0]), ...span(n, j => [m, j]),
    ...span(m, i => [m - i, n]), ...span(n, j => [0, n - j]),
  ]
  // Separate the rim normals so the edge reads as a seam even in flat light.
  const rim = edge.map(([i, j]) => part.vertex(part.points[top[i][j]]))
  const under = edge.map(([i, j]) => part.vertex(rows[i][j].clone().addScaledVector(normal[i][j], -inset)))
  part.strip(rim, under, dir, true)
}

// The side seam has its own two close-set support columns. Both sides of the
// seat share the centre line, including the six edges under the crotch.
const columns = [...span(9, i => i), 8.8, 9, 9.2, ...span(14, i => 10 + i)]
const waistColumns = columns.slice(0, columns.indexOf(18) + 1)
const seam = i => i === 9 ? 2.6 : (i === 8.8 || i === 9.2 ? -0.7 : 0)
const seat = [
  // y, half width, front, back, transition from waist to leg cross-section
  [1068, 158,  95, -131, 0],
  [1071, 166, 104, -140, 0],
  [1067, 169, 107, -143, 0],
  [1031, 177, 110, -146, 0],
  [1027, 177, 110, -146, 0],
  [1025, 173, 107, -143, 0],
  [1000, 183, 110, -151, 0],
  [ 972, 194, 114, -160, 0],
  [ 943, 203, 118, -166, 0.07],
  [ 912, 208, 120, -167, 0.24],
  [ 884, 211, 119, -163, 0.61],
  [ 858, 213, 117, -158, 1],
]

function seatPoint(s, row, i) {
  const [y, w, front, back, split] = seat[row]
  const t = i * Math.PI / 18, a = (i - 3) * Math.PI / 12
  const r = (front - back) / 2, z = (front + back) / 2
  if (i > 18) {
    const bridge = (i - 18) * Math.PI / 6
    const bend = Math.cos(bridge)
    return V(0, y - 32 * Math.sin(bridge) ** 0.66, z - r * Math.SQRT1_2 * bend - 9 * bend ** 3)
  }
  const hip = Math.pow(Math.max(0, Math.sin(t)), 0.94)
  const leg = (Math.sin(a) + Math.SQRT1_2) / (1 + Math.SQRT1_2)
  const x = i === 0 || i === 18 ? 0 : w * lerp(hip, leg, split)
  const rise = (1 - split) * (3.5 - 5 * Math.cos(t))
  const bridge = 9 * split * ease(57, 0, x) * Math.cos(t)
  return V(s * (x + (row > 4 ? seam(i) : 0)), y + rise, z + r * lerp(Math.cos(t), Math.cos(a), split) + bridge)
}

// Off-axis cross sections let folds wrap from the shin into the back of the
// knee. The last rows roll back up the inside of each trouser cuff.
const leg = [
  // y, x, width radius, z, depth radius, tilt x/z, local fold [column, span, depth]...
  [828, 110, 108, -18, 130,  10,  -1],
  [808, 110, 108, -17, 127,  14,  -1, [ 2, 4,   2]],
  [785, 111, 108, -15, 124,  21,  -2, [ 3, 5,  -2]],
  [769, 112, 107, -14, 123,  24,  -3, [ 3, 4,   1], [16, 3, -4]],
  [747, 113, 106, -13, 121,  22,  -3, [ 6, 3,  -4]],
  [716, 114, 105, -12, 119,   2,  -2, [ 5, 4,  -4], [18, 3, -4]],
  [685, 114, 103, -10, 117, -16,  -1, [ 5, 3,  -6], [18, 3, -6]],
  [647, 115, 102,  -8, 114, -23,  -4, [ 4, 4,  -5], [15, 3, -4]],
  [627, 115, 101,  -6, 112, -27,  -5, [ 4, 4,  -3]],
  [609, 115, 100,  -5, 111, -29,  -5, [ 5, 4,  -4], [14, 5,  3]],
  [589, 116, 100,  -4, 110, -26,  -4],
  [571, 116,  99,  -3, 110, -22,  -2, [15, 6,  -6], [ 7, 3,  2]],
  [557, 116,  98,  -1, 110, -17,   0, [15, 5,   1], [ 8, 4, -1]],
  [544, 115,  98,   1, 110, -12,   1, [15, 5,   4], [ 8, 4, -4]],
  [522, 114,  97,   1, 108,  -1,  -1, [14, 6,  -8], [ 8, 4,  3]],
  [507, 113,  96,  -1, 107,   6,  -4, [15, 5,  -3], [ 3, 5, -5]],
  [493, 113,  96,  -3, 106,  14,  -7, [16, 5,   3], [ 2, 5,  -7]],
  [474, 113,  96,  -4, 105,  19,  -6, [ 2, 4,   4], [10, 3, -4]],
  [460, 114,  95,  -7, 104,  21,  -5, [ 4, 4,  -2], [10, 3, -1]],
  [445, 114,  94,  -9, 104,  22,  -4, [ 4, 3,  -5], [10, 3,  3]],
  [404, 115,  93, -14, 103,  31,  -9, [ 4, 3,  -4], [14, 3,  1]],
  [366, 116,  93, -17, 101,  40, -13, [ 5, 3,  -5], [18, 3, -5]],
  [303, 117,  94, -19, 100,  26,  -8, [ 7, 4,  -6], [17, 3, -5]],
  [253, 116,  96, -21, 100,  -9,  -3, [ 1, 5,   5], [11, 4, -6]],
  [238, 115,  97, -21,  99, -21,  -7, [ 2, 4,  -3], [11, 4,  2]],
  [224, 114,  97, -21,  98, -29,  -4, [ 3, 6, -10], [11, 4,  5]],
  [207, 115,  99, -19, 101, -31,  -2, [ 3, 5,   4], [14, 5, -7]],
  [184, 117,  93, -20,  99, -20,  -2, [ 8, 5,  -8], [13, 6,  5]],
  [161, 117,  97, -18, 100,  -2,   0, [ 7, 5,   5], [15, 5, -9]],
  [141, 116,  97, -19,  96,  10,   4, [ 1, 5, -13], [10, 4,  5]],
  [125, 115,  91, -17,  95,  11,   8, [ 3, 5,   2], [10, 4, -6]],
  [104, 114,  86, -17,  94,   5,  11],
  [ 99, 114,  89, -17,  96,   5,  11],
  [ 88, 114,  87, -17,  95,   5,  11],
  [ 86, 114,  81, -17,  90,   5,  11],
  [102, 114,  78, -17,  87,   4,  11],
  [147, 114,  56, -24,  70,   2,   4],
]

function legPoint(s, row, i) {
  const [y, x, w, z, d, tilt, pitch, ...folds] = leg[row]
  const a = (i - 3) * Math.PI / 12, u = Math.sin(a), v = Math.cos(a)
  const cuff = ease(175, 105, y) * Math.max(0, v) ** 3
  const heel = 23 * ease(230, 118, y) * Math.max(0, -v) ** 1.5
  let tuck = seam(i) * ease(leg.length - 2, leg.length - 5, row)
  for (const [center, width, depth] of folds) {
    const delta = Math.abs(i - center - (s < 0 ? 0.45 : 0))
    tuck += depth * ease(width, 0, Math.min(delta, 24 - delta))
  }
  const roll = 5 * Math.sin(a * 2 + 0.02 * y) * Math.sin(Math.PI * row / (leg.length - 1))
  return V(s * (x + (w + tuck) * u), y + tilt * u + pitch * v + 23 * cuff + s * roll, z + (d + tuck) * v - heel)
}

// Nearly constant pull across the broad part of a fold, easing only the
// outer tenth at either edge. This keeps one row from taking the full bend.
function glide(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  if (t < 0.1) return t * t / 0.18
  if (t > 0.9) return 1 - (1 - t) ** 2 / 0.18
  return (t - 0.05) / 0.9
}

function clothSkin(J, { x, y, z }) {
  const [thigh, calf, foot] = x >= 0
    ? [J.thigh_l, J.calf_l, J.foot_l] : [J.thigh_r, J.calf_r, J.foot_r]
  if (y < 300) return [calf, foot, 0, 0.98 * glide(259, 111, y - 0.035 * z), 0]
  if (y < 670) {
    // The front hugs the kneecap. The back needs more room to gather.
    const arc = ease(0, 100, z)
    return [thigh, calf, 0, lerp(glide(670, 350, y), ease(644, 448, y), arc), 0]
  }
  // The sides share a curved centre seam at the seat. Below its low
  // point, let each inseam peel away gradually onto its own thigh.
  const shared = glide(670, 825, y) * (1 - ease(0, 95, Math.abs(x)))
  const spread = 0.5 * (1 - shared) * Math.sign(x)
  const pull = 1 - ease(741, 1024, y + 16 * ease(85, 0, Math.abs(x)))
  return [J.pelvis, J.thigh_l, J.thigh_r, pull * (0.5 + spread), pull * (0.5 - spread)]
}

// Smooth the little fan of normals where the front seam bends underneath.
// A sharp transition here reads as a black triangle on light denim.
function softSeat(n, { x, y, z }) {
  if (y > 803 && y < 914 && z > 0 && Math.abs(x) < 72) {
    const soft = ease(72, 5, Math.abs(x)) * ease(915, 873, y) * ease(12, 59, z)
    n.y *= 1 - 0.58 * soft
    n.z += 0.23 * soft
    n.normalize()
  }
}

function trousers(b, J, P) {
  const denim = piece(), loops = piece(), pockets = piece(), lips = piece(), button = piece()
  const center = new Map(), waist = []
  for (const s of [1, -1]) {
    const hips = seat.map((_, r) => (r === seat.length - 1 ? columns : waistColumns).map(i => seatPoint(s, r, i)))
    const rings = hips.map((row, r) => row.map((p, j) => {
      if (j > 0 && j < waistColumns.length - 1) return denim.vertex(p)
      const key = r * columns.length + j
      if (!center.has(key)) center.set(key, denim.vertex(p))
      return center.get(key)
    }))
    waist.push(...(s > 0 ? rings[0] : rings[0].slice(1, -1).reverse()))
    for (let i = 1; i < rings.length; ++i) denim.strip(rings[i - 1], rings[i], s)
    let last = rings.at(-1)
    for (let r = 0; r < leg.length; ++r) {
      const row = columns.map(i => denim.vertex(legPoint(s, r, i)))
      denim.strip(last, row, s, true)
      last = row
    }
    denim.cap(last, -s)

    const at = (r, c) => sample(hips, r, c)
    for (const c of [2.45, 10, 17.35]) {
      const band = [1.05, 1.8, 2.4, 3.65, 4.55, 5.24].map(r =>
        [-1, 1].map(sign => at(r, c + sign * (c === 10 ? 1.2 : 0.23))))
      panel(loops, band, s, i => [2, 4.7, 6, 6, 4.5, 2][i], 1.5)
    }
    const mouth = [
      [5, 3.5, 0, 0.21], [6, 3.61, 0.06, 0.21], [6.5, 3.86, 0.11, 0.18],
      [6.91, 4.4, 0.2, 0.1], [7.06, 5, 0.21, 0.03], [7.2, 6, 0.21, 0.02],
      [7.32, 7, 0.21, 0.02], [7.44, 8, 0.21, 0.02], [7.5, 9, 0.21, 0],
    ]
    panel(lips, mouth.map(([r, c, dr, dc]) => [at(r, c), at(r - dr, c + dc)]), s, 3.2)

    const patch = [7.45, 8, 9, 10, 10.95].map((r, i) => span(6, j => {
      const corner = Math.abs(j / 5 - 0.5) * 2
      return at(r - (i === 4 ? 0.87 * corner : 0.17 * (1 - j / 5)), 14 + j - i * 0.06)
    }))
    panel(pockets, patch, s, i => [5, 4.8, 4.6, 4, 2.5][i])
    panel(lips, [7.38, 7.78].map(r => span(6, j => at(r - 0.17 * (1 - j / 5), 14 + j))), s, 6.8)
    if (s > 0) {
      const fly = [
        [5, 0.72, 0, 0.12], [6, 0.73, 0, 0.12], [7, 0.71, 0, 0.12],
        [8, 0.61, 0.04, 0.11], [8.6, 0.39, 0.08, 0.08], [8.85, 0.09, 0.13, 0.02],
      ]
      panel(denim, fly.map(([r, c, dr, dc]) => [at(r, c), at(r + dr, c + dc)]), 1, 2)
    }
  }
  denim.cap(waist, 1)
  const stud = button.surface([[6.3, 114], [8, 112], [8, 104]].map(([r, z]) => span(12, i =>
    V(r * Math.cos(i * Math.PI / 6), 1047 + r * Math.sin(i * Math.PI / 6), z))), 1, true)
  button.cap(stud[0], 1)
  for (const [part, id] of [[denim, P.TROUSER], [pockets, P.CARGO], [lips, P.FLAP]]) {
    part.emit(b, id, J.pelvis, p => clothSkin(J, p), part === denim ? softSeat : undefined)
  }
  loops.emit(b, P.LOOP, J.pelvis)
  button.emit(b, P.STUD, J.pelvis)
}

// Sections from heel to toe. The last widens under the ball, then rolls up
// at the toe. The rubber and padded upper share the same perimeter.
const last = [
  // z, half width, lateral shift, tread, welt, crown
  [-125, 13,  0,  6, 40,  38],
  [-120, 31,  0,  1, 40, 103],
  [-109, 46,  0,  0, 40, 132],
  [ -90, 51,  0,  0, 40, 146],
  [ -61, 52,  0,  0, 40, 151],
  [ -32, 51,  1,  1, 39, 156],
  [  -4, 51,  2,  3, 38, 150],
  [  17, 53,  3,  4, 37, 137],
  [  38, 56,  4,  3, 36, 118],
  [  58, 60,  5,  0, 36, 106],
  [  78, 63,  6,  0, 35,  96],
  [  99, 64,  6,  0, 35,  88],
  [ 119, 63,  5,  1, 36,  83],
  [ 138, 59,  4,  3, 38,  80],
  [ 153, 51,  3,  6, 41,  74],
  [ 165, 35,  2, 10, 44,  62],
  [ 170, 15,  1, 13, 46,  44],
]

function sole(base, tread, s) {
  const sections = last.map(([z, w, dx, floor, rim], i) => {
    const end = i === 0 || i === last.length - 1
    const side = [
      [0.59, floor + (end ? -1.1 : 3.4)], [0.68, floor - (end ? 0.6 : 0)], [0.82, floor], [0.95, floor + 2],
      [1, floor + 7], [0.99, rim - 5], [0.944, rim], [0.79, rim + 1],
    ]
    return [-1, 1].flatMap(sign => (sign < 0 ? side : side.slice().reverse())
      .map(([x, y]) => V(s * (113 + dx + sign * w * x), y, z)))
  })
  const rings = base.surface(sections, s, true)
  for (const [ring, dir] of [[rings[0], s], [rings.at(-1), -s]]) {
    base.strip(ring.slice(0, 8), ring.slice(8).reverse(), -dir)
  }
  // The inset pads sit above the ground-contact rails.
  for (let i = 1; i < last.length - 2; ++i) {
    const row = [i, i + 1].map(r => [sections[r][0], sections[r].at(-1)])
    panel(tread, [0.06, 0.94].map(t => [0.03, 0.97].map(u => sample(row, t, u))), -s, 2.2, 0.5)
  }
}

function lace(part, upper, s, r) {
  const cord = span(9, j => {
    const c = 3.36 + j * 0.91
    const p = sample(upper, r, c)
    const forward = sample(upper, r + 0.13, c).sub(sample(upper, r - 0.13, c)).normalize()
    const across = sample(upper, r, c + 0.15).sub(sample(upper, r, c - 0.15))
    const up = forward.clone().cross(across).normalize().multiplyScalar(s)
    const height = [0.5, 4.5, 5.9, 6, 6, 6, 5.9, 4.5, 0.5][j]
    return span(6, k => {
      const a = Math.PI * k / 3
      return p.clone().addScaledVector(up, height + 3.5 * Math.cos(a)).addScaledVector(forward, 7 * Math.sin(a))
    })
  })
  const rings = part.surface(cord, -s, true)
  part.cap(rings[0], -s)
  part.cap(rings.at(-1), s)
}

function sneaker(b, J, P, s) {
  const base = piece(), tread = piece(), upper = piece(), laces = piece()
  sole(base, tread, s)
  const arch = last.map(([z, w, dx, , rim, height]) => span(15, j => {
    const a = (j - 7) * Math.PI / 14
    const h = Math.cos(a) ** 0.84
    const inset = 3.6 * ease(145, 170, z)
    return V(s * (113 + dx + w * Math.sin(a) * (0.96 - 0.055 * h)), lerp(rim - 3.5, height, h), z - inset)
  }))
  upper.surface(arch, s)
  const at = (r, c) => sample(arch, r, c)
  const tongue = [
    [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3.2],
    [12, 3.4], [13, 3.3], [14, 2.65], [14.45, 1.55],
  ]
  panel(base, tongue.map(([r, w]) => span(7, j => at(r, 7 + (j - 3) * w / 3))), s, 3)
  const toe = span(8, i => span(15, j => {
    const start = 15.16 - 4.5 * Math.abs((j - 7) / 7) ** 2.45
    return at(lerp(start, 15.96, i / 7), j)
  }))
  panel(base, toe, s, 3.2)
  for (const side of [1, -1]) {
    const quarter = [5.2, 6, 7, 8, 8.6].map((r, i) => span(4, j => {
      const u = j / 3
      const high = 3.9 + 0.44 * Math.abs(i - 2)
      return at(r + 1.08 * (1 - u), 7 + side * lerp(high, 7, u))
    }))
    panel(base, quarter, side * s, 2.8)
  }
  for (const r of [7.84, 8.85, 9.88, 10.9]) lace(laces, arch, s, r)

  const foot = s > 0 ? J.foot_l : J.foot_r
  const ball = s > 0 ? J.ball_l : J.ball_r
  // The rubber below the ball stays flat through a heel rise. Let the
  // softer upper bend across a longer section behind the toe box.
  const skin = p => {
    const flex = ease(10, 71, p.y)
    return [foot, ball, 0, ease(16 + 30 * flex, 59 + 70 * flex, p.z), 0]
  }
  for (const [part, id] of [[base, P.SHOE], [upper, P.OVERLAY], [laces, P.LACE], [tread, P.TRIM]]) {
    part.emit(b, id, foot, skin)
  }
}

export function bottoms(b, J, P) {
  trousers(b, J, P)
  sneaker(b, J, P, 1)
  sneaker(b, J, P, -1)
}
