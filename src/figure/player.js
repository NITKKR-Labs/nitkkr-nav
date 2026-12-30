// A Rapier capsule moved by a kinematic character controller
// (steps, slopes, ground snap), turning and speeding up like a person, and choosing what the
// animator plays: the locomotion blend, starts and stops, turns in place, jumps.
// Clips with their own travel (starts, stops, turns) move him by that travel, so his feet stay
// put while they play.
import * as THREE from 'three';
import { rootAt } from './man.js';

const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
const angleWrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const approach = (a, b, step) => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));

export const TUNING = {
  radius: 0.28, height: 1.8,
  accel: { walk: 6, run: 9, sprint: 7 }, decel: 12,
  turn: { walk: 9, run: 7.5, sprint: 5.2 }, // rad/s
  jumpHeight: 0.8, gravity: 19, fallGravity: 25, airControl: 2.5,
  stepHeight: 0.3, maxSlopeDeg: 46,
};

export class Player {
  constructor({ RAPIER, world, man, animator, spawn, yaw = 0, tuning = TUNING }) {
    this.R = RAPIER; this.world = world; this.man = man; this.anim = animator; this.t = tuning;
    this.yaw = yaw;
    this.vel = new THREE.Vector3();
    this.clearMotion();
    this.grounded = true;
    this.airTime = 0;
    this.mode = 'move';
    const half = this.halfHeight();
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y + tuning.radius + half + 0.02, spawn.z));
    this.collider = world.createCollider(RAPIER.ColliderDesc.capsule(half, tuning.radius).setFriction(0), this.body);
    this.kcc = world.createCharacterController(0.02);
    this.kcc.setUp({ x: 0, y: 1, z: 0 });
    this.kcc.enableAutostep(tuning.stepHeight, 0.12, false);
    this.kcc.enableSnapToGround(0.45);
    this.kcc.setMaxSlopeClimbAngle(THREE.MathUtils.degToRad(tuning.maxSlopeDeg));
    this.kcc.setMinSlopeSlideAngle(THREE.MathUtils.degToRad(tuning.maxSlopeDeg + 6));
    this.kcc.setSlideEnabled(true);
    this.feet = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
    this.prevFeet = this.feet.clone();
    this.visualY = spawn.y;
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    this.acc = 0;
    this.lastYaw = yaw;
    this.turnRate = 0;
    this.prevSpeed = 0;
    this.moveAngle = 0;
    this.strafe = false;
    this.events = [];
  }

  clearMotion() {
    this.vel.set(0, 0, 0);
    this.speed = this.prevSpeed = this.travelSpeed = 0;
    this.jumpBuffer = this.coyote = this.airTime = this.lastFallSpeed = 0;
    this.wallTime = this.blocked = this.turnRate = this.accelF = 0;
    this.moveAngle = this.sprintTime = this.idleTime = this.tiredFor = this.lastInputMag = 0;
    this.strafe = this.jumpDown = false;
    this.moveDir = null;
  }

  halfHeight() { return this.t.height / 2 - this.t.radius; }

  /** Ground below (x, z) starting at fromY: { y, normal } or null. */
  ground(x, z, fromY, maxDist = 1.6) {
    this.ray.origin = { x, y: fromY, z };
    this.ray.dir = { x: 0, y: -1, z: 0 };
    const hit = this.world.castRayAndGetNormal(this.ray, maxDist, true, undefined, undefined, this.collider);
    if (!hit) return null;
    return { y: fromY - hit.timeOfImpact, normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z) };
  }

  castRay(origin, dir, max) {
    this.ray.origin = { x: origin.x, y: origin.y, z: origin.z };
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z };
    const hit = this.world.castRay(this.ray, max, true, undefined, undefined, this.collider);
    return hit ? hit.timeOfImpact : null;
  }

  /** How far a ball of this radius can be moved from origin along dir before it touches anything but him, or null if it goes all of max. */
  castBall(origin, dir, max, radius, groups) {
    this.ball ??= new this.R.Ball(radius);
    this.ball.radius = radius;
    const hit = this.world.castShape(origin, { x: 0, y: 0, z: 0, w: 1 }, dir, this.ball, 0, max, true, undefined, groups, this.collider);
    return hit ? hit.time_of_impact : null;
  }

  facing(yaw = this.yaw) { return new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); }

  // --- what he wants, from the input ---------------------------------------------------------
  intent(input, camYaw) {
    const m = input.move, mag = Math.min(1, Math.hypot(m.x, m.y));
    const f = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
    const r = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw));
    const dir = f.multiplyScalar(m.y).addScaledVector(r, m.x);
    if (dir.lengthSq() > 1e-6) dir.normalize();
    const S = this.anim.setup.speeds;
    let speed;
    if (mag < 0.05) speed = 0;
    else if (input.walk) speed = S.walk * Math.min(1, mag * 1.4);
    else if (input.device === 'pad' && mag < 0.6) speed = S.walk * (mag / 0.6);
    else if (input.sprint && !input.strafe) speed = S.sprint;
    else speed = input.device === 'pad' ? THREE.MathUtils.lerp(S.walk, S.run, (mag - 0.6) / 0.4) : S.run;
    // Feed drag into the existing acceleration and stride solver. Direct
    // changes to body position here would break swept collision checks.
    const drag=input.surfaceDrag??input.waterDrag;
    if(drag>0)speed/=1+Math.min(.61,drag);
    return { dir, mag, speed, dirYaw: Math.atan2(dir.x, dir.z) };
  }

  // --- each frame ---------------------------------------------------------------------------
  update(dt, input, camYaw) {
    const A = this.anim;
    const want = this.intent(input, camYaw);
    const wasStrafe = this.strafe;
    // Preserve lateral momentum when both the strafe and movement keys lift.
    this.strafe = !!input.strafe || (wasStrafe && want.mag < 0.05 && this.speed > 0.05);
    const released = this.lastInputMag >= .05 && want.mag < .05;
    this.lastInputMag = want.mag;
    if (wasStrafe !== this.strafe && this.mode === 'move') A.enter(A.locoState({ strafe: this.strafe }), 0.25);

    const st = A.state;
    const desired = new THREE.Vector3();
    // Catch a press just before touching down or just after running off
    // a ledge. The launch consumes both windows. Holding never auto-hops.
    this.jumpBuffer = input.jump && !this.jumpDown ? .13 : Math.max(0, this.jumpBuffer - dt);
    this.jumpDown = !!input.jump;
    this.coyote = this.grounded ? .085 : Math.max(0, this.coyote - dt);
    if (this.jumpBuffer > 0 && this.coyote > 0) return this.jump(dt, want);

    // A release during the push-off, or new input in the middle of a stop,
    // should affect this very step. Resume from the current planted pose.
    if (this.mode === 'start' || this.mode === 'stop') {
      const starting = this.mode === 'start';
      const target = st.clip === 'Idle_To_Sprint' ? A.setup.speeds.sprint
        : st.clip === 'Idle_To_Run' ? A.setup.speeds.run : A.setup.speeds.walk;
      const interrupt = starting ? Math.abs(want.speed - target) > 0.1
        || Math.abs(angleWrap(want.dirYaw - this.yaw)) > 0.9 : want.mag > 0.05;
      if (starting && want.mag > 0.05) this.yaw = this.turnToward(this.yaw, want.dirYaw, 4, dt);
      if (!st.done && !interrupt && !this.strafe) return this.stepTravel(dt, st);
      if (st.done) this.speed = starting ? target : 0;
      this.mode = 'move';
      const gait = this.speed > A.setup.speeds.run + 0.4 ? A.setup.sprint : this.speed > 2.4 ? A.setup.run : A.setup.walk;
      A.phase = A.matchPhase(gait, A.currentFeet());
      A.enter(A.locoState({ strafe: this.strafe }), st.done && starting ? 0.045 : 0.16);
    }

    if (this.mode === 'move') {
      const idle = this.speed < 0.15;
      // turn on the spot: free movement asked for far behind him, or aiming past his shoulder
      if (idle && this.grounded) {
        const ask = this.strafe ? camYaw : want.mag > 0.05 ? want.dirYaw : null;
        if (ask != null) {
          const d = angleWrap(ask - this.yaw);
          if ((!this.strafe && Math.abs(d) > 2.2) || (this.strafe && want.mag < 0.05 && Math.abs(d) > 1.15)) return this.turnInPlace(d, want.mag > .05);
        }
      }
      // The three authored starts end at the gait anchors. For intermediate
      // stick speeds, use the continuously variable locomotion blend.
      const S = A.setup.speeds;
      const gait = Math.abs(want.speed - S.walk) < 0.02 ? 'walk'
        : Math.abs(want.speed - S.run) < 0.02 ? 'run'
        : Math.abs(want.speed - S.sprint) < 0.02 ? 'sprint' : null;
      if (idle && !(this.wallTime > 0) && !this.strafe && gait && Math.abs(angleWrap(want.dirYaw - this.yaw)) < 0.9 && this.grounded) {
        this.yaw = this.turnToward(this.yaw, want.dirYaw, this.t.turn[gait], dt);
        this.mode = 'start';
        const first = gait === 'walk'
          ? A.oneShot('start', 'AM_Idle_To_Walk', { from: 0.06, to: 0.62, rate: 1.15 })
          : A.oneShot('start', gait === 'run' ? 'Idle_To_Run' : 'Idle_To_Sprint', { from: 0.03, to: 0.72 });
        A.enter(first, 0.14);
        return this.stepTravel(dt, first);
      }
      // stop: let go while moving
      if (released && !this.strafe && this.grounded && !this.wallTime &&
          [S.walk, S.run, S.sprint].some(v => Math.abs(v - this.speed) < .12)) {
        const clip = this.speed > A.setup.speeds.run + 0.4 ? 'Sprint_To_Idle' : this.speed > 2.4 ? 'Run_To_Idle' : 'AM_Walk_To_Idle';
        this.mode = 'stop';
        A.enter(A.brake(clip), 0.14);
        if (this.sprintTime > 1.5) this.tiredFor = 6;
        return this.stepTravel(dt, A.state);
      }
      // ordinary movement
      if (this.strafe) {
        // standing still he keeps his feet and turns his head; past his shoulder he steps round
        if (want.mag > 0.05 || this.speed > 0.2) this.yaw = this.turnToward(this.yaw, camYaw, 12, dt);
        const local = want.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw);
        const ang = Math.atan2(local.x, local.z); // + = his left
        // the fastest he goes this way: run forward, jog sideways, walk backwards
        const fwd = Math.cos(ang);
        const cap = fwd >= 0 ? THREE.MathUtils.lerp(S.strafeJog, S.run * 0.82, fwd * fwd) : THREE.MathUtils.lerp(S.strafeJog, S.walk * 1.15, fwd * fwd);
        const target = Math.min(want.speed, cap);
        // Accelerate the velocity vector as a whole. Opposing inputs pass
        // through rest and diagonal acceleration stays the same as axial.
        const dx = want.dir.x * target - this.vel.x, dz = want.dir.z * target - this.vel.z;
        const braking = dx * this.vel.x + dz * this.vel.z < 0;
        const accel = braking ? this.t.decel + (target > 0 ? 9 : 3) : this.t.accel.run * 1.65;
        const k = Math.min(1, accel * dt / Math.max(.001, Math.hypot(dx, dz)));
        desired.set(this.vel.x + k * dx, 0, this.vel.z + k * dz);
        this.speed = desired.length();
        if (this.speed > .02) {
          this.moveDir = desired.clone().divideScalar(this.speed);
          this.moveAngle = angleWrap(Math.atan2(desired.x, desired.z) - this.yaw);
        }
      } else {
        const gait = want.speed > A.setup.speeds.run + 0.1 ? 'sprint' : want.speed > A.setup.speeds.walk + 0.1 ? 'run' : 'walk';
        const angle=want.mag>.05?Math.abs(angleWrap(want.dirYaw-this.yaw)):0;
        const old=Math.hypot(this.vel.x,this.vel.z);
        const slip=old>.27&&want.mag>.05
          ?Math.abs(angleWrap(want.dirYaw-Math.atan2(this.vel.x,this.vel.z))):0;
        const pivot=THREE.MathUtils.smoothstep(Math.max(angle,slip),.71,1.64);
        if (want.mag > 0.05) this.yaw = this.turnToward(this.yaw, want.dirYaw, this.t.turn[gait] + pivot * 5, dt);
        // Preserve speed on ordinary curves. A switchback needs a plant:
        // brake along the incoming line before pushing into the new one.
        // A minimum running speed here would force a half-metre orbit on
        // stair landings and carry a reversing runner sideways into walls.
        const target=want.speed*(1.-.962*pivot);
        const rate=target>this.speed?this.t.accel[gait]*1.18:this.t.decel+14*pivot;
        this.speed = approach(this.speed, target, rate * dt);
        this.moveAngle = 0;
        desired.copy(this.facing());
        // Use velocity as well as facing. During a fast reversal the
        // shoulders turn first and the feet finish the preceding step.
        if (old > .1 && this.speed > .1) {
          const plant=THREE.MathUtils.smoothstep(angle,.977,1.62);
          const lag=Math.exp(-(34-2.1*Math.min(7,this.speed)+pivot*8)*(1.-plant)*dt);
          desired.multiplyScalar(1 - lag);
          desired.x += lag * this.vel.x / old;
          desired.z += lag * this.vel.z / old;
          desired.normalize();
        }
        desired.multiplyScalar(this.speed);
      }
      this.sprintTime = this.speed > A.setup.speeds.run + 0.3 ? (this.sprintTime ?? 0) + dt : Math.max(0, (this.sprintTime ?? 0) - dt * 0.5);
      // fell off a ledge
      if (!this.grounded && this.airTime > 0.2) { this.mode = 'air'; A.enter(A.oneShot('air', 'Jump_Loop', { loop: true }), 0.3); }
      this.idleExtras(dt);
      return this.step(dt, desired, false);
    }

    if (this.mode === 'turn') {
      // the clip's own root turn, scaled to land exactly on the angle asked for
      const s = st;
      const raw = this.man.raw[s.clip];
      const y0 = yawAt(raw, s.prevU * raw.duration), y1 = yawAt(raw, s.u * raw.duration);
      this.yaw += angleWrap(y1 - y0) * s.scale;
      const changed = want.mag > 0.05 && !this.strafe && Math.abs(angleWrap(want.dirYaw - s.heading)) > 0.65;
      const go = want.mag > .05 && (this.strafe || Math.abs(angleWrap(want.dirYaw - this.yaw)) < .65);
      if (s.done || go || changed) {
        this.mode = 'move';
        A.enter(A.locoState({ strafe: this.strafe }), go ? .14 : .22);
      }
      return this.step(dt, new THREE.Vector3(), true);
    }

    if (this.mode === 'jump' || this.mode === 'air') {
      // keep momentum, a little air control
      if (want.mag > 0.05) {
        const wantV = want.dir.clone().multiplyScalar(Math.max(want.speed, 1.5));
        this.vel.x = approach(this.vel.x, wantV.x, this.t.airControl * dt);
        this.vel.z = approach(this.vel.z, wantV.z, this.t.airControl * dt);
        if (!this.strafe) this.yaw = this.turnToward(this.yaw, want.dirYaw, 2.5, dt);
      }
      if (this.strafe) this.yaw = this.turnToward(this.yaw, camYaw, 8, dt);
      if (st.kind === 'jumpStart' && (st.done || this.vel.y < 1.0)) A.enter(A.oneShot('air', 'Jump_Loop', { loop: true }), 0.25);
      desired.set(this.vel.x, 0, this.vel.z);
      this.step(dt, desired, false, true);
      if (this.grounded && this.airTime === 0) this.land(want);
      return;
    }

    if (this.mode === 'idleExtra') return this.idleShot(dt, input);

    if (this.mode === 'land') {
      const moving = want.mag > 0.05;
      this.speed = approach(this.speed, moving ? want.speed : 0, (moving ? 6 : 10) * dt);
      if (moving && !this.strafe) this.yaw = this.turnToward(this.yaw, want.dirYaw, 6, dt);
      const leave = moving ? st.u > st.from + 0.14 : st.done;
      if (leave) {
        this.mode = 'move';
        const gait = this.speed > A.setup.speeds.run + 0.4 ? A.setup.sprint : this.speed > 2.4 ? A.setup.run : A.setup.walk;
        A.phase = A.matchPhase(gait, A.currentFeet());
        A.enter(A.locoState({ strafe: this.strafe }), moving ? 0.25 : 0.35);
      }
      desired.copy(this.strafe && this.moveDir ? this.moveDir : this.facing()).multiplyScalar(this.speed);
      return this.step(dt, desired, false);
    }
  }

  // one-shots that just play out (idle extras): step() hands them back
  idleShot(dt, input) {
    return this.step(dt, new THREE.Vector3(), true);
  }

  turnToward(a, b, rate, dt) { const d = angleWrap(b - a); return a + clamp(d, -rate * dt, rate * dt); }

  rootMotion(st, dt) {
    const raw = this.man.raw[st.clip];
    // Player.update runs before Animator.update. Traverse the very interval
    // the mixer will show this frame, including a start's constant-speed tail.
    const t = st.u * raw.duration;
    const p0 = rootAt(raw, t), p1 = rootAt(raw, t + st.rate * dt);
    return p1.sub(p0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
  }

  stepTravel(dt, st) {
    const velocity = this.rootMotion(st, dt).divideScalar(Math.max(dt, 1e-5));
    this.speed = velocity.length();
    return this.step(dt, velocity, true);
  }

  turnInPlace(d, moving) {
    const A = this.anim;
    const big = Math.abs(d) > 2.2;
    const clip = big ? (d > 0 ? 'Turn180_L' : 'Turn180_R') : d > 0 ? 'Turn90_L' : 'Turn90_R';
    const raw = this.man.raw[clip];
    const total = angleWrap(yawAt(raw, raw.duration) - yawAt(raw, 0)) || (big ? Math.PI : Math.PI / 2) * Math.sign(d);
    // the turning happens in the middle of the clip: skip its still start and end
    const s = A.oneShot('turn', clip, { from: moving ? .14 : .08, to: big ? .8 : .78, rate: moving ? 2.45 : big ? 1.45 : 1.35 });
    const covered = angleWrap(yawAt(raw, s.to * raw.duration) - yawAt(raw, s.u * raw.duration)) || total;
    s.scale = d / (Math.abs(covered) > 0.3 ? covered : total);
    s.prevU = s.u;
    s.heading = this.yaw + d;
    this.mode = 'turn';
    this.speed = 0;
    A.enter(s, moving ? .09 : .2);
  }

  jump(dt, want) {
    const A = this.anim, t = this.t;
    this.coyote = this.jumpBuffer = 0;
    this.vel.y = 0;
    this.vel.setLength(this.speed);
    if (this.speed < .5 && want.mag > .05) this.vel.copy(want.dir).multiplyScalar(Math.min(want.speed, 1.65));
    this.vel.y = Math.sqrt(2 * t.gravity * t.jumpHeight);
    this.grounded = false;
    this.mode = 'jump';
    const info = A.info.Jump_Start;
    A.enter(A.oneShot('jumpStart', 'Jump_Start', { from: info.launch ?? 0.35, to: 1, rate: 1.25 }), 0.08);
    this.step(dt, new THREE.Vector3(this.vel.x, 0, this.vel.z), false, true);
  }

  land(want) {
    const A = this.anim;
    const fall = this.lastFallSpeed ?? 0;
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    this.vel.y = 0;
    this.mode = 'land';
    if (want.mag > 0.05 && !this.strafe && this.speed > 0.9) {
      const { walk, run, sprint } = A.setup.speeds;
      const [gait, nominal] = this.speed > (run + sprint) / 2 ? ['Sprint', sprint]
        : this.speed > (walk + run) / 2 ? ['Run', run] : ['Walk', walk];
      const rate = clamp(this.speed / nominal, 0.75, 1.3);
      A.enter(A.oneShot('land', 'Jump_Land_' + gait, { rate }), .124);
    } else {
      const from = A.info.Jump_Land.contact ?? 0;
      A.enter(A.oneShot('land', 'Jump_Land', { from, to: fall > 7 ? 0.9 : 0.7, rate: fall > 7 ? 1.1 : 1.45 }), 0.08);
    }
  }

  idleExtras(dt) {
    const A = this.anim, st = A.state;
    if (this.tiredFor > 0) this.tiredFor -= dt;
    A.tired = this.tiredFor > 0;
    if (st.kind !== 'loco' || this.strafe) { this.idleTime = 0; return; }
    if (this.speed < 0.05) this.idleTime = (this.idleTime ?? 0) + dt; else this.idleTime = 0;
    if (this.idleTime > 9 && this.speed < 0.05) {
      this.idleTime = -5;
      this.mode = 'idleExtra';
      A.enter(A.oneShot('idleExtra', 'Idle_LookAround', { from: 0, to: 1 }), 0.6);
    }
  }

  /** Moves the capsule by velocity `v` (world, horizontal) for this frame, with gravity. */
  step(dt, v, rootMotion = false, airborne = false) {
    const R = this.R, t = this.t;
    // one-shots that just play out (idle extras) hand back to the blend
    const A = this.anim;
    if (this.mode === 'idleExtra' && A.state.done) {
      this.mode = 'move'; A.enter(A.locoState({ strafe: this.strafe }), 0.4);
    }
    if (this.mode === 'idleExtra' && (this.lastInputMag ?? 0) > 0.05) {
      this.mode = 'move'; A.enter(A.locoState({ strafe: this.strafe }), 0.25);
    }
    if (!airborne) {
      this.vel.x = v.x; this.vel.z = v.z;
      // a light push down: snap-to-ground keeps him on slopes and stairs going down, and a hard
      // push stops Rapier's autostep from lifting him up a step
      if (this.grounded) this.vel.y = -0.1;
    }
    if (!(this.grounded && !airborne)) this.vel.y -= (this.vel.y < 0 ? t.fallGravity : t.gravity) * dt;
    this.vel.y = Math.max(this.vel.y, -40);
    const d = { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt };
    const protect=this.grounded&&this.preventStep?.(this.feet,d,t.radius);
    if(protect)this.kcc.disableAutostep();
    this.kcc.computeColliderMovement(this.collider, d);
    if(protect)this.kcc.enableAutostep(t.stepHeight,.12,false);
    const mv = this.kcc.computedMovement();
    const was = this.grounded;
    this.grounded = this.kcc.computedGrounded();
    if (this.vel.y > 0 && mv.y < d.y * 0.5) this.vel.y = 0; // head hit something
    const p = this.body.translation();
    // Very shallow sweeps sometimes return *only* the floor and lose the
    // remaining tangent. Accept that remainder only after an independent
    // full capsule sweep, with the same side clearance as the controller.
    const path2 = d.x * d.x + d.z * d.z;
    if (was && this.grounded && path2 > .000004 && mv.x * mv.x + mv.z * mv.z < .87 * path2 &&
        Math.abs(mv.y) < .009 && this.kcc.numComputedCollisions() === 1) {
      this.contact = this.kcc.computedCollision(0, this.contact);
      if (this.contact.normal1.y > .9999) {
        this.clearance ??= new R.Capsule(this.halfHeight() - .007, t.radius + .02);
        const hit = this.world.castShape(p, { x: 0, y: 0, z: 0, w: 1 }, { x: d.x, y: 0, z: d.z },
          this.clearance, 0, 1, true, undefined, undefined, this.collider);
        if (!hit) { mv.x = d.x; mv.z = d.z; }
      }
    }
    // A near-tangent sweep can pick up an erroneous downward snap even
    // on an unbroken slab. Check only large downward sweeps for an actual
    // supporting floor *below the previous sole*. Stairs remain walkable.
    if (this.grounded && mv.y < -.004 && this.vel.y <= 0) {
      const base = p.y - t.height / 2 - .02;
      const floor = this.ground(p.x + mv.x, p.z + mv.z, base + .004, .015 - mv.y);
      if (floor && floor.normal.y > .995 && floor.y > base + mv.y + .002)
        mv.y = floor.y - base;
    }
    this.body.setNextKinematicTranslation({ x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z });
    this.world.step();
    this.prevFeet.copy(this.feet);
    this.feet.set(p.x + mv.x, p.y + mv.y - this.halfHeight() - t.radius - 0.02, p.z + mv.z);
    if (airborne && this.vel.y > 0) this.grounded = false;
    if (!this.grounded) { this.airTime += dt; this.lastFallSpeed = -this.vel.y; } else if (!was || this.airTime) { this.airTime = 0; }
    // actual horizontal speed, for the blend (walls slow him down)
    const hs = Math.hypot(mv.x, mv.z) / Math.max(dt, 1e-4);
    const moved3 = Math.hypot(mv.x, mv.y, mv.z) / Math.max(dt, 1e-4);
    this.travelSpeed = Math.min(hs, Math.hypot(v.x, v.z) * 1.15);
    this.blocked = !airborne && this.grounded && moved3 < this.speed * .7 - .015 ? this.blocked + dt : 0;
    let wall = false;
    if (this.blocked > 0) for (let i = 0; i < this.kcc.numComputedCollisions(); i++) {
      this.contact = this.kcc.computedCollision(i, this.contact);
      const n = this.contact.normal1;
      if (Math.abs(n.y) < .5 && n.x * v.x + n.z * v.z < -.02) { wall = true; break; }
    }
    if (wall || this.blocked > .068) {
      // Hold the outgoing pose on impact, then settle to the actual
      // movement along the wall without snapping a raised knee straight.
      if (!this.wallTime && this.speed - hs > .2 && ['move','start','stop'].includes(this.mode)) {
        A.state.braced = true;
        this.mode = 'move';
        A.enter(A.locoState({ strafe: this.strafe }), .18);
      }
      this.speed = this.travelSpeed = this.travelSpeed < .18 ? 0 : this.travelSpeed;
      this.wallTime = .26;
    } else this.wallTime = Math.max(0, this.wallTime - dt);
    this.turnRate = damp(this.turnRate, angleWrap(this.yaw - this.lastYaw) / Math.max(dt, 1e-4), 10, dt);
    this.accelF = damp(this.accelF ?? 0, (this.speed - this.prevSpeed) / Math.max(dt, 1e-4), 6, dt);
    this.prevSpeed = this.speed;
    this.lastYaw = this.yaw;
  }

  /** The visual root: where the clips' floor goes. Follows steps softly, slopes exactly. */
  visualRoot(dt) {
    const g = this.ground(this.feet.x, this.feet.z, this.feet.y + 0.5, 1.2);
    let y = this.feet.y;
    if (g && this.grounded) {
      // At very short timesteps Rapier can settle a few millimetres
      // inside its skin on landing. Restore the clearance on flat ground
      // only, leaving real steps and inclined contacts to the controller.
      const sink = g.y - this.feet.y;
      if (g.normal.y > .995 && sink > .004 && sink < .042) {
        const p = this.body.translation(), dy = Math.min(.02, sink);
        p.y += dy;
        this.body.setTranslation(p, true);
        this.feet.y += dy;
      }
      y = Math.min(this.feet.y + 0.02, g.y);
    }
    if (!this.grounded) this.visualY = y;
    else this.visualY = y > this.visualY ? damp(this.visualY, y, 14, dt) : damp(this.visualY, y, 20, dt);
    return new THREE.Vector3(this.feet.x, this.visualY, this.feet.z);
  }
}

/** Yaw of a raw clip's root at time t (radians about Y). */
export function yawAt(raw, t) {
  const tr = raw.tracks.find((x) => x.name === 'root.quaternion');
  if (!tr) return 0;
  const n = tr.times.length;
  let i = 0;
  while (i < n - 2 && tr.times[i + 1] < t) i++;
  const k = clamp((t - tr.times[i]) / ((tr.times[i + 1] ?? tr.times[i]) - tr.times[i] || 1), 0, 1);
  const q0 = new THREE.Quaternion().fromArray(tr.values, 0);
  const qa = new THREE.Quaternion().fromArray(tr.values, i * 4), qb = new THREE.Quaternion().fromArray(tr.values, Math.min(n - 1, i + 1) * 4);
  qa.slerp(qb, k);
  const d = qa.multiply(q0.invert());
  return 2 * Math.atan2(d.y, d.w);
}
