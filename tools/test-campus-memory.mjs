// ROAD_DEEP=1 checks every pixel on the complete survey. The quick run
// includes boundaries of packets, strips, streets and water.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {DataTexture,HalfFloatType,RGBAFormat} from 'three';
import {buildRoadGrid} from '../src/campus/road-grid.js';
import {decodeTerrain} from '../src/campus/terrain.js';
import {prepareRoads} from '../src/campus/road-preparation.js';
import {classes,distances,pavement,readRoads,roadClass,sampleEdge,transferRoads} from '../src/campus/road-blocks.js';
import {storeLights,uploadFrom} from '../src/campus/static-grid.js';

function chunks(bytes,size) {
  let at=0;
  return new ReadableStream({pull(c){
    if(at>=bytes.length)c.close();
    else {c.enqueue(bytes.subarray(at,at+size));at+=size;}
  }});
}
test('Terrain streams straight to the final buffers across chunk boundaries',async()=>{
  const count=35;
  const file=Uint8Array.from({length:4+count*6},(_,k)=>k);
  file.set([78,73,84,3]);
  const expected=file.slice(4);
  for(const n of [1,3,4,5,39,69,101,215,789]){
    const {earth,litter,baked:{map,heights}}=await decodeTerrain(chunks(file,n),count);
    assert.deepEqual(earth,expected.slice(0,count));
    assert.deepEqual(litter,expected.slice(count,count*2));
    assert.equal(heights.length,1);
    assert.equal(map.length,count*4);
    for(let i=0;i<4;i++)for(let j=0;j<count;j++)assert.equal(map[j*4+i],expected[[2,3,5,4][i]*count+j]);
  }
  for(const bad of [file.slice(0,3),file.slice(1),file.slice(0,-1),new Uint8Array([...file,1])]){
    const stream=chunks(bad,3);
    await assert.rejects(decodeTerrain(stream,count),/terrain/);
    assert.equal(stream.locked,false);
  }
});
const small={
  N:128,MIN:[-64,-64],REACH:22,DASH:6,PATH:{footpath:1,old:2,pavers:3,gutter:8,concrete:16,bare:32},
  COMPASS:{east:[1,0],north:[0,-1]},STYLES:[null,{kerb:.3},{kerb:.3},{kerb:0}],
  ROADS:[
    {pts:[[-32,8],[-26,-44]],marks:[0],half:2.75,rank:2,style:2,kerb:.3,concrete:true,
      sides:[{what:'footpath',old:true,side:'east',from:0,to:50}]},
    {pts:[[-50,-12],[4,-10],[42,-12]],marks:[0,54.037],half:3.5,rank:3,style:1,kerb:.3,gutter:true,
      sides:[{what:'pavers',side:'north',from:38,to:56},{what:'opening',side:'north',from:7,to:18}]},
    {pts:[[17,-43],[11,32]],marks:[0],half:1.8,rank:1,style:3,kerb:0,sides:[],round:true},
  ],
  BUILDINGS:[{footprint:[[33,43],[47,43],[47,49],[33,49]],holes:[]}],
};
const hash=data=>createHash('sha256').update(data).digest('hex');
const same=(source,actual,label)=>{
  assert.equal(actual.constructor,source.constructor,label+' type');
  assert.equal(hash(source),hash(actual),label);
};
function upload(texture,digest){
  const image=texture.image;
  for(let i=0;i<2;i++){
    const data=image.data;
    assert.ok(data.byteLength>0);
    assert.equal(image.data,data,'stable during upload');
    assert.equal(hash(data),digest,'round trip '+i);
    texture.onUpdate(texture);
  }
}
test('Static light map keeps all four channels and restores from immutable blocks',()=>{
  const n=128;
  const rgba=new Uint8Array(n*n*4);
  for(const i of [0,1,127,128,129,1003,16383])rgba.set([3,52,0,177],4*i);
  const expected=hash(rgba);
  const texture=storeLights(new DataTexture(rgba,n,n));
  assert.equal(texture.image.data,rgba);
  texture.onUpdate(texture);
  rgba.fill(0);
  upload(texture,expected);
  const dense=new DataTexture(new Uint8Array(n*n*4).fill(1),n,n);
  assert.equal(storeLights(dense).image.data,dense.image.data);
  assert.equal(dense.onUpdate,null);
});
async function compare(options,dense,earth,litter,land,water){
  const {N}=options;
  const start=performance.now();
  const {grid:fromWorker}=buildRoadGrid(options,{compact:true});
  const elapsed=performance.now()-start;
  const transfer=transferRoads(fromWorker);
  const bytes=transfer.reduce((s,a)=>s+a.byteLength,0);
  const grid=structuredClone(fromWorker,{transfer});
  assert.ok(transfer.every(b=>b.byteLength===0));
  const field=readRoads(grid);
  assert.equal(roadClass(grid,-1),undefined);
  assert.equal(roadClass(grid,N*N),undefined);
  assert.ok(Number.isNaN(sampleEdge(grid,NaN,0,.5,.5)));
  // The same arithmetic and the same Float32 samples, even when the
  // four neighbours live in different strips or include an empty page.
  const raw=dense.field.edge;
  const t=performance.now();
  for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){
    const i=x+y*N,u=(y+1)/N,v=1-(x+1)/N;
    const a=raw[i]+(raw[i+1]-raw[i])*u;
    const b=raw[i+N]+(raw[i+N+1]-raw[i+N])*u;
    if(a+(b-a)*v!==sampleEdge(grid,x,y,u,v))assert.fail('subpixel road edge at '+i);
    if(roadClass(grid,i)!==dense.field.kind[i])assert.fail('kind at '+i);
  }
  const sampleMs=performance.now()-t;
  const {half,kinds,surface}=dense.buffers;
  for(let i=0;i<N*N;i++){
    surface[4*i]=earth[i];
    surface[4*i+1]=land[i]===water?255:Math.round(litter[i]*.4);
  }
  const timing=performance.now();
  same(half,distances(grid),'four 16-bit channels');
  same(kinds,classes(grid),'road types and crossing flags');
  same(surface,pavement(grid,earth,litter,land,water),'soil, litter, water and centre line');
  const texture=uploadFrom(new DataTexture(null,N,N,RGBAFormat,HalfFloatType),()=>distances(grid));
  upload(texture,hash(half));
  same(dense.field.edge,field.edge,'bake distances');
  same(dense.field.kind,field.kind,'bake classes');
  same(dense.field.path,field.path,'bake paths');
  if(N===2048){
    assert.ok(bytes<32*1024*1024);
    console.log({N,bytes,buildMs:Math.round(elapsed),sampleMs:Math.round(sampleMs),compareMs:Math.round(performance.now()-timing)});
  }
}
test('Compact roads match dense data on either side of every block and strip',async()=>{
  const n=small.N**2;
  const a=Uint8Array.from({length:n},(_,i)=>i&255);
  const b=Uint8Array.from({length:n},(_,i)=>(i*13)&255);
  await compare(small,buildRoadGrid(small),a,b,a,3);
});
test('Worker transfer and direct fallback expose the same grid through both promises',async t=>{
  const worker=globalThis.Worker,location=globalThis.location,window=globalThis.window;
  t.after(()=>{
    for(const [key,v] of Object.entries({Worker:worker,location,window})){
      if(v===undefined)delete globalThis[key];
      else globalThis[key]=v;
    }
  });
  globalThis.window=globalThis;
  globalThis.location={search:''};
  const expected=buildRoadGrid(small).buffers.half;
  for(const mode of ['transfer','constructor-error','load-error','message-error','no-worker','serial']){
    let terminated=false;
    globalThis.Worker=mode==='no-worker'?null:class {
      constructor(){if(mode==='constructor-error')throw Error('Blocked');}
      postMessage(options){
        queueMicrotask(()=>{
          if(mode==='load-error')this.onerror({preventDefault(){}});
          else if(mode==='message-error')this.onmessage({data:null});
          else {
            const {grid}=buildRoadGrid(options,{compact:true});
            this.onmessage({data:structuredClone(grid,{transfer:transferRoads(grid)})});
          }
        });
      }
      terminate(){terminated=true;}
    };
    globalThis.location.search=mode==='serial'?'?serial':'';
    const result=prepareRoads(small);
    const field=await result.field;
    const data=await result.buffers();
    assert.equal(terminated,['transfer','load-error','message-error'].includes(mode));
    if(mode==='serial')same(expected,data.half,mode);
    else{
      assert.equal(field.grid,data.grid);
      same(expected,distances(data.grid),mode);
    }
  }
});
if(process.env.ROAD_DEEP)test('The compact production grid reproduces the entire campus survey',async()=>{
  registerHooks({load(url,context,next){
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')};
    return next(url,context);
  }});
  globalThis.__roadTextures=true;
  const map=await import('../src/campus/map.js');
  const {EXTENT:N,MIN,PATH,ROADS,STYLES,COMPASS,DASH,BUILDINGS,ROAD,LAND,land}=map;
  const file=readFileSync(new URL('../public/world/terrain.nit',import.meta.url));
  const data=gunzipSync(file);
  const layer=n=>data.subarray(4+n*N*N,4+(n+1)*N*N);
  const decoded=await decodeTerrain(chunks(file,45671).pipeThrough(new DecompressionStream('gzip')));
  const {earth,litter,baked:{map:ground}}=decoded;
  same(earth,new Uint8Array(layer(0)),'ground');
  same(litter,new Uint8Array(layer(1)),'litter');
  for(let i=0;i<4;i++){
    const expected=layer([2,3,5,4][i]);
    for(let j=0;j<expected.length;j++)if(ground[4*j+i]!==expected[j])assert.fail('terrain mismatch at '+j+' channel '+i);
  }
  await compare({N,MIN,REACH:22,PATH,ROADS,STYLES,COMPASS,DASH,BUILDINGS},
    {field:ROAD,buffers:await map.roadBuffers()},layer(0),layer(1),land,LAND.water);
});
