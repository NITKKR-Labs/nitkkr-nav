// Focal length is linear in magnification. This keeps a pinch proportional
// on a wide desktop lens and on a taller portrait lens, including indoors.
export const ZOOM_STEP=.135;
const rad=Math.PI/360;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const first={min:.8,max:3,step:.05,home:1};
const chase={min:2.8,max:13,step:.1,home:2.8};
const room={min:1.56,max:4.16,step:.05,home:2.56};
const bench={min:1.51,max:5.42,step:.01,home:3.07};
const limit=(n,b)=>Number.isFinite(n)?clamp(n,b.min,b.max):b.home;
const scale=(n,ratio)=>ratio===1?n:Math.atan(Math.tan(n*rad)/ratio)/rad;
export function createFraming({firstPerson,follow,interior,chair,underRoof,reduced,params,load,store}){
  const which=()=>firstPerson()?first:interior()?.streamed?room:chair()?bench:chase;
  function initial(key,range){
    const query=params.get(key);
    return limit(query&&Number.isFinite(+query)?+query:load(key,range.home),range);
  }
  let requested=initial('zoom',first),ratio=requested;
  let notice=0,mode=null;
  follow.want=follow.distance=initial('distance',chase);
  function value(b=which()){
    return b===first?requested:b===room?interior().orbit:b===bench?chair().orbit:follow.want;
  }
  function label(v=value(),b=which()){
    return b===first?Number(v.toFixed(2))+'×':v.toFixed(1)+' m';
  }
  function change(n,save=false){
    const b=which(),v=limit(n,b);
    if(b===first)requested=v;
    else if(b===room)interior().orbit=v;
    else if(b===bench)chair().orbit=v;
    else follow.want=v;
    if(save&&(b===first||b===chase&&!underRoof()))store(b===first?'zoom':'distance',v);
    mode=b;
    notice=save?0:1.85;
    return label(v,b);
  }
  function reset(){
    const b=which();
    change(b===bench?chair().home:b===chase&&underRoof()?b.min:b.home,true);
    notice=1.3;
  }
  function read(s,active=true){
    if(!active)return s;
    const b=which();
    if(s.zoom){
      const v=value(b);
      // Orbit about the same point. Preserve the camera collision probe.
      change(v*Math.exp(clamp(s.zoom,-12,12)*(b===first?-ZOOM_STEP:.098)));
      s.zoom=0;
    }
    if(b===first){
      const slow=Math.min(1,1/ratio);
      s.look.x*=slow;s.look.y*=slow;
    }
    return s;
  }
  function update(dt){
    notice=Math.max(0,notice-dt);
    ratio=reduced()||Math.abs(ratio-requested)<.0001?requested:
      requested+(ratio-requested)*Math.exp(-18*dt);
  }
  return {read,update,change,reset,label,
    fov:angle=>firstPerson()?scale(angle,ratio):angle,
    get factor(){return firstPerson()?ratio:1;},
    get limits(){return which();},get value(){return value();},
    get message(){return notice&&mode===which()?label():'';}
  };
}
