import * as T from 'three';
import {COMMON} from '../lib/glsl.js';
import {batFrame} from './cricket.js';

// The local origin is the centre of the two palms, +Y runs up to the
// knob and local z=0 is the hitting surface. Carve the back of the willow
// around a raised spine. The cloth, rubber and wood share one draw call.
export function willow(){
  const p=[],c=[],idx=[];
  const add=(x,y,z,tone)=>{
    const index=p.length/3;
    p.push(x,y,z);c.push(...tone);
    return index;
  };
  function quad(a,b,d,e,tone){
    const i=add(...a,tone);
    add(...b,tone);add(...d,tone);add(...e,tone);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  const wood=[.758,.511,.277],edge=[.624,.381,.182],cap=[.038,.047,.063];
  const sand=[.86,.749,.527],teal=[.012,.169,.166],gold=[.832,.224,.042],ivory=[.814,.822,.753];
  const sections=[
    [-.714,.038,.031],[-.711,.048,.033],[-.701,.052,.034],[-.676,.054,.037],
    [-.537,.054,.054],[-.379,.054,.052],[-.229,.051,.043],[-.191,.048,.037],
    [-.172,.041,.033],[-.147,.023,.029],[-.14,.017,.026],
  ].map(([y,w,h])=>[
    [-w*.92,y,0],[w*.92,y,0],[w,y,-.005],[w*.996,y,-h*.46],[w*.862,y,-h*.63],
    [w*.206,y,-h],[0,y,-h*1.04],[-w*.206,y,-h],[-w*.862,y,-h*.63],
    [-w*.996,y,-h*.46],[-w,y,-.005],
  ]);
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      quad(a[j],a[k],b[k],b[j],i<=2?cap:j===0?wood:(j===2||j===9)?edge:wood);
    }
  }
  // Toe guard, edge tape and the front and back of the splice.
  for(const end of [sections[0],sections.at(-1)]){
    const i=p.length/3;
    for(const vertex of end)add(...vertex,cap);
    for(let j=1;j<end.length-1;j++)idx.push(i,i+j,i+j+1);
  }
  function stripe(x,r,y,h,s,z,tone){
    quad([x-r,y-s,z],[x+r,y+s,z],[x+r,y+s+h,z],[x-r,y-s+h,z],tone);
  }
  stripe(0,.047,-.326,.088,.024,.0006,teal);
  stripe(0,.047,-.345,.013,.024,.0006,gold);
  stripe(0,.047,-.355,.004,.024,.0006,cap);
  stripe(0,.046,-.229,.005,.024,.0006,teal);
  for(const x of [-.022,0,.022])stripe(x,.007,-.291+x*.5,.026,.015,.0012,sand);
  for(let i=3;i<8;i++){
    // Split each decal along the spine so it hugs the back.
    const a=sections[i],b=sections[i+1];
    for(const j of [4,5,6,7]){
      const overlay=([x,y,z])=>[x,y,z-.0006];
      if(i>=5)quad(...[a[j+1],a[j],b[j],b[j+1]].map(overlay),i===5?teal:i===6?gold:cap);
    }
  }
  const shape=(g,x,y,z,rx,ry,rz,tone)=>{
    const {position}=g.attributes,base=p.length/3;
    for(let i=0;i<position.count;i++)add(x+rx*position.getX(i),y+ry*position.getY(i),z+rz*position.getZ(i),tone);
    for(const j of g.index.array)idx.push(base+j);
  };
  const cylinder=new T.CylinderGeometry(1,1,1,12);
  const ring=(r,y,h,tone)=>shape(cylinder,0,y,-.012,r,h,r,tone);
  ring(.0163,.01,.312,cap);
  ring(.0185,-.135,.022,teal);ring(.0186,-.122,.004,gold);
  ring(.019,.162,.012,teal);ring(.0195,.17,.004,gold);
  for(let i=0;i<5;i++)ring(.0171,.109+i*.011,.002,teal);
  const sphere=new T.SphereGeometry(1,10,6);
  for(const side of [-1,1]){
    const y=side*.053;
    // Quilted finger guards, knuckle rolls and a contrasting thumb pad.
    shape(sphere,0,y,-.012,.049,.052,.047,[.527,.582,.611]);
    for(let j=0;j<4;j++){
      const at=y+.022*(j-1.5);
      shape(sphere,side*.01,at,.015,.037,.012,.017,ivory);
      shape(sphere,-side*.029,at,.002,.018,.012,.024,ivory);
      shape(sphere,side*.012,at,-.044,.034,.011,.017,ivory);
    }
    shape(sphere,side*.031,y-.019,-.012,.018,.039,.032,teal);
    shape(sphere,side*.038,y-.018,-.008,.015,.034,.026,ivory);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('aPigment',new T.Float32BufferAttribute(c,3));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  return geometry;
}
const vs=/*glsl*/`
in vec3 aPigment;
out vec3 vPoint,vNormal,vTint,vLocal;
void main(){
  mat4 pose=modelMatrix*instanceMatrix;
  vPoint=(pose*vec4(position,1.)).xyz;
  vNormal=mat3(pose)*normal;
  vTint=aPigment;
  vLocal=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPoint,1.);
}
`;
const fs=/*glsl*/`
${COMMON}
in vec3 vPoint,vNormal,vTint,vLocal;
layout(location=0) out vec4 outC;
void main(){
  vec3 N=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  vec3 paint=vTint;
  if(vTint.r<0.){
    vec3 q=normalize(vLocal);
    float seam=abs(q.x);
    float stitch=smoothstep(.018,.036,seam)*(1.-smoothstep(.079,.107,seam));
    float loops=smoothstep(-.43,.32,cos(atan(q.y,q.z)*43.+q.x*9.));
    paint=mix(vec3(.833,.821,.731),vec3(.475,.012,.026),
      clamp((1.-smoothstep(.028,.053,seam))+stitch*loops,0.,1.));
  }else if(vLocal.y<-.142 && vTint.r>.57 && vTint.g>.33 && vTint.b<.4){
    float s=(vLocal.x+.001*sin(vLocal.y*14.1)+vLocal.z*.083)*98.;
    float grain=.62*sin(s*6.28)+.32*sin(s*13.56)+.22*sin(s*3.31);
    paint*=1.+.092*grain*(1.-smoothstep(.19,1.,fwidth(s)));
  }
  float open=openAt(vPoint.xz)*(1.-builtShade(vPoint.xz));
  float sun=max(0.,dot(N,uSunDir)*.85+.15);
  vec3 lit=mix(uBounceColor,uSkyColor,.61+.39*N.y)+uSunColor*open*sun*.587;
  lit+=lampsAt(vPoint.xz,vPoint.y,N)+vec3(.047+.035*uNight);
  vec3 V=normalize(cameraPosition-vPoint);
  float gloss=pow(max(0.,dot(N,normalize(uSunDir+V))),24.);
  vec3 col=paint*lit+open*uSunColor*gloss*.034;
  outC=vec4(applyFog(col,vPoint),0.39);
}
`;

export function cricketGear(parent,field,capacity,ball=false){
  const material=new T.ShaderMaterial({name:ball?'Bowling grip':'Willow and gloves',vertexShader:vs,fragmentShader:fs,
    uniforms:field.uniforms,glslVersion:T.GLSL3,side:T.DoubleSide});
  const geometry=ball?new T.SphereGeometry(.0361,24,16):willow();
  if(ball)geometry.setAttribute('aPigment',new T.Float32BufferAttribute(
    new Float32Array(geometry.attributes.position.count*3).fill(-1),3));
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.frustumCulled=false;mesh.name=material.name;mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
  const x=new T.Vector3(),y=x.clone(),z=x.clone(),matrix=new T.Matrix4();
  function push(actor,workout){
    if(ball){
      matrix.makeRotationZ(.39).setPosition(workout).premultiply(actor);
      mesh.setMatrixAt(mesh.count++,matrix);
      return;
    }
    const f=batFrame(workout.phase,workout.aim);
    y.set(-f.dx,-f.dy,-f.dz);
    x.set(1,0,0).addScaledVector(y,-y.x).normalize().applyAxisAngle(y,f.roll);
    z.crossVectors(x,y);
    matrix.makeBasis(x,y,z).setPosition(f.gripX,f.gripY,f.gripZ).premultiply(actor);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  function flush(){
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,push,flush};
}
