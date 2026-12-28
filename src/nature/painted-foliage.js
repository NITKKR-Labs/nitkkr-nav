import {CanvasTexture} from 'three';
import {mulberry} from '../lib/noise.js';

// Two branch silhouettes, each stamped on all its species' existing twig
// cards. The broad leaves overlap around a dark centre. Narrow sprays have
// pairs of alternating blades, leaving little wedges of sky between tips.
// Green stores the cutout. Red and blue describe the two sides of a fold.
export function paintedSprays(lite) {
  const canvas=document.createElement('canvas');
  const size=lite?128:256;
  canvas.width=2*size;
  canvas.height=size;
  const g=canvas.getContext('2d'),random=mulberry(54247);
  g.fillStyle='#000';
  g.fillRect(0,0,canvas.width,canvas.height);
  g.scale(size/256,size/256);
  const pigment=(tone,fold)=>'rgb('+Math.floor(tone)+',255,'+Math.floor(fold)+')';
  function leaflet(x,y,angle,length,radius,light) {
    g.save();g.translate(x,y);g.rotate(angle);
    const curve=(random()-.5)*radius;
    for(const side of [-1,1]){
      const h=radius*side;
      g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(.31*length,h*1.58,.61*length,h*.93+curve*.63,length,curve);
      g.quadraticCurveTo(.53*length,curve*.21,0,0);
      g.fillStyle=side>0?pigment(.74*light,49):pigment(light,192);
      g.fill();
    }
    g.restore();
  }
  for(let narrow=0;narrow<2;narrow++) {
    g.save();g.translate(128+256*narrow,128);
    const branches=narrow?13:10;
    for(let i=0;i<branches;i++) {
      const a=i*2.399963+random()*.19;
      const reach=(narrow?85:77)+random()*18+8*Math.sin(3*a)-7*Math.cos(a);
      const angle=(random()-.5)*1.25;
      const light=91+100*random();
      let x=0,y=0;
      const steps=narrow?7:5;
      for(let j=0;j<steps;j++) {
        const t=j/steps,b=a+angle*t;
        const dx=reach/steps*Math.cos(b),dy=reach/steps*Math.sin(b);
        g.strokeStyle=pigment(light*.66,80);g.lineWidth=(1.54-t)*(narrow?3.5:8);
        g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.stroke();
        for(const side of [-1,1]){
          const d=.67*random(),theta=b+side*(.74+random()*.45-.21*t);
          const length=(narrow?25:36)*(1.01-.33*t)*(.65+.52*random());
          leaflet(x+d*dx,y+d*dy,theta,length,length*(narrow?.19:.294),light*(.65+.64*random()));
        }
        x+=dx;y+=dy;
      }
      leaflet(x,y,a+angle,14+random()*10,narrow?4:7,light*1.31);
    }
    g.restore();
  }
  return new CanvasTexture(canvas);
}

// A common set of five values for the shell, individual sprays and distant
// crowns. The broad value changes follow the lobe's orientation and how
// much sky it sees. Subordinate marks on a spray never flip the whole
// clump from sun to shadow.
export const paintedCanopy=/* glsl */ `
uniform float uCastInk;
vec3 leafWash(float up,float incidence,float sky,float open,float dye,
              float value,float fold,float rim,float palm,vec3 flower,vec3 lamps){
  float sun=smoothstep(.07,2.1,uSunColor.r);
  float light=clamp(.21+.72*incidence+.18*up,0.,1.)*sky;
  float edge=clamp(rim+.3*max(.0,incidence),0.,1.);
  float hue=clamp(dye*.86+.16*value,0.,1.);
  float y=.113+.317*open+.149*up+.243*light+.084*edge+.089*(hue-.5)+
          .267*(value-.47)+.053*(fold-.5);
  y-=.039*palm;
  // Cold blue-greens under the leaves, yellow-green on their sunward
  // edges. Palm pinnae pick up more cyan along the folded underside.
  vec3 deep=mix(vec3(.016,.045,.053),vec3(.033,.059,.054),hue);
  vec3 mid=mix(vec3(.022,.097,.076),vec3(.077,.144,.071),hue);
  vec3 green=mix(vec3(.064,.203,.117),vec3(.174,.257,.067),hue);
  vec3 gold=mix(vec3(.206,.369,.111),vec3(.401,.47,.091),hue);
  vec3 c=mix(deep,mid,smoothstep(.164,.271,y));
  c=mix(c,green,smoothstep(.382,.475,y));
  c=mix(c,gold,smoothstep(.606,.699,y));
  c=mix(c,vec3(.646,.671,.184),smoothstep(.792,.884,y));
  c*=mix(vec3(.90,1.,1.07),vec3(1.),hue);
  c*=mix(vec3(1.),vec3(.566,.736,1.11),palm);
  float rare=step(.001,dot(flower,flower));
  vec3 pigment=flower.g>flower.r?vec3(.344,.562,.093):flower;
  c=mix(c,pigment*(.31+.86*y),rare*.89);
  // Keep the mapped gulmohar and amaltas flowers distinct from the
  // optional late-year and spring colour washes.
  float heat=max(0.,uSeason)*(.68+.30*dye)*(1.-.61*palm);
  c=mix(c,mix(vec3(.119,.031,.034),vec3(.857,.399,.046),y),heat);
  float bloom=max(0.,-uSeason)*smoothstep(.518,.788,dye+.25*(value-.5))*(1.-palm);
  c=mix(c,mix(vec3(.267,.071,.11),vec3(.94,.674,.617),y),bloom);
  c=mix(c,vec3(.756,.843,.944),uSnow*smoothstep(.02,.644,up+.25*(value-.49)));
  c*=1.-.16*uWet;
  vec3 skylight=uSkyColor*vec3(1.23,1.26,.92)+uBounceColor*.31;
  vec3 direct=uSunColor*(.115+.107*light+.064*edge);
  vec3 wash=skylight+direct;
  return c*(wash+mix(.83,.5,uNight)*lamps)+vec3(.004,.007,.01)*sun;
}
vec3 canopyDepth(vec3 c,vec3 world){
  // A softer, cooler wash on the far trees, before the ordinary fog.
  float distanceWash=smoothstep(33.,186.,distance(uCamPos,world));
  float density=1.-smoothstep(.001,.009,uFogDensity);
  float grey=dot(c,vec3(.29,.56,.15));
  vec3 far=vec3(.65,.92,1.22)*grey+uSkyColor*vec3(.204,.149,.136);
  return mix(c,far,.475*distanceWash*density*(1.-.74*uNight));
}
`;

// Remove the high-frequency normal map on illustrated trunks while
// keeping the whitewash, painted band, palm rings and light eucalyptus.
export const paintedBark=/* glsl */ `
uniform float uCastInk;
vec3 barkWash(float incidence,float pale,float age,float grain,float wear,
              float wash,float band,float ring,float moss,float spot,vec3 lamps){
  float streak=smoothstep(.49,.568,grain+.15*(wear-.51));
  vec3 bark=mix(vec3(.108,.074,.074),vec3(.19,.141,.106),streak);
  bark=mix(bark,vec3(.073,.123,.069),moss*.47);
  vec3 smoothBark=mix(vec3(.122,.126,.134),vec3(.314,.31,.266),
     .25*streak+.31*age+.44*smoothstep(.43,.56,wear));
  bark=mix(bark,smoothBark*(1.-.197*ring),smoothstep(.4,.79,pale));
  bark=mix(bark,vec3(.752,.742,.679)*(.943+.06*streak),wash);
  bark=mix(bark,vec3(.441,.122,.058),band);
  float edge=smoothstep(.08,.197,incidence+.15*(wear-.5));
  vec3 ambient=uSkyColor*vec3(.85,.84,.739)+vec3(.205,.17,.081)*(1.-uNight);
  vec3 sunlight=uSunColor*(.019+edge*(.10+.23*spot));
  return bark*(1.-.18*uWet)*(ambient+sunlight+lamps);
}
`;

// The clipped body and the loose shoulder leaves share these inks.
// Bright flower heads keep their position and follow the lamp pools at
// night. Warm light at a leaf tip is limited to the open side of the bed.
export const paintedGarden=/* glsl */ `
uniform float uCastInk;
vec3 leafBed(float height,float brush,float up,float direct,float bloom,
             vec3 colour,vec3 lamps){
  float bright=.54*brush+.18*up+.17*smoothstep(.087,.493,height)+.11*direct;
  vec3 dark=vec3(.024,.071,.051),mid=vec3(.07,.142,.046);
  vec3 c=mix(dark,mid,smoothstep(.29,.47,bright));
  c=mix(c,vec3(.155,.237,.056),smoothstep(.571,.678,bright));
  c=mix(c,vec3(.279,.361,.069),smoothstep(.77,.903,bright));
  c=mix(c,colour,bloom);
  c*=1.-.156*uWet;
  c=mix(c,vec3(.78,.83,.92),uSnow*smoothstep(.1,.78,up));
  vec3 sky=uSkyColor*vec3(.84,1.,.77)+uBounceColor;
  c*=sky+uSunColor*(.043+.26*direct)+lamps;
  return c*mix(.52,1.,smoothstep(.013,.31,height));
}
`;
