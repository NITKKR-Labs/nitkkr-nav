// CPU-only checks of the authored poses, the in-game mixer and the actual
// Rapier controller. No viewer, downloaded models or network access needed.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import { campusSkeleton, loadMan, rootAt } from '../src/figure/man.js';
import { Animator, SETUP } from '../src/figure/animator.js';
import { Player, yawAt } from '../src/figure/player.js';
import { RAPIER, physicsComing } from '../src/figure/physics.js';

const up = new T.Vector3(0, 1, 0);
const flat = () => ({ y: 0, normal: up });
const close = (a, b, tolerance = 1e-5) =>
  assert.ok(Math.abs(a - b) <= tolerance, 'expected ' + b + ' ± ' + tolerance + ', got ' + a);
const sides = ['l', 'r'];
const digits = ['index', 'middle', 'pinky', 'ring', 'thumb'];
const joints = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'];
for (const s of sides) {
  for (const n of ['clavicle', 'upperarm', 'lowerarm', 'hand']) joints.push(n + '_' + s);
  for (const digit of digits) for (const n of ['01', '02', '03', '04_leaf']) joints.push(digit + '_' + n + '_' + s);
}
for (const s of sides) for (const n of ['thigh', 'calf', 'foot', 'ball', 'ball_leaf']) joints.push(n + '_' + s);

test('The campus rig keeps its balance through full strides, slopes, steps and a live controller route', async t => {
  let progress = 0;
  const man = await loadMan({ onProgress: v => { progress = v; } });
  assert.equal(progress, 1);
  assert.equal(man.skeleton.bones.length, 65);
  assert.deepEqual(man.skeleton.bones.map(b => b.name), joints);
  assert.notEqual(man.bones.pelvis, campusSkeleton().bones.pelvis);
  for (const bone of man.skeleton.bones) assert.deepEqual(bone.quaternion.toArray(), [0, 0, 0, 1]);
  const at = (name, x = 0, y = 0, z = 0) => new T.Vector3(x, y, z).applyMatrix4(man.bones[name].matrixWorld);
  close(at('Head').y, 1.6848);
  close(at('hand_l').x, 0.723);
  close(at('foot_r').y, 0.09246);
  close(at('ball_r').z, 0.08929);
  for (const [name, speed] of [['Walk', 1.45], ['Run', 5.3], ['Sprint', 7]]) close(man.motion[name].speed, speed);
  for (const [s, sign] of [['L', 1], ['R', -1]]) for (const deg of [90, 180]) {
    const raw = man.raw['Turn' + deg + '_' + s];
    close(yawAt(raw, raw.duration), sign * deg * Math.PI / 180);
  }
  const mixer = new T.AnimationMixer(man.object);
  const animator = new Animator(man);
  const sole = s => [at('foot_' + s, 0, -0.09246, -0.0725), at('ball_' + s, 0, -0.02623, 0),
    at('ball_leaf_' + s, 0, -0.032, 0)];
  let contacts = 0;
  for (const [name, c] of Object.entries(man.clips)) {
    const info = man.info[name], raw = man.raw[name];
    assert.ok(c.validate() && raw.validate(), name);
    assert.ok(!c.tracks.some(t => t.name.startsWith('root.')), name);
    for (const digit of digits) for (const s of sides) {
      for (const j of ['01', '02', '03']) assert.ok(c.tracks.some(t => t.name === digit + '_' + j + '_' + s + '.quaternion'));
    }
    if (info.stance || ['Idle', 'AM_Idle', 'Idle_Tired', 'Jump_Loop'].includes(name)) {
      for (const t of c.tracks) {
        const n = t.getValueSize();
        for (let i = 0; i < n; i++) close(t.values[i], t.values[t.values.length - n + i]);
      }
    }
    const action = mixer.clipAction(raw);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const pins = {}, stride = rootAt(raw, c.duration);
    const last = new Map();
    for (let i = 0; i < info.n; i++) {
      const u = i / (info.n - 1);
      action.time = u * c.duration;
      mixer.update(0);
      man.object.updateMatrixWorld(true);
      const hip = at('pelvis');
      assert.ok(hip.y > 0.76 && hip.y < 1.02, name);
      for (const b of man.skeleton.bones) {
        close(b.quaternion.length(), 1);
        if (i) {
          const angle = b.quaternion.clone().normalize().angleTo(last.get(b));
          assert.ok(angle < 0.54, name + ' discontinuity at ' + b.name + ', sample ' + i);
        }
        last.set(b, b.quaternion.clone().normalize());
      }
      for (const [j, s] of sides.entries()) {
        if (name === 'Idle' || name === 'AM_Idle') {
          // Measure from the moving hips. A weight shift should carry
          // both arms with the body while leaving room for the sleeves.
          const sign = s === 'l' ? 1 : -1;
          const elbow = (at('lowerarm_' + s).x - hip.x) * sign;
          const wrist = (at('hand_' + s).x - hip.x) * sign;
          assert.ok(elbow > 0.243 && elbow < 0.255 && wrist > 0.252 && wrist < 0.265, name + ' arm curve');
        }
        const ankle = at('foot_' + s);
        const target = info.feet[s][i].clone().applyMatrix4(man.bones.root.matrixWorld);
        close(ankle.distanceTo(target), 0);
        const [heel, ball, tip] = sole(s);
        const gap = Math.min(heel.y, ball.y, tip.y);
        assert.ok(gap > -1e-5, name + ' shoe penetrates floor');
        if (name === 'Jump_Loop') assert.ok(gap > 0.06);
        const cycle = u + j * 0.5;
        if (info.stance && cycle % 1 < info.stance) {
          close(gap, 0);
          const pin = animator.measureShoe(s, flat, 0, 1).pin;
          pin.y = 0;
          pin.addScaledVector(stride, -Math.floor(cycle));
          pins[s] ??= pin;
          close(pin.distanceTo(pins[s]), 0);
          contacts++;
        }
      }
      if (['Walk', 'Run', 'Sprint'].includes(name) && !i) {
        assert.ok(at('thigh_l').z > at('thigh_r').z);
        assert.ok(at('upperarm_l').z < at('upperarm_r').z);
        assert.ok(at('hand_l').z + 0.24 < at('hand_r').z);
      }
    }
    action.stop();
  }
  assert.ok(contacts > 450);

  // Exercise interpolated frames and the contact lock at multiple refresh rates.
  for (const fps of [30, 60, 120]) for (const speed of [1.45, 5.3, 7]) {
    const dt = 1 / fps;
    animator.lock = animator.lockOff = null;
    const held = {};
    let pinned = 0;
    for (let i = 0; i < 2 * fps; i++) {
      man.object.position.z += speed * dt;
      animator.update(dt, { speed });
      animator.placeFeet(dt, flat, 0);
      if (i < fps / 2) continue;
      for (const s of sides) {
        if (!animator.feetInfo[s].pinned) { held[s] = null; continue; }
        const pin = animator.measureShoe(s, flat, 0, 1).pin;
        pin.y = 0;
        held[s] ??= pin;
        close(pin.distanceTo(held[s]), 0, 0.001);
        pinned++;
      }
    }
    assert.ok(pinned > fps * 0.35, 'missing support at ' + speed + ' m/s');
  }

  man.object.position.set(0, 0, 0);
  const ramp = (x, z) => ({ y: 0.25 * z + 0.12 * x, normal: new T.Vector3(-0.12, 1, -0.25).normalize() });
  const stair = x => ({ y: x > 0 ? 0.17 : -0.02, normal: up });
  for (const surface of [ramp, stair, flat]) {
    animator.lock = animator.lockOff = null;
    for (let i = 0; i < 60; i++) {
      animator.update(1 / 60, { speed: 0 });
      animator.placeFeet(1 / 60, surface, 0);
    }
    for (const s of sides) for (const p of sole(s)) close(p.y, surface(p.x, p.z).y, 0.001);
  }
  const hold = () => {
    animator.update(0, { speed: 0 });
    animator.relaxHands(0);
    return man.bones.index_02_l.quaternion.clone().normalize();
  };
  const reference = hold();
  for (let i = 0; i < 15; i++) close(hold().angleTo(reference), 0);

  await physicsComing;
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(32, 0.25, 50).setTranslation(0, -0.25, 0));
  const player = new Player({ RAPIER, world, man, animator, spawn: new T.Vector3() });
  world.step();
  const idle = { move: { x: 0, y: 0 } }, run = { move: { x: 0, y: 1 } };
  const modes = new Set(), seen = new Set(), starts = [];
  let peak = 0;
  function play(input, frames, yaw = 0) {
    const dt = 1 / 60;
    for (let i = 0; i < frames; i++) {
      const prev = player.mode;
      player.update(dt, input, yaw);
      if (prev === 'start' && player.mode === 'move') starts.push(player.speed);
      modes.add(player.mode);
      seen.add(animator.state.clip);
      peak = Math.max(peak, player.feet.y);
      const root = player.visualRoot(dt);
      man.object.position.copy(root);
      man.object.rotation.y = player.yaw;
      man.object.updateMatrixWorld(true);
      animator.update(dt, { speed: player.speed, moveAngle: player.moveAngle });
      animator.relaxHands(player.speed);
      animator.uprightTrunk(dt, player.speed);
      animator.lookToward(dt, player.facing(), 1);
      animator.armClearance(dt);
      animator.leanInto(dt, player.turnRate, player.speed, player.accelF);
      animator.placeFeet(dt, (x, z, from) => player.ground(x, z, from), root.y, player.grounded ? 1 : 0);
      man.object.updateMatrixWorld(true);
      for (const b of man.skeleton.bones) assert.ok(b.matrixWorld.elements.every(Number.isFinite), b.name);
    }
  }
  try {
    play(idle, 12);
    for (const [inp, speed] of [[{ ...run, walk: true }, 1.45], [run, 5.3], [{ ...run, sprint: true }, 7]]) {
      play(inp, 108);
      close(player.speed, speed);
      if (speed === SETUP.speeds.sprint) {
        play({ ...inp, jump: true }, 1);
        play(inp, 60);
        assert.ok(seen.has('Jump_Land_Sprint') && player.grounded);
      }
      play(idle, 90);
      close(player.speed, 0);
    }
    assert.deepEqual(starts, [SETUP.speeds.walk, SETUP.speeds.run, SETUP.speeds.sprint]);
    play({ ...idle, jump: true }, 1);
    play(idle, 80);
    assert.ok(peak > 0.66 && player.grounded);
    play({ move: { x: -1, y: 0 }, strafe: true }, 64);
    const before = player.feet.z;
    play(idle, 36);
    close(player.feet.z, before, 0.03);
    play(run, 58, Math.PI);
    close(player.yaw, Math.PI, 0.01);
    for (const mode of ['start', 'move', 'stop', 'jump', 'land', 'turn']) assert.ok(modes.has(mode), mode);
  } finally {
    world.free();
  }
  t.diagnostic('Fresh motion passed for ' + joints.length + ' joints, ' + Object.keys(man.clips).length +
    ' actions and ' + contacts + ' grounded samples, including slopes and a Rapier route.');
});
