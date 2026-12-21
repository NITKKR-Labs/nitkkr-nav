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
  function fit(){
    const desired=clamp(ceiling()*preference*scale,.51,2.5);
    if(Math.abs(desired-renderer.getPixelRatio())>.012)renderer.setPixelRatio(desired);
    renderer.setSize(innerWidth,innerHeight);
  }
  function adapt(value){scale=clamp(Math.round(value*10)/10,phone?.65:.6,1);fit();grace=2.7;great=slow=0;}
  function update(dt,active){
    if(!Number.isFinite(dt)||dt<=0||dt>.32||!active||document.hidden){
      count=elapsed=0;great=slow=0;return;
    }
    elapsed+=dt;count++;grace-=dt;
    if(elapsed<1.4)return;
    rate=count/elapsed;elapsed=count=0;
    if(!adaptive||grace>0)return;
    const target=phone?30:52;
    if(rate<(target*.8)){slow++;great=0;}else if(rate>(phone?43:58)){great++;slow=0;}else{great=slow=0;}
    if(slow>=2&&scale>.65)adapt(scale-(rate<target*.55?.2:.1));
    if(great>=4&&scale<1)adapt(scale+.1);
  }
  return {update,fit,get rate(){return rate;},get auto(){return adaptive;},get scale(){return preference;},get active(){return preference*scale;},
    setAuto(enabled){adaptive=!!enabled;set('adaptive',adaptive);adapt(1);},
    setScale(v){preference=clamp(+v,.5,1.35);set('scale',preference);adapt(1);}};
}
