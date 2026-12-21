// Diagnose survey crowns near the administrative forecourts against the
// final mesh and collision data. Requires a built terrain, no WebGL context.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import assert from 'node:assert/strict';
import {clearPaving} from '../src/campus/paving.js';
import {storeArchitecture} from '../src/campus/mesh-storage.js';
registerHooks({load(url,ctx,next){
  if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')};
  if(/\.(png|webp|jpg)$/.test(url))return {format:'module',shortCircuit:true,source:'export default null'};
  if(url.endsWith('/src/campus/terrain.js'))return {format:'module',shortCircuit:true,source:'export const terrainPromise=Promise.resolve(globalThis._terrain)'};
  if(url.endsWith('.glsl?raw'))return {format:'module',shortCircuit:true,source:'export default ""'};
  return next(url,ctx);
}});
const n=2048,area=n*n,map=new Uint8Array(area*4),data=gunzipSync(readFileSync(new URL('../public/world/terrain.nit',import.meta.url)));
const read=i=>data.subarray(4+i*area,4+(i+1)*area);
for(let i=0;i<area;i++){map[i*4+1]=read(3)[i];map[i*4+2]=read(5)[i]}
globalThis._terrain={earth:read(0),litter:read(1),baked:{map}};
const {BUILDINGS,LAND,MIN,roadsReady,landAt,roadEdge}=await import('../src/campus/map.js');
const {plantTrees}=await import('../src/campus/world.js');
const {createBuildings}=await import('../src/campus/buildings/index.js');
const {createThings,cleared,solidAt,THINGS}=await import('../src/campus/things/index.js');
const {default:survey}=await import('../src/campus/data/trees.json');
await roadsReady;
const ctx=new Proxy({measureText:()=>({width:140})},{get:(t,p)=>t[p]??(()=>ctx)});
globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>ctx};
T.TextureLoader.prototype.load=()=>new T.Texture();
const field={uniforms:{uExtentMin:{value:new T.Vector2(...MIN)},uExtentInv:{value:1/n},tShade:{value:null},tMap:{value:{image:{width:n,data:map}}}}};
const buildings=storeArchitecture(createBuildings(field,BUILDINGS));
const things=createThings(field);
storeArchitecture(things.group);
const paving=clearPaving(field,[buildings,things.group],(x,z)=>roadEdge(x,z)>.36&&landAt(x,z)!==LAND.built&&landAt(x,z)!==LAND.water);
const solids=things.solids.concat(...buildings.children.map(b=>b.userData.solids??[]));
const trees=plantTrees();
const wells=THINGS.filter(t=>t.kind==='tree'&&t.pavedWell);
const palm=survey.kinds.indexOf('palm');
const facts=(x,z)=>({
  land:landAt(x,z),edge:+roadEdge(x,z).toFixed(1),height:paving.surfaceAt(x,z),cleared:cleared(x,z),
  planted:trees.some(([a,b])=>x===a&&z===b),covered:paving.covered(x,z),solid:solidAt(solids,x,z,.38),
  well:wells.some(t=>t.x===x&&t.z===z)
});
const inventory=survey.trees.filter(([x,z,w,i])=>i===palm&&x>=5&&x<123&&((z> -94&&z< -77)||(z> -32&&z< -3)));
const info=inventory.sort((a,b)=>a[0]-b[0]).map(([x,z,w])=>[x,z,w,facts(x,z)]);
for(const [x,z,w,t] of info){
  const reasons=[!t.planted&&'absent',t.cleared&&'cleared',t.covered&&'paving',t.solid&&'collision',t.well&&'well'].filter(Boolean);
  console.log(x,z,w,t.edge,...reasons);
}
const surveyed=survey.trees.filter(t=>t[3]===palm);
const rejected=surveyed.filter(([x,z])=>cleared(x,z)||paving.covered(x,z)||landAt(x,z)===LAND.built||roadEdge(x,z)<.4);
console.log('all palm crowns',surveyed.length,'filtered',rejected.length,'wells',wells.length);
if(process.env.REPORT){
  const {writeFileSync}=await import('node:fs');
  writeFileSync(process.env.REPORT,JSON.stringify({rejected,inventory:info,solids:solids.filter(t=>t.z< -3&&t.z> -163&&t.x>0&&t.x<134)}));
}

const retained=trees.filter(([x,z])=>!cleared(x,z)&&landAt(x,z)!==LAND.built&&landAt(x,z)!==LAND.water&&roadEdge(x,z)>=0&&
  (!paving.covered(x,z)||wells.some(t=>x===t.x&&z===t.z)));
const row=THINGS.filter(t=>t.adminRow);
assert.equal(row.filter(t=>t.look==='palm').length,14);
assert.equal(row.filter(t=>t.look==='small').length,4);
for(const t of row){
  const v=facts(t.x,t.z);
  assert.ok(v.planted&&v.well&&!v.cleared&&!v.solid&&v.edge>0&&v.covered,JSON.stringify({t,v}));
  assert.equal(retained.filter(([x,z])=>Math.hypot(x-t.x,z-t.z)<1.25).length,1,'Duplicate trunk at bay '+t.adminRow);
}
console.log('Admin forecourt',row.length,'trees in wells, clear of other trunks and colliders.');

// Sample the final runtime grass mask, including the portion of the court
// where the old map ended in rough grass. A physical tree inside the
// marked 9 x 18 m footprint would be a separate error.
const {HARIHAR_SAND,fieldPoint,courtPoint}=await import('../src/campus/architecture/sports-layout.js');
let count=0;
for(let j=-36;j<=36;j++)for(let i=-18;i<=18;i++){
  const {x,z}=fieldPoint(HARIHAR_SAND,i/4,j/4);
  assert.ok(paving.covered(x,z),'Unmasked sand near '+x+', '+z);count++;
}
for(const [x,z] of retained){
  const p=courtPoint(HARIHAR_SAND,x,z);
  assert.ok(Math.abs(p.x)>5.43||Math.abs(p.z)>9.81,'Trunk inside Harihar court at '+x+', '+z);
}
console.log('H8 sand court',count,'samples, no grass or trunks.');
