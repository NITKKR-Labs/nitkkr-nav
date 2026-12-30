// A single local wave field serves the two AE basins, fountain, lake,
// ornamental pond and swimming pool. Contacts stay in world coordinates.
import * as THREE from 'three';
import { waveTank } from './wave-tank.js';
import { COURTS } from '../campus/architecture/sports-layout.js';
import { aeLocal, aeWorld, aeTurn, bridge, gardenPools, waterLine, onAEBridge } from '../campus/architecture/ae-layout.js';
import { parkBasin } from '../campus/architecture/fountain-layout.js';
import { pondMargin, wetBed } from '../campus/architecture/wading.js';

export const waterContacts=/* glsl */ `
uniform sampler2D tWaterMotion;
uniform vec4 uWaterPatch;
vec3 waterContact(vec2 xz) {
  if(uWaterPatch.z<.001)return vec3(0.);
  vec2 st=(xz-uWaterPatch.xy)*uWaterPatch.z;
  float lim=max(abs(st.x-.5),abs(st.y-.5));
  if(lim>=.5)return vec3(0.);
  vec4 stamp=textureLod(tWaterMotion,st,0.);
  vec3 v=(stamp.rgb*255.-128.)/127.*stamp.a*(1.-smoothstep(.413,.497,lim));
  vec2 slope=.216*v.xy;
  // Favour the smaller returning ripples as the main pulse spreads out.
  slope*=1.+2.26/(1.+530.*dot(slope,slope));
  return vec3(slope,min(1.,1.68*abs(v.z)+length(slope)*3.4));
}
vec3 waterLight(vec3 strike,vec3 ray){
  // A travelling wave catches more sky on its rising face. A uniform
  // white band reads as a decal and obscures the tile under a footstep.
  float edge=smoothstep(.008,.106,length(strike.xy));
  float toward=dot(strike.xy,normalize(uSunDir.xz+vec2(.001)));
  float crest=max(0.,toward);
  float glint=smoothstep(.008,.113,crest)*(.26+.74*strike.z);
  float afterglow=pow(max(0.,dot(ray,uFlashDir)),17.)*uFlash;
  return uSkyColor*(.74*crest+.129*edge+.131*glint)
       + vec3(.124,.175,.25)*afterglow/max(.57,uEye);
}`;

function oblong(x,z,turn,a,b,u,v,y,speed){
  // Local u,v increase along the sides, y is the height of the water.
  const c=Math.cos(turn),s=Math.sin(turn);
  return {y,speed,contains(X,Z){
    const p=(X-x)*c-(Z-z)*s,q=(X-x)*s+(Z-z)*c;
    return p>a&&p<b&&q>u&&q<v;
  }};
}
function pond(polygon,y){
  const xx=polygon.map(a=>a[0]),zz=polygon.map(a=>a[1]);
  const x0=Math.min(...xx),x1=Math.max(...xx),z0=Math.min(...zz),z1=Math.max(...zz);
  return {y,speed:1.97,contains(x,z){
    if(x<x0||x>x1||z<z0||z>z1)return false;
    let hit=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a[1]>z)!==(b[1]>z)&&x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))hit=!hit;
    }
    return hit;
  }};
}

export function contactSites(ponds=[],pondLevel=.075){
  const p=parkBasin,c=COURTS.swimming;
  const beds=gardenPools.map(({x0,x1,z0,z1},i)=>{
    const inset=pondMargin[i];
    return oblong(0,0,aeTurn,x0+inset,x1-inset,z0+inset,z1-inset,waterLine,1.446);
  });
  const park=oblong(p.x,p.z,p.angle,-p.rx,p.rx,-p.rz,p.rz,p.level,1.68);
  const pool=oblong(c.x,c.z,-c.yaw*Math.PI/180,-c.width/2,c.width/2,-c.length/2,c.length/2,c.surfaceY,1.92);
  let senate;
  const others=ponds.filter(b=>b.polygon?.length>=3).map(b=>{
    const site=pond(b.polygon,pondLevel);
    if(b.id==='traced/pond1')senate=site;
    return site;
  });
  const sites=[...beds,park,pool,...others];
  return {sites,bed:beds[0],pool,park,senate};
}
export function waterTouch(field,lite,ponds,level){
  const {sites,bed,pool,senate}=contactSites(ponds,level);
  const flow=()=>Math.max(field.uniforms.uSenateFlow?.value??0,field.uniforms.uPond?.value??field.uniforms.uWet?.value??0);
  const waterAt=(x,z,y)=>wetBed(x,z,y,x>116?flow():0);
  const patch=new THREE.Vector4(),tank=waveTank(lite);
  const texture=new THREE.DataTexture(tank.pixels,tank.n,tank.n);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.name='Near water · signed wave slopes';
  texture.needsUpdate=true;
  Object.assign(field.uniforms,{uWaterPatch:{value:patch},tWaterMotion:{value:texture}});
  let quiet=0,inactive=false,hitTime=0;
  const stats=tank.stats;
  function contact(e){
    if(inactive)return;
    if(e.kind==='swim'){
      if(!e.tap)tank.strike(pool,e.x,e.z,Math.min(1,.24+.785*e.force));
      return;
    }
    if(e.personal&&!e.indoor&&e.surface==='water'&&(e.kind==='foot'||e.kind==='land'||e.kind==='brake')){
      const w=Math.min(1,.18+e.force*(e.kind==='land'?1.46:1.017));
      for(const site of sites){
        if(site===pool||site===senate&&flow()<=.15||!site.contains(e.x,e.z))continue;
        const stride=e.kind==='foot';
        const heading=Number.isFinite(e.heading)?e.heading:
          e.vx||e.vz?Math.atan2(e.vz||0,e.vx||0):NaN;
        if(tank.strike(site,e.x,e.z,w,heading,stride?1.17+.206*w:1)){
          stats.last={x:e.x,z:e.z,y:site.y};
          stats.wades=(stats.wades||0)+1;
        }
        return;
      }
      return;
    }
    if(!e.personal||e.indoor||Math.abs(e.x+17)>12||Math.abs(e.z-27)>6||
        !onAEBridge(e.x,e.z))return;
    // A heavy landing excites both sides of the deck. Ordinary footsteps
    // couple much less energy through the piers. Never emit spray on stone.
    const tire=e.kind==='roll';
    if(tire&&(quiet>0||!e.rear))return;
    if(e.kind!=='foot'&&e.kind!=='land'&&e.kind!=='brake'&&!tire)return;
    const [u,v]=aeLocal(e.x,e.z),side=v>bridge.z?1:-1;
    const energy=Math.min(1,e.force)*(e.kind==='land'?.91:tire?.41:.58);
    const x=Math.min(bridge.x1-1.942,Math.max(bridge.x0+1.942,u));
    const pulse=(s,w)=>{
      const [X,Z]=aeWorld(x,bridge.z+s*(bridge.width*.5+.149));
      tank.strike(bed,X,Z,w);
    };
    pulse(side,energy);if(e.kind==='land')pulse(-side,energy*.8);
    if(tire)quiet=.17;
  }
  // Hit the projected surface at the actual tap, regardless of DPR,
  // aspect ratio or the selected shoulder. Ignore dry ground and the deck.
  const aim=new THREE.Vector3();
  function tap(camera,mx,my,emit,pressure=.6){
    if(inactive||hitTime>0||Math.abs(mx)>1||Math.abs(my)>1)return false;
    const eye=camera.position;
    camera.updateMatrixWorld();
    aim.set(mx,my,.18).unproject(camera).sub(eye).normalize();
    if(aim.y>-.017)return false;
    for(const site of sites){
      if(site===senate&&flow()<=.15)continue;
      const t=(site.y-eye.y)/aim.y;
      if(t<.07||t>39)continue;
      const x=eye.x+t*aim.x,z=eye.z+t*aim.z;
      if(!site.contains(x,z)||onAEBridge(x,z))continue;
      if(site===bed){
        let obscured=false;
        for(let r=t-.05;r>0&&eye.y+aim.y*r<.88;r-=.17){
          if(onAEBridge(eye.x+r*aim.x,eye.z+r*aim.z)){obscured=true;break;}
        }
        if(obscured)continue;
      }
      const f=Math.min(1,.666+.458*pressure);
      if(!tank.strike(site,x,z,f))return false;
      stats.last={x,z,y:site.y};
      hitTime=.09;
      emit?.({kind:'swim',tap:true,surface:'water',x,y:site.y,z,ground:site.y,
        vx:aim.x*.74,vz:aim.z*.74,force:f,quality:0,pan:mx*.77});
      return true;
    }
    return false;
  }
  function reset(){tank.reset();patch.z=0;quiet=0;hitTime=0;}
  function update(dt,camera,muted){
    inactive=muted;
    quiet=Math.max(0,quiet-dt);hitTime=Math.max(0,hitTime-dt);
    if(!tank.active)return;
    if(muted||Math.max(Math.abs(camera.position.x-tank.x),Math.abs(camera.position.z-tank.z))>56){
      reset();return;
    }
    if(tank.update(dt)){
      patch.set(tank.x-.5*tank.dx,tank.z-.5*tank.dx,1/tank.reach,tank.dx);
      texture.needsUpdate=true;
    }else if(!tank.active)patch.z=0;
  }
  return {stats,contact,tap,update,reset,level:waterAt};
}

// Touch look drags and pinch gestures are deliberately not water taps.
// Mouse lock still receives the regular look controls, centred at the aim.
export function bindWaterTaps(canvas,camera,water,available,emit){
  let pending=null;
  canvas.addEventListener('pointerdown',e=>{
    pending=null;
    if(!e.isPrimary||e.button!==0||!available())return;
    const rect=canvas.getBoundingClientRect();
    const lock=document.pointerLockElement===canvas;
    const u=(e.clientX-rect.x)/rect.width,v=(e.clientY-rect.y)/rect.height;
    if(e.pointerType==='touch'&&u<.35&&v>.58)return;
    pending={id:e.pointerId,x:e.clientX,y:e.clientY,mx:lock?0:u*2-1,my:lock?0:1-v*2,
      t:e.timeStamp,pressure:e.pressure||.5,lock};
  });
  window.addEventListener('pointermove',e=>{
    if(pending?.id!==e.pointerId)return;
    const moved=pending.lock?Math.hypot(e.movementX,e.movementY):Math.hypot(e.clientX-pending.x,e.clientY-pending.y);
    if(moved>9)pending=null;
  });
  window.addEventListener('pointerup',e=>{
    if(pending?.id!==e.pointerId)return;
    const point=pending;pending=null;
    if(e.timeStamp-point.t<520&&available())water.tap(camera,point.mx,point.my,emit,point.pressure);
  });
  window.addEventListener('pointercancel',()=>{pending=null;});
  window.addEventListener('blur',()=>{pending=null;});
}
