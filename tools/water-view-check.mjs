// node tools/water-view-check.mjs
// Independent of a GPU. A virtual ray through a point on the surface must
// reach the reflected landmark in the same texel for any supported lens.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { waterFrame } from '../src/nature/water-view.js';
import { COURTS, fieldPoint } from '../src/campus/architecture/sports-layout.js';
import { readFileSync } from 'node:fs';

const {water}=JSON.parse(readFileSync(new URL('../src/campus/data/campus.json',import.meta.url),'utf8'));
const pool=COURTS.swimming;
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
  const {x,z}=fieldPoint(pool,u*pool.width/2,v*pool.length/2);
  return [x,z];
});
const sites=[
  [pool.surfaceY,corners],
  [.075,water.find(item=>item.id==='way/258375013').polygon],
];
const frame=waterFrame(),camera=new THREE.PerspectiveCamera(61,1,.12,40000);
const projected=(position,matrix)=>new THREE.Vector3().copy(position).applyMatrix4(matrix);
let views=0,samples=0,worst=0;
for(const [level,ring] of sites){
  const outline=ring.map(([x,z])=>new THREE.Vector3(x,level,z));
  const centre=new THREE.Box3().setFromPoints(outline).getCenter(new THREE.Vector3());
  for(const [w,h] of [[1480,820],[390,864]]){
    for(const [height,offset] of [[.29,4],[1.69,16],[14,37],[37,18]]){
      for(const shift of [0,1,-1]){
        camera.clearViewOffset();
        camera.aspect=w/h;
        camera.filmOffset=shift*3;
        if(shift)camera.setViewOffset(w*1.25,h*1.25,w*(shift>0?.25:0),h*.15,w,h);
        camera.updateProjectionMatrix();
        camera.position.copy(centre).add(new THREE.Vector3(-.68*offset,height,offset));
        camera.lookAt(centre);
        camera.rotateZ(.15*shift);
        camera.updateMatrixWorld();
        assert(frame.visible(camera,outline),'missed visible water');
        frame.reflect(camera,level);
        assert(frame.covered(),'fresh rendering should cover the full visible polygon');
        views++;
        const v=frame.eye.position;
        assert(Math.abs(v.y-(2*level-camera.position.y))<1e-9);
        assert(frame.projection.elements.every(Number.isFinite));
        for(let j=0;j<=10;j++)for(let i=0;i<=10;i++){
          const p=outline[0].clone().lerp(outline[1],i/10)
            .lerp(outline[3].clone().lerp(outline[2],i/10),j/10);
          const screen=p.clone().project(camera);
          if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>1)continue;
          const uv=projected(p,frame.projection);
          assert(Math.max(Math.abs(uv.x),Math.abs(uv.y))<1,'cropped a visible shoreline');
          assert(Math.abs(uv.z+1)<1e-8,'wrong oblique clip plane');
          const below=p.clone().lerp(v,.1),above=p.clone().lerp(v,-2);
          assert(projected(below,frame.projection).z< -1,'submerged geometry leaked into the mirror');
          const hit=projected(above,frame.projection);
          assert(hit.z> -1&&hit.z<=1,'above-water landmark clipped');
          const err=Math.hypot(hit.x-uv.x,hit.y-uv.y);
          worst=Math.max(worst,err);
          assert(err<1e-8,'incorrect reflection parallax');
          samples++;
        }
      }
    }
    camera.position.copy(centre).add(new THREE.Vector3(0,1,100));
    camera.lookAt(centre.clone().add(new THREE.Vector3(0,1,200)));
    camera.updateMatrixWorld();
    assert(!frame.visible(camera,outline),'rendered water behind the camera');
  }
}
assert(samples>1000);
console.log({views,samples,worst});
