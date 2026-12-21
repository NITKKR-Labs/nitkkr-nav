import {Vector3,MathUtils} from 'three';
import {FOURS} from './fours.js';
import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';
const pitch=COURTS.football;
const {clamp,lerp}=MathUtils;
const focus=new Vector3();
const toDegrees=r=>r*180/Math.PI;

function at(v,x,y,z){
  const world=fieldPoint(pitch,x,z);
  return v.set(world.x,pitch.surfaceY+y,world.z);
}

// Evaluate from samples at an absolute match time. Dragging backwards
// lands on the same shot, regardless of the frame rate or previous lens.
export function replayLens(camera,replay,s){
  if(camera.view?.enabled)camera.clearViewOffset();
  const {aspect,position:eye}=camera;
  const b=s.ball;
  const portrait=clamp((1.25-aspect)*1.25,0,1);
  const director=replay.focus(replay.time);
  const x=lerp(b.x,director.x,.74),z=lerp(b.z,director.z,.74);
  let fov;
  if(replay.camera==='Tactics'){
    // Keep north up, allowing room at the top for scores and at the
    // bottom for scrubbing. Keep even distant players in the crowd LOD.
    const h=60;
    const radius=Math.max(33+Math.max(0,aspect-1.75)*5,24.5/aspect);
    const dz=clamp(5*radius/35,3,9);
    at(eye,FOURS.x,h,FOURS.z+dz+1.6);
    at(focus,FOURS.x,0,FOURS.z+dz);
    fov=toDegrees(2*Math.atan(radius/h));
  }else{
    if(replay.camera==='Goal line'){
      const side=replay.moment.attack?1:-1;
      const goal=side>0?FOURS.maxZ:FOURS.minZ;
      const d=Math.abs(goal-z);
      at(eye,FOURS.x+side*6.64,1.81+.08*d+portrait*.45,goal+side*(5.68+2*portrait));
    }else{
      const d=x-FOURS.minX;
      at(eye,FOURS.minX-6.26-portrait*2.1,4.25+d*.076+portrait*.8,FOURS.z+.37*(z-FOURS.z));
    }
    const d=eye.distanceTo(at(focus,x,.63+.36*b.y,z));
    const wanted=replay.camera==='Goal line'?3.15:5.84;
    const edge=clamp(1.05/aspect,1,3.5);
    const extra=Math.min(1.75,Math.hypot(b.x-x,b.z-z))+.24*Math.max(0,b.y-1);
    const tall=(wanted+extra+.09*d)*edge;
    fov=clamp(toDegrees(2*Math.atan(tall/d)),20,78+26*portrait);
  }
  camera.fov=fov;
  camera.lookAt(focus);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
