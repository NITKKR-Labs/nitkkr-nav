import * as THREE from 'three';
import { mulberry } from '../../lib/noise.js';

// RG hold a continuous canopy and the growth at its tips. BA hold four
// separate cutouts and their premultiplied pigment. The hedge interior
// and individual exposed leaves share a single filtered, mipmapped map.
let texture;
export function boxwood(){
  if(texture)return texture;
  const n=256,data=new Uint8Array(n*n*4);
  const rand=mulberry(782433);
  function plate(x,y,a,length,width,light,tip,tile){
    const u=Math.cos(a),v=Math.sin(a),curve=rand()*.54-.27;
    const r=Math.ceil(length*.68);
    const cx=Math.floor(x+u*length*.5),cy=Math.floor(y+v*length*.5);
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const t=.5+(i*u+j*v)/length;
      if(t<0||t>1)continue;
      const b=(j*u-i*v)/width-curve*(t-.43);
      const edge=4*t*(1.-t)*(.84+.27*t);
      if(b*b>edge)continue;
      const rib=Math.max(0.,1-Math.abs(b)*9);
      const tone=Math.min(1,light*(.573+.366*t+.249*b+.121*rib));
      const X=cx+i,Y=cy+j;
      if(tile<0){
        const p=4*((X&255)+n*(Y&255));
        data[p]=255*tone;
        data[p+1]=255*tip*(.46+.54*t);
      }else if(X>=3&&X<125&&Y>=3&&Y<125){
        const p=4*(X+128*(tile%2)+n*(Y+128*(tile>>1)));
        data[p+2]=255;
        data[p+3]=255*tone;
      }
    }
  }
  for(let i=0;i<222;i++){
    const a=rand()*6.28,shade=.567+.414*rand();
    let x=rand()*n,y=rand()*n;
    for(let j=0;j<8;j++){
      const b=a+(j&1?1:-1)*(.723+.591*rand());
      const size=7+12*rand(),w=size*(.149+.14*rand());
      plate(x,y,b,size,w,shade*(.704+.293*rand()),rand()>.971?1:.797*rand(),-1);
      x+=Math.cos(a)*3.1;y+=Math.sin(a)*3.1;
    }
  }
  for(let tile=0;tile<4;tile++){
    const count=tile===3?4:7;
    for(let i=0;i<count;i++){
      const start=64+(rand()-.5)*17;
      const a=(i/(count-1)-.5)*2.094+.306*(rand()-.5);
      const u=Math.sin(a),v=Math.cos(a),L=(69+28*rand())*(1-.231*Math.abs(u));
      const x=start,y=9+13*rand();
      for(let j=0;j<4;j++)plate(x+u*L*j*.25,y+v*L*j*.25,1.571-a,L*.331,1.1,.4,0,tile);
      const tone=.613+.35*rand();
      for(let j=1;j<=8;j++){
        const side=j%2?1:-1;
        const t=(j+.037*rand())*.108;
        const roll=1.571-a+side*(1.23-.58*t+.454*(rand()-.5));
        const l=(16+12*rand())*(1.-.3*t);
        plate(x+L*t*u,y+L*t*v,roll,l,l*(.17+.123*rand()),tone*(.72+.358*t),0,tile);
      }
      plate(x+.96*L*u,y+.96*L*v,1.571-a,15,4,.963,0,tile);
    }
  }
  texture=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}
