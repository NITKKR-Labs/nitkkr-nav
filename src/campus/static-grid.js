// A survey texture is immutable. Keep the non-blank blocks between
// uploads, and provide the *original* contiguous buffer whenever Three
// needs it, including when a device restores its WebGL context.
export function uploadFrom(texture,expand) {
  let pixels=texture.image.data;
  Object.defineProperty(texture.image,'data',{
    enumerable:true, configurable:true,
    get(){return pixels??=expand();},
    set(data){pixels=data;},
  });
  texture.onUpdate=()=>{pixels=null;};
  return texture;
}

// 8 x 4 pixels per block. Store an offset (in pixels) for each block.
// Reserve the first block as an all-blank page for fast CPU reads.
export function blockMap(width,height,occupied) {
  if(width%8||height%4)throw Error('Expected whole 8 × 4 blocks');
  const offsets=new Uint32Array(width*height/32);
  let count=32;
  for(let y=0,index=0;y<height;y+=4){
    next:for(let x=0;x<width;x+=8,index++){
      for(let j=0;j<4;j++){
        const start=x+(y+j)*width;
        for(let i=start;i<start+8;i++){
          if(!occupied(i))continue;
          offsets[index]=count;
          count+=32;
          continue next;
        }
      }
    }
  }
  return {offsets,count};
}

// Visit eight contiguous texels at a time. The first index addresses the
// source survey, the second addresses its compact copy.
export function blockRows(width,offsets,visit) {
  const columns=width>>3;
  for(let k=0;k<offsets.length;k++){
    const p=offsets[k];
    if(!p)continue;
    const start=Math.floor(k/columns)*width*4+(k%columns)*8;
    for(let j=0;j<4;j++)visit(start+j*width,p+j*8);
  }
}

// Preserve every RGBA byte including the lamp height channel. The
// larger upload array already exists for this grid, so pack it once.
export function storeLights(texture) {
  const {width,height,data}=texture.image;
  const pixels=new Uint32Array(data.buffer,data.byteOffset,data.length/4);
  const {offsets,count}=blockMap(width,height,i=>pixels[i]!==0);
  if(count*4+offsets.byteLength>=data.byteLength)return texture;
  const packed=new Uint32Array(count);
  blockRows(width,offsets,(i,p)=>{
    for(let j=0;j<8;j++)packed[p+j]=pixels[i+j];
  });
  return uploadFrom(texture,lightSource(width,height,offsets,packed));
}

function lightSource(width,height,offsets,packed) {
  return ()=>{
    const image=new Uint32Array(width*height);
    blockRows(width,offsets,(i,p)=>{
      for(let j=0;j<8;j++)image[i+j]=packed[p+j];
    });
    return new Uint8Array(image.buffer);
  };
}
