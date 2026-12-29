// Resolve the choice once for shaders, mesh budgets and shadow atlases.
// Only live budgets change in play. No GPU name, network or stored profile.
import {get,set,clamp} from '../ui/common.js';
import {frameWork} from './frame-work.js';

export function selectGraphics({preference,phone,cores,memory,textureSize,stepped,fixed}){
  if(['low','medium','high','ultra'].includes(preference))return {mode:preference,quality:preference};
  const tight=memory<=2||cores<=2||textureSize<=4096;
  let quality;
  if(stepped)quality=phone?'low':'high';
  else if(tight)quality='low';
  else if(phone)quality=cores>=6&&memory>=6&&textureSize>=8192?'medium':'low';
  else quality=cores<=4||memory<=4||textureSize<8192?'medium':'high';
  return {mode:fixed||stepped?quality:'auto',quality};
}

// Keep the main view responsive without reallocating buffers every frame.
// Skip pauses and isolated stalls. Use the distribution of intervals so
// alternating fast and late frames can't masquerade as a smooth average.
export function managePixels({renderer,phone,quality,params,stepped,automatic=false}){
  const explicit=params.has('dpr'),fixed=explicit||stepped;
  const mobileDetail=automatic&&phone&&quality!=='low';
  const cap=quality==='ultra'?1.7:mobileDetail?1.35:phone||quality==='low'?1:1.5;
  const budget=quality==='ultra'?4500000:phone?1040000:quality==='high'?2950000:2073600;
  let preference=fixed||automatic?1:clamp(+get('scale',1)||1,.5,1.35);
  let adaptive=!fixed&&(automatic||!!get('adaptive',true));
  const floor=automatic?(mobileDetail?.65:phone?.77:.65):phone?.65:.6;
  let width=0,height=0,scale=1,elapsed=0,count=0,great=0,slow=0,grace=automatic?1.1:3.7;
  let rate=0,p95=0,display=0,started=false,trial=null,plateau=0,changes=0;
  const buffer=new Float32Array(512);
  const maySharpen=automatic&&!fixed&&(mobileDetail||!phone&&quality==='high');
  let work=maySharpen?frameWork(renderer):null;
  let extra=1,rest=0,keepRate=0;
  if(maySharpen){
    renderer.domElement?.addEventListener('webglcontextlost',()=>{work=null;});
    renderer.domElement?.addEventListener('webglcontextrestored',()=>{
      work=frameWork(renderer);
      scale=Math.min(scale,1);suspend();fit();
    });
  }
  function measure(dt){
    if(!work||extra<=1||scale!==1||rest>0||trial||grace>0||dt<=0||dt>.25)return false;
    return work.begin(dt);
  }
  if(adaptive&&globalThis.requestAnimationFrame){
    let previous;
    const intervals=[];
    function pace(now){
      if(started)return;
      const ms=now-previous;
      previous=now;
      if(ms>3.5&&ms<45)intervals.push(ms);
      if(intervals.length<24){requestAnimationFrame(pace);return;}
      intervals.sort((a,b)=>a-b);
      if(intervals[12]<intervals[3]*1.12)display=1000/intervals[3];
    }
    requestAnimationFrame(pace);
  }
  function clear(){
    work?.clear();
    count=elapsed=great=slow=0;
  }
  function suspend(){
    clear();trial=null;plateau=0;
    grace=automatic?1.05:2.7;
  }
  function fit(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const device=clamp(window.devicePixelRatio||1,.6,3);
    const ceiling=explicit?clamp(Number(params.get('dpr'))||1,.5,2.5):
      Math.min(device,cap,Math.sqrt(budget/(w*h)));
    if(width&&(width!==w||height!==h)){
      suspend();
      scale=Math.min(scale,1);
    }
    // Leave a hard cap on the full set of colour, depth and lighting
    // targets, including when devicePixelRatio changes between screens.
    if(maySharpen){
      const limit=Math.min(phone?Math.min(device,1.56):1.7,Math.sqrt((phone?1160000:4050000)/(w*h)));
      extra=clamp(Math.floor(20*limit/ceiling)/20,1,phone?1.15:1.2);
      scale=Math.min(scale,extra);
    }
    const desired=clamp(ceiling*preference*scale,explicit?.5:.51,2.5);
    if(w===width&&h===height&&Math.abs(desired-renderer.getPixelRatio())<.012)return;
    width=w;height=h;
    // The canvas is full-screen in CSS. Update width, height and DPR in
    // one allocation, even on a portrait-to-landscape orientation change.
    if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(w,h,desired);
    else{
      if(Math.abs(desired-renderer.getPixelRatio())>.012)renderer.setPixelRatio(desired);
      renderer.setSize(w,h);
    }
  }
  function adapt(value){
    const next=clamp(Math.round(value*20)/20,floor,extra);
    if(next!==scale)changes++;
    scale=next;
    fit();grace=scale>1?.55:automatic?1.58:2.7;clear();
  }
  function reset(){
    trial=null;plateau=0;adapt(1);
  }
  function update(dt,active){
    started=true;
    if(!Number.isFinite(dt)||dt<=0||dt>.32||!active||document.hidden){
      clear();return;
    }
    elapsed+=dt;buffer[count++]=dt*1000;grace-=dt;rest=Math.max(0,rest-dt);
    if(count<buffer.length&&elapsed<(automatic?.96:1.4))return;
    // A turn can finish partway through a sample window. Avoid cutting
    // the resolution as a clear stretch of the path comes back in view.
    let tail=0;
    const end=Math.ceil(count*.31);
    for(let i=count-end;i<count;i++)tail+=buffer[i];
    const times=buffer.subarray(0,count).sort();
    p95=times[Math.ceil(count*.95)-1];
    rate=count/elapsed;
    const p85=times[Math.floor(count*.85)];
    const quick=times[Math.floor(count*.14)];
    elapsed=count=0;
    if(!adaptive)return;
    // A startup sequence can be capped at 30 Hz even on a faster screen.
    if(display)display=Math.max(display,rate);
    if(automatic&&quick<19)display=Math.max(display,Math.min(60,1000/quick));
    if(grace>0)return;
    const goal=automatic?(phone?45:60):(phone?30:52);
    const target=Math.min(goal,display||Infinity);
    if(scale>1){
      // Protect the rate we had before promotion, including fast screens.
      // Back out promptly. Do not repeatedly probe the same busy view.
      const late=rate<keepRate*.94||p85>1260/keepRate;
      slow=late?slow+1:0;
      if(slow>=2||rate<keepRate*.77){
        rest=38;
        adapt(1);
      }
      return;
    }
    if(trial){
      const before=trial;trial=null;
      // A resolution change cannot remove a CPU cap or a display cap.
      // Roll back once, then wait for a material change to the workload.
      if(rate<before.rate*1.06&&(!automatic||p95>=before.p95*.89)){
        plateau=before.rate;adapt(before.scale);
        return;
      }
    }
    if(plateau&&Math.abs(rate-plateau)>.15*plateau)plateau=0;
    const late=automatic&&p85>1470/target&&rate<target*.972;
    const slowFrame=(rate<target*(automatic?.87:.8)||late)&&(!automatic||tail*target>1030*end);
    const headroom=rate>Math.min(phone?43:58,display?display*.94:Infinity)&&
      (!automatic||p85<1280/target);
    slow=slowFrame?slow+1:0;
    great=headroom?great+1:0;
    if(slow>=2&&scale>floor&&!plateau){
      trial={scale,rate,p95};
      const step=automatic?(rate<target*.72?.25:rate<target*.84?.15:.1):(rate<target*.55?.2:.1);
      adapt(scale-step);
    }else if(scale<1&&great>=(automatic?5:4)){
      adapt(Math.min(1,scale+.1));
    }else if(work&&scale===1&&extra>1&&!rest&&great>=6){
      const hz=Math.max(display||60,60);
      const aim=Math.min(hz,display||60);
      if(rate>=aim*.974&&p95<1230/aim&&work.fits(hz,extra)){
        keepRate=aim;
        adapt(extra);
      }
    }
  }
  return {update,fit,suspend,measure,measured:ms=>work?.end(ms),get rate(){return rate;},get p95(){return p95;},
    get auto(){return adaptive;},get scale(){return preference;},get active(){return preference*scale;},
    get changes(){return changes;},get load(){return automatic?clamp((1-scale)/.35,0,1):0;},
    setAuto(enabled){if(fixed||automatic)return;adaptive=!!enabled;set('adaptive',adaptive);reset();},
    setScale(v){if(fixed||automatic)return;preference=clamp(+v,.5,1.35);set('scale',preference);reset();}};
}
