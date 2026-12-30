import {mulberry} from '../lib/noise.js';

// The ordinary leaf stencil uses R for paint and G for coverage. Draw a
// second pair into B/A of the same atlas, including transparent margins so
// neighbouring tiles survive mip filtering. Coordinates here run downwards.
export function packFlowers(g){
  const pixels=g.getImageData(0,0,256,256).data;
  const rnd=mulberry(51403);
  const paint=level=>'rgb('+Math.round(level)+',255,0)';
  function stem(x,y,u,v,curve=0){
    g.beginPath();
    g.moveTo(x,y);
    g.quadraticCurveTo((x+u)/2+curve,(y+v)/2,u,v);
    g.stroke();
  }
  function dot(x,y,r,tone){
    g.fillStyle=paint(tone);
    g.beginPath();
    g.arc(x,y,r,0,Math.PI*2);
    g.fill();
  }
  function flower(x,y,r,flame=false){
    g.save();
    g.translate(x,y);
    g.rotate((rnd()-.5)*(flame?1.2:6.28));
    g.scale(1,.62+.47*rnd());
    const base=119+80*rnd();
    for(let j=0;j<5;j++){
      const len=r*(.89+.19*rnd());
      const w=len*(flame?.69:.85);
      g.fillStyle=paint(flame&&j===0?255:base+42*rnd());
      g.beginPath();
      g.moveTo(0,0);
      g.bezierCurveTo(-w*.12,-len*.58,-w,-len*.92,0,-len);
      g.bezierCurveTo(w*.92,-len*.93,w*.32,-len*.47,0,0);
      g.fill();
      g.rotate(1.257+.14*(rnd()-.5));
    }
    dot(0,0,r*.23,71);
    dot(-.07*r,-.12*r,r*.116,253);
    g.restore();
  }
  g.fillStyle='#000';
  g.fillRect(0,0,256,256);
  g.strokeStyle=paint(81);
  g.lineCap='round';
  // Amaltas. Flowers open along the hanging stems at different heights.
  // Small unopened buds concentrate towards the ends of the chains.
  for(const [x,end,bow] of [[67,244,-19],[26,173,9],[97,202,12],[46,139,-12]]){
    g.lineWidth=2.2;
    stem(62,5,x,end,bow);
    for(let y=16;y<end-3;y+=8+4*rnd()){
      const t=(y-5)/(end-5);
      const u=62+(x-62)*t+2*bow*t*(1-t);
      const v=u+(rnd()<.5?-1:1)*(3+9*rnd());
      stem(u,y-7,v,y);
      if(t>.86)dot(v,y,2+2*rnd(),100+89*rnd());
      else flower(v,y,7+6*rnd());
    }
  }
  // Gulmohar above, with a pale upright petal, and rounder ornamental
  // blossom below. Fan the branchlets out from the pivot of the card.
  for(const [y,flame] of [[64,true],[192,false]]){
    g.lineWidth=1.7;
    for(let j=0;j<8;j++){
      const a=.7854*j+.26*rnd();
      const reach=32+10*rnd();
      const x=192+Math.cos(a)*reach,v=y+Math.sin(a)*reach;
      stem(192,y,x,v,4);
      for(let k=0;k<3;k++){
        const r=8+6*rnd();
        const sx=x+10*rnd()-5,sy=v+10*rnd()-5;
        const u=k===0?192+(x-192)*.56:sx,vv=k===0?y+(v-y)*.56:sy;
        flower(u,vv,r,flame);
      }
      dot(x+5,v+5,3,181);
    }
    flower(192,y,15,flame);
  }
  // Upload raw bytes, not the premultiplied colours of a transparent
  // canvas. Flip rows once so UVs still match the leaf CanvasTexture.
  const bloom=g.getImageData(0,0,256,256).data;
  const out=new Uint8Array(pixels.length);
  for(let y=0,i=0;y<256;y++){
    for(let x=0,j=(255-y)*1024;x<256;x++,i+=4,j+=4){
      out[j]=pixels[i];
      out[j+1]=pixels[i+1];
      out[j+2]=bloom[i];
      out[j+3]=bloom[i+1];
    }
  }
  return out;
}
