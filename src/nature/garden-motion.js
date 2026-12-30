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

// The disturbance is an area on the ground, not a cutout centred on
// the lens. Sample in metres, including when the camera turns around.
export const plantWake=/* glsl */ `
uniform vec4 uBrushArea;
uniform sampler2D tBrushPatch;
vec3 stemPressure(vec3 p){
  if(uBrushArea.w<.5||p.y>3.9)return vec3(0.);
  vec2 delta=abs(p.xz-uBrushArea.xy);
  float edge=max(delta.x,delta.y);
  if(edge>8.51)return vec3(0.);
  vec4 m=textureLod(tBrushPatch,p.xz*uBrushArea.z,0.);
  float height=p.y-(255.*m.a-64.)/48.;
  float contact=(1.-smoothstep(1.31,1.87,height))*smoothstep(-.17,.07,height);
  return vec3(2.*m.xy-m.z,m.z)*contact*(1.-smoothstep(7.,8.51,edge));
}
`;

// Displacement in metres at the free end. The leaf base stays fixed.
export const gardenMotion=/* glsl */ `
${plantWake}
uniform vec4 uBrushLag[2];
vec3 tipWind(vec3 base,float seed,float flex){
  float gust=gustAt(base.xz);
  float speed=min(6.,uCanopyFlow.w*windExposure(base.xz));
  float phase=dot(base.xz,vec2(2.31,1.17))+seed*2.6;
  float wave=sin(uCanopyFlow.z*4.62+phase+gust*1.7);
  float rustle=sin(uCanopyFlow.z*11.74+phase*2.27+wave);
  vec2 crosswind=vec2(-uWind.y,uWind.x);
  vec2 lean=uWind.xy*speed*(.097+.902*gust+.38*wave);
  float shake=min(2.4,speed)*(.34+.76*gust);
  lean+=crosswind*shake*(.51*rustle+.36*wave);
  return flex*vec3(lean.x,shake*(.58*wave+.39*rustle),lean.y);
}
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
  vec3 bend=stemPressure(p);
  move*=1.-.53*bend.z;
  move+=vec3(.187*bend.x,-.152*bend.z,.187*bend.y);
  return clamp(move,vec3(-.237),vec3(.237));
}
`;
