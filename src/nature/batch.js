// Merge the small static details of a landmark by material.
import * as THREE from 'three';
import { mulberry } from '../lib/noise.js';

export function batch(longitude=12,latitude=8) {
  const positions=[],normals=[],paint=[],indices=[],uv=[];
  const point=new THREE.Vector3(),normal=new THREE.Vector3();
  const mat=new THREE.Matrix4(),nmat=new THREE.Matrix3();
  const up=new THREE.Vector3(0,1,0);
  const rotation=new THREE.Quaternion();
  const ellipsoid=new THREE.SphereGeometry(1,longitude,latitude);
  const box=new THREE.BoxGeometry();
  const pole=new THREE.CylinderGeometry(1,1,1,8);
  function append(geometry,center,scale,rotate,pigment,part) {
    const offset=positions.length/3;
    mat.compose(center,rotate,scale);
    nmat.getNormalMatrix(mat);
    const {index,attributes}=geometry;
    for(let i=0;i<attributes.position.count;i++) {
      point.fromBufferAttribute(attributes.position,i).applyMatrix4(mat);
      normal.fromBufferAttribute(attributes.normal,i).applyNormalMatrix(nmat);
      positions.push(point.x,point.y,point.z);
      normals.push(normal.x,normal.y,normal.z);
      paint.push(...pigment,part);
      uv.push(attributes.uv?.getX(i)??0,attributes.uv?.getY(i)??0);
    }
    if(index) for(let i=0;i<index.count;i++) indices.push(offset+index.getX(i));
    else for(let i=0;i<attributes.position.count;i++) indices.push(offset+i);
  }
  function object(geometry,at,size,color,part=0,x=0,y=0,z=0) {
    append(geometry,new THREE.Vector3(...at),new THREE.Vector3(...size),
      rotation.setFromEuler(new THREE.Euler(x,y,z)),color,part);
  }
  function rod(a,b,r,color,part=0) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const direction=end.clone().sub(start);
    const length=direction.length();
    if(length<.0001) return;
    rotation.setFromUnitVectors(up,direction.normalize());
    append(pole,start.lerp(end,.5),new THREE.Vector3(r,length,r),rotation,color,part);
  }
  function finish() {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute('aPaint',new THREE.Float32BufferAttribute(paint,4));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    return geometry;
  }
  return {
    sphere:(...args)=>object(ellipsoid,...args),
    box:(...args)=>object(box,...args),
    object,rod,finish,
  };
}

// A central rib and two curved halves. The loose leaf on the ground
// uses the same outline with a shallower cross section.
export function leafMesh(twig) {
  const position=[],uv=[],index=[];
  const r=mulberry(71128);
  function point(x,y,z,u,v) {
    position.push(x,y,z);
    uv.push(u,v);
    return position.length/3-1;
  }
  function leaf(root,y,z,angle,length,width,tilt,droop) {
    const c=Math.cos(angle),s=Math.sin(angle);
    // Sweep the blade towards the tip of the shoot. Opposing leaflets
    // each catch the light a little differently, with the same 12 faces.
    const sweep=twig?width*(r()-.32)*-Math.sign(s):0;
    const twist=twig?r()*.98-.49:0;
    let prev;
    for(const t of [0,.27,.56,.816,1]) {
      const tip=t===0||t===1;
      const profile=Math.sin(Math.PI*t)**.79;
      const row=[];
      for(const side of tip?[0]:[-1,0,1]) {
        const q=twig?profile*(1.13-.295*t):profile;
        const along=t*length, off=side*width*q+sweep*t*t;
        const rise=t*tilt-t*t*droop+length*profile*(.041+.063*Math.abs(side))
          +side*twist*width*q*(.25+t);
        row.push(point(root+along*c-off*s,y+rise,z+along*s+off*c,t,side));
      }
      if(prev) {
        if(prev.length===1) index.push(prev[0],row[0],row[1],prev[0],row[1],row[2]);
        else if(tip) index.push(prev[0],row[0],prev[1],prev[1],row[0],prev[2]);
        else for(let i=0;i<2;i++) index.push(prev[i],row[i],row[i+1],prev[i],row[i+1],prev[i+1]);
      }
      prev=row;
    }
  }
  if(twig) {
    const y=t=>.093*t-.23*t*t;
    const z=t=>.058*Math.sin(3.14*t);
    let last;
    for(let k=0;k<=5;k++) {
      const t=k/5,w=.008-.004*t;
      const ring=[];
      for(let j=0;j<3;j++) {
        const angle=j*Math.PI*2/3;
        ring.push(point(t,y(t)+Math.cos(angle)*w,z(t)+Math.sin(angle)*w,-1,0));
      }
      if(k>0)for(let j=0;j<3;j++) {
        const u=(j+1)%3;
        index.push(last[j],last[u],ring[u],last[j],ring[u],ring[j]);
      }
      last=ring;
      if(k<5) for(const sign of [-1,1]) {
        const t=.104+.178*k+(sign>0?.046:0)+.037*(r()-.5);
        const a=sign*(1.32-.099*k+.31*(r()-.5));
        const length=.287+.102*r()-.014*k;
        leaf(t,y(t),z(t),a,length,length*(.166+.068*r()),.067+.086*r(),.064+.127*r());
      }
    }
    leaf(1,y(1),z(1),.08,.266,.049,.061,.126);
  } else leaf(0,.0,0,0,1,1,.049,.013);
  const g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  if(twig)g.computeVertexNormals();
  return g;
}
