import { Matrix4, Vector3 } from 'three';
import { point, side, vector, clamp } from './math.js';

// Three rows in the GPU palette. The affine map for a bone takes its
// reference segment to the current one, preserving both cross-section
// lengths. The local axes avoid roll when a raised limb passes vertical.
export const MAX_BONES=36;
const p0=new Vector3(),p1=new Vector3(),p2=new Vector3();
function axes(matrix,a,b,hint=side){
  p0.copy(point(b)).sub(point(a));
  const length=p0.length();
  p0.multiplyScalar(1/Math.max(length,1e-6));
  p1.crossVectors(hint,p0);
  if(p1.lengthSq()<.002)p1.set(-p0.y,p0.x,0);
  p1.normalize();
  p2.crossVectors(p0,p1);
  matrix.makeBasis(p0.multiplyScalar(length),p1,p2);
  return matrix.setPosition(point(a));
}
export function rig(){
  const inv=[],m=[],scratch=new Matrix4();
  return {
    inv,m,
    bind(id,a,b,axis){
      inv[id]=axes(new Matrix4(),a,b,axis).invert();
      m[id]=new Matrix4();
    },
    bone(id,a,b,axis){
      return m[id].multiplyMatrices(axes(scratch,a,b,axis),inv[id]);
    },
    write(data,row){
      let offset=row*12*MAX_BONES;
      for(let i=0;i<m.length;i++,offset+=12){
        const bone=m[i];
        if(!bone)continue;
        const e=bone.elements;
        for(let j=0;j<3;j++){
          const k=offset+4*j;
          data[k]=e[j];data[k+1]=e[j+4];data[k+2]=e[j+8];data[k+3]=e[j+12];
        }
      }
    },
  };
}
// Bend a knee in the local sagittal plane. Lateral separation is
// interpolated between the girdle and the foot. The two bone lengths are
// conserved unless the solver reaches an almost straight leg.
export function hinge(from,to,upper,lower,sign,out=vector()){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  const d=Math.max(.0001,Math.hypot(dx,dy,dz));
  const a=clamp((d*d+upper*upper-lower*lower)/(2*d),.006,d-.006);
  const b=Math.sqrt(Math.max(0,upper*upper-a*a))*sign/Math.max(.0001,Math.hypot(dx,dy));
  return out.set(from.x+dx*a/d-dy*b,from.y+dy*a/d+dx*b,from.z+dz*a/d);
}
