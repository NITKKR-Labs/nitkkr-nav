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
  // Paint the folded blade in its own frame. A curved midrib separates
  // the two planes. Its base is shaded by the next pair up the stem.
  function plate(x,y,a,length,width,light,tip,tile){
    const u=Math.cos(a),v=Math.sin(a),curve=rand()*.76-.38;
    const turn=rand()<.5?-1:1,round=.47+rand()*.37;
    const r=Math.ceil(length*.63);
    const cx=Math.floor(x+u*length*.5),cy=Math.floor(y+v*length*.5);
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const t=.5+(i*u+j*v)/length;
      if(t<0||t>1)continue;
      const b=((j*u-i*v)/width-curve*t*t)*turn;
      const profile=4*t*(1-t)*(1.41-round+t*(round-.49));
      if(b*b>profile)continue;
      const edge=Math.abs(b);
      const rib=Math.max(0,1-edge*width*1.49);
      const plane=(b>0?.24:-.112)*(1.-edge*.69);
      const sheen=1.-Math.min(1,Math.abs(.54-t+.29*b)*2.1);
      const tone=Math.min(1,light*(.41+.396*t+plane+.22*sheen+.263*rib+.114*edge));
      const X=cx+i,Y=cy+j;
      if(tile<0){
        const p=4*((X&255)+n*(Y&255));
        data[p]=255*tone;
        data[p+1]=255*tip*(.42+.58*t);
      }else if(X>=3&&X<125&&Y>=3&&Y<125){
        const p=4*(X+128*(tile%2)+n*(Y+128*(tile>>1)));
        // Keep both channels premultiplied through the small mips.
        const coverage=Math.min(1,(profile-b*b)*width+.18);
        data[p+2]=coverage*255+(1-coverage)*data[p+2];
        data[p+3]=coverage*255*tone+(1-coverage)*data[p+3];
      }
    }
  }
  // Lower, mature pairs fill the tile. Small clusters of fresh leaves
  // break up the overall value without adding a second noise lookup.
  for(let i=0;i<216;i++){
    const a=rand()*Math.PI*2,shade=.51+.39*rand();
    const bud=rand()>.955?1:.21+.55*rand();
    let x=rand()*n,y=rand()*n;
    for(let j=0;j<8;j++){
      const b=a+(j&1?1:-1)*(1.47-.091*j+.54*(rand()-.5));
      const size=(10+10*rand())*(1.09-.042*j);
      plate(x,y,b,size,size*(.17+.097*rand()),shade*(.72+.056*j),bud*(.65+.05*j),-1);
      x+=Math.cos(a)*3.53;y+=Math.sin(a)*3.53;
    }
  }
  // The four exposed shapes have quite different gaps and growth
  // directions. Draw back shoots first so that the front ones read as
  // continuous sprigs even at arm's length.
  for(let tile=0;tile<4;tile++){
    const count=[5,6,5,4][tile];
    for(let i=0;i<count;i++){
      const start=64+(rand()-.5)*23;
      const fan=([1.87,1.56,2.16,1.52][tile])*(i/(count-1)-.5);
      const a=1.571+fan+.26*(rand()-.5);
      const L=(75+21*rand())*(1-.336*Math.abs(Math.cos(a)));
      const bend=.73*(rand()-.5);
      let x=start,y=6+11*rand();
      const tone=.571+.21*rand()+.122*i/count;
      for(let j=0;j<9;j++){
        const t=(j+1)*.111;
        const angle=a+bend*t;
        const step=L/9;
        plate(x,y,angle,step+1.1,1.32-.62*t,.39,0,tile);
        x+=Math.cos(angle)*step;y+=Math.sin(angle)*step;
        const side=j%2?1:-1;
        const roll=angle+side*(1.43-.62*t+.52*(rand()-.5));
        const l=(16+11*rand())*(1.-.32*t);
        plate(x,y,roll,l,l*(.156+.113*rand()),tone*(.68+.49*t),0,tile);
      }
      plate(x,y,a+bend,13+5*rand(),3.76,.926,0,tile);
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
