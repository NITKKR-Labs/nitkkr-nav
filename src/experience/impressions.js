// Grounded, local shoe impressions. A strike updates one small instance
// record. The shader rounds the walls and gradually fills them back in.
import * as T from 'three';
import {COMMON} from '../lib/glsl.js';
import {sheltered} from './shoe-transfer.js';
import {pitchSoil,pitchTrails} from './pitch-trails.js';

const SNOW=1, SAND=2, MUD=3;

// Metres relative to the sole centre, across then forward. The inside
// arch, rounder heel and toe bias are mirrored between the shoes.
const profile=/* glsl */ `
float outsole(vec2 q,float foot){
  if(foot==0.)return abs(q.x)-.025;
  if(foot>1.)return abs(q.x)-.052;
  float x=q.x*foot;
  float front=length(vec2(x+.005+.124*max(q.y-.041,0.),
    max(0.,abs(q.y-.047)-.037)))-.052;
  float heel=length(vec2(x-.004,max(0.,abs(q.y+.072)-.022)))-.041;
  float join_=clamp(.5+.5*(heel-front)/.052,0.,1.);
  float boundary=mix(heel,front,join_)-.052*join_*(1.-join_);
  float inside=1.-smoothstep(.014,.063,abs(q.y+.023));
  return boundary+.014*inside*smoothstep(-.018,.031,-x);
}
float ridge(float d,vec2 q,float settle){
  float lip=(d-.009)/(.012+.009*settle);
  return (.212+.198*smoothstep(-.09,.128,q.y))*exp(-lip*lip);
}
`;

const vertex=/* glsl */ `
in vec4 aMark;   // centre.xyz and placement time
in vec4 aStep;   // forward, signed impression depth and material
in vec4 aFit;    // ground gradient, seed, lifetime
uniform float clock;
uniform vec3 uRear; // live rear-wheel position, most recent rut segment
out vec2 at;
out vec3 world;
flat out vec2 ahead;
flat out vec4 mark;
flat out float grain;
${profile}
void main(){
  float t=clamp((clock-aMark.w)/aFit.w,0.,1.);
  vec3 toEye=cameraPosition-aMark.xyz;
  if(t>=1.||dot(toEye,toEye)>484.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  ahead=aStep.xy;
  bool ball=aStep.w<0.;
  bool tyre=!ball&&aFit.z<0.;
  float halfSpan=-aFit.z*.5;
  vec2 live=vec2(0.);
  // Bridge the gap between distance samples as the rear wheel rolls.
  // Only the tip follows the wheel. All previous segments stay fixed.
  if(tyre&&float(gl_InstanceID)==uRear.z){
    vec2 start=aMark.xz-ahead*halfSpan;
    vec2 run=uRear.xy-start;
    float len=length(run);
    if(len>.015&&len<1.12&&dot(run,ahead)>.0){
      live=start+.5*run-aMark.xz;
      ahead=run/len;
      halfSpan=.5*len;
    }
  }
  at=position.xy*(ball?vec2(.098,halfSpan):tyre?vec2(.071,halfSpan):vec2(.11,.19));
  vec2 right=vec2(-ahead.y,ahead.x);
  if(ball&&position.y<0.)right=aFit.xy;
  vec2 offset=at.x*right+at.y*ahead+live;
  float foot=ball?2.:tyre?0.:sign(aStep.z);
  float settle=smoothstep(.0,1.,t);
  float depth=abs(aStep.z)*(1.-settle*.85);
  // The rim has a visible silhouette. The depression below the actual
  // paving is resolved by the fragment shader, with the same profile.
  float d=outsole(at,foot);
  // Keep both ends of a rolling contact at the same height across joins.
  float rim=ridge(d,ball?vec2(at.x,.019):at,settle)*depth;
  float lift=(ball?0.:dot(aFit.xy,offset))+.0026+rim;
  world=aMark.xyz+vec3(offset.x,lift,offset.y);
  mark=vec4(foot,depth,abs(aStep.w),settle);
  grain=aFit.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;

const fragment=/* glsl */ `
${COMMON}
${pitchSoil}
${profile}
in vec2 at;
in vec3 world;
flat in vec2 ahead;
flat in vec4 mark;
flat in float grain;
out vec4 fragColor;

// A pressed herringbone tread and a slightly rough roll of loose material.
// Let the lugs disappear below pixel scale before the shape itself fades.
float relief(vec2 q,float fine){
  float d=outsole(q,mark.x);
  float chip=0.,tread=1.;
  if(mark.x>1.){
    float bank=(d-.008)/(.014+.012*mark.w);
    float curve=1.-smoothstep(.0,.058+.011*mark.w,abs(q.x));
    return mark.y*(.31*exp(-bank*bank)-curve);
  }
  if(fine>0.&&mark.x==0.){
    float bar=cos(288.*q.y+abs(q.x)*166.);
    float gap=1.-smoothstep(.0,.004,abs(q.x));
    tread=1.-(.076+.166*smoothstep(-.19,.32,bar)+.18*gap)*fine*(1.-mark.w);
  }else if(fine>0.) {
    chip=sin(168.*q.x+grain*29.)*sin(114.*q.y-grain*37.);
    d+=.0037*chip*fine;
    // A heel block and curved flex cuts around the ball of the foot.
    // Reduce worn instep pressure and round the cap of the toe.
    float medial=q.x*mark.x;
    float distanceToPivot=length(q-vec2(-.011*mark.x,.055));
    float pivot=1.-smoothstep(.025,.031,distanceToPivot);
    float chevron=cos(253.*q.y-abs(q.x+.002*mark.x)*126.-.24*chip);
    float cut=smoothstep(-.32,.39,mix(chevron,cos(distanceToPivot*483.),pivot));
    float groove=(1.-pivot)*(1.-smoothstep(.001,.004,abs(q.x)));
    float ridge=smoothstep(-.012,-.008,d);
    float arch=(1.-smoothstep(.006,.034,abs(q.y+.024)))*smoothstep(-.039,.014,-medial);
    float sole=mix(.741+.182*cut-.114*groove,.831,ridge)-.184*arch;
    tread=mix(1.,sole,fine*(1.-mark.w));
  }
  float inside=1.-smoothstep(-.011-.014*mark.w,.004,d);
  return mark.y*(ridge(d,q,mark.w)*(1.+.38*chip*fine)-inside*tread);
}

void main(){
  vec2 right=vec2(-ahead.y,ahead.x);
  vec3 view=cameraPosition-world;
  float dist=length(view);
  view/=max(.001,dist);
  float px=max(.0001,.67*length(fwidth(at)));
  float fine=1.-smoothstep(.0024,.012,px);
  float fade=(1.-smoothstep(.35,1.,mark.w))*(1.-smoothstep(.023,.063,px));
  fade*=1.-smoothstep(11.,22.,dist);
  if(mark.z<1.5)fade*=smoothstep(.22,.43,uSnow);
  vec2 tapAt=at;
  if(mark.x>1.){
    fade*=mark.z>2.5?soilUnderBall(world.xz)*.82:smoothstep(.22,.72,uSnow);
    // Loose grains break up the banks. Keep them anchored to the field,
    // even as the tip grows or the ball changes direction.
    vec3 grains=texture(tNoise,world.xz*.43).rgb-.5;
    float bank=smoothstep(.018,.058,abs(at.x));
    tapAt.x+=fine*(.004*grains.r+sign(at.x)*bank*.012*grains.g);
    fade*=1.-fine*(.11-.20*grains.b)*(.35+.65*bank);
  }
  if(fade<.01||view.y<=0.)discard;
  vec3 eye=vec3(dot(view.xz,right),view.y,dot(view.xz,ahead));
  vec3 sun=vec3(dot(uSunDir.xz,right),uSunDir.y,dot(uSunDir.xz,ahead));
  // Parallax only inside the cut, the raised lip is already geometry.
  float start=relief(tapAt,0.);
  vec2 q=tapAt+eye.xz*max(-.032,min(.0,start)*.72/max(.39,eye.y));
  float e=clamp(.68*px,.0022,.018);
  float h=relief(q,fine);
  vec2 slope=vec2(relief(q+vec2(e,0.),fine),relief(q+vec2(0.,e),fine))-h;
  vec3 normal=normalize(vec3(-slope.x,e,-slope.y));
  float inside=smoothstep(0.,mark.y,-start);
  float closed=max(.57*inside,smoothstep(.0,mark.y,-h));
  float lip=smoothstep(.0,.34*mark.y,h)*(1.-inside);
  float edge=clamp(abs(start)/mark.y*8.+closed+lip,0.,1.);
  if(edge<.004)discard;
  float light=sunAt(world);
  float contact=1.;
  if(h<0.&&sun.y>.0){
    // The rolled edge casts a short shadow into the depression.
    float step_=min(.062,.017/max(.18,sun.y));
    float block=relief(q+sun.xz*step_,fine)-h-sun.y*step_;
    #ifndef LITE
    block=max(block,relief(q+sun.xz*step_*.43,fine)-h-sun.y*step_*.43);
    #endif
    contact=1.-smoothstep(.0,.009,block);
  }
  bool ice=mark.z<1.5,mud=mark.z>2.5;
  float facing=dot(normal,sun);
  float key=light*(1.-.74*uNight);
  float bevel=(facing*contact-max(.0,sun.y))*key*.45;
  float groove=smoothstep(.61,.97,-h/mark.y);
  float shadow=(ice?.33:mud?.34:.295)*closed+.115*groove;
  float shade=1.-shadow+bevel+lip*(ice?.25:.185);
  // A narrower cel highlight on a bent edge, keeping the cool ambient
  // colour in its shadow. Preserve the softer response in Natural.
  float contour=.56+.21*smoothstep(.41,.55,shade)+.23*smoothstep(.81,.95,shade)
    +.238*smoothstep(1.03,1.24,shade);
  shade=mix(shade,contour,.43*uCastInk);
  // The same relief reads against asphalt, lawns and each court's own
  // sand colour. Keep a fraction of that substrate in the final mix.
  vec3 tint=ice?vec3(.73,.831,.986):mud?vec3(.77,.605,.49):vec3(.913,.802,.639);
  vec3 ratio=mix(vec3(1.),tint,closed)*clamp(shade,.21,1.69);
  vec3 sky=uSkyColor*.82+lampsAt(world.xz,world.y)*.8;
  vec3 daylight=sky+uSunColor*(.39*light*max(0.,sun.y));
  vec3 dust=ice?vec3(.78,.858,.961):vec3(.48,.316,.17);
  float sheen=0.;
  if(fine>.0&&(ice||mud)){
    vec4 speck=hash42(mark.x>1.?floor(world.xz*158.):floor(q*158.)+grain*41.);
    vec3 facet=normalize(normal+(speck.xyz-.5)*(ice?.87:.34));
    float face=dot(facet,normalize(sun+eye+vec3(0.,.0001,0.)));
    sheen=pow(max(.0,face),44.)*fine*key*(ice?lip*step(.88,speck.w):.21*closed);
  }
  float base=min(1.,min(ratio.r,min(ratio.g,ratio.b)));
  vec3 extra=(ratio-base)*min(dust*daylight,vec3(1.18/max(.01,uEye)));
  extra+=uSunColor*sheen*(.39-.17*uCastInk);
  // Premultiplied modulation can lighten snow on the lip without
  // replacing the paving, painted lines or existing shadow beneath it.
  fragColor=vec4(extra,1.-base)*edge*fade;
}
`;

export function createImpressions({scene,field,phone=false,quality='medium',surfaceAt}){
  const lite=phone||quality==='low';
  const capacity=lite?24:56;
  const stats={capacity,live:0,placed:0,material:null};
  const data=new Float32Array(12*capacity);
  const buffer=new T.InstancedInterleavedBuffer(data,12).setUsage(T.DynamicDrawUsage);
  const geometry=new T.InstancedBufferGeometry();
  const grid=new T.PlaneGeometry(2,2,lite?8:14,lite?12:22);
  geometry.setAttribute('position',grid.attributes.position);
  geometry.setIndex(grid.index);
  for(const [i,name] of ['aMark','aStep','aFit'].entries())
    geometry.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4));
  const clock={value:0},rear=new T.Vector3(0,0,-1);
  const material=new T.ShaderMaterial({
    name:'Sole impressions',glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...field.uniforms,clock,uRear:{value:rear}},defines:lite?{LITE:1}:{},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    // Court stripes already draw with a -5 / -20 depth bias. Keep the
    // sunken centre visible as the projection foreshortens the sole.
    polygonOffset:true,polygonOffsetFactor:-6.2,polygonOffsetUnits:-26
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name=material.name;
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=48;
  geometry.instanceCount=0;
  scene.add(mesh);
  const tracks=pitchTrails({scene,field,material,clock,lite});
  const support={};
  let reduced=false,disposed=false,next=0,bed=0;
  let wheelX=0,wheelZ=0,rolling=false;

  function clearSoles(){
    stats.live=next=geometry.instanceCount=0;
    rolling=false;
    rear.z=-1;
    buffer.clearUpdateRanges();
    mesh.visible=false;
    bed=0;
  }
  function clear(){
    clearSoles();tracks.clear();clock.value=0;
  }
  function update(dt,mute,hold=false,replay=false){
    reduced=!!mute;
    if(disposed)return;
    const u=field.uniforms;
    const climate=u.uSnow?.value>.22?SNOW:u.uWet?.value>.23?MUD:SAND;
    if(reduced||dt>1){clear();return;}
    // New powder fills old impressions from above. The shared contact
    // clock keeps heels, tyres and ball tracks at the same stage.
    const settling=climate===SNOW?(u.uSnowFall?.value??0)*1.27+(u.uRain?.value??0)*2.1:0;
    clock.value+=Math.max(0,dt)*(1+settling);
    tracks.update(replay||climate===SAND?0:climate,!hold&&dt>0);
    if(!stats.live)return;
    if(climate!==bed){clearSoles();return;}
    const camera=u.uCamPos?.value;
    let live=0,seen=false;
    for(let i=0;i<geometry.instanceCount*12;i+=12){
      if(clock.value-data[i+3]>=data[i+11])continue;
      live++;
      if(!camera||(camera.x-data[i])**2+(camera.z-data[i+2])**2<23*23)seen=true;
    }
    if(!live){clearSoles();return;}
    stats.live=live;
    mesh.visible=seen;
  }
  function ground(x,z,info){
    return surfaceAt?.(x,z,info)??field.heightAt?.(x,z)??0;
  }
  function wheel(player){
    if(!rolling)return;
    if(!player?.bikePose||!player.onGround){rolling=false;return;}
    const yaw=player.bikePose.yaw;
    const x=player.x-.453*Math.sin(yaw),z=player.z-.453*Math.cos(yaw);
    const j=rear.z*12;
    if(j<0||Math.abs(ground(x,z)-data[j+1]-data[j+8]*(x-data[j])-data[j+9]*(z-data[j+2]))>.012)return;
    rear.x=x;rear.y=z;
  }
  function press(e,material,weather){
    const tyre=e.kind==='roll'&&e.rear;
    if(disposed||reduced||!e.personal||(!tyre&&e.kind!=='foot')||e.indoor||e.enclosed||
       !Number.isFinite(e.x+e.z+e.ground+e.heading)||e.force<=0)return;
    if(material!=='snow'&&e.surface!=='dust'){rolling=false;return;}
    let fx=Math.cos(e.heading),fz=Math.sin(e.heading),length=0;
    if(tyre){
      // Join the path of the actual rear contact as the bike turns.
      // Break the rut at a jump, a hard surface or a change in climate.
      const a=e.x-wheelX,b=e.z-wheelZ,d=Math.hypot(a,b);
      if(rolling&&d>.018&&d<.88){
        fx=a/d;fz=b/d;length=d;
      }else length=.186;
      wheelX=e.x;wheelZ=e.z;
    }
    rolling=!!tyre;
    const offset=tyre?-length*.5:.055;
    const x=e.x+offset*fx,z=e.z+offset*fz;
    const y=ground(x,z,support);
    const dx=support.dx||0,dz=support.dz||0;
    if(support.water||Math.abs(y-e.ground-offset*(dx*fx+dz*fz))>.025)return;
    let kind=SNOW;
    if(material!=='snow'){
      if(!support.sand&&field.growthAt?.(x,z)>.27)return;
      if(sheltered(field,x,z)||weather.snow>.22)return;
      kind=weather.wet>.23?MUD:SAND;
    }
    // A plane fitted to a ramp may cross a gap or a kerb. Suppress a
    // partial contact instead of extending a decal out over the edge.
    function fits(across,ahead){
      const a=fx*ahead-fz*across,b=fz*ahead+fx*across;
      return Math.abs(ground(x+a,z+b)-(y+dx*a+dz*b))<.012;
    }
    const span=tyre?length*.5:.143;
    if(!fits(0,span)||!fits(0,-span)||!fits(.061,0)||!fits(-.061,0))return;
    if(bed&&bed!==kind)clearSoles();
    bed=kind;
    const force=Math.min(1,e.force);
    const seed=((stats.placed*179+73)%251)/251;
    const depth=(kind===SNOW?.012+.026*(weather.snow??1):kind===SAND?.022:.026)*(.51+.49*force)*(tyre?.71:1);
    const life=(kind===SNOW?52:kind===SAND?34:31-19*(weather.rain||0))*(.82+.3*seed);
    const i=next*12;
    if(tyre)rear.set(e.x,e.z,next);
    else if(next===rear.z)rear.z=-1;
    data.set([x,y,z,clock.value,fx,fz,e.pan<0?-depth:depth,kind,dx,dz,tyre?-length:seed,life],i);
    if(buffer.updateRanges.length>=capacity){
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0,data.length);
    }else buffer.addUpdateRange(i,12);
    buffer.needsUpdate=true;
    mesh.visible=true;
    geometry.instanceCount=Math.min(capacity,geometry.instanceCount+1);
    next=(next+1)%capacity;
    stats.placed++;
    stats.live=Math.min(capacity,stats.live+1);
    stats.material=kind===SNOW?'snow':kind===SAND?'sand':'mud';
    return stats.material;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;clear();tracks.dispose();mesh.removeFromParent();geometry.dispose();material.dispose();
  }
  return {update,press,wheel,clear,dispose,stats,tracks:tracks.stats};
}
