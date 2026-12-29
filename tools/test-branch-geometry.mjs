import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3,Triangle} from 'three';
import {woodWriter} from '../src/nature/branch-geometry.js';

const sample=(rows,sides)=>{
  const p=[],n=[],uv=[],index=[],girth=.41;
  const pts=[[0,-.26,0],[.025,.6,.021],[.087,2,.13],[.22,3.2,.16],[.351,4.33,.074]].map(x=>new Vector3(...x));
  woodWriter(p,n,uv,index)({pts,r0:girth,r1:.21,root:true,sides},rows,.32,{name:'shade',girth},true);
  return {p,n,uv,index};
};
const at=(array,i)=>new Vector3().fromArray(array,i*3);
test('Tree bark faces outward and wraps around a continuous rim at each detail level',()=>{
  for(const [rows,sides] of [[14,14],[6,7],[3,4]]){
    const {p,n,uv,index}=sample(rows,sides);
    const stride=sides+1;
    assert.equal(index.length,6*rows*sides);
    for(let i=0;i<index.length;i+=3){
      const [a,b,c]=index.slice(i,i+3);
      const face=new Triangle(at(p,a),at(p,b),at(p,c));
      assert(face.getArea()>.0001);
      const normal=at(n,a).add(at(n,b)).add(at(n,c)).normalize();
      assert(face.getNormal(new Vector3()).dot(normal)>.42);
    }
    for(let j=0;j<=rows;j++){
      const i=j*stride;
      assert(at(p,i).distanceTo(at(p,i+sides))<1e-6);
      assert(at(n,i).distanceTo(at(n,i+sides))<1e-6);
      assert.equal(uv[2*i],0);assert.equal(uv[2*(i+sides)],1);
      if(j)assert(uv[i*2+1]>uv[(i-stride)*2+1]);
    }
  }
});
