import * as T from 'three';
import {retainDetail} from '../campus/detail.js';

// A top-down depth lookup in the direction of travel. A point (x,y,z)
// and the spot where its drop would hit a level road share coordinates
// (x,z) + y * slope. The highest surface along that ray catches the drop.
// Sun shadows turn with the clock and the diffuse shelter texture stores
// colour and obstruction, neither can locate a splash on a step or eave.
const vertex=/* glsl */ `
uniform vec2 slope;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  p.xz+=slope*p.y;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;

// 64 m wide, 64 m high. Keep 24 m of coverage on either side of the
// viewer. The grid step divides both texture sizes exactly so walking
// across a tile boundary cannot move an edge relative to a falling drop.
export function weatherHeights(renderer,roots,lite) {
  const origin=new T.Vector2(),slope=new T.Vector2();
  const map={value:null};
  const uniforms={tCover:map,coverOrigin:{value:origin},slope:{value:slope}};
  const eye=new T.OrthographicCamera(-32,32,32,-32,.25,64.25);
  eye.up.set(0,0,-1);
  const source=new T.Scene();
  const surface=new T.ShaderMaterial({
    glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:'void main(){}',
    colorWrite:false,side:T.DoubleSide,uniforms:{slope:uniforms.slope}
  });
  let target,valid=false;
  renderer.domElement.addEventListener('webglcontextrestored',()=>{valid=false;});
  function prepare(){
    const size=lite?320:512;
    const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
    depth.minFilter=depth.magFilter=T.NearestFilter;
    depth.name='Weather coverage';
    target=new T.WebGLRenderTarget(size,size,{
      format:T.RedFormat,depthTexture:depth,generateMipmaps:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter
    });
    map.value=depth;
    // Share the existing GPU buffers. These are fixed architecture and
    // street surfaces, independent of the camera-facing visibility list.
    for(const root of roots){
      root.updateMatrixWorld(true);
      root.traverse(o=>{
        if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.geometry.isInstancedBufferGeometry)return;
        const mesh=new T.Mesh(o.geometry,surface);
        retainDetail(mesh);
        mesh.matrixAutoUpdate=false;
        mesh.matrix.copy(o.matrixWorld);
        source.add(mesh);
      });
    }
  }
  function update(camera,wind,rain){
    const lean=rain?Math.min(.315,.036*wind.z):0;
    const sx=wind.x*lean,sz=wind.y*lean;
    const x=camera.x+camera.y*sx,z=camera.z+camera.y*sz;
    if(valid&&Math.abs(x-origin.x)<8&&Math.abs(z-origin.y)<8&&
      sx===slope.x&&sz===slope.y)return false;
    if(!target)prepare();
    slope.set(sx,sz);
    origin.set(Math.round(x/8)*8,Math.round(z/8)*8);
    eye.position.set(origin.x,64.25,origin.y);
    eye.lookAt(origin.x,0,origin.y);
    const previous=renderer.getRenderTarget(),auto=renderer.autoClear;
    valid=false;
    try{
      renderer.setRenderTarget(target);
      renderer.autoClear=true;
      renderer.render(source,eye);
      valid=true;
    }finally{
      renderer.autoClear=auto;
      renderer.setRenderTarget(previous);
    }
    return true;
  }
  return {uniforms,update};
}
