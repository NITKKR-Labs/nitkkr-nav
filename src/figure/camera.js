// The eye: well back from the wanderer and a little to one side, so the figure sits small in the lower third of the
// canvas and the wood is the picture. It trails softly, stays off the ground and comes in when a trunk is in the way.
//
// What is in the way is asked along the eye's whole line: from his head straight to where the eye would stand, its
// step to one side included, so that neither the line's beginning nor its end is ever behind a wall he stands beside.
// `castRay` answers for what the eye comes in from softly (a trunk, a crown of leaves); `solid`, if a place gives
// one, for what it may never be inside for a frame (a wall, a car, a post). From that it first steps aside: to
// straight behind him or to his other shoulder, wherever it keeps most of its distance (a post he runs past, a wall
// along his right hand); and where every side is shut it comes in, at once.
import * as THREE from 'three';

const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);

export class Follow {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0; // looks along (sin yaw, 0, cos yaw)
    this.pitch = 0.05; // + looks down on him
    this.want = 6.4;
    this.distance = 6.4;
    this.side = 0.95;
    this.lift = 0.85;
    this.pivot = new THREE.Vector3();
    this.free = null; // { position, target }: a fixed view, for stills
    this.sink = 0; // when the ground lifts the eye, how far the look comes down with it to keep him in the picture (0..1)
    this.solid = null; // (from, dir, max) => how far a small ball can go along the line before it touches something, or null
    this.near = 1; // how much of its line the eye has been left: 1 with nothing in the way
    this.least = 0.8; // the nearest the eye comes to him for what it only comes in from softly
    this.lean = 1; // how far to its own side the eye stands: 1 there, 0 straight behind him, -1 at his other shoulder
  }

  update(dt, target, look, zoom, castRay, groundAt, response = 10) {
    const cam = this.camera;
    if (this.free) { cam.position.copy(this.free.position); cam.lookAt(this.free.target); return; }
    this.yaw -= look.x;
    this.pitch = THREE.MathUtils.clamp(this.pitch + look.y, -0.75, 1.2);
    this.want = THREE.MathUtils.clamp(this.want + zoom * 0.5, 2.8, 13);
    const goal = new THREE.Vector3(target.x, target.y + 1.35, target.z);
    if (this.pivot.lengthSq() === 0) this.pivot.copy(goal);
    this.pivot.x = damp(this.pivot.x, goal.x, response, dt);
    this.pivot.z = damp(this.pivot.z, goal.z, response, dt);
    this.pivot.y = damp(this.pivot.y, goal.y, 5, dt);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const back = new THREE.Vector3(-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp);
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const k = Math.min(1, this.want / 6.4);
    this.distance = this.want < this.distance ? damp(this.distance, this.want, 18, dt) : damp(this.distance, this.want, 2.5, dt);
    // the eye's line for a lean, and how much of it something solid leaves
    const line = new THREE.Vector3();
    const dir = new THREE.Vector3();
    let length = 0;
    const kept = (lean) => {
      length = line.copy(right).multiplyScalar(this.side * k * lean).addScaledVector(back, this.distance).length();
      const stop = this.solid?.(this.pivot, dir.copy(line).divideScalar(length), length);
      return stop == null ? 1 : stop / length;
    };
    let most = kept(this.lean);
    if (most < 1) {
      // (something solid stands in its line: it goes to whichever side keeps most of it)
      let best = this.lean;
      for (const lean of [1, 0.4, 0, -0.4, -1]) {
        const share = most < 1 && lean !== this.lean ? kept(lean) : 0;
        if (share > most + 0.05) [best, most] = [lean, share];
      }
      this.lean = best;
    } else if (this.lean < 1) {
      // (and back to its own side as the way there clears)
      const next = Math.min(1, this.lean + dt * 2);
      if (kept(next) === 1) this.lean = next;
    }
    most = kept(this.lean);
    const hit = castRay(this.pivot, dir, length + 0.4);
    const room = hit == null ? 1 : THREE.MathUtils.clamp(Math.max(this.least, hit - 0.3) / length, 0, 1);
    this.near = Math.min(most, room < this.near ? damp(this.near, room, 18, dt) : damp(this.near, room, 2.5, dt));
    const from = this.pivot.clone().addScaledVector(right, this.side * k * this.lean * this.near);
    cam.position.copy(this.pivot).addScaledVector(line, this.near);
    const floor = groundAt(cam.position.x, cam.position.z) + 0.45;
    let raised = 0;
    if (cam.position.y < floor) { raised = floor - cam.position.y; cam.position.y = floor; }
    cam.lookAt(from.x - back.x * 6, from.y - back.y * 6 + this.lift * k - raised * this.sink, from.z - back.z * 6);
  }
}
