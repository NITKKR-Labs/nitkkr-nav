// An ordinary device file can be assigned to the active flight. Recognised
// clips can also be picked together. Keep File handles in memory only.
export function sourceSelection(files,flights,current){
  const byId=new Map(),items=Array.from(files||[]);
  for(const file of items){
    const id=Number((/^Flight\s+(\d{1,2})\b/i.exec(file.name)||/_(\d{4})\.[^.]+$/.exec(file.name))?.[1]);
    if(flights.some(f=>f.id===id)&&!byId.has(id))byId.set(id,file);
  }
  if(!byId.size&&items.length===1&&current)byId.set(current,items[0]);
  const id=byId.has(current)?current:byId.keys().next().value;
  return {byId,id};
}

const rad=Math.PI/180;
const smooth=(a,b,x)=>{
  const f=Math.max(0,Math.min((x-a)/(b-a),1));return f*f*(3-2*f);
};
// Control frames along the flight into the sports court. Corrections in
// metres east, up, south and degrees clockwise and up. The raw GPS path
// retains all the smaller motions in between. See flight-registration.md.
const entry=[
  [24,0,0,0,0,0],[42,.06,-.14,-.18,-.48,.4],[48,-.05,-.18,-.2,-.73,.28],
  [52,.15,-.16,-.15,-.74,.21],[56,.37,-.11,-.33,-.71,.25],
  [60,.30,-.12,-.27,-.56,.13],[68,-.12,-.22,-.11,-.20,-.05],
  [72,-.40,-.16,.12,-.08,-.02],[80,-.68,-.18,.07,-.68,.01],
  [84,-.85,-.2,-.15,-.7,-.05],[90,-.76,-.2,-.19,-1.31,-.11],
  [98,-.84,-.18,-.39,-1.3,-.3],[102,-.93,-.18,-.45,-.91,.27],
  [106,-1.19,-.84,-.41,-1.61,.45],[110,-1.3,-.84,-.43,-1.61,.45],
];
const launch=[
  [0,-2.81,.27,.62,-1.49,-.31],[4,-2.86,.84,.65,-1.55,-.05],
  [8,-2.85,1.26,.66,-1.32,-.73],[14,-2.64,1.41,.57,-1.2,-.5],
  [27,-.95,1.89,.17,-.64,-.24],[39,0,2.67,0,-.4,0],
  [51,0,2.67,0,-.4,0],[54,0,2.67,0,-.3,0],[64,0,2.67,0,-.3,0],
  [91,0,0,0,0,0],
];
const axes=['x','y','z','turn','pitch'];
export function followSurvey(view,id,t,split=false){
  const v={...view};
  if(id===4){
    const w=smooth(87,114,t)*(1-smooth(141,168,t));
    v.turn+=w;v.y+=.26*w;
  }
  const keys=id===8?entry:id===9?launch:null;
  if(keys&&t>=keys[0][0]&&t<=keys.at(-1)[0]){
    let i=1;
    while(i<keys.length-1&&keys[i][0]<t)i++;
    const a=keys[i-1],b=keys[i],w=smooth(a[0],b[0],t);
    for(let j=1;j<6;j++)v[axes[j-1]]+=a[j]+(b[j]-a[j])*w;
    v.y=Math.max(v.y,split?.125:.83);
  }
  return v;
}

// CSS clips the longer dimension to fill the viewport. Match the same
// principal point and pixel scale through a phone rotation. On a 1920 ×
// 1080 frame the estimated focal length is 1460 to 1480 pixels.
export function alignFlight(view,id,t,aspect,sourceAspect=16/9){
  const a=aspect>0?aspect:16/9;
  const v=followSurvey(view,id,t,true);
  const focal=id===8?1480-20*smooth(24,42,t):1480;
  v.fov=2*Math.atan(540/focal*Math.min(1,sourceAspect/a))/rad;
  return v;
}

// Own exactly one decoder and one temporary URL, even with 14 files.
// No server requests, metadata lookup or saved paths. Leaving the flight
// releases the selection. Changing chapters retains the other chosen clips.
export function createReferences({notify,onChange,getState}){
  let files=new Map(),screen=null,video=null,blob=null,mode='wipe',blocked=false,pending=null;
  function detach(){
    const el=video,old=blob;
    video=blob=pending=null;
    if(el){
      el.onloadedmetadata=null;el.onerror=null;
      el.pause();el.removeAttribute('src');el.load();el.hidden=true;
    }
    if(old)URL.revokeObjectURL(old);
  }
  function clear(){
    detach();files.clear();screen=null;mode='wipe';
  }
  function pause(){if(video&&!video.paused)video.pause();}
  function resume(){
    if(!video||!video.paused||pending||blocked||video.ended||video.seeking)return;
    const task=video.play();
    if(!task)return;
    pending=task;
    task.catch(err=>{
      // Some mobile browsers restrict playback even when muted. In that
      // case scrub at intervals without blocking the simulated flight.
      if(task===pending&&err?.name!=='AbortError')blocked=true;
    }).finally(()=>{if(task===pending)pending=null;});
  }
  function sync(){
    if(!video||video.readyState<1)return;
    const {time,rate,running}=getState();
    video.playbackRate=Math.min(2,rate);
    if(!running||rate>2)pause();
    const at=Math.min(time,video.duration);
    if(Math.abs(video.currentTime-at)>.001)video.currentTime=at;
    if(running&&rate<=2&&time<video.duration)resume();
  }
  function open(id){
    detach();
    if(!screen||!files.has(id))return;
    video=screen;blocked=false;
    video.muted=true;video.playsInline=true;video.hidden=false;
    const token=blob=URL.createObjectURL(files.get(id));
    video.onloadedmetadata=()=>{if(blob===token){sync();onChange();}};
    video.onerror=()=>{
      if(blob!==token)return;
      detach();files.delete(id);
      notify('Try a browser-compatible H.264 MP4 for this flight.');
      onChange();
    };
    video.src=token;
  }
  function choose(selection,el){
    clear();files=selection.byId;screen=el;
  }
  function advance(t,dt,rate){
    const next=t+dt*rate;
    if(!video||video.readyState<1||video.ended||t>=video.duration)return next;
    if(rate>2||blocked){
      pause();
      if(Math.abs(video.currentTime-next)>.25&&!video.seeking)video.currentTime=Math.min(next,video.duration);
      return next;
    }
    if(video.seeking)return t;
    resume();
    // Keep the model locked to the decoder during slow frames. Seek and
    // pause always update the simulation immediately, including at 8×.
    return video.paused?t:Math.max(t,video.currentTime);
  }
  return {open,clear,choose,detach,advance,sync,pause,
    toggle(){mode=mode==='wipe'?'inset':'wipe';},
    get count(){return files.size;},
    get mode(){return video?mode:'';},
    get aspect(){return video?.videoHeight?video.videoWidth/video.videoHeight:16/9;},
    get video(){return video;}};
}
