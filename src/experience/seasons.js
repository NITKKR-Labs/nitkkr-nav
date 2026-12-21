import * as THREE from 'three';
import {campusSky,campusDate,validDay,daylight,nextDay} from './ephemeris.js';
import {styleOf,intensity} from './art.js';

// The same camera and location persist between looks. Atmosphere and light
// change in the world, the grade and lens change at the sensor.
export const THEMES=[
  {id:'native',name:'Campus',weather:'clear',hour:15.6,tint:[1.02,1,.964],sat:.89},
  {id:'gold',name:'Golden hour',weather:'gold',hour:18.94,tint:[1.04,.985,.938],sat:.91,contrast:1.09,dust:.63},
  {id:'monsoon',name:'Monsoon',weather:'rain',hour:16.85,tint:[.88,.98,1.07],sat:.78,contrast:1.08},
  {id:'garden',name:'Spring',weather:'blossom',hour:7.2,tint:[1.06,.995,1.02],season:-1},
  {id:'diwali',name:'Diwali',weather:'clear',hour:21.45,tint:[1.1,.96,.87],festival:1,ev:.39},
  {id:'autumn',name:'October',weather:'leaves',hour:17.45,tint:[1.03,.972,.916],season:1,contrast:1.04},
  {id:'snow',name:'Snow day',weather:'snow',hour:10,tint:[.94,1,1.09],sat:.62,contrast:1.01},
  {id:'fog',name:'Winter mist',weather:'mist',hour:6.67,tint:[.94,1,1.08],sat:.63},
  {id:'night',name:'After hours',weather:'clear',hour:22.6,tint:[.92,1,1.12],ev:.37},
  {id:'neon',name:'Ultraviolet',weather:'after',hour:21.34,tint:[1.17,.85,1.36],ev:.63,style:4},
  {id:'gouache',name:'Gouache',weather:'clear',hour:13.2,tint:[1,1,1],realism:0,style:1,paint:1.4,contrast:.94},
  {id:'plan',name:'Blueprint',weather:'clear',hour:10.5,style:2,contrast:.98},
  {id:'bw',name:'Silver print',weather:'after',hour:17.67,style:3,contrast:1.16,grain:.074},
  {id:'postcard',name:'Old REC',weather:'clear',hour:8.7,style:5,grain:.088,contrast:.87},
  {id:'retro',name:'8-bit',weather:'clear',hour:16,style:6,grain:0,realism:0}
];
export const WEATHER=[
  {id:'clear',name:'Clear',icon:'Sun',cloud:.09,wind:1.9},
  {id:'gold',name:'Sun haze',icon:'Sunset',cloud:.1,wind:1.5,air:.00038,particle:5},
  {id:'cloud',name:'Cloudy',icon:'Cloudy',cloud:.83,wind:3.34,air:.00076},
  {id:'after',name:'After rain',icon:'CloudSun',cloud:.28,wind:2,wet:.96,air:.00022},
  {id:'rain',name:'Rain',icon:'CloudRain',cloud:.85,wind:4.5,wet:1,rain:.58,air:.00165,particle:1},
  {id:'storm',name:'Downpour',icon:'CloudLightning',cloud:.98,wind:8,wet:1,rain:1,air:.0033,particle:1},
  {id:'mist',name:'Fog',icon:'CloudFog',cloud:.59,wind:.65,air:.009},
  {id:'snow',name:'Snow',icon:'Snowflake',cloud:.67,wind:2,snow:1,air:.002,particle:2},
  {id:'leaves',name:'Leaves',icon:'Leaf',cloud:.1,wind:3.4,particle:3},
  {id:'blossom',name:'Petals',icon:'Flower2',cloud:.23,wind:2.4,particle:4},
];
export const indiaHour=(time=Date.now())=>((time/3600000+5.5)%24+24)%24;
export const clockText=h=>{
  const m=Math.round(h*60);
  return [Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':');
};
const numberHour=time=>Number(time.slice(11,13))+Number(time.slice(14,16))/60;
export function themeHour(t,day){
  if(t.id==='gold')return day.set-.86;
  if(t.id==='fog')return day.rise+.18;
  if(t.id==='autumn')return day.set-1.36;
  if(t.id==='garden')return day.rise+1.01;
  if(t.id==='bw')return day.set-1.62;
  return t.hour;
}
const byId=(list,id)=>list.find(item=>item.id===id)||list[0];
export function classify(code,cloud,mm){
  if(code>=71&&code<=77||code===85||code===86)return 'snow';
  if(code>=95||code===65||code===82||mm>=4)return 'storm';
  if(mm>0||code>=51&&code<=82)return 'rain';
  if(code===45||code===48)return 'mist';
  return cloud>.62||code===3?'cloud':'clear';
}
export const weatherUrl='https://api.open-meteo.com/v1/forecast?latitude=29.9478&longitude=76.8165&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,is_day&daily=sunrise,sunset&wind_speed_unit=ms&timezone=Asia%2FKolkata&forecast_days=1';
export function readWeather(data) {
  const current=data.current;
  if(!current||!['temperature_2m','precipitation','wind_speed_10m','cloud_cover','weather_code','wind_direction_10m','relative_humidity_2m'].every(k=>Number.isFinite(current[k])))throw Error('Incomplete forecast');
  const rise=numberHour(data.daily.sunrise[0]),set=numberHour(data.daily.sunset[0]);
  if(!(rise>3&&set<22&&rise<set))throw Error('Incomplete daylight data');
  const cloud=THREE.MathUtils.clamp(current.cloud_cover/100,0,1);
  const mm=current.precipitation,id=classify(current.weather_code,cloud,mm);
  const w=byId(WEATHER,id);
  return {...w,cloud:Math.max(w.rain?.62:0,cloud),temp:current.temperature_2m,humidity:current.relative_humidity_2m,
    wind:current.wind_speed_10m,angle:(90+current.wind_direction_10m)*Math.PI/180,mm,
    rise,set,stamp:current.time,updated:Date.now()};
}
const vertex=`
in vec3 attr;
uniform float elapsed,px,range;
uniform int mode;
uniform vec2 drift;
out vec4 misc;
void main(){
  float seed=attr.z;
  float v=elapsed*(.69+.43*seed);
  bool rain=mode==1;
  bool small=mode==5;
  vec3 pos=position*vec3(range,17.,range);
  pos.xz+=drift*v*(rain?.52:.28);
  if(!rain)pos.xz+=vec2(sin(v*1.6+attr.y*55.),cos(v*.9+attr.x*51.))*(small?.32:1.);
  pos.y-=v*(rain?14.:mode==2?1.3:small?.065:.95);
  pos-=cameraPosition;
  pos=mod(pos+vec3(range*.5,5.,range*.5),vec3(range,17.,range))-vec3(range*.5,5.,range*.5);
  vec4 eye=viewMatrix*vec4(pos+cameraPosition,1.);
  gl_Position=projectionMatrix*eye;
  vec4 wind=viewMatrix*vec4(drift.x*.52,-14.,drift.y*.52,0.);
  float alpha=(1.-smoothstep(.24*range,.5*range,length(pos)))*smoothstep(.09,.95,-eye.z)*smoothstep(.0,.25,pos.y+cameraPosition.y);
  // Project the physical length at this depth. eye.w is 1 for every
  // affine view transform. The focal length also accounts for zoom.
  float depth=max(.1,-eye.z);
  float size=rain?.27:mode==2?.041:small?.024:mode==4?.042:.094;
  float focal=.5*px*projectionMatrix[1][1];
  vec2 flow=wind.xy+eye.xy*(wind.z/depth);
  // The x/y projection scales cancel the viewport aspect ratio. A
  // downward view into the rain foreshortens the visible trail.
  float raw=size*focal/depth*(rain?clamp(length(flow)/14.,.12,1.45):1.);
  float extent=clamp(raw,rain?2.:1.25,rain?61.:32.);
  gl_PointSize=extent;
  float turn=rain?atan(-flow.x,-flow.y+1e-5):elapsed*.95+attr.x*71.;
  misc=vec4(turn,alpha*min(1.,raw/extent),seed,extent);
}`;
const fragment=`
in vec4 misc;
out vec4 fragColor;
uniform int mode;
uniform float intensity,eye;
void main(){
  vec2 d=gl_PointCoord-.5;
  float c=cos(misc.x),s=sin(misc.x);
  d=mat2(c,-s,s,c)*d;
  float a=misc.y;
  vec3 col=vec3(.82,.92,1.);
  if(mode==1){
    // A narrow distant streak gets subpixel coverage instead of flicker.
    float halfWidth=max(.63/misc.w,.019);
    float streak=1.-smoothstep(.0,halfWidth*1.94,abs(d.x));
    a*=streak*min(1.,.032/halfWidth)*(1.-smoothstep(.04,.48,abs(d.y)))*(.12+.44*misc.z)*intensity;
  }else if(mode==2||mode==5){
    a*=1.-smoothstep(.042,.46,length(d));
    if(mode==5){col=vec3(2.8,1.89,.72);a*=.45+.25*c;}
  }else{
    float f=length(d*vec2(.96,1.5+abs(s)));
    a*=1.-smoothstep(.34,.45,f);
    col=mode==3?vec3(.86,.23+.3*misc.z,.025):vec3(1.35,.63+.25*misc.z,.79);
    col*=.74+.27*s;
  }
  if(a<.018)discard;
  fragColor=vec4(col/eye,a);
}`;

export function createClimate({scene,sky,field,frame,wind,renderer,phone,notify,changed,reduceMotion}){
  const size=phone?1550:5500;
  const geometry=new THREE.BufferGeometry();
  function random(){return new THREE.Float32BufferAttribute(Float32Array.from({length:3*size},Math.random),3);}
  geometry.setAttribute('position',random());geometry.setAttribute('attr',random());
  const mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,
    uniforms:{elapsed:{value:0},mode:{value:0},range:{value:27},intensity:{value:1},drift:{value:new THREE.Vector2()},px:{value:800},eye:{value:1}}});
  const particles=new THREE.Points(geometry,mat);
  scene.add(particles);
  particles.frustumCulled=false;particles.renderOrder=55;particles.visible=false;
  const u=field.uniforms,v=mat.uniforms;
  const date=campusDate();
  const params={date,daylight:daylight(date),theme:THEMES[0],art:styleOf('real'),strength:1,weather:WEATHER[0],hour:15.6,live:false,sync:false,requested:false,last:null,pass:0,stale:false,userEv:0};
  const state=()=>({...params});
  function setDay(iso) {
    if(iso===params.date)return true;
    if(!validDay(iso))return false;
    params.date=iso;params.daylight=daylight(iso);
    return true;
  }
  function calendar(iso) {
    if(!setDay(iso))return false;
    params.sync=false;
    relight();notifyChange();
    return true;
  }
  function now(){
    const time=Date.now();
    setDay(campusDate(time));params.hour=indiaHour(time);
  }
  let elapsed=0, refreshAt=0, serial=0,lastTime=0;
  const notifyChange=()=>changed?.(state());
  function grade(){
    const {art:a,theme:t,strength:k}=params;
    const amount=a.code?k:0;
    u.uRealism.value=1-amount*(1-(a.realism??1));
    frame.tint.set(...(t.tint||[1,1,1]));
    Object.assign(frame,{sat:t.sat??.94,style:amount>0?a.code:0,styleStrength:amount,
      contrast:t.contrast??1.06,grain:THREE.MathUtils.lerp(.006,a.grain??.011,amount),
      ev:(t.ev||0)+params.userEv,dust:t.dust??Math.min(1,.16+(params.weather.air||0)*180),paint:(a.paint||0)*amount});
  }
  function art(id,strength=params.strength){
    params.art=styleOf(id);params.strength=intensity(strength);
    grade();notifyChange();
  }
  function relight(soft=false) {
    const w=params.weather,t=params.theme;
    const skyAt=campusSky(params.date,params.hour);
    params.sun=skyAt.sun;params.moon=skyAt.moon;params.moonlight=skyAt.fraction;
    sky.setHour(params.hour,soft,skyAt);
    const cloud=w.cloud, rain=w.rain||0;
    u.uWet.value=w.wet||0;u.uRain.value=rain;u.uCloudiness.value=cloud;u.uSnow.value=w.snow||0;
    u.uSeason.value=t.season||0;u.uFestival.value=t.festival||0;
    u.uSunColor.value.multiplyScalar(Math.max(.062,1-.95*cloud**1.55));
    u.uFogSunColor.value.multiplyScalar(1-cloud*.78);
    u.uSkyColor.value.multiplyScalar(.98+.3*cloud-.29*rain);
    const fog=w.air||0;
    u.uFogDensity.value=(u.uFogDensity.value+fog)*(phone?1.85:1);
    if(cloud>.32){
      for (const k of ['uFogColor','uSkyColor','uBounceColor']) {
        const c=u[k].value,l=c.r*.29+c.g*.57+c.b*.14;
        c.lerp(new THREE.Color(l*.91,l*.965,l),cloud*.76);
      }
    }
    grade();
    const angle=w.angle??.9;
    Object.assign(wind,{angle,speed:Math.min(11,w.wind)});
    field.setWind(angle,wind.speed);
    v.drift.value.set(Math.cos(angle)*wind.speed,Math.sin(angle)*wind.speed);
    v.mode.value=w.particle||0;v.intensity.value=.59+.44*rain;
    v.range.value=w.rain?23:34;
    geometry.setDrawRange(0,Math.round(size*(w.rain?rain:w.particle===2?.64:.18)));
  }
  function theme(id,keepArt=false) {
    const t=byId(THEMES,id);
    // Legacy theme URLs remain valid. New links describe both choices.
    if(!keepArt){params.art=styleOf(t.style?id:'real');params.strength=1;}
    params.theme=t;
    if(!params.live&&!params.requested){params.hour=themeHour(t,params.daylight);params.weather=byId(WEATHER,t.weather);params.sync=false;}
    relight(); notifyChange();
  }
  function stopLive(){params.live=false; params.requested=false;params.sync=false;params.stale=false;serial++;}
  // Set all the starting-view controls before generating the sky and
  // shadows. A prewarmed selection can be presented without a second bake.
  function portal({date,theme,weather,hour}){
    const t=byId(THEMES,theme),w=byId(WEATHER,weather),h=((hour%24)+24)%24;
    if(!Number.isFinite(h)||!validDay(date))return;
    if(params.sun&&params.date===date&&params.theme===t&&params.weather===w&&params.hour===h&&
      !params.live&&!params.requested&&!params.sync&&!params.stale)return;
    stopLive();setDay(date);
    params.theme=t;params.weather=w;params.hour=h;
    relight();notifyChange();
  }
  function weather(id){
    stopLive();params.weather=byId(WEATHER,id);relight();notifyChange();
  }
  function hour(h,soft=false){
    if(!Number.isFinite(h))return;
    params.hour=((h%24)+24)%24;
    params.sync=false;
    relight(soft);
    if(!soft)notifyChange();
  }
  function setEV(e){params.userEv=e;frame.ev=(params.theme.ev||0)+e;notifyChange();}
  async function live(enable=true,refresh=false){
    if(!enable){
      stopLive();params.weather=byId(WEATHER,params.weather.id);
      relight();notifyChange();return;
    }
    if(!refresh){
      params.pass=0;params.sync=true;
      if(params.last && Date.now()-params.last.updated<900000){
        params.live=true;params.weather=params.last;now();relight();notifyChange();return;
      }
    }
    const id=++serial;
    params.requested=true;notifyChange();
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),9500);
    try{
      const response=await fetch(weatherUrl,{signal:abort.signal,referrerPolicy:'no-referrer',credentials:'omit'});
      if(!response.ok)throw Error('Weather unavailable');
      const data=readWeather(await response.json());
      if(serial!==id)return;
      params.live=true;params.last=params.weather=data;params.stale=false;
      if(params.sync)now();
      refreshAt=Date.now()+900000;
      relight();
      if(!refresh)notify('Live conditions · Kurukshetra');
    }catch{
      if(serial!==id)return;
      params.stale=true;
      refreshAt=Date.now()+180000;
      if(!params.live)params.sync=false;
      if(!refresh)notify('Weather unavailable. Keeping the current sky.');
    }finally{
      clearTimeout(timer);if(serial===id){params.requested=false;notifyChange();}
    }
  }
  function update(dt,inside=false){
    elapsed+=dt;
    if(params.live && !params.requested && Date.now()>=refreshAt)live(true,true);
    if(params.sync && elapsed-lastTime>10){
      lastTime=elapsed;now();relight(true);notifyChange();
    }else if(params.pass){
      params.hour+=params.pass*dt/60;
      if(params.hour>=24){
        params.hour%=24;
        setDay(nextDay(params.date));notifyChange();
      }
      relight(true);
    }
    particles.visible=!inside && !!params.weather.particle && !reduceMotion();
    v.px.value=renderer.domElement.height;
    v.eye.value=sky.exposure;
    v.elapsed.value=elapsed;
  }
  return {state,weather,hour,theme,portal,art,setEV,live,update,relight,calendar,pass:rate=>{params.sync=false;params.pass=Number.isFinite(rate)?Math.min(24,Math.max(0,rate)):0;notifyChange();},
    setClock:on=>{params.sync=on;params.pass=0;if(on)now();relight();notifyChange();}};
}
