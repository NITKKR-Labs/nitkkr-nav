// Resolution adapts only during continuous play, after discarding pauses and
// one-off compilation gaps. Hysteresis avoids reallocating targets every frame.
import {get,set,clamp} from '../ui/common.js';
export function managePixels({renderer,phone,quality,params,stepped}){
  const explicit=params.has('dpr');
  const device=()=>clamp(window.devicePixelRatio||1,.6,3);
  const cap=()=>quality==='ultra'?1.7:phone?1:quality==='low'?1:1.5;
  const budget=()=>quality==='ultra'?4500000:phone?1040000:quality==='high'?2950000:2073600;
  const ceiling=()=>explicit?clamp(Number(params.get('dpr'))||1,.5,2.5):Math.min(device(),cap(),Math.sqrt(budget()/Math.max(1,innerWidth*innerHeight)));
  let preference=explicit||stepped?1:clamp(+get('scale',1)||1,.5,1.35);
  let adaptive=!explicit&&!stepped&&!!get('adaptive',true);
  let scale=1,elapsed=0,count=0,great=0,slow=0,grace=3.7,rate=0;
  // Sample the browser clock while the loading screen is visible. The
  // renderer may be running at 30 Hz even with ample processing headroom.
  // Ignore startup stalls and let faster play revise the estimate upwards.
  let display=0,started=false,trial=null,plateau=0;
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
      // Require a cluster of real callbacks. A single quick pair or a
      // handful of expensive setup frames cannot establish the ceiling.
      if(intervals[12]<intervals[3]*1.12)display=1000/intervals[3];
    }
    requestAnimationFrame(pace);
  }
  function fit(){
    const desired=clamp(ceiling()*preference*scale,.51,2.5);
    if(Math.abs(desired-renderer.getPixelRatio())>.012)renderer.setPixelRatio(desired);
    renderer.setSize(innerWidth,innerHeight);
  }
  const floor=phone?.65:.6;
  function adapt(value){
    scale=clamp(Math.round(value*20)/20,floor,1);
    fit();grace=2.7;great=slow=0;
    count=elapsed=0;
  }
  function reset(){
    trial=null;plateau=0;
    adapt(1);
  }
  function update(dt,active){
    started=true;
    if(!Number.isFinite(dt)||dt<=0||dt>.32||!active||document.hidden){
      count=elapsed=0;great=slow=0;return;
    }
    elapsed+=dt;count++;grace-=dt;
    if(elapsed<1.4)return;
    rate=count/elapsed;elapsed=count=0;
    if(!adaptive||grace>0)return;
    if(display)display=Math.max(display,rate);
    const target=Math.min(phone?30:52,display||Infinity);
    if(trial){
      // Discard the resize window. Undo a cut if its measured gain is
      // negligible, and don't keep probing at the same workload.
      const before=trial;
      trial=null;
      if(rate<before.rate*1.06){
        plateau=before.rate;adapt(before.scale);
        return;
      }
    }
    if(plateau&&Math.abs(rate-plateau)>.15*plateau)plateau=0;
    const slowFrame=rate<target*.8;
    const headroom=rate>Math.min(phone?43:58,display?display*.94:Infinity);
    slow=slowFrame?slow+1:0;
    great=headroom?great+1:0;
    if(slow>=2&&scale>floor&&!plateau){
      trial={scale,rate};adapt(scale-(rate<target*.55?.2:.1));
    }else if(scale<1&&great>=4){
      adapt(scale+.1);
    }
  }
  return {update,fit,get rate(){return rate;},get auto(){return adaptive;},get scale(){return preference;},get active(){return preference*scale;},
    setAuto(enabled){adaptive=!!enabled;set('adaptive',adaptive);reset();},
    setScale(v){preference=clamp(+v,.5,1.35);set('scale',preference);reset();}};
}
