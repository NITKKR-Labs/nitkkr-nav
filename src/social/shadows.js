import * as T from 'three';
import {courtLights} from './court-light.js';
import {ballHeight} from './recreation.js';
import {swimming} from './protocol.js';
import {batFrame} from './cricket.js';

// Draw all ground contacts in one instanced pass. Close students also have
// a cast shadow calculated from sixteen points on their animated skeleton.
// Unioning the limbs before blending avoids a stack of dark patches on the
// torso. The far crowd uses one broad projected contact each.
const vertex=/* glsl */ `
in vec4 aLayer;
in vec4 aSpine,aNeck,aLeft,aRight,aHands,aKnees,aHeels,aToes;
flat out vec4 vLayer,vSpine,vNeck,vLeft,vRight,vHands,vKnees,vHeels,vToes;
out vec2 point,local;
void main(){
  vLayer=aLayer;vSpine=aSpine;vNeck=aNeck;
  vLeft=aLeft;vRight=aRight;vHands=aHands;
  vKnees=aKnees;vHeels=aHeels;vToes=aToes;
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  local=2.*uv-1.;
  point=p.xz;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;
const fragment=/* glsl */ `
uniform sampler2D tShade;
uniform sampler2D tNoiseHi;
uniform vec2 uWindScroll;
uniform float uCloudShade;
uniform vec2 uExtentMin;
uniform float uExtentInv,uNight;
flat in vec4 vLayer,vSpine,vNeck,vLeft,vRight,vHands,vKnees,vHeels,vToes;
in vec2 point,local;
layout(location=0) out vec4 outC;
float limb(vec2 a,vec2 b,float r){
  vec2 ab=b-a,q=point-a;
  float k=clamp(dot(q,ab)/max(1e-6,dot(ab,ab)),0.,1.);
  return length(q-k*ab)-r*vLayer.z;
}
void main(){
  float shade;
  if(vLayer.y<-.5){
    // A rounded heel and slightly wider toe settle onto the surface.
    vec2 s=vec2(local.x,local.y);
    float r=length(vec2(s.x,1.79*max(0.,abs(s.y)-.389)));
    shade=.573*(1.-smoothstep(.19,.69,r))+.427*(1.-smoothstep(.21,1.,length(local)));
  }else if(vLayer.y<.5){
    float s=1.-smoothstep(.004,1.,dot(local,local));
    shade=s*s;
  }else if(vLayer.y>1.5){
    float width=mix(.192,.41,smoothstep(-.56,-.39,local.y));
    shade=1.-smoothstep(-.21,.33,max(abs(local.x)-width,abs(local.y)-.815));
  }else{
    float d=limb(vSpine.xy,vSpine.zw,.175);
    d=min(d,limb(vSpine.zw,vNeck.xy,.115));
    d=min(d,limb(vNeck.xy,vNeck.zw,.107));
    d=min(d,limb(vLeft.xy,vRight.xy,.103));
    d=min(d,limb(vLeft.xy,vLeft.zw,.082));
    d=min(d,limb(vRight.xy,vRight.zw,.082));
    d=min(d,limb(vLeft.zw,vHands.xy,.055));
    d=min(d,limb(vRight.zw,vHands.zw,.055));
    vec2 spread=(vLeft.xy-vRight.xy)*.23;
    d=min(d,limb(vSpine.xy+spread,vKnees.xy,.104));
    d=min(d,limb(vSpine.xy-spread,vKnees.zw,.104));
    d=min(d,limb(vKnees.xy,vHeels.xy,.082));
    d=min(d,limb(vKnees.zw,vHeels.zw,.082));
    d=min(d,limb(vHeels.xy,vToes.xy,.07));
    d=min(d,limb(vHeels.zw,vToes.zw,.07));
    float aa=vLayer.w+.49*min(fwidth(d),.061);
    shade=1.-smoothstep(-aa,aa,d);
  }
  if(vLayer.y>.1 && vLayer.y!=1.25){
    vec2 cover=texture(tShade,(point-uExtentMin)*uExtentInv).rg;
    // Match the moving cloud sample used by openUnder on roads and
    // outdoor surfaces. A sunny gap keeps its full shadow contrast.
    vec2 drift=(point-uWindScroll*2.6)/3400.;
    float cloud=.7*texture(tNoiseHi,drift).b+.3*texture(tNoiseHi,drift*2.7+.19).a;
    shade*=1.-uCloudShade*smoothstep(.47,.6,cloud);
    shade*=1.-max(.792*cover.r,smoothstep(.4,.6,cover.g));
  }
  // Floodlit shadows lose contrast through the night exposure curve.
  // Darken toward a cool neutral, retaining the painted court below.
  float lampPass=vLayer.y==1.25?1.:0.;
  vec3 colour=mix(vec3(.008,.015,.024),vec3(.001,.003,.006),lampPass*uNight);
  outC=vec4(colour,shade*vLayer.x*(1.-.21*uNight*(1.-lampPass)));
}
`;

const V=(...xyz)=>new T.Vector3(...xyz);
const up=V(0,1,0);
const pointList=[
  ['pelvis',0,.967,.01],['spine_03',0,1.427,.015],
  ['neck_01',0,1.579,.004],['Head',0,1.731,.013],
  ['upperarm_l',.19,1.509,-.075],['lowerarm_l',.454,1.509,-.08],
  ['upperarm_r',-.19,1.509,-.075],['lowerarm_r',-.454,1.509,-.08],
  ['hand_l',.838,1.509,-.075],['hand_r',-.838,1.509,-.075],
  ['calf_l',.113,.545,-.007],['calf_r',-.113,.545,-.007],
  ['foot_l',.113,.043,-.071],['foot_r',-.113,.043,-.071],
  ['ball_l',.116,.024,.148],['ball_r',-.116,.024,.148]
];

export function shadows(parent,field,capacity,rig,rows,surfaceAt){
  const uniforms=field.uniforms;
  const material=new T.ShaderMaterial({
    name:'Student contact shadows',glslVersion:T.GLSL3,
    vertexShader:vertex,fragmentShader:fragment,
    uniforms:{
      uNight:uniforms.uNight,tShade:uniforms.tShade,
      tNoiseHi:uniforms.tNoiseHi??uniforms.tShade,
      uCloudShade:uniforms.uCloudShade??{value:0},uWindScroll:uniforms.uWindScroll??{value:new T.Vector2()},
      uExtentMin:uniforms.uExtentMin??{value:new T.Vector2()},uExtentInv:uniforms.uExtentInv??{value:0}
    },
    // The scene uses alpha to identify reflective floors. Keep this intact.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    // Pavement, courts and activity paint use slope offsets of -4, -5
    // and -6. Lifting a decal by a few mm does not win the depth test
    // at walking distances. Keep it just ahead of the paint instead.
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6.18,polygonOffsetUnits:-26,
  });
  const max=capacity*6;
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const attrs=['aLayer','aSpine','aNeck','aLeft','aRight','aHands','aKnees','aHeels','aToes'].map(name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage);
    plane.setAttribute(name,a);
    return a;
  });
  const mesh=new T.InstancedMesh(plane,material,max);
  mesh.name=material.name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.count=0;
  parent.add(mesh);
  const size=V(),centre=V(),temp=V(),rotation=new T.Quaternion();
  const grip=V(),toe=V();
  const joint=new T.Matrix4(),pose=new T.Matrix4();
  const joints=pointList.map(([name,x,y,z])=>({at:rig.index[name]*16,bind:V(x,y,z),world:V()}));
  let floor=0,base=0,presence=1;
  function stamp(x,z,w,d,yaw,alpha,type=0,width=1,blur=0,level=floor){
    const i=mesh.count++;
    centre.set(x,level+.006,z);size.set(w,1,d);rotation.setFromAxisAngle(up,yaw);
    attrs[0].setXYZW(i,alpha*presence,type,width,blur);
    mesh.setMatrixAt(i,pose.compose(centre,rotation,size));
  }
  function sample(i,model){
    const {at,bind,world}=joints[i];
    return world.copy(bind).applyMatrix4(joint.fromArray(rows,base+at)).applyMatrix4(model);
  }
  function shoe(heel,toe,scale,sampleFloor){
    const x=.46*heel.x+.54*toe.x,z=.46*heel.z+.54*toe.z;
    const support=sampleFloor?.(x,z)??floor;
    const level=Math.abs(support-floor)<.15?support:floor;
    const near=Math.max(0,Math.min(heel.y-.038*scale,toe.y-.022*scale)-level);
    if(near>.25)return;
    const alpha=.777*(1.-T.MathUtils.smoothstep(near,0,.249));
    const yaw=Math.atan2(toe.x-heel.x,toe.z-heel.z);
    stamp(x,z,.277*scale+near*.38,.512*scale+near*.37,yaw,alpha,-1,1,0,level);
  }
  const bank=[{},{}];
  function outline(model,dx,dz,w,strength,kind){
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(let i=0;i<16;i++){
      const p=sample(i,model);
      const h=Math.max(0,p.y-floor);
      p.x+=h*dx;p.z+=h*dz;
      const at=mesh.count*4+2*(i%2);
      attrs[1+(i>>1)].array[at]=p.x;attrs[1+(i>>1)].array[at+1]=p.z;
      minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
      minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
    }
    const pad=.339;
    stamp(.5*(minX+maxX),.5*(minZ+maxZ),maxX-minX+2*pad,maxZ-minZ+2*pad,0,
      .582*strength,kind,w,kind===1?.024+.048*(1-strength):.076);
  }
  function push(person,level,row,model,close,look){
    const routine=person.workout;
    presence=person.presence??1;
    if(person.local&&uniforms.uWalker)uniforms.uWalker.value.w=0;
    if(!person.ground||swimming(routine?.kind))return;
    floor=routine?.kind==='pullup'?level-2.154:level;
    base=row*rig.rowSize;
    if(!Number.isFinite(floor))return;
    const w=routine?1:look.scale*look.width;
    const rider=!!person.bike;
    const yaw=person.yaw;
    const x=person.x,z=person.z;
    // Contact darkening follows ankles, soles and wheels. It stays visible
    // in shaded walkways, under clouds and on upstairs floors.
    stamp(x,z,rider?.69:.993, rider?2.1:.942,yaw,rider?.276:.204);
    if(close){
      if(rider){
        for(const axle of [.622,-.453]){
          temp.set(0,0,axle).applyMatrix4(model);
          stamp(temp.x,temp.z,.137,.396,yaw,.639);
        }
      }else{
        const support=person.interiorLight||routine||person.seat||level>.36?null:surfaceAt;
        for(let k=0;k<2;k++)shoe(sample(12+k,model),sample(14+k,model),routine?1:look.scale,support);
      }
      if(routine?.rise&&!routine.ball){
        const basket=routine.kind==='dribble';
        temp.set(basket?-.394:-.139,0,basket?.347:.339).applyMatrix4(model);
        const h=ballHeight(routine);
        stamp(temp.x,temp.z,.32+.155*h,.32+.155*h,0,.646-.451*h);
      }
    }
    // Keep the ball's landing cue across a pass between detail levels.
    if(routine?.drawBall){
      temp.copy(routine.ball).applyMatrix4(model);
      const h=routine.ball.y;
      stamp(temp.x,temp.z,.32+.155*h,.32+.155*h,0,.643/(1.+1.4*h));
    }
    const night=uniforms.uNight.value;
    if(!person.interiorLight&&night>.153&&close&&!rider&&floor<.2&&
      mesh.count+2<=max&&courtLights(x,z,bank)){
      const power=T.MathUtils.smoothstep(night,.153,.721);
      for(const source of bank)outline(model,source.x,source.z,w,power*source.strength*3.17,1.25);
    }
    const sun=uniforms.uSunDir.value;
    if(person.interiorLight||sun.y<.021||uniforms.uNight.value>.77)return;
    const ratio=1/Math.max(.245,sun.y);
    const dx=-sun.x*ratio,dz=-sun.z*ratio;
    const sunColor=uniforms.uSunColor?.value;
    const strength=Math.min(1,(sunColor?.x??sunColor?.r??2.4)*.663)*
      T.MathUtils.smoothstep(sun.y,.021,.212);
    if(strength<.026)return;
    if(!close){
      const d=1.72*Math.hypot(dx,dz);
      stamp(x+.742*dx,z+.742*dz,.919,d+.623,Math.atan2(dx,dz),.49*strength,.25);
      return;
    }
    outline(model,dx,dz,w,strength,1);
    if(routine?.kind==='bat'){
      const b=batFrame(routine.phase,routine.aim);
      grip.set(b.gripX,b.gripY,b.gripZ).applyMatrix4(model);
      toe.set(b.gripX+.714*b.dx,b.gripY+.714*b.dy,b.gripZ+.714*b.dz).applyMatrix4(model);
      grip.x+=(grip.y-floor)*dx;grip.z+=(grip.y-floor)*dz;
      toe.x+=(toe.y-floor)*dx;toe.z+=(toe.y-floor)*dz;
      const x=toe.x-grip.x,z=toe.z-grip.z;
      stamp((grip.x+toe.x)*.5,(grip.z+toe.z)*.5,.274,Math.hypot(x,z)*1.226,
        Math.atan2(x,z),.429*strength,2);
    }
    if(person.cover)stamp(x+2.07*dx,z+2.07*dz,1.61,1.61,0,.538*strength,.25);
  }
  function flush(){
    mesh.visible=mesh.count>0;
    if(!mesh.count)return;
    // Only the front of the reserved batch is populated in most views.
    for(const a of attrs){
      a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*4);a.needsUpdate=true;
    }
    mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,push,flush};
}

