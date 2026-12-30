// Exterior crowns in room-local space. Buds are [x,y,z,radius,phase,stem] at
// branch tips. The room owns this mesh. The landscape owns the leaf map.
import * as THREE from 'three';
import { mulberry } from '../lib/noise.js';
import { foliageAtlas } from './foliage.js';
import { planGrowth } from './tree-growth.js';
import { treeColours } from './tree-calendar.js';

const vertex=/* glsl */ `
uniform vec4 uWind;
uniform vec4 uCanopyFlow;
uniform float uWet;
${treeColours}
in vec4 aBud;
in vec2 aHue;
in vec4 aFlush;
out vec2 vUv;
out vec3 vPosition;
flat out vec4 vBud;
flat out vec2 vHue;
flat out vec4 vCoat;
void main() {
  vec4 p=instanceMatrix*vec4(position,1.);
  float t=uCanopyFlow.z*(1.+aBud.w)+aHue.x*39.;
  float front=sin(dot(instanceMatrix[3].xz-uCanopyFlow.xy,vec2(.49,.36)));
  float reach=min(8.,uCanopyFlow.w)*(.63+.31*front);
  p.xz+=uWind.xy*reach*(.027+.015*sin(t+front)+.007*sin(2.7*t));
  p.y+=.011*reach*sin(1.73*t+.38*front);
  vUv=uv;
  vPosition=p.xyz;
  vBud=aBud;
  vHue=vec2(aHue.x,chlorophyll(aFlush,aHue.y));
  vCoat=leafColour(aFlush,aHue.y,aBud.w,vec3(0.));
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;

const fragment=/* glsl */ `
layout(location=0) out vec4 outC;
uniform sampler2D tCanopy;
uniform vec3 uSunDir,uSunColor,uSkyColor,uBounceColor;
uniform float uSnow,uWet,uRealism;
in vec2 vUv;
in vec3 vPosition;
flat in vec4 vBud;
flat in vec2 vHue;
flat in vec4 vCoat;
void main() {
  vec3 leaf=texture(tCanopy,(vUv+vec2(step(.47,vHue.y),.0))*.5).rgb;
  float cut=mix(.44,.17,smoothstep(9.,43.,distance(cameraPosition,vPosition)));
  if(leaf.g<cut) discard;
  float vein=leaf.r/max(.05,leaf.g);
  float fold=leaf.b/max(.05,leaf.g);
  vec3 N=normalize(vBud.xyz+vec3(.38*(vHue.x-.5),.66*(vein-.5),fold-.5));
  vec3 V=normalize(cameraPosition-vPosition);
  float lit=max(.0,dot(N,uSunDir)*.69+.22+.23*(fold-.5));
  float glow=pow(max(.0,dot(-V,uSunDir)),3.);
  float occlusion=.49+.51*vBud.w;
  vec3 pigment=mix(vec3(.021,.064,.021),vec3(.122,.207,.036),vHue.y*vHue.y);
  pigment=mix(vec3(.044,.226,.102),pigment,uRealism);
  pigment=mix(pigment,vCoat.rgb*(.56+.31*vein),vCoat.a);
  pigment*=mix(.38,1.52,vein)*(.74+.52*vHue.x)*(1.-.19*uWet);
  pigment=mix(pigment,vec3(.74,.81,.88),uSnow*smoothstep(.03,.73,N.y));
  vec3 sky=mix(uBounceColor*1.3,uSkyColor,.67+.28*N.y);
  vec3 light=sky*occlusion+uSunColor*(.64*lit*occlusion+glow*.47);
  outC=vec4(pigment*light,1.);
}
`;

export function createWindowCrowns(uniforms,buds) {
  const fallback=uniforms.tCanopy?null:foliageAtlas();
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    side:THREE.DoubleSide,
    uniforms:{...uniforms,tCanopy:uniforms.tCanopy??{value:fallback}},
  });
  const count=31;
  // These room-local stems stand in for the trees beyond the window.
  // All their boughs turn together. The low clipped beds stay green.
  const roots=new Map();
  for(const bud of buds)if(bud[5]&&!roots.has(bud[5]))roots.set(bud[5],roots.size);
  const trees=Array.from(roots.keys(),({x,z,h})=>[x,z,0,h/9,0]);
  const [plan]=planGrowth(trees,[{o:{name:'shade',crown:5,trunk:4,rise:5,clump:2}}]);
  const hedge=[125,9,132,156],flush=new Uint8Array(4*buds.length*count);
  const geometry=new THREE.PlaneGeometry();
  const mesh=new THREE.InstancedMesh(geometry,material,buds.length*count);
  const normals=[],hues=[],transform=new THREE.Object3D();
  const random=mulberry(96183);
  let i=0;
  for(const [x,y,z,r=1.7,phase=0,stem] of buds) {
    const dye=.17+.77*random();
    const start=stem?8*roots.get(stem)+4:0;
    const pigment=stem?plan.subarray(start,start+4):hedge;
    for(let j=0;j<count;j++) {
      const a=j*2.39996+phase;
      const up=1.-2*(j+.5)/count, ring=Math.sqrt(1-up*up);
      const dx=Math.cos(a)*ring,dz=Math.sin(a)*ring;
      const along=r*(.27+.58*random());
      transform.position.set(x+dx*along,y+.79*up*along,z+dz*along);
      transform.rotation.set(random()*Math.PI,random()*Math.PI,random()*Math.PI);
      const size=r*(1.02+.56*random());
      transform.scale.set(size,size,1);
      transform.updateMatrix();
      flush.set(pigment,i*4);
      mesh.setMatrixAt(i++,transform.matrix);
      normals.push(dx,up,dz,.5+.45*up);
      hues.push(random(),dye);
    }
  }
  geometry.setAttribute('aBud',new THREE.InstancedBufferAttribute(new Float32Array(normals),4));
  geometry.setAttribute('aHue',new THREE.InstancedBufferAttribute(new Float32Array(hues),2));
  geometry.setAttribute('aFlush',new THREE.InstancedBufferAttribute(flush,4,true));
  mesh.name='Trees beyond windows';
  mesh.addEventListener('dispose',()=>{material.dispose();fallback?.dispose()});
  return mesh;
}
