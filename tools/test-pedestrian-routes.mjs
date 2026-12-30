// CPU checks for pedestrian guidance. ROUTE_DEEP=1 adds the full survey,
// baked ground, constructed buildings, retained trees and street furniture.
// ROUTE_PAIRS=1 also checks every ordered pair of named stops.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createPassages, Frontier} from '../src/campus/passages.js';

const grounds = {
  trees:[], trunkOf:()=>.34, hedgeRuns:[], flowerRuns:[], buildings:[], open:[],
  inRing:()=>false, water:[], solids:[],
};
const fence = {x:0,z:0,wide:.04,deep:9,turn:.24,high:1.8};

test('The routing queue returns the nearest candidate first, including ties',()=>{
  const queue = new Frontier();
  const values = Array.from({length:257},(_,i)=>(i*73)%103);
  for (const v of values) queue.push(v,v);
  for (const v of values.sort((a,b)=>a-b)) assert.equal(queue.pop(),v);
  assert.equal(queue.pop(),null);
});

test('A single step cannot skip a thin rail, a trunk, a hedge or a pond',()=>{
  const path = createPassages({
    ...grounds, solids:[fence,{...fence,x:28,high:.22}], trees:[[6,0]],
    flowerRuns:[[10,-2,10,2]], water:[{polygon:[[15,2],[15,-2],[19,-2],[19,2]]}],
  });
  assert.equal(path.free(-1,0,1,0),false);
  assert.equal(path.free(5,0,7,0),false);
  assert.equal(path.free(9,0,11,0),false);
  assert.equal(path.free(14,0,20,0),false);
  assert.equal(path.free(26,0,30,0),true);
  const line=path.follow([[-8,0],[0,0],[24,0]]);
  assert.ok(line.length>2);
  assert.deepEqual(line.at(-1),[24,0]);
  for(let i=1;i<line.length;i++)assert.ok(path.free(...line[i-1],...line[i]));
});

test('Unobstructed road nodes survive while a long residential wing is skirted',()=>{
  const path=createPassages({...grounds,solids:[{...fence,turn:0,deep:151,wide:12}]});
  const direct=[[-12,-5],[-12,0],[-12,6]];
  assert.deepEqual(path.follow(direct),direct);
  const line=path.follow([[-12,0],[12,0]]);
  assert.deepEqual(line.at(-1),[12,0]);
  assert.ok(line.some(([,z])=>Math.abs(z)>75.5));
  for(let i=1;i<line.length;i++)assert.ok(path.free(...line[i-1],...line[i]));
});

if(process.env.ROUTE_DEEP||process.env.ROUTE_PAIRS)test('Main Gate paths reach every place and building clear of campus bodies',async t=>{
  const hooks=registerHooks({load(url,ctx,next){
    const js=source=>({format:'module',shortCircuit:true,source});
    if(url.endsWith('.json'))return js('export default '+readFileSync(new URL(url),'utf8'));
    if(/\.(png|webp|jpg)$/.test(url))return js('export default null');
    if(url.endsWith('.glsl?raw'))return js('export default ""');
    if(url.endsWith('/src/campus/terrain.js'))return js('export const terrainPromise=Promise.resolve(globalThis.sceneTerrain)');
    return next(url,ctx);
  }});
  const {decodeTerrain}=await import('../src/campus/terrain.js?decoder');
  const bytes=readFileSync(new URL('../public/world/terrain.nit',import.meta.url));
  globalThis.sceneTerrain=await decodeTerrain(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
  const load=T.TextureLoader.prototype.load;
  t.after(()=>{
    hooks.deregister();
    T.TextureLoader.prototype.load=load;
    delete globalThis.document;
    delete globalThis.sceneTerrain;
  });
  const {MIN,EXTENT,BUILDINGS,LAND,roadsReady,landAt,roadEdge}=await import('../src/campus/map.js');
  const {plantTrees,plantHedges,trunkOf,leavesOf}=await import('../src/campus/world.js');
  const {createBuildings}=await import('../src/campus/buildings/index.js');
  const {createThings,cleared,clearRuns,solidAt,inRing,THINGS}=await import('../src/campus/things/index.js');
  const {storeArchitecture}=await import('../src/campus/mesh-storage.js');
  const {clearPaving}=await import('../src/campus/paving.js');
  const {layAvenue}=await import('../src/campus/avenue.js');
  const {createGuide}=await import('../src/campus/guide.js');
  const {createPlaces}=await import('../src/campus/places.js');
  const {createDirectory}=await import('../src/indoors/directory.js');
  await roadsReady;
  // Sign atlases only affect colour. The geometry and collisions are real.
  const ctx=new Proxy({measureText:()=>({width:140})},{get:(o,p)=>o[p]??(()=>ctx)});
  globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>ctx};
  T.TextureLoader.prototype.load=()=>new T.Texture();
  const field={heightAt:()=>0,uniforms:{
    uExtentMin:{value:new T.Vector2(...MIN)},uExtentInv:{value:1/EXTENT},tShade:{value:null},
    tMap:{value:{image:{width:EXTENT,data:sceneTerrain.baked.map}}},
  }};
  const buildings=storeArchitecture(createBuildings(field,BUILDINGS)), things=createThings(field);
  layAvenue(field,things);
  storeArchitecture(things.group);
  const dry=(x,z)=>landAt(x,z)!==LAND.built&&landAt(x,z)!==LAND.water;
  const paving=clearPaving(field,[buildings,things.group],(x,z)=>roadEdge(x,z)>.36&&dry(x,z));
  const wells=THINGS.filter(t=>t.kind==='tree'&&t.pavedWell);
  const trees=plantTrees().filter(([x,z])=>!cleared(x,z)&&dry(x,z)&&roadEdge(x,z)>=0&&
    (!paving.covered(x,z)||wells.some(t=>x===t.x&&z===t.z)));
  const solids=things.solids.concat(...buildings.children.map(b=>b.userData.solids??[]));
  const open=buildings.children.flatMap(b=>b.userData.open??[]);
  const hedgeRuns=clearRuns([...plantHedges(),...BUILDINGS.flatMap(b=>b.grounds?.hedges??[])]);
  const flowerRuns=clearRuns(plantHedges(true));
  const player={x:602,y:0,z:18.5};
  const guide=createGuide({field,player,camera:new T.PerspectiveCamera(),solids,trees,trunkOf,hedgeRuns,flowerRuns,open,inRing});
  const places=createPlaces({arrive:()=>{}});
  const place=id=>places.list.find(p=>p.id===id);
  const canStand=(x,z)=>guide.clearAt(x,z)&&!solidAt(solids,x,z)&&
    [[0,0],[.9,0],[-.9,0],[0,.9],[0,-.9]].every(([a,b])=>landAt(x+a,z+b)!==LAND.water&&
      (landAt(x+a,z+b)!==LAND.built||open.some(r=>inRing(x+a,z+b,r))));
  const {entries}=createDirectory({buildings:BUILDINGS,places,canStand});
  const from=place('main-gate').arrive;
  await t.test('Signs and approaches stay clear at walking and shoulder height',()=>{
    // These are the final retained trees and the same crown envelopes
    // used by the chase camera. Check a strip of each board, since a
    // clear ray to the centre alone can miss a covered line of text.
    const growth=trees.map(tree=>{
      const [x,z]=tree,[low,high,radius]=leavesOf(tree);
      return {x,z,low,high,radius,trunk:trunkOf(tree)};
    });
    function sight(name,[a,b,h=1.68],[x,z,y=1.68],margin=.08) {
      const dx=x-a,dz=z-b,dy=y-h,d2=dx*dx+dz*dz;
      for(const tree of growth){
        const u=tree.x-a,v=tree.z-b;
        const t=Math.max(0,Math.min(1,(u*dx+v*dz)/d2));
        const gap=s=>Math.hypot(u-s*dx,v-s*dz);
        const why=()=>name+' obstructed by tree at '+[tree.x,tree.z];
        if(gap(t)<tree.trunk+margin)assert.fail(why());
        if(tree.low>Math.max(h,y)||tree.high<Math.min(h,y))continue;
        const enter=dy>0?(tree.low-h)/dy:dy<0?(tree.high-h)/dy:0;
        const leave=dy>0?(tree.high-h)/dy:dy<0?(tree.low-h)/dy:1;
        if(gap(Math.max(enter,Math.min(t,leave)))<tree.radius+margin)assert.fail(why());
      }
    }
    for(const [id,y,eyes] of [
      ['welcome',2.75,[[573,14],[564,13],[556,15],[552,15.6],[550.4,17.1]]],
      ['parking',2.29,[[-52.54,-96.09],[-47.60,-95.31],[-49,-90]]],
    ]){
      const board=THINGS.find(p=>p.kind==='board'&&p.sign===id);
      const yaw=board.turn*Math.PI/180;
      for(const eye of eyes)for(const offset of [-.45,0,.45]){
        const d=offset*board.wide;
        sight(id,eye,[board.x+Math.cos(yaw)*d,board.z+Math.sin(yaw)*d,y]);
      }
    }
    for(const edge of [-1,0,1]){
      sight('OAT works', [110.68,127.36], [121.47,127.82+edge,1.38]);
      sight('Bhagirathi', [-193.08,163.78], [-182.36,165.08+edge*1.43,1.81]);
      sight('Indivar board', [76.77,633.31], [75.34+edge,647.74+.33*edge,1.54]);
    }
    sight('Indivar portico',[76.77,633.31],[72.34,643.38],.55);
    sight('Civil',[-78,142],[-66,145],.65);
    sight('Staff quarters',[326,-96],[329.25,-103.31],.65);
    sight('Sports Complex shoulder',[-120.53,-261.53,1.18],[-114.5,-259.2],.6);
  });
  // Probe the junction itself, in addition to any bypasses a router finds.
  for(let i=0;i<=80;i++){
    const f=i/80;
    for(const dx of [-.45,0,.45])assert.ok(guide.clearAt(133-f+dx,-64.653+7.053*f));
  }
  await t.test('The sports path bends around the last stone pot by the badminton fence',()=>{
    const start=[-104.38,-284.313],end=[-98.775,-284.324];
    assert.equal(guide.clearAt(-102.29,-284.457),false);
    const {line}=guide.way(...start,{x:end[0],z:end[1]});
    assert.deepEqual(line[0],start);
    assert.deepEqual(line.at(-1),end);
    assert.ok(line.length>2);
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i];
      const steps=Math.ceil(Math.hypot(u-x,v-z)*10);
      for(let j=0;j<=steps;j++)assert.ok(guide.clearAt(x+(u-x)*j/steps,z+(v-z)*j/steps));
    }
  });
  const stops=[...places.list,...entries.map(e=>({id:e.label,arrive:e.arrival}))];
  let checked=0;
  for(const p of stops){
    const {line}=guide.way(from.x,from.z,p);
    assert.ok(Math.hypot(line.at(-1)[0]-p.arrive.x,line.at(-1)[1]-p.arrive.z)<.01,p.id);
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],count=Math.ceil(4*Math.hypot(u-x,v-z));
      for(let j=0;j<count;j++){
        const a=x+(u-x)*j/count,b=z+(v-z)*j/count;
        if(!guide.clearAt(a,b))assert.fail(p.id+' at '+[a,b]);
        checked++;
      }
    }
  }
  for(const [a,b,limit] of [['main-gate','atm',10],['football-ground','swimming-pool',145]]){
    const {x,z}=place(a).arrive;
    const {metres,line}=guide.way(x,z,place(b));
    assert.ok(metres>0&&metres<limit,a+' to '+b+' '+metres);
    assert.equal(line.at(-1)[0],place(b).arrive.x);
  }
  // Advance the HUD along a path that bends around the building. The
  // preview's copy must stay intact while the live route shortens.
  const target=place('kho-kho');
  const preview=guide.way(from.x,from.z,target);
  guide.to(target);
  for(const [x,z] of preview.line){
    player.x=x;player.z=z;guide.update(.1);
    assert.ok(Number.isFinite(guide.heading)&&Number.isFinite(guide.left));
  }
  assert.equal(guide.reached,target);
  assert.deepEqual(guide.way(from.x,from.z,target).line,preview.line);
  t.diagnostic(stops.length+' arrivals, '+checked+' quarter-metre probes');
  if(process.env.ROUTE_PAIRS){
    let count=0;
    for(const a of places.list)for(const b of places.list){
      if(a===b)continue;
      const {line}=guide.way(a.arrive.x,a.arrive.z,b);
      assert.ok(Math.hypot(line.at(-1)[0]-b.arrive.x,line.at(-1)[1]-b.arrive.z)<.01,a.id+' to '+b.id);
      count++;
    }
    t.diagnostic(count+' directed trips');
  }
});
