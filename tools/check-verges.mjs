// Exercise the GPU's actual half-precision road distances and byte path
// classes against the serialized terrain. Does not need a graphics driver.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {fromHalfFloat} from 'three/src/extras/DataUtils.js';
import {pavingAt} from '../src/campus/paving.js';
import palette from '../src/campus/data/palette.json' with {type:'json'};
registerHooks({load(url,context,next){
  if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')};
  return next(url,context);
}});
globalThis.__roadTextures=true;
const {EXTENT:n,ROAD,MIN,PATH,land,LAND,roadBuffers}=await import('../src/campus/map.js');
const bytes=gunzipSync(readFileSync('public/world/terrain.nit'));
const N=n*n,mask=new Uint8Array(N*4);
assert.equal(bytes[3],3);
const road=await roadBuffers();
const e=new Float32Array(N),density=new Uint8Array(N);
for(let i=0;i<N;i++){
  mask[4*i+2]=bytes[4+5*N+i];
  density[i]=bytes[4+3*N+i];
  e[i]=fromHalfFloat(road.half[i*4]);
}
const SIZE=Object.fromEntries(Object.entries(palette.sizes).map(([id,v])=>[id,v.value]));
let bases=0,samples=0,missed=0,potential=0,kerbs=0,pavers=0,sidewalks=0,water=0,interior=0;
const misses=[];
for(let z=2;z<n-2;z++)for(let x=2;x<n-2;x++){
  const k=z*n+x;
  if(land[k]===LAND.built||land[k]===LAND.water){
    if(land[k]===LAND.built)interior++;else water++;
    assert(mask[4*k+2]===255);
    continue;
  }
  const bits=road.kinds[2*k+1],extra=bits&7,kind=road.kinds[2*k];
  const around=[e[k-n-1],e[k-n],e[k-n+1],e[k-1],e[k+1],e[k+n-1],e[k+n],e[k+n+1]];
  if(e[k]>9&&Math.min(...around)>9||e[k]<-1.6&&Math.max(...around)<-1.6)continue;
  const kerb=(kind===1||kind===2)&&!(bits&PATH.bare)?.3:0;
  const tiled=extra===PATH.footpath||extra===PATH.old;
  const start=kerb+SIZE.paver_path_off,end=start+SIZE.paver_path;
  bases++;
  for(const dz of [.005,.184,.287,.499,.563,.721,.89,.997])for(const dx of [.006,.163,.246,.331,.458,.569,.748,.809,.961,.998]){
    const i=k-(dz<.5?n:0)-(dx<.5?1:0);
    const u=(dx+.5)%1,v=(dz+.5)%1;
    const blend=a=>((1-u)*a[i]+u*a[i+1])*(1-v)+v*((1-u)*a[i+n]+u*a[i+n+1]);
    const d=blend(e);
    if(d<0){}else if(d<kerb)kerbs++;
    else if(tiled&&d<kerb+SIZE.footpath)sidewalks++;
    else if(extra===PATH.pavers&&d>start&&d<end)pavers++;
    else continue;
    samples++;
    if(blend(density)>1)potential++;
    if(!pavingAt(mask,n,x+dx,z+dz)){
      if(misses.length<3)misses.push({x:x+dx+MIN[0],z:z+dz+MIN[1],d,kind,bits,edge:ROAD.edge[k]});
      missed++;
    }
  }
}
console.log({interior,water,bases,samples,kerbs,pavers,sidewalks,potential,missed,misses});
assert(samples>500000&&pavers>0&&sidewalks>0&&kerbs>0);
assert.equal(missed,0);
