// The small traced ornamental pool west of the round building. Coping follows
// its 48-point survey. Festive jets are a theme effect, not a claim about
// operating equipment at the institute.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { MAP } from '../campus/map.js';
import { batch } from './batch.js';
import { mulberry } from '../lib/noise.js';

const vertex=/* glsl */ `
in vec4 aPaint;
out vec3 vNormal;
out vec3 vWorld;
out vec3 vColor;
void main() {
  vNormal=normal;
  vColor=aPaint.rgb;
  vWorld=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
`;
const fragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec3 vNormal;
in vec3 vWorld;
in vec3 vColor;
void main() {
  vec3 n=normalize(vNormal);
  vec3 grain=texture(tNoise,vWorld.xz*5.5+vWorld.y).rgb;
  vec3 chalk=vColor*(.68+.32*grain.g+.31*grain.b);
  float stained=1.-smoothstep(.02,.19,vWorld.y+.067*grain.r);
  chalk=mix(chalk,vec3(.05,.104,.043),stained*.57);
  chalk*=1.-.23*uWet;
  chalk=mix(chalk,vec3(.78,.84,.92),uSnow*max(.0,n.y));
  float direct=max(.0,dot(n,uSunDir));
  vec3 light=uSkyColor*(.52+.34*n.y)+uSunColor*direct*.57*sunAt(vWorld);
  vec3 col=chalk*(light+lampsAt(vWorld.xz,vWorld.y));
  outC=vec4(applyFog(col,vWorld),1.);
}
`;

function jets(field,center,small) {
  const random=mulberry(11573);
  const points=[];
  const count=small?650:1850;
  for(let i=0;i<count;i++) points.push(i%9,random(),random());
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(center[0],1.,center[1]),4.);
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{...field.uniforms,uBasin:{value:new THREE.Vector2(...center)}},
    vertexShader:/* glsl */ `
      ${COMMON}
      uniform vec2 uBasin;
      out vec3 vColor;
      void main() {
        float central=1.-step(.5,position.x);
        float seed=position.z;
        float arc=mix(1.04,1.91,central)*(.91+.08*seed);
        float t=fract(position.y+uTime*inversesqrt(8.*arc/9.81));
        float height=4.*arc*t*(1.-t);
        float azimuth=(position.x+seed*.061)*TAU/8.+central*seed*TAU;
        float radius=mix(.23+2.17*t,.087+.36*t,central);
        vec2 spread=vec2(cos(azimuth),sin(azimuth))*radius;
        spread+=uWind.xy*uWind.z*.029*t*t;
        spread+=vec2(cos(seed*88.),sin(seed*54.))*.11*t*t;
        vec3 p=vec3(spread.x+uBasin.x,.084+height,spread.y+uBasin.y);
        vec4 q=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp((10.+11.*seed)/max(-q.z,.2),1.,11.);
        vColor=mix(vec3(.54,.75,.88),vec3(.91,.51,.165),uFestival);
        vColor*=(.15+seed*.48)/max(uEye,.16);
      }
    `,
    fragmentShader:/* glsl */ `
      layout(location=0) out vec4 outC;
      in vec3 vColor;
      void main() {
        float alpha=1.-smoothstep(.11,.49,length(gl_PointCoord-.5));
        outC=vec4(vColor,alpha);
      }
    `,
  });
  const spray=new THREE.Points(geometry,material);
  spray.name='Seasonal fountain';
  spray.visible=false;
  return spray;
}

export function ornamentalBasin(field,small) {
  const basin=MAP.water.find(body=>body.id==='traced/pond1');
  if(!basin) return null;
  const b=batch(),r=mulberry(61939);
  const count=basin.polygon.length;
  for(let i=0;i<count;i++) {
    const [x,z]=basin.polygon[i];
    const [u,v]=basin.polygon[(i+1)%count];
    const length=Math.hypot(u-x,v-z);
    const outwardX=(v-z)/length, outwardZ=(x-u)/length;
    const angle=-Math.atan2(v-z,u-x);
    const point=(h,t)=>[(x+u)*.5+outwardX*t,h,(z+v)*.5+outwardZ*t];
    const tone=.72+.28*r();
    b.box(point(.102,.086),[length+.047,.224,.298],[.049,.126,.187],0,0,angle);
    b.box(point(.237,.096),[length+.012,.072,.374],[.486*tone,.432*tone,.352*tone],0,0,angle);
    b.box(point(.19,.222),[length+.076,.016,.093],[.39,.31,.17],0,0,angle);
  }
  const mesh=new THREE.Mesh(b.finish(),new THREE.ShaderMaterial({
    uniforms:field.uniforms,vertexShader:vertex,fragmentShader:fragment,glslVersion:THREE.GLSL3,
  }));
  mesh.name='Ornamental pond';
  const spray=jets(field,basin.centroid,small);
  mesh.add(spray);
  function update(reduced=false) {
    const u=field.uniforms;
    spray.visible=!reduced&&(u.uFestival.value>.5||u.uSeason.value<-.5);
  }
  return {mesh,update};
}
