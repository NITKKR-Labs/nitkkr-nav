import * as T from 'three';
import {figureAsset} from './figure-asset.mjs';
import {createMotion} from '../src/social/motion.js';

const man=await figureAsset();
const rig=createMotion(man);
const joints=man.skeleton.boneInverses.map(m=>new T.Vector3().setFromMatrixPosition(m.clone().invert()));

function anchor(data,joint,row=0){
  const i=rig.index[joint];
  return joints[i].clone().applyMatrix4(new T.Matrix4().fromArray(data,rig.rowSize*row+16*i));
}

export {rig,man,joints,anchor};

// CPU equivalent of the four-weight skinning in the student vertex shader.
// Triangles reference mutable points so the same selected surface can be
// checked against a ball or the ground at every pose without rebuilding it.
export function surfaceProbe(geometry,accept) {
  const {position,aPart,aJoints,aWeights}=geometry.attributes;
  const vertices=[],points=[],triangles=[];
  for(let i=0;i<position.count;i++){
    if(!accept(aPart.getX(i),position.getX(i),position.getY(i)))continue;
    vertices.push(i);
    points[i]=new T.Vector3();
  }
  for(let k=0;k<geometry.index.count;k+=3){
    const a=points[geometry.index.getX(k)],b=points[geometry.index.getX(k+1)],c=points[geometry.index.getX(k+2)];
    if(a&&b&&c)triangles.push(new T.Triangle(a,b,c));
  }
  const m=new T.Matrix4(),v=new T.Vector3();
  function pose(data,row=0,scale=1,width=1){
    for(const i of vertices){
      const p=points[i].setScalar(0);
      for(let j=0;j<4;j++){
        const weight=aWeights.getComponent(i,j);
        if(!weight)continue;
        m.fromArray(data,row*rig.rowSize+16*aJoints.getComponent(i,j));
        p.addScaledVector(v.fromBufferAttribute(position,i).applyMatrix4(m),weight);
      }
      p.multiplyScalar(scale);
      p.x*=width;
    }
  }
  return {vertices,points,triangles,pose};
}
