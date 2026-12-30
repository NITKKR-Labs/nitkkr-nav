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
    const u=Math.cos(a),v=Math.sin(a),curve=rand()*.64-.32;
    const turn=rand()<.5?-1:1,round=.47+rand()*.37;
    const r=Math.ceil(length*.63);
    const cx=Math.floor(x+u*length*.5),cy=Math.floor(y+v*length*.5);
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const t=.5+(i*u+j*v)/length;
      if(t<0||t>1)continue;
      const b=((j*u-i*v)/width-curve*t*(2.4*t-1.4))*turn;
      // Taper the far third to a point. Keep a bright, narrow midrib and
      // staggered secondary veins on the sunward half of the blade.
      const profile=4*t*(1-t)*(1.24-round*.49-.296*t)*(1.-.546*t*t);
      if(b*b>profile){
        // A narrow cast edge under the upper leaves. Bake it into the
        // continuous channels rather than looking up a second texture.
        if(tile<0&&b*b<profile+.198&&b*turn>0)
          data[4*(((cx+i)&255)+n*((cy+j)&255))]*=.48;
        continue;
      }
      const edge=Math.abs(b);
      const rib=Math.max(0,1-edge*width*.93);
      const plane=(b>0 ? .216 : -.163)*(1.-edge*.33);
      const sheen=1.-Math.min(1,Math.abs(.49-t+.27*b)*3.6);
      const vein=Math.max(0,1-Math.abs((t*7.3-1.44*edge+.65)%1-.5)*7);
      const tone=Math.max(0,Math.min(1,light*(.228+.476*t+plane+.185*sheen+
        .467*rib+.147*edge+.162*vein)));
      const X=cx+i,Y=cy+j;
      if(tile<0){
        const p=4*((X&255)+n*(Y&255));
        const lit=tone*(.873+.082*edge)+.159*rib+.056*vein;
        data[p]=Math.min(255,255*lit);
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
    const a=rand()*Math.PI*2,shade=.43+.364*rand()+.209*i/216;
    const bud=rand()>.955?1:.21+.55*rand();
    let x=rand()*n,y=rand()*n;
    for(let j=0;j<8;j++){
      const b=a+(j&1?1:-1)*(1.47-.091*j+.54*(rand()-.5));
      const size=(14+15*rand())*(.951+.524*i/216-.037*j);
      plate(x,y,b,size,size*(.217+.119*rand()),shade*(.71+.054*j),bud*(.65+.05*j),-1);
      x+=Math.cos(a)*5.171;y+=Math.sin(a)*5.171;
    }
  }
  // The four exposed shapes have quite different gaps and growth
  // directions. Draw back shoots first so that the front ones read as
  // continuous sprigs even at arm's length.
  for(let tile=0;tile<4;tile++){
    // Two offset whorls and a taller leader. Large, curved leaves
    // give a readable silhouette even on the small terrain profile.
    const leader=[-.32,.14,-.09,.38][tile];
    for(const k of [-1,1,0]){
      const a=Math.PI/2+leader+k*(.57+.25*rand());
      const length=k===0?74:45+rand()*22;
      const x=64-k*6,y=8+rand()*8;
      const u=Math.cos(a),v=Math.sin(a);
      plate(x,y,a,length+1,1.68,.44,0,tile);
      // Fewer, wider leaves on the sunlit leader. Give neighbouring
      // sprays different rhythms, even when they share the same root.
      const n=k===0?4:2+(tile&1);
      for(let j=0;j<n;j++){
        const t=(j+.621)/(n+.237),size=(k===0?42:32)+rand()*9-5*t;
        const ax=x+u*t*length,ay=y+v*t*length;
        for(const side of [-1,1]){
          const turn=side*(1.213-.452*t+.56*(rand()-.5));
          const l=size*(.69+.36*rand());
          plate(ax,ay,a+turn,l,l*(.276+.086*rand()),(.432+.531*t+.121*rand())*(k ? .8 : 1.),0,tile);
        }
      }
      plate(x+u*(length-3),y+v*(length-3),a+.31*(rand()-.5),k?28:35,10.3,1.074,0,tile);
    }
  }
  texture=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.anisotropy=4;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}
