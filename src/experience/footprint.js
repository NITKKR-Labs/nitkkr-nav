// Contact details live in metres, in the same frame as the ball and feet.
// All materials share one pool and one instanced quad, including the ripples
// left by returning drops. There is no fullscreen effect or extra render target.
import * as T from 'three';
import {COMMON} from '../lib/glsl.js';
import {rippleScale} from './puddle-waves.js';

const DUST=0, BLADE=1, DROP=2, RING=3, GRIT=4, SWISH=5, SCUFF=6, PRINT=7, POWDER=8;
const LEAF=9, LITTER=10, CLIPPING=11, SETTLED=12;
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
  if(kind==${RING} || kind==${SCUFF} || kind==${PRINT} || kind==${LITTER} || kind==${SETTLED}){
    vec2 offset=mat2(axis,vec2(-axis.y,axis.x))*(local*size);
    eye=viewMatrix*vec4(center+vec3(offset.x,dot(aMotion.xz,offset),offset.y),1.);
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
    if(kind==${LEAF})size.y*=.34+.66*abs(sin(phase*1.36));
    if(kind==${CLIPPING}){
      float turn=sin(phase*1.38+5.*aSpan.w);
      size.y*=.51+.49*abs(turn);
      size.x*=.87+.13*cos(phase*.67);
    }
    vec2 offset=mat2(axis,vec2(-axis.y,axis.x))*(local*size);
    if(kind==${DUST}||kind==${POWDER})height=aMotion.y+dot(viewMatrix[1].xy,offset);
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
  if(kind==${POWDER})light=light*.89+uSkyColor*.22+lamps*.23+uSunColor*.079*sun;
  if(kind==${CLIPPING}||kind==${SETTLED}){
    light*=kind==${SETTLED}?.83:.668+.108*sin(phase*1.38+5.*aSpan.w);
    light+=uSkyColor*(kind==${SETTLED}?.72:.48+.09*uCastInk);
    // Transmitted daylight on the thin edge keeps young leaves legible
    // in the shade of their own, still cached, upright canopy.
    light+=uSunColor*(kind==${SETTLED}?.23:.283)*(1.-.81*sun);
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
    float cut=smoothstep(.154,.84,abs(q.x*q.y*1.71+.31*wave+seed-.5));
    float glint=(.17+.51*noise+.26*wave)*(.44+.61*cut);
    float trough=1.-smoothstep(.0,.072+w,abs(crest-.805));
    color.rgb*=mix(.009,.94,smoothstep(.04,.85,rim));
    color.a*=(rim*glint+.28*trough)*min(1.,.057/w);
  }else if(kind==${CLIPPING}||kind==${SETTLED}){
    // One curved lamina with a fine vein, or a short fork bearing a
    // pair of leaves. Both fly and settle in the existing contact draw.
    float spine=q.y+.175*(q.x*q.x-.43)+.119*q.x*(seed-.5);
    float x=q.x+.043;
    float shapeAt=abs(spine)-.822*(1.-x*x)+.157*abs(x);
    if(seed<0.){
      vec2 a=vec2(x+.12,abs(spine)-.316);
      vec2 side=vec2(dot(a,vec2(.74,.67)),dot(a,vec2(-.67,.74)));
      float blade=length(side*vec2(1.56,3.21))+.37*abs(side.x)-.97;
      float twig=max(abs(spine)-.068,abs(x+.11)-.801);
      shapeAt=min(twig,blade);
      if(twig<blade)color.rgb*=vec3(.78,.375,.212);
    }
    float aa=clamp(fwidth(shapeAt)*.6,.037,.246);
    float vein=1.-smoothstep(.013,.071+.29*aa,abs(spine));
    float side=.559+.429*smoothstep(-.09,.13,spine);
    float curled=smoothstep(-.279,-.048,shapeAt);
    float cover=1.-smoothstep(-aa,aa,shapeAt);
    float contact=kind==${SETTLED}?1.-smoothstep(.0,.37+aa,shapeAt):0.;
    color.rgb*=mix(.076,side+.379*vein+.239*curled,cover);
    color.rgb*=vec3(.96+.11*x,.936+.083*x,.93);
    color.a*=max(cover,.56*contact);
  }else if(kind==${LEAF}||kind==${LITTER}){
    float spine=q.y+.31*(q.x*q.x-.42);
    float edge=length(vec2(q.x,spine))+.21*abs(q.x)+.059*sin(q.x*19.+seed);
    float seam=1.-smoothstep(.01,.104,abs(spine));
    color.rgb*=.63+.39*smoothstep(-.12,.09,spine)+.3*seam;
    color.a*=1.-smoothstep(.79,1.,edge);
  }else if(kind==${POWDER}){
    // Small curls break off from the leading edge as the plume expands.
    vec4 flakes=texture(tNoise,q*.178+seed-vec2(.0,.068*t));
    vec4 fine=texture(tNoise,q*.691+seed+vec2(.107*t,.0));
    float edge=r+.49*(flakes.r-.5)+.16*(fine.b-.5);
    float puff=(1.-smoothstep(.14,1.,edge))*(.38+.71*flakes.g);
    float bits=smoothstep(.72,.88,fine.a)*(1.-smoothstep(.45,.97,r));
    float lit=smoothstep(.0,.168,height+.134*(flakes.b-.5));
    color.rgb*=mix(vec3(.31,.438,.691),vec3(1.18,1.21,1.17),lit)+1.05*bits;
    color.a*=min(1.,puff+bits)*smoothstep(0.,.021,height);
  }else if(kind==${DUST}){
    vec2 noise=texture(tNoise,q*.218+seed+.086*t).ga;
    float rim=r+.39*(noise.y-.5);
    color.rgb*=.59+.77*smoothstep(.0,.163,height+.16*(noise.y-.5));
    color.a*=(1.-smoothstep(.06,1.,rim))*(.23+1.12*noise.x)*smoothstep(.0,.031,height);
  }else if(kind==${SCUFF}){
    float groove=texture(tNoise,q*vec2(.009,.041)+seed).b;
    color.a*=(1.-smoothstep(.25,1.,r))*smoothstep(.17,.74,groove);
  }else if(kind==${PRINT}){
    // Forefoot, instep and heel. Feather the grooves below pixel size.
    float width=clamp(fwidth(q.y),.009,.41);
    float toe=length((q-vec2(.33,.015))*vec2(1.64,1.178));
    float heel=length((q+vec2(.554,.0))*vec2(2.66,1.421));
    float body=1.-smoothstep(.91-width,.995+width,min(toe,heel));
    float grooves=abs(fract(4.77*q.x+.38*abs(q.y))-.5);
    float tread=mix(.528+.472*smoothstep(.055,.215,grooves),.87,smoothstep(.08,.28,width));
    float grain=texture(tNoise,q*vec2(.051,.027)+seed).g;
    color.a*=body*tread*smoothstep(.217,.582,grain);
  }else if(kind==${SWISH}){
    float arc=q.y+sign(seed-.5)*(.71*q.x*q.x-.39);
    color.a*=(1.-smoothstep(.02,.62,abs(arc)))*(1.-q.x*q.x);
  }else if(kind==${BLADE}){
    float stem=abs(q.y+.31*q.x*q.x);
    color.a*=1.-smoothstep(.02,.75,stem+.29*q.x);
    color.rgb*=1.+.32*q.x;
  }else{
    if(kind==${DROP}){
      float edge=length(vec2(q.x,q.y/(.756+.341*q.x)));
      float glint=1.-smoothstep(.0,.67,length(q-vec2(.32,.31)));
      color.rgb*=.39+2.34*glint+.38*edge;
      color.a*=(1.-smoothstep(.59,1.,edge))*(.56+.38*glint+.14*r);
    }else color.a*=1.-smoothstep(.41,1.,r);
  }
  outC=color;
}`;

const earth=[.47,.303,.16], grit=[.16,.091,.048], green=[.079,.177,.039],
      dry=[.26,.237,.081], spray=[.68,.88,1], chalk=[.86,.93,1],
      powder=[.75,.838,.94], ash=[.44,.39,.32], sole=[.044,.032,.028],clay=[.095,.056,.029],
      copper=[.69,.163,.029],rust=[.34,.071,.024],petal=[1.,.567,.669],ochre=[.98,.466,.041];
const clamp=T.MathUtils.clamp;
const tau=Math.PI*2;
const cutColours=[[.281,.373,.051],[.131,.229,.039],[.438,.512,.094],[.099,.171,.028],[.208,.301,.042]];

export function createFootprints({scene,field,phone=false,quality='medium',seed=73163,surfaceAt}){
  const small=phone||quality==='low';
  const capacity=small?32:96;
  const stats={live:0,peak:0,spawned:0,impacts:0,draws:0,prints:0,pivots:0,capacity,breaks:0,clippings:0};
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
  let reduced=false,disposed=false,sx=0,sz=0,baseX=0,baseZ=0;
  // Independent deterministic stream. Different render rates cannot affect
  // the next contact, the match simulation or the player animation.
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function pack(i,p){
    const k=i*16,t=Math.max(0,p.age/p.life);
    const ring=p.type===RING,dust=p.type===DUST||p.type===POWDER;
    const scale=ring?rippleScale(t):dust?.45+.82*t:1;
    const start=ring||dust||p.type===SCUFF||p.type===PRINT?0:.51;
    const fade=1-T.MathUtils.smoothstep(t,start,1);
    data[k]=p.x;data[k+1]=p.y;data[k+2]=p.z;data[k+3]=p.type;
    // Flat contacts store their support gradient in unused velocity slots.
    data[k+4]=p.drag?p.vx:p.sx;data[k+5]=dust?p.y-p.ground:p.vy;data[k+6]=p.drag?p.vz:p.sz;data[k+7]=t;
    data[k+8]=p.length*scale;data[k+9]=p.width*scale;data[k+10]=p.angle+p.spin*p.age;
    data[k+11]=p.twig?-p.seed-.01:p.seed;
    const tint=.81+.37*p.seed;
    data[k+12]=p.color[0]*tint;data[k+13]=p.color[1]*tint;
    data[k+14]=p.color[2]*tint;data[k+15]=p.age<0?0:p.alpha*fade;
  }
  function flush(){
    mesh.visible=stats.live>0;
    stats.draws=mesh.visible?1:0;
    geometry.instanceCount=stats.live;
    if(mesh.visible)buffer.needsUpdate=true;
  }
  function add(type,x,y,z,ground,vx,vy,vz,drag,gravity,life,length,width,angle,spin,color,alpha,twig=false,delay=0){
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
    const offset=(x-baseX)*sx+(z-baseZ)*sz;
    p.type=type;p.x=x;p.y=Math.max(ground,y)+offset;p.z=z;p.ground=ground+offset;
    p.sx=sx;p.sz=sz;
    p.vx=vx;p.vy=vy;p.vz=vz;p.drag=drag;p.gravity=gravity;
    p.age=-delay;p.life=life;p.bounced=false;p.seed=rand();p.order=stats.spawned;p.twig=twig;
    p.length=length;p.width=width;p.angle=angle;p.spin=spin;p.color=color;p.alpha=alpha;
    pack(i,p);
    stats.spawned++;stats.peak=Math.max(stats.peak,stats.live);
  }
  function branches(c,weather={}){
    if(disposed||reduced||!c)return 0;
    const {x,z,dx,dz,force:f,crush,base,top}=c;
    const height=Math.min(1.35,top-base),wet=weather.wet||0;
    const floor=surfaceAt?.(x,z)??field.heightAt?.(x,z)??0;
    const kind=c.plant.kind;
    const scale=(kind==='crown'?.33:1)*clamp(.62+height*.5,.69,1);
    const count=Math.round((small?.49:1)*(8+21*f+9*crush)*scale);
    const fallen=Math.round((small?.46:1)*(9+7*f)*scale);
    const bloom=c.plant.kind==='flower',season=field.uniforms.uSeason?.value||0;
    sx=sz=0;baseX=x;baseZ=z;
    stats.breaks++;stats.clippings+=count+fallen;
    // Low sprigs are sheared off next to the shoe. Keep a small trail
    // inside the opening, with its own support height at each landing.
    for(let i=0;i<fallen;i++){
      const along=((i+rand())/fallen-.54)*Math.min(1.27,c.radius*1.55);
      const side=(i%2?1:-1)*(.033+rand()*.209);
      const a=x+along*dx-side*dz,b=z+along*dz+side*dx;
      const ground=surfaceAt?.(a,b)??field.heightAt?.(a,b)??floor;
      const size=(.079+.035*rand())*(.71+.29*scale),twig=i===2;
      add(SETTLED,a,ground+.017+rand()*.016,b,ground,0,0,0,0,0,2.64+rand()*1.86,
        twig?.136:size,twig?.084:size*(.54+.094*rand()),rand()*tau,0,
        cutColours[(i*3+1)%cutColours.length],.97,twig,Math.max(0,.54+along)*(c.crossing??.1));
    }
    for(let i=0;i<count;i++){
      const twig=i%11===4,side=i%2?1:-1;
      // Stagger both arcs. Low-discrepancy launch angles leave air
      // between neighbouring tips even for a small mobile burst.
      const arc=(i*.618034+rand()*.175)%1;
      const span=(.151+.201*rand())*side,along=(rand()-.5)*.939;
      const size=(twig?.124:.071+.034*rand())*(.92+.12*f)*(.73+.27*scale);
      const push=(.25+1.07*rand())*f-.61;
      const out=side*(.672+3.639*arc)*(.623+.687*f);
      const up=(1-wet*.19)*(.519+f*(.248+1.93*rand()));
      const settle=i%7===1;
      const tint=bloom&&i%5===3?petal:season>0&&rand()<.47?(rand()>.48?ochre:copper):
        cutColours[Math.floor(rand()*cutColours.length)];
      const travel=settle?.39:1;
      // A second, smaller shower reaches the rear foot as it exits.
      const delay=!settle?(c.crossing||.1)*(.033+(1.68-.47*f)*((i+.5)/count)):0;
      add(CLIPPING,x+dx*along-dz*span,Math.max(base,floor)+height*(settle?.16:.416+.461*rand()),z+dz*along+dx*span,
        floor,(dx*push-dz*out)*travel,settle?.12:up,(dz*push+dx*out)*travel,twig?1.05:1.32+1.64*rand(),
        (twig?9.81:5.41+1.6*rand())+wet*.93,2.16,size,size*(twig?.71:.5+.138*rand()),
        rand()*tau,side*(2.62+rand()*9.8),tint,1,twig,delay);
    }
    if(weather.snow>.16){
      const n=Math.ceil((small?2:5)*weather.snow*f);
      for(let i=0;i<n;i++){
        const s=(rand()-.5)*1.16;
        add(POWDER,x-dz*s,floor+height*.81,z+dx*s,floor,dx-2*s*dz,rand()*.65,dz+2*s*dx,
          2.15,4.1,.42,.22,.18,rand()*tau,s*2,powder,.43);
      }
    }else if(wet>.31){
      // A wet canopy throws off small beads. They are too small to make
      // a puddle ring on the dry ground beside the shrub.
      const n=Math.ceil((small?4:9)*wet*f);
      for(let i=0;i<n;i++){
        const s=(rand()-.5)*1.16;
        add(DROP,x-dz*s*.71,floor+height*(.48+.45*rand()),z+dx*s*.71,floor,
          dx-3*s*dz,rand()*1.52,dz+3*s*dx,1.18,9.81,.61,.009,.006+.003*rand(),0,0,spray,.81);
      }
    }
    flush();
    return count+fallen;
  }
  function emit(e){
    if(disposed||reduced||!e||!Number.isFinite(e.x)||!Number.isFinite(e.z))return 0;
    const {kind,surface,x,z}=e;
    const f=clamp(e.force||0,0,1),skill=clamp(e.quality||0,0,1);
    if(!f)return 0;
    const floor=Number.isFinite(e.ground)?e.ground:0;
    sx=e.sx||0;sz=e.sz||0;baseX=x;baseZ=z;
    const y=Number.isFinite(e.y)?Math.max(e.y,floor):floor;
    const vx=clamp(e.vx||0,-70,70),vy=clamp(e.vy||0,-70,70),vz=clamp(e.vz||0,-70,70);
    const speed=Math.hypot(vx,vz);
    const angle=speed>.025?Math.atan2(vz,vx):Number.isFinite(e.heading)?e.heading:rand()*tau;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const before=stats.spawned;
    const mud=e.track==='mud';
    const wet=!mud&&(surface==='water'||surface==='wet'||kind==='swim');
    const turf=surface==='grass',snow=surface==='snow',soil=surface==='dust'||mud;
    const step=kind==='foot',shot=kind==='kick'||kind==='hit'||kind==='net';
    const airborne=kind==='net'||kind==='hit'||(kind==='kick'&&y-floor>.26);
    const roll=kind==='roll',depth=e.depth??1;
    const density=(small?.59:1)*(roll?.307:step?.73:1);
    if(!airborne){
      if(wet){
        const radius=e.wave?e.wave.radius/.86:(surface==='water'?.28:.155)+f*(step?.207:.39);
        const life=e.wave?.life??.28+.34*f;
        const yaw=Number.isFinite(e.heading)?e.heading:angle;
        // The basin already propagates the pressure wave. Leave only
        // a short broken edge of foam around a foot as it enters.
        const wading=e.personal&&surface==='water'&&step;
        const strength=(.21+.44*f)*(.41+.59*depth)*(wading?.31:1);
        const aspect=e.wave?.aspect||(wading?1.29:1);
        add(RING,x,floor+.007,z,floor,0,0,0,0,0,wading?life*.69:life,radius,radius/aspect,yaw,0,spray,strength);
        if(e.personal&&depth>.29&&f>.22){
          // A tyre or heel squeezes water out to either side. The fastest
          // jets carry the narrowest beads outwards on shallower arcs.
          const rays=small?1:roll?2:3;
          for(const side of [-1,1]){
            const vigor=(.83+.31*rand())*(.71+.36*depth);
            for(let i=0;i<rays;i++){
              const fan=(i+.11+.72*rand())/rays;
              const back=(roll?.27:.107)*speed*(.67+rand()*.41)+rand()*.31;
              const out=side*(.29+(.76+1.17*f)*(.24+.83*fan))*vigor;
              const lift=(.81+1.91*f)*(.95-.61*fan)*vigor;
              const s=(.013+.007*f)*(1.-.41*fan)*(.84+.34*rand())*(wading?1.29:1);
              add(DROP,x-side*dz*.041,floor+.025,z+side*dx*.041,floor,
                -dx*back-dz*out,lift,-dz*back+dx*out,1.47,9.81,.63,
                s*1.23,s*.82,angle,0,chalk,.72+.24*depth);
            }
          }
        }
      }else if(step&&e.transfer>0){
        const heading=Number.isFinite(e.heading)?e.heading:angle;
        const damp=clamp(e.transfer,0,1);
        const forward=.061;
        add(PRINT,x+Math.cos(heading)*forward,floor+.009,z+Math.sin(heading)*forward,
          floor,0,0,0,0,0,1.65+1.82*damp,.141,.064,heading,0,sole,.523*damp);
        stats.prints++;
      }else if(turf&&kind==='brake'&&f>.31){
        add(SCUFF,x-.062*dx,floor+.013,z-.062*dz,floor,0,0,0,0,0,.86+.63*f,
          .082+.191*f,.071+.031*f,angle,0,grit,.294+.47*f);
        stats.pivots++;
      }else if((kind==='brake'||kind==='land'||(step&&f>.76&&!e.track))&&!turf&&!snow&&f>.22){
        const grip=surface==='rubber'?1:surface==='wood'?.46:.67;
        add(SCUFF,x,floor+.011,z,floor,0,0,0,0,0,step?.21:.29+.29*f*grip,step?.123:.08+.186*f,.062,angle,0,
            sole,(step?.13:.17+.24*f)*grip);
      }
      if(e.litter&&!wet&&!snow&&!mud){
        const pink=e.litter==='petal';
        const count=Math.round((.83+3.45*f)*density+rand()*.37);
        for(let i=0;i<count;i++){
          const side=rand()-.5;
          const s=(pink?.028:.049)*(.63+.74*rand());
          const push=-speed*(.14+.21*rand()),out=side*(.54+2.23*f);
          const color=pink?petal:rand()<.32?ochre:rand()<.5?rust:copper;
          add(LEAF,x-dz*.24*side,floor+.021,z+dx*.24*side,floor,
            dx*push-dz*out,.41+(.79+rand())*f,dz*push+dx*out,2.51,3.29,.81,
            s,s*(pink?.68:.41),rand()*tau,side*28.,color,.97);
        }
      }
      if((soil||snow)&&!mud&&e.personal&&f>.23){
        // The shoe presses outwards at its edges. Loose sand shears in
        // low fans, lighter powder lifts and drifts with the breeze.
        const cloud=snow?POWDER:DUST;
        const kick=(roll?.42:.56)+.97*f;
        const back=Math.min(1.6,speed*.123);
        const fans=roll||small?1:2;
        for(let i=0;i<fans;i++){
          const side=fans===1?(rand()<.5?-1:1):i*2-1;
          const spread=side*(.67+.54*rand())*kick;
          const scale=(.136+.182*f)*(.76+.45*rand());
          add(cloud,x-side*dz*.04,floor+.03,z+side*dx*.04,floor,
            -dx*back-dz*spread,(snow?.9:.61)*(.29+f),-dz*back+dx*spread,2.94,snow?.83:1.04,
            .235+.29*f,scale,scale*.65,side*.274,side*.81,snow?powder:earth,(snow?.57:.468)*(.45+.68*f));
        }
      }
      // A light tread on hard surfaces shouldn't continually shed visible dirt.
      const hard=!wet&&!turf&&!snow&&!soil;
      const count=hard?(step||roll||f<.28?0:Math.ceil((surface==='wood'?1:3)*f*density)):
        Math.round((1+(wet?11:10)*f)*density*(wet?.53+.62*depth:1));
      for(let i=0;i<count;i++){
        const side=rand()-.5;
        const spread=rand()*tau;
        const radial=(.12+rand()*.97)*(.3+f);
        const push=(step||roll||kind==='swim'?-1:1)*Math.min(2.4,speed*.21)*(.15+.73*f)*(.3+.7*rand());
        const ux=push*dx+radial*Math.cos(spread),uz=push*dz+radial*Math.sin(spread);
        const px=x-dz*side*.113,pz=z+dx*side*.113;
        const lift=(.24+1.93*f)*(.46+.61*rand());
        const size=(.61+.68*rand())*(.63+.46*f);
        const spin=side*31;
        if(wet){
          const across=(i%2===0?-1:1)*(.18+.92*rand())*(.38+f);
          const back=roll?speed*.209:0;
          const s=size*(.007+.006*depth);
          add(DROP,px,floor+.019,pz,floor,ux-dz*across-dx*back,lift*(.47+.64*depth),
            uz+dx*across-dz*back,1,9.81,.61,s,s*.79,angle,0,spray,.41+.43*f);
        }else if(snow&&i%4===0){
          const s=(.198+.117*f)*size;
          add(POWDER,px,floor+.022,pz,floor,ux,.53*lift,uz,3.9,.71,.24+.44*f,s,s*.71,
            side*.44,.104*spin,powder,.33+.364*f);
        }else if(mud){
          // Saturated earth sticks together. Use heavy clods instead of
          // dry dust or water rings on wet sand.
          const s=.013*size;
          add(GRIT,px,floor+.016,pz,floor,ux,.62*lift,uz,1.24,9.81,.19+.17*f,
            s,s*.72,spread,spin,clay,.88);
        }else if(hard||i%4===0&&!e.damp){
          const s=(hard?.118:soil?.262:.17)*size;
          add(DUST,px,floor+.028,pz,floor,ux,.295*lift,uz,4.3,.47,.22+.39*f,s,s*.51,side*.44,.09*spin,
              hard?ash:earth,(hard?.131:soil?.338:.142)*(.51+f));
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
    if(p.age<0){
      if(p.age+dt<=0){p.age+=dt;return;}
      dt+=p.age;p.age=0;
    }
    if(!p.drag){p.age+=dt;return;}
    // Closed-form drag towards the breeze, plus gravity. If the trajectory
    // crosses the floor, split this frame exactly at contact so a slow frame
    // can't push a secondary ripple sideways or delay a bounce.
    const k=p.drag,terminal=-p.gravity/k;
    let span=Math.min(dt,p.life-p.age),travel=-Math.expm1(-k*span)/k;
    const drift=wind&&(p.type===BLADE||p.type===LEAF||p.type===CLIPPING||p.type===DUST||p.type===POWDER)?Math.min(8,wind.z)*.088:0;
    const wx=drift?wind.x*drift:0,wz=drift?wind.y*drift:0;
    const relative=p.vy-p.sx*p.vx-p.sz*p.vz,end=terminal-p.sx*wx-p.sz*wz;
    const hits=p.y+relative*travel+end*(span-travel)<=p.ground;
    if(hits){
      let low=0,high=span;
      for(let i=0;i<13;i++){
        const mid=(low+high)*.5,run=-Math.expm1(-k*mid)/k;
        if(p.y+relative*run+end*(mid-run)>p.ground)low=mid;
        else high=mid;
      }
      span=high;travel=-Math.expm1(-k*span)/k;
    }
    p.ground+=(p.vy-relative)*travel+(terminal-end)*(span-travel);
    p.x+=p.vx*travel+wx*(span-travel);p.vx+=(wx-p.vx)*k*travel;
    p.y+=p.vy*travel+terminal*(span-travel);p.vy+=(terminal-p.vy)*k*travel;
    p.z+=p.vz*travel+wz*(span-travel);p.vz+=(wz-p.vz)*k*travel;
    p.age+=span;
    if(!hits)return;
    stats.impacts++;
    p.y=p.ground+.009;
    if(p.type===CLIPPING){
      p.angle+=p.spin*p.age;
      p.type=SETTLED;p.drag=p.vx=p.vy=p.vz=p.spin=0;
      p.age=dt-span;p.life=2.07+1.78*p.seed;
      p.y=(surfaceAt?.(p.x,p.z)??field.heightAt?.(p.x,p.z)??p.ground)+.008+.011*p.seed;
    }else if(p.type===LEAF){
      p.type=LITTER;p.drag=p.vx=p.vy=p.vz=p.spin=0;
      p.age=dt-span;p.life=.34+.42*p.seed;
    }else if(p.type===DROP&&p.width>.009&&p.vy<-.94){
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
  return {emit,branches,update,clear,dispose,stats};
}
