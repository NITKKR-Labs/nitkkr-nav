// Wildflowers among the grass, in drifts of one kind: ox-eye daisies, buttercups, knapweed and poppies. Like the
// blades, a flower is only the number of its cell: its stem leans with the wind, lies down when trodden, loses its
// head to the blade and shrivels in a fire, all from the same maps.
import * as THREE from 'three';
import { COMMON, LEAF_LIGHT } from './glsl.js';

// Three complete tiles must remain on the leading side even just before
// crossing a boundary. Otherwise a strip of blooms pops in at 24 metres.
const RING = { cell: 0.4, tile: 12, tiles: 8, fade: [27, 35] };
const PETALS = 8;

const vertex = /* glsl */ `
${COMMON}
in vec2 aCell;
uniform float uCell;
uniform vec2 uFade;
uniform float uSalt;
uniform float uHeight;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vAlbedo;
out vec3 vLight;  // cloud shade, fire light, how far up

void main() {
  float part = position.z;           // 0 stem, 1..8 a petal, 9 the middle
  float sub = floor(part / 16.0);
  part -= sub * 16.0;
  vec2 origin = modelMatrix[3].xz;
  vec2 cell = floor(origin / uCell + 0.5) + aCell;
  vec4 r = cellRand(cell, uSalt + sub * 5.0);
  vec4 q = cellRand(cell, uSalt + 53.0 + sub * 5.0);
  vec2 xz = (cell + r.xy) * uCell;
  float dist = distance(xz, uCamPos.xz);
  vec4 m = planting(xz);
  // they grow in drifts
  float drift = smoothstep(0.42, 0.7, texture(tNoise, xz / 23.0).g);
  // Open in small colonies within the existing flower mask. Retain
  // the CPU's upper bound and the same source cells on every visit.
  float colony=smoothstep(.52,.67,textureLod(tNoiseHi,xz*.107,0.).a);
  float chance=m.a*mix(.15+.61*drift,1.,colony)*step(.5,m.g);
  chance*=1.-smoothstep(.34,.93,uSnow);
  float live = step(q.x, chance) * (1.0 - smoothstep(uFade.x, uFade.y, dist + q.y * 3.0));
  if (live <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 suv = stateUv(xz);
  vec4 st = texture(tState, suv);
  vec4 fr = texture(tFire, suv);
  vec2 bend = (st.rg * 255.0 - 128.0) / 127.0;
  float flat_ = min(length(bend), 1.0);
  float charred = smoothstep(0.1, 0.6, fr.g);

  // one kind to a drift, with a few strays
  float kindN = texture(tWhite, xz / (7.0 * 256.0)).r;
  if (q.z > 0.8) kindN = q.w;
  int kind = int(kindN * 3.999);
  if(colony>.54&&q.z<.94)kind=0;
  vec3 petal = vec3(0.80, 0.80, 0.74);
  vec3 middle = vec3(0.75, 0.50, 0.03);
  float count = 8.0, pl = 0.024, pw = 0.0075, cup = 0.12, mid = 0.0095, tall = 1.0;
  if (kind == 1) { petal = vec3(0.85, 0.62, 0.02); middle = vec3(0.6, 0.45, 0.02); count = 5.0; pl = 0.012; pw = 0.011; cup = 0.6; mid = 0.004; tall = 0.85; }
  if (kind == 2) { petal = vec3(0.86, 0.34, 0.55); middle = vec3(0.7, 0.5, 0.08); count = 8.0; pl = 0.019; pw = 0.005; cup = 0.55; mid = 0.007; tall = 1.1; }
  if (kind == 3) { petal = vec3(0.93, 0.88, 0.8); middle = vec3(0.8, 0.55, 0.06); count = 4.0; pl = 0.03; pw = 0.03; cup = 0.75; mid = 0.006; tall = 1.05; }
  float size = mix(2.0, 2.7, r.z) * mix(1.0,.7,uRealism);
  if(uCastInk>0.){
    // Keep petals separate from the centre, including the four broad
    // lobes of the cup flowers. Vary the silhouette within each drift.
    float aspect=kind==3?.37:kind==1?.57:.8;
    pw*=mix(1.,aspect,uCastInk);
    cup*=1.-.41*uCastInk;
    size*=1.+.13*uCastInk;
    middle=mix(middle,vec3(.926,.453,.033),uCastInk*.71);
  }

  float gy = groundAt(xz);
  float h = uHeight * tall * mix(0.98, 1.32, r.w) * (1.0 - 0.7 * charred) * tallAt(xz);
  h *= mix(1.0,.65,uRealism)*(1.0-.68*uSnow);
  h*=1.+.42*colony;
  float yaw = q.w * TAU;
  vec2 L = vec2(cos(yaw), sin(yaw)) * 0.18;
  float gust = gustAt(xz);
  float U = uCanopyFlow.w*windExposure(xz);
  float moving=smoothstep(.06,1.7,U);
  L+=uWind.xy*(.123+windFace(gust)*.35)*moving;
  float nod = sin(r.w * 40.0 + uCanopyFlow.z * (2.4 + 2.0 * r.z)) * (0.03 + 0.012 * U);
  L += uWind.xy * (U * mix(0.02, 0.07, gust) + nod*moving);
  for (int i = 0; i < 6; i++) {
    vec4 p = uPushers[i];
    if (p.w <= 0.0) continue;
    vec2 d = xz - p.xz;
    float dd = length(d);
    L += d / max(dd, 1e-3) * (1.0 - smoothstep(p.w * 0.7, p.w * 1.9, dd)) * (1.0 - smoothstep(gy + h * 0.5, gy + h + 0.12, p.y - p.w)) * 0.95;
  }
  L = L * (1.0 - 0.8 * flat_) + bend * 1.42;
  float lean = length(L);
  vec2 dir = L / max(lean, 1e-4);
  lean = min(lean, 1.5);
  float theta0 = lean * mix(0.3, 0.85, flat_);
  float A = lean - theta0;
  float top = A > 1e-3 ? h * (sin(theta0 + A) - sin(theta0)) / A : h * cos(theta0);
  float sCut = clamp(st.b / max(top, 1e-3), 0.0, 1.0);
  bool headless = sCut < 0.97 || charred > 0.5;

  float s = (part < 0.5 ? position.y : 1.0) * sCut;
  float phi = theta0 + A * s;
  float along = A > 1e-3 ? h * (cos(theta0) - cos(phi)) / A : h * s * sin(theta0);
  float rise = A > 1e-3 ? h * (sin(phi) - sin(theta0)) / A : h * s * cos(theta0);
  vec3 tangent = vec3(dir.x * sin(phi), cos(phi), dir.y * sin(phi));
  vec3 at = vec3(xz.x + dir.x * along, gy + rise, xz.y + dir.y * along);
  vec3 world;
  vec3 N;
  vec3 col;
  if (part < 0.5) {
    vec3 across = normalize(cross(tangent, uCamPos - at));
    world = at + across * position.x * (.0016+.0012*uCastInk);
    N = cross(across, tangent);
    col = mix(vec3(0.16, 0.4, 0.1), vec3(0.24, 0.52, 0.13), s);
  } else {
    // the head looks up and a little towards the sun
    vec3 axis = normalize(tangent * 0.6 + vec3(0.0, 0.5, 0.0) + uSunDir * 0.25);
    vec3 u = normalize(cross(axis, vec3(0.31, 0.0, 0.95)));
    vec3 v = cross(axis, u);
    if (headless) {
      world = at;
      N = axis;
      col = vec3(0.0);
    } else if (part > 8.5) {
      world = at + (u * position.x + v * position.y) * mid * size*(1.+.21*uCastInk) + axis * (.002+.004*uCastInk);
      N = normalize(axis + (u * position.x + v * position.y) * 0.6);
      col = middle;
    } else {
      float k = part - 1.0;
      float a = (k + r.x) / count * TAU;
      vec3 out_ = cos(a) * u + sin(a) * v;
      vec3 side = -sin(a) * u + cos(a) * v;
      float t = position.y;
      float wide = sin(3.14159 * clamp(t * 0.85 + 0.12, 0.0, 1.0));
      float droop = cup - 0.5 * t * t * (1.0 - cup);
      world = at + (out_ * cos(droop) + axis * sin(droop)) * t * pl * size + side * position.x * pw * size * wide;
      if (k >= count) world = at;
      N = normalize(axis * cos(droop) - out_ * sin(droop));
      col = petal * mix(0.8, 1.05, t);
    }
  }
  col = mix(col, vec3(0.011, 0.010, 0.009), charred);
  vWorld = world;
  vNormal = N;
  vAlbedo = mix(col,vec3(.8,.84,.89),uSnow*.87);
  vLight = vec3(groundSun(xz), texture(tGlow, suv).g + lampAt(world), clamp(rise / (uHeight * 0.85), 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const fragment = /* glsl */ `
${COMMON}
${LEAF_LIGHT}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vAlbedo;
in vec3 vLight;
void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vNormal + vec3(0.0, 1e-4, 0.0));
  if (dot(N, V) < 0.0) N = -N;
  // petals are matt and a little see-through: lit like a leaf, but they never dazzle
  vec3 c = min(leafLight(vAlbedo, N, V, vLight.z, 0.04, vLight.x, vLight.y) * 0.62, vec3(1.25));
  c=mix(c,vAlbedo*paintedDaylight(vLight.x)*(.81+.17*vLight.z)+vAlbedo*uFireColor*vLight.y*.65,uCastInk);
  outC = vec4(applyFog(c, vWorld), plantMask());
}
`;

function flowerGeometry(subs = 2) {
  const positions = [];
  const indices = [];
  for (let sub = 0; sub < subs; sub++) {
    const z = sub * 16;
    // the stem: a strip of four rows
    let first = positions.length / 3;
    for (let j = 0; j < 4; j++) {
      positions.push(-1, j / 3, z, 1, j / 3, z);
      if (j < 3) indices.push(first + j * 2, first + j * 2 + 1, first + j * 2 + 3, first + j * 2, first + j * 2 + 3, first + j * 2 + 2);
    }
    // the petals: foot, two shoulders, two further out, the tip
    for (let k = 0; k < PETALS; k++) {
      first = positions.length / 3;
      const part = z + 1 + k;
      positions.push(0, 0, part, -1, 0.4, part, 1, 0.4, part, -1, 0.75, part, 1, 0.75, part, 0, 1, part);
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 4, first + 1, first + 4, first + 3, first + 3, first + 4, first + 5);
    }
    // the middle: a six-sided disc
    first = positions.length / 3;
    positions.push(0, 0, z + 9);
    for (let k = 0; k < 6; k++) positions.push(Math.cos((k / 6) * Math.PI * 2), Math.sin((k / 6) * Math.PI * 2), z + 9);
    for (let k = 0; k < 6; k++) indices.push(first, first + 1 + k, first + 1 + ((k + 1) % 6));
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(RING.tile / 2, 0.3, RING.tile / 2), RING.tile * 0.75 + 2.5);
  return geometry;
}

export function createFlowers(shared, { height = 0.52, seed = 1 } = {}, heightAt) {
  const group = new THREE.Group();
  const geometry = flowerGeometry();
  const uniforms = {
    ...shared,
    uCell: { value: RING.cell },
    uFade: { value: new THREE.Vector2(...RING.fade) },
    uSalt: { value: 400 + seed },
    uHeight: { value: height },
  };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, side: THREE.DoubleSide });
  // The same top 24 bits as GLSL pcg3d in cellRand. The map's flower
  // channel bounds the final chance of a bloom. Do not submit instances
  // that cannot survive the two per-cell random tests. This removes most
  // flower vertices before they ever reach the GPU.
  const {data: map, width: res} = shared.tMap.value.image;
  const origin = shared.uExtentMin.value;
  const scale = res*shared.uExtentInv.value;
  const n = Math.round(RING.tile/RING.cell);
  const salt = uniforms.uSalt.value+53;
  function chance(x,z,k) {
    let a = Math.imul(x+65536,1664525)+1013904223|0;
    let b = Math.imul(z+65536,1664525)+1013904223|0;
    let c = Math.imul(k,1664525)+1013904223|0;
    a = a+Math.imul(b,c)|0;
    b = b+Math.imul(c,a)|0;
    c = c+Math.imul(a,b)|0;
    a ^= a>>>16; b ^= b>>>16; c ^= c>>>16;
    return ((a+Math.imul(b,c))>>>8) * (255/16777216);
  }
  function plant(copy,x,z) {
    const cells = copy.attributes.aCell;
    const baseX = Math.round(x/RING.cell);
    const baseZ = Math.round(z/RING.cell);
    let count=0;
    for(let j=0;j<n;j++) {
      const iz=Math.floor((z+j*RING.cell-origin.y)*scale-.5);
      for(let i=0;i<n;i++){
        const ix=Math.floor((x+i*RING.cell-origin.x)*scale-.5);
        let peak=0,green=0;
        const x1=Math.min(res-1,ix+2);
        for(let v=Math.max(iz,0);v<=Math.min(iz+2,res-1);v++) {
          for(let u=Math.max(ix,0);u<=x1;u++) {
            const p=(v*res+u)*4;
            peak=Math.max(peak,map[p+3]);
            green=Math.max(green,map[p+1]);
          }
        }
        if(peak===0 || green<128) continue;
        if(chance(baseX+i,baseZ+j,salt)>peak+.01 && chance(baseX+i,baseZ+j,salt+5)>peak+.01) continue;
        cells.setXY(count++,i,j);
      }
    }
    copy.instanceCount=count;
    if(count>0) {
      cells.clearUpdateRanges();
      cells.addUpdateRange(0,2*count);
      cells.needsUpdate=true;
    }
    return count > 0;
  }
  const tiles = [];
  for (let j = 0; j < RING.tiles; j++) {
    for (let i = 0; i < RING.tiles; i++) {
      const copy = new THREE.InstancedBufferGeometry();
      copy.setAttribute('position',geometry.attributes.position);
      copy.setIndex(geometry.index);
      copy.setAttribute('aCell',new THREE.InstancedBufferAttribute(new Float32Array(n*n*2),2).setUsage(THREE.DynamicDrawUsage));
      copy.boundingSphere = geometry.boundingSphere;
      const mesh = new THREE.Mesh(copy, material);
      mesh.matrixAutoUpdate = false;
      tiles.push({ mesh, i: i - RING.tiles / 2, j: j - RING.tiles / 2 });
      group.add(mesh);
    }
  }
  let at = [NaN, NaN];
  return {
    group,
    uniforms,
    follow(x, z) {
      group.visible=shared.uCamPos.value.y-heightAt(x,z)<45;
      if(!group.visible) return;
      const sx = Math.floor(x / RING.tile);
      const sz = Math.floor(z / RING.tile);
      const moved=sx!==at[0] || sz!==at[1];
      at = [sx, sz];
      for (const tile of tiles) {
        if(moved) {
          // A single grid step changes just one row or column of blooms.
          const span=RING.tiles;
          const ox=(tile.i+span*Math.ceil((sx-span/2-tile.i)/span))*RING.tile;
          const oz=(tile.j+span*Math.ceil((sz-span/2-tile.j)/span))*RING.tile;
          if(tile.mapX!==ox || tile.mapZ!==oz) {
            tile.mapX=ox;
            tile.mapZ=oz;
            tile.alive=plant(tile.mesh.geometry,ox,oz);
            tile.mesh.position.set(ox, heightAt(ox + RING.tile / 2, oz + RING.tile / 2), oz);
            tile.mesh.updateMatrix();
            tile.mesh.updateMatrixWorld(true);
          }
        }
        const dx=Math.max(0,tile.mapX-x,x-tile.mapX-RING.tile);
        const dz=Math.max(0,tile.mapZ-z,z-tile.mapZ-RING.tile);
        tile.mesh.visible=tile.alive && dx*dx+dz*dz<RING.fade[1]**2;
      }
    },
  };
}
