// Neutral joint pivots for the campus actors. All world coordinates below are
// millimetres, +Y up, +Z forward, with the actor's left hand on +X. Local axes
// match world axes at rest so the same rig can be posed directly or animated.
import * as THREE from 'three';
import { composeClips } from './gaits.js';

const fingers = {
  index:  [[838, 1504, -41], [868, 1504, -41], [894, 1504, -41], [924, 1504, -41]],
  middle: [[839, 1509, -70], [877, 1509, -72], [908, 1509, -73], [938, 1509, -75]],
  pinky:  [[823, 1504, -114], [847, 1504, -115], [864, 1504, -117], [887, 1504, -118]],
  ring:   [[833, 1510, -92], [867, 1510, -94], [895, 1510, -95], [925, 1510, -96]],
  thumb:  [[764, 1505, -46], [792, 1490, -31], [825, 1471, -14], [850, 1457, -2]],
};

export function campusSkeleton() {
  const object = new THREE.Group(), armature = new THREE.Group();
  object.name = 'Scene';
  armature.name = 'Armature';
  object.add(armature);
  const bones = {}, pivots = {}, joints = [];
  const add = (name, parent, x, y, z) => {
    const bone = new THREE.Bone();
    bone.name = name;
    pivots[name] = new THREE.Vector3(x, y, z).multiplyScalar(0.001);
    bone.position.copy(pivots[name]);
    if (parent) bone.position.sub(pivots[parent]);
    (parent ? bones[parent] : armature).add(bone);
    bones[name] = bone;
    joints.push(bone);
    return name;
  };
  add('root', null, 0, 0, 0);
  add('pelvis', 'root', 0, 982.91, -53.72);
  add('spine_01', 'pelvis', 0, 1095.5, -25.84);
  add('spine_02', 'spine_01', 0, 1232.79, -8.89);
  add('spine_03', 'spine_02', 0, 1390.27, -13.91);
  add('neck_01', 'spine_03', 0, 1582.99, -20.16);
  add('Head', 'neck_01', 0, 1684.8, -0.57);
  for (const [s, sign] of [['l', 1], ['r', -1]]) {
    add('clavicle_' + s, 'spine_03', 24 * sign, 1508, 3);
    add('upperarm_' + s, 'clavicle_' + s, 190 * sign, 1509, -75);
    add('lowerarm_' + s, 'upperarm_' + s, 454 * sign, 1509, -80);
    add('hand_' + s, 'lowerarm_' + s, 723 * sign, 1509, -75);
    for (const [finger, chain] of Object.entries(fingers)) {
      let parent = 'hand_' + s;
      chain.forEach(([x, y, z], i) => {
        const suffix = i === 3 ? '04_leaf' : '0' + (i + 1);
        parent = add(finger + '_' + suffix + '_' + s, parent, x * sign, y, z);
      });
    }
  }
  for (const [s, sign] of [['l', 1], ['r', -1]]) {
    add('thigh_' + s, 'pelvis', 112.98 * sign, 999.42, -3.81);
    add('calf_' + s, 'thigh_' + s, 112.98 * sign, 545.41, -6.98);
    add('foot_' + s, 'calf_' + s, 112.98 * sign, 92.46, -43.38);
    add('ball_' + s, 'foot_' + s, 115.87 * sign, 26.23, 89.29);
    add('ball_leaf_' + s, 'ball_' + s, 112 * sign, 32, 164);
  }
  object.updateMatrixWorld(true);
  return { object, bones, skeleton: new THREE.Skeleton(joints) };
}

export async function loadMan({ onProgress } = {}) {
  const rig = campusSkeleton();
  const library = composeClips(rig.bones, onProgress);
  return { ...rig, ...library };
}

/** Raw travel is in metres. Rapier supplies height and rotates the displacement. */
export function rootAt(clip, t, outPos = new THREE.Vector3()) {
  const tr = clip.tracks.find((x) => x.name === 'root.position');
  if (!tr) return outPos.set(0, 0, 0);
  const times = tr.times, v = tr.values;
  if (t <= times[0]) return outPos.set(v[0], 0, v[2]);
  const last = times.length - 1;
  if (t >= times[last]) return outPos.set(v[last * 3], 0, v[last * 3 + 2]);
  let i = 0;
  while (times[i + 1] < t) i++;
  const k = (t - times[i]) / (times[i + 1] - times[i]);
  return outPos.set(v[i * 3] + (v[i * 3 + 3] - v[i * 3]) * k, 0, v[i * 3 + 2] + (v[i * 3 + 5] - v[i * 3 + 2]) * k);
}
