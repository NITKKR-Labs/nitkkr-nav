import {gustAt} from '../lib/gust.js';

const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
// Weather reports give the direction the wind arrives FROM, clockwise
// from north. The renderer uses a vector towards +east, +south.
export const flowAngle=from=>(90+from)*Math.PI/180;

// Typical 10 m speeds for the Kurukshetra grid cell, rounded for play.
// Clear afternoons and the rainy season do not have the same prevailing
// direction. The downpour preset depicts the gust front of a squall.
// Do not manufacture weather or change the reading on the Live panel.
export function localWeather(w,date,hour,sunHeight){
  if(w.angle!=null)return w;
  const month=Number(date.slice(5,7)),day=Number(date.slice(8,10));
  const monsoon=month===6?day>4:month===7||month===8||month===9&&day<12;
  const dry=monsoon?111:326-30*ease((hour-9)/4)+30*ease((hour-16)/5);
  const bearing=({gold:monsoon?108:311,cloud:monsoon?124:296,after:103,rain:111,
    storm:103,mist:334,snow:310,leaves:323,blossom:317})[w.id]??dry;
  const sunlight=ease((sunHeight+.04)/.55);
  const summer=month>=4&&month<=6;
  const quiet=w.id==='clear'||w.id==='cloud'||w.id==='gold';
  const speed=w.wind*(quiet?(.71+.29*sunlight)*(summer?1.06:1):1);
  return {...w,angle:flowAngle(bearing),wind:speed};
}

// Slow, uneven fronts under the smaller gusts that move through the
// grass. The two clocks do not share a short repeat. A calm report stays
// exactly calm. Sky, rain and the forecast retain the prevailing vector.
export function frontStrength(t,weather){
  const id=weather.id;
  const span=id==='storm'?.55:id==='rain'||id==='leaves'?.37:id==='mist'?.09:.265;
  const front=.54*Math.sin(.32*t)+.29*Math.sin(.731*t+.78)+.17*Math.sin(.117*t-1.25);
  return 1+span*front;
}

// Sample the same four upwind channels as the vertex shader at the
// listener. Above the roofs there is no street-level wind shadow.
export function shelterAt(map,x,z){
  if(!map)return 1;
  const {data,n,minX,minZ,scale,weights}=map;
  const u=Math.max(0,Math.min(n-1,(x-minX)*scale-.5));
  const v=Math.max(0,Math.min(n-1,(z-minZ)*scale-.5));
  const i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v));
  const dx=u-i,dz=v-j,p=4*(i+n*j),step=4*n;
  let open=0;
  for(let k=0;k<4;k++){
    const first=data[p+k]*(1-dx)+data[p+4+k]*dx;
    const last=data[p+step+k]*(1-dx)+data[p+step+4+k]*dx;
    open+=weights[k]*(first+(last-first)*dz);
  }
  return open/255;
}

export function listenerWind(u,map,eye,reduced){
  const flow=u.uCanopyFlow.value,w=u.uWind.value;
  const open=shelterAt(map,eye.x,eye.z);
  const height=ease((eye.y-2)/16);
  const exposure=open+(1-open)*height;
  const gust=gustAt(u.tNoise.value.image,flow,eye.x,eye.z);
  // Less air reaches ear level than the 10 m weather station.
  const speed=(reduced?w.z:flow.w)*exposure*(.63+.37*height);
  return speed*(.53+.89*gust);
}

// No unconditioned noise floor. In light air leaves are audible first,
// and only near a crown. Rain, fans, birds and steps have separate buses.
export function windLevels(speed,nearby,inside=false){
  if(inside||!(speed>0))return {air:0,rustle:0};
  const air=.028*ease((speed-2.1)/3.8)+.055*ease((speed-4.4)/5.6);
  const rustle=clamp(nearby||0)*(.008*ease((speed-.56)/1.45)+.019*ease((speed-1.85)/4.6));
  return {air,rustle};
}

export function fanLevel(fans,p){
  let nearest=16;
  if(fans&&p)for(const f of fans){
    if(!f.rotor.spinning)continue;
    const d=(f.x-p.x)**2+(f.z-p.z)**2+(.69*(f.y-p.y-1.7))**2;
    nearest=Math.min(nearest,d);
  }
  return ease(1-nearest/16);
}
