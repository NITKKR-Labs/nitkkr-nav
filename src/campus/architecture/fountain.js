import {immersion} from '../../nature/immersion.js';
// A parcel is evaluated at its time of launch. The stream breaks into
// drops at its apex, and a short second flight begins at the waterline.
import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { rippleProjection } from '../../nature/water-view.js';
import { waterContacts } from '../../nature/water-contact.js';
import { parkBasin, nozzle, plumeCount, jetCount, gravity, streamPoint } from './fountain-layout.js';

const floorVertex=/* glsl */ `
out vec3 vWorld;
out vec2 vBasin;
void main() {
  vBasin=position.xz;
  vec4 point=modelMatrix*vec4(position,1.);
  vWorld=point.xyz;
  gl_Position=projectionMatrix*viewMatrix*point;
}
`;

const floorFragment=/* glsl */ `
${COMMON}
${rippleProjection}
${waterContacts}
${immersion}
in vec3 vWorld;
in vec2 vBasin;
uniform float uParkReflect;
uniform mat4 modelMatrix;
uniform sampler2D tPoolReflection;
uniform mat4 uPoolProjection;
uniform vec2 uImpact[${jetCount*3}];
uniform vec2 uPlume[3];
layout(location=0) out vec4 outC;
const float spacing=${parkBasin.spacing};
const int jets=${jetCount};

vec2 rainfall(vec2 p){
  vec4 seed=hash42(floor(p));
  vec2 d=fract(p)-.5-(seed.rg-.5)*.52;
  float r=length(d);
  float stepTime=fract(uTime*(1.26+seed.z*.68)+seed.w);
  float m=(r-.39*stepTime);
  float pulse=(1.-smoothstep(.0,.089,abs(m)))*(1.-stepTime);
  return d/max(.001,r)*pulse*sin(71.*m);
}

// Use the exact point where each arc hits. Pressure changes move it in
// and out. The foam is local to the disturbance. Two waves can overlap.
void impact(vec2 d,float phase,float swell,vec2 grit,float pixel,
            inout vec2 gradient,inout float froth,inout float edge){
  float r=length(d);
  if(r>1.14*swell)return;
  vec2 v=d/max(.001,r);
  float d0=r/swell;
  float dist=d0+(grit.g-.5)*.066;
  float amp=(1.-smoothstep(.03,1.093,dist))*(1.-smoothstep(.039,.135,pixel));
  float a=dist*33.4-uTime*12.44+phase;
  float ripple=(.71*sin(a)+.29*sin(1.37*a+2.77))*amp;
  gradient+=v*ripple*.107;
  float splash=1.-smoothstep(.019,.196,dist+.114*(grit.r-.5));
  froth+=splash*(.49+.57*grit.g)+.19*amp*step(.51,grit.r)*smoothstep(.71,.99,cos(a));
  edge+=amp*smoothstep(.61,.985,cos(a))*(.16+.65*grit.g);
}
void main(){
  vec3 eye=uCamPos-vWorld,V=normalize(eye);
  vec2 p=vBasin;
  float pixel=max(length(dFdx(p)),length(dFdy(p)));
  float aa=1.-smoothstep(.022,.125,pixel);
  int bank=clamp(int(floor(p.x/spacing+.5)),-1,1);
  vec2 q=p-vec2(float(bank)*spacing,0.);
  float r=length(q);
  vec2 flow=p*.27+uWindScroll*.006;
  vec2 a=texture(tNoise,flow+uTime*vec2(.021,.027)).rb;
  vec2 b=texture(tNoise,p*.68+a*.033-uTime*vec2(.052,.013)).rg;
  vec2 grit=texture(tNoiseHi,1.95*p+b*.36-uTime*vec2(.064,.049)).ga;
  vec2 slope=(a-.5)*.095+(b-.5)*.083+(grit-.5)*aa*.035;
  float froth=0.,edge=0.;
  if(r<1.82)impact(p-uPlume[bank+1],.71,1.374,grit,pixel,slope,froth,edge);
  if(r>.46&&r<2.96){
    float angle=atan(q.x,q.y)-float(bank)*.25;
    int head=int(floor(angle*float(jets)/TAU+.5));
    for(int k=-1;k<=1;k++){
      int j=(head+k+jets)%jets;
      vec2 at=uImpact[(bank+1)*jets+j];
      impact(p-at,float(j)*1.73,.894,grit,pixel,slope,froth,edge);
    }
  }
  if(uRain>.01)slope+=uRain*aa*(rainfall(p*1.95)+rainfall(p*1.36+11.83))*.18;
  vec2 extent=vec2(${parkBasin.rx},${parkBasin.rz})-abs(p);
  float wall=min(extent.x,extent.y);
  float meniscus=(1.-smoothstep(.0,.054,wall))*.39;
  vec3 strike=waterContact(vWorld.xz);
  vec3 N=normalize(mat3(modelMatrix)*vec3(slope.x,1.,slope.y)+vec3(strike.x,0.,strike.y));
  vec3 ray=reflect(-V,N);
  float facing=clamp(dot(V,N),0.,1.);
  vec3 mirror=mix(uFogColor*.77,uSkyColor*1.39,smoothstep(.015,.69,ray.y));
  if(uParkReflect>.001){
    vec4 clip=uPoolProjection*vec4(vWorld,1.);
    vec3 st=rippleUV(clip,uPoolProjection,eye,ray,.328);
    mirror=mix(mirror,texture(tPoolReflection,st.xy).rgb,st.z*uParkReflect);
  }
  // A shallow bed, refracted through the wave slope. Caustics move in
  // crossed narrow cells. Damp corners lose direct light first.
  vec3 through=transpose(mat3(modelMatrix))*refract(-V,N,.751);
  vec2 uv=p+through.xz*.365/max(.18,-through.y);
  vec3 tile=texture(tNoise,uv*.193).rgb;
  vec2 l=texture(tNoise,(uv+a*.087)*.581+uTime*vec2(.011,.047)).rb;
  vec2 m=texture(tNoise,(uv.yx+l*.102)*.459-uTime*vec2(.037,.024)).ga;
  float lens=1.-smoothstep(.004,.063+pixel,.77*abs(l.x+m.x-1.)+.232*abs(m.y-l.y));
  float spark=aa*lens*(.32+.68*b.y);
  float depth=.38+.62*smoothstep(.018,.64,wall+.15*(tile.g-.5));
  vec3 tint=mix(vec3(.014,.114,.127),vec3(.066,.271,.296),smoothstep(.17,.8,tile.g+.23*(l.x-.5)));
  tint=mix(tint,vec3(.032,.142,.155),.68*(1.-smoothstep(.09,.43,wall)));
  vec2 marks=inkRipples(p,(b-.5)*.23+uTime*.027,1.17,pixel);
  tint*=1.+marks.x*(.27+.463*uCastInk);
  float sun=sunAt(vWorld);
  vec3 lamps=lampsAt(vWorld.xz,vWorld.y);
  vec3 light=meadowLight(sun)+lamps;
  vec3 bottom=(tint*light+uSunColor*sun*spark*.127)*depth;
  float fresnel=.095+.816*pow(1.-facing,2.7)+.138*uCastInk;
  vec3 color=mix(bottom,mirror*vec3(.81,.964,1.01),clamp(fresnel,.04,.941));
  float glow=clamp(dot(uSunDir,ray),0.,1.);
  color+=uSunColor*sun*(pow(glow,280.)*1.639+pow(glow,43.)*.091);
  color+=(uSkyColor+uSunColor*sun*.157)*(.07*marks.y+edge*.53+meniscus);
  float foam=clamp(froth*(.79+.413*grit.x)+(.44+.7*grit.y)*(1.-smoothstep(.219,.316,r)),0.,.935);
  color=mix(color,vec3(.748,.915,1.)*(light*.861+uSkyColor*.217),foam);
  color=immersed(color,vWorld,V,strike);
  color+=waterLight(strike,ray);
  color*=mix(.44,1.,smoothstep(.15,.42,r));
  vec3 rgb=.55+.45*cos(vec3(.0,2.17,4.28)+uTime*.977+float(bank)*1.991);
  color+=mix(vec3(.105,.54,.88),rgb,uFestival)*exp(-r*.984)*lampsOn()*(.329+.89*edge+.33*b.x)/uEye;
  outC=vec4(applyFog(color,vWorld),plantMask());
}
`;

// The same instanced ribbon grid also carries a small pool of droplets
// per nozzle. None of the spray is opaque or writes to the depth texture.
const sprayVertex=/* glsl */ `
${COMMON}
in vec4 aNozzle; // direction xz, bank, phase
in vec4 aArc; // radial offset, lift velocity, flight, horizontal reach
in vec4 aSalt; // fixed phase, size, lifetime, direction
out vec3 vWorld;
out vec2 vUv;
out vec4 vWater;
flat out float vMode;
flat out float vSeed;
flat out float vPlume;
const float g=${gravity};
const float lip=${parkBasin.lip};
const float level=${parkBasin.level};
vec3 parcel(float t,float clock,vec2 wind,out vec3 tangent,out float age){
  float born=clock-t*aArc.z;
  float speed=1.+.057*sin(2.07*born+aNozzle.z*.53)+.028*sin(5.27*born+aNozzle.w);
  float lift=aArc.y*speed;
  float fly=(lift+sqrt(lift*lift+2.*g*(lip-level)))/g;
  age=t*fly;
  vec2 run=aNozzle.xy*(aArc.w*speed/aArc.z);
  vec2 drag=wind*mix(.044,.057,vPlume);
  vec2 vel=run+2.*age*drag;
  tangent=vec3(vel.x,lift-age*g,vel.y);
  vec2 xz=vec2(aNozzle.z*${parkBasin.spacing},0.)+aNozzle.xy*aArc.x+age*(run+age*drag);
  return vec3(xz.x,lip+age*(lift-.5*g*age),xz.y);
}
void main(){
  float mode=position.z;
  float t=position.y;
  float age=0.;
  vec3 tangent;
  vMode=mode;
  vSeed=aSalt.y;
  vPlume=step(aArc.w,.7);
  vUv=position.xy;
  float seed=aNozzle.w+TAU*aSalt.x;
  vec2 wind=(transpose(mat3(modelMatrix))*vec3(uWind.x,0.,uWind.y)).xz*min(uWind.z,8.);
  vec3 p;
  float width,opacity,stretch=1.;
  float split=0.;
  if(mode<.5){
    p=parcel(t,uTime,wind,tangent,age);
    float flow=(uTime-t*aArc.z)*19.7+aNozzle.w;
    split=smoothstep(.175,.98,t*(1.+.54*vPlume));
    // Conservation: at the crest the jet slows and the plume expands.
    float radius=clamp(sqrt(aArc.y/max(.67,length(tangent))),.675,1.95);
    float wobble=sin(flow)+.51*sin(flow*2.41+3.37);
    width=mix(.0127,.024,vPlume)*radius*(1.+.29*split*wobble);
    p.xz+=split*(.013+.019*vPlume)*vec2(wobble,cos(flow*1.7));
    opacity=(.83-.5*split)*(1.-smoothstep(.51,.97,t+.19*vPlume));
  }else if(mode<1.5){
    t=fract(uTime/aArc.z+aSalt.x+aNozzle.w*.317);
    p=parcel(t,uTime,wind,tangent,age);
    split=smoothstep(.14,.9,t*(1.+.46*vPlume));
    // Small differences in outflow grow into a fan in descent. The
    // largest beads still hit the core of the impact patch.
    float s=split*(.009+(.088+.071*vPlume)*aSalt.z*aSalt.z);
    p.xz+=vec2(cos(seed),sin(seed))*s;
    p.y+=sin(t*3.14159)*s*(2.*aSalt.w-1.);
    width=(.004+.012*aSalt.y)*(1.+.16*vPlume);
    stretch=1.2+min(6.,length(tangent)*(.42+.82*aSalt.w));
    opacity=smoothstep(.137,.44,t+.073*vPlume)*(.393+.56*aSalt.y);
    opacity*=1.-smoothstep(.973,1.,t);
  }else{
    float life=.14+.21*aSalt.w;
    float stepTime=fract(uTime/life+aSalt.x+aNozzle.w);
    age=stepTime*life;
    float travel=.067+.294*aSalt.z;
    vec2 dir=vec2(cos(seed),sin(seed));
    float drop;
    p=parcel(1.,uTime-age,wind,tangent,drop);
    vec2 outflow=dir*travel/life+.097*tangent.xz;
    p.xz+=outflow*age;
    p.y=level+.006+.5*g*age*(life-age);
    tangent=vec3(outflow.x,g*(.5*life-age),outflow.y);
    width=(.006+.016*aSalt.y)*(1.-.49*stepTime);
    opacity=(.44+.54*aSalt.y)*(1.-smoothstep(.55,1.,stepTime));
    stretch=1.28+1.09*(1.-stepTime);
    split=1.;
  }
  vec3 w=(modelMatrix*vec4(p,1.)).xyz;
  vec3 dir=mat3(modelMatrix)*tangent;
  vec3 V=normalize(uCamPos-w);
  vec3 side=cross(dir,V);
  side*=inversesqrt(max(dot(side,side),.00001));
  float screen=max(.0008,distance(w,uCamPos)/max(300.,projectionMatrix[1].y*441.));
  float cover=width/max(width,screen);
  width=max(width,screen);
  w+=position.x*width*side;
  if(mode>.5)w+=position.y*width*stretch*cross(V,side);
  vWater=vec4(t,opacity*cover,split,uTime-t*aArc.z);
  vWorld=w;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}
`;

const sprayFragment=/* glsl */ `
${COMMON}
in vec3 vWorld;
in vec2 vUv;
in vec4 vWater;
flat in float vMode;
flat in float vSeed;
flat in float vPlume;
layout(location=0) out vec4 outC;
void main(){
  float d=vMode<.5?abs(vUv.x):length(vUv);
  float coverage=1.-smoothstep(.50,1.,d);
  float intensity=vWater.y;
  float fleck=vSeed;
  if(vMode<.5){
    vec2 st=vec2(vWater.w*1.63,vUv.x*.09+vWater.z*.13);
    vec2 marks=texture(tNoise,st).rg;
    fleck=marks.x;
    float sheen=smoothstep(.32,.45,abs(vUv.x+.31));
    float breakup=mix(1.,smoothstep(.092,.65,marks.g+.17),vWater.z);
    intensity*=breakup*(.69+.31*sheen);
  }
  float alpha=clamp(coverage*intensity,0.,.93);
  if(alpha<.016)discard;
  vec3 E=normalize(uCamPos-vWorld);
  float back=max(0.,dot(-E,uSunDir));
  float rim=pow(back,4.)*(1.-uCloudiness);
  float glint=smoothstep(.59,.96,fleck+.17*vWater.z);
  vec3 sky=uSkyColor*(.738+.464*max(.0,E.y));
  vec3 cloud=uSunColor*(.12+.276*glint+.173*rim);
  vec3 c=mix(vec3(.216,.561,.702),vec3(.876,.969,1.),.31+.44*fleck+.21*vWater.z);
  if(vMode<.5) c*=.72+.37*smoothstep(-.13,.26,vUv.x);
  c*=sky+cloud+lampsAt(vWorld.xz,vWorld.y)*.76;
  c+=uSunColor*rim*glint*.319;
  vec3 rgb=.56+.44*cos(vec3(0.,2.17,4.28)+uTime*.977);
  c+=mix(vec3(.194,.587,.837),rgb,uFestival)*(.14+.486*fleck)*lampsOn()/uEye;
  outC=vec4(applyFog(c,vWorld),alpha);
}`;

function sprayMesh(field,emitters){
  const pos=[],salt=[],idx=[],nozzles=[],arcs=[];
  const lite=!!field.liteMaps;
  const segments=lite?23:34;
  for(let j=0;j<=segments;j++){
    for(const dir of [-1,1]){
      pos.push(dir,j/segments,0);
      salt.push(.0,.5,0,1);
    }
    if(j){
      const m=2*j;
      idx.push(m-2,m,m+1,m+1,m-1,m-2);
    }
  }
  const beads=lite?29:54,foam=lite?6:13;
  for(let j=0;j<beads+foam;j++){
    const bottom=j>=beads,phase=bottom?(j-beads+.5)/foam:(j+.5)/beads;
    const extra=[phase,Math.sin(2.1337*j)*.5+.5,Math.cos(3.619*j)*.5+.5,Math.sin(.737*j)*.5+.5];
    const m=pos.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(x,y,bottom?2:1);
      salt.push(...extra);
    }
    idx.push(m,m+1,m+2,m+2,m+3,m);
  }
  for(const n of emitters){
    nozzles.push(n.x,n.z,n.bank,n.phase);
    arcs.push(n.r,n.lift,n.duration,n.reach);
  }
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('aSalt',new THREE.Float32BufferAttribute(salt,4));
  geometry.setAttribute('aNozzle',new THREE.InstancedBufferAttribute(new Float32Array(nozzles),4));
  geometry.setAttribute('aArc',new THREE.InstancedBufferAttribute(new Float32Array(arcs),4));
  geometry.setIndex(idx);
  geometry.instanceCount=emitters.length;
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.6,0),9.5);
  geometry.boundingBox=new THREE.Box3(new THREE.Vector3(-8,parkBasin.level-.08,-2.4),new THREE.Vector3(8,3.8,2.4));
  const spray=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:sprayVertex,fragmentShader:sprayFragment,
    uniforms:field.uniforms,side:THREE.DoubleSide,forceSinglePass:true,
    transparent:true,depthWrite:false
  }));
  spray.name='Fountain mist';
  spray.renderOrder=3;
  return spray;
}

export function fountainWater(field){
  const {rx,rz,level,angle}=parkBasin;
  const layout=new THREE.Group();
  layout.name='Central Park fountain';
  const emitters=[];
  for(let bank=-1;bank<=1;bank++)
    for(let j=0;j<jetCount+plumeCount;j++)emitters.push(nozzle(bank,j));
  const hits=Array.from({length:3*jetCount},()=>new THREE.Vector2());
  const plumes=Array.from({length:3},()=>new THREE.Vector2());
  const shared=field.uniforms;
  shared.uImpact={value:hits};
  shared.uPlume={value:plumes};
  const geometry=new THREE.PlaneGeometry(2*rx,2*rz).rotateX(-Math.PI*.5).translate(0,level,0);
  const water=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:shared,vertexShader:floorVertex,fragmentShader:floorFragment
  }));
  water.userData.waterSurface=true;
  water.name='Central Park waterline';
  const c=Math.cos(angle),s=Math.sin(angle);
  const hit={};
  water.onBeforeRender=()=>{
    const w=shared.uWind.value,speed=Math.min(8,w.z??w[2]);
    const x=(w.x??w[0])*speed,z=(w.y??w[1])*speed;
    const wx=c*x-s*z,wz=s*x+c*z;
    for(const p of plumes)p.set(0,0);
    for(const n of emitters){
      const p=streamPoint(n,1,shared.uTime.value,wx,wz,hit);
      if(n.plume){
        const pl=plumes[n.bank+1];
        pl.x+=p.x/plumeCount;
        pl.y+=p.z/plumeCount;
      }else hits[(n.bank+1)*jetCount+n.i].set(p.x,p.z);
    }
  };
  layout.add(water,sprayMesh(field,emitters));
  return layout;
}
