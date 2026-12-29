// Resolve the choice once for shaders, mesh budgets and shadow atlases.
// Only live budgets change in play. No GPU name, network or stored profile.
import {get,set,clamp} from '../ui/common.js';
import {frameWork} from './frame-work.js';
import {fitsSamples,samplePixels} from './sampling.js';

// Public preferences are independent of the internal asset budgets.
// Old High and Balanced choices both keep the detailed art pack.
export function graphicsChoice(value){
  if(value==='ultra')return 'ultra';
  return ['medium','high','balanced'].includes(value)?'balanced':'auto';
}

export function selectGraphics({preference,phone,cores,memory,textureSize,stepped,fixed}){
  if(preference==='balanced')return {mode:'balanced',quality:'high'};
  // Fixed captures and recovery links can still request an asset pack.
  if(['low','medium','high','ultra'].includes(preference))return {mode:preference,quality:preference};
  const tight=memory>0&&memory<=2||textureSize>0&&textureSize<=4096;
  let quality;
  if(stepped)quality=phone?'low':'high';
  else if(tight)quality='low';
  // Memory may be rounded or absent. Start a capable touch device with
  // the same assets as desktop and let sustained performance decide.
  else if(cores>0&&cores<=4||textureSize<8192||phone&&!cores)quality='medium';
  else quality='high';
  return {mode:fixed||stepped?quality:'auto',quality};
}

// Keep the main view responsive without reallocating buffers every frame.
// Skip pauses and isolated stalls. Use the distribution of intervals so
// alternating fast and late frames can't masquerade as a smooth average.
export function managePixels({renderer,phone,quality,params,stepped,automatic=false}){
  const explicit=params.has('dpr'),fixed=explicit||stepped;
  const mobileDetail=automatic&&phone&&quality!=='low';
  const cap=phone?{low:1,medium:1.35,high:1.5,ultra:1.55}[quality]:
    quality==='ultra'?1.7:quality==='low'?1:1.5;
  const budget=phone?1040000:quality==='ultra'?4500000:quality==='high'?2950000:2073600;
  let preference=fixed||automatic?1:clamp(+get('scale',1)||1,.5,1.35);
  let adaptive=!fixed&&(automatic||!!get('adaptive',true));
  const floor=automatic?(mobileDetail?.65:phone?.77:.65):phone?.65:.6;
  let width=0,height=0,scale=1,elapsed=0,count=0,great=0,slow=0,grace=automatic?1.1:3.7;
  let rate=0,p95=0,worst=0,windows=0,display=0,started=false,trial=null,plateau=0,changes=0;
  const buffer=new Float32Array(512);
  const maySharpen=automatic&&!fixed&&(quality==='medium'||quality==='high');
  let work=maySharpen?frameWork(renderer):null;
  let extra=1,rest=0,keepRate=0,relearn=false,played=0,probe=true;
  let supported=[],candidates=[],samples=0,failed=Infinity,needsFit=false;
  let previousStep=0,hold=0,previousDpr=0;
  if(maySharpen){
    renderer.domElement?.addEventListener('webglcontextlost',()=>{work?.clear();work=null;samples=0;});
    renderer.domElement?.addEventListener('webglcontextrestored',()=>{
      work=frameWork(renderer);
      scale=Math.min(scale,1);rest=15;suspend();fit();
    });
  }
  // Counts are descending. Stop probing once every available step has
  // been ruled out. Resizing recalculates the options for the new screen.
  const canImprove=()=>extra>1||candidates[candidates.length-1]<failed;
  function measure(dt){
    if(!work||!probe||samples||!canImprove()||scale!==1||rest>0||trial||grace>0||dt<=0||dt>.25)return false;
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
    previousStep=hold=0;
    relearn=automatic;
    grace=automatic?1.05:2.7;
  }
  function allowSamples(counts){
    if(!maySharpen)return;
    supported=counts;
    needsFit=true;
    fit();
  }
  function fit(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const device=clamp(window.devicePixelRatio||1,.6,3);
    let ceiling=explicit?clamp(Number(params.get('dpr'))||1,.5,2.5):
      Math.min(device,cap,Math.sqrt(budget/(w*h)));
    // On a large handset one more row of pixels can put 4x coverage
    // just out of budget. Keep it available within an 8% linear margin.
    if(mobileDetail&&supported[0]===4){
      const covered=Math.sqrt(samplePixels(4,true)/(w*h));
      if(covered>.92*ceiling)ceiling=Math.min(ceiling,covered);
    }
    const resized=width&&(width!==w||height!==h||previousDpr!==device);
    if(resized){
      suspend();
      failed=Infinity;
      scale=Math.min(scale,1);
    }
    previousDpr=device;
    // Leave a hard cap on the full set of colour, depth and lighting
    // targets, including when devicePixelRatio changes between screens.
    if(maySharpen&&(resized||needsFit||!width)){
      needsFit=false;
      candidates=supported.filter(n=>fitsSamples(Math.floor(w*ceiling),Math.floor(h*ceiling),n,phone));
      if(samples&&!candidates.includes(samples)){samples=0;changes++;clear();}
      const limit=Math.min(phone?Math.min(device,1.7):1.7,Math.sqrt((phone?1160000:4050000)/(w*h)));
      extra=clamp(Math.floor(20*limit/ceiling)/20,1,phone?1.15:1.2);
      scale=Math.min(scale,extra);
    }
    const upper=phone&&!explicit&&quality==='ultra'?Math.sqrt(budget/(w*h)):2.5;
    const desired=clamp(ceiling*preference*scale,explicit?.5:Math.min(ceiling,.51),upper);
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
    played+=dt;elapsed+=dt;buffer[count++]=dt*1000;grace-=dt;rest=Math.max(0,rest-dt);hold=Math.max(0,hold-dt);
    if(count<buffer.length&&elapsed<(automatic?.96:1.4))return;
    // A turn can finish partway through a sample window. Avoid cutting
    // the resolution as a clear stretch of the path comes back in view.
    let tail=0;
    const end=Math.ceil(count*.31);
    for(let i=count-end;i<count;i++)tail+=buffer[i];
    const times=buffer.subarray(0,count).sort();
    p95=times[Math.ceil(count*.95)-1];
    worst=times[count-1];windows++;
    rate=count/elapsed;
    const p85=times[Math.floor(count*.85)];
    const quick=times[Math.floor(count*.14)];
    elapsed=count=0;
    if(!adaptive)return;
    // A startup sequence can be capped at 30 Hz even on a faster screen.
    // Relearn a capped refresh after a display switch or resume. A
    // single missed refresh cannot lower the cadence we protect.
    // After a rotation, first rule out the cost of the enhanced view.
    // Otherwise an overloaded 60 Hz phone can be mistaken for a 30 Hz one.
    if(relearn&&rate>27&&p95*rate<1060&&quick*rate>935&&
      (!(samples||scale>1)||rate>=Math.min(keepRate*.94,58))){
      display=rate;
      if(keepRate)keepRate=phone?Math.min(60,rate):rate;
      relearn=false;
    }else if(display)display=Math.max(display,rate);
    if(automatic&&quick<19)display=Math.max(display,Math.min(60,1000/quick));
    if(grace>0)return;
    const goal=automatic?60:phone?55:52;
    const target=Math.min(goal,display||Infinity);
    // Frame intervals are already available. Don't issue timing queries
    // when they couldn't authorize an upgrade, including a CPU plateau.
    if(work){
      const stable=rate>=target*.94&&p95<1350/target;
      if(!stable&&probe)work.clear();
      probe=stable;
    }
    if(samples||scale>1){
      // Protect the rate we had before promotion, including fast screens.
      // Back out promptly. Do not repeatedly probe the same busy view.
      if(p95*rate<1080)keepRate=Math.max(keepRate,phone?Math.min(rate,60):rate);
      const late=phone?rate<keepRate*.82||p85>1460/keepRate:
        keepRate>75?rate<keepRate*.94||p85>1260/keepRate:rate<keepRate*.90||p85>1350/keepRate;
      slow=late?slow+1:0;
      if(slow>=2||rate<keepRate*(phone?.75:.77)){
        if(samples){
          // A failed 4x trial can still leave room for 2x or a smaller
          // resolution boost. Avoid retrying the same load on a loop.
          failed=samples;samples=0;changes++;
        }
        rest=38;
        adapt(1);
      }
      return;
    }
    if(trial){
      const before=trial;trial=null;
      // A resolution change cannot remove a CPU cap or a display cap.
      // Roll back once, then wait for a material change to the workload.
      if(rate<before.rate*1.06&&(!automatic||(rate>=before.rate*.89&&p95>=before.p95*.89))){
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
    if(previousStep>0&&great>=4)previousStep=0;
    if(slow>=2&&scale>floor&&!plateau){
      if(previousStep>0&&automatic){
        const steady=previousStep;
        previousStep=0;hold=45;
        adapt(steady);
        return;
      }
      trial={scale,rate,p95};
      const step=automatic?(rate<target*.72?.25:rate<target*.84?.15:.1):(rate<target*.55?.2:.1);
      adapt(scale-step);
    }else if(scale<1&&!hold&&great>=(automatic?5:4)){
      if(automatic)previousStep=scale;
      adapt(Math.min(1,scale+.1));
    }else if(work&&scale===1&&canImprove()&&!rest&&great>=6){
      // A 120 Hz panel can be delivering a steady 60 Hz game. Preserve
      // the higher cadence when the game is already delivering it.
      const aim=!phone&&rate>=.95*display?display||60:Math.min(display||60,60);
      const hz=Math.max(aim,60);
      // Browser delivery can settle just below panel refresh even with
      // ample GPU time. Allow a steady 57–58 FPS on a 60 Hz phone, but
      // still require the slow tail and both processors to have room.
      const minimum=aim>75?.974:phone?.94:.955;
      if(rate<aim*minimum||p95>=1320/aim)return;
      // Prefer actual coverage at silhouettes over rendering every
      // pixel of every pass at a higher resolution. Never stack the two.
      const next=candidates.find(n=>n<failed&&work.fits(hz,n===4?(phone?1.43:1.36):1.23));
      if(next){
        keepRate=aim;samples=next;changes++;
        grace=.64;clear();
      }else if(extra>1&&work.fits(hz,extra)){
        keepRate=aim;adapt(extra);
      }
    }
  }
  return {update,fit,suspend,measure,allowSamples,measured:ms=>work?.end(ms),get rate(){return rate;},get p95(){return p95;},
    get worst(){return worst;},get windows(){return windows;},
    get samples(){return samples;},get warmSamples(){return work&&quality==='high'?candidates[0]||0:0;},
    // Keep the prewarmed targets only through the initial timing trial.
    get keepWarm(){return !!samples||!!work&&failed===Infinity&&!rest&&scale===1&&played<15;},
    get auto(){return adaptive;},get scale(){return preference;},get active(){return preference*scale;},
    get changes(){return changes;},get load(){return automatic?clamp((1-scale)/.35,0,1):0;},
    setAuto(enabled){if(fixed||automatic)return;adaptive=!!enabled;set('adaptive',adaptive);reset();},
    setScale(v){if(fixed||automatic)return;preference=clamp(+v,.5,1.35);set('scale',preference);reset();}};
}
