import * as T from 'three';
import {mulberry} from '../lib/noise.js';

// The flash illuminates a cloud bank first, then resolves a few fine
// branches. It is a single pulse. Its source stays in the world while
// the camera turns and its sound travels across campus.
const vertex=/* glsl */ `
in vec4 aBranch; // lateral coordinate, width, progress and local strength
out vec4 arc;
void main(){
  arc=aBranch;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=/* glsl */ `
uniform float uEye,uFlash,uNight,age;
in vec4 arc;
out vec4 color;
void main(){
  float trail=smoothstep(.0,.062,age-arc.z*.036);
  float hot=trail*uFlash*(1.-smoothstep(.13,.52,age));
  float x=abs(arc.x),aa=clamp(.53*fwidth(arc.x),.032,.84);
  float line=(1.-smoothstep(.0,.13*arc.y+aa,x))*min(1.,.196/aa);
  float scatter=(1.-x)*(1.-x)*exp(-2.6*x);
  vec3 ice=vec3(.49,.68,1.);
  vec3 core=mix(ice,vec3(1.,.994,1.),.79);
  vec3 c=core*line*2.37+ice*scatter*(.23+.37*arc.y);
  color=vec4(c*hot*arc.w*(1.-.34*uNight)/max(.001,uEye),.0);
}`;

// Draw all channels in one batch. The walk down a branch has a short
// and a long wavelength. Its children start at existing vertices and
// die away before they can look like parallel copies of the main bolt.
function makeChannels(scene,u){
  const capacity=57+5*17;
  const geometry=new T.BufferGeometry(),data=new Float32Array(capacity*2*7);
  const buffer=new T.InterleavedBuffer(data,7).setUsage(T.DynamicDrawUsage);
  const indices=new T.Uint16BufferAttribute(new Uint16Array(capacity*6),1);
  indices.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('aBranch',new T.InterleavedBufferAttribute(buffer,4,3));
  geometry.setIndex(indices);
  const age={value:0};
  const material=new T.ShaderMaterial({
    name:'Distant forks',glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{uEye:u.uEye,uNight:u.uNight,uFlash:u.uFlash,age},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name=material.name;
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=-2;
  scene.add(mesh);
  const baseX=new Float32Array(64),baseY=new Float32Array(64);
  function trace(rand,head,side){
    let count=0,ix=0;
    function channel(x,y,dx,dy,n,width,start){
      const step=1/n,edge=(.0039+.0031*width);
      const size=Math.hypot(dx,dy),ax=-dy/size,ay=dx/size;
      let drift=0;
      for(let i=0;i<=n;i++){
        const t=i*step;
        if(i%5===0)drift=(rand()-.5)*2.34;
        if(i){
          const lateral=(drift+1.37*(rand()-.5))*size*step;
          const speed=.53+.91*rand();
          x+=dx*step*speed+ax*lateral;
          y+=dy*step*speed+ay*lateral;
        }
        if(!start){baseX[i]=x;baseY[i]=y;}
        const power=(.81+.19*rand())*(start?.58:.91)*smooth(0,.12,t+.03)*(1.-smooth(.74,1.,t));
        const r=edge*(1.-.52*t);
        const a=count*2;
        for(let sign=-1;sign<=1;sign+=2){
          const j=count*14+(sign>0?7:0);
          data[j]=x+sign*r*ax;data[j+1]=y+sign*r*ay;data[j+2]=0;
          data[j+3]=sign;data[j+4]=width*(1.-.33*t);
          data[j+5]=start+(1.-start)*t;data[j+6]=power;
        }
        if(i){
          indices.setXYZ(ix,a-2,a-1,a);
          indices.setXYZ(ix+3,a,a-1,a+1);ix+=6;
        }
        count++;
      }
    }
    const n=56;
    const drop=.196+.118*rand();
    const source=head+.46*drop;
    channel(0,source,-side*(.039+.068*rand()),-drop,n,1,0);
    for(let j=0;j<5;j++){
      const node=Math.floor(n*(.137+.124*j+.089*rand()));
      const dx=(j%2?1:-1)*(.032+.082*rand())*side;
      const dy=-(.024+.068*rand());
      channel(baseX[node],baseY[node],dx,dy,16,.46+.26*rand(),node/n);
    }
    buffer.needsUpdate=indices.needsUpdate=true;
    geometry.setDrawRange(0,ix);
  }
  return {mesh,age,trace};
}

const smooth=(lo,hi,x)=>T.MathUtils.smoothstep(x,lo,hi);
export function createStorm({scene,field,camera,getSound,prepare,random=mulberry(0x151d72)}){
  const u=field.uniforms;
  const ray=new T.Vector3(),source=new T.Vector3();
  const ambient=new T.Color(),bounce=new T.Color();
  let lit=false;
  function restore(){
    if(!lit)return;
    u.uSkyColor.value.copy(ambient);
    u.uBounceColor.value.copy(bounce);
    lit=false;
  }
  function illuminate(pulse){
    if(pulse<.001)return;
    ambient.copy(u.uSkyColor.value);
    bounce.copy(u.uBounceColor.value);
    const gain=pulse/Math.max(.1,u.uEye.value);
    u.uSkyColor.value.setRGB(ambient.r+.045*gain,ambient.g+.061*gain,ambient.b+.09*gain);
    u.uBounceColor.value.setRGB(bounce.r+.009*gain,bounce.g+.013*gain,bounce.b+.019*gain);
    lit=true;
  }
  let forks=null,active=false,wait=0,age=0,peak=0,travel=0,pan=0;
  let side=-1,serial=0,channel=true,delay=false;
  function cancel(){
    if(!active)return;
    restore();
    active=false;
    delay=false;
    u.uFlash.value=0;
    if(forks)forks.mesh.visible=false;
    getSound?.()?.stopThunder?.();
  }
  function strike(){
    serial++;
    side=random()<.72?-side:side;
    channel=serial===1||!channel||random()>.23;
    peak=channel?.73+.261*random():.51+.14*random();
    const half=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
    const offset=serial===1?.121+.106*random():.096+.289*random();
    const angle=side*Math.atan(Math.min(.4,offset*half*camera.aspect));
    camera.getWorldDirection(ray);
    const heading=Math.atan2(ray.x,-ray.z)+angle;
    const head=T.MathUtils.clamp(.193+.43*ray.y+.087*random(),.129,.45);
    const distance=(channel?684:1258)+626*random();
    source.set(Math.sin(heading),head,-Math.cos(heading));
    u.uFlashDir.value.copy(source).normalize();
    if(channel){
      forks.trace(random,head,side);
      const mesh=forks.mesh;
      mesh.scale.setScalar(distance);
      mesh.position.set(camera.position.x+distance*source.x,camera.position.y,camera.position.z+distance*source.z);
      mesh.rotation.y=-heading;
    }
    delay=true;travel=distance/343;
    pan=Math.sin(angle);
    wait=9.4+6.61*random();
  }
  function update(dt,enabled){
    if(!enabled||!camera||!(dt>0)||dt>.4){cancel();return;}
    restore();
    if(!active){
      // The first pulse arrives a few seconds into a downpour. Let the
      // driver link the program in parallel while only rain is visible.
      if(!forks){
        forks=makeChannels(scene,u);
        prepare?.(forks.mesh);
      }
      active=true;wait=2.54+.85*random();age=20;
    }
    wait-=dt;age+=dt;
    if(wait<=0){age=-wait;strike();}
    if(delay&&age>=travel){
      delay=false;
      const audio=getSound?.();
      if(audio?.enabled){
        camera.getWorldDirection(ray);
        const s=source.z*ray.x-source.x*ray.z;
        audio.thunder?.(peak,Math.abs(ray.y)<.92?s:pan,travel);
      }
    }
    const pulse=smooth(0,.099,age)*Math.exp(-4.18*Math.max(0,age-.099))*(1.-smooth(.75,1.18,age));
    u.uFlash.value=peak*pulse;
    illuminate(u.uFlash.value);
    if(forks){
      forks.age.value=age;
      forks.mesh.visible=channel&&age<.52&&pulse>.001;
    }
  }
  return {cancel,restore,update};
}
