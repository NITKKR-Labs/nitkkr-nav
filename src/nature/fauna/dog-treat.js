import * as T from 'three';
import {COMMON} from '../../lib/glsl.js';
import {smooth,clamp} from './math.js';

// A small, broken biscuit. Separate the pieces a little as it lands.
function morsels(field){
  const points=[],ink=[];
  const put=(p,c)=>{points.push(...p);ink.push(c);};
  for(const [x,z,r] of [[0,0,.038],[.032,.054,.016],[-.043,.027,.012]]){
    const point=(i,lift,k)=>{
      const a=i*.78539816;
      return [x+Math.cos(a)*r*k,r*lift,z+Math.sin(a)*r*.72*k];
    };
    for(let i=0;i<8;i++){
      const a=point(i,.42,.93),b=point(i+1,.42,.93),c=point(i,.035,1),d=point(i+1,.035,1);
      put(a,.83);put(b,.87);put([x,.51*r,z],1.15);
      put(a,.61);put(c,.32);put(d,.33);
      put(b,.78);put(a,.73);put(d,.33);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('aCrust',new T.Float32BufferAttribute(ink,1));
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:field.uniforms,glslVersion:T.GLSL3,side:T.DoubleSide,
    vertexShader:/* glsl */ `
      ${COMMON}
      in float aCrust;
      out vec3 crust;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vec3 light=uSkyColor*1.26+uSunColor*sunAt(w.xyz)*.61+lampsAt(w.xz,w.y);
        crust=vec3(.91,.402,.107)*aCrust*light;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:/* glsl */ `
      in vec3 crust;
      out vec4 frag;
      void main(){frag=vec4(crust,.02);}
    `
  }));
  mesh.name='Biscuit';
  mesh.visible=false;
  return mesh;
}
export function dogTreat(group,field,p){
  let mesh;
  const p0=new T.Vector3(),p1=new T.Vector3();
  const release=.63;
  let inHand=false;
  function place(s,t,reduced){
    inHand=false;
    if(!s||t<=.083||t>1.55){
      if(mesh)mesh.visible=false;
      return;
    }
    if(!mesh){mesh=morsels(field);group.add(mesh);}
    if(!mesh.visible||t<.109){
      p0.set(p.x,p.y+.621,p.z);
      p1.set(s.x+.361*s.size*Math.cos(s.heading),s.y+.006,s.z+.361*s.size*Math.sin(s.heading));
    }
    mesh.visible=true;
    const k=reduced?1:clamp((t-release)/.372);
    inHand=t<=release&&!reduced;
    mesh.position.copy(p0).lerp(p1,k);
    mesh.position.y+=.678*k*(1-k);
    mesh.rotation.set(0,k*4.72,k*Math.PI*2);
    mesh.scale.setScalar(smooth(.083,.178,t)*(1-smooth(1.086,1.55,t)));
  }
  function hold(hand){
    if(!inHand)return;
    p0.copy(hand);mesh.position.copy(hand);
  }
  return {place,hold};
}
