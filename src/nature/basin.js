// The bowl, plumbing and coping are in the paved Senate forecourt mesh.
// The jets are a seasonal effect. The footage shows the pump switched off.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { MAP } from '../campus/map.js';
import { senateBasin } from '../campus/architecture/senate-layout.js';
import { mulberry } from '../lib/noise.js';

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
        float radius=mix(mix(.223,${senateBasin.jetRadius},t),.064+.33*t,central);
        vec2 spread=vec2(cos(azimuth),sin(azimuth))*radius;
        spread+=uWind.xy*min(uWind.z,8.)*.015*t*t;
        spread+=vec2(cos(seed*88.),sin(seed*54.))*.11*t*t;
        vec3 p=vec3(spread.x+uBasin.x,.276-.20*t+height,spread.y+uBasin.y);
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
  const spray=jets(field,basin.centroid,small);
  function update(reduced=false) {
    const u=field.uniforms;
    spray.visible=!reduced&&(u.uFestival.value>.5||u.uSeason.value<-.5);
    u.uSenateFlow.value=spray.visible?1:0;
  }
  return {mesh:spray,update};
}
