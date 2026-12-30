// Offline, deterministic cloud relief. Run with Node and ImageMagick.
// R is storm optical depth, G is light escaping towards the opening,
// B is a separate band of wind-combed high cloud. No sky colour, sun,
// reflection or terrain is baked. All three channels have the same UVs.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mulberry} from '../src/lib/noise.js';

const random=mulberry(526031),scale=800,width=2048,height=832;
const span=width*height;
const saturate=x=>Math.min(1,Math.max(0,x));
const curve=t=>t*t*(3-2*t);
const smooth=(a,b,x)=>curve(saturate((x-a)/(b-a)));
const mix=(a,b,t)=>a+t*(b-a);
const sq=x=>x*x;
const samples=Float32Array.from({length:256*256},()=>random()*2-1);
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=curve(x-i),v=curve(y-j);
  const l=i&255,r=(i+1)&255,p=(j&255)<<8,q=((j+1)&255)<<8;
  return mix(mix(samples[l+p],samples[r+p],u),mix(samples[l+q],samples[r+q],u),v);
}
function cloud(x,y){
  return noise(x,y)*.54+noise(x*2.08+73,y*2.08)*.26+noise(x*4.03,y*4.03+13)*.138+
    noise(x*8.31,y*8.31)*.077+noise(x*16.4,y*16.4)*.044+noise(x*33.51,y*33.51)*.028;
}
const body=new Float32Array(span),thickness=new Float32Array(span);
// Raise clustered ellipsoids at different depths. Lobes jut out into the
// bright gap. A second field records the thickness through overlapping
// lobes, so the edge facing the sun can transmit light.
function puff(x,y,z,rx,ry,rz,level) {
  const cx=x*scale+width/2,cy=y*scale,w=rx*scale,h=ry*scale;
  for(let j=Math.max(0,Math.floor(cy-h));j<=Math.min(height-1,cy+h);++j){
    const inside=1-sq((j-cy)/h);
    const half=Math.sqrt(Math.max(0,inside))*w;
    for(let i=Math.max(0,Math.ceil(cx-half));i<=Math.min(width-1,cx+half);++i){
      const pos=i+j*width;
      const length=Math.sqrt(Math.max(0,inside-sq((i-cx)/w)));
      const front=(z+rz*length)*smooth(0,.25,length);
      body[pos]=Math.max(body[pos],front);
      thickness[pos]=Math.max(thickness[pos],rz*length);
    }
  }
  if(level===0)return;
  const n=level===3?20:9;
  for(let i=0;i<n;i++){
    const a=2*Math.PI*(i+random()*.76)/n,r=.54+random()*.44;
    const size=(.16+.28*random())*(level<3?1:.85);
    const dz=rz*(Math.sqrt(1-r*r)-size*.2);
    puff(x+r*Math.cos(a)*rx,y+r*Math.sin(a)*ry,z+dz,
      rx*size*(.78+.34*random()),ry*size*(.76+.42*random()),rz*size,level-1);
  }
}
// Receding rain to the south, a diagonal gap, then a bank advancing
// from the north. Each successive tier catches progressively cooler light.
for(const [x,y,w,h,d,z=0] of [
  [-1.04,.21,.31,.134,.13],[-.806,.187,.193,.098,.12],
  [-.62,.167,.18,.056,.083],[-.48,.143,.13,.032,.048],
  [-.352,.137,.079,.016,.026],[-.691,.311,.079,.023,.038],
  [-.616,.276,.073,.009,.014],[-.464,.177,.106,.017,.021],
  [-.204,.098,.103,.011,.012],[-.018,.10,.076,.008,.01],
  [-.138,.136,.116,.014,.022],[-.051,.156,.132,.023,.028],
  [.071,.156,.133,.051,.062],[.165,.197,.124,.072,.094],
  [.259,.217,.131,.104,.122],[.374,.255,.136,.143,.141],
  [.498,.34,.151,.18,.21],[.663,.363,.193,.23,.236],
  [.922,.372,.284,.268,.274],[1.172,.293,.22,.133,.126],
  [.293,.161,.15,.058,.068,.084],[.443,.214,.154,.092,.116,.12],
  [.571,.26,.094,.097,.115,.18],[.673,.31,.172,.121,.149,.171],
  [.852,.288,.193,.137,.158,.16],
  [.22,.535,.181,.058,.124],[.351,.574,.1,.115,.169],
  [.264,.464,.046,.029,.061,.064],[.179,.479,.063,.041,.057,.062],
  [.41,.369,.081,.087,.103,.102],[.416,.503,.029,.048,.045,.09],
  [.372,.436,.052,.044,.063,.07],[.413,.446,.048,.066,.073,.082],
  [.239,.282,.083,.037,.046,.059],[.176,.257,.047,.036,.043,.048],
  [.08,.666,.237,.129,.176],[.53,.664,.232,.253,.186],
  [.914,.754,.205,.263,.29],[1.036,.682,.237,.346,.34],
  [.423,.551,.086,.113,.116,.143],[.519,.59,.126,.128,.125,.141],
  [.67,.611,.113,.189,.154,.161]
])puff(x,y,z,w,h,d,d>.092?3:2);

const index=(i,j)=>Math.min(width-1,Math.max(0,i|0))+Math.min(height-1,Math.max(0,j|0))*width;
function read(t,x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  return mix(mix(t[index(i,j)],t[index(i+1,j)],u),mix(t[index(i,j+1)],t[index(i+1,j+1)],u),v);
}
const relief=new Float32Array(span),opacity=new Float32Array(span),filament=new Float32Array(span);
for(let j=0;j<height;j++) for(let i=0;i<width;i++){
  const x=(i-width/2)/scale,y=j/scale,k=j*width+i;
  const u=cloud(x*12+29,y*13),v=cloud(x*11,y*16+39);
  const detail=cloud(x*62,y*70);
  const strength=.49+.51*smooth(.05,.43,y);
  const a=i+strength*(26*u+6*detail),b=j+strength*(20*v+4*cloud(x*90+87,y*90));
  const t=read(thickness,a,b);
  if(t>0){
    relief[k]=Math.max(0,read(body,a,b)+(.018*detail+.0023*noise(x*361,y*390))*smooth(.001,.035,t));
    opacity[k]=1-Math.exp(-t*(39+5*detail));
  }
  // Overlapping high streaks with wind shear. Their long axes converge
  // towards the horizon, but the fine veins travel in short, broken groups.
  const bend=.082*x+.118*x*x+.011*u;
  const h=(y-.076-bend)/(1+.233*x*x-.048*x);
  const curl=.003*cloud(x*23,y*46)+.008*v;
  const stroke=cloud(x*6,(h+curl)*126);
  const fine=cloud(x*24+6,(h+curl*.63)*241);
  const pooled=noise(x*5,h*12.7);
  const shelf=.62*noise(x*3-11,h*22.1)+.38*noise(x*6+17,h*40);
  const gap=smooth(.018,.086,y)*(1-.47*smooth(.228,.59,h))*(1-smooth(.55,.91,y));
  const mist=cloud(6*x+11,(h+curl)*51);
  filament[k]=saturate(.356+.089*pooled+.178*shelf+.227*stroke+.154*fine+.19*mist+.068*detail)*gap;
}

const pixels=Buffer.alloc(span*3);
for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const k=j*width+i,x=(i-width/2)/scale,y=j/scale;
  const shade=opacity[k],z=relief[k];
  let light=0;
  if(shade>0){
    const sx=.91-1.76*smooth(-.38,-.21,x),sy=.8-1.47*smooth(.349,.493,y);
    // Estimate a multi-scale slope on the nearest surface and trace
    // a short shadow back towards the light. This runs only at bake time.
    let intercept=0,rim=0,facing=0,base=0,lip=0;
    for(const dist of [2,5,11,23,45,89]){
      const a=read(relief,i+sx*dist,j+sy*dist);
      const b=read(relief,i-sx*dist,j-sy*dist);
      const slope=(b-a)*scale/(2*dist);
      facing+=slope/Math.sqrt(1+slope*slope);
      lip+=smooth(.51,2.5,(z-a)*scale/dist);
      intercept=Math.max(intercept,(a-z)*scale/(dist+4));
      rim+=1-read(opacity,i+sx*dist,j+sy*dist);
      base+=1-read(opacity,i-sx*dist,j-sy*dist);
    }
    const side=saturate(.53+.095*facing);
    const lit=1-smooth(-.1,1.9,intercept);
    light=.085+.039*cloud(77*x,75*y)+(.273*side+.022)*(.58+.42*lit)
      +.09*(1-shade)+.052*rim+.013*base+.038*lip;
  }
  pixels[k*3]=Math.round(shade*255);
  // Encode wisps as a colour difference. WebP subsamples chroma, and
  // a free-standing blue channel would inherit fine edges from the
  // other two layers, even when that storm is entirely absent.
  const highlight=.451*saturate(light);
  pixels[k*3+1]=Math.round((.187+highlight)*255);
  pixels[k*3+2]=Math.round((.013+highlight+.52*filament[k])*255);
}
for(const lite of [false,true]){
  const path=fileURLToPath(new URL('../src/nature/textures/evening'+(lite?'-lite':'')+'.webp',import.meta.url));
  execFileSync('magick',['-size',width+'x'+height,'-depth','8','rgb:-','-flip',
    ...(lite?['-resize','50%']:[]),'-quality',lite?'91':'94','-define','webp:method=5',path],{input:pixels});
}
