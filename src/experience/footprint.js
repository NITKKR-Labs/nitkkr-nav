// Contact details live in metres, in the same frame as the ball and feet.
// All materials share one pool and one instanced quad, including the ripples
// left by returning drops. There is no fullscreen effect or extra render target.
import * as T from 'three';
import {COMMON} from '../lib/glsl.js';

const DUST=0, BLADE=1, DROP=2, RING=3, GRIT=4, SWISH=5, SCUFF=6;
const vertex=/* glsl */ `
${COMMON}
in vec4 aAt,aMotion,aSpan,aPaint;
out vec2 local;
out float height;
flat out vec4 ink;
flat out vec3 shape;
void main(){
  local=position.xy;
  height=1.;
  int kind=int(aAt.w);
  float t=aMotion.w, phase=aSpan.z;
  shape=vec3(aAt.w,t,aSpan.w);
  vec3 center=aAt.xyz;
  vec4 eye=viewMatrix*vec4(center,1.);
  vec2 axis=vec2(cos(phase),sin(phase));
  vec2 size=aSpan.xy;
  if(kind==${RING} || kind==${SCUFF}){
    vec2 offset=mat2(axis,vec2(-axis.y,axis.x))*(local*size);
    eye=viewMatrix*vec4(center+vec3(offset.x,0.,offset.y),1.);
  }else{
    if(kind==${DROP} || kind==${SWISH}){
      // Project the tangent as well as the point, including foreshortening
      // on shots and showers of water passing close to the camera.
      vec3 speed=mat3(viewMatrix)*aMotion.xyz;
      vec2 tangent=speed.xy+eye.xy*speed.z/max(.1,-eye.z);
      float rate=length(tangent);
      if(rate>.001)axis=tangent/rate;
      size.x+=min(.071,rate*.006);
    }
    vec2 offset=mat2(axis,vec2(-axis.y,axis.x))*(local*size);
    if(kind==${DUST})height=aMotion.y+dot(viewMatrix[1].xy,offset);
    eye.xy+=offset;
  }
  gl_Position=projectionMatrix*eye;
  float sun=sunAt(center);
  vec3 lamps=lampsAt(center.xz,center.y);
  vec3 light=uSkyColor*.86+uBounceColor*.21+lamps+
             uSunColor*(.14+.49*max(.0,uSunDir.y))*sun;
  if(kind==${DROP} || kind==${RING}){
    // A wet edge catches sky and floodlights even with the sun behind a building.
    light+=uSkyColor*.67+lamps*.26+uSunColor*.17*sun;
    light/=1.+.36*max(light.r,max(light.g,light.b))*uEye;
  }
  if(kind==${SWISH}) light=mix(light,vec3(1.6)/max(.1,uEye),.61);
  ink=vec4(applyFog(aPaint.rgb*light,center),
           aPaint.a*smoothstep(.1,.48,-eye.z)*(1.-smoothstep(15.,34.,-eye.z)));
}`;
const fragment=/* glsl */ `
uniform sampler2D tNoise;
in vec2 local;
in float height;
flat in vec3 shape;
flat in vec4 ink;
layout(location=0) out vec4 outC;
void main(){
  int kind=int(shape.x);
  float t=shape.y, seed=shape.z;
  vec2 q=local;
  float r=length(q);
  vec4 color=ink;
  if(kind==${RING}){
    // Two travelling crests with a broken reflection along each leading edge.
    float w=clamp(fwidth(r)*.57,.028,.22);
    float wave=sin(dot(q,vec2(11.,6.))+seed*36.+t*5.);
    float noise=texture(tNoise,q*.031+seed+.004*t).b;
    float crest=r+.015*wave+.047*(noise-.5);
    float rim=1.-smoothstep(.0,.023+w,abs(crest-.86));
    rim+=.49*(1.-smoothstep(.0,.018+w,abs(crest-.65+.17*t)));
    float glint=.24+.47*noise+.23*wave;
    float trough=1.-smoothstep(.0,.072+w,abs(crest-.805));
    color.rgb*=mix(.009,.94,smoothstep(.04,.85,rim));
    color.a*=(rim*glint+.28*trough)*min(1.,.057/w);
  }else if(kind==${DUST}){
    float noise=texture(tNoise,q*.017+seed+.006*t).g;
    color.a*=(1.-smoothstep(.02,1.,r))*(.24+1.03*noise)*smoothstep(.0,.031,height);
  }else if(kind==${SCUFF}){
    float groove=texture(tNoise,q*vec2(.009,.041)+seed).b;
    color.a*=(1.-smoothstep(.25,1.,r))*smoothstep(.17,.74,groove);
  }else if(kind==${SWISH}){
    float arc=q.y+sign(seed-.5)*(.71*q.x*q.x-.39);
    color.a*=(1.-smoothstep(.02,.62,abs(arc)))*(1.-q.x*q.x);
  }else if(kind==${BLADE}){
    float stem=abs(q.y+.31*q.x*q.x);
    color.a*=1.-smoothstep(.02,.75,stem+.29*q.x);
    color.rgb*=1.+.32*q.x;
  }else{
    color.a*=1.-smoothstep(.41,1.,r);
    if(kind==${DROP}){
      float glint=1.-smoothstep(.0,.48,length(q-vec2(.12,.37)));
      color.rgb*=.28+1.93*glint+.24*r;
      color.a*=.52+.38*glint+.14*r;
    }
  }
  outC=color;
}`;

const earth=[.47,.303,.16], grit=[.16,.091,.048], green=[.079,.177,.039],
      dry=[.26,.237,.081], spray=[.68,.88,1], chalk=[.86,.93,1],
      powder=[.75,.838,.94], ash=[.44,.39,.32], sole=[.044,.032,.028];
const clamp=T.MathUtils.clamp;
const tau=Math.PI*2;

export function createFootprints({scene,field,phone=false,quality='medium',seed=73163}){
  const small=phone||quality==='low';
  const capacity=small?32:96;
  const stats={live:0,peak:0,spawned:0,impacts:0,draws:0,capacity};
  const particles=Array.from({length:capacity},()=>({}));
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  const data=new Float32Array(capacity*16);
  const buffer=new T.InstancedInterleavedBuffer(data,16).setUsage(T.DynamicDrawUsage);
  for(const [i,key] of ['aAt','aMotion','aSpan','aPaint'].entries())
    geometry.setAttribute(key,new T.InterleavedBufferAttribute(buffer,4,4*i));
  const material=new T.ShaderMaterial({
    name:'Surface contacts',glslVersion:T.GLSL3,uniforms:field.uniforms,
    vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    // Preserve the destination alpha. The lens uses it for floor reflections.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    polygonOffset:true,polygonOffsetFactor:-6.2,polygonOffsetUnits:-26
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name=material.name;mesh.frustumCulled=false;mesh.renderOrder=49;
  mesh.visible=false;geometry.instanceCount=0;
  scene.add(mesh);
  let reduced=false,disposed=false;
  // Independent deterministic stream. Different render rates cannot affect
  // the next contact, the match simulation or the player animation.
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function pack(i,p){
    const k=i*16,t=p.age/p.life;
    const ring=p.type===RING,dust=p.type===DUST;
    const scale=ring?.19+.81*t*(1.65-.65*t):dust?.45+.82*t:1;
    const start=ring||dust||p.type===SCUFF?0:.51;
    const fade=1-T.MathUtils.smoothstep(t,start,1);
    data[k]=p.x;data[k+1]=p.y;data[k+2]=p.z;data[k+3]=p.type;
    // Dust uses the vertical slot for its soft intersection with the floor.
    data[k+4]=p.vx;data[k+5]=dust?p.y-p.ground:p.vy;data[k+6]=p.vz;data[k+7]=t;
    data[k+8]=p.length*scale;data[k+9]=p.width*scale;data[k+10]=p.angle+p.spin*p.age;data[k+11]=p.seed;
    const tint=.81+.37*p.seed;
    data[k+12]=p.color[0]*tint;data[k+13]=p.color[1]*tint;
    data[k+14]=p.color[2]*tint;data[k+15]=p.alpha*fade;
  }
  function flush(){
    mesh.visible=stats.live>0;
    stats.draws=mesh.visible?1:0;
    geometry.instanceCount=stats.live;
    if(mesh.visible)buffer.needsUpdate=true;
  }
  function add(type,x,y,z,ground,vx,vy,vz,drag,gravity,life,length,width,angle,spin,color,alpha){
    let i=stats.live;
    if(i===capacity){
      // Keep an entire new strike together, even when several players hit
      // within one frame. First recycle the oldest fading details.
      i=0;
      for(let j=1;j<capacity;j++){
        const a=particles[j],b=particles[i];
        if(a.age/a.life>b.age/b.life||(a.age===b.age&&a.order<b.order))i=j;
      }
    }else stats.live++;
    const p=particles[i];
    p.type=type;p.x=x;p.y=Math.max(ground,y);p.z=z;p.ground=ground;
    p.vx=vx;p.vy=vy;p.vz=vz;p.drag=drag;p.gravity=gravity;
    p.age=0;p.life=life;p.bounced=false;p.seed=rand();p.order=stats.spawned;
    p.length=length;p.width=width;p.angle=angle;p.spin=spin;p.color=color;p.alpha=alpha;
    pack(i,p);
    stats.spawned++;stats.peak=Math.max(stats.peak,stats.live);
  }
  function emit(e){
    if(disposed||reduced||!e||!Number.isFinite(e.x)||!Number.isFinite(e.z))return 0;
    const {kind,surface,x,z}=e;
    const f=clamp(e.force||0,0,1),skill=clamp(e.quality||0,0,1);
    if(!f)return 0;
    const floor=Number.isFinite(e.ground)?e.ground:0;
    const y=Number.isFinite(e.y)?Math.max(e.y,floor):floor;
    const vx=clamp(e.vx||0,-70,70),vy=clamp(e.vy||0,-70,70),vz=clamp(e.vz||0,-70,70);
    const speed=Math.hypot(vx,vz);
    const angle=speed>.025?Math.atan2(vz,vx):rand()*tau;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const before=stats.spawned;
    const wet=surface==='water'||surface==='wet'||kind==='swim';
    const turf=surface==='grass',snow=surface==='snow',soil=surface==='dust';
    const step=kind==='foot',shot=kind==='kick'||kind==='hit'||kind==='net';
    const airborne=kind==='net'||kind==='hit'||(kind==='kick'&&y-floor>.26);
    const density=(small?.59:1)*(step?.61:1);
    if(!airborne){
      if(wet){
        const radius=(surface==='water'?.28:.155)+f*(step?.207:.39);
        add(RING,x,floor+.012,z,floor,0,0,0,0,0,.28+.34*f,radius,radius,angle,0,spray,.22+.39*f);
      }else if((kind==='brake'||kind==='land'||(step&&f>.76))&&!turf&&!snow&&f>.22){
        const grip=surface==='rubber'?1:surface==='wood'?.46:.67;
        add(SCUFF,x,floor+.011,z,floor,0,0,0,0,0,step?.21:.29+.29*f*grip,step?.123:.08+.186*f,.062,angle,0,
            sole,(step?.13:.17+.24*f)*grip);
      }
      // A light tread on hard surfaces shouldn't continually shed visible dirt.
      const hard=!wet&&!turf&&!snow&&!soil;
      const count=hard?(step||f<.28?0:Math.ceil((surface==='wood'?1:3)*f*density)):Math.round((1+10*f)*density);
      for(let i=0;i<count;i++){
        const side=rand()-.5;
        const spread=rand()*tau;
        const radial=(.12+rand()*.97)*(.3+f);
        const push=(step||kind==='swim'?-1:1)*Math.min(2.4,speed*.21)*(.15+.73*f)*(.3+.7*rand());
        const ux=push*dx+radial*Math.cos(spread),uz=push*dz+radial*Math.sin(spread);
        const px=x-dz*side*.113,pz=z+dx*side*.113;
        const lift=(.24+1.93*f)*(.46+.61*rand());
        const size=(.61+.68*rand())*(.63+.46*f);
        const spin=side*31;
        if(wet){
          add(DROP,px,floor+.019,pz,floor,ux,lift,uz,1,9.81,.61,.012*size,.012*size,angle,0,spray,.45+.39*f);
        }else if(hard||i%4===0){
          const s=(hard?.118:.20)*size;
          add(DUST,px,floor+.028,pz,floor,ux,.295*lift,uz,4.3,.47,.22+.39*f,s,s*.51,side*.44,.09*spin,
              snow?powder:hard?ash:earth,(hard?.131:.187)*(.51+f));
        }else if(turf&&i%3!==0){
          add(BLADE,px,floor+.025,pz,floor,ux,lift,uz,2.85,9.81,.35+.25*f,.03*size,.0071*size,spread,spin,rand()>.71?dry:green,.96);
        }else{
          const s=(snow?.016:.009)*size;
          add(GRIT,px,floor+.016,pz,floor,ux,lift*.85,uz,snow?4.6:1.35,9.81,.28+.26*f,s,s*.79,spread,spin,snow?powder:grit,.89);
        }
      }
    }
    if(shot&&(airborne||skill>.62)&&f>.08){
      // Thin, tapered glints follow the outgoing ball. Skill increases the
      // length and separation of the glints, never the size of a dust cloud.
      const count=1+Math.round(skill*(small?1:2));
      const scale=3.45*f/Math.max(1,Math.hypot(speed,vy));
      for(let i=0;i<count;i++){
        const offset=(i%2?-1:1)*(.043+.032*i+.016*rand())*(1+skill*.4);
        const width=(.008+.013*skill)*(1-.13*i);
        const reach=(.045+.108*skill)*(.53+.53*f)*(1-.21*i);
        add(SWISH,x-dz*offset,y+.068-.039*i+rand()*.023,z+dx*offset,floor,
            vx*scale-dz*offset,vy*scale+.26,vz*scale+dx*offset,3.2,2.9,
            .114+.079*f+.029*rand()-.017*i,reach,width,angle,0,chalk,(.15+.36*skill)*(.46+.54*f));
      }
    }
    if(stats.spawned>before)flush();
    return stats.spawned-before;
  }
  function advance(p,dt,wind){
    if(!p.drag){p.age+=dt;return;}
    // Closed-form drag towards the breeze, plus gravity. If the trajectory
    // crosses the floor, split this frame exactly at contact so a slow frame
    // can't push a secondary ripple sideways or delay a bounce.
    const k=p.drag,terminal=-p.gravity/k;
    let span=Math.min(dt,p.life-p.age),travel=-Math.expm1(-k*span)/k;
    const hits=p.y+p.vy*travel+terminal*(span-travel)<=p.ground;
    if(hits){
      let low=0,high=span;
      for(let i=0;i<13;i++){
        const mid=(low+high)*.5,run=-Math.expm1(-k*mid)/k;
        if(p.y+p.vy*run+terminal*(mid-run)>p.ground)low=mid;
        else high=mid;
      }
      span=high;travel=-Math.expm1(-k*span)/k;
    }
    const drift=wind&&(p.type===BLADE||p.type===DUST)?Math.min(8,wind.z)*.088:0;
    const wx=drift?wind.x*drift:0,wz=drift?wind.y*drift:0;
    p.x+=p.vx*travel+wx*(span-travel);p.vx+=(wx-p.vx)*k*travel;
    p.y+=p.vy*travel+terminal*(span-travel);p.vy+=(terminal-p.vy)*k*travel;
    p.z+=p.vz*travel+wz*(span-travel);p.vz+=(wz-p.vz)*k*travel;
    p.age+=span;
    if(!hits)return;
    stats.impacts++;
    p.y=p.ground+.009;
    if(p.type===DROP&&p.width>.011&&p.vy<-.94){
      p.type=RING;p.drag=p.vx=p.vy=p.vz=0;p.age=dt-span;p.life=.19;
      p.length=p.width=.068+p.width*4;p.alpha=.245;
    }else if((p.type===GRIT||p.type===BLADE)&&!p.bounced&&p.vy<-.63){
      p.vy*=-.18;p.vx*=.54;p.vz*=.54;
      p.angle+=p.spin*p.age*.49;p.spin*=.51;p.bounced=true;
      advance(p,dt-span,wind); // At most one bounce.
    }else p.age=p.life;
  }
  function clear(){stats.live=0;flush();}
  function update(dt,reduce=false){
    reduced=!!reduce;
    if(!stats.live||disposed)return;
    if(reduced||dt>1){clear();return;}
    if(!(dt>0))return;
    const wind=field.uniforms.uWind?.value;
    // Stable compaction keeps overlapping translucent puffs in draw order.
    let n=0;
    for(let i=0;i<stats.live;i++){
      const p=particles[i];
      advance(p,dt,wind);
      if(p.age>=p.life)continue;
      particles[i]=particles[n];particles[n]=p;
      pack(n++,p);
    }
    stats.live=n;
    flush();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;clear();mesh.removeFromParent();geometry.dispose();material.dispose();
  }
  return {emit,update,clear,dispose,stats};
}
