// Distances to the same projected body in two passes. A pavement fragment
// and a nearby grass vertex refer to the pose already sampled for this frame.
export const shadowShape=/* glsl */ `
float limb(vec2 point,float scale,vec2 a,vec2 b,float r){
  vec2 ab=b-a,q=point-a;
  float k=clamp(dot(q,ab)/max(1e-6,dot(ab,ab)),0.,1.);
  return length(q-k*ab)-r*scale;
}
float outlineDistance(vec2 point,float scale,vec4 vSpine,vec4 vNeck,vec4 vLeft,vec4 vRight,
                      vec4 vHands,vec4 vKnees,vec4 vHeels,vec4 vToes) {
  float d=limb(point,scale,vSpine.xy,vSpine.zw,.175);
  d=min(d,limb(point,scale,vSpine.zw,vNeck.xy,.115));
  d=min(d,limb(point,scale,vNeck.xy,vNeck.zw,.107));
  d=min(d,limb(point,scale,vLeft.xy,vRight.xy,.103));
  d=min(d,limb(point,scale,vLeft.xy,vLeft.zw,.082));
  d=min(d,limb(point,scale,vRight.xy,vRight.zw,.082));
  d=min(d,limb(point,scale,vLeft.zw,vHands.xy,.055));
  d=min(d,limb(point,scale,vRight.zw,vHands.zw,.055));
  vec2 spread=(vLeft.xy-vRight.xy)*.23;
  d=min(d,limb(point,scale,vSpine.xy+spread,vKnees.xy,.104));
  d=min(d,limb(point,scale,vSpine.xy-spread,vKnees.zw,.104));
  d=min(d,limb(point,scale,vKnees.xy,vHeels.xy,.082));
  d=min(d,limb(point,scale,vKnees.zw,vHeels.zw,.082));
  d=min(d,limb(point,scale,vHeels.xy,vToes.xy,.07));
  d=min(d,limb(point,scale,vHeels.zw,vToes.zw,.07));
  return d;
}
`;
