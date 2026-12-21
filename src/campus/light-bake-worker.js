import {bakeLightPixels} from './light-bake.js';

self.onmessage=({data})=>{
  const pixels=bakeLightPixels(data);
  self.postMessage(pixels,[pixels.buffer]);
};
