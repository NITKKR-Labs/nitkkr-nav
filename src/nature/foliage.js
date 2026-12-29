import * as THREE from 'three';
import { mulberry } from '../lib/noise.js';
import barkPath from './textures/wood.webp';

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
  function cluster(fern) {
    // Alternating leaflets arranged along bent stems, in twos and threes.
    // Leave sky gaps between sprays and taper the leaf size at each tip.
    const count=fern?14:10;
    for(let i=0;i<count;i++) {
      const a=i*2.39996+random()*.75;
      const r=42+random()*60;
      const tone=90+134*random();
      const x=Math.cos(a),y=Math.sin(a);
      const bent=random()-.5;
      let u=-11*x, v=-11*y;
      const step=fern?8:12;
      for(let d=3;d<=r;d+=step) {
        const b=a+bent*d/r;
        const dx=Math.cos(b),dy=Math.sin(b);
        const w=u+dx*step,h=v+dy*step;
        stem(u,v,w,h,1.55-1.04*d/r);
        for(let side=-1;side<=1;side+=2) {
          const len=(fern?17.6:24.2)*(.64+.52*random())*(1.23-.38*d/r);
          const off=random()*step*.8;
          leaf(u+off*dx,v+off*dy,b+side*(.59+random()*.82),len,len*(fern?.26:.418),tone*(.71+.44*random()));
        }
        u=w;v=h;
      }
      leaf(u,v,a+bent,14+random()*7,fern?4:7,tone);
    }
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
      // One continuous rachis with uneven pairs of narrow pinnae.
      // Sparse torn tips are essential at the scale of a tree across
      // the tennis court. The centre is dense, the edges read as lace.
      stem(-125,0,124,0,4.2);
      for(let i=0;i<36;i++) {
        const t=i/35;
        const x=-120+225*t;
        for(const sign of [-1,1]){
          const angle=1.24+.29*random()-.28*t;
          const gap=random()<.085;
          const len=(gap?.53:.8+.2*random())*(109+13*Math.sin(Math.PI*t));
          const at=x+(random()-.5)*4;
          leaf(at,0,angle*sign,Math.min(len,(124-at)/Math.cos(angle)),4.2+random()*2.7,99+random()*127);
        }
      }
      leaf(90,0,.024,34,8,167);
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
  const texture = new THREE.TextureLoader().load(barkPath);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=2;
  return texture;
}

// Sample the same moving gust at the tree for both a card and its close
// twig. The bough's phase and each spray's own tremor remain independent.
// With a sample at each corner the diagonal would move off its attachment.
export const CANOPY_WIND = /* glsl */ `
vec3 canopyWind(vec3 direction, vec2 seed, float height, float gust, out float sway) {
  sway=sin(uTime*(.9+.5*seed.y)+seed.y*37.);
  vec3 offset=direction*sin(uTime*(2.6+2.*seed.x)+seed.x*61.)*.006*uWind.z*(.4+gust);
  float lift=smoothstep(1.,9.,height);
  offset.xz+=uWind.xy*uWind.z*(.012+.05*gust+sway*.012)*lift;
  // Soften independent tip tremor in the ink drawing. The parent card
  // and the folded leaves growing out of it receive the very same wave.
  // A whole bough leans with the gust, then rolls slowly back across it,
  // rising and settling a little: a soft mass and not a shaken one.
  if(uCastInk>0.){
    float breathe=sin(uTime*(.61+.22*seed.y)+seed.y*53.);
    float swell=lift*(.016+.052*gust+.018*sway*(.5+gust));
    float across=lift*.006*breathe;
    vec3 roll=vec3(uWind.x*swell-uWind.y*across,
      lift*(.006*breathe+.011*sway*gust),uWind.y*swell+uWind.x*across);
    offset=mix(offset,roll*uWind.z,.56*uCastInk);
  }
  return offset;
}
`;

// The same plant palette is used for the close cards and coarse crown.
// Variation follows each tree rather than each visible mesh or LOD.
export const LEAF_LIGHTING = /* glsl */ `
vec3 sunLeaf(vec3 n, float lit, float open, float face, float dye, float fleck,
             float fold, vec3 flower, vec3 world) {
  vec3 pale = vec3(.112,.171,.039);
  vec3 rich = vec3(.018,.054,.026);
  vec3 pigment = mix(rich,pale,dye*dye);
  pigment += vec3(.014,.043,.004) * face;
  float varied = clamp(fleck,.0,1.0);
  vec3 grain=texture(tNoise,world.xz*2.7+world.y*.57).rgb;
  float canopyShade=texture(tNoise,world.xz*.177+world.y*.083).a;
  pigment *= (.36+1.02*varied) * (.51+.68*open);
  pigment *= .69+grain.g*.67;
  pigment *= mix(vec3(.83,.97,.86),vec3(1.12,1.04,.84),face);
  float older=smoothstep(.58,.87,.48*dye+.34*face+.18*grain.r);
  pigment*=mix(vec3(.92,1.,.96),vec3(1.24,1.03,.79),older);
  float bloom = step(.001,flower.r+flower.g+flower.b);
  float newGrowth=bloom*step(flower.r,flower.g);
  vec3 accent=mix(flower*(.39+.36*varied),vec3(.147,.245,.043)*(.47+.74*varied),newGrowth);
  pigment = mix(pigment,accent,bloom);
  float autumn=max(0.,uSeason);
  float spring=max(0.,-uSeason);
  float colour=smoothstep(.21,.78,dye+.51*(face-.5)+.39*(grain.b-.5));
  vec3 gold=mix(vec3(.298,.049,.006),vec3(.71,.378,.032),varied);
  pigment=mix(pigment,gold*(.46+.61*open),autumn*(.62+.34*colour));
  float blossom=smoothstep(.55,.74,dye+.47*(face-.5)+.22*(grain.r-.5));
  pigment=mix(pigment,mix(vec3(.60,.146,.184),vec3(.92,.69,.62),varied),spring*blossom);
  n=normalize(n+vec3(.43*(face-.5),.66*(varied-.5),fold-.55)+(grain-.5)*.6);
  pigment *= 1.0 - .18*uWet;
  float deposit = smoothstep(.02,.76,n.y+.35*(varied-.5));
  pigment = mix(pigment,vec3(.76,.82,.89),uSnow*deposit);
  float upper = .55+.45*n.y;
  float direct = max(.0, dot(n,uSunDir)*.66+.20+.35*(fold-.5));
  float surface = smoothstep(.21,.87,open*.69+upper*.31);
  float spots = smoothstep(.38,.63,.57*canopyShade+.43*grain.r);
  lit*=.27+.73*spots;
  vec3 ambient = mix(uBounceColor*1.3,uSkyColor, .41+.54*upper);
  // Inter-reflection below a canopy is greener and less blue than open sky.
  ambient = mix(ambient, vec3(dot(ambient,vec3(.27,.53,.2)))*vec3(.96,1.04,.85),.47);
  vec3 irradiance = ambient*(.28+.68*surface)*(.72+canopyShade*.49) + uSunColor * ((.034+.57*direct)*surface*lit);
  vec3 view = normalize(uCamPos - world);
  float scattering = pow(max(dot(-view,uSunDir),0.0),3.0);
  vec3 glow = pigment * uSunColor * vec3(.95,1.1,.51) * scattering * (.27+.72*varied) * lit;
  float sheen = pow(max(dot(n,normalize(uSunDir+view+1e-5)),.0),10.0);
  vec3 specular = uSunColor * (.016+.064*uWet) * sheen * lit * (.4+fold);
  return pigment*(irradiance + lampsAt(world.xz,world.y)*.82) + glow + specular;
}
`;
