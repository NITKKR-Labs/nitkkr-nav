// Projected reflections only use the sky, neighbouring trees, lamp heads
// and waterfowl. The campus, physics, weather and shadow passes run once.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { COURTS, fieldPoint } from '../campus/architecture/sports-layout.js';
import { MAP } from '../campus/map.js';

const lake = MAP.water.find(w=>w.id==='way/258375013');
export const mainLake = lake?.polygon;
export const waterY = .075;

// Local metres from the lake's north corner along the two surveyed banks.
export function onLake(u,v) {
  const [a,b,,d]=mainLake;
  const width=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const length=Math.hypot(d[0]-a[0],d[1]-a[1]);
  return [
    a[0]+u*(b[0]-a[0])/width+v*(d[0]-a[0])/length,
    a[1]+u*(b[1]-a[1])/width+v*(d[1]-a[1])/length,
  ];
}

const vertex = /* glsl */ `
in float aLake;
uniform mat4 uReflection;
out vec3 vWorld;
out vec4 vRef;
flat out float vLake;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  vWorld=p.xyz;
  vRef=uReflection*p;
  vLake=aLake;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;

const fragment = /* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
uniform sampler2D tReflection;
uniform vec4 uFlock[5]; // centre xz and forward xz in world space
uniform vec3 uSodium[4];
uniform float uReflect;
in vec3 vWorld;
in vec4 vRef;
flat in float vLake;

vec2 rain(vec2 p) {
  vec2 cell=floor(p);
  vec4 seed=hash42(cell);
  vec2 d=fract(p)-.5-(seed.rg-.5)*.42;
  float phase=fract(uTime*(.9+seed.b*.64)+seed.a);
  float r=length(d);
  float wave=sin((r-phase*.37)*72.);
  float ring=(1.-smoothstep(.04,.11,abs(r-phase*.37)))*(1.-phase);
  return d/max(r,.001)*ring*wave;
}
void main() {
  vec2 p=vWorld.xz;
  vec3 eye=cameraPosition-vWorld;
  float distanceToEye=length(eye);
  vec3 view=eye/max(.001,distanceToEye);
  float nearby=1.-smoothstep(25.,94.,distanceToEye);
  vec2 wind=uWindScroll;
  vec3 wave=texture(tNoise,p/13.7-wind*.006).rgb;
  vec3 wake=texture(tNoise,p.yx/4.8-wind.yx*.012).rgb;
  vec2 small=texture(tNoise,(p+wind*.041)*.73+wave.zy*.025).rg;
  vec2 slope=(wave.xy-.5)*.09+(wake.yz-.5)*.073+(small-.5)*.11*nearby;
  slope+=vec2(.008,.004)*sin(dot(p,vec2(4.,-8.))+uTime*2.+wake.x*2.);
  slope*=.53+.057*min(uWind.z,8.)+.6*uWet;
  if(uWet>.03 && uCloudiness>.52 && nearby>.01) slope+=uWet*nearby*(rain(p*2.1)+rain(p*1.17+41.02))*.08;
  float foam=0.;
  float contact=1.;
  if(vLake>.5 && nearby>.01) {
    // Bow wave, diverging wake and intermittent rings in the propulsive stroke.
    for(int i=0;i<5;i++) {
      vec2 delta=p-uFlock[i].xy;
      float d=length(delta);
      if(d>3.6) continue;
      vec2 front=uFlock[i].zw;
      vec2 side=vec2(-front.y,front.x);
      float trail=-dot(delta,front);
      float x=dot(delta,side);
      float s=abs(x)-.34*trail-.16;
      float stem=exp(-s*s*44.)*smoothstep(-.13,.35,trail)*(1.-smoothstep(.24,3.5,trail));
      float circle=sin(d*26.-uTime*3.68)*exp(-d*3.);
      slope+=side*sign(x)*stem*sin(s*45.)*.066+delta/max(d,.01)*circle*.061;
      foam+=stem*max(0.,cos(s*45.))*.21;
      contact*=smoothstep(.06,.29,length(vec2(trail*.74,x)));
    }
  }
  if(vLake<-.5) {
    float r=distance(p,vec2(123.5,6.5));
    slope+=normalize(p-vec2(123.5,6.5)+.0001)*sin(14.*r-uTime*7.)*.021;
  }
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  vec3 ray=reflect(-view,N);
  float sun=groundSun(p);
  vec3 sky=mix(uFogColor,uSkyColor*1.46,smoothstep(.02,.87,ray.y));
  float facing=max(.0,dot(view,N));
  float fresnel=.064+.76*pow(1.-facing,3.85);
  vec3 mirror=sky;
  if(vLake>.5 && uReflect>.01 && vRef.w>.0) {
    vec2 projected=vRef.xy/vRef.w*.5+.5;
    projected+=vec2(.32,.65)*slope;
    vec2 bound=min(projected,1.-projected);
    float valid=smoothstep(.0,.055,min(bound.x,bound.y));
    mirror=mix(sky,texture(tReflection,projected).rgb,valid*uReflect);
  }
  vec3 algae=mix(vec3(.029,.096,.056),vec3(.145,.254,.055),.22+.56*wave.z);
  if(vLake<-.5) algae=vec3(.052,.218,.231);
  vec3 water=algae*(uSkyColor*.6+uSunColor*(.17+.45*sun));
  vec3 painted=mix(vec3(.04,.14,.118),vec3(.098,.234,.175),smoothstep(.4,.6,wave.x));
  water=mix(painted*meadowLight(sun),water,uRealism);
  // Very shallow views look through the humid belt above the far bank.
  float angle=smoothstep(.035,.21,ray.y);
  vec3 reeds=water*vec3(.49,.64,.51);
  float air=(1.-angle)*.6*smoothstep(.2,.54,mirror.b);
  if(vLake>.5) mirror=mix(mirror,reeds,air*(1.-uNight));
  vec3 color=mix(water,mirror*vec3(.88,.98,.89),fresnel);
  float glint=max(.0,dot(uSunDir,ray));
  color+=sun*uSunColor*(pow(glint,100.)*.18+pow(glint,3400.)*2.);
  color+=foam*(uSkyColor+uSunColor*sun*.18);
  if(vLake>.5 && uNight>.002) {
    vec3 lit=vec3(0.);
    for(int i=0;i<4;i++) {
      vec3 street=uSodium[i]-vWorld;
      float b=max(.0,dot(normalize(street),ray));
      float trail=pow(max(.0,dot(normalize(street.xz),normalize(ray.xz+1e-6))),540.);
      float g=1./(1.+.002*dot(street,street));
      lit+=vec3(1.,.49,.102)*(pow(b,2750.)*1.9+trail*g*.48+g*g*.053);
    }
    color+=lit*lampsOn()/max(.08,uEye);
  }
  color+=(.1+.55*fresnel)*lampsAt(p,.0);
  color*=.32+.68*contact;
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

function basinMesh(material) {
  const p=[],lakeKind=[],idx=[];
  for(const body of MAP.water) {
    const {polygon}=body;
    const start=p.length/3;
    const outline=polygon.map(([x,z])=>new THREE.Vector2(x,z));
    const faces=THREE.ShapeUtils.triangulateShape(outline,[]);
    const kind=body===lake?1:body.id==='traced/pond1'?-1:0;
    for (const [x,z] of polygon) {
      p.push(x,waterY,z);
      lakeKind.push(kind);
    }
    for(const [i,j,k] of faces) idx.push(start+i,start+k,start+j);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('aLake',new THREE.Float32BufferAttribute(lakeKind,1));
  geo.setIndex(idx);
  const mesh=new THREE.Mesh(geo,material);
  mesh.name='Campus ponds and NIT Lake';
  return mesh;
}

export function createWater({scene,field,renderer,trees,sky,phone,quality,flock,sodium}) {
  const viewProjection=new THREE.Matrix4();
  const uniforms={
    ...field.uniforms,
    uFlock:{value:flock},uSodium:{value:sodium},
    uReflection:{value:viewProjection},tReflection:{value:null},uReflect:{value:0},
  };
  const mesh=basinMesh(new THREE.ShaderMaterial({
    uniforms,glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-12,
  }));
  const reflected=new THREE.Scene();
  const poolScene=new THREE.Scene();
  const poolBox=new THREE.Box3();
  const pool=COURTS.swimming;
  for(const i of [-.5,.5]) for(const j of [-.5,.5]) {
    const {x,z}=fieldPoint(pool,pool.width*i,pool.length*j);
    poolBox.expandByPoint(new THREE.Vector3(x,pool.surfaceY,z));
  }
  // courtSurfaces binds the shared uniforms object. Its GLSL declarations
  // live with the lane shader in pool-water.js.
  field.uniforms.uPoolProjection=uniforms.uReflection;
  field.uniforms.tPoolReflection=uniforms.tReflection;
  const poolReflect=field.uniforms.uPoolReflect={value:0};
  const eye=new THREE.PerspectiveCamera();
  const forward=new THREE.Vector3(),look=new THREE.Vector3(),last=new THREE.Vector3();
  const temp=new THREE.Matrix4(),frustum=new THREE.Frustum();
  const box=new THREE.Box3();
  for(const [x,z] of mainLake??[]) box.expandByPoint(new THREE.Vector3(x,waterY,z));
  const small=phone||quality==='low';
  const axis=small?304:640,short=Math.floor(axis*.625);
  let target,elapsed=0;
  const near=xz=>box.distanceToPoint(xz);
  function prepare(width,height) {
    const format=renderer.extensions.has('EXT_color_buffer_float')&&!small ? THREE.HalfFloatType : THREE.UnsignedByteType;
    target=new THREE.WebGLRenderTarget(width,height,{type:format,generateMipmaps:false});
    const point=new THREE.Vector3();
    uniforms.tReflection.value=target.texture;
    reflected.add(sky.mesh.clone());
    poolScene.add(sky.mesh.clone());
    if(trees.reflection) {
      reflected.add(trees.reflection((x,z)=>near(point.set(x,0,z))<132));
      poolScene.add(trees.reflection((x,z)=>poolBox.distanceToPoint(point.set(x,0,z))<113));
    }
    const sport=scene.getObjectByName('Sports grounds');
    if(sport) {
      sport.updateWorldMatrix(true,true);
      sport.traverse(part=>{
        // Exclude every field surface including the mirror itself.
        if(!part.isMesh || part.geometry.hasAttribute('court') || part.material.transparent) return;
        const twin=new THREE.Mesh(part.geometry,part.material);
        twin.matrixAutoUpdate=false;
        twin.matrix.copy(part.matrixWorld);
        poolScene.add(twin);
      });
    }
  }

  function update(dt,camera) {
    const lakeDist=near(camera.position);
    const poolDist=poolBox.distanceToPoint(camera.position);
    const isPool=poolDist<lakeDist;
    const level=isPool?pool.surfaceY:waterY;
    const away=Math.min(lakeDist,poolDist);
    poolReflect.value=uniforms.uReflect.value=0;
    if(away>113 || camera.position.y<=level) return;
    camera.updateMatrixWorld();
    temp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!frustum.setFromProjectionMatrix(temp).intersectsBox(isPool?poolBox:box)) return;
    // Rotate the same pixel budget with a phone so the long screen axis
    // retains the higher resolution in portrait as well as landscape.
    const portrait=camera.aspect<1;
    const width=portrait?short:axis,height=portrait?axis:short;
    if(!target) prepare(width,height);
    else if(target.width!==width)target.setSize(width,height);
    (isPool?poolReflect:uniforms.uReflect).value=1-THREE.MathUtils.smoothstep(away,72,113);
    elapsed+=dt;
    camera.getWorldDirection(forward);
    forward.y*=-1;
    // Reproject the last reflection while walking. Refresh it immediately
    // after a quick turn, zoom, teleport or a visible change in lighting.
    // Tiny clock updates in time lapse can wait for the next mirror pass.
    const projection=camera.projectionMatrix.elements;
    if(elapsed<(small?.103:.061) && forward.dot(last)>.996 &&
       Math.hypot(eye.position.x-camera.position.x,eye.position.z-camera.position.z,eye.position.y+camera.position.y-2*level)<.43 &&
       eye.userData.zoomX===projection[0] && eye.userData.zoomY===projection[5] &&
       Math.abs(eye.userData.time-field.uniforms.uTime.value)<.135 &&
       Math.abs(eye.userData.hour-sky.hour)<.021 && eye.userData.cloud===field.uniforms.uCloudiness.value &&
       eye.userData.season===field.uniforms.uSeason.value) return;
    elapsed=0;
    last.copy(forward);
    eye.userData.hour=sky.hour;
    eye.userData.time=field.uniforms.uTime.value;
    eye.userData.zoomX=projection[0];
    eye.userData.zoomY=projection[5];
    eye.userData.season=field.uniforms.uSeason.value;
    eye.userData.cloud=field.uniforms.uCloudiness.value;
    eye.position.copy(camera.position);
    eye.position.y=2*level-camera.position.y;
    eye.up.set(0,1,0).applyQuaternion(camera.quaternion);
    eye.up.y*=-1;
    eye.lookAt(look.copy(eye.position).add(forward));
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // A margin for the waves at the screen edges.
    eye.projectionMatrix.elements[0]*=.9;
    eye.projectionMatrix.elements[5]*=.9;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    eye.updateMatrixWorld();
    viewProjection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    const previous=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      if(!renderer.autoClear) renderer.clear();
      renderer.render(isPool?poolScene:reflected,eye);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }
  return {mesh,reflected,update,invalidate(){last.set(0,0,0);elapsed=1;}};
}
