import {DataTexture,LinearFilter} from 'three';
import {shelterFaces,bakeShelter} from './shelter-bake.js';

// Start once the architecture is complete. The bake can overlap the
// trees, lamps and animation rig. Keep a local fallback for file previews
// and browsers where the module worker is unavailable.
export async function prepareShelter(field,roots,serial=false){
  const u=field.uniforms,{x,y}=u.uExtentMin.value;
  const size=u.tMap.value.image.width;
  const faces=shelterFaces(roots,x,y);
  let result;
  if(!serial && typeof Worker!=='undefined'){
    result=await new Promise(resolve=>{
      let worker,timer;
      const finish=atlas=>{
        clearTimeout(timer);
        worker?.terminate();
        resolve(atlas);
      };
      try{
        worker=new Worker(new URL('./shelter-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>finish(data);
        worker.onerror=worker.onmessageerror=e=>{e.preventDefault?.();finish(null);};
        timer=setTimeout(()=>finish(null),4500);
        worker.postMessage({faces,size});
      }catch{finish(null);}
    });
  }
  const {data,width,height,count}=result??bakeShelter(faces,size);
  const map=new DataTexture(data,width,height);
  map.name='Shelter';
  map.minFilter=map.magFilter=LinearFilter;
  map.needsUpdate=true;
  u.tShelter.value=map;
  return {pages:count,bytes:data.byteLength,faces:faces.length/10};
}
