// The shade of everything that stands on the campus: buildings, walls, towers, hedges and trees, for whatever
// hour it is. One map over the same ground as the field's own maps, drawn by the graphics card whenever the sun has
// moved, and read by the ground, the roads' sheet, the grass, the hedges and the walls (src/lib/glsl.js: openAt,
// groundSun, sunAt).
//
// How: the land is level, so a shadow is the thing itself slid along the sun's ray until it lies on the ground. Each
// caster is drawn from straight above with every point moved to where its shadow falls, and what is kept for each
// spot of ground is the highest point on the ray from that spot to the sun. That one number answers for any height:
// a place is in shade if something stands on its ray higher than itself. So a wall takes the shadow of the wing
// opposite, a roof does not take the shadow of a tree that is lower than it, and nothing shades itself.
//
// Why not the sheet the trees wrote before (valley/trees.js, cast): that is a disc to a tree on the processor, two
// metres to the texel, with no heights; a building's edge wants a clean line and a wall wants to know how high. Why
// not a shadow map from the sun's own eye: at evening the sun looks along the ground and two kilometres of it fall
// into a few rows of texels; slid onto the ground, every texel is half a metre of ground at any hour.
//
// The map, tShade: red, the trees' shade as it falls on the first solid thing the ray meets (the ground, or a roof);
// green, the shade of solid things on the ground, drawn at a quarter of a metre and brought down, so that its edge
// can be drawn clean between texels; blue, the height of the highest solid thing on the ray, as a part of HIGH.
import * as THREE from 'three';
import { localShade } from './local-shade.js';
import { depthGeometry } from './depth-geometry.js';

/** Metres: nothing that throws a shadow is taller. */
const HIGH = 64;
/** The sun is never taken to stand lower than this (the height of its direction): a shadow ends at 8 times its thing's height. */
const LOW = 0.12;

const casterVertex = /* glsl */ `
void main() {
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * p;
}
`;
// (depth runs from the top, HIGH, down to the ground: the nearest thing kept is the highest)
const solidFragment = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outC;
void main() {
  float high = 1.0 - gl_FragCoord.z;
  // (what lies flat on the ground throws nothing)
  if (high < 0.03 / ${HIGH.toFixed(1)}) discard;
  outC = vec4(0.0, 1.0, high, 1.0);
}
`;
const treeFragment = SHEET=>/* glsl */ `
precision highp float;
layout(location = 0) out vec4 outC;
uniform sampler2D tSolid;
uniform vec4 uPart;   // where this sheet lies on the map: corner, and its side, as parts of the map
void main() {
  float high = 1.0 - gl_FragCoord.z;
  // a crown shades the first solid thing on the ray only if it stands above it
  if (high < max(texture(tSolid, uPart.xy + gl_FragCoord.xy / ${SHEET.toFixed(1)} * uPart.zw).b, 0.03 / ${HIGH.toFixed(1)})) discard;
  outC = vec4(1.0);
}
`;
const flatVertex = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;
// four texels of the sheet to one of the map: how much of it is in shade, and the highest of the four
const downFragment = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outC;
uniform sampler2D tSheet;
uniform vec2 uCorner;   // the texel of the map this part begins at
void main() {
  ivec2 at = (ivec2(gl_FragCoord.xy) - ivec2(uCorner)) * 2;
  vec4 a = texelFetch(tSheet, at, 0);
  vec4 b = texelFetch(tSheet, at + ivec2(1, 0), 0);
  vec4 c = texelFetch(tSheet, at + ivec2(0, 1), 0);
  vec4 d = texelFetch(tSheet, at + ivec2(1, 1), 0);
  outC = vec4(0.0, (a.g + b.g + c.g + d.g) * 0.25, max(max(a.b, b.b), max(c.b, d.b)), 1.0);
}
`;
// the trees' sheet onto the map's red, texel for texel
const treesFragment = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outC;
uniform sampler2D tSheet;
uniform vec2 uCorner;
void main() {
  outC = vec4(texelFetch(tSheet, ivec2(gl_FragCoord.xy) - ivec2(uCorner), 0).r, 0.0, 0.0, 0.0);
}
`;

/**
 * A crown's stand-in for its shadow: a twenty-sided ball to each clump of leaves, as big as the clump's sprays reach.
 * (A crown's heart, valley/trees.js, is a ball of 240 corners to the clump, and a card to every spray besides: far
 * too much to draw four times over for seventeen thousand trees.)
 */
function crownBalls(core) {
  const from = core.attributes.position;
  const ball = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const PER = 240;
  const pos = [];
  for (let c = 0; c + PER <= from.count; c += PER) {
    let [x, y, z] = [0, 0, 0];
    for (let i = c; i < c + PER; i++) {
      x += from.getX(i) / PER;
      y += from.getY(i) / PER;
      z += from.getZ(i) / PER;
    }
    let r = 0;
    for (let i = c; i < c + PER; i++) r = Math.max(r, Math.hypot(from.getX(i) - x, from.getY(i) - y, from.getZ(i) - z));
    for (let i = 0; i < ball.count; i++) {
      // (the heart is 0.7 of its clump across)
      pos.push(x + (ball.getX(i) * r) / 0.7, y + (ball.getY(i) * r * 0.82) / 0.7, z + (ball.getZ(i) * r) / 0.7);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geometry;
}

/**
 * A palm's stand-in: from above its head is a star of fronds, each drawn here as one blade from the top of the bole.
 * (Its fronds are cards far wider than the leaves painted on them, and as cards they throw a lattice.)
 */
function frondStar(leaves) {
  leaves.computeBoundingBox();
  const { min, max } = leaves.boundingBox;
  const reach = Math.max(max.x, -min.x, max.z, -min.z);
  const y = max.y - (max.y - min.y) * 0.35;
  const pos = [];
  const FRONDS = 11;
  for (let i = 0; i < FRONDS; i++) {
    const a = ((i + 0.3 * Math.sin(i * 5.1)) / FRONDS) * Math.PI * 2;
    const long = reach * (0.8 + 0.2 * Math.cos(i * 2.3));
    pos.push(0, y, 0, Math.cos(a - 0.17) * long, y, Math.sin(a - 0.17) * long, Math.cos(a + 0.17) * long, y, Math.sin(a + 0.17) * long);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

/**
 * The kinds of building and of thing ask for the sun on a wall as sunAt (src/lib/glsl.js). One shader does not:
 * the hostel block's (src/h8/block.js), which the hostel's own page shares, where nothing casts and the sun on a
 * wall is cloudAt at its foot. Here that asking is rewritten, in the shader's words before it is first compiled,
 * to sunAt. A shader that asks in other words is left as it was.
 */
const ASKS = [['cloudAt(vWorld.xz)', 'sunAt(vWorld)']];
export function shadeBuilt(...roots) {
  const done = new Set();
  for (const root of roots) {
    root.traverse((part) => {
      const material = part.material;
      if (!material?.fragmentShader || done.has(material)) return;
      done.add(material);
      for (const [asked, answer] of ASKS) material.fragmentShader = material.fragmentShader.replaceAll(asked, answer);
      material.needsUpdate = true;
    });
  }
}

/**
 * @param field the painted field: its tShade becomes this map, and its uSunDir is the sun that is followed
 * @param o.solids objects whose meshes throw solid shade, as they stand in the scene (anything drawn with
 *   polygonOffset lies on the ground and is left out)
 * @param o.trees the group valley/trees.js made: for each kind its wood, its heart and its leaves, in that order
 */
export function createShade(renderer, field, { solids, trees, quality }) {
  const RES=Math.min(renderer.capabilities.maxTextureSize,quality==='low'?2048:quality==='medium'?3072:4096);
  const SHEET=RES/2;
  const stats={resolution:RES,treeSubmissions:0,trees:0,updates:0};
  for(let i=0;i<trees.children.length;i+=3)stats.trees+=trees.children[i].count;
  const map = new THREE.WebGLRenderTarget(RES, RES, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const sheet = new THREE.WebGLRenderTarget(SHEET, SHEET, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const min = field.uniforms.uExtentMin.value;
  const extent = 1 / field.uniforms.uExtentInv.value;

  const solidMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: casterVertex, fragmentShader: solidFragment, side: THREE.DoubleSide });
  const treeMaterial = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: casterVertex,
    fragmentShader: treeFragment(SHEET),
    uniforms: { tSolid: { value: map.texture }, uPart: { value: new THREE.Vector4() } },
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });

  // Both shadow maps share a position-only copy. Keep it independent
  // of the visible detail buffers which can leave GPU memory mid-walk.
  const solidScene = new THREE.Scene();
  const treeScene = new THREE.Scene();
  const casters = new WeakMap();
  for (const root of solids) {
    root.updateMatrixWorld(true);
    root.traverse((part) => {
      if (!part.isMesh || part.geometry.attributes.court || part.material.polygonOffset || part.material.transparent) return;
      const source=part.geometry;
      if(!casters.has(source))casters.set(source,depthGeometry(source));
      const caster = new THREE.Mesh(casters.get(source), solidMaterial);
      caster.matrixAutoUpdate = false;
      caster.matrix.copy(part.matrixWorld);
      solidScene.add(caster);
    });
  }
  const treePopulations=[];
  for (let k=0;k+2<trees.children.length;k+=3) {
    const [wood,core,leaves]=trees.children.slice(k,k+3);
    const bole=new THREE.BufferGeometry();
    bole.setAttribute('position',wood.geometry.attributes.position);
    bole.setIndex(wood.geometry.index);
    bole.setDrawRange(0,14*14*6);
    const crown=core.geometry.attributes.position.count?crownBalls(core.geometry):frondStar(leaves.geometry);
    const trunks=new THREE.InstancedMesh(bole,treeMaterial,wood.count);
    const branches=new THREE.InstancedMesh(crown,treeMaterial,0);
    const stream=trunks.instanceMatrix;
    stream.setUsage(THREE.DynamicDrawUsage);
    branches.instanceMatrix=stream;
    trunks.frustumCulled=branches.frustumCulled=false;
    treeScene.add(trunks,branches);

    // A full tree can stretch across sheet boundaries, especially in low
    // sun. Project the enclosing cylinder, not just the root. Each sheet
    // receives just the matrices whose shadow can reach its rectangle.
    bole.computeBoundingBox();crown.computeBoundingBox();
    const box=crown.boundingBox.clone().union(bole.boundingBox);
    const radius=Math.hypot(Math.max(-box.min.x,box.max.x),Math.max(-box.min.z,box.max.z));
    const source=wood.instanceMatrix.array;
    const meta=new Float32Array(wood.count*5);
    for(let i=0;i<wood.count;i++){
      const m=16*i,o=5*i;
      const low=source[m+13]+box.min.y*source[m+5],high=source[m+13]+box.max.y*source[m+5];
      meta[o]=source[m+12];meta[o+1]=source[m+14];
      meta[o+2]=.5*(low+high);meta[o+3]=.5*(high-low);
      meta[o+4]=.13+radius*Math.hypot(source[m],source[m+2]);
    }
    treePopulations.push((x0,z0,width,lean,allTrees)=>{
      let count=0;
      const x1=x0+width,z1=z0+width;
      const sx=lean.x,sz=lean.y,dx=Math.abs(sx),dz=Math.abs(sz),data=stream.array;
      for(let i=0;i<wood.count;i++){
        const m=i*5;
        const x=meta[m]-sx*meta[m+2],hx=dx*meta[m+3]+meta[m+4];
        if(!allTrees&&(x+hx<x0||x-hx>x1))continue;
        const z=meta[m+1]-sz*meta[m+2],hz=dz*meta[m+3]+meta[m+4];
        if(!allTrees&&(z+hz<z0||z-hz>z1))continue;
        for(let p=0;p<16;p++)data[16*count+p]=source[16*i+p];
        count++;
      }
      trunks.count=branches.count=count;
      trunks.visible=branches.visible=count>0;
      if(count>0){
        stream.clearUpdateRanges();
        stream.addUpdateRange(0,16*count);
        stream.needsUpdate=true;
      }
      return count;
    });
  }

  // drawn from straight above, each point slid down the sun's ray to the ground: a camera whose only matrix is that
  const eye = new THREE.Camera();
  const flat = new THREE.Scene();
  const part = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), null);
  part.frustumCulled = false;
  flat.add(part);
  const down = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: flatVertex, fragmentShader: downFragment, uniforms: { tSheet: { value: sheet.texture }, uCorner: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  // (added to what is there: the red of the map alone)
  const add = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: flatVertex,
    fragmentShader: treesFragment,
    uniforms: { tSheet: { value: sheet.texture }, uCorner: { value: new THREE.Vector2() } },
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  /** Turns the eye on a square of ground `side` metres wide whose corner is (x0, z0), for a sun that leans shadows `lean`. */
  const look = (x0, z0, side, lean) => {
    // prettier-ignore
    eye.projectionMatrix.set(
      2 / side, (-2 * lean.x) / side, 0, (-2 * x0) / side - 1,
      0, (-2 * lean.y) / side, 2 / side, (-2 * z0) / side - 1,
      0, -2 / HIGH, 0, 1,
      0, 0, 0, 1,
    );
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  };
  /** One sheet's worth onto the map: the square of it that begins at texel (i, j) and is `size` texels wide. */
  const lay = (material, i, j, size) => {
    part.material = material;
    material.uniforms.uCorner.value.set(i, j);
    map.viewport.set(i, j, size, size);
    map.scissor.set(i, j, size, size);
    renderer.setRenderTarget(map);
    renderer.render(flat, eye);
  };

  const cast = new THREE.Vector3();
  const lean = new THREE.Vector2();
  let laid = -Infinity;
  map.scissorTest = true;
  field.uniforms.tShade.value = map.texture;
  const local=localShade(renderer,field,solidScene,trees,quality);

  return {
    map,local,stats,
    invalidate(){
      // A restored WebGL context has fresh, empty render targets. An
      // unchanged sun and eye can no longer prove the maps are current.
      cast.set(0,0,0);laid=-Infinity;
      local.invalidate?.();
    },
    /** Lays the shade again if the sun has moved since it was last laid. Call every frame. */
    update(camera,allTrees=false) {
      if(camera)local.update(camera);
      const sun = field.uniforms.uSunDir.value;
      // (a tenth of a degree is two centimetres of shadow to a ten-metre wall at noon; and while time is going by,
      // five times a second is as often as anyone could tell: only a jump of the hour is laid at once)
      const turned = cast.dot(sun);
      if (!allTrees&&(turned > 0.9999985 || (turned > 0.9997 && performance.now() - laid < 200))) return;
      cast.copy(sun);
      stats.updates++;stats.treeSubmissions=0;
      laid = performance.now();
      lean.set(sun.x, sun.z).divideScalar(Math.max(sun.y, LOW));
      const was = { target: renderer.getRenderTarget(), auto: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      // solid things, a sixteenth of the ground at a time at twice the map's fineness
      const PARTS = (RES * 2) / SHEET;
      for (let j = 0; j < PARTS; j++) {
        for (let i = 0; i < PARTS; i++) {
          look(min.x + (i * extent) / PARTS, min.y + (j * extent) / PARTS, extent / PARTS, lean);
          renderer.setRenderTarget(sheet);
          renderer.render(solidScene, eye);
          renderer.autoClear = false;
          lay(down, (i * SHEET) / 2, (j * SHEET) / 2, SHEET / 2);
          renderer.autoClear = true;
        }
      }
      // then the trees, a quarter of the ground at a time, texel for texel, each crown asked against the solid
      // thing its shade would fall on
      for (let j = 0; j < RES / SHEET; j++) {
        for (let i = 0; i < RES / SHEET; i++) {
          const size=extent*SHEET/RES,tx=min.x+i*size,tz=min.y+j*size;
          look(tx,tz,size,lean);
          for(const gather of treePopulations)stats.treeSubmissions+=gather(tx,tz,size,lean,allTrees);
          treeMaterial.uniforms.uPart.value.set((i * SHEET) / RES, (j * SHEET) / RES, SHEET / RES, SHEET / RES);
          renderer.setRenderTarget(sheet);
          renderer.render(treeScene, eye);
          renderer.autoClear = false;
          lay(add, i * SHEET, j * SHEET, SHEET);
          renderer.autoClear = true;
        }
      }
      renderer.setRenderTarget(was.target);
      renderer.autoClear = was.auto;
      renderer.setClearColor(was.colour, was.alpha);
    },
  };
}
