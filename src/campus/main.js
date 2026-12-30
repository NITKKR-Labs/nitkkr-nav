// World composition, physical camera, indoor transitions and the frame loop.
// The first paint and user controls live separately under src/ui.
import {RAPIER,physicsComing} from '../figure/physics.js';
import {cameraSolids,permeableToCamera,narrowProp,frameSubject} from '../figure/foreground.js';
import {prepareEmblem} from './emblem.js';
import {createUI} from '../ui/controller.js';
import {createCycling} from '../experience/cycling.js';
import {graphicsChoice,managePixels,selectGraphics} from '../experience/performance.js';
import {get,set as save} from '../ui/common.js';
import {createResponse} from '../experience/response.js';
import {createFraming} from '../experience/framing.js';
import { createClimate } from '../experience/seasons.js';
import { PORTALS,portalSky } from '../experience/portals.js';
import {grassContact} from '../nature/grass-contact.js';
import {createDirectory} from '../indoors/directory.js';
import {hallDepth} from '../indoors/venues.js';
import {createInteriors} from '../indoors/index.js';
import {createActivities} from '../activities/index.js';
import {teamGear} from '../activities/football-gear.js';
import {createSeating} from '../experience/seating.js';
import { createSocial } from '../social/index.js';
import {submergedView} from '../nature/submerged.js';
import {campusFauna} from '../nature/fauna/index.js';
import { createNature, prepareGround } from '../nature/index.js';
import { bindWaterTaps } from '../nature/water-contact.js';
import { terrain } from './world.js';
import { Animator } from '../figure/animator.js';
import { Follow } from '../figure/camera.js';
import { Input } from '../figure/input.js';
import { Player as Walker } from '../figure/player.js';
import { createBalance } from '../figure/balance.js';
import * as THREE from 'three';
import { createField } from '../lib/index.js';
import { createFrame } from '../experience/optics.js';
import { createFarLand } from '../h8/farland.js';
import { createSky, createSkyParts } from '../valley/sky.js';
import { createStrokes } from '../valley/strokes.js';
import { createTrees } from '../valley/trees.js';
import { createWanderer } from '../valley/wanderer.js';
import {layAvenue} from './avenue.js';
import {clearPaving} from './paving.js';
import {storeArchitecture} from './mesh-storage.js';
import { createBuildings } from './buildings/index.js';
import { createGuide } from './guide.js';
import { createLocate } from './locate.js';
import { createHedges } from './hedges.js';
import {createBrushPatch,softPlants} from '../nature/soft-plants.js';
import {sheltered} from '../experience/shoe-transfer.js';
import { createLights, prepareLights } from './lights.js';
import { prepareShelter } from './shelter.js';
import {markTreeBases,markVerges} from './verges.js';
import {windShelter} from './wind-shelter.js';
import { BUILDINGS, CENTRE, EXTENT, LAND, land, ROAD, PATH, START, WALK, fromStart, landAt, roadEdge } from './map.js';
import { onAEBridge, inGardenWater } from './architecture/ae-layout.js';
import { parkInside, senateInside, nearSenateWater } from './architecture/wading.js';
import { createPlaces } from './places.js';
import { createRoads } from './roads.js';
import { createShade, shadeBuilt } from './shade.js';
import { sightlines } from './sightlines.js';
import { THINGS, clearRuns, cleared, createThings, inRing, solidAt } from './things/index.js';
import { GRASS, LOOKS, SIZE, heightAt, leavesOf, paint, plantHedges, plantTrees, trunkOf } from './world.js';

const params = new URLSearchParams(location.search);
// how long each part of getting ready took, ms: for tests
const timings = {};
let lap = 0;
const mark = (name) => {
  const now = performance.now();
  timings[name] = Math.round(now - lap);
  lap = now;
};
// (by the time this line runs the map has been read and its fields laid: map.js and world.js do it as they load)
mark('map');
const stepped = params.has('step'); // a test drives the clock: nothing moves until it says
const $ = (id) => document.getElementById(id);
const stages={'Painting the sky':20,'Laying the lawns':28,'Building the campus':38,'Furnishing the streets':54,'Laying hedges':57,'Planting trees':60,'Placing lights':68,'Preparing to walk':73,'Painting the clouds':76,'Mixing paint':89};
const stage = async (label) => {
  window.campusBoot.stage(label==='Mixing paint'?'Finishing the light':label,stages[label]||6);
  await new Promise(done=>setTimeout(done,0));
};
const phone = params.has('phone') ? params.get('phone') !== '0' : matchMedia('(pointer: coarse)').matches;
const savedGraphics=stepped?null:get('quality',null);
const preference=params.get('quality')??graphicsChoice(savedGraphics);
if(savedGraphics&&!params.has('quality')&&savedGraphics!==preference)save('quality',preference);

// any hour of the day, 0 to 24 (?hour=5.5, ?hour=22); ?pass=1 lets time go by, that many hours to a minute
const hour0 = params.has('hour') && Number.isFinite(+params.get('hour')) ? +params.get('hour') : 15.5;

const emblemReady=prepareEmblem(document.querySelector('#title img'));
await stage('Painting the sky');
const canvas = $('view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: stepped });
} catch {
  $('loading').textContent = 'Needs WebGL 2';
  throw new Error('no WebGL 2');
}
const {quality,mode:graphicsMode}=selectGraphics({
  preference,phone,stepped,fixed:params.has('dpr'),cores:navigator.hardwareConcurrency,
  memory:navigator.deviceMemory,textureSize:renderer.capabilities.maxTextureSize
});
const pixels=managePixels({renderer,phone,quality,params,stepped,automatic:graphicsMode==='auto'});
pixels.fit();
const scene = new THREE.Scene();
scene.matrixAutoUpdate=false;
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.12, 40000);
camera.rotation.order = 'YXZ';
let viewportWidth=window.innerWidth;
function fitView() {
  pixels.fit();
  viewportWidth=window.innerWidth;
  camera.aspect = viewportWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', fitView);

/** Resolves once the GPU has done everything asked of it so far, without holding the page up while it does. */
const gpuDone = () => {
  const gl = renderer.getContext();
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((done) => {
    const check = () => {
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(check, 2);
      gl.deleteSync(sync);
      done();
    };
    check();
  });
};

// A graphics card can drop the page's context and hand it back a moment later: the loading
// waits a loss out, and the clouds are painted again after one.
let losses = 0;
canvas.addEventListener('webglcontextlost', () => losses++);
async function steady() {
  const gl = renderer.getContext();
  await new Promise((done) => requestAnimationFrame(done));
  while (gl.isContextLost()) await new Promise((done) => setTimeout(done, 50));
}

const skyParts = createSkyParts(renderer, {
  parallel: !params.has('serial') && navigator.hardwareConcurrency !== 1,
  cloudSize: quality === 'low' ? 512 : quality === 'medium' ? 1024 : 2048,
  cloudSteps: quality === 'low' ? 150 : 240,
  liveClouds: quality !== 'low',
  backdropWidth: 4096,
  // the sun by the compass: high in the south at noon, down in the west at evening (x is east, z south)
  way: [-Math.cos((24 * Math.PI) / 180), -Math.sin((24 * Math.PI) / 180)],
});
await skyParts.clouds.compile();
await steady();
mark('sky');

await stage('Laying the lawns');
const density=phone?{low:.15,medium:.21,high:.28,ultra:.36}:{low:.51,medium:.77,high:1,ultra:1};
const field = createField({
  heightAt,
  paint,
  extent: EXTENT,
  extentRes: EXTENT,
  baked: terrain?.baked,
  centre: CENTRE,
  size: phone?48:80,
  rolling:true,
  recover:.483,
  paving:true,
  // A narrow view can afford more close blades. Leave the far meadow
  // to the ground shader instead of pushing the tile window farther out.
  density:density[quality],
  reach: phone ? 34 : Infinity,
  // (a flower is a few points of a phone's screen, and the lawns' flowers were half of all it drew)
  flowers: !phone,
  // (lawns, mown now and then)
  height: 0.3,
  seed: 5,
});
// Fetch the smaller packed data directly on the light preset. Increasing
// quality restores the full set, including on a phone with headroom.
field.liteMaps=quality==='low';
const brushPatch=createBrushPatch(field.uniforms);
// Publish the swimmer before the deck materials take their uniform
// snapshots. The lane floats and the refracting surface read one pose.
const poolView=submergedView({field,renderer,phone,quality});
// Reuse the chosen turf maps on raised lawns and playing fields.
field.uniforms.tTurf=field.ground.uniforms.tSoil;
field.uniforms.tTurfN=field.ground.uniforms.tSoilN;
field.uniforms.tLoam=field.ground.uniforms.tDirt;
field.uniforms.tLoamN=field.ground.uniforms.tDirtN;
// Vary the opening gust on every visit. The fixed clock used for visual
// comparisons retains the same front, geometry and emission sequence.
if(!stepped){
  const flow=field.uniforms.uCanopyFlow.value;
  flow.set(61*Math.random(),61*Math.random(),137*Math.random(),flow.w);
}
scene.add(field.group);
if (phone) field.uniforms.uFogDensity.value *= 2.4;
field.uniforms.tStrokes.value = createStrokes(renderer);
// (the far lawn's dabs are laid out for an eye well above the start: they must hold from the air as from the road)
field.uniforms.uHeroEye.value.set(START.x, 60, START.z);
// (The campus is level, and the field's map of slopes is the level one it was made with; but a picture made in the
// page is not sent to the card until it is marked, and unsent it reads as a slope of one in four to the south-east.
// The lawns then stood in the sun in the morning and in shade all afternoon, whatever stood over them.)
field.uniforms.tSlope.value.needsUpdate = true;
// the lawns are the colours the campus's lawns were measured to be (world.js), not the valley's meadow's
[GRASS.deep, GRASS.mid, GRASS.light].forEach((green, i) => field.uniforms.uMeadow.value[i].set(...green));
field.uniforms.uStraw.value.set(...GRASS.straw);
mark('field');
// (the wanderer is the biggest thing to fetch: asked for now, he arrives while the rest is made)
const wandererComing = createWanderer(field);

await stage('Building the campus');
const frame = createFrame(renderer,field,{quality,phone});
if(frame.hdr)pixels.allowSamples(frame.supported);
// the finish: the frame laid in as brush marks. ?paint=0 for none; P turns it on and off.
frame.paint = params.has('paint') ? Number(params.get('paint')) : 0;
const sky = createSky(renderer, field, { parts: skyParts });
// (Kurukshetra is a plain: no mountains stand behind it)
sky.uniforms.uBackdropEl.value.set(-2, -1.9);
// (the town, Thanesar, lies east and a little south, and lights the air over it after dark: not seen, there is no
// footage of the campus at night)
sky.town = 1;
sky.uniforms.uTownAt.value.set(0.9, 0.44).normalize();
const roadsComing = createRoads(field);
const eager=!params.has('serial')&&!params.has('lazyGPU');
const prepare=(...roots)=>{ if(eager)frame.prepare(scene,camera,...roots); };
prepare(field.group,sky.mesh);
const groundReady=eager?prepareGround(field,renderer,phone,quality):undefined;
// (?kind=B35:hostel,B21:plain tries a kind on a building, by its label, without touching the map)
const tried = Object.fromEntries((params.get('kind') ?? '').split(',').filter(Boolean).map((pair) => pair.split(':')));
// Give the starter, camera selector and queued actions a chance to paint
// even on a phone that takes many seconds to construct the larger wings.
async function buildOut(){
  const group=new THREE.Group();
  let from=performance.now();
  for(let i=0;i<BUILDINGS.length;i++){
    const b=BUILDINGS[i];
    const rendered=createBuildings(field,[tried[b.label]?{...b,kind:tried[b.label]}:b]);
    const obj=rendered.children[0];
    group.add(params.has('fullBuffers')?obj:storeArchitecture(obj));
    if(performance.now()-from>32){
      window.campusBoot.stage('Building the campus',Math.round(38+15*(i+1)/BUILDINGS.length));
      if(window.scheduler?.yield)await window.scheduler.yield();
      else await new Promise(done=>setTimeout(done,0));
      from=performance.now();
    }
  }
  return group;
}
await emblemReady;
const buildings=await buildOut();
shadeBuilt(buildings);
prepare(buildings);
mark('buildings');
const roads=await roadsComing;
prepare(roads);
mark('roads');
// the gate, the tank, the lamps: what stands where data/things.json says. Nothing is planted on the ground they keep.
await stage('Furnishing the streets');
const things = createThings(field);
layAvenue(field,things);
// All fixtures are now placed. Trace their pools of light while the
// main thread clears paths and builds vegetation and shadow casters.
const lightSources=[...things.lights,...buildings.children.flatMap(b=>b.userData.lights??[])];
const lampMap=prepareLights(lightSources,params.has('serial'));
if(!params.has('fullBuffers'))storeArchitecture(things.group);
shadeBuilt(things.group);
prepare(things.group);
mark('things');
const shadeReady=prepareShelter(field,[buildings,things.group],params.has('serial'));
if(!terrain)markVerges({width:EXTENT,map:field.uniforms.tMap.value.image.data,land,ROAD,PATH,LAND,SIZE});
const paving=clearPaving(field,[buildings,things.group],(x,z)=>roadEdge(x,z)>.36&&landAt(x,z)!==LAND.built&&landAt(x,z)!==LAND.water);
const wells=THINGS.filter(t=>t.kind==='tree'&&t.pavedWell);
function available(x,z){
  if(cleared(x,z)||landAt(x,z)===LAND.built||landAt(x,z)===LAND.water||roadEdge(x,z)<0)return false;
  if(!paving.covered(x,z)||wells.some(t=>x===t.x&&z===t.z))return true;
  paving.stats.blockedTrees++;
  return false;
}
mark('paving');

// a building may say what of it is solid beyond its footprint (`userData.solids`, as a thing's are), and what of its
// footprint is open to walk under (`userData.open`, outlines): a porch
for (const b of buildings.children) things.solids.push(...(b.userData.solids ?? []));
const open = buildings.children.flatMap((b) => b.userData.open ?? []);
const built = (x, z) => landAt(x, z) === LAND.built && !open.some((ring) => inRing(x, z, ring));
// Physical, contiguous hostel wings supplement the streamed indoor scenes.
const walkIns = buildings.children.flatMap((b,i) => b.userData.inside ?
  [{...b.userData.inside, label:BUILDINGS[i].label, footprint:BUILDINGS[i].footprint}] : []);
const inside=walkIns.find(i=>i.label==='B5') || walkIns[0] || null;
function depthAt(p) {
  let depth=hallDepth(p);
  for (const wing of walkIns) depth=Math.max(depth,wing.depth(p.x,p.y,p.z));
  return depth;
}
await stage('Laying hedges');
const hedgeRuns = clearRuns([...plantHedges(), ...BUILDINGS.flatMap((b) => b.grounds?.hedges ?? [])]);
const flowerRuns = clearRuns(plantHedges(true));
const hedges = createHedges(field, hedgeRuns, flowerRuns,brushPatch.boughs);
const leavesAt=softPlants(hedgeRuns,flowerRuns,[buildings,things.group]);
const plantContact={};
field.brushPatch=brushPatch;
prepare(hedges);
mark('hedges');
await stage('Planting trees');
const planting=plantTrees().filter(([x,z])=>available(x,z));
const windMap=windShelter(field.uniforms.uExtentMin.value,EXTENT,planting,built,trunkOf);
windMap.weights=field.uniforms.uWindSides.value;
field.windMap=windMap;
field.uniforms.tWindShelter.value=windMap.texture;
markTreeBases(field.uniforms.tMap.value.image,field.uniforms.uExtentMin.value,planting,trunkOf);
field.uniforms.tMap.value.needsUpdate=true;
const trees = createTrees(field, { cards: quality === 'low' ? 0.6 : quality === 'medium' ? 0.8 : 1, list: planting, groundAt: heightAt, kinds: LOOKS, lod: phone ? { near: 22, far: 68, lite:true } : { near: 46, far: 124 } });
mark('trees');
// the shade of all that stands (shade.js); and the walls, written when only trees threw any, are told of it
await stage('Placing lights');
const shade = createShade(renderer, field, { solids: [buildings, things.group, hedges], trees: trees.casters, quality: params.has('noshadow')?'off':quality });
prepare(trees.group);
mark('shade');
// the plain beyond the map: the hostel scene's, made four times as wide so that its inner edge lies under the map's
const farLand = createFarLand(field);
farLand.scale.set(4, 1.6, 4);
farLand.position.set(CENTRE[0], 0, CENTRE[1]);
// every lamp on a thing or a building: their light on the ground, and their heads as points of light after dark
const lamps = createLights(field,lightSources,await lampMap);
mark('lights');
scene.add(sky.mesh, roads, buildings, hedges, trees.group, farLand, things.group, lamps);
const nature=createNature({scene,field,renderer,phone,quality,trees,sky,buildings,street:things.group,surface:paving.surfaceAt,ready:groundReady});
const visibility=sightlines({buildings,things,trees,phone,quality,full:params.has('allDetail')});
// These roots never move. Canopy motion and fabric are driven by shaders,
// and tree culling changes instance buffers, not the object transforms.
// Leave the street, sports equipment and all live actors dynamic.
for(const fixed of [buildings,trees.group]){
  fixed.updateWorldMatrix(true,true,true);
  fixed.traverse(o=>{o.matrixAutoUpdate=false;});
}
field.blades.fullDetail(visibility.full);
scene.onBeforeRender = (_renderer, _scene, eye) => {
  if(indoor?.streamed)return;
  visibility.draw(eye,frame.load,canvas.height);
  if(field.blades.group.visible)field.blades.see(eye);
};

// The named times, in the day's order: T goes to the next, the keys 1 to 9, 0, - and = pick one.
const TIMES = [
  { hour: 4.9, name: 'First light' },
  { hour: 5.4, name: 'Dawn' },
  { hour: 5.8, name: 'Sunrise' },
  { hour: 7, name: 'Morning' },
  { hour: 12.5, name: 'Noon' },
  { hour: 15.5, name: 'Afternoon' },
  { hour: 19, name: 'Golden hour' },
  { hour: 20.3, name: 'Sunset' },
  { hour: 21, name: 'Dusk' },
  { hour: 21.5, name: 'Blue hour' },
  { hour: 22.5, name: 'Night' },
  { hour: 2, name: 'Small hours' },
];
const TIME_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
// how fast time goes by itself, hours to a minute: none until asked (G, or ?pass=)
const passing = Number(params.get('pass') ?? 0);
let clock = 0;

// ---- the walker ----------------------------------------------------------------------------------------------
const EYE = 1.68;
const WALKING = 4.2;
const RUN = 6.3;
const rad = (degrees) => (degrees * Math.PI) / 180;
const player = { x: START.x, z: START.z, y: 0, vy: 0, vx: 0, vz: 0, yaw: -rad(START.bearing), pitch: 0.04, onGround: true, walked: 0, bob: 0, dip: 0 };
const keys = new Set();
const inWalk = (x, z) => x > WALK.x0 && z > WALK.z0 && x < WALK.x1 && z < WALK.z1;
/** Can someone on foot be here: not past the map's edge, and no wall or water within a metre. */
const basinAt=(x,z)=>inGardenWater(x,z)||parkInside(x,z)||senateInside(x,z);
const canStand = (x, z) => inWalk(x, z) && !basinAt(x,z) && [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([dx, dz]) => !built(x + dx, z + dz) && landAt(x + dx, z + dz) !== LAND.water) && !solidAt(things.solids, x, z);

let social=null, seating=null, ui=null, activities=null, indoor=null, cycle=null, privateLocation=false, bodied=false;
let response=null;
// A paver or a court can sit on a lawn in the land raster. Use the
// triangle support mask that also keeps grass out of the footpath.
function treadSurface(x,z,y) {
  const area=landAt(x,z);
  if(y>.22||area===LAND.built||area===LAND.apron||roadEdge(x,z)<.45||paving.covered(x,z))return 'stone';
  if(area===LAND.open)return 'dust';
  return 'grass';
}
const brush=grassContact(field);
function tread(dt) {
  const pace = Math.hypot(player.vx, player.vz);
  const moved = pace * dt;
  if (player.onGround && moved > 0) {
    player.walked+=moved;
    player.bob += moved * Math.PI/THREE.MathUtils.lerp(.74,1.87,THREE.MathUtils.smoothstep(pace,1.45,7));
  }
  player.dip *= Math.exp(-dt * 9);
  const span=.185+.087*Math.min(1,pace/6);
  field.setPusher(0,player.x,player.y+.19,player.z,span);
  brush.advance(player,dt,!reducedMotion && !ui?.paused && !window.__tg?.view);
}

// the trees with a trunk to walk into, sorted into squares of ground so that a walker asks only about those near;
// and the crowns, sorted the same way, for the camera diagnostics
const TRUNKS = 32;
const trunks = new Map();
const crowns = new Map();
for (const tree of trees.trees) {
  const key = `${Math.floor(tree[0] / TRUNKS)},${Math.floor(tree[1] / TRUNKS)}`;
  if (!crowns.has(key)) crowns.set(key, []);
  crowns.get(key).push([tree[0], tree[1], ...leavesOf(tree)]);
  if (!trunkOf(tree)) continue;
  if (!trunks.has(key)) trunks.set(key, []);
  trunks.get(key).push(tree);
}
function* nearTrees(x, z, among = trunks) {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) yield* among.get(`${Math.floor(x / TRUNKS) + i},${Math.floor(z / TRUNKS) + j}`) ?? [];
}

// The main view clears leaves in the fragment pass. Keep the camera arm steady.
const leavesAlong=()=>null;

// ---- the wanderer: the same walk, seen from behind him --------------------------------------------------------
await stage('Preparing to walk');
await physicsComing;
const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
// Only rigid objects: walls, boles, lamp posts, floors and stairs.
// There are some thirteen thousand of them, and a world of bodies goes over every one of its bodies at every step,
// moving or not: with all of them in it a step took three milliseconds of a frame, and four times that on a phone.
// So each is kept here as what would make it, and only those in the squares about him are in the world at any
// time, put in and taken out as he goes from square to square.
// (?trunks=all puts every one in for good: the tools that ask the bodies about places far from him need that.)
const standing = new Map(); // a square of ground (TRUNKS metres) to what stands on any of it
const stood = new Set(); // the squares whose things are in the world now
let standAbout = null;
/** A thing that stands: what makes its body, its middle, and how far from that any of it reaches. */
function solid(desc, x, z, reach, soft=false) {
  if(soft)desc.setCollisionGroups(permeableToCamera);
  const thing = { desc, body: null, squares: [] };
  for (let j = Math.floor((z - reach) / TRUNKS); j <= Math.floor((z + reach) / TRUNKS); j++) {
    for (let i = Math.floor((x - reach) / TRUNKS); i <= Math.floor((x + reach) / TRUNKS); i++) {
      const key = `${i},${j}`;
      thing.squares.push(key);
      if (!standing.has(key)) standing.set(key, []);
      standing.get(key).push(thing);
    }
  }
}
/** Puts into the world of bodies what stands about a place, and takes out what no longer does. True if any changed. */
function solidsAbout(x, z) {
  const ci = Math.floor(x / TRUNKS);
  const cj = Math.floor(z / TRUNKS);
  if (standAbout === 'all' || (standAbout && standAbout[0] === ci && standAbout[1] === cj)) return false;
  const wanted = new Set();
  if (params.get('trunks') === 'all') {
    for (const key of standing.keys()) wanted.add(key);
    standAbout = 'all';
  } else {
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) wanted.add(`${ci + i},${cj + j}`);
    standAbout = [ci, cj];
  }
  for (const key of wanted) {
    if (stood.has(key)) continue;
    stood.add(key);
    for (const thing of standing.get(key) ?? []) thing.body ??= physics.createCollider(thing.desc);
  }
  for (const key of [...stood]) {
    if (wanted.has(key)) continue;
    stood.delete(key);
    for (const thing of standing.get(key) ?? []) {
      // (a long wall lies on many squares: it goes when the last of them has)
      if (!thing.body || thing.squares.some((other) => stood.has(other))) continue;
      physics.removeCollider(thing.body, false);
      thing.body = null;
    }
  }
  return true;
}
{
  // the ground under him is level; on it stand the buildings' walls (each side of each footprint and courtyard),
  // and the tree trunks. (The ground is laid in squares of 32 m and not as one slab two kilometres wide: on
  // a slab that size the walker's body is not held at the top of it, and within a few seconds of running he stood
  // 22 cm into the road with his knees bent.)
  physics.createCollider(RAPIER.ColliderDesc.heightfield(64, 64, new Float32Array(65 * 65), { x: EXTENT, y: 1, z: EXTENT }).setTranslation(CENTRE[0], 0, CENTRE[1]));
  const wall = (ax, az, bx, bz, height, thick) => {
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 1e-3) return;
    const turn = Math.atan2(-(bz - az), bx - ax) / 2;
    solid(
      RAPIER.ColliderDesc.cuboid(length / 2, height / 2, thick / 2)
        .setTranslation((ax + bx) / 2, height / 2, (az + bz) / 2)
        .setRotation({ x: 0, y: Math.sin(turn), z: 0, w: Math.cos(turn) }),
      (ax + bx) / 2,
      (az + bz) / 2,
      length / 2 + thick,
    );
  };
  for (const b of BUILDINGS) {
    for (const ring of [b.footprint, ...(b.holes ?? [])]) {
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        if (!open.some((o) => inRing((ax + bx) / 2, (az + bz) / 2, o))) wall(ax, az, bx, bz, 6, 0.3);
      });
    }
  }
  for (const s of things.solids) {
    let shape;
    if(s.radius!==undefined)shape=RAPIER.ColliderDesc.cylinder(s.high/2,s.radius);
    else{
      if(s.lowEnd!==undefined){
        // Sloped paving descends in local +X. Keep its top continuous
        // under the walking capsule as well as in the visible geometry.
        const hull=[];
        for(const x of [-s.wide/2,s.wide/2])for(const z of [-s.deep/2,s.deep/2]){
          hull.push(x,-s.high/2,z, x,(x<0?s.high:s.lowEnd)-s.high/2,z);
        }
        shape=RAPIER.ColliderDesc.convexHull(new Float32Array(hull));
      }else shape=RAPIER.ColliderDesc.cuboid(s.wide/2,s.high/2,s.deep/2);
      shape.setRotation({x:0,y:Math.sin(s.turn/2),z:0,w:Math.cos(s.turn/2)});
    }
    solid(shape.setTranslation(s.x, s.high / 2, s.z), s.x, s.z, s.radius ?? Math.hypot(s.wide, s.deep) / 2,narrowProp(s));
  }
  for (const tree of trees.trees) {
    if (trunkOf(tree)) solid(RAPIER.ColliderDesc.cylinder(4, trunkOf(tree)).setTranslation(tree[0], 3, tree[1]), tree[0], tree[1], trunkOf(tree),true);
  }
  // the floors, walls and stairs of the building that can be gone into: boxes in its own metres, turned as it is,
  // and each flight of stairs a slope
  for(const inside of [...walkIns,...buildings.children.flatMap(b=>b.userData.elevated??[])]) {
    const [sy, cy] = [Math.sin(inside.turn / 2), Math.cos(inside.turn / 2)];
    for (const s of inside.solids) {
      if (s.box) {
        const [x0, y0, z0, x1, y1, z1] = s.box;
        const [x, z] = inside.campus((x0 + x1) / 2, (z0 + z1) / 2);
        solid(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation(x, (y0 + y1) / 2, z).setRotation({ x: 0, y: sy, z: 0, w: cy }), x, z, Math.hypot(x1 - x0, z1 - z0) / 2, s.cameraPass);
      } else {
        const [x0, y0, x1, y1, z0, z1] = s.ramp;
        const tilt = Math.atan2(y1 - y0, x1 - x0);
        const up = Math.cos(tilt) > 0 ? 1 : -1;
        // (a slab 0.2 thick whose top is the slope, a little longer than it at each end)
        const [mx, my] = [(x0 + x1) / 2 + Math.sin(tilt) * up * 0.1, (y0 + y1) / 2 - Math.cos(tilt) * up * 0.1];
        const [x, z] = inside.campus(mx, (z0 + z1) / 2);
        const [sz, cz] = [Math.sin(tilt / 2), Math.cos(tilt / 2)];
        solid(RAPIER.ColliderDesc.cuboid(Math.hypot(x1 - x0, y1 - y0) / 2 + 0.06, 0.1, (z1 - z0) / 2).setTranslation(x, my, z).setRotation({ x: sy * sz, y: sy * cz, z: cy * sz, w: cy * cz }), x, z, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.2);
      }
    }
  }
}
const wanderer = await wandererComing;
// (a phone's cloth takes half the steps, each twice as long)
if (phone) Object.assign(wanderer.cloak, { step: 1 / 60, most: 2, lean: true });
scene.add(wanderer.group);
const animator = new Animator(wanderer.man);
const balance=createBalance(wanderer.man);
function onFoot(){
  const s=social?.getState();
  return !!(third&&s?.student&&!s.seat&&!s.emote&&!s.workout&&!cycle?.active&&
    !locate?.on&&!activities?.getState().id&&!indoor?.key&&!ui?.drone.mode&&!window.__tg?.view);
}
function tumble(){return onFoot()&&balance.tumble();}
solidsAbout(player.x, player.z);
const walker = new Walker({ RAPIER, world: physics, man: wanderer.man, animator, spawn: new THREE.Vector3(player.x, player.y, player.z), yaw: player.yaw + Math.PI });
const follow = new Follow(camera);
// (what the eye may never be inside: all that he meets himself, asked of with a ball a fifth of a metre across the middle)
walker.preventStep=leavesAt.meetsPot;
follow.solid = (from, dir, max) => walker.castBall(from, dir, max, 0.2, cameraSolids);
// (and for leaves it comes no nearer than still shows him whole: under a low crown he is in the leaves himself)
follow.least = 2.4;
let guide=null,locate=null,originalSpot=null;
const input = new Input(canvas, { pads: !stepped && !params.has('nopad') });
physics.step();
mark('walker');
// V goes between the two walks; ?view=first begins in your own eyes
let third = params.get('view') !== 'first';
// under a roof, the eye behind him is kept close (updateWanderer): whether it is now, and how far back it stood before
let roofed = false;
const framing=createFraming({firstPerson:()=>!third,follow,interior:()=>indoor,underRoof:()=>roofed,
  chair:()=>social?.getState().seat?seating:null,reduced:()=>reducedMotion,params,load:get,store:save});
let wantWas=follow.want;
const totals=window.campusBoot?.totals;
const readWalk=dt=>{
  const read=input.read(dt);
  if(totals&&(read.move.x||read.move.y||read.look.x||read.look.y||read.jump))totals.input();
  return framing.read(read,!ui?.paused&&!window.__tg?.view&&!ui?.view);
};
// Where the eye has too little room behind him to show him whole (a stair, a porch's corner, his back to a wall), he
// is not drawn and you look from where his head is: whether that is so now, how long the eye has had its room back,
// and how far it has gone over to his head (0 behind him, 1 there).
let squeezed = false;
let roomFor = 0;
let eyeAtHead = 0;
// how far the eye has gone over to the indoors, 0 (out of doors) to 1 (deep inside): see tick
let eyeIn = 0;
const UP = new THREE.Vector3(0, 1, 0);
const local = new THREE.Vector3();
const gaze = new THREE.Vector3();
const held = new THREE.Vector3();

/** Stands him at a place, facing a way (his yaw: 0 looks along +z), still; `y` where his feet are, if not on the ground. */
function standAt(x, z, yaw, y = 0) {
  brush.clear();
  brushPatch.clear();
  response?.cut();
  walker.body.setTranslation({ x, y: y + walker.t.radius + walker.halfHeight() + 0.05, z }, true);
  physics.propagateModifiedBodyPositionsToColliders();
  // (the boles where he now is, known to the world of bodies before anything asks it about them)
  if (solidsAbout(x, z)) physics.step();
  walker.feet.set(x, y, z);
  walker.prevFeet.copy(walker.feet);
  walker.visualY = y;
  walker.clearMotion();
  walker.mode = 'move';
  walker.grounded = true;
  walker.yaw = walker.lastYaw = yaw;
  animator.lock = null;
  animator.lockOff = null;
  balance.reset();
  animator.enter(animator.locoState({ strafe: false }), 0.05);
}

// Keep a useful horizontal view on a tall phone. A slightly tighter
// shoulder offset also leaves the avatar's left arm within the frame.
const portraitAmount=()=>THREE.MathUtils.smoothstep(1-camera.aspect,0,.61);
// Keep the near foot between the two touch controls. Use the viewport
// in CSS pixels so a GPU resolution change cannot move the camera.
const touchPortrait=()=>phone?1-THREE.MathUtils.smoothstep(camera.aspect,.56,.8):0;
const closePortrait=()=>touchPortrait()*(1-THREE.MathUtils.smoothstep(follow.distance,2.8,4.8));
// A close orbit needs headroom for a jump and a little paving below
// the shoes. Tall screens already have a wider vertical field of view.
const tightOrbit=()=> (1-portraitAmount())*(1-THREE.MathUtils.smoothstep(follow.distance,2.8,3.91));
const walkLift=under=>THREE.MathUtils.lerp(under?.3:.85,-.91,tightOrbit())-.27*closePortrait();
function fovFor(on){
  const portrait=portraitAmount();
  return on?52+20*portrait+4.75*tightOrbit()+5*closePortrait():framing.fov(68+12*portrait);
}
const shoulderFor=()=>camera.aspect<.8?
  .59-.51*touchPortrait()*(1-THREE.MathUtils.smoothstep(viewportWidth,320,501)):.95;

/** Third person or first. Either way you are where you were, looking where you looked. */
function setThird(on) {
  third = on;
  if(indoor?.streamed||social?.getState().seat||activities?.controlsBody)return;
  camera.fov = fovFor(on);
  camera.updateProjectionMatrix();
  bodied = false;
  standAt(player.x, player.z, player.yaw + Math.PI, player.y);
  if (on) {
    follow.yaw = player.yaw + Math.PI;
    follow.pitch = Math.min(0.5, Math.max(-0.3, 0.02 - player.pitch));
    follow.pivot.set(0, 0, 0);
    follow.distance = follow.want;
    follow.lift = walkLift(roofed);
    follow.near = follow.lean = 1;
  } else {
    player.vx = player.vz = 0;
    field.uniforms.uWalker.value.w = 0;
  }
}

/**
 * Travel (places.js): he is at (x, z) at once, on the ground and still, facing `face` (degrees clockwise from north),
 * in whichever of the two walks he was. Nothing of where he came from comes with him: not his speed, not the roof
 * that kept the eye close, not the eye's wide opening indoors.
 */
function arriveAt(x, z, face, y=0, fromVenue=false, lookUp=null) {
  // A map pin or a multiplayer return can land between either ramp and
  // the crest. Start on the actual tread so the body clears the underside.
  if(y===0 && onAEBridge(x,z))y=paving.surfaceAt(x,z)??0;
  if(indoor?.key&&!fromVenue){indoor.leave({x,z,face,y,lookUp});return;}
  seating?.rise();
  cycle?.dismount();
  if(!locate?.on) privateLocation=false;
  const yaw = -rad(face);
  Object.assign(player, { x, z, y, vx: 0, vy: 0, vz: 0, yaw, pitch: lookUp == null ? 0.04 : rad(lookUp), onGround: true, dip: 0 });
  bodied = false;
  // (in your own eyes too his body goes with you, unseen, as it does at V)
  standAt(x, z, yaw + Math.PI, y);
  if (roofed) follow.want = wantWas;
  roofed = squeezed = false;
  roomFor = eyeAtHead = 0;
  const pitch=.05+(lookUp==null ? .034*touchPortrait() : -rad(lookUp));
  Object.assign(follow, { yaw: yaw + Math.PI, pitch, distance: follow.want, side: shoulderFor(), near: 1, lean: 1 });
  follow.lift=walkLift(roofed);
  follow.pivot.set(0, 0, 0);
  // The eye behind him comes to rest in the one step: it asks its whole line for walls and for leaves as it does
  // every frame, and a second of its easing is given it at once, so that no frame is seen from inside a crown.
  if (third) follow.update(1, walker.feet, { x: 0, y: 0 }, 0, leavesAlong, () => 0.5);
  // (and it is as open as the place it now is in asks, at once: see tick)
  const eye = third ? camera.position : { x, y: EYE+y, z };
  eyeIn = depthAt(eye);
}

/** The wind where the cloak is: the plain's, in gusts. */
function air(x, y, z, out) {
  const cx = Math.cos(wind.angle);
  const cz = Math.sin(wind.angle);
  const gust = 0.5 + 0.5 * Math.sin((x * cx + z * cz - clock * 5) / 9) * Math.sin(clock * 0.37 + z / 23);
  const speed = wind.speed * (0.25 + 0.75 * gust * gust);
  return out.set(cx * speed, .2 * Math.min(1,speed) * Math.sin(clock * 2.3 + x) * gust, cz * speed);
}

function updateWanderer(dt) {
  // (while his owner's own place is followed, locate.js, it is that which steers him, and not the keys)
  const read = readWalk(dt);
  if(seating?.update(read,third,ui?.paused))return;
  if(cycle?.update(dt,read,{third,paused:!!ui?.paused}))return;
  const inp = (!ui?.paused && locate?.steer(dt, read)) || read;
  if (!third) {
    player.yaw -= inp.look.x;
    player.pitch=THREE.MathUtils.clamp(player.pitch-inp.look.y,-1.46,1.46);
    follow.yaw=player.yaw+Math.PI;
    inp.strafe=!(inp.sprint&&inp.move.y>.1);
  }
  held.copy(walker.feet);
  const depth=nature.water.level(held.x,held.z,held.y);
  const bodyWas = walker.body.translation();
  const pack=field.uniforms.uSnow.value;
  const powder=pack>.1&&!sheltered(field,held.x,held.z)?.129*THREE.MathUtils.smoothstep(pack,.1,.9):0;
  const drag=walker.grounded?Math.max(depth>.14?.584:depth>0?.271:0,leavesAt(held.x,held.z,held.y),powder):0;
  walker.update(dt,drag>0?{...inp,surfaceDrag:drag}:inp,follow.yaw);
  // a pond's bank and the map's edge are as far as he goes
  const f = walker.feet;
  if (!inWalk(f.x, f.z) || (landAt(f.x, f.z) === LAND.water && landAt(held.x, held.z) !== LAND.water && !nearSenateWater(f.x,f.z))) {
    walker.body.setTranslation(bodyWas, true);
    physics.propagateModifiedBodyPositionsToColliders();
    walker.feet.copy(held);
    walker.speed=walker.travelSpeed=0;
    walker.vel.x=walker.vel.z=0;
    walker.wallTime=.23;
  }
  const at = walker.visualRoot(dt);
  const man = wanderer.man.object;
  man.position.copy(at);
  man.rotation.set(0, walker.yaw, 0);
  man.updateMatrixWorld(true);
  const onGround = walker.grounded && walker.mode !== 'jump' && walker.mode !== 'air';
  local.copy(walker.vel).applyAxisAngle(UP, -walker.yaw);
  animator.update(dt, { speed: walker.mode === 'move' ? walker.speed : Math.hypot(local.x, local.z), travelSpeed:walker.travelSpeed, moveAngle: walker.moveAngle, grounded: walker.grounded });
  animator.relaxHands(walker.speed);
  animator.uprightTrunk(dt, walker.speed, onGround ? 1 : 0.3);
  const looking = walker.mode === 'move' || walker.mode === 'idleExtra' ? Math.min(1, Math.max(0, 1 - (walker.speed - 1.5) / 2)) : 0;
  animator.lookToward(dt, camera.getWorldDirection(gaze), looking);
  animator.armClearance(dt);
  if (walker.mode === 'move' && !walker.strafe) animator.leanInto(dt, walker.turnRate, walker.speed, walker.accelF);
  else animator.leanInto(dt, 0, 0, 0);
  animator.placeFeet(dt, (x, z, from) => walker.ground(x, z, from, 1.4), at.y, onGround ? 1 : 0);
  player.impact=balance.update(dt,walker,onFoot());
  man.updateMatrixWorld(true);
  // (on a floor, the cloak's ground is the floor)
  const onDeck=onAEBridge(at.x,at.z);
  const under = onGround ? (at.y > .3 && !onDeck) || built(at.x, at.z) : roofed;
  if (third && !social?.getState().student) wanderer.update(dt, air, under || onDeck ? () => at.y : field.heightAt);

  // the campus knows the walker by where he stands: the grass under him, his shadow
  const landed = onGround && !player.onGround;
  const stride=walker.travelSpeed>.12&&dt>0?1/dt:0;
  Object.assign(player, { x: at.x, y: at.y, z: at.z, vx: (f.x-held.x)*stride, vz:(f.z-held.z)*stride, onGround });
  response.walkerStep(walker,animator.feetInfo,landed,balance.falling);
  if(balance.falling&&player.impact)response.tumble(player.impact);
  tread(dt);
  // his shadow: longer as the sun comes down
  const flat = Math.hypot(sky.sunDir.x, sky.sunDir.z);
  // Under a roof the eye comes in close over his shoulder: there is no room to stand six metres behind him in a
  // corridor two metres wide. (His shadow on the lawn is not thrown from a floor either.)
  field.uniforms.uWalker.value.set(at.x, at.z, 0.72, under ? 0 : Math.min(9, (1.75 * flat) / Math.max(0.05, sky.sunDir.y)));
  if (under !== roofed) {
    roofed = under;
    if (under) wantWas = follow.want;
    follow.want = under ? 2.8 : wantWas;
  }
  follow.side += ((under ? 0.3 : shoulderFor()) - follow.side) * Math.min(1, dt * 4);
  const kneel=balance.active?THREE.MathUtils.smoothstep(.907-wanderer.man.bones.pelvis.position.y,.0,.69):0;
  // A fixed look offset loses most of its effect when zoomed in. Match
  // the lens line to the pelvis in metres, including on a close orbit.
  const arm=Math.max(2.8,follow.distance);
  const fallOffset=1.18-.46*THREE.MathUtils.smoothstep(arm,2.8,5.6);
  const down=-fallOffset*(arm+6)/(arm*Math.min(1,arm/6.4));
  const aimHeight=THREE.MathUtils.lerp(walkLift(under),down,kneel);
  follow.lift += (aimHeight-follow.lift)*(1-Math.exp(-dt*(kneel>0?12:6)));

  if (third && !window.__tg?.view && !ui?.view) {
    // Hard walls shorten the arm. Narrow scenery uses the foreground mask.
    // Catch the final step without making the vertical stair response stiffer.
    const response = 17 - 5 * THREE.MathUtils.smoothstep(walker.speed, .35, 5.3);
    follow.update(dt, at, inp.look, inp.zoom, leavesAlong, () => 0.5, response);
    // Nearer than a metre and a half the picture would be mostly his cloak, so he is taken out of it. Once out he
    // stays out until the eye has had two metres for half a second together: on a stair the room comes and goes at
    // every landing, and he was out and in again within a third of a second each time. Out, the eye goes to his head,
    // so that what is seen is steady while the room behind him is not.
    local.set(at.x, at.y + 1.5, at.z);
    const room = camera.position.distanceTo(local);
    roomFor = room > 2 ? roomFor + dt : 0;
    squeezed = squeezed ? roomFor < 0.5 : room < 1.5;
    eyeAtHead += ((squeezed ? 1 : 0) - eyeAtHead) * Math.min(1, dt * 12);
    camera.position.lerp(local, eyeAtHead);
    camera.updateMatrixWorld();
    // (should you step into your own eyes, you look the way the camera did)
    player.yaw = follow.yaw - Math.PI;
    player.pitch = -follow.pitch;
  }
}

function placeCamera() {
  // A test or a film can take the camera off the walker: __tg.view = { x, z, y, turn, pitch, fov, rel }. y is
  // metres above the ground, turn degrees clockwise from north, pitch degrees up. With `rel`, x is metres to the
  // right of where the walk starts, z metres ahead of it and turn is from the way it faces. He is not drawn then.
  const view = window.__tg?.view??ui?.view;
  wanderer.group.visible = third && !view && !squeezed && eyeAtHead < 0.3;
  if (view) {
    const [x, z, turn] = view.rel ? fromStart(view.x, view.z, view.turn ?? 0) : [view.x, view.z, view.turn ?? 0];
    camera.position.set(x, view.y ?? EYE, z);
    camera.rotation.set(rad(view.pitch ?? 0), -rad(turn), 0);
    if ((view.fov ?? 68) !== camera.fov) {
      camera.fov = view.fov ?? 68;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    field.uniforms.uWalker.value.w = 0;
    return;
  }
  const fov=fovFor(third);
  if (fov !== camera.fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  const seat=social?.getState().seat;
  if(seat){
    wanderer.group.visible=seating.place(seat,third);
    return;
  }
  if(cycle?.active){
    wanderer.group.visible=false;
    if(!third)cycle.cameraFirst();
    return;
  }
  if (third) return;
  const pace = Math.min(1, Math.hypot(player.vx, player.vz) / RUN);
  const bob = !reducedMotion&&player.onGround ? Math.sin(player.bob) * 0.022 * pace/Math.max(1,framing.factor) : 0;
  camera.position.set(player.x, player.y + EYE + bob - player.dip, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld();
}

// ---- the page ------------------------------------------------------------------------------------------------
const wind = { angle: 0.9, speed: 3 };
let reducedMotion=get('reduced',matchMedia('(prefers-reduced-motion: reduce)').matches);
const climate=createClimate({
  camera,getSound:()=>ui?.sound,seasonal:nature.seasonal,
  scene,sky,field,frame,wind,renderer,phone,weatherSurfaces:[buildings,things.group,hedges,roads],
  notify:note,changed:s=>ui?.onClimate(s),reduceMotion:()=>reducedMotion
});
response=createResponse({scene,field,frame,camera,phone,quality,player,water:nature.water,
  surface:treadSurface,surfaceAt:paving.surfaceAt,sound:()=>ui?.sound,weather:()=>climate.surface,
  reduced:()=>reducedMotion,read:id=>get('skill.'+id,0),write:(id,n)=>save('skill.'+id,n)});

/** Any hour: past midnight it is the next day's. `soft` for the small steps of time going by. */
function setHour(hour, soft = false) {
  climate.hour(hour,soft);
}
let noteTimer = 0;
/** A word or two at the top of the screen, gone in a moment. */
function note(text) {
  const el = $('note');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => el.classList.remove('on'), 2550);
}
/** Goes to one of the times of day and holds it there. */
function pickTime(index) {
  const time = TIMES[(index + TIMES.length) % TIMES.length];
  const {rise,noon,set}=climate.state().daylight;
  const hours=[rise-.77,rise-.34,rise+.10,rise+1.6,noon,15.5,
    set-.86,set-.08,set+.21,set+.53,22.5,2];
  setHour(hours[TIMES.indexOf(time)]??time.hour);
  note(time.name);
}

function release(){keys.clear();input.release();}
document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('locked',document.pointerLockElement===canvas);
  if(document.pointerLockElement!==canvas)release();
});
window.addEventListener('blur',release);

// ---- the loop ------------------------------------------------------------------------------------------------
function tick(dt,prime=0) {
  if(prime)frame.enhance(prime);
  else if(quality!=='ultra'&&pixels.samples!==frame.msaa){
    frame.enhance(pixels.samples);
    const level=frame.enhanced?(quality==='high'?'ultra':'high'):quality;
    visibility.setLevel(level);
    shade.local.level?.(level);
    if(phone||quality==='medium')field.setDensity(density[level],true);
  }
  frame.beginFrame(pixels.load,graphicsMode!=='auto'||pixels.keepWarm);
  // Auxiliary views, shadows and reflections must retain intact scenery.
  field.uniforms.uSightDir.value.w=0;
  const heels=field.uniforms.uWetHeel.value;
  heels[3]=heels[7]=0;
  // On rotation the layout viewport can change one frame before the
  // resize event. Keep the replay overlay and its camera in the same frame.
  if(camera.aspect!==window.innerWidth/window.innerHeight)fitView();
  const replay=!!activities?.football.replay?.active;
  response.begin(dt,{menu:!!ui?.paused,replay,disabled:!!(window.__tg?.view||ui?.view||ui?.zoom||
    ui?.arriving||replay||privateLocation||locate?.on)});
  ui?.before(dt);
  framing.update(dt);
  response.sync(activities?.getState(),cycle?.state.slalom);
  const inSport=activities?.drive(dt,indoor?.channel||0,!!ui?.paused);
  if(inSport){
    wanderer.group.visible=false;
    indoor?.kit?.update(dt,player);
    if(window.__tg?.view)placeCamera();
  }else if(indoor?.streamed) {
    indoor.update(dt,!!ui?.paused);
    response.indoorStep(dt,walker.speed);
    if(window.__tg?.view)placeCamera();
  }else{
    if(!ui?.view){
      solidsAbout(player.x,player.z);updateWanderer(dt);indoor?.stepOutside();
    }
    placeCamera();
  }
  ui?.arriveCamera(dt);
  const game=activities?.getState();
  response.cameraStep(dt,{speed:Math.hypot(player.vx,player.vz),third,turn:inSport||indoor?.streamed?0:walker.turnRate,
    stationary:!!(social?.getState().seat||game?.phase==='result'||!ui),aim:game?.aim&&game.id!=='keep-ups',
    cycle:!!cycle?.active,inside:!!indoor?.streamed,sport:!!inSport,zoom:inSport?1:framing.factor,
    travel:!inSport||game.id==='fours'||game.id==='room-football'});
  const brushing=!inSport&&!indoor?.streamed&&!privateLocation&&!ui?.view&&!ui?.home&&!replay;
  if(brushing){
    const riding=!!cycle?.active;
    const near=leavesAt(player.x,player.z,player.y,riding?.74:.59,plantContact);
    const cut=brushPatch.step(ui?.paused?0:dt,player,near,riding,reducedMotion,plantContact);
    if(cut)response.branches(cut);
  }else if(brushPatch.count||brushPatch.cuts)brushPatch.clear();
  field.update(dt,camera,!!indoor?.streamed,reducedMotion);
  frame.update(dt, camera);
  clock += dt;
  const heading=indoor?.kit?.heading||0;
  sky.uniforms.uViewBearing.value.set(Math.cos(heading),Math.sin(heading));
  sky.update(dt, camera);
  if(!indoor?.streamed){
    // The mirror and precipitation pass can see a facade before the
    // main camera, especially in the first frame of a map jump.
    visibility.begin(camera);
    nature.update(dt, camera, reducedMotion,climate.particle,eyeIn>.65);
    nature.gate.update(ui?.paused?0:dt,player);
    nature.fauna?.update(dt,reducedMotion,ui?.sound);
  }
  climate.update(dt,!!indoor?.streamed||eyeIn>.65,!!ui?.home);
  // the eye opens to the dark: what shines by itself is written for the exposure it will be seen at, and blooms more
  // And it opens indoors: wide in the depth of a building, closing over about a second as you come out into the
  // day (a still's eye is there at once). Indoors the tubes come on with the lamps, written for whatever the
  // exposure is so that they are seen as they were mixed: under them the eye is a little less open than it is out
  // in the night, so that the dark beyond a door stays dark; and a tube-lit wall does not go blue as the night does.
  const deep = indoor?.streamed?1:depthAt(camera.position);
  eyeIn = window.__tg?.view||ui?.view ? deep : eyeIn + (deep - eyeIn) * Math.min(1, dt * 2.2);
  const tubes = THREE.MathUtils.smoothstep(sky.night, 0.03, 0.12);
  frame.exposure = field.uniforms.uEye.value = sky.exposure * (1 + (THREE.MathUtils.lerp(2.3, 0.55, tubes) - 1) * eyeIn);
  if(indoor?.streamed)frame.exposure=field.uniforms.uEye.value=sky.exposure*1.24;
  frame.bloom = phone ? 0 : 0.1 + 0.16 * sky.night;
  frame.dark = 0.7 * sky.night * (1 - Math.min(1, eyeIn * 3) * tubes);
  wanderer.tube.w=0;
  for(const inside of walkIns) {
    const u = inside.uniforms;
    u.uTubes.value = tubes;
    u.uBulbs.value = 2 / frame.exposure;
    // (and the walker is lit by the tube nearest his head, as the plaster round him is: 0.95 of it, hostelx-inside.js)
    let near = null;
    if (tubes > 0 && inside.depth(player.x, player.y + 1, player.z) > 0) {
      for (const t of inside.tubes) {
        const d = Math.hypot(t[0] - player.x, t[1] - player.y - 1.5, t[2] - player.z);
        if (d < (near?.d ?? 9) && Math.abs(t[1] - player.y - 1.6) < 2.5) near = { t, d };
      }
    }
    if (near) wanderer.tube.set(...near.t, 0.95 * tubes * u.uBulbs.value);

    const [sx, sz] = inside.own(sky.sunDir.x, sky.sunDir.z);
    u.uSunLocal.value.set(sx, sky.sunDir.y, sz);
    const [cx, cz] = inside.own(camera.position.x, camera.position.z);
    u.uCamLocal.value.set(cx, camera.position.y, cz);
  }
  if(!indoor?.streamed)guide?.update(dt);
  activities?.update(dt,{indoor:indoor?.channel||0,paused:!!ui?.paused&&(!ui.home||reducedMotion)});
  response.sync(activities?.getState(),cycle?.state.slalom);
  // Place or clear the portable goals before the local sun pass.
  if(!indoor?.streamed){
    // lampsOn() is exactly zero in daylight. Skip the entire point cloud.
    lamps.visible=field.uniforms.uNight.value>.03;
    shade.update(camera);
  }
  if(social) {
    social.update(dt,{cloak:wanderer.group.visible&&!social.getState().student,paused:!!ui?.paused&&(!ui.home||reducedMotion),seatedFirst:!wanderer.group.visible,hideRider:!!(ui?.view||window.__tg?.view),visible:wanderer.group.visible,yaw:third?walker.yaw:player.yaw+Math.PI,speed:walker.speed,indoor:indoor?.channel||0});
    if(social.getState().student||social.getState().seat) wanderer.group.visible=false;
  }
  ui?.atCamera(dt);
  if(social)poolView(camera,social,indoor?.streamed);
  frameSubject(field.uniforms,camera.position,player,third&&!squeezed&&!ui?.view&&!window.__tg?.view&&
    !ui?.home&&!indoor?.streamed&&!activities?.controlsBody&&!social?.getState().seat,
    !!cycle?.active);
  frame.render(scene,camera);
  ui?.after(dt);
}

function restoreMaps(){
  skyParts.drawn=Number.NaN;
  visibility.invalidate();
  shade.invalidate();
  nature.invalidate();
  indoor?.kit?.redraw();
  climate.relight();
}
canvas.addEventListener('webglcontextrestored', restoreMaps);
await stage('Painting the clouds');
// Lighting is first sampled when the world is drawn. Allow the worker
// to finish while physics, vegetation and the walker are being built.
const [shelter]=await Promise.all([shadeReady,skyParts.reliefReady]);
await steady();
let painted = losses;
const opening=!stepped&&!params.has('skip')&&portalSky(params);
if(opening)climate.portal(PORTALS[window.campusBoot.choice]||PORTALS[0]);
else{
  if(params.has('date'))climate.calendar(params.get('date'));
  climate.theme(params.get('theme')||'native');
  if(params.get('weather'))climate.weather(params.get('weather'));
  if(!params.has('theme')||params.has('hour'))setHour(hour0);
}
if(params.has('art'))climate.art(params.get('art'),Number(params.get('amount')??1));
else if(!stepped)climate.art(get('art','real'),get('artStrength',1));
if(passing>0)climate.pass(passing);
if(params.has('paint'))frame.paint=Number(params.get('paint'));
mark('clouds');

/**
 * For tests: what the eye is inside of, if anything. 'solid': within its near plane's reach of what a walker cannot
 * pass with no cutaway. 'foreground' is a masked prop. 'leaves' means inside a crown.
 */
const eyeBall = new RAPIER.Ball(0.12);
function eyeAmong() {
  const p = camera.position;
  const orientation={x:0,y:0,z:0,w:1};
  if(physics.intersectionWithShape(p,orientation,eyeBall,undefined,cameraSolids,walker.collider))return 'solid';
  if(physics.intersectionWithShape(p,orientation,eyeBall,undefined,undefined,walker.collider)){
    return field.uniforms.uSightDir.value.w>0?'foreground':'solid';
  }
  for (const [x, z, low, high, radius] of nearTrees(p.x, p.z, crowns)) {
    if (Math.hypot(p.x - x, p.z - z) < radius - 0.5 && p.y > low + 0.5 && p.y < high - 0.5) return 'leaves';
  }
  return null;
}

// every place with a name, and travel to each (places.js): no more than the list and the going; a map is built on it
const places = createPlaces({ arrive: arriveAt });

// for tests and filming: everything the page is made of, and a clock to drive by hand
window.__tg = { ready: false, timings, visibility, view: null, THREE, renderer, scene, camera, field, frame, sky, trees, roads, buildings, things, lamps, walker, follow, input, wanderer, animator, player, keys, shade, tick, setHour, pickTime, setThird, standAt, start: START, fromStart, inside, physics, eyeAmong, places, canStand, landAt, roadEdge };

guide = createGuide({ field, player, camera, solids:things.solids, trees:trees.trees, trunkOf, hedgeRuns, flowerRuns, open, inRing });
scene.add(guide.group);
window.__tg.guide=guide;
locate=createLocate({
  player,follow,arrive:arriveAt,canStand,
  gate:places.list.find(place=>place.id==='main-gate'),
  begin:()=>{
    cycle?.dismount();social?.leave();
    originalSpot={x:player.x,z:player.z,face:-player.yaw*180/Math.PI,third};
    privateLocation=true;
    setThird(true);
  },
  end:moved=>{
    const spot=originalSpot;originalSpot=null;
    privateLocation=false;
    if(spot&&!indoor?.key){
      setThird(spot.third);
      if(moved){
        if(canStand(spot.x,spot.z))arriveAt(spot.x,spot.z,spot.face);
        else places.goTo('main-gate');
      }
    }
  },
  changed:s=>ui?.onGPS(s)
});
window.__tg.locate=locate;
social=createSocial({THREE,scene,field,player,camera,climate,phone,quality,
  nearbyAnimal:()=>nature.fauna?.contact,
  ambientSound:()=>ui?.sound,
  gesture:id=>ui?.gesture(id),photo:()=>ui?.grab(true),activity:()=>activities?.getState().id,
  busy:()=>!!(indoor?.key||locate?.on||privateLocation||ui?.drone.mode||cycle?.active||activities?.getState().id),
  diningRoom:()=>indoor?.current?.space==='mess'?indoor.kit:null,surfaceAt:paving.surfaceAt,canStand,roadEdge,places,notify:note,
  onChange:state=>ui?.onSocial(state),canShare:()=>!locate?.on&&!privateLocation,wanderer,solids:things.solids,trees:trees.trees});
frame.focusEyes=social.focusEyes;
// The ball may be outside a narrow view on first arrival. Queue its
// shaders with the rest of the kit, before a turn brings it on screen.
// This factory still runs only when the pitch is active and nearby.
function pitchGear(...args){
  const gear=teamGear(...args);
  prepare(gear.root);
  return gear;
}
activities=createActivities({teamGear:pitchGear,equipment:shade.local.equipment,scene,camera,climate,player,walker,phone,
  feedback:response.event,onRound:response.start,impactTime:response.time,
  sound:(...args)=>ui?.sound.cue(...args),reduced:()=>reducedMotion,field,social,input,arrive:arriveAt,
  setThird,isThird:()=>third,notify:note,onChange:state=>ui?.onGame(state)});
const directory=createDirectory({buildings:BUILDINGS,places,canStand:(x,z)=>canStand(x,z)&&guide.clearAt(x,z)});
indoor=createInteriors({scene,renderer,field,phone,player,camera,walker,frame,input:{read:readWalk},framing,social,activities,directory,guide,wanderer,animator,
  external:[field.group,roads,buildings,hedges,trees.group,farLand,things.group,lamps,nature.group,guide.group],
  arriveAt,third:()=>third,notify:note,leaveGPS:()=>{cycle?.dismount();if(locate.on)locate.toggle();},release,
  time:()=>climate.state().hour,chooser:()=>ui?.open('building'),onChange:(s,crossedDoor)=>ui?.onInside(s,crossedDoor),
  returnPoint:entry=>{
    const at=entry.arrival;
    if(!privateLocation&&player.onGround){
      const b=buildings.getObjectByName(entry.label);
      const near=b?.userData.entrances?.some(d=>Math.abs(d.y-player.y)<.55&&Math.hypot(d.x-player.x,d.z-player.z)<=(d.radius||2.13));
      if(near)return {x:player.x,z:player.z,y:player.y+.03,face:-player.yaw*180/Math.PI};
    }
    if(!privateLocation&&Math.hypot(player.x-entry.x,player.z-entry.z)<82&&player.y<.3&&canStand(player.x,player.z))
      return {x:player.x,z:player.z,face:-player.yaw*180/Math.PI};
    return at;
  }});
cycle=createCycling({scene,brakeHeld:()=>input.keys.has('Space'),arrive:arriveAt,start:START,walker,player,field,camera,follow,leavesAlong,
  leavesAt,
  canStand:(x,z)=>onAEBridge(x,z)||canStand(x,z),roadEdge,
  canRide:(x,z)=>onAEBridge(x,z)||(inWalk(x,z)&&!built(x,z)&&!basinAt(x,z)&&landAt(x,z)!==LAND.water),
  feedback:response.event,surface:treadSurface,reduceMotion:()=>reducedMotion,notify:note,onChange:()=>ui?.hud.refresh(),
  allowed:()=>locate.on||privateLocation?'Stop GPS to cycle':indoor.key?'Step outside to ride':
    activities.getState().id?'Finish your game first':ui?.drone.mode?'Land before you ride':null});
seating=createSeating({things,buildings,social,player,camera,walker,follow,field,notify:note,
  enabled:()=>!locate.on&&!privateLocation&&!cycle.active&&!indoor.streamed&&!activities.getState().id&&!ui?.drone.mode});
Object.assign(window.__tg,{cycle,seating,social,paving,shelter,walkIns,climate,arriveAt,nature,activities,isThird:()=>third,directory,indoor,tumble,balance,response});
nature.fauna=campusFauna(window.__tg,{phone,quality,
  isWater:(x,z)=>basinAt(x,z)||(!onAEBridge(x,z)&&landAt(x,z)===LAND.water)
});


// Include the student, bicycle, animal and game materials in the same
// warm-up as the world. This links shader programs only. The geometry
// of an unseen building remains off the GPU until a camera needs it.
// A direct link should prime the destination, without uploading the
// regular entrance first. The UI still handles room selection and visits.
setThird(third);
if(!opening&&params.has('place'))places.goTo(params.get('place'));
if (third) updateWanderer(1 / 60);
placeCamera();
field.update(0, camera);
sky.update(0, camera);
await gpuDone();
mark('activities');
await stage('Mixing paint');
await frame.compile(scene, camera);
await steady();
if (losses !== painted) {
  restoreMaps();
  painted = losses;
}
mark('shaders');
for (let i = 0; i < 2; i++) {
  tick(1 / 30,i===0?pixels.warmSamples:0);
  await gpuDone();
}
mark('warm');
window.__tg.ready=true;

// The optional counter shares the controller's gameplay samples. A menu
// deliberately runs more slowly and must not enter the readout.
const rate = {el:null,frames:0,script:0,last:0};
function resetCounter(){
  if(!rate.el)return;
  rate.last=pixels.windows;
  rate.script=rate.frames=0;
  if(rate.el.textContent)rate.el.textContent='';
}
function showRate(on) {
  rate.el?.remove();
  rate.el = on ? Object.assign(document.createElement('div'), { id: 'rate' }) : null;
  if (!on) return;
  document.body.appendChild(rate.el);
  resetCounter();
}
function countFrame(script){
  if(ui.paused){resetCounter();return;}
  rate.frames++;rate.script+=script;
  if(rate.last===pixels.windows)return;
  const resolution=canvas.width+' × '+canvas.height+(frame.msaa?' · '+frame.msaa+'× AA':'');
  const timing=Math.round(pixels.rate)+' fps · '+pixels.p95.toFixed(1)+' ms p95';
  const detail=' · slowest '+Math.round(pixels.worst)+' ms · script '+(rate.script/rate.frames).toFixed(1)+' ms';
  rate.el.textContent=timing+(phone?'':detail)+'\n'+resolution;
  rate.last=pixels.windows;
  rate.script=rate.frames=0;
}
const runtime=window.__tg;
Object.assign(runtime,{notify:note,pixels,stepped,phone,quality,graphicsMode,canvas,params,release,showRate,TIMES,TIME_KEYS,framing,
  reduced:()=>reducedMotion,setReduced:v=>reducedMotion=v,privateMode:()=>privateLocation});
ui=runtime.ui=createUI(runtime,window.campusBoot);
bindWaterTaps(canvas,camera,nature.water,()=>!reducedMotion&&!ui.paused&&!ui.view&&!ui.zoom&&
  !indoor?.key&&!ui.drone?.mode&&!activities.getState().id&&!cycle?.state.slalom,response.event);
runtime.atlas=ui.atlas;
ui.startup();
let last = performance.now();
document.addEventListener('visibilitychange',()=>{
  last=performance.now();
  pixels.suspend();
  resetCounter();
  if(document.hidden)frame.releaseStandby();
});
if (!stepped) {
  if (params.has('fps')) showRate(true);
  renderer.setAnimationLoop((now) => {
    if(document.hidden){pixels.update(0,false);last=now;return;}
    const delta=Math.max(0,(now-last)/1000);
    if(ui.paused&&delta<.04)return;
    pixels.update(delta,!ui.paused);
    const dt=Math.min(.065,delta);
    last = now;
    const sample=!ui.paused&&pixels.measure(delta);
    const timing=sample||!!rate.el&&!ui.paused&&!phone;
    const from=timing?performance.now():0;
    tick(dt);
    const cost=timing?performance.now()-from:0;
    totals?.frame(delta,ui.paused);
    if(sample)pixels.measured(cost);
    if(rate.el)countFrame(cost);
  });
}
fitView();
if(!stepped||ui.home)tick(.016);
document.body.classList.add('ready');
