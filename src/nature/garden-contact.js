import * as T from 'three';
import {plantWake} from './garden-motion.js';

// A soft patch of shade under the root, close enough to see the gap
// between clipped branches and the actual supporting pavement. The
// triangles are fixed at setup. One draw covers all nearby plantings.
export function rootShade(groups,surfaceAt,uniforms={}){
  const points=[],coords=[],indices=[];
  const active=new Set();
  const key=(x,z)=>Math.floor(x/16)+1024*Math.floor(z/16);
  const pos=new T.Vector3(),direction=new T.Vector3();
  function patch(obj,[x,y,z,cos,sin,width,depth]){
    pos.set(x,y,z).applyMatrix4(obj.matrixWorld);
    direction.set(cos,0,-sin).transformDirection(obj.matrixWorld);
    const across=width>=depth;
    const dx=across?direction.x:-direction.z,dz=across?direction.z:direction.x;
    const ground=surfaceAt(pos.x,pos.z)??0;
    if(Math.abs(ground-pos.y)>.266)return;
    const r=.5*Math.min(width,depth),length=Math.max(width,depth)*.5-r;
    const coverage=.154+r*1.263;
    const reach=13+coverage;
    const spanX=Math.abs(dx)*length+reach,spanZ=Math.abs(dz)*length+reach;
    for(let i=Math.floor((pos.x-spanX)/16);i<=Math.floor((pos.x+spanX)/16);i++)
      for(let j=Math.floor((pos.z-spanZ)/16);j<=Math.floor((pos.z+spanZ)/16);j++)active.add(i+1024*j);
    const at=points.length/3;
    for(const [u,v] of [[1,1],[1,-1],[-1,-1],[-1,1]]){
      const a=u*(length+coverage),b=v*coverage;
      points.push(pos.x+dx*a-dz*b,ground+.004,pos.z+dz*a+dx*b);
      coords.push(a,b,length,coverage);
    }
    indices.push(at,at+1,at+2,at,at+2,at+3);
  }
  for(const group of groups)group.traverse(obj=>{
    for(const plant of obj.userData?.plantRoots??[])patch(obj,plant);
  });
  if(!indices.length)return;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('aRoot',new T.Float32BufferAttribute(coords,4));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms,
    glslVersion:T.GLSL3,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-6.15,polygonOffsetUnits:-22,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      in vec4 aRoot;
      out vec4 vRoot;
      out vec3 vPosition;
      void main(){
        vRoot=aRoot;
        vPosition=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      ${uniforms.tBrushPatch?plantWake:''}
      in vec4 vRoot;
      in vec3 vPosition;
      layout(location=0) out vec4 outC;
      void main(){
        vec2 d=vec2(max(0.,abs(vRoot.x)-vRoot.z),vRoot.y);
        float amount=1.-smoothstep(.113,1.,length(d)/vRoot.w);
        amount*=1.-smoothstep(7.,13.,distance(cameraPosition,vPosition));
        ${uniforms.tBrushPatch?'amount*=1.-.64*stemPressure(vPosition+vec3(0.,.35,0.)).z;':''}
        outC=vec4(.007,.013,.024,.417*amount);
      }
    `
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Garden ground shade';
  return {mesh,near:(x,z)=>active.has(key(x,z))};
}
