// The landscape owns its fine, local patches. The main scene and overview
// share the coarser landmark geometry and the surveyed silhouettes.
import * as THREE from 'three';
import { loadGroundTextures } from '../lib/ground.js';
import { createWater, mainLake } from './water.js';
import { geese } from './geese.js';
import { shore } from './shore.js';
import lawn from './textures/grass.webp';
import lawnN from './textures/grass-n.webp';
import lawnLite from './textures/grass-lite.webp';
import lawnNLite from './textures/grass-n-lite.webp';
import { sprays } from './sprays.js';
import { ornamentalBasin } from './basin.js';
import { flight } from './flight.js';
import { nearPlants } from './near.js';
import { pitchDetail } from './pitch-grass.js';
import { crossingRotor } from '../campus/architecture/garden-gate.js';

export function prepareGround(field,renderer,phone,quality) {
  const small=phone||quality==='low';
  const turf=small?[lawnLite,lawnNLite]:[lawn,lawnN];
  return loadGroundTextures(renderer,field.liteMaps?'./textures/lite/':'./textures/',turf).then(({soil,soilNormal,dirt,dirtNormal}) => {
    const { tSoil, tSoilN, tDirt, tDirtN } = field.ground.uniforms;
    tSoil.value = soil;
    tSoilN.value = soilNormal;
    tDirt.value = dirt;
    tDirtN.value = dirtNormal;
  }).catch(() => { /* Keep neutral fallback texels on a decode error. */ });
}

export function createNature({scene, field, renderer, phone, quality, trees, sky, buildings, street, surface, ready=prepareGround(field,renderer,phone,quality)}) {
  const group = new THREE.Group();
  group.name = 'Campus landscape';
  scene.add(group);
  const small=phone||quality==='low';
  const sodium=Array.from({length:4},()=>new THREE.Vector3());
  const birds=mainLake?geese(field):null;
  const bank=mainLake?shore(field,small,sodium):null;
  const water=createWater({buildings,street,field,renderer,trees,sky,phone,quality,sodium,
    flock:birds?.moving??Array.from({length:5},()=>new THREE.Vector4())});
  const hedges=scene.children.find(part=>part.userData.hedgeRuns)?.userData.hedgeRuns;
  const foliage=sprays(field,trees,hedges,small);
  const close=nearPlants(field,trees,small,surface);
  const turf=pitchDetail(field,small,quality);
  if(mainLake) {
    group.add(birds.mesh,bank.group);
    water.reflected.add(birds.reflected,bank.reflected,foliage.reflected);
  }
  const basin=ornamentalBasin(field,small);
  const gate=crossingRotor(field);
  group.add(gate.group);
  if(basin) group.add(basin.mesh);
  const wildlife=flight(field,small);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  group.add(water.mesh,foliage.mesh,close.group,turf.mesh,wildlife.passing,wildlife.garden);
  water.reflected.add(wildlife.reflected);
  return {
    group, ready, gate, water:water.motion, invalidate(){water.invalidate();},
    get rustle(){return close.group.visible?close.falling.rustle:0;},
    seasonal:close.seasonal,
    update(dt,camera,reduced=motion.matches,weather=0,inside=false) {
      birds?.update(camera,reduced);
      bank?.update(camera);
      basin?.update(reduced);
      foliage.update(camera);
      close.update(camera,dt,reduced||inside,weather);
      turf.update(camera,reduced);
      wildlife.update(camera,reduced);
      water.update(dt,camera,reduced);
    },
  };
}
