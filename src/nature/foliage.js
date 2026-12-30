import * as THREE from 'three';
import { mulberry } from '../lib/noise.js';
import {gardenMotion} from './garden-motion.js';

// R carries light along the leaf, G is coverage and B is the leaf fold.
// Packing this into one mipmapped atlas keeps the draw count unchanged.
export function foliageAtlas(small=false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = small?512:1024;

  const g = canvas.getContext('2d');
  const random = mulberry(13121);
  const fleck = mulberry(55829);
  if(!small) g.scale(2,2);
  g.fillStyle = '#000';
  g.fillRect(0,0,512,512);
  const rgb=(x,y)=>'rgb('+Math.min(255,Math.floor(x))+',255,'+Math.min(255,Math.floor(y))+')';
  const stem = (x,y,u,v,d) => {
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(u,v);
    g.strokeStyle = rgb(88,4);
    g.lineWidth = d;
    g.stroke();
  };
  function leaf(x,y,theta,l,w,light) {
    g.save();
    g.translate(x,y);
    g.rotate(theta);
    const bend = (random()-.5)*w*.52;
    const roll = random()*105;
    for (let half=-1; half<=1; half+=2) {
      g.beginPath();
      g.moveTo(0,0);
      if(w>7&&roll>72&&half>0) {
        // Small asymmetries survive close inspection without weakening
        // the outline when the whole spray occupies only a few pixels.
        g.bezierCurveTo(l*.14,w*.41,l*.39,w*.62,l*.53,w*.49+bend*.2);
        g.lineTo(l*.56,w*.33+bend*.22);
        g.lineTo(l*.61,w*.45+bend*.31);
        g.quadraticCurveTo(l*.87,w*.26+bend*.53,l,bend);
      } else g.bezierCurveTo(l*.19,w*half*.6,l*.6,w*half*.78,l,bend);
      g.quadraticCurveTo(l*.5,bend*.18,0,0);
      const value=light*(half<0?.74:1.04),fold=half<0?30+roll:174+roll;
      const gradient=g.createLinearGradient(0,0,l,bend);
      gradient.addColorStop(0,rgb(value*.65,fold*.84));
      gradient.addColorStop(.31,rgb(value*(.83+.24*fleck()),fold));
      gradient.addColorStop(.67,rgb(value*1.13,fold+11));
      gradient.addColorStop(1,rgb(value*.86,fold*.77));
      g.fillStyle=gradient;
      g.fill();
    }
    if (w>7) {
      g.beginPath();
      g.moveTo(0,0);
      g.quadraticCurveTo(l*.5,bend*.18,l,bend);
      g.strokeStyle=rgb(light*1.3,138);
      g.lineWidth=.69;
      g.stroke();
      for(let k=1;k<5;k++) for(const sign of [-1,1]) {
        const t=k*.155+(sign<0?.025:0);
        g.beginPath();
        g.moveTo(t*l,bend*t*t);
        g.quadraticCurveTo((t+.07)*l,w*sign*.074+bend*t*t,
          (t+.15)*l,w*sign*.27+bend*t);
        g.strokeStyle=rgb(light*(sign<0?.99:1.21),sign<0?119:183);
        g.lineWidth=.39;
        g.stroke();
      }
      if(roll<34) {
        g.fillStyle=rgb(light*.38,103);
        for(let i=0;i<3;i++) {
          const q=.24+.41*fleck();
          g.beginPath();
          g.ellipse(l*q,w*(fleck()-.5)*.39+bend*q*q,.3+.61*fleck(),.32,.3,0,Math.PI*2);
          g.fill();
        }
      }
    }
    g.restore();
  }
  // Each card grows from a single joint. Leave large gaps *between*
  // the terminal shoots and smaller ones within the leaf pairs. The
  // dark, older leaves sit below the forks. Their light is baked once.
  function cluster(narrow) {
    const r=mulberry(narrow?420581:83291);
    const shoots=[];
    function sprout(x,y,angle,reach,depth,order) {
      const count=narrow?8:6;
      const bend=(r()-.5)*1.17,step=reach/count;
      const pigment=(depth?119:74)+r()*65;
      let a=angle;
      for(let j=0;j<count;j++) {
        const t=(j+1)/count;
        a=angle+bend*t+(r()-.5)*.31;
        const dx=step*Math.cos(a),dy=step*Math.sin(a);
        const fromX=x,fromY=y;
        x+=dx;y+=dy;
        stem(fromX,fromY,x,y,(depth?.83:1.6)*(1.2-.71*t));
        if(!depth&&j===1+order%2){
          sprout(x,y,a+(order%2?1:-1)*(.84+r()*.31),reach*.53,1,order);
        }
        for(const side of [-1,1]){
          const k=.14+.72*r();
          if(r()<.076)continue;
          const direction=a+side*(1.36-.64*t+(r()-.5)*.82);
          const size=(narrow?16:21)*(.7+.58*r())*(1.11-.22*t)*(depth?.82:1);
          const width=(narrow?.247:.402)*size*(.7+.61*r());
          const value=pigment*(.64+.38*t+.24*r());
          shoots.push([fromX+k*dx,fromY+k*dy,direction,size,width,value]);
        }
      }
      shoots.push([x,y,a+.39*(r()-.5),14+6*r(),narrow?4.5:7,pigment*1.16]);
    }
    const count=narrow?12:9;
    for(let i=0;i<count;i++) {
      const a=i*2.39996+.52*r(),reach=62+41*r();
      sprout(0,0,a,reach,0,i);
    }
    shoots.sort((a,b)=>a[5]-b[5]);
    for(const args of shoots)leaf(...args);
  }
  function palm(fan) {
    if (fan) {
      const phase = 0.6 + random()*.3;
      for(let i=0;i<38;i++){
        const a=(i/37-.5)*phase*2;
        const l=(0.82+random()*.17) * (177 + 50*Math.cos(a*2.7));
        leaf(-111,0,a,l,10+random()*6,110+random()*112);
      }
    } else {
      // Folded, blade-like pinnae. Alternating planes of growth leave
      // groups of narrow blades and splits in the outer edge. The UVs
      // on the frond already supply its overall arch and taper.
      const r=mulberry(53913);
      stem(-125,0,124,0,2.9);
      stem(-125,-.84,61,-.84,1.22);
      for(let i=0;i<71;i++) {
        const t=i/70;
        for(const sign of [-1,1]){
          if(r()<.044)continue;
          const at=-119+225*t+(r()-.5)*2.2+sign*.65;
          const run=(.84+.16*Math.sin(19*t+sign))*(83+27*r());
          const y=sign*Math.min(122,(i%4===1?.69:1)*run*(r()<.062?.54:1.13));
          const reach=Math.min(124-at,(9+38*t+4.7*Math.cos(t*19+sign)+9*r())*Math.abs(y)/92);
          const w=1.24+.99*r();
          const value=96+125*r();
          const elbow=Math.min(125-at,reach*.29+3.6*(r()-.5));
          for(const side of [-1,1]){
            g.beginPath();g.moveTo(at,0);
            g.bezierCurveTo(at+side*w,y*.26,at+elbow+side*w*1.32,y*.71,at+reach,y);
            g.bezierCurveTo(at+elbow,y*.69,at,y*.27,at,0);
            g.fillStyle=rgb(value*(side===1?.69:1),side===1?48:207);
            g.fill();
          }
        }
      }
      leaf(92,0,.024,32,4,167);
    }
  }
  // Keep source row zero at v = 0 so the atlas index is stable.
  for(let i=0;i<4;i++) {
    const x=(i&1)*256, y=(i>>1)*256;
    g.save();
    g.beginPath(); g.rect(x+3,y+3,250,250); g.clip();
    g.translate(x+128,y+128);
    if(i<2) cluster(i===1); else palm(i===3);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 2;
  return texture;
}

export function barkTexture() {
  const barkPath=new URL('./textures/wood.webp',import.meta.url).href;
  const texture = new THREE.TextureLoader().load(barkPath);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=2;
  return texture;
}

// All three detail levels bend at the same rate, about the planted root.
// The slow wave travels across a grove. Stems, forks and leaves sample it
// at their attachment height so branching doesn't open cracks in a gust.
export const STEM_WIND = /* glsl */ `
// Height sets the rhythm. The thicker base of a mature tree also
// limits its travel. Compute this once per vertex for the whole stem,
// including all of the points where a twig meets its spray.
vec2 stemResponse(float inverseHeight,float maturity){
  return vec2(.47+sqrt(min(1.,inverseHeight)),1.19-.35*maturity);
}
vec2 stemBend(vec2 foot,float height,float gust,vec2 response){
  float t=uCanopyFlow.z;
  float flex=smoothstep(.48,13.7,height);
  float mass=fract(dot(foot,vec2(.437,.283)));
  float phase=mass*6.28+t*(1.37+.64*mass)*response.x-.55*flex;
  float spring=sin(phase+.69*gust);
  float wake=sin(phase*1.73+3.14*mass);
  float reach=flex*min(9.,uCanopyFlow.w)*(.87+.26*mass)*response.y;
  vec2 across=vec2(-uWind.y,uWind.x);
  return reach*(uWind.xy*(.005+.054*gust+(.009+.012*gust)*spring)
    +across*((.005+.008*gust)*wake));
}
`;

export const CANOPY_WIND = /* glsl */ `
${STEM_WIND}
${gardenMotion}
// Sample the same gust, delayed contact and hinge on a spray and on
// the folded leaves growing from its centre.
vec3 branchWind(vec2 foot,vec3 direction,vec2 seed,float height,float gust,vec2 response,out float sway) {
  float speed=min(8.,uCanopyFlow.w),t=uCanopyFlow.z;
  float lift=smoothstep(.19,6.,height);
  float group=seed.y*33.4+dot(foot,vec2(.71,.43));
  // Local twigs respond first. A heavier fork lags, then overshoots
  // as the front passes. Branch siblings share a phase in every LOD.
  float beat=t*(2.15+seed.y*1.73)*(.74+.26*response.x)+group;
  sway=sin(beat+gust*1.44);
  float recovery=sin(beat*1.57+.88*group-.94*gust);
  float push=speed*(.25+.75*lift);
  float load=.28*uWet+.61*uSnow;
  float swell=push*(.004+.034*gust+(.006+.010*gust)*sway);
  vec2 across=vec2(-uWind.y,uWind.x);
  float ripple=sin(t*(8.6+5.34*seed.x)+seed.x*61.+1.75*sway);
  vec3 offset=direction*(ripple*.012*min(2.6,speed)*(.29+gust)*(1.-load));
  offset.xz+=uWind.xy*swell+
     across*(push*recovery*(.006+.011*gust));
  offset.y+=push*((.007+.013*gust)*sway*(1.-load)-.009*gust*dot(uWind.xy,direction.xz))-.117*load*lift;
  return offset;
}
vec3 canopyContact(vec3 pivot){
  if(pivot.y>uCamPos.y+2.35)return vec3(0.);
  return brushAside(pivot);
}
`;

export const CROWN_LIGHT = /* glsl */ `
// The ground shadow already includes this tree. Reapplying it to the
// crown darkens every leaf twice. Read only occluders above the sample
// and let the baked exposure handle the leaves inside the crown.
float crownLight(vec3 world){
  vec2 q=sunFoot(world);
  float h=texture(tShade,extentUv(q)).b*64.;
  float open=1.-smoothstep(world.y+.35,world.y+1.06,h);
  if(uCloudShade>.001)open*=openUnder(q,0.);
  return open;
}
`;

// The same plant palette is used for the close cards and coarse crown.
// Variation follows each tree rather than each visible mesh or LOD.
export const LEAF_LIGHTING = /* glsl */ `
${CROWN_LIGHT}
vec3 sunLeaf(vec3 n, float lit, float open, float face, float dye, float fleck,
             float fold, vec4 coat, vec3 world) {
  float leaf=clamp(fleck,0.,1.);
  // One world-space sample gives a whole group its colour and a broken
  // patch of light. Fine detail belongs to the moving leaf, not the air.
  vec3 patchLight=texture(tNoise,world.xz*.319+world.y*vec2(.203,-.244)).rgb;
  float age=clamp(.66*dye+.18*face+.16*patchLight.y+.16*open-.063,0.,1.);
  vec3 pigment=mix(vec3(.021,.081,.045),vec3(.224,.314,.049),age*age);
  float tip=smoothstep(.35,.94,.68*leaf+.32*open);
  pigment*=mix(vec3(.65,.79,.93),vec3(1.32,1.10,.78),tip);
  pigment*=(.49+.92*leaf)*(.84+.36*open);
  vec3 accent=coat.rgb*(.33+.62*leaf)*(.54+.47*open+coat.b*.21);
  pigment=mix(pigment,accent,coat.a);
  // Opposite halves of a leaflet catch the sun at different angles.
  // Keep the larger shell normal for light entering through the back.
  vec3 V=normalize(uCamPos-world);
  vec3 N=normalize(n+vec3(.58*(fold-.5),.52*(leaf-.34),.37*(face-.5)-.39*(fold-.5)));
  float up=.5+.5*N.y;
  float incidence=dot(N,uSunDir);
  float edge=1.-abs(dot(n,V));
  float facing=max(0.,dot(-V,uSunDir));
  float wrap=max(.0,.69*incidence+.27);
  float aperture=clamp(.24+.71*open+.23*up,0.,1.);
  float flecks=smoothstep(.31,.75,.49*patchLight.r+.24*leaf+.27*open);
  float direct=lit*aperture*(.16+.84*flecks);
  vec3 sky=mix(uBounceColor*1.86,uSkyColor,.62+.30*up);
  vec3 ambient=mix(sky,vec3(dot(sky,vec3(.27,.53,.20)))*vec3(.96,1.05,.86),.46);
  // Outer folded leaves pass a little light to the next layer. Only
  // the lip of a sunlit cluster gets the warm, scattering highlight.
  float crown=smoothstep(.48,.89,.46*tip+.32*up+.22*open)*flecks;
  vec3 irradiance=ambient*(.526+.473*aperture)+uSunColor*direct*(.067+.736*wrap);
  irradiance+=uSunColor*vec3(1.02,.813,.317)*crown*lit*(.248+.382*wrap)*(1.-uSnow);
  float through=facing*facing*(.32+.68*facing)+.21*max(-incidence,0.);
  float thin=.15+.40*edge+.45*tip;
  irradiance+=uSunColor*vec3(1.16,1.03,.51)*lit*through*thin*(.13+.91*open);
  pigment*=1.-.20*uWet;
  pigment=mix(pigment,vec3(.76,.82,.89),leafSnow(N.y,leaf)*smoothstep(.02,.76,N.y+.35*(leaf-.5)));
  float sheen=max(0.,dot(N,normalize(uSunDir+V+1e-5)));
  sheen*=sheen;sheen*=sheen;sheen*=sheen;
  vec3 specular=uSunColor*(.009+.068*uWet)*sheen*direct*(.46+fold);
  return pigment*(irradiance+lampsAt(world.xz,world.y)*.82)+specular;
}
`;
