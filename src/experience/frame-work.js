// A fast display can hide GPU saturation until the first missed refresh.
// Only raise quality with measured time to spare on both processors.
export function frameWork(renderer){
  const gl=renderer.getContext?.();
  const timer=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!timer)return gl?.fenceSync?fenceWork(gl):null;
  const n=14,cpu=new Float32Array(n),gpu=new Float32Array(n);
  let query=null,elapsed=0,count=0,script=0,wait=0,measuring=false;
  function clear(){
    if(query&&!gl.isContextLost()){
      if(measuring)gl.endQuery(timer.TIME_ELAPSED_EXT);
      gl.deleteQuery(query);
    }
    measuring=false;
    query=null;elapsed=count=wait=0;
  }
  function begin(dt){
    elapsed+=dt;
    // Read at most one completed query each interval, never wait for it.
    if(elapsed<.41||gl.isContextLost())return false;
    elapsed=0;
    if(query){
      if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
        if(++wait>=3)clear();
        return false;
      }
      const invalid=gl.getParameter(timer.GPU_DISJOINT_EXT);
      const time=invalid?0:gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
      gl.deleteQuery(query);query=null;wait=0;
      if(!(time>0&&time<500)){count=0;return false;}
      gpu[count%n]=time;cpu[count%n]=script;count++;
    }
    query=gl.createQuery();
    if(!query)return false;
    gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
    measuring=true;
    return true;
  }
  function end(ms){
    // A resize handled inside the frame may have cleared the sample.
    if(!measuring)return;
    measuring=false;
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    script=ms;
  }
  // Allow two outliers. Project full pixel cost onto the GPU even
  // though much of its actual work does not scale with resolution.
  function fits(hz,ratio){
    if(count<n)return false;
    const ms=1000/hz;
    let late=0;
    for(let i=0;i<n;i++){
      if(cpu[i]>.74*ms||gpu[i]*ratio*ratio>.76*ms)late++;
    }
    return late<=2;
  }
  return {begin,end,clear,fits};
}

// Browsers can withhold exact GPU timers. In those browsers sample an
// upper bound instead. One zero-time poll after returning to the browser
// checks whether the GPU finished early. Never spin, read pixels or wait
// for a fence. A late callback is deliberately counted against promotion.
function fenceWork(gl){
  const n=16,bounds=new Float32Array(n);
  let elapsed=0,count=0,fence=null,timeout,active=false;
  function release(){
    if(fence&&!gl.isContextLost())gl.deleteSync(fence);
    fence=null;
  }
  function clear(){
    clearTimeout(timeout);
    release();
    count=elapsed=0;active=false;
  }
  function begin(dt){
    elapsed+=dt;
    if(elapsed<.43||fence||gl.isContextLost())return false;
    elapsed=0;active=true;
    return true;
  }
  function end(cpu){
    if(!active)return;
    active=false;
    if(gl.isContextLost())return;
    const from=performance.now();
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!fence){count=0;return;}
    timeout=setTimeout(()=>{
      if(!fence||gl.isContextLost()){clear();return;}
      const state=gl.clientWaitSync(fence,0,0);
      const done=state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED;
      bounds[count++%n]=done?cpu+performance.now()-from:Infinity;
      release();
    },Math.max(0,6-cpu));
  }
  function fits(hz,ratio){
    if(count<n)return false;
    const limit=800/(hz*ratio*ratio);
    let late=0;
    for(const ms of bounds)if(ms>limit)late++;
    return late<=2;
  }
  return {begin,end,clear,fits};
}
