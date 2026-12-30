import { FINISH } from '../things/paint.js';
import { sRGB, tone } from './kit.js';
import { vessel, pottedPlant, blossom } from './planters.js';
import { shoot, foldedLeaf } from './sprig.js';

// The island, raised beds and pots share the opaque architecture batch.
const greens=[0x314f2e,0x49672c,0x537d35,0x688638,0x3c752d].map(sRGB);
const ruby=[0x653345,0x974155,0x87314c,0x562b42].map(sRGB);
const flowers=[0xfe4483,0xf22465,0xff6c62,0xff9a90,0xe82274,0xff5976].map(sRGB);
const tau=Math.PI*2;

function gardenSeed(z){
  let state=(Math.round(z*7861)^31817)>>>0;
  return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}

// Each bush grows from the island itself. The flower stems fork under
// the last pair of leaves. An overhead view can see between them.
function crown(m,lite,x,z,y,rx,rz,h,leaves,flowerCount,tint){
  m.planting?.(x,y,z,rx*2,rz*2,h,'flower');
  const glow=m.glow;
  m.glow=-24-y;
  const rand=gardenSeed(x*7.71+z);
  const start=tau*rand(),stems=lite?7:11;
  const point=(a,d,t)=>[x+rx*d*Math.cos(a),y+h*t,z+rz*d*Math.sin(a)];
  const size=Math.min(.437,.47*h,.81*rx);
  for(let i=0;i<stems;i++){
    const a=start+i*2.39996,t=.386+.48*i/(stems-1);
    const d=.891*Math.sqrt(1-t*t);
    const base=point(a,.06,.002),elbow=point(a-.371,d*.581,t*.543);
    const fork=point(a,d,t);
    m.finish=FINISH.timber;m.colour=[.161,.091,.026];m.param=.05;
    m.bud=fork;
    m.tube(base,elbow,.012,3);
    m.tube(elbow,fork,.009,3);
    m.bud=null;m.finish=FINISH.leaf;
    for(let j=0;j<(lite?4:7);j++){
      const low=j<2;
      const angle=a+j*2.4+rand()*.429;
      const rise=.051+.806*rand();
      shoot(m,low?elbow:fork,angle,rise,size*(.83+.321*rand()),
        tone(leaves,low?.56:.684+.51*t+.15*rand()),rand,1.967*(rand()-.5));
    }
    if(!lite)foldedLeaf(m,fork,a,.602,size*.573,size*.14,size*.066,tone(leaves,1.452));
    const n=lite?2:Math.ceil(flowerCount/stems);
    for(let j=0;j<n;j++){
      const angle=a+(j-.5*(n-1))*.753+.343*rand();
      const rise=.168+.716*rand(),out=Math.sqrt(1-rise*rise);
      const reach=size*(.469+.262*rand());
      const bud=[fork[0]+reach*Math.cos(angle)*out,fork[1]+reach*rise,
        fork[2]+reach*Math.sin(angle)*out];
      m.bud=bud;m.param=-1.125;m.colour=greens[1];
      m.tube(fork,bud,.0036,3);
      const colour=rand()<.648?tint:flowers[Math.floor(rand()*flowers.length)];
      blossom(m,bud,angle,(.038+.034*rand())*(lite?1.148:1),colour,rise);
      m.bud=null;
    }
  }
  m.glow=glow;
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
    const height=.236+.212*rand(),density=(rand()>.54?.89:.659)+.077*rand();
    m.planting?.(x,.655,z,w*1.092,d*1.148,height,'pot');
    pottedPlant(m,x,z,.66,Math.min(w,d)*.549,height,density,lite?0:1,colour);
  }
  m.param=0;
}

export function medianFlowers(m,lite=false){
  for(const sign of [-1,0,1]){
    const x=.114*sign,z=11.9+sign*.595;
    crown(m,lite,x,z,.191,.633,.566,.988-.163*Math.abs(sign),greens[1],45,flowers[sign+1]);
  }
  for(const sign of [-1,1]){
    crown(m,lite,sign*.421,11.96,.191,.274,.556,.61,greens[2],24,flowers[sign+4]);
  }
}

export function pottedFlowers(m,x,z,lite=false){
  const rand=gardenSeed(z+4.73*x);
  const h=.345+.271*rand();
  const soil=vessel(m,x,z,0,.206,.354,!lite);
  m.planting?.(x,.353,z,.474,.456,h,'pot');
  pottedPlant(m,x,z,soil,.237,h,.73+.37*rand(),lite?0:2);
}
