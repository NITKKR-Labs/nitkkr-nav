// Ground classifications are invariant across skies, activities and
// visitors. Unpack each incoming stripe into its final channel. Keeping
// an extra, complete decompressed copy would cost 24 MiB at startup.
const magic=[78,73,84,3];
const channels=[0,1,3,2]; // dryness, grass, flowers, verge bits
export async function decodeTerrain(stream,count=2048**2) {
  if(!Number.isSafeInteger(count)||count<1)throw Error('Invalid terrain size');
  const reader=stream.getReader();
  let header=0,layer=0,offset=0,earth,litter,map;
  try {
    for(;;){
      const {value:chunk,done}=await reader.read();
      if(done)break;
      let i=0;
      while(i<chunk.length&&header<magic.length){
        if(chunk[i++]!==magic[header++])throw Error('Unknown terrain version');
      }
      if(i===chunk.length)continue;
      if(!map){
        earth=new Uint8Array(count);
        litter=new Uint8Array(count);
        map=new Uint8Array(4*count);
      }
      while(i<chunk.length){
        if(layer>=6)throw Error('Oversized terrain');
        const n=Math.min(chunk.length-i,count-offset);
        if(layer<2)(layer?litter:earth).set(chunk.subarray(i,i+n),offset);
        else {
          let k=offset*4+channels[layer-2];
          for(let j=i;j<i+n;j++,k+=4)map[k]=chunk[j];
        }
        offset+=n;
        i+=n;
        if(offset===count){offset=0;layer++;}
      }
    }
    if(layer!==6)throw Error('Incomplete terrain');
    // The ground here is level. One height texel covers the full world.
    return {earth,litter,baked:{map,heights:new Float32Array(1)}};
  } catch(error) {
    await reader.cancel().catch(()=>{});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

// A bad cache or an unsupported decoder falls back to the CPU evaluator,
// which is also useful for iterating on new surveys with ?rebake.
async function readTerrain() {
  if (typeof window === 'undefined' || !('DecompressionStream' in window) ||
      new URLSearchParams(location.search).has('rebake')) return null;
  try {
    const response=await fetch('./world/terrain.nit');
    if(window.campusBoot)window.campusBoot.stage('Reading the terrain',12);
    if (!response.ok || !response.body) return null;
    return await decodeTerrain(response.body.pipeThrough(new DecompressionStream('gzip')));
  } catch {return null;}
}
export const terrainPromise=readTerrain();
