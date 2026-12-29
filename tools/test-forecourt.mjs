import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { aeLocal, aeWorld } from '../src/campus/architecture/ae-layout.js';
import { senateBasin, senateOutline, senateWater } from '../src/campus/architecture/senate-layout.js';
import { nearSenateWater } from '../src/campus/architecture/wading.js';
import { contactSites } from '../src/nature/water-contact.js';
import { storeArchitecture } from '../src/campus/mesh-storage.js';
import survey from '../src/campus/data/campus.json' with {type:'json'};
import overrides from '../src/campus/data/overrides.json' with {type:'json'};
import props from '../src/campus/data/things.json' with {type:'json'};

// Build the real B1 mesh without browser-only textures.
const hooks=registerHooks({load(url,context,next){
  const source=body=>({format:'module',shortCircuit:true,source:body});
  if(url.endsWith('/campus/world.js'))return source("export const glsl=()=>'vec3(1.)',COLOUR={};");
  if(url.endsWith('/things/signs.js'))return source('export const signShape=()=>10,signUv=()=>[0,0,1,1],signSheet=()=>null;');
  if(url.endsWith('.json'))return source('export default '+readFileSync(new URL(url),'utf8'));
  return next(url,context);
}});
const {brick}=await import('../src/campus/buildings/brick.js');
const {flagBase}=await import('../src/campus/architecture/forecourt.js');
const {flagLoop}=await import('../src/campus/buildings/flag-lawn.js');
const {senate,senateAnnex}=await import('../src/campus/buildings/senate.js');
hooks.deregister();
const block=survey.buildings.find(b=>b.label==='B1');
const entry={...block,...overrides[block.id]};

test('Senate Hall water contacts follow the round bowl and its two square ends',()=>{
  const basins=survey.water.map(senateWater);
  const index=basins.findIndex(b=>b.id==='traced/pond1');
  for(let i=0;i<basins.length;i++)if(i!==index)assert.equal(basins[i],survey.water[i]);
  const basin=basins[index];
  const pond=contactSites([basin]).sites.at(-1);
  const {u,v,radius,neck,end,jetRadius}=senateBasin;
  const wet=(x,z)=>pond.contains(...aeWorld(u+x,v+z));
  assert.deepEqual(basin.centroid,aeWorld(u,v));
  assert.ok(basin.area_m2>25&&basin.area_m2<30);
  // The lake exclusion uses metre cells. A corner may still be dry
  // ground even when the cell centre lies in the ornamental pond.
  const [cx,cz]=basin.centroid.map(Math.floor);
  for(let x=cx-6;x<=cx+6;x++)for(let z=cz-6;z<=cz+6;z++){
    if(!pond.contains(x+.5,z+.5))continue;
    for(const i of [0,1])for(const j of [0,1])assert.ok(nearSenateWater(x+i,z+j));
  }
  for(const sign of [-1,1]){
    assert.ok(wet(0,sign*(end-.15)));
    assert.ok(!wet(neck+.2,sign*(end-.15)));
    assert.ok(!wet(sign*(radius+.1),0));
  }
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    assert.ok(wet(jetRadius*Math.sin(a),jetRadius*Math.cos(a)));
  }
});

test('The Senate rim supports a jump without a collision surface over the water',()=>{
  const {u,v,neck,end,radius}=senateBasin;
  const annex={...survey.buildings.find(b=>b.label==='A64'),...overrides['traced/A64']};
  const {solids}=senateAnnex({liteMaps:true,uniforms:{}},annex).userData;
  function support(a,b){
    const [x,z]=aeWorld(a,b);
    let floor=0;
    for(const s of solids){
      const dx=x-s.x,dz=z-s.z;
      const c=Math.cos(s.turn||0),t=Math.sin(s.turn||0);
      const along=dx*c-dz*t;
      if(s.radius?Math.hypot(dx,dz)>=s.radius:
        Math.abs(along)>=s.wide/2||Math.abs(dx*t+dz*c)>=s.deep/2)continue;
      const top=s.lowEnd===undefined?s.high:s.high+(s.lowEnd-s.high)*(.5+along/s.wide);
      floor=Math.max(floor,top);
    }
    return floor;
  }
  for(const [x,z] of senateOutline(.14)){
    const h=support(x,z);
    assert.ok(h>.55&&h<.79,'continuous, jumpable stone coping');
  }
  for(let j=0;j<48;j++){
    const angle=j*Math.PI/24;
    for(const r of [.65,1.4,radius-.21])assert.equal(support(u+r*Math.cos(angle),v+r*Math.sin(angle)),0);
  }
  for(const s of [-1,1]){
    for(const d of [radius+.1,end-.28])assert.equal(support(u+neck*.59,v+s*d),0);
    const lip=support(u,v+s*(end-.27));
    assert.ok(lip>.18&&lip<.25,'grille');
    const toe=support(u,v+s*(end-.74));
    assert.ok(toe>.03&&toe<.12,'bevel below the first step');
  }
  assert.ok(support(u,v)>.2,'intake');
});

test('The covered entrance is outside the walls and opens the Senate seminar room',()=>{
  const field={liteMaps:true,uniforms:{}};
  const [door]=senate(field).userData.entrances;
  assert.equal(door.destination,'senate-hall');
  assert.equal(door.space,'seminar');
  const annex={...survey.buildings.find(b=>b.label==='A64'),...overrides['traced/A64']};
  const wall=Math.min(...annex.footprint.map(p=>aeLocal(...p)[0]));
  const [u,v]=aeLocal(door.x,door.z);
  assert.ok(wall>u+1&&u>130);
  const {solids}=senateAnnex(field,annex).userData;
  for(const p of solids.filter(s=>s.radius&&s.high>=.5)){
    const [x,z]=aeLocal(p.x,p.z);
    if(x>129&&x<wall)assert.ok(Math.abs(v-z)>p.radius+1.1);
  }
});

test('Flag footing matches the mast and the round steps remain walkable',()=>{
  const marker=props.things.find(t=>t.kind==='plinth'&&t.mast);
  assert.deepEqual([marker.x,marker.z],entry.grounds.mast.at);
  const {solids}=flagBase({liteMaps:true,uniforms:{}},marker).userData;
  const steps=solids.filter(s=>s.post&&s.post[3]<.5);
  assert.deepEqual(steps.map(s=>s.post[2]),marker.steps);
  const upright=solids.filter(s=>s.post&&s.post[3]>=.5);
  assert.equal(upright.length,1,'the two lamp arms do not block the steps');
  assert.deepEqual(upright[0].post.slice(0,2),[0,0]);
  const [x,z,,depth]=solids.find(s=>s.box).box;
  assert.ok(Math.hypot(x,z)-depth*.5>=marker.steps[0],'plaque clear of steps');
});

test('Cars occupy individual parking bays and leave the drive and portico open',()=>{
  const places=new Set();
  for(const car of props.things.filter(t=>t.kind==='car')){
    const [x,z]=aeLocal(car.x,car.z);
    if(x<16.6||x>121.1||z< -18.4||z>5)continue;
    const front=z< -5.6;
    const bay=(x-(front?71.4:69.6))/3-.5;
    const slot=Math.round(bay);
    assert.ok(slot>=0&&slot<13&&Math.abs(bay-slot)<.1,'car clear of canopy posts');
    assert.ok(Math.abs(z-(front?-11.2:.33))<.37,'car inside roof line');
    assert.ok(Math.abs(Math.sin((car.turn-8.8)*Math.PI/180))<.08,'car along bay');
    const key=front+'/'+slot;
    assert.equal(places.has(key),false);
    places.add(key);
  }
  assert.ok(places.size>=2&&places.size<26);
});

test('Both teaching elevations survive mesh packing, with open access to the entrance and parking',()=>{
  const counts=[];
  for(const liteMaps of [false,true]){
    const model=brick({liteMaps,uniforms:{}},entry);
    const {solids,entrances,elevated,seats}=model.userData;
    assert.equal(entrances.filter(e=>e.space==='lobby').length,2);
    assert.ok(elevated.solids.length&&seats.length);
    const stands=solids.filter(p=>p.radius&&p.high===2.17).map(p=>aeLocal(p.x,p.z));
    assert.equal(stands.length,2*2*14);
    const near=stands.filter(([,z])=>z< -5.6),far=stands.filter(([,z])=>z> -5.6);
    assert.ok(Math.min(...far.map(p=>p[1]))-Math.max(...near.map(p=>p[1]))>6.4);
    let count=0;
    for(const name of ['Main building elevation','Electrical courtyard']){
      const mesh=model.getObjectByName(name);
      const {aStyle,aRun}=mesh.geometry.attributes;
      const bays=new Set();
      for(let i=0;i<aRun.count;i++)if(aRun.getZ(i)===0)bays.add(aStyle.getX(i));
      if(name==='Main building elevation')assert.equal(bays.size,30);
      count+=mesh.geometry.index.count/3;
      storeArchitecture(mesh);
      for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    }
    counts.push(count);
  }
  assert.ok(counts[1]<counts[0],'reduced detail omits secondary fittings');
});

test('The palm avenue joins the surveyed road and the flag loop has no blocked segments',()=>{
  const id='way/258374915#0';
  const mapped=survey.roads.find(road=>road.id===id).centre_line;
  const {width_m:width,centre_line:route}=overrides[id];
  assert.ok(width>=6.4);
  assert.deepEqual(route[0],mapped[0]);
  assert.deepEqual(route.at(-1),mapped.at(-1));
  const model=brick({liteMaps:true,uniforms:{}},entry);
  const {solids}=model.userData;
  function blocked(u,v){
    const [x,z]=aeWorld(u,v);
    return solids.some(s=>{
      if(s.high<.5)return false;
      const dx=x-s.x,dz=z-s.z;
      if(s.radius)return Math.hypot(dx,dz)<s.radius+.37;
      const a=Math.cos(s.turn),b=Math.sin(s.turn);
      return Math.abs(dx*a-dz*b)<s.wide/2+.37&&Math.abs(dx*b+dz*a)<s.deep/2+.37;
    });
  }
  function pass(from,to){
    const [x,z]=from,du=to[0]-x,dv=to[1]-z;
    const n=Math.ceil(Math.hypot(du,dv)*3);
    for(let j=0;j<=n;j++){
      const u=x+j*du/n,v=z+j*dv/n;
      assert.equal(blocked(u,v),false,'obstacle at '+u.toFixed(2)+', '+v.toFixed(2));
    }
  }
  for(const v of [-20.44,-18.07,-15.7])pass([-53,v],[101,v]);
  for(const u of [48.7,49.4,50.1])pass([u,-41.8],[u,-15.52]);
  pass([107.39,-45.16],[119.5,-45.16]);
  flagLoop.forEach((p,i)=>pass(p,flagLoop[(i+1)%flagLoop.length]));
});
