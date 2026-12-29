// Fit an off-axis mirror to the part of the water in the camera. Work in
// homogeneous coordinates until every edge has passed the near plane. At
// swimming height all four corners can lie outside the screen.
import * as THREE from 'three';

export function waterFrame() {
  const points=()=>Array.from({length:12},()=>new THREE.Vector4());
  const a=points(),b=points(),pv=new THREE.Matrix4();
  const look=new THREE.Vector3(),plane=new THREE.Plane();
  const clip=new THREE.Vector4(),corner=new THREE.Vector4();
  const eye=new THREE.PerspectiveCamera();
  const projection=new THREE.Matrix4(),frustum=new THREE.Frustum();
  const extent=new THREE.Vector2(),offset=new THREE.Vector2();
  const previous=new THREE.Matrix4(),test=new THREE.Vector4();
  const lastDirection=new THREE.Vector3();
  let polygon,countVisible;

  function visible(camera,outline){
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    let from=a,to=b,count=outline.length;
    for(let i=0;i<count;i++) from[i].copy(outline[i]).applyMatrix4(pv);
    for(let face=0;face<6;face++){
      const axis=face>>1,sign=face%2?1:-1;
      let n=0;
      let p=from[count-1],d=p.w+sign*p.getComponent(axis);
      for(let i=0;i<count;i++){
        const q=from[i],e=q.w+sign*q.getComponent(axis);
        if((d<0)!==(e<0)) to[n++].lerpVectors(p,q,d/(d-e));
        if(e>=0) to[n++].copy(q);
        p=q;d=e;
      }
      if(n<3)return false;
      const swap=from;from=to;to=swap;count=n;
    }
    let left=1,bottom=1,right=-1,top=-1;
    for(let i=0;i<count;i++){
      const p=from[i],x=-p.x/p.w,y=p.y/p.w;
      left=Math.min(left,x);right=Math.max(right,x);
      bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    if(right-left<.005||top-bottom<.005)return false;
    // A turn sweeps more pixels on a narrow lens. Give the next two
    // frames space for the pan, then recover fine detail when stationary.
    look.setFromMatrixColumn(camera.matrixWorld,2);
    const pan=Math.min(.058,2.9*look.distanceTo(lastDirection));
    lastDirection.copy(look);
    const focal=camera.projectionMatrix.elements[0];
    const guard=THREE.MathUtils.clamp(.075+pan*(focal+1/focal),.125,.34);
    extent.set(.5*(right-left)+guard,.5*(top-bottom)+.115);
    offset.set(.5*(right+left),.5*(top+bottom));
    polygon=from;
    countVisible=count;
    return true;
  }

  // A small yaw on a narrow portrait lens can uncover water beyond the
  // last image. Test the clipped polygon against the saved projection
  // instead of assuming one angular threshold fits every field of view.
  function covered(){
    previous.copy(pv).invert().premultiply(projection);
    for(let i=0;i<countVisible;i++){
      test.copy(polygon[i]).applyMatrix4(previous);
      if(Math.max(Math.abs(test.x),Math.abs(test.y))>.931*test.w)return false;
    }
    return true;
  }

  function reflect(camera,level){
    eye.position.setFromMatrixPosition(camera.matrixWorld);
    eye.position.y=2*level-eye.position.y;
    eye.up.setFromMatrixColumn(camera.matrixWorld,1);
    eye.up.y*=-1;
    camera.getWorldDirection(look);
    look.y*=-1;
    eye.lookAt(look.add(eye.position));
    eye.updateMatrixWorld();
    // Reflecting forward and up reverses the camera's horizontal basis.
    // Negate film offset and skew too, then crop to the visible footprint.
    const m=eye.projectionMatrix.copy(camera.projectionMatrix).elements;
    m[0]/=extent.x;m[4]/=-extent.x;m[8]=(offset.x-m[8])/extent.x;
    m[1]/=-extent.y;m[5]/=extent.y;m[9]=(offset.y+m[9])/extent.y;
    // The water is the virtual near plane. Fragments below it, including
    // lane rope undersides and submerged feet, must never cover the bank.
    plane.normal.set(0,1,0);
    plane.constant=-level;
    plane.applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1)
      .applyMatrix4(eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert());
    clip.multiplyScalar(2/Math.max(clip.dot(corner),1e-6));
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
  }
  return {visible,covered,reflect,eye,extent,projection,frustum};
}

// A tilted normal changes a world ray, not an arbitrary pair of screen
// coordinates. Project its difference from the flat-water ray using the
// *last rendered* mirror. The crop and any lens shift cancel in the
// quotient. Normalised coordinates refer to the active viewport only.
export const rippleProjection=/* glsl */ `
uniform vec4 uReflectionSpan;
// Ribbons of light are tied to a crest in metres. Fade the fine ones
// once they are less than a pixel wide. The mirror itself stays planar.
vec2 inkRipples(vec2 p,vec2 drift,float size,float footprint){
  vec2 bent=vec2(p.y,-p.x)*size+drift;
  float broad=texture(tStrokes,bent*vec2(.156,.38)).g-.5;
  vec2 trail=vec2(.974*bent.x+.227*bent.y,.974*bent.y-.227*bent.x);
  float fine=texture(tStrokes,trail*vec2(.46,1.13)+.397).g-.5;
  float glint=smoothstep(.16,.29,fine+.27*broad);
  float fade=1.-smoothstep(.012,.105,footprint*size);
  return vec2(broad*.78+.48*fine,glint*fade);
}
vec3 rippleUV(vec4 clip,mat4 vp,vec3 toEye,vec3 ray,float strength){
  float range=length(toEye);
  vec3 flatRay=(toEye/max(.001,range))*vec3(-1.,1.,-1.);
  vec2 ndc=clip.xy/max(.001,clip.w);
  vec4 shift=vp*vec4((ray-flatRay)*range*strength,0.);
  vec2 uv=ndc*.5+.5+.5*(shift.xy-ndc*shift.w)/max(.001,clip.w+shift.w);
  vec2 bound=min(uv,1.-uv);
  float valid=smoothstep(.002,.035,min(bound.x,bound.y))*step(.001,clip.w);
  vec2 span=uReflectionSpan.xy,inset=uReflectionSpan.zw;
  return vec3(clamp(uv*span,inset,span-inset),valid);
}
`;

// Mild changes in sprint FOV are already handled by world reprojection.
// Only tolerate small focal/shift changes, never a viewport or clip change.
// The actual water polygon must also fit inside the previous coverage.
export function closeLens(before,after){
  const a=before.elements,b=after.elements;
  return Math.abs(a[5]-b[5])<.048&&Math.abs(a[0]-b[0])<.074&&
    Math.abs(a[0]*b[5]-a[5]*b[0])<.00006&&Math.abs(a[8]-b[8])<.011&&
    Math.abs(a[9]-b[9])<.011&&a[10]===b[10]&&a[14]===b[14];
}
