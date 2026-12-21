// Fingerprints compare complete CPU and GPU data before/after optimisation.
// Usage: node tools/road-snapshot.mjs [--save=/tmp/baseline.json]
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
registerHooks({load(url,ctx,next){
  if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')};
  return next(url,ctx);
}});
globalThis.__roadTextures=true;
const t=performance.now();
const {ROAD,MIN,EXTENT:n,ROADS,roadBuffers}=await import('../src/campus/map.js');
const p=performance.now();
const buffers=await roadBuffers();
const end=performance.now();
const data=Object.fromEntries(Object.entries({...buffers,edge:ROAD.edge,kind:ROAD.kind,path:ROAD.path}).map(([key,value])=>[key,createHash('sha256').update(value).digest('hex')]));
const points=ROADS.flatMap(r=>r.pts);
const box=[0,1].map(i=>[Math.min(...points.map(q=>q[i])),Math.max(...points.map(q=>q[i]))]);
console.log({roads:ROADS.length,points:points.length,box,MIN,n,field:Math.round(p-t),packed:Math.round(end-p),ms:Math.round(end-t),heap:Math.round(process.memoryUsage().arrayBuffers/1048576),peak:Math.round(process.resourceUsage().maxRSS/1024)});
for(const option of process.argv.slice(2)){
 const [action,path]=option.split('=');
 if(action==='--save')writeFileSync(path,JSON.stringify(data));
 if(action==='--compare'){assert.deepEqual(JSON.parse(readFileSync(path)),data);console.log('All six fields identical');}
}
