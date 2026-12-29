import * as T from 'three';
import {COURTS} from '../campus/architecture/sports-layout.js';
import {PITCH_WEAR} from '../campus/architecture/pitch-wear.js';

const pitch=COURTS.football;
const angle=pitch.yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
const stride=.225;

// Share the pitch's wear pattern. Snow takes an impression everywhere,
// while damp grass only gives way where the soil shows through.
export const pitchSoil=/* glsl */ `
${PITCH_WEAR}
float soilUnderBall(vec2 xz){
  vec2 p=mat2(${c},${-s},${s},${c})*(xz-vec2(${pitch.x.toFixed(5)},${pitch.z.toFixed(5)}));
  vec2 curl=texture(tNoise,xz*.0112).ga-.5;
  vec2 scuff=xz+curl*6.81;
  float chips=texture(tNoise,scuff*.85).g;
  float patches=pitchPatches(scuff,curl,chips);
  float grit=(texture(tNoise,scuff*2.42).r-.5)*.36;
  float soil=pitchWear(p,curl,patches,chips,grit).x;
  return smoothstep(.105,.61,soil);
}
`;

// A short strip between successive contacts. Distance, not frame count,
// determines its length. Only the moving tip changes between samples.
// The batch uses the existing imprint shader and never evicts a shoe print.
export function pitchTrails({field,scene,material,clock,lite}){
  const capacity=lite?52:108;
  const stats={capacity,segments:0,live:0};
  const paths=new WeakMap();
  let mesh,buffer,data,next=0,bed=0,revision=0,time=0;
  function allocate(){
    const g=new T.InstancedBufferGeometry(),grid=new T.PlaneGeometry(2,2,lite?8:14,1);
    g.setAttribute('position',grid.attributes.position);
    g.setIndex(grid.index);
    data=new Float32Array(12*capacity);
    buffer=new T.InstancedInterleavedBuffer(data,12).setUsage(T.DynamicDrawUsage);
    for(const [i,name] of ['aMark','aStep','aFit'].entries())
      g.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4));
    g.instanceCount=0;
    mesh=new T.Mesh(g,material);
    mesh.name='Pitch tracks';
    mesh.renderOrder=47;
    mesh.frustumCulled=false;
    scene.add(mesh);
  }
  function sample(ball,x,y,z){
    const eye=field.uniforms.uCamPos?.value;
    const dx=x-pitch.x,dz=z-pitch.z;
    if(!Number.isFinite(x+y+z)||Math.abs(y-pitch.surfaceY)>.013||
       Math.abs(c*dx+s*dz)>31.83||Math.abs(-s*dx+c*dz)>52.83||
       eye&&(x-eye.x)**2+(z-eye.z)**2>22**2){
      paths.delete(ball);return;
    }
    let p=paths.get(ball);
    const dt=p?time-p.t:0;
    let d=p?Math.hypot(x-p.x,z-p.z):0;
    if(!p||p.revision!==revision||dt>.18||d>Math.min(1.83,.065+dt*38)){
      paths.set(ball,{x,z,t:time,ax:x,az:z,span:0,slot:-1,revision});
      return;
    }
    p.t=time;
    if(d<.0001)return;
    if(!mesh)allocate();
    const vx=(x-p.x)/d,vz=(z-p.z)/d;
    const pace=Math.min(1,d/Math.max(.001,dt*12));
    if(p.slot>=0&&((p.x-p.ax)*vx+(p.z-p.az)*vz<.63*p.span||
       time-data[p.slot*12+3]>.32||p.serial<=stats.segments-capacity)){
      // End a strip at a tackle or after a long rest.
      p.slot=-1;p.span=0;p.ax=p.x;p.az=p.z;p.rx=p.rz=undefined;
    }
    while(d>1e-7){
      if(p.slot<0){
        p.slot=next;next=(next+1)%capacity;
        p.serial=++stats.segments;
        mesh.geometry.instanceCount=Math.min(capacity,mesh.geometry.instanceCount+1);
      }
      const step=Math.min(stride-p.span,d);
      p.x+=vx*step;p.z+=vz*step;p.span+=step;d-=step;
      const a=p.x-p.ax,b=p.z-p.az,length=Math.max(.00001,Math.hypot(a,b));
      const i=p.slot*12;
      data[i]=(p.x+p.ax)*.5;data[i+1]=pitch.surfaceY;data[i+2]=(p.z+p.az)*.5;data[i+3]=time;
      data[i+4]=a/length;data[i+5]=b/length;
      data[i+6]=(bed===1?.017:.009)*(1-.22*pace);data[i+7]=-bed;
      data[i+8]=p.rx??-b/length;data[i+9]=p.rz??a/length;
      data[i+10]=-length;data[i+11]=bed===1?16:6;
      if(buffer.updateRanges.length>=capacity){
        buffer.clearUpdateRanges();buffer.addUpdateRange(0,data.length);
      }else buffer.addUpdateRange(i,12);
      if(p.span>=stride-1e-7){
        p.ax=p.x;p.az=p.z;p.span=0;p.slot=-1;
        p.rx=-b/length;p.rz=a/length;
      }
    }
    buffer.needsUpdate=true;mesh.visible=true;
  }
  function clear(){
    revision++;bed=next=stats.live=0;
    field.pitchTrace=null;
    if(!mesh)return;
    mesh.visible=false;mesh.geometry.instanceCount=0;buffer.clearUpdateRanges();
  }
  const stream={sample,stop:ball=>paths.delete(ball)};
  function update(kind,enabled){
    time=clock.value;
    if(kind!==bed){clear();bed=kind;}
    if(!kind)return;
    if(!enabled&&field.pitchTrace)revision++;
    field.pitchTrace=enabled?stream:null;
    if(!mesh||!mesh.geometry.instanceCount)return;
    let live=0,seen=false;
    const camera=field.uniforms.uCamPos?.value;
    for(let i=0;i<mesh.geometry.instanceCount*12;i+=12){
      if(time-data[i+3]>=data[i+11])continue;
      live++;
      if(!camera||(camera.x-data[i])**2+(camera.z-data[i+2])**2<23**2)seen=true;
    }
    stats.live=live;
    mesh.visible=seen;
    if(!live){
      mesh.geometry.instanceCount=next=0;
      buffer.clearUpdateRanges();
      revision++;
    }
  }
  function dispose(){clear();mesh?.removeFromParent();mesh?.geometry.dispose();}
  return {update,clear,dispose,stats};
}
