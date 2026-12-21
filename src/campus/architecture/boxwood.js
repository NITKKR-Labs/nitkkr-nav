import * as THREE from 'three';

// Tiling undergrowth for clipped topiary. Paint once into a linear data
// texture so even on mobile the varying leaf directions and outlines take
// one filtered lookup per fragment and can dissolve smoothly at distance.
// R = exposed surface, G = pale tips, B = potential buds, A = veins.
export function boxwood() {
  const width=256, data=new Uint8Array(width*width*4);
  let seed=34961;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let n=0;n<187;n++){
    let x=rnd()*width,y=rnd()*width;
    const stem=rnd()*6.283;
    const shade=.52+rnd()*.46;
    for(let j=0;j<7;j++){
      const a=stem+(j%2?1:-1)*(.54+rnd()*.91);
      const s=Math.sin(a),c=Math.cos(a),len=8+rnd()*13;
      const broad=len*(.14+rnd()*.17),sag=rnd()*.43-.19;
      const light=shade*(.52+rnd()*.48),tip=rnd()*.83;
      const flower=rnd()>.975;
      x+=Math.cos(stem)*4;y+=Math.sin(stem)*4;
      const mx=Math.floor(x+c*len*.5),my=Math.floor(y+s*len*.5),reach=Math.ceil(len*.6);
      for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){
        const u=.5+(dx*c+dy*s)/len;
        if(u<=0||u>=1) continue;
        const v=(dy*c-dx*s)/broad-sag*(u-.3);
        const bound=4*u*(1-u);
        if(v*v>bound*bound)continue;
        const i=4*(((my+dy)&255)*256+((mx+dx)&255));
        data[i]=Math.round(255*light*(.71+.15*u+.14*Math.sign(v)));
        data[i+1]=Math.round(255*tip*(.42+.58*u));
        data[i+2]=flower&&u>.32?239:0;
        data[i+3]=Math.round(255*Math.max(0,1-Math.abs(v)*5));
      }
    }
  }
  const map=new THREE.DataTexture(data,width,width,THREE.RGBAFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}
