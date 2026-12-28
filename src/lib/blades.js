// Instanced grass follows the camera in rings. Tile buffers store occupied
// cell numbers. The shader derives each blade's shape and pigment from its
// world cell, so the same plant is there when the visitor comes back.
import * as THREE from 'three';
import { COMMON, FIRE_RAMP, LEAF_LIGHT } from './glsl.js';
import { grassWindow,groupCells } from './grass-window.js';
import { mulberry } from './noise.js';

/** cell: metres between blades. tile × tiles: the square of ground a ring covers. fade: in from, to; out from, to. */
export const RINGS = [
  { name: 'near', cell: 0.05, tile: 3, tiles: 6, rows: 4, sub: 2, fade: [-2, -1, 2.8, 6], width: 1, tops: 0 },
  { name: 'mid', cell: 0.09, tile: 7.2, tiles: 8, rows: 4, sub: 1, fade: [2.8, 6, 13, 21.6], width: 2.0, tops: 0.05 },
  { name: 'wide', cell: 0.2, tile: 16, tiles: 8, rows: 3, sub: 1, fade: [13, 21.6, 34, 48], width: 4.6, tops: 0.22 },
  { name: 'far', cell: 0.625, tile: 40, tiles: 8, rows: 3, sub: 3, fade: [34, 48, 96, 120], width: 10, tops: 0.4 },
];

const vertex = /* glsl */ `
${COMMON}
in vec2 aCell;
uniform float uCell;
uniform vec4 uFade;
uniform float uWidth;
uniform float uSalt;
uniform float uRows;
uniform float uCastInk;
uniform float uHeight;      // metres, a tall blade in good ground
uniform float uTops;        // 0 for a ring of single blades; more where one blade stands for many and you mostly see their tops

out vec3 vWorld;
out vec3 vNormal;
out vec3 vAcross;
out vec3 vAlbedo;
out vec4 vMisc;   // side, up, gloss, heat
out vec2 vLight;  // cloud shade, fire light

// where a seed stalk's rows sit: most of them in the head
float stalkRow(float t) {
  float k = t * (uRows - 1.0);
  if (uRows > 6.5) {
    float r[8] = float[8](0.0, 0.3, 0.55, 0.74, 0.8, 0.87, 0.94, 1.0);
    return r[int(k + 0.5)];
  }
  if (uRows > 3.5) {
    float r[4] = float[4](0.0, 0.76, 0.88, 1.0);
    return r[int(k + 0.5)];
  }
  return t;
}

void main() {
  float side = position.x;
  float t = position.y;
  float sub = position.z;
  vec2 origin = modelMatrix[3].xz;
  vec2 cell = floor(origin / uCell + 0.5) + aCell;
  vec4 r = cellRand(cell, uSalt + sub * 7.0);
  vec4 q = cellRand(cell, uSalt + 31.0 + sub * 7.0);
  vec2 xz = (cell + r.xy) * uCell;
  // A second shoot from the same tuft starts a few millimetres away.
  if (uWidth<1.5 && sub>.5) {
    vec2 root=cellRand(cell,uSalt).xy;
    xz=(cell+mix(root,r.xy,.36))*uCell;
  }
  float dist = distance(xz, uCamPos.xz);
  float keep = (uFade.y < 0.0 ? 1.0 : smoothstep(uFade.x, uFade.y, dist)) * (1.0 - smoothstep(uFade.z, uFade.w, dist));
  float live = smoothstep(0.0, 0.18, keep - q.x * 0.82);
  vec4 m = planting(xz);
  float growth = m.g;
  // Road margins and the dry bank carry occasional short groups of
  // shoots. A shared seed keeps a tuft together as density falls away.
  if(uRealism>.5 && growth<.62) {
    float bunch=hash12(floor(xz*4.7));
    growth*=mix(.28+.79*bunch,1.,smoothstep(.17,.62,growth));
  }
  live *= smoothstep(.024*uRealism, 0.22, growth - q.y * 0.78);
  if (live <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 suv = stateUv(xz);
  vec4 st = texture(tState, suv);
  vec4 fr = texture(tFire, suv);
  vec2 bend = (st.rg * 255.0 - 128.0) / 127.0;
  float flat_ = min(length(bend), 1.0);
  float cutH = st.b + (q.y - 0.5) * 0.024;
  // stubble is too short and stiff to tread flat: trodden, mown ground was showing as pale combed stripes
  bend *= smoothstep(0.08, 0.26, st.b);
  flat_ = min(length(bend), 1.0);
  float charred = smoothstep(0.12, 0.7, fr.g + (q.x - 0.5) * 0.3);
  float heat = fr.r;

  // neighbours share a look: a clump is one texel of white noise, its edge broken up blade by blade
  vec4 cl = texture(tWhite, (xz + (r.zw - 0.5) * 0.34) / (0.44 * 256.0));
  float dry = smoothstep(0.3, 0.7, m.r + (q.z - 0.5) * 0.5 + (cl.g - 0.5) * 0.26);
  bool stalk = uRows > 3.5 && q.w < 0.012 + 0.045 * m.r;
  float h = uHeight * mix(0.5, 1.0, cl.r) * mix(0.7, 1.22, r.z) * mix(0.7, 1.0, growth) * (1.0 + 0.7 * m.b) * mix(0.55, 1.0, live);
  if (stalk) h *= 1.5;
  // (broad patches: long, deeper grass in some, short sunlit grass in others)
  float patchT = (textureLod(tStrokes, xz.yx / 27.0 + 0.37, 0.0).r - 0.5) * 0.7 + (textureLod(tStrokes, xz / 95.0 + 0.11, 0.0).r - 0.5) * 0.9;
  h *= tallAt(xz) * mix(1.32, 0.78, clamp(0.5 + patchT * 1.5, 0.0, 1.0));
  h *= 1.0 + 0.3 * uTops;
  h *= 1.0 - 0.8 * charred;
  h *= mix(1.0,.37+.25*dry+cl.b*.16,uRealism) * (1.0-.75*uSnow);
  float tuft=mix(1.,smoothstep(.02,.51,growth),uRealism);
  h*=.21+.79*tuft;

  float gy = groundAt(xz);
  vec3 base = vec3(xz.x, gy, xz.y);

  // which way it leans, and how far, as an angle from upright
  float yaw = (cl.b * 0.45 + r.w * 0.55) * TAU;
  vec2 L = vec2(cos(yaw), sin(yaw)) * mix(0.22, 0.85, q.z) * (stalk ? 0.3 : 1.0);
  float gust = gustAt(xz);
  float U = uWind.z;
  float flutter = sin(r.w * 40.0 + uTime * (5.0 + 4.0 * r.z)) * (0.028 + 0.013 * U);
  flutter*=1.-.52*uCastInk;
  L += uWind.xy * (U * mix(0.028, 0.105, gust) + flutter * 0.6) + vec2(-uWind.y, uWind.x) * flutter * 0.5;
  L += vec2(sin(uTime * 0.7 + r.x * 30.0), cos(uTime * 0.6 + r.y * 30.0)) * 0.03;
  for (int i = 0; i < 6; i++) {
    vec4 p = uPushers[i];
    if (p.w <= 0.0) continue;
    vec2 d = xz - p.xz;
    float dd = length(d);
    float k = (1.0 - smoothstep(p.w * 0.7, p.w * 1.9, dd)) * (1.0 - smoothstep(gy + h * 0.5, gy + h + 0.12, p.y - p.w));
    L += d / max(dd, 1e-3) * k * 0.95;
  }
  L*=1.+(.31+.22*cl.b)*uRealism;
  L = L * (1.0 - 0.8 * flat_) + bend * 1.42;
  L *= 1.0 + 0.9 * charred;
  float lean = length(L);
  vec2 dir = L / max(lean, 1e-4);
  lean = min(lean, 1.5);
  float theta0 = lean * mix(0.25, 0.82, flat_);
  float A = lean - theta0;

  // cut: the blade stops where the edge went through it
  float top = A > 1e-3 ? h * (sin(theta0 + A) - sin(theta0)) / A : h * cos(theta0);
  float sCut = clamp(cutH / max(top, 1e-3), 0.0, 1.0);
  bool isCut = sCut < 0.995;
  float s = (stalk ? stalkRow(t) : t) * sCut;

  float w = uWidth * 0.0115 * mix(0.72, 1.3, r.x) * (uWidth < 1.5 ? 2.1 : uWidth < 3.0 ? 1.45 : 1.0);
  // A few broader tapering strokes carry a margin at walking speed.
  // Leave the surveyed roots, lawn height and hardscape mask unchanged.
  w *= mix(1.0, (.31+.13*cl.a+.34*uTops)*(1.-.29*s), uRealism*(1.-.49*uCastInk));
  w*=.46+.54*tuft;
  if (stalk) w *= s < 0.78 ? 0.22 : 0.22 + 0.62 * sin(3.14159 * (s - 0.78) / 0.22);
  else w *= min(1.0, (1.0 - s) * 3.2) * (0.72 + 0.28 * (1.0 - s));
  w *= (1.0 - 0.45 * charred) * mix(0.5, 1.0, live);
  // stubble is the thick foot of the blade
  if (isCut) w *= 1.0 + 0.7 * (1.0 - sCut);

  float phi = theta0 + A * s;
  float along = A > 1e-3 ? h * (cos(theta0) - cos(phi)) / A : h * s * sin(theta0);
  float rise = A > 1e-3 ? h * (sin(phi) - sin(theta0)) / A : h * s * cos(theta0);
  vec3 tangent = vec3(dir.x * sin(phi), cos(phi), dir.y * sin(phi));
  vec3 across = vec3(-dir.y, 0.0, dir.x);
  // turned partly to face the camera, so a blade seen edge on doesn't vanish
  vec3 toCam = normalize(uCamPos - base);
  vec3 facing = cross(tangent, toCam);
  float fl = length(facing);
  if (fl > 1e-3) {
    facing /= fl;
    across = normalize(mix(across, facing * (dot(facing, across) < 0.0 ? -1.0 : 1.0), 0.68));
  }
  vec3 world = base + vec3(dir.x * along, rise, dir.y * along) + across * side * w * 0.5;

  vWorld = world;
  vAcross = across;
  vNormal = cross(across, tangent);

  float open = max(1.0 - smoothstep(0.1, 0.4, st.b), charred);
  float up = mix(clamp(rise / (uHeight * 0.85), 0.0, 1.0), 0.8, open * 0.8);
  // a tuft stands for many blades, and of those you mostly see the tops
  float sc = mix(s, 1.0, uTops);
  up = max(up, uTops * 1.2);
  vec3 col = grassColor(dry * (1.0 - 0.5 * m.b), sc);
  col *= mix(0.88, 1.14, cl.a) * mix(0.94, 1.06, q.z) * (1.0 + 0.3 * gust * min(U / 6.0, 1.0));
  // some clumps are yellower, some bluer: more than one kind of grass grows here
  col *= mix(vec3(1.08, 1.0, 0.82), vec3(0.9, 1.0, 1.08), cl.g);
  col *= meadowTint(xz);
  // each blade is a stroke of the brush and takes the tone of the dab it stands in: light dabs yellower, dark bluer
  float dab = (textureLod(tStrokes, xz / 6.0, 0.0).r - 0.5) * 0.5 + patchT;
  // only some blades are drawn: one in a dozen is a darker stroke, one in fifteen catches the light
  float tone = 0.58 + dab * 0.7 + (cl.a - 0.5) * 0.08 + (sc - 0.6) * 0.1 + 0.1 * gust * min(U / 6.0, 1.0);
  tone += q.z < 0.045 ? -0.26 : q.z > 0.965 ? 0.18 : 0.0;
  float rel = slopeRel(landNormal(xz));
  tone += (rel - 0.5) * 0.6;
  // the grass nearest you is the picture's foreground, and a tone deeper
  tone -= 0.2 * (1.0 - smoothstep(1.5, 9.0, dist));
  col = meadowGreen(tone) * mix(vec3(1.0), meadowTint(xz), 0.5);
  col = mix(col, uStraw, dry * 0.45);
  if (stalk) col = mix(col, mix(vec3(0.46, 0.52, 0.18), vec3(0.4, 0.46, 0.2), step(0.72, cl.g)), smoothstep(0.75, 0.82, s));
  // far off, a few tufts carry the colour of the flowers among them
  if (uTops > 0.35 && q.w < m.a * 0.1) col = mix(col, mix(vec3(0.75, 0.72, 0.6), vec3(0.7, 0.5, 0.05), step(0.5, q.z)), smoothstep(0.4, 1.0, s));
  if (isCut) col = mix(col, col * 1.35 + vec3(0.025, 0.028, 0.008), smoothstep(0.7, 1.0, t) * 0.7);
  col = mix(col, col * 1.2 + 0.008, flat_ * 0.7);
  col = mix(col, vec3(0.011, 0.010, 0.009), charred);
  vec3 natural = col * mix(vec3(.6,.89,.38),vec3(.81,.84,.53),dry);
  natural *= (.77+.55*sc) * (.92+.31*cl.a+.47*q.z);
  natural *= vec3(.92,.87,.94)*(1.0-.16*uWet);
  natural=mix(natural,natural*vec3(1.64,.86,.58),max(.0,uSeason)*.72);
  col = mix(col,natural,uRealism);
  if(uCastInk>0.){
    // One low shadow colour per clump. Let the sun pick out groups of
    // blade tips in the direction of the passing gust.
    float brush=.36*sc+.16*cl.a+.24*cl.g+.14*gust+.73*dab;
    vec3 painted=mix(vec3(.043,.098,.053),vec3(.098,.189,.067),smoothstep(.16,.31,brush));
    painted=mix(painted,vec3(.226,.327,.084),smoothstep(.491,.634,brush));
    float topGlint=smoothstep(.568,.806,brush+.101*r.x)*smoothstep(.55,.921,s);
    painted=mix(painted,vec3(.394,.49,.117),topGlint);
    painted=mix(painted,vec3(.316,.251,.096),.621*dry);
    painted*=mix(vec3(1.),vec3(1.34,.84,.68),max(.0,uSeason));
    painted*=1.-.15*uWet;
    float spare=stalk||isCut||q.w<m.a*.1?.43:1.;
    col=mix(col,painted,.87*uCastInk*spare*(1.-charred));
  }
  vAlbedo = mix(col,vec3(.73,.79,.88),uSnow*(.66+.28*q.z));
  float gloss = 0.015 + 0.05 * gust * min(U / 8.0, 1.0) + 0.05 * flat_;
  vMisc = vec4(side, up, gloss * (1.0 - charred), heat * (1.0 - 0.5 * charred) * (0.35 + 0.65 * s));
  // a low sun lights the tall clumps and leaves the short ones behind them in shade
  float among = mix(mix(0.45, 1.0, smoothstep(0.15, 0.75, cl.r)), 1.0, clamp(uSunDir.y * 2.5, 0.0, 1.0));
  vLight = vec2(groundSun(xz) * mix(among, 1.0, open) * slopeSun(rel), texture(tGlow, suv).g + lampAt(world));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const fragment = /* glsl */ `
${COMMON}
${LEAF_LIGHT}
${FIRE_RAMP}
uniform float uCastInk;
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vAcross;
in vec3 vAlbedo;
in vec4 vMisc;
in vec2 vLight;

void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vNormal);
  if (dot(N, V) < 0.0) N = -N;
  // a blade is folded along its middle, not flat
  N = normalize(N + normalize(vAcross) * vMisc.x * 0.5);
  vec3 c = vAlbedo * meadowLight(vLight.x) * mix(0.84, 1.0, vMisc.y) + vAlbedo * uFireColor * vLight.y * 0.5 + vAlbedo * lampsAt(vWorld.xz, 0.0) * 0.4;
  if(uRealism>0.0&&uCastInk<1.) {
    float blade = 1.-smoothstep(.02,.21,abs(vMisc.x));
    float light = (.77+.38*max(dot(N,uSunDir),.0))*(.84+.18*blade+.22*step(.0,vMisc.x));
    float glow = pow(max(dot(-V,uSunDir),.0),3.0) * (.12+.43*vMisc.y);
    vec3 rim = vAlbedo * vec3(1.28,1.06,.68) * glow;
    vec3 halfDir=normalize(uSunDir+V+1e-5);
    float sheen=pow(max(dot(halfDir,N),0.0),22.0);
    vec3 spec = vec3(.009+.039*uWet)*sheen;
    c = mix(c, c*light + (rim + spec) * uSunColor * vLight.x, uRealism*(1.-uCastInk));
  }
  c += fireRamp(0.3 + 0.55 * vMisc.w) * vMisc.w * 1.5;
  outC = vec4(applyFog(c, vWorld), 1.0);
}
`;

function ringGeometry(ring, random) {
  const { rows, sub, tile, cell } = ring;
  const positions = [];
  const indices = [];
  for (let b = 0; b < sub; b++) {
    const first = positions.length / 3;
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1);
      positions.push(-1, t, b, 1, t, b);
      if (j < rows - 1) {
        const a = first + j * 2;
        indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }
  const n = Math.round(tile / cell);
  // Local cell coordinates are integers in [0,80). Use byte pairs for
  // the static sequences and every camera-local patch.
  const cells = new (n<=256?Uint8Array:Uint16Array)(n * n * 2);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      cells[(i + j * n) * 2] = i;
      cells[(i + j * n) * 2 + 1] = j;
    }
  }
  // shuffled, so drawing fewer instances thins the grass evenly
  for (let i = n * n - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    for (let c = 0; c < 2; c++) {
      const tmp = cells[i * 2 + c];
      cells[i * 2 + c] = cells[k * 2 + c];
      cells[k * 2 + c] = tmp;
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  geometry.instanceCount = n * n;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(tile / 2, 0.3, tile / 2), tile * 0.75 + 2.5);
  return { geometry, count: n * n };
}

/**
 * @param shared the uniforms every material of the field binds (shared.js)
 * @param o.height metres, a tall blade
 * @param o.density 0 to 1, the share of blades drawn
 * @param heightAt the CPU's ground, for placing each tile so it's culled properly
 */
export function createBlades(shared, { height = 0.52, density = 1, seed = 1, reach = Infinity } = {}, heightAt) {
  const group = new THREE.Group();
  const campus=!!shared.uPaving?.value;
  const random = mulberry(seed * 977 + 3);
  // (`reach`: a ring that only begins that far off is not made at all, for a screen too small to show its blades)
  const rings = RINGS.filter((ring) => ring.fade[0] < reach).map((ring, index) => {
    const { geometry, count } = ringGeometry(ring, random);
    const uniforms = {
      ...shared,
      uCell: { value: ring.cell },
      uFade: { value: new THREE.Vector4(...ring.fade) },
      uWidth: { value: ring.width },
      uSalt: { value: index * 101 + seed },
      uRows: { value: ring.rows },
      uHeight: { value: height },
      uTops: { value: ring.tops },
    };
    const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, side: THREE.DoubleSide });
    const compact=campus||ring.name==='near'||ring.name==='mid';
    const tiles = [];
    for (let j = 0; j < ring.tiles; j++) {
      for (let i = 0; i < ring.tiles; i++) {
        // The small tiles form a pool. Their cells get packed once when a
        // tile enters the camera neighbourhood, then reused as we walk.
        const patch=compact?new THREE.InstancedBufferGeometry():geometry;
        if(compact) {
          patch.setAttribute('position',geometry.attributes.position);
          patch.setIndex(geometry.index);
          patch.setAttribute('aCell',new THREE.InstancedBufferAttribute(new geometry.attributes.aCell.array.constructor(count*2),2).setUsage(THREE.DynamicDrawUsage));
          patch.boundingSphere=geometry.boundingSphere;
        }
        const mesh = new THREE.Mesh(patch, material);
        mesh.matrixAutoUpdate = false;
        tiles.push({ mesh, i: i - ring.tiles / 2, j: j - ring.tiles / 2 });
        group.add(mesh);
      }
    }
    return { ring, geometry, material, uniforms, compact, tiles, count, at: [NaN, NaN] };
  });

  const {data: map, width: resolution} = shared.tMap.value.image;
  const origin = shared.uExtentMin.value;
  const metres = resolution*shared.uExtentInv.value;
  // Whole patches lie inside building footprints, on avenues, or in water.
  // Skip them before the vertex shader would have to visit every blade.
  function hasGrowth(x,z,size) {
    const x0 = Math.max(0,Math.floor((x-origin.x)*metres-1));
    const x1 = Math.min(resolution-1, Math.ceil((x+size-origin.x)*metres+1));
    const z0 = Math.max(0, Math.floor((z-origin.y)*metres-1));
    const z1 = Math.min(resolution-1, Math.ceil((z+size-origin.y)*metres+1));
    for(let j=z0;j<=z1;j++) {
      const end = (j*resolution+x1)*4+1;
      for(let i=(j*resolution+x0)*4+1;i<=end;i+=4) if(map[i]) return true;
    }
    return false;
  }

  // Keep a cell when any possible bilinear lookup could see grass.
  // Ignore roads, roofs and ponds before doing the per-blade wind math.
  function pack(r,geometry,ox,oz) {
    const target=geometry.attributes.aCell;
    const source=r.geometry.attributes.aCell.array;
    const step=r.ring.cell*metres;
    const baseX=(ox-origin.x)*metres-.5,baseZ=(oz-origin.y)*metres-.5;
    let n=0;
    for(let i=0;i<2*r.geometry.instanceCount;i+=2) {
      const x=baseX+source[i]*step,z=baseZ+source[i+1]*step;
      const ix=Math.max(0,Math.floor(x)),iz=Math.max(0,Math.floor(z));
      const u=Math.min(resolution-1,Math.floor(x+step)+1);
      const v=Math.min(resolution-1,Math.floor(z+step)+1);
      let alive=false;
      for(let j=iz;j<=v && !alive;j++) {
        const p=j*resolution;
        for(let k=ix;k<=u;k++) if(map[(p+k)*4+1]) {alive=true;break;}
      }
      if(alive) {
        target.array[2*n]=source[i];
        target.array[2*n+1]=source[i+1];
        n++;
      }
    }
    geometry.instanceCount=n;
    if(n&&!campus) {
      target.clearUpdateRanges();
      target.addUpdateRange(0,2*n);
      target.needsUpdate=true;
    }
    return n>0;
  }

  const windowing=campus?grassWindow(shared,rings,(r,tile)=>{
    if(!pack(r,tile.mesh.geometry,tile.mapX,tile.mapZ))return false;
    groupCells(tile,r.ring);
    return true;
  }):null;
  return {
    group,
    rings,
    ...windowing,
    /** Fewer blades, evenly: 1 is all of them. */
    setDensity(d) {
      for (const r of rings) {
        const thinning = {near:reach<Infinity?1.55:.97,mid:.74,wide:.51,far:.29}[r.ring.name];
        r.at[0]=NaN;
        for(const t of r.tiles) t.mapX=NaN;
        r.geometry.instanceCount = Math.max(1, Math.round(r.count * Math.min(1, thinning*Math.max(0.05, d))));
      }
    },
    setHeight(h) {
      for (const r of rings) r.uniforms.uHeight.value = h;
    },
    /** Keeps each ring's tiles under the camera. Only does anything when the camera crosses into a new tile. */
    follow(x, z) {
      const high=shared.uCamPos.value.y-heightAt(x,z);
      group.visible=high<85;
      if(!group.visible) return;
      for (const r of rings) {
        const {tile:size,fade}=r.ring;
        const sx = Math.floor(x / size);
        const sz = Math.floor(z / size);
        const moved = sx !== r.at[0] || sz !== r.at[1];
        r.at[0]=sx; r.at[1]=sz;
        for (const tile of r.tiles) {
          if(moved) {
            const n=r.ring.tiles;
            // Move only the departing row or column to the opposite side.
            const ox=(tile.i+n*Math.ceil((sx-n/2-tile.i)/n))*size;
            const oz=(tile.j+n*Math.ceil((sz-n/2-tile.j)/n))*size;
            if(tile.mapX!==ox || tile.mapZ!==oz) {
              tile.mapX=ox; tile.mapZ=oz;
              tile.alive=hasGrowth(ox,oz,size) && (campus||!r.compact||pack(r,tile.mesh.geometry,ox,oz));
              // Do not touch a new block's cells until a camera sees it.
              tile.pending=campus&&tile.alive;
            }
            tile.mesh.position.set(ox,heightAt(ox+size/2,oz+size/2),oz);
            tile.mesh.updateMatrix();
            tile.mesh.updateMatrixWorld(true);
          }
          const dx=Math.abs(x-tile.mapX-size/2),dz=Math.abs(z-tile.mapZ-size/2);
          const inner=Math.max(0,dx-size/2)**2+Math.max(0,dz-size/2)**2;
          const outer=(dx+size/2)**2+(dz+size/2)**2;
          tile.mesh.visible=tile.alive && high<21+fade[3]*.72
            && inner<fade[3]**2 && outer>Math.max(0,fade[0])**2;
        }
      }
    },
    init() {
      this.setDensity(density);
    },
  };
}
