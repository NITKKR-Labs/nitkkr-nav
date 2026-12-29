// A pair of trailing contact points gives a twig a brief overshoot when
// released. The two field materials share one history and one update.
const trails=new WeakMap();
export function brushTrail(uniforms){
  if(trails.has(uniforms))return trails.get(uniforms);
  const value=new Float32Array(8);
  let last=NaN;
  function update(){
    const p=uniforms.uPushers?.value[0],now=uniforms.uTime?.value;
    const dt=now-last;
    if(!p||p.w<=0){value.fill(0);last=NaN;return;}
    if(dt===0&&Math.hypot(p.x-value[0],p.z-value[2])<=2.33)return;
    last=now;
    const jump=!(dt>0&&dt<.37)||Math.hypot(p.x-value[0],p.z-value[2])>2.33;
    for(let i=0;i<8;i+=4){
      const k=jump?1:-Math.expm1(-dt*(i===0?14.3:6.27));
      value[i]+=(p.x-value[i])*k;
      value[i+1]+=(p.y-value[i+1])*k;
      value[i+2]+=(p.z-value[i+2])*k;
      value[i+3]=p.w;
    }
  }
  const trail={value,update};
  trails.set(uniforms,trail);
  return trail;
}

// Displacement in metres at the free end. The leaf base stays fixed.
export const gardenMotion=/* glsl */ `
uniform vec4 uBrushLag[2];
vec3 brushContact(vec3 p,vec4 body){
  vec2 d=p.xz-body.xz;
  float d2=dot(d,d);
  if(body.w<=0.||d2>.681)return vec3(0.);
  float coverage=1.-smoothstep(.156,.453,abs(p.y-body.y-.41)-.63);
  float push=coverage*(1.-smoothstep(.052,.542,d2));
  return vec3(d.x,-.49*sqrt(d2+.007),d.y)*inversesqrt(d2+.007)*(.118*push);
}
vec3 brushAside(vec3 p){
  vec2 eye=p.xz-uCamPos.xz;
  if(dot(eye,eye)>225.)return vec3(0.);
  vec3 move=brushContact(p,uPushers[0])*.711;
  move+=brushContact(p,uBrushLag[0])*.543-brushContact(p,uBrushLag[1])*.254;
  for(int i=1;i<6;i++)move+=brushContact(p,uPushers[i]);
  return clamp(move,vec3(-.123),vec3(.123));
}
`;
