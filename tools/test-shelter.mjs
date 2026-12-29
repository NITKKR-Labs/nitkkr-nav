import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Float32BufferAttribute,Mesh,Group} from 'three';
import {shelterFaces,bakeShelter} from '../src/campus/shelter-bake.js';
import {obstructionAt,pageIndex,header} from '../src/lib/shelter-grid.js';
import {wetContact} from '../src/experience/shoe-transfer.js';

// Read a page the way the material does, in integer texels. The one
// pixel gutter on each side should exactly agree with its neighbour.
function sample(atlas,x,z,offsetX=0,offsetZ=0) {
  const {data,width}=atlas;
  const u=Math.floor(x/16)+offsetX,v=Math.floor(z/16)+offsetZ;
  const key=pageIndex(u,v,width);
  if(data[key]===0)return [0,0,0,0];
  const ax=(data[key]-1)*18+1+(x-u*16);
  const az=data[key+1]*18+header+1+(z-v*16);
  const start=(ax+az*width)*4;
  return Array.from(data.subarray(start,start+4));
}
const wall=[32,13,32,30,32,30,-4,.85,.21,.06];
const awning=[9,6,24,6,24,22,3,.7,.7,.78,9,6,24,22,9,22,3,.7,.7,.78];

test('packed rows share lighting with the feet across a page corner',()=>{
  const roof=awning.map((v,i)=>i%10<6?v+112:v);
  const map=bakeShelter(roof,192);
  const field={uniforms:{tShelter:{value:{image:map}},uExtentMin:{value:{x:-64,y:-64}}}};
  const shoe={kind:'foot',personal:true,surface:'stone',x:64,z:64};
  assert.equal(wetContact(field,shoe,{rain:1,wet:1}),'stone');
  assert.equal(wetContact(field,{...shoe,z:42},{rain:1,wet:1}),'wet');
  for(const x of [127,128,135])for(const z of [127,128,133]){
    const sum=sample(map,x,z)[3]+sample(map,x+1,z)[3]+sample(map,x,z+1)[3]+sample(map,x+1,z+1)[3];
    assert.equal(obstructionAt(map,x+1,z+1),sum/(255*4));
  }
  const unique=new Set();
  for(let j=0;j<128;j++)for(let i=0;i<128;i++)unique.add(pageIndex(i,j,map.width));
  assert.equal(unique.size,128*128);
  assert.ok(Math.max(...unique)<4*map.width*header);
  assert.equal(obstructionAt(map,-1,128),0);
});

test('a low roof occludes more ambient light than a high one, fading at the threshold',()=>{
  const low=bakeShelter(awning,64);
  const raised=awning.slice();
  raised[6]=raised[16]=8;
  const high=bakeShelter(raised,64);
  const shade=(a,x)=>sample(a,x,14)[3];
  assert.ok(shade(low,16)>shade(high,16));
  assert.ok(shade(low,16)>shade(low,23));
  assert.ok(shade(low,23)>shade(low,24));
  assert.ok(shade(low,24)>shade(low,27));
  assert.equal(shade(low,31),0);
  assert.equal(shade(low,45),0);
});
test('a terracotta wall returns redder light into the adjacent space',()=>{
  const a=bakeShelter(wall,64);
  const [r,g,b,dark]=sample(a,31,16);
  assert.ok(r>g&&g>b&&b>0);
  assert.ok(dark>0&&dark<sample(a,32,16)[3]);
  assert.ok(sample(a,31,16)[0]>sample(a,28,16)[0]);
  assert.deepEqual(sample(a,5,16),[0,0,0,0]);
});
test('the packed atlas has matching seams across a roof and a wall',()=>{
  const a=bakeShelter([...wall,...awning],64);
  for(let i=1;i<39;i++){
    assert.deepEqual(sample(a,32,i),sample(a,32,i,-1));
    assert.deepEqual(sample(a,31,i),sample(a,31,i,1));
    assert.deepEqual(sample(a,i,16),sample(a,i,16,0,-1));
    assert.deepEqual(sample(a,i,15),sample(a,i,15,0,1));
  }
});
test('bake follows transformed geometry, ignoring ground and tiny components',()=>{
  const lamp=new Group();
  lamp.position.set(17,0,15);
  lamp.rotation.y=.25;
  const box=(w,h,d,y)=>{
    const g=new BoxGeometry(w,h,d),n=g.attributes.position.count;
    g.setAttribute('aPaint',new Float32BufferAttribute(new Float32Array(n*3).fill(.3),3));
    const m=new Mesh(g);m.position.y=y;lamp.add(m);
  };
  box(9,.2,7,3);
  box(50,.06,40,.03);
  box(.08,.07,.07,2);
  const f=shelterFaces([lamp],-2,-5);
  assert.equal(f.length,40);
  const a=bakeShelter(f,64);
  assert.ok(sample(a,19,20)[3]>129);
  assert.equal(sample(a,7,7)[3],0);
  assert.ok(a.count<=6);
  assert.deepEqual(bakeShelter(f,64).data,a.data);
});
