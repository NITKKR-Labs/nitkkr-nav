// Secondary physics on the local display rig. The controller owns the capsule
// and its network position throughout. Animator restores its clean sample at
// the start of each frame, including after an interruption or fast travel.
import { Euler, Quaternion, Vector3 } from 'three';

const V = (...p) => new Vector3(...p);
const axes = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t, start, end) => {
  const f = clamp((t - start) / (end - start));
  return f * f * (3 - 2 * f);
};
const step = 1 / 120;
const sides = [['l', 1], ['r', -1]];

// A reduced-coordinate ragdoll. Only a voluntary tumble needs the full
// solver. All lengths come from the rig. Positions are in the yaw frame
// of the capsule. Angular coordinates are local hinges with hard end stops.
function articulated(bones) {
  const links = [], joints = [], points = [];
  const rotation = new Quaternion(), work = new Vector3(), angles = new Euler();
  function joint(link, axis, lo, hi, inertia, frequency) {
    const j = { id: joints.length, link, axis, lo, hi, inertia, frequency, dir: V(), q: 0, goal: 0 };
    joints.push(j);
    if (link) link.turns.push(j);
    return j;
  }
  function link(name, parent, pre = new Quaternion(), post = new Quaternion()) {
    const part = { bone: bones[name], parent, pre, post, turns: [], p: V(), world: new Quaternion(), local: new Quaternion() };
    links.push(part);
    return part;
  }
  // Rounded contact pads also carry the distributed mass of each body part.
  function pad(body, kg, radius, x, y, z, core = false) {
    const chain = [];
    for (let b = body; b; b = b.parent) chain.unshift(...b.turns);
    points.push({ body, kg, radius, offset: V(x, y, z), core, chain });
  }
  const tx = joint(null, 0, -.31, .31, 63, 6);
  const ty = joint(null, 1, .14, 1.12, 63, 0);
  const tz = joint(null, 2, -.66, .23, 63, 6);
  const hips = link('pelvis', null);
  const pitch = joint(hips, 0, -1.66, .42, 9, 3);
  joint(hips, 1, -.49, .49, .91, 8);
  const roll = joint(hips, 2, -.48, .48, 6, 7);
  pad(hips, 12, .168, 0, 0, 0, true);
  let trunk = hips;
  const back = [];
  for (const [name, inertia, y, kg, radius] of [
    ['spine_01', 1.8, .062, 6, .148], ['spine_02', 1.2, .08, 7, .163], ['spine_03', .72, .077, 11, .178],
  ]) {
    trunk = link(name, trunk);
    back.push(joint(trunk, 0, -.13, .39, inertia, 16));
    pad(trunk, kg, radius, 0, y, 0, true);
  }
  const neck = link('neck_01', trunk);
  const chin = joint(neck, 0, -.28, .47, .16, 19);
  const head = link('Head', neck);
  joint(head, 0, -.2, .24, .06, 21);
  joint(head, 1, -.61, .61, .04, 12);
  pad(head, 5, .166, 0, .029, -.019, true);
  const limbs = [];
  for (const [s, sign] of sides) {
    const collar = link('clavicle_' + s, trunk, new Quaternion().setFromAxisAngle(axes[1], -.31 * sign));
    const arm = link('upperarm_' + s, collar, collar.pre.clone().invert(),
      new Quaternion().setFromAxisAngle(axes[2], -sign * Math.PI / 2));
    const swing = joint(arm, 0, -2.48, .93, .23, 8);
    const spread = joint(arm, 2, sign > 0 ? .084 : -2.52, sign > 0 ? 2.52 : -.084, .16, 10);
    pad(arm, 1.83, .109, .178 * sign, 0, 0);
    const fore = link('lowerarm_' + s, arm);
    joint(fore, 0, -.69, .69, .027, 10);
    const elbow = joint(fore, 1, sign > 0 ? -2.35 : .12, sign > 0 ? -.12 : 2.35, .055, 10);
    pad(fore, 1.17, .062, .042 * sign, 0, 0);
    const hand = link('hand_' + s, fore);
    joint(hand, 1, -.46, .46, .012, 13);
    joint(hand, 2, -.28, .28, .012, 14);
    pad(hand, .33, .044, .056 * sign, 0, 0);
    pad(hand, .2, .048, .176 * sign, -.038, -.016);
    const leg = link('thigh_' + s, hips);
    const flex = joint(leg, 0, -2.29, .43, 1.6, 6);
    joint(leg, 1, -.45, .45, .13, 7).goal = sign * .1;
    joint(leg, 2, sign > 0 ? -.05 : -.63, sign > 0 ? .63 : .05, 1.31, 7).goal = sign * .104;
    pad(leg, 6.7, .116, 0, -.209, 0);
    const shin = link('calf_' + s, leg);
    const knee = joint(shin, 0, .067, 2.44, .42, 7);
    pad(shin, 3.2, .089, 0, -.167, -.016);
    const foot = link('foot_' + s, shin);
    const ankle = joint(foot, 0, -.69, .86, .11, 11);
    joint(foot, 2, -.38, .38, .026, 13);
    link('ball_' + s, foot);
    // Both edges of the sole can support a shoe on the way up.
    for (const edge of [-1, 1]) {
      pad(foot, .32, .04, .047 * edge, -.051, -.053);
      pad(foot, .205, .037, .061 * edge, -.054, .141);
    }
    limbs.push({ sign, swing, spread, elbow, flex, knee, ankle });
  }

  const n = joints.length;
  const buffer = () => new Float64Array(n);
  const mass = new Float64Array(n * n), speed = buffer(), rhs = buffer();
  for (const p of points) {
    p.rows = axes.map((_, i) => {
      const jac = buffer();
      jac[i] = 1;
      return { jac, response: buffer(), lambda: 0 };
    });
    p.ids = [0, 1, 2, ...p.chain.map(j => j.id)];
  }

  function pose(weight = 0) {
    for (const b of links) {
      if (b.parent) b.p.copy(b.bone.position).applyQuaternion(b.parent.world).add(b.parent.p);
      else b.p.set(tx.q, ty.q, tz.q);
      b.local.copy(b.pre);
      for (const j of b.turns) {
        j.dir.copy(axes[j.axis]).applyQuaternion(b.local);
        if (b.parent) j.dir.applyQuaternion(b.parent.world);
        b.local.multiply(rotation.setFromAxisAngle(axes[j.axis], j.q));
      }
      b.local.multiply(b.post);
      if (weight) {
        b.bone.quaternion.slerp(b.local, weight).normalize();
        b.local.copy(b.bone.quaternion);
        if (!b.parent) b.p.copy(b.bone.position.lerp(b.p, weight));
      }
      b.world.copy(b.local);
      if (b.parent) b.world.premultiply(b.parent.world);
    }
  }

  // M = sum m J^T J. A floor hit at the heel transfers momentum through
  // the knee and hip. A hand that catches the fall can support the chest.
  function assemble(h) {
    mass.fill(0);
    rhs.fill(0);
    for (const p of points) {
      work.copy(p.offset).applyQuaternion(p.body.world).add(p.body.p);
      p.gap = work.y - p.radius;
      const x = p.rows[0].jac, y = p.rows[1].jac, z = p.rows[2].jac;
      for (const j of p.chain) {
        const d = j.dir, origin = j.link.p;
        const dx = work.x - origin.x, dy = work.y - origin.y, dz = work.z - origin.z;
        x[j.id] = d.y * dz - d.z * dy;
        y[j.id] = d.z * dx - d.x * dz;
        z[j.id] = d.x * dy - d.y * dx;
      }
      for (const i of p.ids) {
        rhs[i] -= 9.81 * h * p.kg * y[i];
        for (const k of p.ids) {
          if (k > i) break;
          mass[i * n + k] += p.kg * (x[i] * x[k] + y[i] * y[k] + z[i] * z[k]);
        }
      }
    }
    for (const j of joints) {
      const i = j.id, w = j.frequency;
      const k = j.inertia * w * w, drag = j.inertia * (1.7 * w + .14);
      // Implicit springs stay stable on slow phones. The small diagonal
      // represents inertia around the long axis of each limb.
      mass[i * n + i] += Math.max(.001, j.inertia * .04) + h * (drag + h * k);
      rhs[i] += h * (k * (j.goal - j.q) - (drag + h * k) * speed[i]);
    }
    // One Cholesky factor, reused by all the active contact rows.
    for (let i = 0; i < n; i++) {
      const a = i * n;
      for (let j = 0; j <= i; j++) {
        const b = j * n;
        let v = mass[a + j];
        for (let k = 0; k < j; k++) v -= mass[a + k] * mass[b + k];
        mass[a + j] = i === j ? Math.sqrt(Math.max(1e-9, v)) : v / mass[b + j];
      }
    }
  }

  function solve(input, out) {
    for (let i = 0; i < n; i++) {
      let v = input[i];
      for (let k = 0; k < i; k++) v -= mass[i * n + k] * out[k];
      out[i] = v / mass[i * n + i];
    }
    for (let i = n - 1; i >= 0; i--) {
      let v = out[i];
      for (let k = i + 1; k < n; k++) v -= mass[k * n + i] * out[k];
      out[i] = v / mass[i * n + i];
    }
  }
  function dot(a, b) {
    let v = 0;
    for (let i = 0; i < n; i++) v += a[i] * b[i];
    return v;
  }
  function impulse(row, goal, lo, hi) {
    const next = clamp(row.lambda + (goal - dot(row.jac, speed)) * row.effective, lo, hi);
    for (let i = 0; i < n; i++) speed[i] += row.response[i] * (next - row.lambda);
    row.lambda = next;
  }

  let landed = false, bias = 0;
  function reset(side, phase) {
    landed = false;
    // Start from the actual weight shift. Alternating the catching arm
    // and varying the impulse keeps repeated tumbles from lining up.
    bias = side * (.54 + .06 * Math.cos(phase));
    speed.fill(0);
    const p = hips.bone.position;
    tx.q = p.x;
    ty.q = p.y;
    tz.q = p.z;
    for (const b of links) {
      rotation.copy(b.pre).invert().multiply(b.bone.quaternion).multiply(b.world.copy(b.post).invert());
      angles.setFromQuaternion(rotation);
      for (const j of b.turns) j.q = clamp([angles.x, angles.y, angles.z][j.axis], j.lo, j.hi);
    }
    speed[tz.id] = -.94 - .038 * Math.sin(phase);
    speed[pitch.id] = -1.34;
    speed[roll.id] = bias * .81;
    for (const leg of limbs) speed[leg.knee.id] = 1.24;
  }

  // Shift motor targets as the feet tuck under the pelvis. No joint is
  // assigned a keyframed world-space trajectory.
  function motors(t) {
    const tuck = ease(t, .05, .55), brace = ease(t, .77, 1.36), up = ease(t, 1.33, 2.03);
    tx.goal = -.074 * bias * (1 - up);
    ty.goal = .163 + .29 * brace + .554 * up;
    ty.frequency = 17 * ease(t, .91, 1.32);
    tz.goal = -.53 + .258 * brace + .226 * up;
    pitch.goal = -1.44 + 1.54 * brace - .1 * up;
    pitch.frequency = 3 + 8 * brace;
    roll.goal = bias * .15 * (1 - brace);
    chin.goal = .248 * (1 - up) - .36 * brace * (1 - up);
    for (const j of back) j.goal = .048 + .23 * brace - .27 * up;
    for (const l of limbs) {
      const lead = bias * l.sign * (1 - up);
      // Brace with the palms beside the hips, away from the bent knees.
      l.swing.goal = .54 * tuck - .092 * lead - 1.74 * brace + 1.29 * up;
      l.spread.goal = l.sign * (.82 + .11 * lead - .018 * brace - .582 * ease(t, 1.68, 2.1));
      l.elbow.goal = -l.sign * (.51 + .16 * lead + .085 * brace - .365 * up);
      l.flex.goal = -.43 - .26 * tuck - 1.27 * brace + 1.84 * up;
      l.knee.goal = .73 + .79 * tuck + .22 * brace - 1.55 * up + .12 * lead;
      l.ankle.goal = .49 + .11 * tuck - .79 * brace + .07 * up;
    }
  }

  function advance(t, h) {
    motors(t);
    pose();
    assemble(h);
    solve(rhs, rhs);
    for (let i = 0; i < n; i++) speed[i] += rhs[i];
    let hit = 0;
    for (const p of points) {
      p.live = p.gap < .055;
      if (!p.live) continue;
      const v = dot(p.rows[1].jac, speed);
      if (p.core && !landed && p.gap + v * h < 0 && v < -.7) hit = Math.max(hit, -v);
      p.target = clamp(-p.gap / h * (p.gap < 0 ? .32 : 1), -8, 1.7);
      for (const r of p.rows) {
        solve(r.jac, r.response);
        r.effective = 1 / Math.max(.0001, dot(r.jac, r.response));
        r.lambda = 0;
      }
    }
    for (let pass = 0; pass < 5; pass++) {
      for (const p of points) if (p.live) {
        const [x, y, z] = p.rows;
        impulse(y, p.target, 0, 90);
        const friction = .61 * y.lambda;
        impulse(x, 0, -friction, friction);
        impulse(z, 0, -friction, friction);
      }
    }
    for (const j of joints) {
      const i = j.id, limit = i < 3 ? 4.9 : 11;
      speed[i] = clamp(speed[i], -limit, limit);
      const q = j.q + h * speed[i];
      j.q = clamp(q, j.lo, j.hi);
      if (q !== j.q) speed[i] = 0;
    }
    if (hit) landed = true;
    return clamp(hit / 5.6);
  }

  function render(weight) {
    pose(weight);
    let floor = 0;
    for (const p of points) {
      work.copy(p.offset).applyQuaternion(p.body.world).add(p.body.p);
      floor = Math.max(floor, p.radius - work.y);
    }
    // A slerped shin can extend underneath both source poses. Resolve
    // only the visible pose here, without feeding back energy.
    hips.bone.position.y += Math.min(floor, 1.8 * weight);
  }
  return { reset, advance, render };
}

function openGround(w) {
  if (!w?.grounded || w.speed > .6 || w.mode === 'turn') return false;
  const { x, y, z } = w.feet, u = Math.sin(w.yaw), v = Math.cos(w.yaw);
  for (const [side, along] of [[0, -1.28], [.7, -.5], [-.7, -.5], [0, .62]]) {
    const dx = side * v + along * u, dz = along * v - side * u;
    const ground = w.ground(x + dx, z + dz, y + .4, .69);
    if (!ground || Math.abs(ground.y - y) > .073 || ground.normal.y < .988) return false;
    const length = Math.hypot(dx, dz);
    if (w.castBall?.(V(x, y + .33, z), V(dx / length, 0, dz / length), length, .228) != null) return false;
  }
  return true;
}

// When bracing against a hard landing or a wall, the supporting leg has
// already been locked by Animator. Use two damped angular springs above it.
export function createBalance(man) {
  const b = man.bones;
  let doll, last, fall = false, begin = false, age = 0, release = 0, weight = 0, rest = 0;
  let contact, side = 1, grounded = true, vx = 0, vz = 0, descent = 0, cool = 0;
  let pitch = 0, roll = 0, dx = 0, dz = 0;
  function reset() {
    last = null;
    fall = begin = man.offBalance = false;
    age = release = weight = rest = cool = pitch = roll = dx = dz = 0;
  }
  function tumble() {
    if (fall || rest || !openGround(last)) return false;
    fall = begin = true;
    age = release = 0;
    return true;
  }
  function update(dt, w, enabled = true) {
    if (!enabled || !Number.isFinite(dt)) { reset(); return 0; }
    if (!(dt > 0)) return 0;
    const { feet, prevFeet, vel } = w;
    const mx = (feet.x - prevFeet.x) / dt, mz = (feet.z - prevFeet.z) / dt;
    const planted = w.grounded && w.mode !== 'air' && w.mode !== 'jump';
    let hit = 0;
    if (last && !fall && cool <= 0 && planted) {
      const land = !grounded ? clamp((Math.max(descent, w.lastFallSpeed || 0) - 6.2) / 6) : 0;
      // Use speed into the obstacle, independent of how far through this
      // frame the hit occurred. Slow ground contacts and braking do not
      // count. Only inspect Rapier contacts after losing movement.
      const lost = Math.hypot(vel.x - mx, vel.z - mz);
      let px = 0, pz = 0;
      let speed = 0;
      if (lost > .075 && vx * vx + vz * vz > 2.3 * 2.3 && w.kcc) {
        for (let i = 0; i < w.kcc.numComputedCollisions(); i++) {
          contact = w.kcc.computedCollision(i, contact);
          const n = contact.normal1;
          if (Math.abs(n.y) > .45) continue;
          const incoming = -n.x * vx - n.z * vz;
          if (incoming > speed) {
            speed = incoming;
            px = -n.x;
            pz = -n.z;
          }
        }
      }
      const wall = clamp((speed - 2.3) / 4.7);
      hit = Math.max(wall, land);
      if (hit > 0) {
        const u = Math.sin(w.yaw), v = Math.cos(w.yaw);
        dx = land * 5 - wall * 5 * (px * u + pz * v);
        dz = wall * 5.5 * (px * v - pz * u);
        rest = .47;
        cool = .48;
      }
    }
    last = w;
    grounded = planted;
    descent = -vel.y;
    vx = mx;
    vz = mz;
    cool = Math.max(0, cool - dt);
    if (!fall && !rest) return 0;
    // Bound both the time step and the number of solves on a long frame.
    const interval = Math.min(dt, 8 * step), frames = Math.ceil(interval / step), h = interval / frames;
    if (fall) {
      if (begin) {
        doll ??= articulated(b);
        doll.reset(side, (w.anim?.idleClock || 0) * 1.8 + w.yaw);
        side *= -1;
        begin = false;
      }
      if (release || w.lastInputMag > .08 || Math.hypot(mx, mz) > .72 || !planted) release += interval;
      for (let i = 0; i < frames; i++) {
        age += h;
        hit = Math.max(hit, doll.advance(age, h));
      }
      weight = ease(age, 0, .17) * (1 - ease(age, 2.09, 2.52)) * (1 - ease(release, 0, .38));
      if (weight > 0) doll.render(weight);
      else fall = false;
    } else if (rest > 0) {
      for (let i = 0; i < frames; i++) {
        dx -= (pitch * 205 + 17 * dx) * h;
        dz -= (roll * 178 + 16 * dz) * h;
        pitch += dx * h;
        roll += dz * h;
      }
      rest = Math.max(0, rest - interval);
      const out = ease(rest, 0, .11);
      const p = pitch * out, r = roll * out;
      weight = clamp(5 * Math.hypot(p, r));
      for (const joint of [b.spine_01, b.spine_02, b.spine_03]) joint.rotateX(p / 3).rotateZ(r / 3);
      b.neck_01.rotateX(-.51 * p).rotateZ(-.58 * r);
      for (const [s, sign] of sides) {
        b['upperarm_' + s].rotateZ(sign * (.73 * Math.abs(p) + .57 * Math.abs(r)));
        b['lowerarm_' + s].rotateY(-sign * .76 * Math.abs(p));
      }
    }
    man.offBalance = fall;
    return hit;
  }
  return { update, tumble, reset, get active() { return fall || rest > 0; },
    get falling() { return fall; }, get weight() { return weight; } };
}
