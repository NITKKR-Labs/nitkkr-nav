import {bakeShelter} from './shelter-bake.js';

self.onmessage=({data:{faces,size}})=>{
  const atlas=bakeShelter(faces,size);
  self.postMessage(atlas,[atlas.data.buffer]);
};
