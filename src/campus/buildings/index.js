// The campus's buildings: one module to a kind of building, and the list of which kind builds what.
//
// The contract of a kind, all of it:
//
//   export function mykind(field, entry) { ...; return object; }
//
//   field   the painted field (src/lib): its `uniforms` carry the sun, the sky, the haze, the noise and the brush
//           textures; spread them into a ShaderMaterial's uniforms and include COMMON in its shaders, as plain.js does.
//   entry   the building's own entry of data/campus.json, untouched: `footprint` is its outline as [x, z] points in
//           the campus's metres (x east, z south), turning either way, not closed; `holes` its courtyards, the
//           same; `levels`, `name`, `label`, `type` and `tags` as the map has them, any of them missing.
//   object  a THREE.Object3D already standing where the building stands: campus metres, y up from the ground at 0.
//           It is added to the scene as it is. Write alpha 0.4 from its shader so the paint finish leaves it crisp.
//
// A kind draws; it stops nobody. The walls the walker meets are laid from every entry's footprint and holes by
// main.js, whatever the kind. Where a building is not the shape of its footprint, its object may say so in
// `userData`: `solids`, what stands outside the footprint (as a thing's are: things/index.js), and `open`, outlines
// of footprint that can be walked under (hostelx.js has both). To add a kind: write its module beside this file,
// name it in KINDS, and give the buildings it is for a `kind` in campus.json. An entry with no `kind` is plain. To
// see a kind on a building before the map says so, ask the page: index.html?kind=B35:hostel (labels as in
// campus.json).
import * as THREE from 'three';
import { management } from './management.js';
import { market } from './market.js';
import { examination } from './examination.js';
import { senate, senateAnnex } from './senate.js';
import { library } from './library.js';
import { abhimanyuHall } from './abhimanyu.js';
import { fanibhushan } from './fanibhushan.js';
import { theatre } from './theatre.js';
import { poolStrip, indoorBadminton, volleyballShelter } from './poolside.js';
import { sportsComplex } from './sports-complex.js';
import { visvesvaraya, vivekananda } from './courtyards.js';
import { kalpana, lowerResidences } from './womens-residences.js';
import { gol, pavilions, cafe, juice } from './food.js';
import { guestHouse, healthCentre } from './hospitality.js';
import { jubileeHall } from './jubilee-hall.js';
import { lectureBlock } from './lecture-block.js';
import { lectureComplex } from './lecture-complex.js';
import { brick } from './brick.js';
import { hostel } from './hostel.js';
import { hostelx } from './hostelx.js';
import { jubilee } from './jubilee.js';
import { lodge } from './lodge.js';
import { plain } from './plain.js';
import { roofed, shed } from './shed.js';
import { slab } from './slab.js';

export const KINDS = { management, abhimanyuHall, poolStrip, indoorBadminton, volleyballShelter, lectureComplex, lectureBlock, jubileeHall, guestHouse, healthCentre, gol, pavilions, cafe, juice, kalpana, lowerResidences, visvesvaraya, vivekananda, sportsComplex, theatre, fanibhushan, library, senate, senateAnnex, examination, market, brick, hostel, hostelx, jubilee, lodge, plain, roofed, shed, slab };

export const kindOf = (entry) => entry.kind ?? 'plain';

export function createBuildings(field, entries) {
  const group = new THREE.Group();
  for (const entry of entries) {
    const object = (KINDS[kindOf(entry)] ?? plain)(field, entry);
    object.name = entry.label ?? entry.id ?? '';
    group.add(object);
  }
  return group;
}
