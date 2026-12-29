// Two projected ellipses and the frame share one decal. Work in metres so
// a tyre remains a narrow strip even when the sun is in the wheel plane.
export const cycleShape=/* glsl */ `
float tyreGap(vec2 p,vec4 wheel,float width){
  vec2 d=abs(vec2(dot(p,wheel.xy),dot(p,vec2(-wheel.y,wheel.x))));
  vec2 r=wheel.zw;
  float cap=length(vec2(max(0.,d.x-r.x),d.y));
  if(r.y<.003)return cap-width;
  // The gradient converts an implicit ellipse into a distance near its rim.
  vec2 scaled=d/r;
  float rho=length(scaled);
  float edge=(rho-1.)*rho/max(.0001,length(scaled/r));
  if(rho<1.)edge=min(edge,(rho-1.)*r.y);
  float ends=length(vec2(max(0.,d.x-r.x),max(0.,d.y-r.y)));
  return max(ends,min(abs(edge),cap+r.y))-width;
}
float cycleDistance(vec2 p,float w,vec4 hubs,vec4 rear,vec4 front,
                    vec4 frame,vec4 bars,vec4 gear,vec4 pedals){
  float d=tyreGap(p-hubs.xy,rear,.03*w);
  d=min(d,tyreGap(p-hubs.zw,front,.03*w));
  d=min(d,limb(p,w,hubs.xy,frame.xy,.021));
  d=min(d,limb(p,w,hubs.xy,gear.zw,.027));
  d=min(d,limb(p,w,hubs.zw,frame.zw,.028));
  d=min(d,limb(p,w,frame.xy,frame.zw,.025));
  d=min(d,limb(p,w,gear.xy,gear.zw,.024));
  d=min(d,limb(p,w,gear.zw,frame.zw,.028));
  d=min(d,limb(p,w,frame.zw,.5*(bars.xy+bars.zw),.023));
  d=min(d,limb(p,w,bars.xy,bars.zw,.022));
  d=min(d,limb(p,w,gear.zw,pedals.xy,.017));
  d=min(d,limb(p,w,gear.zw,pedals.zw,.017));
  d=min(d,length(p-gear.zw)-.069*w);
  d=min(d,length(p-gear.xy)-.083*w);
  return d;
}
`;
