import {requestPixels} from '../lib/pixel-job.js';
import {bakeLightPixels} from './light-bake.js';

// The worker never imports the world, which would lay out another campus.
// A copy of the byte classifications lets it trace walls independently.
export async function prepareLightPixels(input,serial=false) {
  if(serial||typeof Worker==='undefined')return bakeLightPixels(input);
  const land=input.land.slice();
  const pixels=await requestPixels(
    ()=>new Worker(new URL('./light-bake-worker.js',import.meta.url),{type:'module'}),
    {...input,land},input.N*input.N*4,[land.buffer]);
  return pixels??bakeLightPixels(input);
}
