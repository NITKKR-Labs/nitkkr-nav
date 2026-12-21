import * as THREE from 'three';

// XY tangent normal + measured greyscale albedo. Campus colour comes from
// the survey palette, never from projecting survey photographs on walls.
function texel(r,g,b) {
  const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1);
  t.needsUpdate=true;return t;
}
export function roadMaps(field) {
  const u={tAsphalt:{value:texel(128,128,58)},tPaving:{value:texel(128,128,106)},tRoughness:{value:texel(215,188,195)}, tDirt:field.ground.uniforms.tDirt};
  const loader=new THREE.TextureLoader();
  const ready=Promise.all([[u.tAsphalt,'asphalt'],[u.tPaving,'paving'],[u.tRoughness,'rough'],[field.uniforms.tFacade,'plaster']].map(async ([slot,src])=>{
    const folder=field.liteMaps&&src!=='rough'?'./world/lite/':'./world/';
    const texture=await loader.loadAsync(folder+src+'.jpg');
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.anisotropy=4;
    texture.colorSpace=THREE.NoColorSpace;
    slot.value.dispose();
    slot.value=texture;
  }));
  field.materialsReady=ready.catch(()=>false);
  field.roadUniforms=u;
  return u;
}

// A second layer of plaster pores, rough aggregate, mineral runs at the
// foot of a wall and a sheen on upward-facing wet surfaces. Keep this local
// to building materials with a world-space position and an opaque output.
const surface = /*glsl*/ `
vec3 weatherFinish(vec3 c, vec3 p) {
  vec3 n = normalize(cross(dFdx(p),dFdy(p)));
  vec3 a = abs(n);
  vec2 uv = (a.x>a.y && a.x>a.z) ? p.zy : a.z>a.y ? p.xy : p.xz;
  float dist = distance(uCamPos,p);
  float k = uRealism*(1.-smoothstep(45.,180.,dist));
  vec4 detail=texture(tFacade,uv*.38);
  float soot=texture(tFacade,uv*vec2(.11,.18)+.35).b;
  float leaks=texture(tNoise,uv*vec2(.032,.004)).r;
  float shade=clamp(.6+.76*detail.b, .65,1.2);
  float seep=clamp(4.*(.55-soot)+2.*(leaks-.59),0.,1.);
  float wall=1.-smoothstep(.1,.6,a.y);
  float rising=wall*(1.-smoothstep(.1,.85+leaks*.32,p.y));
  vec3 result = c * (shade * (.78+.42*soot));
  result*=1.+.33*dot(detail.rg-.46,vec2(.75,-1.));
  result*=1.-.135*seep-.21*rising-.16*uWet;
  result*=1.+.055*vec3(.6,.2,-.9)*seep;
  vec3 v=normalize(uCamPos-p);
  vec3 h=normalize(v+uSunDir);
  float glint=pow(max(0.,dot(n,h)),26.);
  result+=uSunColor*glint*(.018+.084*uWet)*sunAt(p);
  float sky=max(0.,n.y);
  result+=sky*uWet*uFogColor*.09;
  result=mix(result, vec3(.73,.8,.88)*(uSkyColor*.72+uSunColor*.32*sunAt(p)),sky*uSnow*.86);
  return mix(c,max(result,vec3(.0)),k);
}
`;
export function surfaceDetail(...roots) {
  const seen = new Set();
  for (const root of roots) root.traverse(o=>{
    const m=o.material, code=m?.fragmentShader;
    if (!m?.uniforms?.tFacade || !code || seen.has(m) || m.transparent || !code.includes('in vec3 vWorld;') || !code.includes('outC = vec4(applyFog(') || code.includes('texture(tFacade,')) return;
    seen.add(m);
    m.fragmentShader=code.replace('void main()',surface+'\nvoid main()').replace(/outC = vec4\(applyFog\((.*?), vWorld\), 0\.4\);/g,'outC = vec4(applyFog(weatherFinish($1, vWorld), vWorld), 0.4);');
  });
  return seen.size;
}
