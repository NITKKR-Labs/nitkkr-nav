// The same in-memory tracks drive local and remote students. Root tracks
// additionally give the controller a distance curve for steps and brakes.
import { AnimationClip, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import { solvePose } from './pose.js';
import { GAITS } from './strides.js';
export { GAITS };

const PI = Math.PI, TAU = 2 * PI;
const { sin, cos, abs, max, min } = Math;
const clamp = x => max(0, min(1, x));
const wrap = u => u - Math.floor(u);
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const ramp = (x, start, end) => ease((x - start) / (end - start));
const arch = t => sin(PI * clamp(t)) ** 2;
const pair = fn => [fn(1, 0), fn(-1, 1)];

function blend(a, b, t) {
  const out = {};
  for (const k in a) out[k] = mix(a[k], b[k], t);
  return out;
}

function blendPoses(a, b, t) {
  return {
    body: blend(a.body, b.body, t),
    arms: pair((_, i) => blend(a.arms[i], b.arms[i], t)),
    feet: pair((_, i) => {
      const left=a.feet[i],right=b.feet[i];
      const f=blend(left,right,t);
      f.free=mix(left.free||0,right.free||0,t);
      f.hip=left.hip??right.hip;f.knee=left.knee??right.knee;
      return f;
    }),
  };
}

function idle(u, variant = 0) {
  const a = TAU * u + variant * 1.37;
  const breath = sin(a) * 0.8 + sin(2 * a - 0.45) * 0.2;
  const weight = (variant ? -0.68 : 0.76) + 0.38 * sin(a - 0.53);
  return {
    body: {
      x: 0.025 * weight, y: 0.97 + 0.0026 * breath, z: -0.054 + 0.003 * cos(a),
      tilt: 0.008, twist: -0.058 - 0.024 * weight, roll: 0.027 * weight,
      lean: 0.026 - 0.016 * breath, chest: 0.024 + 0.028 * weight, sway: -0.032 * weight,
      pitch: 0.018 + 0.022 * sin(a - 0.36), glance: 0.073 * sin(a + 0.34) - 0.045 * weight,
      cock: 0.022 * weight + 0.014 * cos(2 * a),
    },
    arms: pair(s => ({
      swing: -0.092 - s * 0.036 + 0.026 * cos(a + s * 0.64),
      bend: 0.238 + s * 0.043 + 0.024 * sin(a + s * 0.76),
      open: 0.161 + 0.012 * s + 0.009 * sin(a + s),
      fore: 0.054 - 0.006 * s, cross: 0.09 + s * 0.022,
      wrist: -0.046 + 0.028 * sin(a + s),
      twist: 0.162 - s * 0.039 + 0.026 * sin(a - s),
      lift: 0.022 * breath - s * 0.018,
      grip: 0.124 + s * 0.032 + 0.022 * sin(a + s * 0.61),
    })),
    feet: pair(s => ({
      x: s * 0.122, z: -0.044 + s * 0.032, h: 0,
      yaw: s * 0.121 + 0.016, pitch: 0, flex: 1,
    })),
  };
}

function rest(u, tired) {
  const pose = idle(u);
  const b = pose.body;
  if (tired) {
    const air = cos(TAU * u) + 0.18 * sin(2 * TAU * u);
    b.lean = 0.39 + 0.09 * air;
    b.tilt = 0.13;
    b.y -= 0.058 + 0.014 * air;
    b.z -= 0.047;
    b.pitch = 0.26 + 0.115 * cos(TAU * u - 0.38);
    b.glance *= 0.4;
    pose.arms.forEach(a => {
      a.swing += 0.21;
      a.bend = 0.157;
      a.lift = 0.125 - air * 0.074;
      a.open = 0.18;
      a.fore = -0.055;
      a.grip *= 0.4;
    });
  } else {
    // Eyes lead the chin, then the shoulders catch up. Pause on the second look.
    const scan = t => 0.81 * (ramp(t, 0.06, 0.18) - ramp(t, 0.32, 0.48))
      - 0.59 * (ramp(t, 0.41, 0.54) - ramp(t, 0.78, 0.94));
    b.glance += scan(u);
    b.chest += 0.36 * scan(u - 0.052);
    b.x += 0.025 * scan(u - 0.061);
    b.pitch -= 0.18 * arch((u - 0.09) / 0.29) - 0.13 * arch((u - 0.52) / 0.35);
    b.cock += 0.1 * scan(u - 0.02);
    pose.arms[0].open += 0.055 * arch((u - 0.26) / 0.31);
    pose.arms[1].bend += 0.11 * arch((u - 0.47) / 0.35);
  }
  return pose;
}

const {Walk: walk, Jog: jog, Run: run, Sprint: sprint} = GAITS;

function profile(g, angle = 0) {
  const rad = angle * PI / 180, dx = sin(rad), dz = cos(rad);
  const side = abs(dx), backwards = max(0, -dz);
  const period = g.period * (1 - 0.33 * side ** 2 - 0.18 * backwards ** 2);
  const support = g.support - 0.065 * side ** 2;
  const stride = period * g.speed;
  const reach = mix(g.reach, stride * support / 2, max(side, backwards));
  return { ...g, period, support, stride, reach, dx, dz, side, backwards };
}

// Return distance down the line of travel. During stance its derivative
// exactly cancels root velocity. During recovery a cubic joins each end
// with that same derivative, so the foot travels briefly behind the body.
function strideOffset(g, phase) {
  const { reach, support, stride, drive } = g;
  if (phase <= support) return reach - stride * phase;
  const t = (phase - support) / (1 - support);
  const shape = t ** 2 * (1 - t) ** 2;
  const follow = drive ? 4.55 * (0.5 - t) : 0.84;
  return reach + stride * (ease(t) + follow * shape - phase);
}

function stepFoot(g, phase, s) {
  const { drive, side, backwards, dz, dx, support } = g;
  const t = clamp((phase - support) / (1 - support));
  const travel = strideOffset(g, phase);
  const push = (0.67 + drive * 0.45) * (1 - 0.65 * side) * max(0, dz);
  const strike = (drive ? 0.13 * drive : -0.248) * max(0, dz);
  const takeoff = push - 0.205 * backwards, landing = strike + 0.28 * backwards;
  let pitch = landing * (1 - ramp(phase, 0, support * 0.21))
    + takeoff * ramp(phase, support * (drive ? 0.46 : 0.7), support);
  if (t > 0) {
    const peak = takeoff + (0.14 + drive * 0.07) * max(0, dz);
    const reachAngle = drive ? -0.145 * max(0, dz) : landing;
    pitch = mix(takeoff, peak, ramp(t, 0, 0.2))
      + (reachAngle - peak) * ramp(t, 0.18, 0.84)
      + (landing - reachAngle) * ramp(t, 0.84, 1);
  }
  const height = drive
    ? (0.095 + 0.24 * drive) * sin(PI * t) ** 1.55 + 0.12 * arch(t / 0.62) + 0.04 * arch(t / 0.22)
    : arch(t) * (0.06 + 0.026 * cos(PI * t));
  const lane = (0.078 - 0.029 * drive) + (0.193 + 0.025 * drive) * side ** 1.7;
  // After toe-off the thigh drives forward, with the heel folding up
  // behind. Release the ankle target only in the middle of free swing.
  // Hip flexion peaks first, then the shin opens before heel strike.
  const swing=sin(PI*t);
  const free=.67*max(0,dz)*swing*swing*ramp(height,.018,.052);
  const hip=.21+.19*drive-(.695+.77*drive)*ramp(t,.015,.675)+(.067+.29*drive)*ramp(t,.65,1);
  const knee=.49+.33*drive+(.61+1.01*drive)*ramp(t,0,.31)
    -(.86+1.3*drive)*ramp(t,.32+.083*drive,.937);
  return {
    x: s * (lane + (0.024 + side * 0.041) * arch(t)) + dx * travel,
    z: -0.044 * max(side, backwards) + dz * travel + s * dx * 0.085,
    h: height * (1 - 0.65 * side),
    yaw: s * (0.085 - drive * 0.055 + side * 0.09) + dx * 0.13,
    pitch, flex: 1 - 0.87 * arch(t / 0.78),free,hip,knee,
  };
}

function gait(g, u) {
  const { drive: k, dx, dz, side, support: stance } = g;
  const a = TAU * u, sway = sin(a + 0.18), step = cos(a - 0.15);
  const bounce = cos(2 * (a - TAU * (k ? stance * 0.44 : 0.048)));
  const counter = dz * (1 - 0.5 * side);
  return {
    body: {
      x: (0.032 - 0.018 * k) * sway * (1 - 0.47 * side),
      y: 0.943 - 0.023 * k - (0.023 + 0.029 * k) * bounce - 0.062 * side ** 2,
      z: -0.05 + 0.011 * k - 0.008 * side,
      tilt: (0.026 + k * 0.106) * dz,
      twist: -(0.103 + k * 0.079) * step * counter,
      roll: (0.052 - k * 0.021) * sway,
      lean: g.lean * dz + 0.024 * bounce + 0.05 * side,
      chest: (0.111 + 0.121 * k) * cos(a - 0.27) * counter + dx * 0.145,
      sway: -(0.035 + 0.021 * k) * sin(a - 0.13) - 0.105 * dx,
      pitch: 0.024 + k * 0.047 + (0.011 + 0.008 * k) * cos(2 * a - 0.39),
      glance: 0.015 * cos(a - 0.34) + dx * 0.088,
      cock: -0.009 * sin(a - 0.4),
    },
    arms: pair(s => {
      // Lag in seconds, shortened at faster cadences. This keeps the
      // shoulder leading the elbow and hand through the reversal.
      const shoulder = a - .226 - .033*s;
      const elbow = shoulder - TAU*(.049-.023*k)/g.period;
      const hand = elbow - TAU*(.037-.014*k)/g.period;
      const power = -s * cos(shoulder) * counter;
      const carry = -s * cos(elbow) * counter;
      const follow = s * sin(elbow);
      const leading = (power + 1) / 2;
      return {
        swing: -0.135 - 0.157 * k + (0.31 + k * 0.545) * power + 0.084 * s * dx,
        bend: 0.297 + k * 1.10 + (0.076 + k * 0.22) * carry - (0.044 + k * 0.08) * follow + 0.21 * side,
        open: 0.217 + 0.079 * k + 0.159 * side + 0.027 * follow + s * 0.009,
        fore: 0.065 + k * (0.103 - 0.067 * power) + 0.11 * side + 0.015 * follow,
        cross: 0.085 + (0.073 + 0.244 * k) * leading ** 2,
        wrist: -0.05 + 0.078 * s * sin(hand) - k * 0.07,
        twist: 0.172 + 0.039 * s + 0.13 * k + 0.082 * s * sin(hand),
        lift: (0.032 + 0.122 * k) * power + 0.025 * bounce,
        grip: 0.163 + 0.54 * k + 0.037 * follow - s * 0.018,
      };
    }),
    feet: pair((s, i) => stepFoot(g, wrap(u + 0.5 * i), s)),
  };
}

function record(bones, spec) {
  const { name, duration, sample, steps } = spec;
  const times = new Float32Array(steps + 1);
  const columns = {}, travel = [], turn = [];
  const feet = { l: [], r: [], pelvis: [] };
  let yaw = 0;
  for (let i = 0; i <= steps; i++) {
    const frame = sample(i / steps);
    const pose = solvePose(bones, frame);
    times[i] = i * duration / steps;
    travel.push(frame.x ?? 0, 0, frame.z ?? 0);
    yaw = frame.yaw ?? 0;
    turn.push(0, sin(yaw / 2), 0, cos(yaw / 2));
    (columns['pelvis.position'] ??= []).push(pose.p.x, pose.p.y, pose.p.z);
    for (const joint in pose.q) {
      const q = pose.q[joint];
      (columns[joint + '.quaternion'] ??= []).push(q.x, q.y, q.z, q.w);
    }
    feet.l.push(pose.l);
    feet.r.push(pose.r);
    feet.pelvis.push(pose.p.y);
  }
  const tracks = Object.entries(columns).map(([path, values]) =>
    path.endsWith('.position') ? new VectorKeyframeTrack(path, times, values)
      : new QuaternionKeyframeTrack(path, times, values));
  const clip = new AnimationClip(name, duration, tracks);
  const raw = new AnimationClip(name, duration, [
    new VectorKeyframeTrack('root.position', times, travel),
    new QuaternionKeyframeTrack('root.quaternion', times, turn),
    ...tracks,
  ]);
  const velocity = new Vector3().fromArray(travel, steps * 3).divideScalar(duration);
  const speed = velocity.length();
  const motion = { speed, velocity, duration, yaw };
  const info = { n: steps + 1, duration, feet, offset: 0, stride: speed * duration, ...spec.info };
  return { clip, raw, motion, info };
}

export function composeClips(bones, onProgress) {
  const specs = [
    { name: 'Idle', duration: 4.65, steps: 74, sample: u => idle(u) },
    { name: 'AM_Idle', duration: 6.37, steps: 88, sample: u => idle(u, 1) },
    { name: 'Idle_LookAround', duration: 5.26, steps: 134, sample: u => rest(u, false) },
    { name: 'Idle_Tired', duration: 1.63, steps: 46, sample: u => rest(u, true) },
  ];
  function cycle(name, source, angle = 0) {
    const g = profile(source, angle);
    specs.push({
      // Short contacts at running speed need finer keyframes. Otherwise
      // the toe dips between samples as the shin swings over the ankle.
      name, duration: g.period, steps: g.speed >= jog.speed ? 96 : 60,
      info: { stance: g.support, cadence:120/g.period, lean:g.lean*g.dz+.05*g.side },
      sample: u => ({ ...gait(g, u), x: g.dx * g.stride * u, z: g.dz * g.stride * u }),
    });
  }
  cycle('Walk', walk);
  cycle('Run', run);
  cycle('Sprint', sprint);
  cycle('Jog', jog);
  cycle('Walk_Bwd', walk, 180);
  for (const [s, d] of [['L', 1], ['R', -1]]) {
    cycle('Walk_Fwd_' + s, walk, d * 45);
    cycle('Walk_' + s, walk, d * 90);
    cycle('Walk_Bwd_' + s, walk, d * 135);
    cycle('Jog_Fwd_' + s, jog, d * 45);
    cycle('Jog_' + s, jog, d * 90);
  }
  actions(specs);
  const library = { raw: {}, clips: {}, motion: {}, info: {} };
  for (const [index, spec] of specs.entries()) {
    const { clip, raw, motion, info } = record(bones, spec);
    library.clips[spec.name] = clip;
    library.raw[spec.name] = raw;
    library.motion[spec.name] = motion;
    library.info[spec.name] = info;
    onProgress?.((index + 1) / specs.length);
  }
  return library;
}

// The controller begins each start at 'from' and takes over at 'to'. Integrate
// an eased velocity ramp so it inherits exactly the chosen speed at handoff.
function firstSteps(g, from, to, seconds) {
  const span = 0.82;
  const distance = t => {
    const k = clamp(t / span);
    // The toe pushes off on the first input frame. Keep a little ease
    // through the first weight transfer, taper acceleration at handoff.
    const push = mix(k ** 3 - .5 * k ** 4, k * k * (1 - k / 3), .72);
    return g.speed * seconds * (span * push + max(0, t - span));
  };
  const touch = g.drive ? 0.405 : 0.351;
  let lo = 0, hi = 1;
  for (let k = 0; k < 16; k++) {
    const m = (lo + hi) / 2;
    if (distance(m) < touch) lo = m; else hi = m;
  }
  const rest = idle(0);
  const release = 0.48;
  return u => {
    const t = max(0, (u - from) / (to - from)), z = distance(t);
    const phase = z < touch ? 0.25 + 0.25 * t / hi : 0.5 + (z - touch) / g.stride;
    const pose = blendPoses(rest, gait(g, phase), ramp(t, 0, hi));
    pose.z = z;
    pose.body.lean += (0.084 + g.drive * 0.15) * arch(t / 0.83);
    pose.body.y -= 0.035 * arch(t / hi);
    if (z < touch) {
      const swing = clamp((t / hi - 0.115) / 0.885);
      const f = blend(rest.feet[1], stepFoot(g, 0, -1), ease(swing));
      f.z = mix(rest.feet[1].z, touch + g.reach, ease(swing)) - z;
      f.pitch += (0.34 + g.drive * 0.25) * arch(swing / 0.76);
      f.h = (0.079 + 0.119 * g.drive) * arch(swing);
      pose.feet[1] = f;
    }
    const next = touch + g.stride / 2;
    if (z < release) {
      pose.feet[0] = { ...rest.feet[0], z: rest.feet[0].z - z,
        pitch: (0.67 + g.drive * 0.36) * ramp(z, 0.235, release) };
    } else if (z < next) {
      const sweep = (z - release) / (next - release);
      const f = stepFoot(g, mix(g.support, 1, sweep), 1);
      f.z += (rest.feet[0].z - release - g.reach + g.stride * g.support) * (1 - ramp(sweep, 0, 0.38));
      f.x = mix(rest.feet[0].x, f.x, ramp(sweep, 0, 0.48));
      f.yaw = mix(rest.feet[0].yaw, f.yaw, ramp(sweep, 0, 0.48));
      pose.feet[0] = f;
    }
    return pose;
  };
}

// Pre-roll on both lead legs gives the controller a pose match at release.
// The leading shoe catches the weight, the other takes a shorter braking
// step, and at a run the first foot follows through before standing still.
function brake(g, lead, duration, seconds) {
  const finish = g.speed * seconds / 3;
  const rest = idle(0);
  const entry = 0.3 * duration;
  return u => {
    const clock = u * duration - entry;
    if (clock < 0) return { ...gait(g, lead / 2 + clock / g.period), z: g.speed * u * duration };
    const t = clamp(clock / seconds);
    const d = finish * (1 - (1 - t) ** 3);
    const phase = d / g.stride;
    const pose = blendPoses(gait(g, lead / 2 + phase), rest, ramp(t, 0.025, 0.97));
    pose.z = g.speed * entry + d;
    pose.body.lean -= (0.15 + 0.21 * g.drive) * arch(t / 0.76);
    pose.body.y -= (0.034 + 0.05 * g.drive) * arch(t / 0.64);
    pose.body.z -= 0.045 * arch(t / 0.8);
    const s = lead ? -1 : 1;
    const catchFoot = stepFoot(g, min(g.support, phase), s);
    const gather = g.drive ? 1 - Math.cbrt(1 - g.support * g.stride / finish) : 0.56;
    const release = ramp(t, gather, 0.97);
    pose.feet[lead] = blend(catchFoot, rest.feet[lead], release);
    pose.feet[lead].z = mix(g.reach, finish + rest.feet[lead].z, release) - d;
    pose.feet[lead].h = (g.drive ? 0.113 : 0.021) * arch((t - gather) / (0.97 - gather));
    const trail = 1 - lead;
    const land = g.drive ? max(0.32, 1 - Math.cbrt(0.29 / finish)) : 0.72;
    const swing = clamp(t / land);
    const moving = stepFoot(g, 0.5 + 0.5 * swing, -s);
    const stance = { ...rest.feet[trail], z: rest.feet[trail].z + finish - d };
    pose.feet[trail] = blend(moving, stance, ease(swing));
    return pose;
  };
}

function turnInPlace(u, sign, big) {
  const angle = sign * PI * (big ? 1 : 0.5);
  const t = clamp((u - 0.08) / (big ? 0.72 : 0.7));
  const pose = idle(0);
  pose.yaw = angle * ease(t);
  const b = pose.body;
  b.y -= 0.049 * arch(t);
  b.chest += sign * 0.29 * arch(t / 0.92);
  b.glance += sign * 0.6 * arch(t / 0.82);
  b.sway += 0.053 * sign * sin(TAU * t) * arch(t);
  pose.arms.forEach((a, i) => {
    const brace = arch(t / 0.42) + arch((t - 0.58) / 0.42);
    a.open += 0.19 * arch(t) + 0.065 * brace;
    a.fore += 0.075 * arch(t) + 0.092 * brace;
    a.swing += 0.245 * (i ? -sign : sign) * arch(t);
    a.bend += 0.21 * arch(t);
  });
  // Three or four small, alternating steps. Each shoe keeps its own world
  // heading on the supporting half of a step as the root rotates over it.
  const targets = big ? [0.325, 0.686, 1, 1] : [0.56, 1, 1];
  pose.feet = pair((s, i) => {
    let heading = 0, lift = 0;
    for (let j = s === sign ? 0 : 1; j < targets.length; j += 2) {
      const sweep = clamp(t * targets.length - j);
      heading = mix(heading, targets[j], ease(sweep));
      lift += arch(sweep);
    }
    const f = pose.feet[i], local = angle * heading - pose.yaw;
    return { ...f, x: f.x * cos(local) + f.z * sin(local) + s * lift * 0.047,
      z: -f.x * sin(local) + f.z * cos(local), h: 0.082 * lift, pitch: 0.15 * lift, yaw: f.yaw + local };
  });
  return pose;
}

function air(u) {
  const t = sin(TAU * u), wave = cos(TAU * u);
  const pose = idle(0);
  Object.assign(pose.body, { y: 0.921, lean: 0.173 + t * 0.036, twist: -0.138,
    chest: 0.18, pitch: 0.093 + 0.032 * wave, sway: -0.074 });
  pose.feet[0] = { x: 0.11, z: 0.17, h: 0.198 + 0.042 * t, pitch: 0.32, flex: 0.17, yaw: 0.13 };
  pose.feet[1] = { x: -0.13, z: -0.265, h: 0.093 - 0.021 * t, pitch: 0.65, flex: 0.22, yaw: -0.18 };
  pose.arms.forEach((a, i) => {
    a.swing = (i ? 0.62 : -0.73) + 0.08 * t;
    a.open = (i ? 0.7 : 0.83) + 0.084 * wave;
    a.fore = 0.36;
    a.bend = i ? 0.79 : 0.39;
    a.grip = 0.02;
    a.lift = 0.16 + 0.046 * t;
  });
  return pose;
}

const launch = 0.23;
function leap(u) {
  const t = clamp((u - launch) / (1 - launch));
  const load = arch(u / launch);
  const pose = blendPoses(idle(0), air(0), ease(t));
  const push = arch(t);
  pose.body.y += 0.046 * push - 0.107 * load;
  pose.body.lean += 0.18 * load;
  pose.feet[0].h += 0.157 * push;
  pose.feet[1].pitch += 0.32 * push;
  pose.arms[0].swing -= 0.31 * (push + load);
  pose.arms[1].swing += 0.53 * push - 0.28 * load;
  pose.arms[1].bend += 0.58 * push;
  return pose;
}

function land(u) {
  const pose = idle(0);
  const squash = 0.69 * arch(u / 0.335) + 0.31 * arch(u / 0.553);
  const arrive = 1 - ramp(u, 0.04, 0.54), rebound = arch((u - 0.28) / 0.38);
  pose.body.y -= 0.176 * squash + 0.033 * arrive - 0.008 * rebound;
  pose.body.z -= 0.096 * squash;
  pose.body.lean += 0.453 * squash + 0.16 * arrive - 0.036 * rebound;
  pose.body.pitch += 0.258 * arch((u - 0.048) / 0.409);
  pose.arms.forEach((a, i) => {
    a.open += 0.46 * arrive + 0.216 * squash;
    a.fore += 0.23 * arrive;
    a.swing += (i ? 0.39 : -0.41) * arrive - 0.38 * squash + 0.15 * rebound;
    a.bend += (i ? 0.58 : 0.21) * arrive;
    a.grip *= 1 - 0.7 * arrive;
  });
  pose.feet.forEach((f, i) => {
    const settle = 1 - ramp(u, 0.31 + 0.12 * i, 0.59 + 0.12 * i);
    f.x += (i ? -0.032 : 0.025) * settle;
    f.z += (i ? -0.055 : 0.062) * settle;
    f.h = 0.033 * arch((u - 0.31 - i * 0.12) / 0.28);
  });
  return pose;
}

// Land on the reaching foot at speed. Continue the step while the body
// absorbs the impact so the shoe can stay planted during the transition.
function rollingLanding(g, seconds) {
  const pose = gait(g, (seconds - 0.065) / g.period);
  const impact = arch((seconds - 0.028) / 0.23);
  const spread = 1 - ramp(seconds, 0.018, 0.275);
  pose.body.y -= 0.058 * impact;
  pose.body.lean += 0.13 * impact;
  pose.body.pitch += 0.079 * arch((seconds - 0.064) / 0.246);
  pose.arms.forEach((a, i) => {
    a.open += spread * (i ? 0.24 : 0.31);
    a.fore += spread * 0.125;
    a.bend -= spread * 0.127;
    a.grip *= 1 - 0.7 * spread;
  });
  return pose;
}

function actions(specs) {
  for (const [g, start, end, duration, brakeTime, seconds] of [
    [walk, 'AM_Idle_To_Walk', 'AM_Walk_To_Idle', 1.38, 0.74, 0.52],
    [run, 'Idle_To_Run', 'Run_To_Idle', 1.10, 0.57, 0.71],
    [sprint, 'Idle_To_Sprint', 'Sprint_To_Idle', 1.17, 0.60, 0.76],
  ]) {
    const p = profile(g);
    const gaitName = g === walk ? 'Walk' : g === run ? 'Run' : 'Sprint';
    specs.push({ name: 'Jump_Land_' + gaitName, duration: 0.58, steps: 50,
      sample: u => rollingLanding(p, u * 0.58), info: { contact: 0 } });
    const [from, to, rate] = g === walk ? [0.06, 0.62, 1.15] : [0.03, 0.72, 1];
    specs.push({ name: start, duration: seconds * rate / (to - from), steps: 90,
      sample: firstSteps(p, from, to, seconds) });
    for (const lead of [0, 1]) {
      specs.push({ name: end + (lead ? '_R' : ''), duration, steps: 100, sample: brake(p, lead, duration, brakeTime) });
    }
  }
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    for (const big of [false, true]) {
      specs.push({ name: 'Turn' + (big ? 180 : 90) + '_' + side, duration: big ? 1.41 : 1.08,
        steps: 80, sample: u => turnInPlace(u, sign, big) });
    }
  }
  specs.push(
    { name: 'Jump_Start', duration: 0.45, steps: 36, sample: leap, info: { launch } },
    { name: 'Jump_Loop', duration: 0.78, steps: 34, sample: air },
    { name: 'Jump_Land', duration: 0.69, steps: 54, sample: land, info: { contact: 0 } },
  );
}
