import {drawRelief} from './painted-sky.js';

self.onmessage=({data})=>{
  const pixels=drawRelief(data);
  self.postMessage(pixels,[pixels.buffer]);
};
