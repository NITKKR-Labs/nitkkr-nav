// A worker transfers just its finished RGBA buffer. A missing, blocked
// or stalled worker must always leave the synchronous path available.
export function requestPixels(spawn, input, length, transfer=[]) {
  return new Promise(resolve=>{
    let worker,timer;
    function finish(data){
      clearTimeout(timer);
      if(worker){
        worker.onmessage=worker.onerror=worker.onmessageerror=null;
        worker.terminate();
      }
      resolve(data instanceof Uint8Array&&data.length===length?data:null);
    }
    try{
      worker=spawn();
      worker.onmessage=({data})=>finish(data);
      worker.onerror=worker.onmessageerror=event=>{
        event.preventDefault?.();
        finish(null);
      };
      timer=setTimeout(()=>finish(null),10000);
      worker.postMessage(input,transfer);
    }catch{finish(null);}
  });
}
