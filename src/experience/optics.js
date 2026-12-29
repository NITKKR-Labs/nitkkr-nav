import * as THREE from 'three';
import disc from './sun-visibility.glsl?raw';
import scatter from './atmosphere.glsl?raw';
import baseResolve from './resolve.glsl?raw';
import focusPlane from './focus.glsl?raw';
import defocus from './bokeh.glsl?raw';
import illustration from './illustration.glsl?raw';
import {wetLamps} from './wet-lamps.js';
import {puddleWaves,waveField} from './puddle-waves.js';
const resolve=baseResolve.replace('/* Art passes */',illustration).replace('/* Water contact */',puddleWaves);

const screen = `
out vec2 vUv;
void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`;
const glare = `
in vec2 vUv; out vec4 outColor;
uniform sampler2D tHdr;
uniform vec2 pixel;
uniform float exposure;
void main() {
  vec3 t=texture(tHdr,vUv+pixel).rgb+texture(tHdr,vUv-pixel).rgb+texture(tHdr,vUv+pixel*vec2(1.,-1.)).rgb+texture(tHdr,vUv+pixel*vec2(-1.,1.)).rgb;
  // The widest mip covers hundreds of source pixels. Prevent an invalid
  // sample or half-float overflow from bleeding through the entire chain.
  vec3 c=clamp(t*.25,vec3(0.),vec3(2048.));
  if(any(isnan(t))||any(isinf(t)))c=vec3(0.);
  float l=max(c.r,max(c.g,c.b))*exposure;
  outColor=vec4(c*smoothstep(.37,1.34,l),1.);
}`;
const uniform=value=>({value});
const v2=()=>uniform(new THREE.Vector2(1,1));

export function createFrame(renderer,field,{quality='medium',phone=false}={}) {
  const gl=renderer.getContext();
  const hdr=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');
  const type=hdr?THREE.HalfFloatType:THREE.UnsignedByteType;
  const target=(extras={})=>new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false,...extras});
  const hasLight=hdr && quality!=='low';
  const msaa=quality==='ultra' ? Math.min(4,renderer.capabilities.maxSamples):0;
  const depth=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  const src=target({depthBuffer:true,depthTexture:depth,samples:msaa});
  const visibility=target({minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const indirect=target({minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const blur=target({generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  // These targets stay unallocated during normal play. The focus probe uses
  // bytes, including on phones without floating point colour attachments.
  const picture=target({type:THREE.UnsignedByteType});
  const plane=target({type:THREE.UnsignedByteType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const street=wetLamps(phone||quality==='low');
  waveField(field,phone||quality==='low');
  const values={...field.uniforms,...street.uniforms,
    tPicture:uniform(picture.texture),tPlane:uniform(plane.texture),
    eyeFocus:uniform(false),eyes:uniform(new Float32Array(8*4)),eyeCount:uniform(0),
    priorLens:uniform(new THREE.Matrix4()),shutter:uniform(0),
    discSamples:uniform(phone||quality==='low'?16:quality==='medium'?24:quality==='high'?36:48),
    tDisk:uniform(visibility.texture), tHdr:uniform(src.texture), tDepth:uniform(depth), tIndoor:uniform(depth), roomProjection:uniform(new THREE.Matrix4()), tLight:uniform(indirect.texture), tBloom:uniform(blur.texture),
    pixel:v2(), lpixel:v2(), focal:v2(), lensCentre:v2(), toWorld:uniform(new THREE.Matrix3()),
    nearClip:uniform(.1), farClip:uniform(40000), taps:uniform(quality==='ultra'?16:quality==='high'?12:8),
    tint:uniform(new THREE.Vector3(1,1,1))};
  const frame={hdr,rtScene:src,rtLight:indirect,rtBloom:blur,auto:true,dynamic:1,features:hasLight,msaa,
    eyeFocus:false,focusEyes:null,rtFocus:plane,shutter:0};
  const scalars={
    exposure:1,ev:0,dark:0,bloom:phone?0:.15,night:0, lamp:0,paint:0,reflection:hasLight?.76:0,
    indoor:0,indoors:0,bounce:hasLight?.82:0,ao:hasLight?.88:0,shafts:hasLight?1:0,
    contrast:1.062,sharpen:.17,grain:.008,style:0,styleStrength:1,sat:.964,vignette:.21,indirect:hasLight?1:0,
    wetLens:0,fxaa:msaa?0:.82,blur:0,focus:8,dust:.15
  };
  Object.assign(frame,scalars);
  for(const name in scalars)values[name]=uniform(scalars[name]);
  const material=(fragmentShader,name)=>new THREE.ShaderMaterial({
    name,vertexShader:screen,fragmentShader,uniforms:values,glslVersion:THREE.GLSL3,
    depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,
  });
  const aperture=material(disc,'Sun visibility');
  const light=material(scatter,'Scattered light');
  const display=material(resolve,'Camera');
  display.defines.ROAD_LAMP_LIMIT=street.limit;
  const motion=!phone&&quality!=='low';
  if(motion)display.defines.TRAVEL_BLUR=1;
  const prior=new THREE.Matrix4(),lastEye=new THREE.Vector3(),lastLook=new THREE.Quaternion();
  let lastFocal=0;
  frame.cut=()=>{lastFocal=0;};
  const lock=material(focusPlane,'Eye focus');
  const portrait=material(defocus,'Depth of field');
  frame.releaseLens=()=>{picture.setSize(1,1);frame.eyeFocus=false;frame.blur=0;};
  const bloom=material(glare,'Highlights');
  const post=new THREE.Scene(), lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const full=new THREE.Mesh(shape,display);
  full.frustumCulled=false;
  post.add(full);
  const size=new THREE.Vector2();
  const baseTaps=values.taps.value;
  let auxiliary=false;
  // Count mirrors, shadow refreshes and other auxiliary passes separately
  // from the main view so both readings have a well-defined meaning.
  frame.beginFrame=(load=0)=>{
    renderer.info.autoReset=false;
    renderer.info.reset();
    auxiliary=true;
    frame.load=load;
  };
  frame.load=0;
  function fit(){
    renderer.getDrawingBufferSize(size);
    const w=Math.max(1,size.x),h=Math.max(1,size.y);
    src.setSize(w,h);
    const factor=(quality==='ultra'?.67:quality==='medium'?.43:.5)*(1-.16*frame.load);
    if(hasLight) indirect.setSize(Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)));
    blur.setSize(Math.max(1,w>>2),Math.max(1,h>>2));
    values.pixel.value.set(1/w,1/h);
    values.lpixel.value.set(1/indirect.width,1/indirect.height);
  }
  const pass=(m,rt)=>{
    renderer.setRenderTarget(rt);
    full.material=m;
    renderer.render(post,lens);
  };
  renderer.info.autoReset=false;
  frame.stats={};
  frame.setRoom=uniforms=>{
    values.uSunDir=uniforms?.uSunDir||field.uniforms.uSunDir;
    values.tIndoor.value=uniforms?.tIndoor.value||depth;
    values.roomProjection.value=uniforms?.roomProjection.value||new THREE.Matrix4();
  };
  frame.tint=values.tint.value;
  frame.update=()=>{};
  frame.render=(scene,camera)=>{
    fit();
    for(const k in scalars)values[k].value=frame[k];
    values.taps.value=frame.load>.5?Math.min(8,baseTaps):baseTaps;
    if(frame.sharpen>0)values.sharpen.value=Math.min(.85,frame.sharpen+.16*frame.load);
    values.night.value=frame.dark;
    values.exposure.value=frame.exposure*2**frame.ev;
    values.nearClip.value=camera.near;
    values.farClip.value=camera.far;
    values.focal.value.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
    // A shifted perspective keeps the ground in frame without leaning
    // distant players. Unproject light rays through that same optical axis.
    const projection=camera.projectionMatrix.elements;
    values.lensCentre.value.set(.5-.5*projection[8],.5-.5*projection[9]);
    values.toWorld.value.setFromMatrix4(camera.matrixWorld);
    street.update(camera,field.roadLamps,frame.indoors<.5&&values.uWet.value>.03&&values.uNight.value>.035);
    if(motion){
      const compatible=lastFocal>0&&Math.abs(lastFocal-projection[5])<.105&&
        lastEye.distanceToSquared(camera.position)<2.25&&Math.abs(lastLook.dot(camera.quaternion))>.993;
      values.shutter.value=compatible&&frame.blur===0&&frame.features?frame.shutter:0;
      if(values.shutter.value>0)values.priorLens.value.multiplyMatrices(prior,camera.matrixWorld);
      prior.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      lastFocal=projection[5];
      lastEye.copy(camera.position);
      lastLook.copy(camera.quaternion);
      frame.stats.shutter=values.shutter.value;
    }
    const lights=hasLight&&frame.features&&(frame.ao+frame.shafts+frame.bounce>0);
    values.indirect.value=lights?1:0;
    if(!frame.features)values.reflection.value=0;
    // Three replaces its counters when the graphics context is restored.
    const info=renderer.info;
    const extraCalls=auxiliary?info.render.calls:0,extraTriangles=auxiliary?info.render.triangles:0;
    auxiliary=false;
    info.autoReset=false;
    info.reset();
    renderer.setRenderTarget(src);
    renderer.render(scene,camera);
    if(lights){pass(aperture,visibility);pass(light,indirect);}
    if(frame.bloom>0.)pass(bloom,blur);
    if(frame.blur>0){
      picture.setSize(size.x,size.y);
      values.eyeFocus.value=!!frame.eyeFocus;
      values.tPlane.value=frame.eyeFocus?plane.texture:src.texture;
      if(frame.eyeFocus){
        values.eyeCount.value=frame.focusEyes?.(camera,values.eyes.value)??0;
        pass(lock,plane);
      }
      pass(display,picture);
      pass(portrait,null);
    }else pass(display,null);
    Object.assign(frame.stats,info.render);
    frame.stats.totalCalls=frame.stats.calls+extraCalls;
    frame.stats.totalTriangles=frame.stats.triangles+extraTriangles;
  };
  // Explicit test hook. No readbacks, allocations or stalls during a walk.
  frame.checkHighlights=()=>{
    if(!hdr)return {hdr:false};
    const all=[];
    for(const [name,rt] of [['source',src],['highlights',blur]]){
      const data=new Uint16Array(rt.width*rt.height*4);
      renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,data);
      let count=0,peak=0;const examples=[];
      for(let i=0;i<data.length;i++){
        const v=data[i]&0x7fff;
        if(v>=0x7c00){
          count++;
          if(examples.length<4)examples.push([(i>>2)%rt.width,rt.height-1-Math.floor((i>>2)/rt.width),i%4,data[i]]);
        }else if(v>peak)peak=v;
      }
      all.push({name,width:rt.width,height:rt.height,count,peak:THREE.DataUtils.fromHalfFloat(peak),examples});
    }
    return all;
  };
  const programs=[display,...(hasLight?[light,aperture]:[]),bloom];
  // Queue programs while the CPU makes the remaining districts. The
  // final compileAsync below also covers late additions and GPU resets.
  let queued=false;
  frame.prepare=(scene,camera,...roots)=>{
    if(!renderer.extensions.has('KHR_parallel_shader_compile')||gl.isContextLost())return;
    if(!queued){
      fit();
      for(const m of programs){
        full.material=m;
        renderer.compile(post,lens);
      }
      queued=true;
    }
    const old=renderer.getRenderTarget();
    renderer.setRenderTarget(src);
    try{
      for(const root of roots)renderer.compile(root,camera,scene);
    }finally{renderer.setRenderTarget(old);}
    gl.flush();
  };
  frame.compile=async(scene,camera)=>{
    fit();
    const all=[];
    for(const m of programs){
      full.material=m;
      all.push(renderer.compileAsync(post,lens));
    }
    renderer.setRenderTarget(src);
    all.push(renderer.compileAsync(scene,camera));
    renderer.setRenderTarget(null);
    await Promise.all(all);
    // Three links in parallel but defers the first uniform and attribute
    // lookup. Query completed programs here, while the opening is on
    // screen, instead of synchronising with the GPU mid-turn.
    let start=performance.now();
    for(const program of renderer.info.programs){
      if(gl.isContextLost())return;
      if(program.isReady?.())program.getUniforms?.();
      if(performance.now()-start<15)continue;
      await new Promise(done=>setTimeout(done,0));
      start=performance.now();
    }
  };
  frame.dispose=()=>[shape,src,blur,indirect,bloom,display,light,visibility,aperture,lock,portrait,picture,plane].forEach(res=>res.dispose());
  return frame;
}
