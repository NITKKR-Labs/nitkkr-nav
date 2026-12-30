import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3,Triangle,CatmullRomCurve3} from 'three';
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

test('The first limb of a spreading crown starts inside the trunk and encloses its upper rim',()=>{
  const girth=.41;
  const stem=new CatmullRomCurve3([new Vector3(0,-.26,0),new Vector3(0,2,0),new Vector3(0,4,0)]);
  const pts=[stem.getPoint(.96),new Vector3(.7,4.36,.23),new Vector3(2,4.58,.09),new Vector3(3,5,.41)];
  for(const [rows,sides] of [[10,9],[4,5]]){
    const p=[],n=[],uv=[],index=[];
    woodWriter(p,n,uv,index)({pts,leader:stem,r0:.6*girth,r1:.066*girth,sides},rows,2.73,{name:'shade',girth},true);
    assert.equal(index.length/3,2*rows*sides+sides-2);
    for(let i=0;i<sides;i++){
      const base=at(p,i),neck=at(p,sides+1+i);
      assert.ok(base.y<3.5&&Math.hypot(base.x,base.z)<.49*girth);
      assert.ok(Math.abs(neck.y-4)<1e-6);
      // Include the flat span between the vertices on the five-sided mesh.
      assert.ok(Math.hypot(neck.x,neck.z)*Math.cos(Math.PI/sides)>.38*girth);
    }
  }
});
