import { FINISH } from '../things/paint.js';
import { sRGB, tone } from './kit.js';

// The beds join each site's existing opaque batch. The low, dark cores
// carry the filtered foliage texture. Individual leaves and papery bracts
// around the outline have their own colours, so the silhouettes stay soft.
const greens=[0x314f2e,0x49672c,0x537d35,0x688638,0x3c752d].map(sRGB);
const ruby=[0x653345,0x974155,0x87314c,0x562b42].map(sRGB);
const flowers=[0xfe4483,0xf22465,0xff6c62,0xff9a90,0xe82274,0xff5976].map(sRGB);
const pollen=sRGB(0xffeecf);
const tau=Math.PI*2;

function gardenSeed(z){
  let state=(Math.round(z*7861)^31817)>>>0;
  return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}

function head(m,x,y,z,r,a,tint,lift,lite){
  m.param=-2;
  const c=Math.cos(a),s=Math.sin(a),lean=Math.sqrt(1.-lift*lift);
  const point=(u,v,h)=>[x+r*(c*(lean*h-lift*v)-s*u),y+r*(lean*v+lift*h),z+r*(s*(lean*h-lift*v)+c*u)];
  const base=point(0,0,-.06);
  for(let j=0;j<3;j++){
    const b=a+j*tau/3,u=Math.cos(b),v=Math.sin(b);
    const cap=point(u,v,j===1?.38:.62);
    m.colour=tone(tint,.79+.14*j);
    if(lite) {
      m.quad(base,point(.57*u-.52*v,.57*v+.52*u,.29),cap,point(.53*u+.51*v,.53*v-.51*u,.18));
      continue;
    }
    m.quad(base,point(.53*u-.49*v,.53*v+.49*u,.24),
      point(.87*u-.33*v,.87*v+.33*u,.54),cap);
    m.colour=tone(tint,.94+.14*j);
    m.quad(base,cap,point(.86*u+.32*v,.86*v-.32*u,.39),
      point(.49*u+.47*v,.49*v-.47*u,.19));
  }
  if(lite)return;
  m.colour=pollen;
  m.quad(point(-.14,0,.14),point(0,.14,.12),point(.14,0,.17),point(0,-.14,.21));
}

function widthAt(t){
  if(t<.43)return .78+.22*t/.43;
  if(t<.83)return 1.-.235*(t-.43)/.4;
  return .765-.495*(t-.83)/.17;
}

function crown(m,lite,x,z,y,rx,rz,h,leaves,flowerCount,tint,n){
  // Detail budgets change only the shoots and petals, never the bed layout.
  const rand=gardenSeed(x*7.71+z);
  const size=rx+rz;
  const sides=size>.97?(lite?8:11):(lite?6:7);
  if(lite){n=Math.round(n*.42);flowerCount=Math.ceil(flowerCount*.74);}
  let prev;
  m.finish=FINISH.leaf;
  m.param=.081;
  for(const level of [0,.43,.83,1]){
    const reach=widthAt(level);
    const ring=Array.from({length:sides},(_,i)=>{
      const a=i*tau/sides+.28*level;
      const r=reach*(.91+.12*rand());
      const dy=level===0||level===1?0:.122*(rand()-.5);
      return [x+rx*r*Math.cos(a),y+h*(level+dy),z+rz*r*Math.sin(a)];
    });
    if(prev)for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      m.colour=tone(leaves,.54+.41*level+.09*rand());
      m.quad(prev[j],prev[i],ring[i],ring[j]);
    }
    prev=ring;
  }
  m.flat(prev.map(([u,,v])=>[u,v]),y+h);
  // Distribute the tips across the dome, with outer leaves curling down.
  m.param=-1;
  const start=tau*rand();
  for(let i=0;i<n;i++){
    const a=start+i*2.39996,s=.08+.92*(i+.5)/n,d=widthAt(s)*.924;
    const X=x+rx*d*Math.cos(a),Z=z+rz*d*Math.sin(a);
    const Y=y+h*s;
    const b=a+.91*(rand()-.5),r=.071+.083*rand(),u=Math.cos(b)*r,v=Math.sin(b)*r;
    const lift=(s-.12)*r;
    m.colour=tone(rand()<.27?greens[3]:leaves,.79+.54*rand());
    m.quad([X,Y,Z],[X+.54*u-.257*v,Y+.044+lift*.32,Z+.54*v+.257*u],
      [X+u,Y+lift,Z+v],[X+.455*u+.31*v,Y+.026+lift*.48,Z+.455*v-.31*u]);
  }
  for(let i=0;i<flowerCount;i++){
    const a=start+i*2.39996;
    const s=.205+.79*rand(),d=widthAt(s)*.97;
    const X=x+rx*d*Math.cos(a),Z=z+rz*d*Math.sin(a);
    const Y=y+h*s;
    const colour=rand()<.47?flowers[Math.floor(rand()*flowers.length)]:tint;
    head(m,X,Y,Z,(.059+.038*rand())*(lite?1.22:1.),a,colour,s,lite);
    if(!lite&&i%3===0)head(m,X+.048,Y+.031,Z-.028,.057,a+.63,colour,.76,false);
  }
}

export function gatePlanter(m,x0,z0,x1,z1,lite=false){
  const rand=gardenSeed(z0),cols=(x1-x0)>2?3:2;
  const rows=Math.round((z1-z0)/.675);
  const w=(x1-x0-.14)/cols,d=(z1-z0-.13)/rows;
  m.colour=sRGB(0x442b20);
  m.finish=FINISH.plain;
  m.param=0;
  m.box(x0+.071,.639,z0+.071,x1-.071,.662,z1-.071);
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const x=x0+.07+w*(j+.45+.1*rand()),z=z0+.065+d*(i+.42+.16*rand());
    const palette=rand()<.33?ruby:greens;
    const colour=palette[Math.floor(rand()*palette.length)];
    crown(m,lite,x,z,.655,w*.546,d*.574,.236+.212*rand(),colour,3+(rand()>.54?2:0),
      flowers[Math.floor(rand()*flowers.length)],21);
  }
  m.param=0;
}

export function medianFlowers(m,lite=false){
  for(const sign of [-1,0,1]){
    const x=.114*sign,z=11.9+sign*.595;
    crown(m,lite,x,z,.191,.633,.566,.988-.163*Math.abs(sign),greens[1],45,flowers[sign+1],131);
  }
  for(const sign of [-1,1]){
    crown(m,lite,sign*.421,11.96,.191,.274,.556,.61,greens[2],24,flowers[sign+4],62);
  }
}

export function pottedFlowers(m,x,z,lite=false){
  const rand=gardenSeed(z+4.73*x);
  m.colour=sRGB(0x983f33);
  m.finish=FINISH.plain;
  m.param=0;
  const sides=lite?7:10;
  m.post(x,z,.139,.19,0,.314,sides,false);
  m.colour=sRGB(0xad5848);
  m.post(x,z,.206,.206,.304,.354,sides);
  m.colour=sRGB(0x3b241d);
  m.post(x,z,.184,.184,.354,.361,sides);
  crown(m,lite,x,z,.353,.237,.228,.345+.271*rand(),greens[Math.floor(rand()*4)],9,
    flowers[Math.floor(rand()*flowers.length)],39);
}
