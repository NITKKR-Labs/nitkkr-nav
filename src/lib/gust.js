// The two maps are generated from the same field. The GPU reads half
// floats. Loose leaves and ambient sound use the byte copy already in
// memory, with the same wrap and texel centres as a linear GPU sample.
export const gustField=/* glsl */ `
uniform vec4 uCanopyFlow; // displacement (m), animation time (s), speed (m/s)
float gustAt(vec2 xz,out vec2 eddy) {
  vec2 a=(xz-uCanopyFlow.xy)/61.;
  vec2 b=(xz-uCanopyFlow.xy*.71)/17.;
  vec4 local=textureLod(tNoiseHi,b+.37,0.);
  eddy=local.ra;
  float g=textureLod(tNoiseHi,a,0.).r*.73+local.g*.27;
  return smoothstep(.316,.696,g);
}
float gustAt(vec2 xz) {
  vec2 unused;
  return gustAt(xz,unused);
}
`;

function sample({data,width:n},u,v,c) {
  const x=u*n-.5,z=v*n-.5,i=Math.floor(x),j=Math.floor(z);
  const a=(i&(n-1))*4+c,b=((i+1)&(n-1))*4+c;
  const start=(j&(n-1))*4*n,end=((j+1)&(n-1))*4*n;
  const k=x-i;
  const p=data[start+a]*(1-k)+data[start+b]*k;
  const q=data[end+a]*(1-k)+data[end+b]*k;
  return (p+(q-p)*(z-j))/255;
}

export function gustAt(image,flow,x,z) {
  const a=sample(image,(x-flow.x)/61,(z-flow.y)/61,0);
  const b=sample(image,(x-flow.x*.71)/17+.37,(z-flow.y*.71)/17+.37,1);
  const t=Math.max(0,Math.min(1,(.73*a+.27*b-.316)/.38));
  return t*t*(3-2*t);
}

export function advect(flow,wind,dt,reduced,front=1) {
  if(reduced) {
    flow.w=0;
    return;
  }
  // Slow ramps keep a change of weather from snapping the branches back.
  const speed=Math.min(11,Math.max(0,wind.z*front));
  flow.w+=(speed-flow.w)*-Math.expm1(-dt*(speed>flow.w?3.3:2.49));
  flow.z+=dt;
  const step=dt*Math.min(13,flow.w*1.73+.64)*Math.min(1,flow.w*2);
  flow.x+=wind.x*step;
  flow.y+=wind.y*step;
}
