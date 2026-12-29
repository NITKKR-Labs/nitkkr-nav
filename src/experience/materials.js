import {surfaceTexture} from '../lib/decode-texture.js';
import * as THREE from 'three';

// XY tangent normal + measured greyscale albedo. Campus colour comes from
// the survey palette, never from projecting survey photographs on walls.
function texel(r,g,b) {
  const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1);
  t.needsUpdate=true;return t;
}
export function roadMaps(field) {
  const u={tAsphalt:{value:texel(128,128,58)},tPaving:{value:texel(128,128,106)},tRoughness:{value:texel(215,188,195)}, tDirt:field.ground.uniforms.tDirt};
  const ready=Promise.all([[u.tAsphalt,'asphalt'],[u.tPaving,'paving'],[u.tRoughness,'rough'],[field.uniforms.tFacade,'plaster']].map(async ([slot,src])=>{
    const folder=field.liteMaps&&src!=='rough'?'./world/lite/':'./world/';
    const texture=await surfaceTexture(folder+src+'.jpg');
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.anisotropy=4;
    texture.colorSpace=THREE.NoColorSpace;
    slot.value.dispose();
    slot.value=texture;
  }));
  field.materialsReady=ready.catch(()=>false);
  // Uniform objects are shared, so all material batches see the decoded
  // maps as soon as the loader swaps out the neutral texels.
  field.uniforms.tRoughness=u.tRoughness;
  field.uniforms.uMaterialRadius={value:field.liteMaps?36:104};
  field.roadUniforms=u;
  return u;
}

// x = perceptual roughness, y = exposed metal coverage, z = surface relief.
// Colours in the campus palette are linear. Only bare conductors tint the
// specular lobe. Paint, oxidation, glass and stone are dielectrics.
export const materialResponse = /* glsl */ `
uniform sampler2D tRoughness;
uniform float uMaterialRadius;
const vec3 PBR_CAST_PLASTER = vec3(.78,0.,1.);
const vec3 PBR_FIRED_BRICK = vec3(.86,0.,.63);
const vec3 PBR_CUT_STONE = vec3(.47,0.,.29);
const vec3 PBR_ENAMEL = vec3(.36,0.,.11);
const vec3 PBR_GLASS = vec3(.19,0.,.045);
const vec3 PBR_STEEL = vec3(.37,1.,.16);

// GGX normal distribution, height-correlated Smith visibility, Schlick Fresnel.
// 'lit' already contains visibility from the campus shadow field. Keep the
// time-of-day lighting, artistic sky bounce and baked contact in 'litBase'.
float fresnel5(float x) {
  float q=1.-clamp(x,0.,1.);
  return q*q*q*q*q;
}
vec3 pbrFinish(vec3 litBase,vec3 albedo,vec3 normal,vec3 p,vec2 at,vec3 surface,float lit) {
  // Derivatives must be evaluated by the entire quad, including at the
  // boundaries of one-pane windows and between a metal bar and its paint.
  vec3 px=dFdx(p), py=dFdy(p);
  vec2 tx=dFdx(at), ty=dFdy(at);
  vec3 toEye=uCamPos-p;
  float dist2=dot(toEye,toEye);
  if(surface.x<=0. || dist2>=uMaterialRadius*uMaterialRadius || uRealism<.001) return litBase;
  bool lite=uMaterialRadius<40.;
  float weight=uRealism*(1.-smoothstep(.39*uMaterialRadius,uMaterialRadius,sqrt(dist2)));
  float textureStrength=1.-.927*uCastInk;
  float relief=surface.z*textureStrength;
  vec3 V=toEye*inversesqrt(max(.000001,dist2));
  float top=max(normal.y,0.);
  float rain=uWet*(.26+.74*top)*(1.-smoothstep(.0,.7,-normal.y));
  float metal=surface.y;
  float roughness=surface.x;
  vec3 N=normal;
  vec3 diffuse=litBase;
  if(uCastInk<1. && (!lite || dist2<225.)) {
    // The xy channels of plaster.jpg are tangent normals and b is scalar
    // albedo. The matching roughness channel shares the same mips and UVs.
    // The encoded neutral XY is 118/255 in both shipped resolutions.
    vec2 uv=at*.38;
    vec3 grain=textureGrad(tFacade,uv,tx*.38,ty*.38).rgb;
    float rough=lite ? .77 : textureGrad(tRoughness,uv,tx*.38,ty*.38).b;
    float pore=clamp(grain.b-.526,-.31,.31);
    roughness+=(rough-.77)*(.29+.71*surface.z)-.18*pore;
    rain*=clamp(1.-pore*.8,.76,1.);
    // Build the cotangent frame from the face's own metres. This also
    // handles rotated walls, mirrored quads and the sloping gate beam.
    vec3 q=cross(py,N),r=cross(N,px);
    vec3 T=q*tx.x+r*ty.x,B=q*tx.y+r*ty.y;
    float norm=inversesqrt(max(1.e-16,max(dot(T,T),dot(B,B))));
    vec2 slope=(grain.rg-.461)*2.;
    N=normalize(N+(T*slope.x+B*slope.y)*(norm*relief*(1.-.65*rain)));
    diffuse*=1.+.96*pore*relief;
    diffuse*=clamp(1.+dot(N-normal,uSunDir)*lit,.75,1.25);
  }
  float wet=clamp(rain,0.,1.);
  roughness=mix(roughness,min(.21,roughness),wet);
  // Suppress unresolved highlights on thin rods and distant tiles.
  float footprint=max(length(tx),length(ty));
  roughness=clamp(roughness+.16*smoothstep(.022,.22,footprint)+.065*uCastInk,.17,.98);
  float nv=max(.025,dot(N,V)), nl=max(0.,dot(N,uSunDir));
  vec3 H=V+uSunDir;
  H*=inversesqrt(max(1.e-6,dot(H,H)));
  float nh=clamp(dot(N,H),0.,1.);
  float a=roughness*roughness;
  float a2=a*a;
  float d=(a2-1.)*nh*nh+1.;
  float D=a2/max(.000001,3.14159265*d*d);
  float Gv=nl*sqrt(a2+(1.-a2)*nv*nv);
  float Gl=nv*sqrt(a2+(1.-a2)*nl*nl);
  float vis=.5/max(.0001,Gv+Gl);
  vec3 F0=mix(vec3(.04-.018*wet),clamp(albedo*1.24+.048,.04,.95),metal);
  vec3 F=mix(F0,vec3(1.),fresnel5(dot(H,V)));
  vec3 spec=F*(D*vis*nl*lit*(1.-uCloudiness*.72)*(1.-uNight*.94));
  // Roll off the high peak from a sub-pixel sun before the HDR bloom pass.
  spec=uSunColor*spec/(1.+.59*spec);
  // Approximate broad skylight, keeping the horizon sharper on smooth
  // surfaces. No reflection textures or extra passes are needed here.
  float elevation=reflect(-V,N).y;
  float cone=.07+.44*roughness;
  float visibleSky=smoothstep(-cone,cone,elevation);
  vec3 sky=mix(uFogColor,uSkyColor,smoothstep(.015,.69,elevation));
  vec3 neutral=vec3(dot(uBounceColor,vec3(.31,.57,.12)));
  vec3 ground=mix(uBounceColor,neutral,.8)+vec3(.26,.235,.203)*(.55+.45*lit);
  vec3 environment=mix(ground,sky,visibleSky)*(1.-uNight*.84);
  vec3 grazing=max(F0,vec3(1.-roughness));
  vec3 ambient=mix(F0,grazing,fresnel5(nv));
  vec3 reflection=environment*ambient*(1.-.65*a);
  // The wet film fills pores. Local lamps remain visible on metal,
  // particularly when the sun has set.
  vec3 result=diffuse*(1.-wet*surface.z*.14)*(1.-ambient)*(1.-metal);
  result+=reflection+spec+diffuse*(metal*uNight*.74);
  if(uCastInk>0.){
    // A distinct response per family. Keep signs, glass, small fittings
    // and the enamel of a light out of the limewash. Exposed brick has
    // its own course painting, already present in litBase.
    float plaster=smoothstep(.72,.93,surface.z);
    float paving=top*smoothstep(.20,.54,surface.z);
    float mineral=max(plaster,paving);
    vec3 ink=litBase*(1.-wet*.084);
    if(mineral>.001){
      vec2 coord=top>.72?p.xz:at;
      vec3 stroke=pigment(coord*mix(vec2(1.52,1.14),vec2(.88,1.21),paving));
      float flake=smoothstep(.221,.45,stroke.z+.48*stroke.y);
      vec3 mineralPaint=ink*mix(vec3(1.113,1.037,.946),vec3(.99,1.018,1.091),1.-lit);
      mineralPaint*=1.+.197*stroke.x+.134*stroke.y+.058*stroke.z+.062*flake;
      ink=mix(ink,mineralPaint,mineral);
    }
    float gloss=1.-smoothstep(.27,.76,roughness);
    float rim=smoothstep(.47,.79,1.-nv);
    vec3 polished=mix(ink,reflection+diffuse*(.56+.22*uNight),metal*.76);
    polished+=gloss*(min(spec,vec3(.79))*.73+(.12+.41*rim)*reflection);
    result=mix(result,polished,uCastInk);
  }
  return mix(litBase,max(result,vec3(.0)),weight*(1.-uSnow*top));
}

// Rain collects in depressions on the ground, leaving porous grout matte.
// Mobile gets the same uneven darkening and a marker for lamp glints.
float pbrPaving(inout vec3 colour,vec3 p,float level,float px,float roughness){
  float wet=uWet*(1.-uSnow)*(1.-smoothstep(.054,.23,px));
  if(wet<.025||abs(p.y)>.24)return .4;
  wet*=1.-smoothstep(.11,.345,shelterAt(p).a);
  float film=wet*smoothstep(.465,.662,level)*(1.-smoothstep(.61,.78,roughness));
  colour*=1.-.104*wet-.318*film;
  if(film<.058)return .4;
  float edge=fresnel5(normalize(uCamPos-p).y);
  colour+=mix(uFogColor,uSkyColor,.37)*(.033+.21*edge)*film*(1.-.91*uNight);
  // resolve.glsl reads this range as water depth in the reflection pass.
  return .26+.057*film;
}
`;
