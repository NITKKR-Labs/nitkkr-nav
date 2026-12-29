// Play the campus performances, mixing at a common left-foot contact phase.
// Terrain contact and input-dependent secondary motion happen after the mix.
import * as THREE from 'three';
import { heelOffset } from './pose.js';

const { Quaternion, Vector3, Matrix4 } = THREE;
const UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const TAU = 2 * Math.PI;
// For a tiny negative heading (e.g. -2e-17), subtracting floor can
// round back to one. The first direction then owns the entire blend.
const wrap = value => {
  const fraction = value - Math.floor(value);
  return fraction < 1 ? fraction : 0;
};
const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
const clamp = THREE.MathUtils.clamp;
const fade = t => t * t * (3 - 2 * t);
const sides = [['l', 1], ['r', -1]];

export const SETUP = {
  idle: 'Idle', idleMix: [['Idle', 0.58], ['AM_Idle', 0.42]],
  walk: 'Walk', run: 'Run', sprint: 'Sprint',
  // [degrees toward the actor's left, walk, jog]
  strafe: [[0, 'Walk', 'Jog'], [45, 'Walk_Fwd_L', 'Jog_Fwd_L'], [90, 'Walk_L', 'Jog_L'],
    [135, 'Walk_Bwd_L', 'Walk_Bwd_L'], [180, 'Walk_Bwd', 'Walk_Bwd'],
    [-135, 'Walk_Bwd_R', 'Walk_Bwd_R'], [-90, 'Walk_R', 'Jog_R'], [-45, 'Walk_Fwd_R', 'Jog_Fwd_R']],
  speeds: { walk: 1.45, run: 5.3, sprint: 7, strafeWalk: 1.45, strafeJog: 3.6 },
};

export class Animator {
  constructor(man, setup = SETUP) {
    this.man = man;
    this.setup = setup;
    this.object = man.object;
    this.bones = man.bones;
    this.mixer = new THREE.AnimationMixer(this.object);
    // Three skips writing unchanged samples. Preserve the unmodified pose
    // so a held frame never accumulates hand curls or terrain offsets.
    this.baseRotation = man.skeleton.bones.filter(b => b !== this.bones.root && !b.name.includes('leaf'))
      .map(b => [b, b.quaternion.clone()]);
    this.basePosition = this.bones.pelvis.position.clone();
    // The composer records each shoe target before baking local keyframes.
    this.info = man.info;
    this.actions = [{}, {}, {}];
    this.playing = new Set();
    this.layers = [];
    this.phase = 0;
    this.lean = this.pitchLean = this.upright = 0;
    this.idleClock = this.tiredMix = 0;
    this.tired = false;
    this.look = { yaw: 0, pitch: 0 };
    this.armPush = { l: 0, r: 0 };
    this.ik = { l: 0, r: 0, pelvis: 0, on: true };
    this.debug = {};
    this.idleClip = setup.idle;
    this.enter(this.locoState({ strafe: false }));
  }

  feetAt(name, u) {
    const { feet, n } = this.info[name];
    const i = Math.round(wrap(u) * (n - 1));
    return [feet.l[i], feet.r[i]];
  }

  currentFeet() {
    this.object.updateMatrixWorld(true);
    const inv = new Matrix4().copy(this.bones.root.matrixWorld).invert();
    return sides.map(([s]) => this.bones['foot_' + s].getWorldPosition(new Vector3()).applyMatrix4(inv));
  }

  closest(name, feet, from, to) {
    const info = this.info[name];
    let u = from, error = Infinity;
    for (let i = Math.ceil(from * (info.n - 1)); i <= Math.floor(to * (info.n - 1)); i++) {
      const d = info.feet.l[i].distanceToSquared(feet[0]) + info.feet.r[i].distanceToSquared(feet[1]);
      if (d < error) { error = d; u = i / (info.n - 1); }
    }
    return { name, u, error };
  }

  match(name, feet, from = 0, to = 1) {
    return this.closest(name, feet, from, to).u;
  }

  matchPhase(name, feet) {
    return wrap(this.match(name, feet));
  }

  brake(name) {
    const feet = this.currentFeet();
    // Match the supporting foot without walking through a variable
    // amount of the previous stride before braking.
    const left = this.closest(name, feet, 0, 0);
    const right = this.closest(name + '_R', feet, 0, 0);
    return this.oneShot('stop', left.error < right.error ? left.name : right.name);
  }

  enter(state, duration = 0.2) {
    if (this.layers.length === this.actions.length) {
      // A new input can interrupt an existing fade. Reuse the quietest layer.
      const smallest = this.layers.reduce((a, b) => a.weight < b.weight ? a : b);
      this.layers.splice(this.layers.indexOf(smallest), 1);
    }
    const slot = this.actions.findIndex((_, i) => !this.layers.some(l => l.slot === i));
    const sum = this.layers.reduce((total, l) => total + l.weight, 0);
    for (const l of this.layers) l.start = l.weight / (sum || 1);
    this.fadeTime = sum ? 0 : 1;
    this.fadeDuration = Math.max(0.001, duration);
    this.layers.push({ state, weight: sum ? 0 : 1, start: 0, slot });
    this.state = state;
    return state;
  }

  locoState(opts = {}) {
    const st = { kind: 'loco', ...opts };
    st.sample = (ctx, dt) => {
      const live = st === this.state;
      if (live || !st.last) st.last = { speed: ctx.speed, travelSpeed: ctx.travelSpeed, moveAngle: ctx.moveAngle, strafe: st.strafe };
      if (st.braced) st.last.travelSpeed = 0;
      return this.sampleLoco(st.last, dt, live, st);
    };
    return st;
  }

  sampleLoco(ctx, dt, live = true, st = this.state) {
    const S = this.setup, sp = S.speeds;
    const v = Math.max(0, ctx.speed);
    const parts = new Map();
    const add = (clip, w, synced = true) => {
      if (w < 1e-6) return;
      const p = parts.get(clip) ?? { clip, w: 0, synced };
      p.w += w;
      parts.set(clip, p);
    };
    if (live) this.tiredMix = damp(this.tiredMix, this.tired ? 1 : 0, 1.25, dt);
    const walk = Math.min(1, v / (ctx.strafe ? sp.strafeWalk : sp.walk));
    if (walk < 1) {
      for (const [clip, w] of S.idleMix ?? [[this.idleClip, 1]]) add(clip, w * (1 - walk) * (1 - this.tiredMix), false);
      add('Idle_Tired', (1 - walk) * this.tiredMix, false);
    }
    if (ctx.strafe) {
      const jog = clamp((v - sp.strafeWalk) / (sp.strafeJog - sp.strafeWalk), 0, 1);
      const p = wrap((ctx.moveAngle || 0) / TAU) * S.strafe.length;
      const i = Math.floor(p), t = p - i;
      for (const [j, w] of [[i, 1 - t], [(i + 1) % S.strafe.length, t]]) {
        const [, stroll, hustle] = S.strafe[j];
        add(stroll, walk * (1 - jog) * w);
        add(hustle, walk * jog * w);
      }
    } else {
      const run = clamp((v - sp.walk) / (sp.run - sp.walk), 0, 1);
      const sprint = clamp((v - sp.run) / (sp.sprint - sp.run), 0, 1);
      add(S.walk, walk * (1 - run));
      add(S.run, run * (1 - sprint));
      add(S.sprint, sprint);
    }
    // Blend the distance vectors, including zero for the standing pose. This
    // shortens steps for slow analog input and when changing strafe direction.
    const stride = new Vector3();
    for (const p of parts.values()) if (p.synced) {
      const m = this.man.motion[p.clip];
      stride.addScaledVector(m.velocity, m.duration * p.w);
    }
    const distance = stride.length();
    st.phase = live ? this.phase : st.phase ?? this.phase;
    // A wall stops the tread immediately. The upper body can still finish
    // blending out of a stride. Bound cadence when accelerating from rest.
    const travel = clamp(ctx.travelSpeed ?? v, 0, v * 1.2);
    if (travel > .14 && distance > 0.001) st.phase = wrap(st.phase + travel * dt / distance);
    if (live) this.phase = st.phase;
    const list = Array.from(parts.values());
    for (const p of list) {
      const duration = this.info[p.clip].duration;
      p.time = p.synced ? st.phase * duration : this.idleClock % duration;
    }
    if (live) this.debug.loco = list.map(p => p.clip + '=' + p.w.toFixed(2)).join(' ');
    return list;
  }

  oneShot(kind, clip, { from = 0, to = 1, rate = 1, loop = false, then = null } = {}) {
    const duration = this.info[clip].duration;
    const st = { kind, clip, from, u: from, prevU: from, to, rate, loop, done: false, then };
    st.sample = (ctx, dt) => {
      st.prevU = st.u;
      st.u += dt * rate / duration;
      if (st.u >= to) {
        if (loop) st.u = from + wrap((st.u - from) / (to - from)) * (to - from);
        else { st.u = to; st.done = true; }
      }
      return [{ clip, w: 1, time: st.u * duration }];
    };
    return st;
  }

  action(name, slot) {
    if (this.actions[slot][name]) return this.actions[slot][name];
    const c = this.man.clips[name];
    // A separate clock per layer, but identical immutable sample buffers.
    const layer = slot ? new THREE.AnimationClip(name, c.duration, c.tracks) : c;
    const action = this.mixer.clipAction(layer).setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.timeScale = 0;
    this.actions[slot][name] = action;
    return action;
  }

  update(dt, ctx) {
    this.idleClock += dt;
    this.fadeTime = Math.min(1, this.fadeTime + dt / this.fadeDuration);
    const rise = fade(this.fadeTime);
    if (rise === 1) this.layers = this.layers.slice(-1);
    const playing = new Set();
    this.lastMix = [];
    for (const l of this.layers) {
      l.weight = l.state === this.state ? rise : l.start * (1 - rise);
      for (const p of l.state.sample(ctx, dt)) {
        const weight = l.weight * p.w;
        if (weight <= 0) continue;
        const a = this.action(p.clip, l.slot);
        a.play();
        a.time = p.time;
        a.setEffectiveWeight(weight);
        playing.add(a);
        if (weight > 0.005) this.lastMix.push([p.clip, +weight.toFixed(3), +p.time.toFixed(3)]);
      }
    }
    for (const a of this.playing) if (!playing.has(a)) a.stop();
    this.playing = playing;
    this.lastMix.sort((a, b) => b[1] - a[1]);
    for (const [bone, q] of this.baseRotation) bone.quaternion.copy(q);
    this.bones.pelvis.position.copy(this.basePosition);
    this.mixer.update(0);
    for (const [bone, q] of this.baseRotation) q.copy(bone.quaternion);
    this.basePosition.copy(this.bones.pelvis.position);
    this.object.updateMatrixWorld(true);
  }

  // Clips already contain distinct hand poses. Give each free fingertip a
  // tiny delayed movement so the whole hand never closes at the same instant.
  relaxHands(speed, weight = 1) {
    const amount = weight * (0.03 + 0.026 * clamp(speed / 7, 0, 1));
    for (const [s, sign] of sides) {
      const tick = 2.82 * this.idleClock + sign * 1.13;
      for (const [i, name] of ['index', 'middle', 'ring', 'pinky'].entries()) {
        const curl = sign * amount * Math.sin(tick + i * 0.73 + 0.4 * Math.sin(TAU * this.phase));
        this.bones[name + '_02_' + s].rotateZ(curl);
        this.bones[name + '_03_' + s].rotateZ(curl * 0.55);
      }
      this.bones['thumb_02_' + s].rotateY(sign * amount * Math.cos(tick));
    }
  }

  uprightTrunk(dt, speed, weight = 1) {
    if (this.uprightOn === false) return;
    const b = this.bones;
    const axis = b.neck_01.getWorldPosition(new Vector3()).sub(b.pelvis.getWorldPosition(new Vector3()));
    const forward = Z.clone().applyQuaternion(this.object.quaternion);
    const angle = Math.atan2(axis.dot(forward), axis.y);
    const active = this.state.kind === 'loco' ? clamp((speed - 0.4) / 1.25, 0, 1) : 0;
    const excess = clamp(angle - 0.2 - 0.017 * speed, 0, 0.21);
    this.upright = damp(this.upright, active * weight * excess, 8, dt);
    for (const joint of [b.spine_01, b.spine_02, b.spine_03]) joint.rotateX(-0.47 * this.upright);
    b.neck_01.rotateX(this.upright);
  }

  lookToward(dt, dirWorld, weight) {
    const d = dirWorld.clone().applyQuaternion(this.object.quaternion.clone().invert());
    const heading = Math.atan2(d.x, d.z);
    const influence = (1 - fade(clamp((Math.abs(heading) - 1.54) / 0.49, 0, 1))) * weight;
    const pitch = clamp(Math.asin(clamp(d.y, -1, 1)) / 2 + 0.08, -0.14, 0.34);
    this.look.yaw = damp(this.look.yaw, clamp(heading, -1, 1) * influence, 5, dt);
    this.look.pitch = damp(this.look.pitch, pitch * influence, 5, dt);
    for (const [name, k] of [['spine_03', 0.16], ['neck_01', 0.36], ['Head', 0.48]]) {
      this.bones[name].rotateY(this.look.yaw * k).rotateX(-this.look.pitch * k);
    }
  }

  armClearance(dt) {
    const b = this.bones;
    const inv = this.object.matrixWorld.clone().invert();
    const pos = name => b[name].getWorldPosition(new Vector3()).applyMatrix4(inv);
    const center = pos('spine_03');
    for (const [s, sign] of sides) {
      const elbow = pos('lowerarm_' + s);
      const clearance = (elbow.x - center.x) * sign;
      const need = clamp(((this.armMin ?? 0.218) - clearance) / 0.26, 0, 0.34);
      this.armPush[s] = Math.max(need, damp(this.armPush[s], need, 9, dt));
      if (this.armPush[s] > 1e-5) {
        const q = new Quaternion().setFromAxisAngle(Z, this.armPush[s] * sign);
        const shoulder = b['upperarm_' + s];
        const collar = this.object.quaternion.clone().invert().multiply(shoulder.parent.getWorldQuaternion(new Quaternion()));
        shoulder.quaternion.premultiply(collar.clone().invert().multiply(q).multiply(collar));
      }
    }
  }

  leanInto(dt, turnRate, speed, forwardAccel) {
    this.lean = damp(this.lean, clamp(-turnRate * speed * 0.035, -0.22, 0.22), 6, dt);
    this.pitchLean = damp(this.pitchLean, clamp(forwardAccel * 0.012, -0.08, 0.1), 5, dt);
    for (const name of ['spine_01', 'spine_02', 'spine_03']) {
      this.bones[name].rotateZ(this.lean / 3).rotateX(this.pitchLean / 3);
    }
    this.bones.neck_01.rotateZ(-0.35 * this.lean).rotateX(-0.28 * this.pitchLean);
  }

  // Solve a correction in world space using the animated knee as the pole.
  // The small forward term keeps the bend continuous near full extension.
  legIK(side, delta) {
    const hip = this.bones['thigh_' + side], knee = this.bones['calf_' + side], foot = this.bones['foot_' + side];
    const h = hip.getWorldPosition(new Vector3()), k = knee.getWorldPosition(new Vector3());
    const a = foot.getWorldPosition(new Vector3()), q = foot.getWorldQuaternion(new Quaternion());
    const upper = k.clone().sub(h), lower = a.clone().sub(k);
    const l1 = upper.length(), l2 = lower.length();
    const axis = a.add(delta).sub(h);
    const d = clamp(axis.length(), Math.abs(l1 - l2) + 0.002, l1 + l2 - 0.001);
    axis.normalize();
    const pole = upper.clone().addScaledVector(axis, -upper.dot(axis));
    const forward = Z.clone().applyQuaternion(this.object.quaternion);
    forward.addScaledVector(axis, -forward.dot(axis)).normalize();
    if (pole.dot(forward) < 0.012) pole.addScaledVector(forward, 0.012 - pole.dot(forward));
    pole.normalize();
    const x = (d * d + l1 * l1 - l2 * l2) / (2 * d);
    const upperGoal = axis.clone().multiplyScalar(x).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
    const lowerGoal = axis.multiplyScalar(d).sub(upperGoal);
    const aim = (bone, from, to) => new Quaternion().setFromUnitVectors(from.normalize(), to.normalize())
      .multiply(bone.getWorldQuaternion(new Quaternion()));
    const thighQ = aim(hip, upper, upperGoal), shinQ = aim(knee, lower, lowerGoal);
    hip.quaternion.copy(hip.parent.getWorldQuaternion(new Quaternion()).invert().multiply(thighQ));
    knee.quaternion.copy(thighQ.invert().multiply(shinQ));
    foot.quaternion.copy(shinQ.invert().multiply(q));
    hip.updateMatrixWorld(true);
  }

  measureShoe(side, ground, rootY, weight) {
    const foot = this.bones['foot_' + side], ball = this.bones['ball_' + side];
    const ankle = foot.getWorldPosition(new Vector3());
    const shoeQ = foot.getWorldQuaternion(new Quaternion());
    const heel = new Vector3(0, -0.09246, -heelOffset).applyQuaternion(shoeQ).add(ankle);
    const joint = ball.getWorldPosition(new Vector3());
    const toe = new Vector3(0, -0.02623, 0).applyQuaternion(ball.getWorldQuaternion(new Quaternion())).add(joint);
    const lift = Math.min(heel.y, toe.y) - rootY;
    const contact = clamp(1 - (lift - 0.006) / 0.092, 0, 1);
    const hits = [heel, toe].map(p => {
      const hit = ground(p.x, p.z, rootY + .7);
      // A solid query starting *inside* a wall returns a zero-distance
      // contact. Only surfaces the controller can step onto support a shoe.
      return hit && hit.normal.y > .59 && hit.y < rootY + .38 ? hit : null;
    });
    const normal = new Vector3();
    for (const hit of hits) if (hit) normal.add(hit.normal);
    if (normal.lengthSq() < 0.0001) normal.copy(UP);
    normal.normalize();
    if (normal.y < 0.75) normal.lerp(UP, 0.52).normalize();
    const tilt = new Quaternion().slerp(new Quaternion().setFromUnitVectors(UP, normal), contact * weight);
    // Account for the changed sole height after tilting on an incline. On a
    // stair, the higher tread supports the shoe even when only its tip lands.
    let correction = -Infinity;
    for (const [i, p] of [heel, toe].entries()) {
      const hit = hits[i];
      if (!hit) continue;
      const after = p.clone().sub(ankle).applyQuaternion(tilt).add(ankle);
      // Tilting also moves the probe sideways along the support plane.
      const n = hit.normal;
      const shift = ((after.x - p.x) * n.x + (after.z - p.z) * n.z) / Math.max(0.6, n.y);
      correction = Math.max(correction, hit.y - shift - after.y);
    }
    if (!Number.isFinite(correction)) correction = 0;
    const off = clamp(Math.max(0, correction) + Math.min(0, correction + Math.max(0, lift)) * contact, -0.43, 0.43);
    // Convert the supporting heel or toe back into the place the ankle
    // would occupy over a flat sole. Locking that point permits toe roll.
    const ahead = Z.clone().applyQuaternion(shoeQ);
    ahead.y = 0;
    ahead.normalize();
    const pin = heel.y < toe.y ? heel.addScaledVector(ahead, heelOffset)
      : joint.addScaledVector(ahead, -ball.position.z).addScaledVector(UP.clone().cross(ahead), -ball.position.x);
    return { ankle, tilt, off: off * weight, pin, lift, heading:Math.atan2(ahead.z,ahead.x) };
  }

  placeFeet(dt, ground, rootY, weight = 1) {
    const ik = this.ik;
    if (!this.lock) {
      this.lock = { l: null, r: null };
      this.lastPin = { l: null, r: null };
    }
    this.lockOff ??= { l: new Vector3(), r: new Vector3() };
    const shoes = {};
    this.feetInfo = {};
    let drop = 0;
    for (const [s] of sides) {
      const r = shoes[s] = this.measureShoe(s, ground, rootY, weight);
      ik[s] = damp(ik[s], r.off, 23, dt);
      const pull = this.lockOff[s];
      // A low, quickly moving foot is still arriving. Wait for horizontal
      // motion to settle before choosing the world point to hold.
      const prev = this.lastPin[s];
      const quiet = !prev || Math.hypot(prev.x - r.pin.x, prev.z - r.pin.z) < 0.001 + 0.32 * dt;
      const canPin = this.footLock !== false && weight > 0.5 &&
        (this.lock[s] ? r.lift < 0.0035 : r.lift < 0.002 && quiet);
      this.lastPin[s] = r.pin;
      if (canPin) {
        this.lock[s] ??= r.pin.clone().add(pull);
        pull.copy(this.lock[s]).sub(r.pin);
        pull.y = 0;
        if (pull.length() > 0.155) {
          pull.multiplyScalar(Math.exp(-18 * dt)).clampLength(0, 0.17);
          this.lock[s].copy(r.pin).add(pull);
        }
      } else {
        this.lock[s] = null;
        pull.multiplyScalar(Math.exp(-19 * dt));
      }
      const hip = this.bones['thigh_' + s].getWorldPosition(new Vector3());
      const reach = this.bones['calf_' + s].position.length() + this.bones['foot_' + s].position.length() - 0.002;
      const dx = hip.x - r.ankle.x - pull.x, dz = hip.z - r.ankle.z - pull.z;
      const height = Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz));
      drop = Math.min(drop, ik[s], r.ankle.y + ik[s] + height - hip.y);
    }
    ik.pelvis = damp(ik.pelvis, Math.max(-0.38, drop), 17, dt);
    if (!ik.on) return;
    const pelvis = this.bones.pelvis;
    pelvis.position.y += ik.pelvis;
    pelvis.updateMatrixWorld(true);
    for (const [s] of sides) {
      const r = shoes[s], pull = this.lockOff[s];
      const delta = new Vector3(pull.x, ik[s] - ik.pelvis, pull.z);
      if (delta.lengthSq() > 1e-10) this.legIK(s, delta);
      const foot = this.bones['foot_' + s];
      const shin = foot.parent.getWorldQuaternion(new Quaternion());
      foot.quaternion.premultiply(shin.clone().invert().multiply(r.tilt).multiply(shin));
      foot.updateMatrixWorld(true);
      this.feetInfo[s] = {
        ankle: foot.getWorldPosition(new Vector3()).toArray(),
        lift: r.lift, pinned: !!this.lock[s], pull: pull.length(), ground: ik[s],heading:r.heading,
      };
    }
    this.feetInfo.hips = ik.pelvis;
    this.debug.ik = 'L ' + (ik.l * 100).toFixed(0) + ' R ' + (ik.r * 100).toFixed(0) + ' cm';
  }
}
