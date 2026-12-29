// Pool refraction uses a separate, small colour and depth pass containing
// the people already selected for this view. There is no extra animation
// update. From anywhere else on campus the pass is dormant.
import * as THREE from 'three';
import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';
const pool=COURTS.swimming;
// Read the instance transforms already selected for this camera. This
// includes the local player, remote players and ambient swimmers. Allow
// for a whole body plus the 4.77 m refraction guard in pool-water.js.
function nearSurface(bodies,area){
  for(const mesh of bodies){
    if(!mesh.visible)continue;
    const data=mesh.instanceMatrix.array;
    for(let i=12;i<mesh.count*16;i+=16){
      if(data[i]>=area.min.x&&data[i]<=area.max.x&&data[i+2]>=area.min.z&&data[i+2]<=area.max.z)return true;
    }
  }
  return false;
}

export function submergedView({field,renderer,phone,quality}){
  const inverse=new THREE.Matrix4(),pv=new THREE.Matrix4();
  const frustum=new THREE.Frustum(),surface=new THREE.Box3();
  for(const u of [-.5,.5])for(const v of [-.5,.5]){
    const {x,z}=fieldPoint(pool,u*pool.width,v*pool.length);
    surface.expandByPoint(new THREE.Vector3(x,pool.surfaceY,z));
  }
  surface.expandByScalar(.25);
  const area=surface.clone().expandByScalar(8),centre=surface.getCenter(new THREE.Vector3());
  const u=field.uniforms;
  const light=phone||quality==='low';
  Object.assign(u,{
    uSwimmer:{value:new THREE.Vector4()},uPoolBody:{value:0},
    uPoolInverse:{value:inverse},uPoolCamera:{value:pv},
    tPoolBody:{value:null},tPoolZ:{value:null},
  });
  const saved=new THREE.Color();
  let rt=null;
  return function draw(camera,people,inside){
    u.uPoolBody.value=0;
    if(inside||camera.position.y<=pool.surfaceY||camera.position.distanceToSquared(centre)>78**2)return;
    if(!nearSurface(people.bodies,area))return;
    camera.updateMatrixWorld();
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!frustum.setFromProjectionMatrix(pv).intersectsBox(surface))return;
    inverse.copy(pv).invert();
    const side=light?416:824;
    const w=Math.round(side*Math.min(1,camera.aspect)),h=Math.round(side*Math.min(1,1/camera.aspect));
    if(!rt){
      rt=new THREE.WebGLRenderTarget(w,h,{depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType),depthBuffer:true});
      u.tPoolZ.value=rt.depthTexture;
      u.tPoolBody.value=rt.texture;
    }else rt.setSize(w,h);
    const current=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(saved);
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(rt);
    renderer.render(people.group,camera);
    renderer.setRenderTarget(current);
    renderer.setClearColor(saved,alpha);
    u.uPoolBody.value=1;
  };
}
