import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {NoColorSpace, RepeatWrapping, Texture, TextureLoader} from 'three';
import props from '../src/campus/data/things.json' with {type:'json'};
import {roadMaps} from '../src/experience/materials.js';
import {storeArchitecture} from '../src/campus/mesh-storage.js';

test('Roads and facades follow the same roughness texture as it loads',async t=>{
  const requests=[];
  t.mock.method(TextureLoader.prototype,'loadAsync',async url=>{
    requests.push(url);
    return new Texture();
  });
  const radius=[];
  for(const liteMaps of [false,true]){
    requests.length=0;
    const field={liteMaps,uniforms:{tFacade:{value:new Texture()}},ground:{uniforms:{tDirt:{value:null}}}};
    const roads=roadMaps(field);
    const {tFacade,tRoughness,uMaterialRadius}=field.uniforms;
    const initial=tRoughness.value;
    await field.materialsReady;
    assert.equal(tRoughness,roads.tRoughness);
    assert.notEqual(tRoughness.value,initial);
    assert.equal(requests.filter(url=>url.endsWith('/rough.jpg')).length,1);
    assert.ok(requests.includes('./world/'+(liteMaps?'lite/':'')+'plaster.jpg'));
    for(const {value} of [tFacade,tRoughness]){
      assert.equal(value.colorSpace,NoColorSpace);
      assert.equal(value.wrapS,RepeatWrapping);
      assert.equal(value.wrapT,RepeatWrapping);
    }
    radius.push(uMaterialRadius.value);
  }
  assert.ok(radius[0]>radius[1]&&radius[1]>0);
});

// Build the actual geometry and run its GPU packing step without creating
// a canvas for the lettering atlas or loading the rest of the world.
const hooks=registerHooks({load(url,context,next){
  const source=code=>({format:'module',shortCircuit:true,source:code});
  if(url.endsWith('/campus/world.js'))return source("export const glsl=()=>'vec3(1.)',COLOUR={};");
  if(url.endsWith('/things/signs.js'))return source('export const signShape=()=>10,signUv=()=>[0,0,1,1],signSheet=()=>null;');
  if(url.endsWith('.json'))return source('export default '+readFileSync(new URL(url),'utf8'));
  return next(url,context);
}});
const {gate}=await import('../src/campus/things/gate.js');
const {pots}=await import('../src/campus/things/ground.js');
const {FINISH:F}=await import('../src/campus/things/paint.js');
const {kit}=await import('../src/campus/architecture/kit.js');
const {pottedFlowers,medianFlowers,gatePlanter}=await import('../src/campus/architecture/flower-beds.js');
const {shrub}=await import('../src/campus/architecture/shrubs.js');
hooks.deregister();

function inspect(root,median=false){
  const finishes=new Set();
  let draws=0,triangles=0,blooms=0,maxError=0;
  storeArchitecture(root).traverse(({geometry:g})=>{
    if(!g)return;
    const {position,normal,aMark}=g.attributes;
    draws++;
    triangles+=(g.index?.count??position.count)/3;
    assert.ok(position.array.every(Number.isFinite));
    if(!aMark)return;
    for(let i=0;i<aMark.count;i++){
      const length=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i));
      maxError=Math.max(maxError,Math.abs(1-length));
      const finish=aMark.getX(i);
      finishes.add(finish);
      if(finish!==F.leaf||aMark.getY(i)!==-2)continue;
      if(median){
        if(position.getZ(i)<11)continue;
        assert.ok(Math.abs(position.getX(i))<1,'Flowers reach the traffic lane');
      }
      blooms++;
    }
  });
  assert.ok(maxError<.001,'Surface normals must stay unit length after compression');
  assert.ok(blooms>0);
  return {finishes,draws,triangles};
}

test('The gate preserves bare alloy, painted metal, tiles and flowers in the existing batches',()=>{
  const [full,lite]=[false,true].map(liteMaps=>inspect(gate({liteMaps,uniforms:{}}),true));
  assert.notEqual(F.alloy,F.metal);
  for(const {finishes,draws} of [full,lite]){
    for(const id of [F.alloy,F.metal,F.tile,F.granite,F.glass,F.footpath])assert.ok(finishes.has(id));
    assert.ok(draws<=3);
  }
  assert.ok(lite.triangles<.8*full.triangles);
});

test('Forecourt pots keep blossoms in one batch with less geometry on low quality',()=>{
  const entry=props.things.find(p=>p.kind==='pots');
  const [full,lite]=[false,true].map(liteMaps=>inspect(pots({liteMaps,uniforms:{}},entry)));
  assert.equal(full.draws,1);
  assert.equal(lite.draws,1);
  assert.ok(lite.triangles<.8*full.triangles);
});

test('Pots and freestanding bushes have open, planted centres even on the small profile',()=>{
  for(const liteMaps of [false,true])for(const plant of ['road','porch','island','raised','shrub','crown']){
    const k=kit({liteMaps,uniforms:{}}),m=k.m;
    const instances=plant==='road'||plant==='porch'?12:1;
    for(let i=0;i<instances;i++)k.at(i*1.38,.153*i,i*.42,()=>{
      if(plant==='road')pottedFlowers(m,.25+i*.17,2.9,liteMaps);
      if(plant==='porch')k.pot(.7,.571,0,.263,i%2);
      if(plant==='island')medianFlowers(m,liteMaps);
      if(plant==='raised')gatePlanter(m,-1.05,2.5,1.05,6.7,liteMaps);
      if(plant==='shrub'||plant==='crown')
        shrub(m,0,0,plant==='shrub'?0:.5,.79,1.0665,[.068,.186,.039],0,84);
    });
    const root=storeArchitecture(k.build());
    const anchors=root.userData.plantRoots;
    assert.ok(anchors?.length>=instances);
    let blades=0,stems=0,flowers=0,soil=-Infinity,rim=-Infinity,tri=0;
    root.traverse(({geometry:g})=>{
      if(!g)return;
      tri+=g.index.count/3;
      const {position:p,aMark:m}=g.attributes;
      for(let i=0;i<p.count;i++){
        const finish=m.getX(i),value=m.getY(i);
        if(finish===F.plain&&value===-4.75)soil=Math.max(soil,p.getY(i));
        if(finish===F.plain&&value===-4.5)rim=Math.max(rim,p.getY(i));
        if(finish===F.timber)stems++;
        if(finish!==F.leaf)continue;
        assert.ok(value<0,plant+' has a sealed leaf surface');
        if(value===-2)flowers++;
        else if(value===-1.125)stems++;
        else blades++;
      }
    });
    assert.ok(blades>30*instances&&stems>0,plant);
    if(plant==='road'||plant==='porch'){
      assert.ok(rim>soil&&rim-soil<.041);
      assert.ok(anchors.every(a=>a.at(-1)==='pot'));
      assert.ok(tri<=instances*(plant==='porch'?116:liteMaps?170:373));
    }
    if(plant!=='shrub'&&plant!=='crown')assert.ok(flowers>0);
  }
});
