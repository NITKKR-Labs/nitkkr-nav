import {bakeLightPixels} from './light-bake.js';

// The worker never imports the world, which would lay out another campus.
// A copy of the byte classifications lets it trace walls independently.
export async function prepareLightPixels(input,serial=false) {
  if(serial||typeof Worker==='undefined')return bakeLightPixels(input);
  const pixels=await new Promise(resolve=>{
    let worker,timer;
    function finish(result){
      clearTimeout(timer);
      if(worker){
        worker.onmessage=worker.onerror=worker.onmessageerror=null;
        worker.terminate();
      }
      resolve(result);
    }
    try{
      worker=new Worker(new URL('./light-bake-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>finish(
        data instanceof Uint8Array&&data.length===input.N*input.N*4?data:null);
      worker.onerror=worker.onmessageerror=event=>{
        event.preventDefault?.();
        finish(null);
      };
      // A stalled fetch must not keep the opening screen waiting forever.
      timer=setTimeout(()=>finish(null),10000);
      const land=input.land.slice();
      worker.postMessage({...input,land},[land.buffer]);
    }catch{finish(null);}
  });
  return pixels??bakeLightPixels(input);
}
