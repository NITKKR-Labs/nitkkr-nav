// Greylag-coloured and white lake geese. The bill and wings follow the neck
// and body, while the webbed feet stay on the stones for the standing pair.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { batch } from './batch.js';
import { onLake, waterY } from './water.js';

function goose(mirror=false) {
  const b=mirror?batch(7,5):batch();
  const white=[.83,.806,.743], breast=[.75,.725,.64], eye=[.012,.009,.005];
  const orange=[.92,.222,.027],wing=[.69,.645,.559];
  const web=new THREE.Shape([
    [-.024,0],[.096,.041],[.094,.023],[.108,0],[.094,-.023],[.096,-.041],
  ].map(p=>new THREE.Vector2(...p)));
  const foot=new THREE.ShapeGeometry(web);
  b.sphere([0,.118,0],[.302,.177,.162],breast);
  b.sphere([.174,.147,0],[.145,.145,.138],white);
  b.sphere([-.246,.164,0],[.201,.055,.115],white,1,0,0,-.26);
  for (const s of [-1,1]) {
    b.sphere([-.055,.174,s*.094],[.238,.105,.081],wing,1,0,s*-.055,-.02);
    // Individual coverts project to less than a ripple in the reflection.
    for(let i=0;!mirror&&i<5;i++) {
      const tone=.74+i*.045;
      b.sphere([-.235+i*.021,.194-i*.012,s*(.074+.022*i)],[.157,.022,.027],
        wing.map(c=>c*tone),1,0,-s*.24,-.21);
    }
    if(!mirror)for(let i=0;i<4;i++) b.sphere([-.107+i*.053,.199-i*.009,s*.165],[.058,.021,.014],white,1,0,0,.66);
    b.rod([s*.054,.027,s*.059],[s*.058,-.205,s*.068],.015,orange,3);
    b.object(foot,[s*.058,-.204,s*.068],[1,1,1],orange,3,-Math.PI/2);
    for(let toe=-1;!mirror&&toe<=1;toe++) {
      b.rod([s*.058,-.199,s*.068],[.106+s*.058-.011*Math.abs(toe),-.204,s*.068+.041*toe],
        .006,[.756,.167,.012],3);
    }
  }
  const path=new THREE.CatmullRomCurve3([
    [.159,.147,0],[.213,.232,.003],[.253,.325,.002],[.25,.43,-.006],
    [.241,.511,-.012],[.252,.581,-.009],[.291,.612,0],
  ].map(p=>new THREE.Vector3(...p)));
  const neck=new THREE.TubeGeometry(path,16,.053,10,false);
  const points=neck.attributes.position;
  for(let i=0;i<points.count;i++) {
    const t=Math.floor(i/11)/16, center=path.getPointAt(t);
    const w=1+.85*(1-THREE.MathUtils.smoothstep(t,0,.55))-.16*Math.sin(t*3.14);
    points.setXYZ(i,center.x+(points.getX(i)-center.x)*w,center.y+(points.getY(i)-center.y)*w,center.z+(points.getZ(i)-center.z)*w);
  }
  neck.computeVertexNormals();
  b.object(neck,[0,0,0],[1,1,1],white,2);
  b.sphere([.3,.617,0],[.085,.074,.061],white,2);
  b.sphere([.409,.599,0],[.069,.024,.035],orange,4,0,0,-.15);
  b.sphere([.432,.588,0],[.046,.012,.033],orange.map(c=>c*.7),4,0,0,-.075);
  if(!mirror)for (const s of [-1,1]) {
    b.sphere([.324,.634,s*.056],[.0115,.012,.007],eye,4);
    b.sphere([.331,.638,s*.061],[.003,.003,.002],white,4);
    b.sphere([.397,.608,s*.031],[.007,.003,.002],eye,4);
  }
  return b.finish();
}

const vertex=/* glsl */ `
${COMMON}
in vec4 aPaint;
in vec3 aBird; // phase, grey marking, on shore
uniform float uBirdClock;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vPigment;
out vec3 vPlume;
flat out float vPart;
void main() {
  float phase=aBird.x;
  float t=uBirdClock+phase*40.;
  float part=aPaint.w;
  vec3 p=position;
  float weight=smoothstep(.225,.59,p.y);
  float turn=.33*sin(t*1.37)+.17*sin(t*1.94);
  float feed=.07*sin(t*2.)+.65*smoothstep(.63,.99,sin(t*.63));
  float angle=feed*weight;
  mat2 bend=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  mat2 swivel=mat2(cos(turn*weight),sin(turn*weight),-sin(turn*weight),cos(turn*weight));
  vec2 arm=p.xy-vec2(.244,.248);
  p.xy=vec2(.244,.248)+bend*arm;
  p.xz=vec2(.25,0.)+swivel*(p.xz-vec2(.25,0.));
  vec3 n=normal;
  n.xy=bend*n.xy;
  n.xz=swivel*n.xz;
  if(part!=3.) p.y+=.009*sin(t*3.);
  vec3 pigment=aPaint.rgb;
  if(part==0.) pigment*=1.-aBird.y*.47;
  if(part==1.) pigment*=1.-aBird.y*.74;
  if(part==2.) pigment*=1.-aBird.y*(.44+.33*smoothstep(.20,.57,position.y));
  if(part==4.) pigment*=1.-aBird.y*.76;
  if(part==3. && aBird.z<.5) p.y=-.22;
  vec4 world=instanceMatrix*vec4(p,1.);
  vWorld=world.xyz;
  vNormal=normalize(mat3(instanceMatrix)*n);
  vPigment=pigment;
  vPlume=position;
  vPart=part;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`;
const fragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vPigment;
in vec3 vPlume;
flat in float vPart;
void main() {
  if(vWorld.y<.075) discard;
  vec3 n=normalize(vNormal);
  float lit=sunAt(vWorld);
  vec3 diffuse=mix(uBounceColor,uSkyColor,.53+.42*n.y);
  diffuse+=uSunColor*(.054+.62*max(.0,dot(n,uSunDir)))*lit;
  // A low bird receives sky and reflected sunlight from the water,
  // including along the underside of its wings.
  float facing=dot(normalize(uCamPos-vWorld),n);
  float rim=1.-smoothstep(.018,.431,abs(facing));
  float afloat=1.-smoothstep(.12,.62,vWorld.y);
  diffuse+=uSkyColor*vec3(.37,.53,.48)*afloat*(.67-.33*n.y);
  diffuse+=uSunColor*(.058+.096*rim)*(.34+.66*lit)*(1.-uWet);
  diffuse+=lampsAt(vWorld.xz,vWorld.y);
  vec3 color=vPigment*diffuse;
  if(vPart<2.5) {
    // Fine overlapping feather edges break up the smooth wing and
    // neckline. Preserve the pattern as the bird turns to preen.
    vec2 p=vPlume.xy+abs(vPlume.z)*vec2(.48,.38);
    p=mat2(.92,-.39,.39,.92)*p*vec2(19.,41.);
    float row=floor(p.y);
    vec2 q=fract(p+vec2(.5*mod(row,2.),.0))-.5;
    float edge=abs(q.x+.29-.76*q.y*q.y);
    float fade=1.-smoothstep(.13,.48,fwidth(p.x)+fwidth(p.y));
    float cover=1.-smoothstep(.01,.11,edge);
    float variation=hash12(floor(p));
    color*=1.+fade*((variation-.5)*.109-.151*cover);
    color*=.91+.09*smoothstep(-.04,.173,vPlume.y);
  }
  color*=.79+.21*smoothstep(.078,.2,vWorld.y);
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

export function geese(field) {
  const geometry=goose();
  const clock={value:0};
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...field.uniforms,uBirdClock:clock},
  });
  const mesh=new THREE.InstancedMesh(geometry,material,7);
  mesh.name='Lake geese';
  const traits=[];
  const moving=[];
  for(let i=0;i<7;i++) {
    traits.push(i*.14281,[.07,1,.23,.94,.03,.88,.12][i],i>4?1:0);
    if(i<5) moving.push(new THREE.Vector4());
  }
  geometry.setAttribute('aBird',new THREE.InstancedBufferAttribute(new Float32Array(traits),3));
  const reflected=mesh.clone();
  reflected.geometry=goose(true);
  reflected.geometry.setAttribute('aBird',geometry.attributes.aBird);
  reflected.instanceMatrix=mesh.instanceMatrix;
  const center=onLake(90,48);
  const sphere=new THREE.Sphere(new THREE.Vector3(center[0],.7,center[1]),16);
  mesh.boundingSphere=reflected.boundingSphere=sphere;
  const pose=new THREE.Object3D();
  const size=[.98,1.06,.88,.94,.84,1.09,.86];
  const path=[[90.2,47.4],[91.7,48.1],[92.7,47.1],[85.4,49.2],[86.65,50.1],[94.6,53.14],[99.2,53.12]];
  function update(camera,reduced=false) {
    const away=sphere.distanceToPoint(camera.position);
    mesh.visible=reflected.visible=away<120;
    if(!mesh.visible) return;
    if(!reduced) clock.value=field.uniforms.uTime.value;
    const t=clock.value;
    path.forEach(([u,v],i)=>{
      let x,z,yaw;
      if(i<5) {
        const rate=i<3?.143:.117;
        const phase=t*rate+(i<3?.39:3.1);
        const a=phase+.04*i;
        const along=3.4*Math.cos(a);
        const across=1.25*Math.sin(a);
        [x,z]=onLake(u+along,v+across);
        const [px,pz]=onLake(u+along-3.4*Math.sin(a),v+across+1.25*Math.cos(a));
        // Derivative of the elliptical path in metres per second.
        // The water receives both heading and speed in the same pair.
        const dx=(px-x)*rate,dz=(pz-z)*rate;
        moving[i].set(x,z,dx,dz);
        yaw=-Math.atan2(dz,dx);
        pose.position.set(x,waterY+.011*Math.cos(2*t+i),z);
        pose.rotation.set(0,yaw,.022*Math.sin(t*2.25+i));
      } else {
        [x,z]=onLake(u,v);
        pose.position.set(x,.25+size[i]*.205,z);
        pose.rotation.set(0,i===5?2.85:.34,0);
      }
      pose.scale.setScalar(size[i]);
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,reflected,moving,update};
}
