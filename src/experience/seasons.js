import * as THREE from 'three';
import {campusSky,campusDate,validDay,daylight,nextDay} from './ephemeris.js';
import {styleOf,intensity} from './art.js';
import {createPrecipitation} from './precipitation.js';
import {createStorm} from './storm.js';
import {treeCalendar} from '../nature/tree-calendar.js';
import {flowAngle,frontStrength,listenerWind,localWeather} from './breeze.js';
import {surfaceWeather} from './surface-weather.js';
import {eveningLight} from './evening.js';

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
];
export const WEATHER=[
  {id:'clear',name:'Clear',icon:'Sun',cloud:.09,wind:2.36},
  {id:'gold',name:'Sun haze',icon:'Sunset',cloud:.1,wind:1.68,air:.00038,particle:5},
  {id:'cloud',name:'Cloudy',icon:'Cloudy',cloud:.83,wind:2.06,air:.00076},
  {id:'after',name:'After rain',icon:'CloudSun',cloud:.28,wind:1.87,wet:.96,air:.00022},
  {id:'rain',name:'Rain',icon:'CloudRain',cloud:.85,wind:2.72,wet:1,rain:.58,air:.00165,particle:1},
  {id:'storm',name:'Downpour',icon:'CloudLightning',cloud:.98,wind:6.35,wet:1,rain:1,air:.0033,particle:1},
  {id:'mist',name:'Fog',icon:'CloudFog',cloud:.59,wind:.21,air:.009},
  {id:'snow',name:'Snow',icon:'Snowflake',cloud:.67,wind:1.16,snow:1,air:.002,particle:2},
  {id:'leaves',name:'Leaves',icon:'Leaf',cloud:.1,wind:3.11,particle:3},
  {id:'blossom',name:'Petals',icon:'Flower2',cloud:.23,wind:1.56,particle:4},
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
    wind:Math.max(0,current.wind_speed_10m),angle:flowAngle(current.wind_direction_10m),mm,
    rise,set,stamp:current.time,updated:Date.now()};
}
export function createClimate({scene,sky,field,frame,wind,renderer,phone,notify,changed,reduceMotion,weatherSurfaces,camera,getSound,seasonal}){
  const particles=createPrecipitation({scene,field,renderer,phone,weatherSurfaces,seasonal});
  const storm=createStorm({scene,field,camera,getSound,prepare:mesh=>frame.prepare?.(scene,camera,mesh)});
  const u=field.uniforms;
  const ground=surfaceWeather();
  const {surface}=ground;
  let recentRain=false;
  const grassReturn=field.state?.recover;
  function publishSurface(){
    u.uWet.value=surface.wet;
    u.uPond.value=surface.pond;
    u.uSnow.value=surface.snow;
    u.uSnowFall.value=surface.snowfall;
    u.uRain.value=surface.rain;
    // Water weighs the blades down. Each impression remembers the
    // conditions at contact, even if the player changes the weather.
    if(grassReturn>0)field.state.recover=grassReturn*(1+.37*surface.wet+.65*surface.snow);
  }
  const date=campusDate();
  const params={date,daylight:daylight(date),theme:THEMES[0],art:styleOf('real'),strength:1,weather:WEATHER[0],hour:15.6,live:false,sync:false,requested:false,last:null,pass:0,stale:false,userEv:0};
  let prevailing=params.weather,sheltered=false;
  const state=()=>({...params,weather:prevailing});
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
  // Sunlight only. Leave lunar light, monsoon clouds and snow in the
  // existing exposure range, including during a running time cycle.
  let clearSun=0;
  function grade(){
    const {art:a,theme:t,strength:k}=params;
    const amount=a.code?k:0;
    if(u.uCastInk)u.uCastInk.value=a.id==='anime'?amount:0;
    u.uRealism.value=1-amount*(1-(a.realism??1));
    frame.tint.set(...(t.tint||[1,1,1]));
    const illustrated=a.id==='anime'?amount:0;
    const key=clearSun*(1-amount+illustrated);
    Object.assign(frame,{sat:(t.sat??.94)+key*(.087-.04*illustrated),style:amount>0?a.code:0,styleStrength:amount,
      contrast:(t.contrast??1.06)+key*.031,grain:THREE.MathUtils.lerp(.006,a.grain??.011,amount),
      ev:(t.ev||0)+params.userEv,dust:t.dust??Math.min(1,.16+(params.weather.air||0)*180),paint:(a.paint||0)*amount});
  }
  function art(id,strength=params.strength){
    params.art=styleOf(id);params.strength=intensity(strength);
    grade();notifyChange();
  }
  // A clearing sky keeps changing even while the clock is stopped.
  // Tint the unmodified light each time to avoid colour drift.
  const lastSun=new THREE.Color(),lastSky=new THREE.Color(),lastFog=new THREE.Color();
  function tintEvening({x:clear,y:cloud,z:rose}){
    const sun=u.uSunColor.value.copy(lastSun);
    const sky=u.uSkyColor.value.copy(lastSky),fog=u.uFogColor.value.copy(lastFog);
    sun.r*=1+.15*clear+.11*cloud;
    sun.g*=1+.24*clear+.05*cloud;
    sun.b*=1-.22*clear-.14*cloud;
    sky.r*=1-.26*cloud-.23*rose;
    sky.g*=1-.081*cloud-.18*rose;
    sky.b*=1-.16*cloud+.13*clear+.23*rose;
    fog.r*=1+.19*clear-.175*cloud-.23*rose;
    fog.g*=1+.115*clear-.166*cloud-.39*rose;
    fog.b*=1-.28*clear-.095*cloud+.18*rose;
  }
  function relight(soft=false,staged=false) {
    const w=params.weather,t=params.theme;
    if(w.id!=='storm')storm.cancel();
    else storm.restore();
    const skyAt=campusSky(params.date,params.hour);
    params.sun=skyAt.sun;params.moon=skyAt.moon;params.moonlight=skyAt.fraction;
    sky.setHour(params.hour,soft,skyAt);
    const cloud=w.cloud;
    prevailing=localWeather(w,params.date,params.hour,skyAt.sun.y);
    // Existing drifts must not rotate when a thaw or a new front changes
    // the wind. Use the direction at deposition, in world coordinates.
    if(w.snow&&(staged||!surface.pack)){
      u.uSnowAxis.value.set(Math.cos(prevailing.angle),Math.sin(prevailing.angle));
    }
    ground.select(w,staged);
    if(staged||w.snow||surface.liquid<=0)recentRain=false;
    if(w.rain||w.id==='after')recentRain=true;
    const evening=eveningLight(u.uEvening.value,params.sun,w,recentRain?surface.liquid:0);
    const rain=surface.rain;
    publishSurface();
    u.uCloudiness.value=cloud;
    u.uSeason.value=t.season||0;u.uFestival.value=t.festival||0;
    const colour=w.id==='blossom'?-1:w.id==='leaves'?1:t.season;
    treeCalendar(u.uTreeCycle.value,params.date,colour,w.snow);
    u.uSunColor.value.multiplyScalar(Math.max(.062,1-.95*cloud**1.55));
    u.uFogSunColor.value.multiplyScalar(1-cloud*.78);
    u.uSkyColor.value.multiplyScalar(.98+.3*cloud-.29*rain);
    clearSun=THREE.MathUtils.smoothstep(skyAt.sun.y,-.027,.065)*
      (1-THREE.MathUtils.smoothstep(cloud,.12,.52));
    const sun=u.uSunColor.value;
    sun.r*=1+.154*clearSun;
    sun.g*=1+.106*clearSun;
    sun.b*=1+.018*clearSun;
    u.uSkyColor.value.multiplyScalar(1-.068*clearSun);
    u.uBounceColor.value.multiplyScalar(1-.068*clearSun);
    const fog=w.air||0;
    const clearDay=clearSun*THREE.MathUtils.smoothstep(skyAt.sun.y,.10,.52);
    u.uFogDensity.value=(u.uFogDensity.value+fog)*(phone?1.85:1)*(1-.359*clearSun-.191*clearDay);
    if(cloud>.32){
      for (const k of ['uFogColor','uSkyColor','uBounceColor']) {
        const c=u[k].value,l=c.r*.29+c.g*.57+c.b*.14;
        c.lerp(new THREE.Color(l*.91,l*.965,l),cloud*.76);
      }
    }
    if(evening.x+evening.y+evening.z>0){
      lastSun.copy(sun);lastSky.copy(u.uSkyColor.value);lastFog.copy(u.uFogColor.value);
      tintEvening(evening);
    }
    grade();
    const {angle}=prevailing,speed=Math.min(11,prevailing.wind);
    // The precipitation cover and fire kernel use the steady flow.
    // Pulses must not force another roof pass on every rainy frame.
    if(wind.angle!==angle||wind.speed!==speed){
      Object.assign(wind,{angle,speed});
      field.setWind(angle,speed);
    }
  }
  function theme(id) {
    const t=byId(THEMES,id);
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
    relight(false,true);notifyChange();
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
  function update(dt,inside=false,cover=false){
    elapsed+=dt;
    sheltered=inside;
    field.wind.front=frontStrength(u.uCanopyFlow.value.z,params.weather);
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
    if(!cover){
      const liquid=surface.liquid;
      ground.advance(dt,prevailing,params.sun.y);
      // Rain clouds disperse while puddles dry. Thawing snow also
      // wets the ground but should never summon a bank of rain.
      if(recentRain&&liquid!==surface.liquid){
        const mix=u.uEvening.value;
        if(mix.x+mix.y>0&&params.weather.id!=='after'){
          eveningLight(mix,params.sun,params.weather,surface.liquid);
          tintEvening(mix);
        }
        if(surface.liquid<=0&&!surface.rain)recentRain=false;
      }
      publishSurface();
    }
    const still=inside||reduceMotion();
    storm.update(dt,!still&&params.weather.id==='storm'&&!globalThis.document?.hidden);
    particles.update(elapsed,surface,still);
  }
  return {state,weather,hour,theme,portal,art,setEV,live,update,relight,calendar,surface,
    listenerWind:()=>sheltered?0:listenerWind(u,field.windMap,camera.position,reduceMotion()),
    get particle(){return params.weather.particle||0;},
    pass:rate=>{params.sync=false;params.pass=Number.isFinite(rate)?Math.min(24,Math.max(0,rate)):0;notifyChange();},
    setClock:on=>{params.sync=on;params.pass=0;if(on)now();relight();notifyChange();}};
}
