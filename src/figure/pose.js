// Convert a small set of performance controls into local rotations on the
// identity-axis rig. Distances here and in gaits.js are metres, angles radians.
import { Euler, Quaternion, Vector3 } from 'three';

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const turn = (axis, r) => new Quaternion().setFromAxisAngle(axis, r);
const angles = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
const local = (parent, target) => parent.clone().invert().multiply(target);
const sq = x => x * x;
const smoothMin = (a, b, width) => Math.min(a, b) - sq(Math.max(0, width - Math.abs(a - b))) / (4 * width);
const sides = [['l', 1], ['r', -1]];
const limit=(a,b,x)=>Math.max(a,Math.min(b,x));

// The trainer rolls from the rounded rear tread onto its flat base.
// Measure along the sole from the ankle, shared with the terrain lock.
export const heelOffset = 0.0725;

// Curl starts at the knuckles. The last two joints follow with different
// proportions per finger. Leave space between the thumb and index at rest.
function fingers(q, side, sign, grip) {
  for (const [name, spread, curl] of [
    ['index', -0.055, 0.74], ['middle', -0.012, 0.91],
    ['ring', 0.025, 1.03], ['pinky', 0.076, 1.10],
  ]) {
    const flex = sign * curl;
    q[name + '_01_' + side] = angles(0, sign * spread * (1 - grip), -flex * (0.105 + grip * 0.94));
    q[name + '_02_' + side] = turn(Z, -flex * (0.24 + grip * 1.21));
    q[name + '_03_' + side] = turn(Z, -flex * (0.13 + grip * 0.64));
  }
  q['thumb_01_' + side] = angles(0.04, sign * (-0.09 + grip * 0.68), sign * (0.35 - grip * 0.62));
  q['thumb_02_' + side] = angles(0, sign * (0.03 + grip * 0.58), sign * (0.08 - grip * 0.22));
  q['thumb_03_' + side] = turn(Y, sign * (0.14 + grip * 0.48));
}

// Specify elbow and wrist arcs in the actor's frame. This leaves a little
// freedom in the collarbone as the chest rotates under the shoulder.
function arm(q, side, sign, a, chest) {
  const collar = angles(0, -sign * (0.325 + a.swing * 0.09), sign * (a.lift - 0.05));
  q['clavicle_' + side] = collar;
  const down = turn(Z, -sign * Math.PI / 2);
  function segment(pitch, outside, yaw, twist) {
    return turn(Y, yaw)
      .multiply(turn(Z, sign * outside))
      .multiply(turn(X, -pitch))
      .multiply(turn(Y, -sign * twist))
      .multiply(down);
  }
  const swing=limit(-1.18,1.86,a.swing), bend=limit(.048,2.35,a.bend);
  const shoulder = segment(swing, a.open, -sign * a.cross * 0.25, 0.025);
  const elbow = segment(swing+bend, a.fore, -sign * a.cross, a.twist);
  const wrist = segment(swing+bend+limit(-.39,.32,a.wrist), a.fore + 0.008, -sign * a.cross, a.twist + 0.065);
  q['upperarm_' + side] = local(chest.clone().multiply(collar), shoulder);
  q['lowerarm_' + side] = local(shoulder, elbow);
  q['hand_' + side] = local(elbow, wrist);
  fingers(q, side, sign, a.grip);
}

// The support point is fixed as the heel rolls down or the heel lifts and
// the toes bend. During recovery the toes unbend and follow the ankle.
function shoe(f, ball, soleHeight) {
  const yaw = turn(Y, f.yaw);
  const rotation = yaw.clone().multiply(turn(X, f.pitch));
  const toe = turn(X, -Math.max(0, f.pitch) * f.flex);
  const pivot = f.pitch < 0 ? new Vector3(0, -soleHeight, -heelOffset) : ball;
  const ankle = new Vector3(f.x, soleHeight + f.h, f.z)
    .add(pivot.clone().applyQuaternion(yaw))
    .sub(pivot.clone().applyQuaternion(rotation));
  // Clearance for the free end of a pointed shoe.
  ankle.y += 0.078 * Math.sin(Math.max(0, f.pitch) * (1 - f.flex));
  return { ankle, rotation, toe };
}

function leg(q, side, sign, target, hip, pelvis, bones, step) {
  const thigh = bones['calf_' + side].position, shin = bones['foot_' + side].position;
  const a = thigh.length(), b = shin.length();
  const axis = target.ankle.clone().sub(hip);
  const d = axis.length();
  axis.normalize();
  const kneeFrame = turn(Y, step.yaw * 0.7 + sign * 0.045);
  const pole = Z.clone().applyQuaternion(kneeFrame);
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  const along = (a * a + d * d - b * b) / (2 * d);
  const k = axis.multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  function aim(bind, direction) {
    const localDir = direction.normalize().applyQuaternion(kneeFrame.clone().invert());
    return kneeFrame.clone().multiply(new Quaternion().setFromUnitVectors(bind.clone().normalize(), localDir));
  }
  const upper = aim(thigh, k.clone());
  const lower = aim(shin, target.ankle.clone().sub(hip).sub(k));
  if(step.free>1e-5){
    // Blend the knee in joint space. The lower leg inherits the rotation
    // at the hip, then extends relative to it. Bones never change length.
    const bendAxis=X.clone().applyQuaternion(kneeFrame);
    const calf=target.ankle.clone().sub(hip).sub(k);
    const bend=k.angleTo(calf);
    const lift=step.free*(step.hip-Math.atan2(-k.z,-k.y));
    const fold=step.free*(limit(.11,2.48,step.knee)-bend);
    const swing=turn(bendAxis,lift),release=turn(bendAxis,lift+fold);
    const fk=k.clone().applyQuaternion(swing).add(calf.clone().applyQuaternion(release)).add(hip);
    // Fade the free swing as sole clearance runs out during landings.
    const drop=target.ankle.y-fk.y, clearance=Math.max(0,step.h-.009);
    if(drop>.7*clearance){
      const t=clearance/(drop+.3*clearance);
      swing.setFromAxisAngle(bendAxis,lift*t);
      release.setFromAxisAngle(bendAxis,(lift+fold)*t);
      fk.copy(k).applyQuaternion(swing).add(calf.applyQuaternion(release)).add(hip);
    }
    upper.premultiply(swing);
    lower.premultiply(release);
    target.ankle.copy(fk);
  }
  q['thigh_' + side] = local(pelvis, upper);
  q['calf_' + side] = local(upper, lower);
  q['foot_' + side] = local(lower, target.rotation);
  q['ball_' + side] = target.toe;
}

export function solvePose(bones, pose) {
  const { body: b, arms, feet } = pose;
  const pelvis = angles(b.tilt, b.twist, b.roll);
  const chest = angles(b.lean, b.chest, b.sway);
  const head = angles(b.pitch, b.glance, b.cock);
  const spine = local(pelvis, chest);
  const neck = local(chest, head);
  const q = {
    pelvis,
    spine_01: new Quaternion().slerp(spine, 0.34),
    spine_02: new Quaternion().slerp(spine, 0.39),
    spine_03: new Quaternion().slerp(spine, 0.27),
    neck_01: new Quaternion().slerp(neck, 0.41),
    Head: new Quaternion().slerp(neck, 0.59),
  };
  const p = new Vector3(b.x, b.y, b.z);
  const hipOffsets = [], shoes = [];
  const reach = bones.calf_l.position.length() + bones.foot_l.position.length() - 0.004;
  const floor = bones.pelvis.position.y + bones.thigh_l.position.y + bones.calf_l.position.y + bones.foot_l.position.y;
  const available = [];
  // Soften extension just before the knee reaches straight. The pelvis yields
  // to a planted shoe. In flight the leg folds instead of pulling the hip down.
  for (const [i, [s, sign]] of sides.entries()) {
    arm(q, s, sign, arms[i], chest);
    const f = feet[i];
    const offset = bones['thigh_' + s].position.clone().applyQuaternion(pelvis);
    const target = shoe(f, bones['ball_' + s].position, floor);
    const dx = target.ankle.x - p.x - offset.x, dz = target.ankle.z - p.z - offset.z;
    const vertical = Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz));
    const limit = target.ankle.y + vertical - offset.y;
    p.y = smoothMin(p.y, limit + Math.min(0.3, f.h * 1.6), 0.017);
    available.push(vertical);
    hipOffsets.push(offset);
    shoes.push(target);
  }
  for (const [i, [s, sign]] of sides.entries()) {
    const hip = hipOffsets[i].add(p), foot = shoes[i];
    foot.ankle.y = Math.max(foot.ankle.y, hip.y - available[i]);
    leg(q, s, sign, foot, hip, pelvis, bones, feet[i]);
  }
  return { p, q, l: shoes[0].ankle, r: shoes[1].ankle };
}
