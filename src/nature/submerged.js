// Pool refraction uses a separate, small colour and depth pass containing
// the people already selected for this view. There is no extra animation
// update. From anywhere else on campus the pass is dormant.
import * as THREE from 'three';
import {COURTS} from '../campus/architecture/sports-layout.js';
const pool=COURTS.swimming;
export function submergedView({field,renderer,phone,quality}){
  const inverse=new THREE.Matrix4(),pv=new THREE.Matrix4();
  const frustum=new THREE.Frustum(),sphere=new THREE.Sphere(new THREE.Vector3(pool.x,0,pool.z),29.1);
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
    if(inside||camera.position.y<=pool.surfaceY||camera.position.distanceToSquared(sphere.center)>78**2)return;
    camera.updateMatrixWorld();
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!frustum.setFromProjectionMatrix(pv).intersectsSphere(sphere))return;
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
    renderer.render(people,camera);
    renderer.setRenderTarget(current);
    renderer.setClearColor(saved,alpha);
    u.uPoolBody.value=1;
  };
}
