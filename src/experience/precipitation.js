import * as T from 'three';
import {mulberry} from '../lib/noise.js';
import {weatherHeights} from './weather-heights.js';
import {gustField} from '../lib/gust.js';

const vertex=/* glsl */ `
in vec4 aSeed;
in vec4 aMotion;
in vec4 aBud;
uniform float elapsed,px,uNight,uEye,uCastInk,uRain,uSnowFall,uFlash;
uniform int mode;
uniform vec4 uWind,uPushers[6];
uniform vec2 uExtentMin,uWindScroll,coverOrigin,slope;
uniform vec3 uSunDir,uSunColor,uFlashDir,eyeVelocity;
uniform float uExtentInv;
uniform highp sampler2D tCover,tLamps,tNoiseHi,tMap;
uniform highp sampler2D tWindShelter;
uniform vec4 uWindSides;
${gustField}
out vec2 coord;
flat out vec4 light;   // incident light, optical coverage
flat out vec4 shape;   // dimensions in pixels, rotation or phase, energy
flat out vec4 strike;  // azimuth of the strongest reflection, random spread
flat out int kind;

const float TAU=6.28318531;
float heightAt(vec2 q){
  vec2 uv=vec2(.5)+(q-coverOrigin)*vec2(1./64.,-1./64.);
  return 64.*(1.-textureLod(tCover,uv,0.).r);
}
vec3 ambient(vec3 p,float key){
  vec3 bulb=vec3(0.);
  if(uNight>.001) {
    vec4 street=textureLod(tLamps,(p.xz-uExtentMin)*uExtentInv,0.);
    float below=1.-smoothstep(street.w*32.,street.w*32.+3.,p.y);
    bulb=street.rgb*street.rgb*(3.4*below*uNight);
  }
  // The flakes and spray are sunlit from behind. Cold shadow picks up
  // warm lamp light only where the same lamps illuminate the pavement.
  vec3 ray=normalize(p-cameraPosition);
  float back=max(0.,dot(ray,uSunDir));
  vec3 sky=mix(vec3(.92,1.,1.08),vec3(.168,.239,.38),uNight);
  if(uFlash>0.){
    float rim=max(.0,dot(ray,uFlashDir));
    sky+=vec3(.267,.454,.71)*uFlash*(.26+.74*rim*rim);
  }
  return (sky+bulb+uSunColor*(.083*back*back))*(key/max(uEye,.001));
}
void main(){
  coord=position.xy;
  kind=mode;
  strike=vec4(0.);
  bool rain=mode==1, snow=mode==2, dust=mode==5;
  // Superimpose three independent, world-aligned fields. The short one
  // gives reliable contact detail and the long one carries depth cues.
  float span=aMotion.w<.27?12.:aMotion.w<.68?23.:40.;
  float top=span*.46+2.1;
  float size=aSeed.w;
  float speed=rain?8.4+4.3*size:
    snow?.49+.47*aMotion.y+.42*size:dust?.041+.103*size:.57+.57*size;
  float life=rain?.146+.09*size:snow?.84:1.34;
  float period=top+speed*life;
  float edge=max(top,cameraPosition.y+.59*top);
  float travel=elapsed*speed+aSeed.z*period;
  float loop=floor((edge+travel)/period);
  float h=loop*period-travel;
  vec2 base=aSeed.xy+loop*vec2(.383,.723);
  vec2 at=cameraPosition.xz+cameraPosition.y*slope;
  vec2 q=at+(fract(base-at/span+.5)-.5)*span;
  float alpha=1.-smoothstep(.308,.5,length(q-at)/span);
  alpha*=1.-smoothstep(edge-top*.117,edge,h);
  bool shedding=mode==3||mode==4;
  if(shedding){
    // Seasonal litter starts at a leaf cluster. Several releases share
    // its position, but have different delays and flight paths. Keep
    // the nearest few metres for the articulated blades in near.js.
    if(aBud.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    float cycle=aBud.y/.66+2.9+4.1*aBud.w;
    float now=uCanopyFlow.z+39.*aBud.w-aSeed.z*3.33;
    float age=mod(now,cycle);
    float turn=floor(now/cycle)*2.39+aSeed.x*TAU;
    float leafTime=min(age,aBud.y/speed);
    h=aBud.y-age*speed;
    float open=gustAt(aBud.xz);
    float t=turn+leafTime*(2.61+2.4*aMotion.x);
    float swing=sin(t)-sin(turn);
    float roll=cos(t*.76)-cos(turn*.76);
    vec2 across=vec2(-uWind.y,uWind.x);
    q=aBud.xz+uWind.xy*(leafTime*(.109+.116*aMotion.y)*uWind.z+.24*roll)
       +across*swing*(.26+.49*aMotion.z);
    float range=distance(cameraPosition.xz,q);
    alpha=smoothstep(.02,.31,age)*(.53+.57*open)*smoothstep(3.4,7.6,range)*
      (1.-smoothstep(14.,22.,range))*(1.-smoothstep(17.,22.,distance(aBud.xz,cameraPosition.xz)));
  }
  if(alpha<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(rain){
    // Wind gusts cross each street in patches. Sample at the strike
    // position so the crest keeps the brightness of the streak above.
    alpha*=.69+.61*gustAt(q);
  }else if(!shedding){
    // Carry small particles in the same moving gusts as the trees.
    // Vertical and lateral sway use unrelated periods, so neighbouring
    // flakes turn together briefly, then separate and settle.
    vec2 wind=uWind.xy;
    float gust=textureLod(tNoiseHi,(q-uWindScroll)/23.,0.).g;
    // Once the flake has settled, the gust carries it along the floor
    // without oscillating back and forth around its old flight path.
    float swing=(elapsed+min(.0,h/speed))*(.7+1.54*aMotion.x)+aSeed.x*TAU;
    float exposure=1.;
    if(snow){
      float street=dot(textureLod(tWindShelter,(q-uExtentMin)*uExtentInv,0.),uWindSides);
      exposure=mix(street,1.,smoothstep(2.,18.,h));
      alpha*=.4+.6*uSnowFall;
    }
    float lean=(.061+.161*gust)*min(5.,uWind.z)*exposure;
    float drift=clamp(h,0.,top);
    vec2 flutter=vec2(sin(swing),cos(swing*.67+aMotion.z*TAU));
    q+=flutter*(dust?.31:(.088+.142*aMotion.z)*(.51+.49*exposure));
    if(snow){
      // Drag varies with a flake's tilt, especially on the way down.
      // The last centimetres converge to a single point on the surface.
      h+=.052*sin(1.65*swing+.36*aMotion.z)*smoothstep(.0,1.31,h);
    }
    q-=wind*lean*drift*(dust?.2:.67);
    if(!dust && h<2.){
      vec2 delta=q-uPushers[0].xz;
      float dist=length(delta);
      float move=(1.-smoothstep(.12,1.28,dist))*smoothstep(.02,.17,uPushers[0].w);
      q+=delta/max(.01,dist)*move*(.13+.14*gust);
    }
  }
  float floorY=heightAt(q);
  float age=(floorY-h)/speed;
  vec3 p=vec3(q.x,h,q.y);
  p.xz-=slope*max(h,floorY);
  bool landed=age>=0.;
  if(landed){
    if(age>=life || dust || (rain && floorY>4.)){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    p.y=floorY+.008;
    if(!rain){
      // Wind catches loose powder and papery leaves after contact.
      float phase=age/life;
      float skim=snow?smoothstep(1.83,5.7,uWind.z)*(.33+.54*size):1.;
      float run=phase*(.65+.35*phase)*(.12+.22*uWind.z)*skim;
      p.xz+=uWind.xy*run;
      float y=heightAt(p.xz);
      if(abs(y-floorY)>.18){gl_Position=vec4(2.,2.,2.,1.);return;}
      p.y=y+.012+phase*(1.-phase)*(.124+.291*size)*skim;
      alpha*=1.-smoothstep(.12,1.,phase);
    }
  }
  vec4 eye=viewMatrix*vec4(p,1.);
  float z=-eye.z;
  if(z<.18){gl_Position=vec4(2.,2.,2.,1.);return;}
  // Skip lamp gradients and shape calculations for off-screen instances.
  // Keep enough room for the longest near ribbon and its full width.
  vec2 clip=abs(eye.xy*vec2(projectionMatrix[0][0],projectionMatrix[1][1])
    -z*projectionMatrix[2].xy);
  if(any(greaterThan(clip,vec2(z)+vec2(.43)*vec2(projectionMatrix[0][0],projectionMatrix[1][1])))){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float scale=.5*px*projectionMatrix[1][1]/z;
  alpha*=smoothstep(.21,rain?1.11:.86,z);
  if(landed && rain){
    // Use the actual end of this trajectory. A little spray traces a
    // ballistic arc above a foreshortened expanding ring.
    float phase=age/life;
    float large=pow(size,13.);
    float strong=smoothstep(.831,.977,size);
    float extent=.045+.047*size*size+.039*large;
    float pixels=scale*extent;
    vec3 view=normalize(cameraPosition-p);
    vec3 right=normalize(vec3(view.z+.000001,0.,-view.x));
    vec3 up=cross(view,right);
    float ground=abs(view.y);
    float turf=textureLod(tMap,(p.xz-uExtentMin)*uExtentInv,0.).g;
    float hard=floorY>.029?1.:1.-smoothstep(.02,.34,turf);
    // The facing side catches the sky. Where a street lamp is dominant,
    // use its falloff on the ground to turn the highlight towards it.
    vec2 incoming=uSunDir.xz;
    if(uNight>.04){
      vec2 uv=(p.xz-uExtentMin)*uExtentInv;
      vec3 base=textureLod(tLamps,uv,0.).rgb;
      vec2 dx=vec2(.91,0.)*uExtentInv;
      vec2 bulb=vec2(dot(textureLod(tLamps,uv+dx,0.).rgb-base,base),
        dot(textureLod(tLamps,uv+dx.yx,0.).rgb-base,base));
      incoming=mix(incoming,bulb*3.,uNight);
    }
    vec2 key=vec2(dot(right.xz,incoming),dot(vec2(right.z,-right.x),incoming));
    if(uFlash>.001)key=mix(key,vec2(dot(right.xz,uFlashDir.xz),dot(vec2(right.z,-right.x),uFlashDir.xz)),uFlash);
    key+=.31*vec2(aMotion.x-.5,aMotion.z-.5)+vec2(.0,-.36);
    strike=vec4(key/max(.02,length(key)),aMotion.x,aMotion.z);
    vec3 plane=p+extent*(right*coord.x+up*coord.y+view*.86);
    gl_Position=projectionMatrix*viewMatrix*vec4(plane,1.);
    alpha*=smoothstep(1.25,4.2,pixels)*(.26+.74*hard);
    float strength=(.31+.12*uRain)*(.71+.22*size+.26*large)+strong*(.082+.147*uRain);
    light=vec4(ambient(p,.87+.16*large+.072*strong),alpha*strength);
    float spray=4.905*age*(life-age)/extent;
    shape=vec4(ground,phase,spray,hard);
    kind=0;
  }else if(rain){
    // Expand a narrow ribbon in projected velocity space. The width
    // covers a pixel at distance, independent of the length of the drop.
    // This avoids shading a large translucent square around every line.
    // The end of the streak stays on the physical drop. Only its
    // exposure trail responds to the speed of a walk or bicycle.
    vec3 v=mat3(viewMatrix)*(vec3(slope.x,-1.,slope.y)-eyeVelocity/speed);
    vec2 flow=v.xy+eye.xy*(v.z/z);
    float apparent=length(flow);
    vec2 axis=flow/max(.0001,apparent);
    float trace=speed*(.011+.012*aMotion.y+.002*uRain);
    float lengthPx=clamp(apparent*trace*scale,1.74,px*.113);
    // Rack the nearest streaks gently out of focus. Broader ribbons
    // carry less energy per pixel so they never become white bars.
    float defocus=1.-smoothstep(.64,2.76,z);
    float widthPx=clamp((.002+.0032*aMotion.z+.0048*defocus)*scale,.79,2.19+3.12*defocus);
    eye.xy+=(vec2(axis.y,-axis.x)*coord.x*widthPx+
      axis*(coord.y-1.)*.5*lengthPx)/scale;
    gl_Position=projectionMatrix*eye;
    float energy=(.64+.36*size)*(.75+.25*uRain);
    float focus=1.-smoothstep(8.,20.,z);
    light=vec4(ambient(p,1.12+.38*size),alpha*energy*(.23+.49*focus)*(1.-.43*defocus));
    shape=vec4(widthPx,lengthPx,aMotion.z,uCastInk);
    strike=vec4(defocus,aSeed.x,aMotion.x,size);
  }else{
    float angle=TAU*aMotion.x+(elapsed-max(0.,age))*(.52+1.8*aMotion.y);
    float radius=snow?.006+.018*size*size:dust?.009:.046+.048*size;
    if(snow&&landed)radius*=1.-.66*smoothstep(.0,.37,age);
    if(mode==4)radius*=.671;
    float pixels=radius*scale;
    float blur=snow?(1.-smoothstep(.46,2.,z))*.65:0.;
    float extent=clamp(pixels*(1.+blur),1.16,snow?13.:28.);
    vec2 corner=coord*extent;
    if(snow&&!landed){
      // A short exposure keeps the nearest flakes round until the
      // camera moves past. Never smear a resting flake or a silhouette.
      vec3 v=mat3(viewMatrix)*(vec3(.0,-speed,.0)-eyeVelocity);
      vec2 flow=v.xy+eye.xy*(v.z/z);
      float run=length(flow);
      vec2 axis=flow/max(.0001,run);
      float extra=min(.185*extent,.0019*run*scale);
      corner+=extra*dot(coord,axis)*axis;
      alpha*=extent/(extent+.77*extra);
    }
    eye.xy+=corner/scale;
    gl_Position=projectionMatrix*eye;
    float flash=pow(abs(sin(angle*1.19)),16.);
    float energy=snow?1.36+.51*flash:.91+.34*flash;
    alpha*=min(1.,.46+pixels/extent)*(.72+.28*size);
    if(snow){
      vec2 lit=(mat3(viewMatrix)*uSunDir).xy+vec2(.0,.37);
      strike=vec4(lit/max(.3,length(lit)),aMotion.z,size);
      alpha*=.934+.066*cos(angle*1.41);
    }
    light=vec4(ambient(p,energy),alpha*(1.-blur*.77));
    shape=vec4(cos(angle),sin(angle),extent,blur);
  }
}
`;

const fragment=/* glsl */ `
in vec2 coord;
flat in vec4 light;
flat in vec4 shape;
flat in vec4 strike;
flat in int kind;
out vec4 fragColor;
float bead(vec2 p,float blur) {
  return 1.-smoothstep(.022,.052+blur,length(p));
}
void main(){
  float a=light.a;
  vec3 col=light.rgb;
  vec2 p=coord;
  if(kind==0){
    float t=shape.y;
    float reach=.047+.875*pow(t,.69);
    vec2 q=vec2(p.x,p.y/max(.073,shape.x));
    float radius=length(q);
    vec2 n=q/max(.021,radius);
    float lit=dot(n,strike.xy);
    float roll=n.x*n.y;
    float d=radius-reach*(1.+.073*roll+.034*lit*lit);
    float aa=min(.38,max(.013,fwidth(d)));
    float edge=1.-smoothstep(.012,.041+aa,abs(d));
    float shadow=1.-smoothstep(.01,.076+aa,abs(d+.077));
    // Broken arcs with a bright bank, a cooler opposite crescent and a
    // dark inside edge. At distance the sub-pixel arcs lose contrast.
    float crest=smoothstep(.37,.96,lit+.21*roll)+.37*smoothstep(.63,.98,-lit);
    float cuts=smoothstep(.09,.68,abs(roll*1.8+.52*lit+strike.z-.5));
    float ring=(.12+.81*crest)*(.46+.54*cuts)*shape.w*(1.-t)*min(1.,.16/aa);
    float shade=max(0.,shadow-edge)*.57;
    float spread=t*(1.28-.67*t);
    float blur=max(.018,fwidth(p.x));
    float y=shape.z;
    vec2 spray=p-vec2(spread*(strike.z-.5)*.56,0.);
    float left=bead(spray-vec2(-(.33+.48*strike.w)*spread,(.42+.47*strike.z)*y),blur);
    float side=bead(spray-vec2((.61+.27*strike.z)*spread,(.19+.48*strike.w)*y),blur*.74);
    float tip=bead(spray-vec2((strike.w-.5)*.22*spread,y),blur*.51);
    float jet=(left*.85+side*.65+tip*strike.z)*(1.-smoothstep(.14,.77,t));
    col*=mix(.11,1.,smoothstep(.01,.24,edge+jet));
    a*=min(1.,(edge+shade)*ring+jet);
  }else if(kind==1){
    float tail=smoothstep(-1.,.39,p.y);
    float edge=1.-smoothstep(.02+.11*shape.w,.69+.31*tail,abs(p.x));
    float drop=smoothstep(.58,.83,p.y)*(1.-smoothstep(.84,1.,p.y));
    float tip=1.-smoothstep(.86,1.,p.y);
    float glint=smoothstep(.13,.43,p.y-.51*strike.y+.18)*(.45+.55*strike.z);
    a*=edge*(.072+.51*tail+.29*drop+.094*glint)*tip;
    col*=1.+.196*drop-.123*abs(p.x);
  }else if(kind==2){
    float crystal=smoothstep(2.,6.,shape.z)*(1.-shape.w);
    vec2 q=mat2(shape.x,shape.y,-shape.y,shape.x)*p;
    q.y*=1.+crystal*(.11+.43*strike.z)*abs(shape.x);
    float r=length(q);
    // Broad six-sided centres on resolved flakes. Distant flakes have a
    // soft circular footprint, with no thin spokes to alias in motion.
    vec2 k=abs(q);
    float support=max(k.x,dot(k,vec2(.5,.866025)));
    float edge=mix(r,support,crystal);
    // Fold six facets analytically. At a distance the detailed ridges
    // merge into one glint instead of flickering around the outline.
    float cosA=q.x/max(.0001,r);
    float fold=abs(cosA*(4.*cosA*cosA-3.));
    float facets=smoothstep(4.2,9.,shape.z)*crystal;
    edge+=facets*(.157-.297*fold)*smoothstep(.12,.48,r);
    float shade=smoothstep(-.44,.4,dot(p,strike.xy));
    vec3 tint=mix(vec3(.197,.361,.563),vec3(1.24,1.18,1.12),shade);
    col*=mix(vec3(1.),tint+facets*(.23*fold-.06),crystal);
    float rim=smoothstep(.37,.71,edge);
    col*=mix(vec3(1.),vec3(.226,.397,.583),rim*(.47+.53*crystal));
    a*=(1.-smoothstep(.19+.22*crystal,.88,edge))*(.85+.13*crystal);
  }else if(kind==5){
    col*=vec3(2.9,1.71,.48);
    a*=(.41+.24*shape.x)*(1.-smoothstep(.04,.94,length(p)));
  }else{
    vec2 q=mat2(shape.x,shape.y,-shape.y,shape.x)*p;
    q.y*=1.37+.97*abs(shape.y);
    float edge=length(q)+.26*abs(q.y);
    float cut=clamp(1.84/shape.z,.04,.44);
    if(kind==3) {
      edge+=.13*abs(q.x)+.057*sin(13.*q.x);
      col*=vec3(1.51,.56+.27*shape.y,.058);
    }else{
      edge+=.087*q.x+.18*smoothstep(.58,.89,q.x)*(1.-smoothstep(.0,.23,abs(q.y)));
      col*=vec3(1.51,.69,.91);
    }
    col*=.82+.24*smoothstep(-.03,.06,q.y+.18*q.x*q.x);
    a*=1.-smoothstep(.81-cut,.87+cut,edge);
  }
  if(a<.009)discard;
  fragColor=vec4(col,min(.98,a));
}
`;

export function weatherCount(mode,amount,lite){
  const count=mode===1?Math.round(7800*amount):mode===2?6750:
    mode===3?900:mode===4?1580:mode===5?880:0;
  return Math.round(count*(lite?.56:1));
}

export function createPrecipitation({scene,field,renderer,phone,weatherSurfaces=[],seasonal}){
  const lite=phone||field.liteMaps;
  const cover=weatherHeights(renderer,weatherSurfaces,lite);
  const u=field.uniforms;
  const travel=new T.Vector3(),previous=new T.Vector3(),step=new T.Vector3();
  const uniforms={...u,...cover.uniforms,mode:{value:0},px:{value:1},elapsed:{value:0},
    eyeVelocity:{value:travel}};
  const n=weatherCount(1,1,lite);
  const geo=new T.InstancedBufferGeometry();
  const random=mulberry(241598);
  const seeds=()=>new T.InstancedBufferAttribute(Uint16Array.from({length:n*4},
    ()=>Math.floor(random()*65536)),4,true);
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setAttribute('aSeed',seeds());
  geo.setAttribute('aMotion',seeds());
  // The same attribute remains valid for a full rain draw. Only its
  // small seasonal prefix is uploaded when a 12 m cell changes.
  const buds=new T.InstancedBufferAttribute(new Float32Array(Math.ceil(n/6)*4),4,false,6);
  buds.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('aBud',buds);
  geo.setIndex([0,1,2,0,2,3]);
  const material=new T.ShaderMaterial({
    name:'Precipitation',glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms,transparent:true,depthWrite:false,
    // Preserve the surface tags in the scene alpha channel for the outline,
    // reflection and contact-shadow passes, even over bright droplets.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='Precipitation';
  mesh.frustumCulled=false;
  mesh.renderOrder=55;
  mesh.visible=false;
  scene.add(mesh);
  function update(elapsed,weather,paused){
    const mode=weather.particle||0;
    const dt=elapsed-uniforms.elapsed.value;
    const eye=u.uCamPos.value;
    if(mesh.visible&&mode===uniforms.mode.value&&dt>0&&dt<.17&&eye.distanceToSquared(previous)<625*dt*dt){
      step.subVectors(eye,previous).multiplyScalar(1/dt).clampLength(0,11.);
      travel.lerp(step,1.-Math.exp(-16*dt));
    }else travel.set(0,0,0);
    previous.copy(eye);
    mesh.visible=!!mode&&!paused;
    if(!mesh.visible)return;
    cover.update(u.uCamPos.value,u.uWind.value,mode===1);
    uniforms.mode.value=mode;
    uniforms.px.value=renderer.domElement.height;
    uniforms.elapsed.value=elapsed;
    const count=weatherCount(mode,weather.rain,lite);
    geo.instanceCount=mode===2?Math.round(count*(weather.snowfall??1)):count;
    if(mode===3||mode===4)seasonal?.(eye,buds,geo.instanceCount,mode);
  }
  return {update};
}
