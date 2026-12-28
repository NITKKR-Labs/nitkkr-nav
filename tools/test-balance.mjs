// The player keeps a single authoritative Rapier capsule, even when the
// visible character falls. These checks exercise the same rig and skin data.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Animator } from '../src/figure/animator.js';
import { createBalance } from '../src/figure/balance.js';
import { loadMan } from '../src/figure/man.js';
import { RAPIER, physicsComing } from '../src/figure/physics.js';
import { Player } from '../src/figure/player.js';
import { PART, studentGeometry } from '../src/social/outfit.js';
import { man, rig, surfaceProbe } from './student-fixture.mjs';

const v = (...p) => new Vector3(...p);
const level = () => ({ y: 0, normal: v(0, 1, 0) });
const idle = { move: { x: 0, y: 0 } };
const run = { move: { x: 0, y: 1 }, sprint: true };

test('A voluntary fall lands once, clears both knees and recovers on the intact character rig', t => {
  const animator = new Animator(man), reaction = createBalance(man);
  const w = { feet: v(), prevFeet: v(), vel: v(), yaw: 0, grounded: true, ground: level, speed: 0 };
  const model = studentGeometry(man, rig.index, true);
  t.after(() => model.dispose());
  const rows = new Float32Array(rig.rowSize);
  const layers = new Set([PART.SHOE, PART.SKIN, PART.SLEEVE, PART.UNIFORM, PART.TROUSER]);
  const surface = surfaceProbe(model, p => layers.has(p));
  const pt = name => v().setFromMatrixPosition(man.bones[name].matrixWorld);
  const at = (s, name) => pt(name + '_' + s);
  const baseline = man.skeleton.bones.map(j => j.position.clone());
  const previous = man.skeleton.bones.map(j => j.quaternion.clone());
  let worst = 0, floor = 1, clearance = 1, count = 0;
  function frame(dt) {
    animator.update(dt, { speed: 0, grounded: true });
    animator.relaxHands(0);
    animator.armClearance(dt);
    animator.placeFeet(dt, level, 0);
    const event = reaction.update(dt, w);
    man.object.updateMatrixWorld(true);
    return event;
  }
  for (let i = 0; i < 15; i++) frame(1 / 60);
  for (let side = 0; side < 2; side++) {
    assert.ok(reaction.tumble());
    assert.equal(reaction.tumble(), false);
    let minY = 1, peak = 0, contacts = 0;
    for (let i = 0; i < 160; i++) {
      const impact = frame(1 / 60);
      if (impact) {
        assert.ok(impact > .2 && impact <= 1 && i > 20 && i < 50);
        contacts++;
      }
      const pelvis = pt('pelvis');
      minY = Math.min(minY, pelvis.y);
      peak = Math.max(peak, Math.abs(pelvis.z));
      for (const [j, bone] of man.skeleton.bones.entries()) {
        assert.ok(Math.abs(bone.quaternion.lengthSq() - 1) < 1e-5, bone.name);
        if (bone.name !== 'pelvis') assert.ok(bone.position.equals(baseline[j]), bone.name);
        if (i) worst = Math.max(worst, previous[j].angleTo(bone.quaternion));
        previous[j].copy(bone.quaternion);
      }
      if (reaction.weight < .99) continue;
      rig.write({ local: true, ground: true, speed: 0 }, i / 60, rows, 0);
      surface.pose(rows);
      for (const j of surface.vertices) floor = Math.min(floor, surface.points[j].y);
      for (const side of ['l', 'r']) {
        const hip = at(side, 'thigh'), span = at(side, 'calf').sub(hip);
        for (const key of ['hand', 'middle_03']) {
          const a = at(side, key).sub(hip);
          const u = Math.max(0, Math.min(1, a.dot(span) / span.lengthSq()));
          clearance = Math.min(clearance, a.addScaledVector(span, -u).length());
        }
      }
      count++;
    }
    assert.equal(contacts, 1);
    assert.ok(minY > .14 && minY < .23 && peak > .34);
    assert.ok(pt('pelvis').y > .92 && !reaction.active && !man.offBalance);
    assert.equal(reaction.weight, 0);
    assert.equal(w.feet.length(), 0);
  }
  t.diagnostic(count + ' active skin samples, lowest point ' + (floor * 1000).toFixed(1) +
    ' mm, smallest hand-to-thigh-axis gap ' + (clearance * 1000).toFixed(1) +
    ' mm, largest local rotation step ' + (worst * 180 / Math.PI).toFixed(2) + ' degrees at 60 Hz.');
  assert.ok(worst < .32, 'joint snapped');
  assert.ok(floor > -.014, 'skin crossed the floor');
  assert.ok(clearance > .156, 'fingers passed through jeans');
});

async function route(t, rate, height = 0) {
  await physicsComing;
  const world = new RAPIER.World(v(0, -9.81, 0));
  t.after(() => world.free());
  world.createCollider(RAPIER.ColliderDesc.cuboid(15, .25, 15).setTranslation(0, -.25, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(5, 2, .1).setTranslation(0, 2, 7));
  const man = await loadMan(), animator = new Animator(man), reaction = createBalance(man);
  const w = new Player({ RAPIER, world, man, animator, spawn: v(0, height, 0) });
  world.step();
  const dt = 1 / rate;
  const events = [];
  function play(input, duration) {
    for (let i = 0; i < Math.round(rate * duration); i++) {
      w.update(dt, input, 0);
      const p = w.visualRoot(dt);
      man.object.position.copy(p);
      man.object.rotation.y = w.yaw;
      animator.update(dt, { speed: w.speed, moveAngle: w.moveAngle, grounded: w.grounded });
      animator.placeFeet(dt, (x, z, from) => w.ground(x, z, from), p.y, w.grounded ? 1 : 0);
      const at = w.body.translation();
      const feet = [man.bones.foot_l.quaternion.clone(), man.bones.foot_r.quaternion.clone()];
      const impact = reaction.update(dt, w);
      if (impact) events.push(impact);
      assert.deepEqual(w.body.translation(), at);
      if (!reaction.falling) {
        assert.ok(man.bones.foot_l.quaternion.equals(feet[0]));
        assert.ok(man.bones.foot_r.quaternion.equals(feet[1]));
      }
    }
  }
  return { play, w, reaction, events };
}

test('A hard landing or wall hit braces the torso once, independent of frame rate', async t => {
  const drop = await route(t, 60, 2.7);
  drop.play(idle, .56);
  assert.ok(drop.reaction.active && !drop.reaction.falling);
  assert.ok(drop.events.length === 1 && drop.events[0] > .5);
  drop.play(idle, .8);
  assert.equal(drop.reaction.active, false);
  for (const rate of [30, 120]) {
    const { play, w, reaction, events } = await route(t, rate);
    play(idle, .4);
    // A normal jump must neither brace the torso nor leave the capsule
    // trapped in the floor when the player immediately sprints away.
    play({ ...idle, jump: true }, 1 / rate);
    play(idle, 1.2);
    assert.ok(w.grounded && !reaction.active && events.length === 0);
    play(run, 2.2);
    assert.ok(w.feet.z > 6.45 && w.feet.z < 6.8);
    assert.equal(events.length, 1, rate + ' Hz, wall contact repeated or missed');
    assert.ok(events[0] > .8 && events[0] <= 1);
    assert.ok(!reaction.falling);
  }
});

test('Tumbles need clear ground and yield to movement, disabled states and warps', async t => {
  const { play, w, reaction } = await route(t, 60);
  assert.ok(!reaction.tumble());
  play(idle, .3);
  const ground = w.ground;
  w.ground = () => null;
  assert.ok(!reaction.tumble());
  w.ground = () => ({ y: .19, normal: v(0, 1, 0) });
  assert.ok(!reaction.tumble());
  w.ground = ground;
  assert.ok(reaction.tumble());
  play(idle, .74);
  assert.ok(reaction.falling);
  play(run, .65);
  assert.ok(!reaction.active && w.feet.z > .6);
  assert.ok(!reaction.tumble());
  reaction.update(1 / 60, w, false);
  assert.ok(!reaction.active && !reaction.tumble());
  reaction.reset();
  assert.equal(reaction.weight, 0);
});
