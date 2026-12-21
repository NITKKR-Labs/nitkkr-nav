import {buildRoadGrid} from './road-grid.js';
import {readRoads} from './road-blocks.js';

function unpack(grid) {
  return {field:readRoads(grid),buffers:{grid}};
}
export function prepareRoads(options) {
  const offline=typeof window==='undefined';
  const dense=offline||new URLSearchParams(location.search).has('serial');
  if(offline&&!globalThis.__roadTextures){
    // The offline terrain bake needs CPU coverage only.
    const {field}=buildRoadGrid(options,{textures:false});
    let cache;
    return {field,buffers:()=>cache??=buildRoadGrid(options).buffers};
  }
  const direct=()=>unpack(buildRoadGrid(options,{compact:true}).grid);
  if(dense||!window.Worker){
    const {field,buffers}=dense?buildRoadGrid(options):direct();
    return {field,buffers:()=>buffers};
  }
  const job=new Promise(resolve=>{
    let thread;
    function finish(data){
      if(thread){
        thread.onmessage=thread.onerror=thread.onmessageerror=null;
        thread.terminate();
      }
      resolve(data);
    }
    function fallback(error){
      error?.preventDefault();
      finish(direct());
    }
    try{
      thread=new Worker(new URL('./road-worker.js',import.meta.url),{type:'module'});
      thread.onmessage=({data})=>{
        if(data?.N!==options.N||!Array.isArray(data.strips))return fallback();
        finish(unpack(data));
      };
      thread.onerror=thread.onmessageerror=fallback;
      thread.postMessage(options);
    }catch{fallback();}
  });
  const field=job.then(result=>result.field);
  const buffers=job.then(result=>result.buffers);
  return {field,buffers:()=>buffers};
}
