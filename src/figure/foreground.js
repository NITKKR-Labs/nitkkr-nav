// Only the chase camera overlooks these collision groups. Bodies, ground
// sampling, bike sweeps and interaction rays still see all of the solids.
export const permeableToCamera=0x0002ffff;
export const cameraSolids=0x0001fffd;

export function narrowProp(s){
  if(s.radius!==undefined)return s.radius<.799;
  if(s.lowEnd!==undefined||s.high<.419)return false;
  const major=Math.max(s.wide,s.deep),minor=Math.min(s.wide,s.deep);
  return (major<.73&&s.high<6.17)||(s.high<1.94&&(minor<.379||major<1.762));
}

// Construct a narrow cone around the actual, offset avatar. A zoomed
// orbit, a pitch change or inertia can all place the player off centre.
// The third vector carries the radius for a rider or a walker.
export function frameSubject(uniforms,eye,p,enabled,riding=false){
  const f=uniforms.uSightDir.value;
  f.w=0;
  if(!enabled)return;
  const x=p.x-eye.x,y=p.y+(riding?.984:.957)-eye.y,z=p.z-eye.z;
  const reach=Math.hypot(x,y,z),horizontal=Math.hypot(x,z);
  if(!(reach>1.15&&reach<15.82&&horizontal>.31))return;
  const rx=-z/horizontal,rz=x/horizontal;
  f.set(x/reach,y/reach,z/reach,reach);
  uniforms.uSightRight.value.set(rx,0,rz,p.y);
  uniforms.uSightUp.value.set(-rz*f.y,horizontal/reach,rx*f.y,riding?.872:.478);
}

// Opaque surfaces share screen-space coverage across layers of foliage.
// Keep the centre clear, feather the rim, and never make the ground or
// the world behind the subject transparent. Finish all texture gradients
// before testing coverage, including for materials with early returns.
export function foreground(fragment,{canopy=false,spraySeed=null,potted=false,border=false}={}){
  // A seed shared by a complete spray lets each leaf cluster disappear
  // coherently, leaving only a narrow transition of screen dithering.
  const edge=spraySeed?`mask=.09+.24*mask+.58*${spraySeed};`:'';
  const pattern=/void\s+main\s*\(\s*(?:void)?\s*\)/;
  if(!pattern.test(fragment)||!fragment.includes('vWorld'))throw Error('Foreground material requires world coordinates');
  return fragment.replace(pattern,'void surfaceColour()')+/* glsl */ `
uniform vec4 uSightDir;
uniform vec4 uSightRight;
uniform vec4 uSightUp;
void main(){
  surfaceColour();
  if(uSightDir.w<.01||vWorld.y<uSightRight.w+.063)return;
  vec3 p=vWorld-cameraPosition;
  float along=dot(p,uSightDir.xyz);
  // Compare ground-plane depth. An orbit looking down sees shoes
  // farther away than shoulders even when neither has moved.
  float rise=dot(p,uSightUp.xyz);
  float left=(uSightDir.w-along)*uSightUp.y+rise*uSightDir.y;
  if(left<=.028)return;
  float t=max(0.,1.-left/max(.25,uSightDir.w*uSightUp.y));
  float x=abs(dot(p,uSightRight.xyz));
  ${canopy?/* glsl */ `
  // Close leaves can cover the entire lens, especially overhead on a
  // shoulder camera. Open the corridor above the head and keep the
  // transition narrow enough to avoid a screen of half-tone dots.
  float y=max(0.,abs(rise)-1.125*t*uSightUp.y);
  float radius=mix(.97,uSightUp.w+.172,t);
  float lens=1.-smoothstep(1.14,1.64,length(p));
  float clearance=1.-smoothstep(radius,radius+.31,length(vec2(x,y)));
  float fade=max(lens,clearance)*smoothstep(.028,.11,left);
  ` : /* glsl */ `
  float y=max(0.,abs(rise)-.702*t*uSightUp.y);
  // A flowerpot beside a shoe is still a solid object. Taper the
  // silhouette below the knee, keeping the shoulder corridor unchanged.
  float calf=(1.-smoothstep(.48,.96,vWorld.y-uSightRight.w))*smoothstep(.44,.88,t);
  float radius=mix(.206,uSightUp.w,t)*(1.-.48*calf);
  float rim=(.274+.088*t)*(1.-.65*calf);
  float fade=(1.-smoothstep(radius*.83,radius+rim,length(vec2(x,y))))*smoothstep(.028,.24,left);
  fade*=1.-calf*(1.-smoothstep(.36,.51,vWorld.y-uSightRight.w));
  `}
  // Keep ground contacts, low coping and the supporting deck solid.
  fade*=smoothstep(.079,.318,vWorld.y-uSightRight.w);
  // Real foliage yields around the lower body. Reserve the camera fade
  // for a tall crown approaching the face, with no horizontal cut line.
  ${potted?'if((abs(vMark.x-5.)<.25&&vMark.z< -1.)||(abs(vMark.x-32.)<.25&&vMark.z< -23.))fade*=smoothstep(.89,1.56,vWorld.y-uSightRight.w);':''}
  ${border?'if(vWorld.y<uSightRight.w+1.48)fade*=smoothstep(.89,1.48,vWorld.y-uSightRight.w);':''}
  float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  ${edge}
  if(fade>mask)discard;
}`;
}
