import {Vector3,Quaternion} from 'three';
import {cycleStem as stem,cycleAxle as axle,saddle} from './cycle-fit.js';

// The mesh turns around the tilted head tube, not world up. Use the
// identical swivel for the front rim, bars and the patch under the tyre.
const rim=.316;
export function cycleShadow(attrs){
  const swivel=new Quaternion(),p=new Vector3(),hub=new Vector3();
  const rise=new Vector3(),travel=new Vector3(),contact=new Vector3();
  let offset,transform,dx,dz,level,gx,gz,minX,minZ,maxX,maxZ;
  function set(slot,x,z){
    const array=attrs[1+(slot>>1)].array,i=offset+(slot&1)*2;
    array[i]=x;array[i+1]=z;
  }
  function include(x,z,rx=0,rz=0){
    minX=Math.min(minX,x-rx);maxX=Math.max(maxX,x+rx);
    minZ=Math.min(minZ,z-rz);maxZ=Math.max(maxZ,z+rz);
  }
  function project(slot,x,y,z,fork=false){
    p.set(x,y,z);
    if(fork)p.sub(axle).applyQuaternion(swivel).add(axle);
    p.applyMatrix4(transform);
    const gap=p.y-(level+p.x*gx+p.z*gz);
    const a=p.x+gap*dx,b=p.z+gap*dz;
    set(slot,a,b);include(a,b);
  }
  function tyre(front,spin,width,stamp,sun){
    const z=front?.622:-.453;
    hub.set(0,.34,z).applyMatrix4(transform);
    rise.set(0,rim,0);travel.set(0,0,rim);
    if(front){rise.applyQuaternion(swivel);travel.applyQuaternion(swivel);}
    rise.transformDirection(transform).multiplyScalar(width*rim);
    travel.transformDirection(transform).multiplyScalar(width*rim);
    // Bottom of a tilted hoop relative to the local receiving plane. The
    // handlebar can turn even while the rider is stopped.
    const up=rise.y-gx*rise.x-gz*rise.z;
    const along=travel.y-gx*travel.x-gz*travel.z;
    contact.copy(rise).multiplyScalar(up).addScaledVector(travel,along)
      .multiplyScalar(-1/Math.max(.0001,Math.hypot(up,along))).add(hub);
    stamp(contact.x,contact.z,.172*width,.441*width,Math.atan2(travel.x,travel.z),.834);
    if(!sun)return;
    const h=hub.y-(level+gx*hub.x+gz*hub.z);
    const x=hub.x+h*dx,y=hub.z+h*dz;
    const a=rise.x+up*dx,b=travel.x+along*dx,c=rise.z+up*dz,d=travel.z+along*dz;
    // Principal axes of this projected circle. The determinant gives the
    // short radius reliably even when it is only a fraction of one pixel.
    const xx=a*a+b*b,zz=c*c+d*d,twice=2*(a*c+b*d);
    const angle=.5*Math.atan2(twice,xx-zz);
    const major=Math.sqrt(.5*(xx+zz+Math.hypot(xx-zz,twice)));
    const minor=Math.abs(a*d-b*c)/Math.max(.0001,major);
    set(front,x,y);include(x,y,Math.sqrt(xx),Math.sqrt(zz));
    set(2+2*front,Math.cos(angle),Math.sin(angle));
    set(3+2*front,major,minor);
    set(14+front,(a*Math.cos(spin)+b*Math.sin(spin))*.91,(c*Math.cos(spin)+d*Math.sin(spin))*.91);
  }
  return (person,model,index,stamp,plane,sx,sz,power,lamp,grass)=>{
    const state=person.bike;
    const width=rise.setFromMatrixColumn(model,1).length();
    swivel.setFromAxisAngle(stem,state.steer??0);
    transform=model;
    gx=plane.dx;gz=plane.dz;level=plane.origin;dx=sx;dz=sz;
    minX=minZ=Infinity;maxX=maxZ=-Infinity;
    // Reserve the two wheel contacts first. The projected assembly fits
    // in the same eight vec4 attributes as one person's shadow.
    offset=(index+2)*4;
    const spin=state.wheel??person.wheel??0;
    tyre(0,spin,width,stamp,power);tyre(1,spin,width,stamp,power);
    if(!power)return;
    project(6,0,.818,-.118);
    project(7,0,.87,.49);
    project(8,-.307,1.112,.399,true);
    project(9,.307,1.112,.399,true);
    project(10,...saddle);
    project(11,0,.324,.022);
    const crank=state.crank??person.crank??0;
    const cy=.163*Math.cos(crank),cz=.163*Math.sin(crank);
    project(12,.115,.324+cy,.022+cz);
    project(13,-.115,.324-cy,.022-cz);
    const pad=.147;
    grass?.castCycle?.(minX-pad,minZ-pad,maxX+pad,maxZ+pad,width,attrs,offset);
    stamp((minX+maxX)*.5,(minZ+maxZ)*.5,maxX-minX+pad*2,maxZ-minZ+pad*2,0,.87*power,lamp?3.25:3,width,.011+.023*(1-power));
  };
}
