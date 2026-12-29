import {Texture,TextureLoader} from 'three';

// Decode from the encoded source on browsers with bitmap support. Going
// through a loaded HTML image first can still block the main thread.
// These maps are opaque and their shaders expect the original channels.
const options={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'};
export async function surfaceTexture(url){
  if(typeof createImageBitmap==='function'){
    try{
      const response=await fetch(url);
      if(response.ok){
        const bitmap=await createImageBitmap(await response.blob(),options);
        const texture=new Texture(bitmap);
        texture.needsUpdate=true;
        texture.addEventListener('dispose',()=>bitmap.close());
        return texture;
      }
    }catch{ /* Use an ordinary image when the bitmap path is unavailable. */ }
  }
  return new TextureLoader().loadAsync(url);
}
