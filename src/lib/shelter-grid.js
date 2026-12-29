// Each 16 m page has a one-sample gutter on every side. Store all 128
// rows of page addresses in 16 lines of the texture. Eight rows of the
// lookup table fit side by side. The two low bytes hold tile X+1 and Y.
export const tile=16, side=tile+2, columns=64, header=16;
export const grid=128, maxExtent=tile*grid;

export function pageIndex(x,z,width) {
  return 4*(x+(z&7)*grid+(z>>3)*width);
}

// Coordinates are in metres relative to the map origin. Texel centres
// coincide with the centres of 1 m squares, just as in the shader.
export function obstructionAt(map,x,z) {
  if(!map?.data||x<0||z<0||x>=maxExtent||z>=maxExtent)return 0;
  const {data,width}=map;
  const u=Math.floor(x/tile),v=Math.floor(z/tile),page=pageIndex(u,v,width);
  if(!data[page])return 0;
  const px=(data[page]-1)*side+.5+x-u*tile;
  const pz=data[page+1]*side+header+.5+z-v*tile;
  const i=Math.floor(px),j=Math.floor(pz),at=(j*width+i)*4+3;
  const fx=px-i,fz=pz-j,below=at+4*width;
  const a=data[at]*(1-fx)+data[at+4]*fx;
  const b=data[below]*(1-fx)+data[below+4]*fx;
  return (a+(b-a)*fz)/255;
}
