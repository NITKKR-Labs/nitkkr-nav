// A metre-scale contact shadow across the whole campus would spend
// most of its texels outside the view. Keep a second sun camera on the
// user. The distant pass continues to work in drone and map views.
import * as T from 'three';

const solidVertex=/* glsl */`
void main(){
  vec4 p=vec4(position,1.);
  #ifdef USE_INSTANCING
  p=instanceMatrix*p;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*p;
}`;
const leafVertex=/* glsl */`
in vec4 aDab,aRand;
out vec2 uvLeaf;
void main(){
  vec2 tile=vec2(mod(aDab.w,2.),floor(aDab.w*.5));
  vec2 v=uv;
  if(aDab.w<2.){
    if(aRand.x>.52)v.x=1.-v.x;
    if(aRand.y>.47)v.y=1.-v.y;
  }
  uvLeaf=(v+tile)*.5;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`;
const leafDepth=/* glsl */`
uniform sampler2D tCanopy;
in vec2 uvLeaf;
void main(){
  if(texture(tCanopy,uvLeaf).g<.379)discard;
}`;

// Shares geometry and full-precision matrices with the existing trees.
// Only a compact list of matrices is sent to the GPU when relighting.
function crownSet(wood,leaf,solid,foliage,scene){
  const max=Math.min(384,wood.count);
  const a=new T.InstancedMesh(wood.geometry,solid,max);
  const b=new T.InstancedMesh(leaf.geometry,foliage,0);
  a.frustumCulled=b.frustumCulled=false;
  b.instanceMatrix=a.instanceMatrix;
  a.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(a,b);
  if(!leaf.geometry.boundingSphere)leaf.geometry.computeBoundingSphere();
  const bounds=leaf.geometry.boundingSphere.clone();
  if(!wood.geometry.boundingSphere)wood.geometry.computeBoundingSphere();
  bounds.union(wood.geometry.boundingSphere);
  const matrices=wood.instanceMatrix.array;
  const spheres=new Float32Array(wood.count*4);
  const sphere=new T.Sphere(),matrix=new T.Matrix4();
  for(let i=0;i<wood.count;i++){
    matrix.fromArray(matrices,i*16);
    sphere.copy(bounds).applyMatrix4(matrix);
    sphere.center.toArray(spheres,i*4);
    spheres[i*4+3]=sphere.radius+.23;
  }
  return frustum=>{
    let n=0;
    for(let i=0;i<wood.count&&n<max;i++){
      sphere.center.fromArray(spheres,i*4);sphere.radius=spheres[i*4+3];
      if(!frustum.intersectsSphere(sphere))continue;
      const src=i*16,dst=n*16,target=a.instanceMatrix.array;
      for(let j=0;j<16;j++)target[dst+j]=matrices[src+j];
      n++;
    }
    a.visible=b.visible=n>0;
    a.count=b.count=n;
    if(n){
      a.instanceMatrix.clearUpdateRanges();
      a.instanceMatrix.addUpdateRange(0,n*16);
      a.instanceMatrix.needsUpdate=true;
    }
    return n;
  };
}

export function localShade(renderer,field,solids,trees,quality){
  const u=field.uniforms;
  const atlas={ultra:3072,high:2048,medium:1280,low:768};
  const size=atlas[quality]||0;
  const radius=quality==='low'?16:quality==='medium'?26:34;
  const stats={size,radius,count:0,trees:0,equipment:0};
  // A shadow sampler still requires a complete comparison texture on
  // ANGLE even if all lookups are skipped at run time.
  const disabled=new T.DepthTexture(1,1,T.UnsignedIntType);
  disabled.compareFunction=T.LessEqualCompare;
  disabled.needsUpdate=true;
  renderer.initTexture(disabled);
  u.tCloseLight.value=disabled;
  if(!size)return {stats,update(){}};
  const d=new T.DepthTexture(size,size,T.UnsignedIntType);
  d.compareFunction=T.LessEqualCompare;
  d.magFilter=d.minFilter=T.LinearFilter;
  const shadow=new T.WebGLRenderTarget(size,size,{
    format:T.RedFormat,depthTexture:d,generateMipmaps:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  const eye=new T.OrthographicCamera(-radius,radius,radius,-radius,.125,306);
  const grove=new T.Scene();
  const base={side:T.DoubleSide,glslVersion:T.GLSL3,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.3,polygonOffsetUnits:1.5};
  const bare=new T.ShaderMaterial({...base,vertexShader:solidVertex,fragmentShader:'void main(){}'});
  const spray=new T.ShaderMaterial({...base,vertexShader:leafVertex,fragmentShader:leafDepth,uniforms:{tCanopy:u.tCanopy}});
  const sets=[];
  for(let i=0;i<trees.children.length;i+=3)sets.push(crownSet(trees.children[i],trees.children[i+2],bare,spray,grove));
  const oldSun=new T.Vector3(),last=new T.Vector3(),center=new T.Vector3();
  const frustum=new T.Frustum(),view=new T.Matrix4();
  let texel=2*radius/size;
  // Temporary objects only enter this near shadow pass. Pitches use a
  // shared opaque batch and a separate transparent net. Reuse the batch's
  // vertex storage so showing the team never builds a second set of posts.
  let time=-Infinity,dirty=false;
  function equipment(mesh){
    const item=new T.Mesh(mesh.geometry,bare);
    item.matrixAutoUpdate=false;
    item.visible=false;
    grove.add(item);
    function show(value){
      if(item.visible===value)return;
      if(value){
        mesh.updateWorldMatrix(true,false);
        item.matrix.copy(mesh.matrixWorld);
        item.matrixWorldNeedsUpdate=true;
      }
      item.visible=value;
      stats.equipment+=value?1:-1;
      dirty=true;
    }
    return {show,dispose(){show(false);item.removeFromParent();}};
  }
  const settings=u.uCloseLight.value;
  function update(cam){
    const p=cam.position,sun=u.uSunDir.value;
    if(p.y>76||sun.y<.035){settings.x=0;return;}
    const moved=last.distanceToSquared(p),turn=oldSun.dot(sun);
    if(!dirty&&stats.count&&moved<27&&turn>.9994&&(turn>.999998||performance.now()-time<146)) {
      settings.x=1/size;
      return;
    }
    time=performance.now();
    last.copy(p);oldSun.copy(sun);
    center.copy(p);
    center.y=Math.min(28,Math.max(2.5,p.y));
    eye.matrixAutoUpdate=eye.matrixWorldAutoUpdate=true;
    eye.position.copy(center).addScaledVector(sun,222);
    eye.lookAt(center);eye.updateMatrixWorld();
    const v=eye.matrixWorldInverse.elements;
    // Lock the light-space grid to the world to keep thin branches stable
    // when walking. Avoid rounding the direction itself at clock changes.
    v[12]=Math.round(v[12]/texel)*texel;
    v[13]=Math.round(v[13]/texel)*texel;
    eye.matrixWorld.copy(eye.matrixWorldInverse).invert();
    eye.matrixAutoUpdate=false;eye.matrixWorldAutoUpdate=false;
    view.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    frustum.setFromProjectionMatrix(view);
    stats.trees=0;
    for(const gather of sets)stats.trees+=gather(frustum);

    const target=renderer.getRenderTarget(),auto=renderer.autoClear;
    const prev=solids.overrideMaterial;
    try{
      renderer.setRenderTarget(shadow);
      renderer.autoClear=true;
      solids.overrideMaterial=bare;
      renderer.render(solids,eye);
      renderer.autoClear=false;
      renderer.render(grove,eye);
    }finally{
      solids.overrideMaterial=prev;
      renderer.autoClear=auto;
      renderer.setRenderTarget(target);
    }
    u.tCloseLight.value=d;
    u.uCloseProject.value.copy(view);
    settings.set(1/size,texel/306,quality==='low'?1:0);
    stats.count++;
    dirty=false;
  }
  function level(grade){
    // Focus the existing atlas to match the selected texel size at the
    // feet. The campus pass covers the outer fringe. Resizing a large
    // comparison texture mid-stride can stall a tile-based GPU.
    const next=Math.min(radius,34*size/atlas[grade]);
    if(stats.radius===next)return;
    stats.radius=next;
    eye.left=eye.bottom=-next;eye.right=eye.top=next;
    eye.updateProjectionMatrix();
    texel=2*next/size;
    dirty=true;
  }
  return {stats,update,equipment,level,invalidate(){dirty=true;}};
}
