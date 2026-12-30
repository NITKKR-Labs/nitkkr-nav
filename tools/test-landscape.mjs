import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LinearMipmapLinearFilter,RepeatWrapping} from 'three';
import {cores,growHedge} from '../src/nature/hedge-shoots.js';
import {waterDetail,bankDistances} from '../src/nature/water-detail.js';
import {markTreeBases} from '../src/campus/verges.js';
import {reviewPosition} from '../src/experience/view-note.js';

test('Local landscape links use fixed outdoor arrivals and preserve ordinary visits',()=>{
  const {places}=JSON.parse(readFileSync(new URL('../src/campus/data/places.json',import.meta.url),'utf8'));
  for(const [id,angle] of [['golden-jubilee','hedge'],['senate-hall','grove'],
    ['senate-hall','brush'],['fountain-bridge','shrub'],['main-building','pots'],
    ['lake','shore'],['lake','sunset'],['swimming-pool','lanes'],['fountain-bridge','tiles']]){
    const destination=places.find(p=>p.id===id);
    assert.ok(destination.arrive);
    const original=structuredClone(destination.arrive);
    const params=new URLSearchParams({survey:'1',angle});
    const spot=reviewPosition('localhost',params,destination);
    assert.notDeepEqual(spot.arrive,original);
    for(const k of ['x','z','face','lookUp'])assert.ok(Number.isFinite(spot.arrive[k]));
    assert.deepEqual(destination.arrive,original);
    assert.equal(reviewPosition('example.org',params,destination),destination);
    params.delete('survey');
    assert.equal(reviewPosition('localhost',params,destination),destination);
    params.set('survey','1');
    params.set('inside','1');
    assert.equal(reviewPosition('localhost',params,destination),destination);
  }
});

test('Hedge sections are seeded and stay within the existing card buffer on both profiles',()=>{
  const core=cores[1];
  for(const small of [false,true]){
    for(const end of [.023,.39,.677,1]){
      const run={x:12,z:-41,dx:.6,dz:.8,end,low:true,seed:2131,along:27};
      const count=5*Math.ceil(end/(small ? .354 : .223));
      const source=new Float32Array(16*(count+1)).fill(NaN);
      const other=source.slice();
      assert.equal(growHedge(source,1,run,core,small),count+1);
      assert.equal(growHedge(other,1,run,core,small),count+1);
      assert.deepEqual(source,other);
      assert.ok(source.subarray(0,16).every(Number.isNaN));
      assert.ok(source.subarray(16).every(Number.isFinite));
      for(let i=16;i<source.length;i+=16){
        const x=source[i]-run.x,z=source[i+2]-run.z;
        const t=x*run.dx+z*run.dz;
        assert.ok(t>=0&&t<=end,'root past a hedge end');
        assert.ok(Math.abs(x*run.dz-z*run.dx)<.45,'root outside planted width');
        assert.equal(source[i+7],5);
      }
      const tail=new Float32Array(16*3+11).fill(-7);
      assert.equal(growHedge(tail,1,run,core,small),3);
      assert.ok(tail.subarray(48).every(v=>v===-7));
      assert.ok(count*2<=(small?30:50));
    }
  }
});

test('Even the tallest whorls grow from inside the core at both ends of the run',()=>{
  const buffer=new Float32Array(25*16);
  for(const core of cores)for(const small of [false,true])for(let seed=1;seed<=80;seed++){
    const end=[.011,.194,.437,.583,1][seed%5];
    const dx=Math.cos(seed),dz=Math.sin(seed);
    const run={x:21,z:-17,dx,dz,end,low:core===cores[1],seed,
      along:seed%2?seed*.73:0,last:seed%3===0};
    const count=growHedge(buffer,0,run,core,small);
    for(let k=0;k<count;k++){
      // The margin of the texture is transparent. Test the first bud
      // at v=.12 across the sloped shoulder, in hedge coordinates.
      const i=k*16,x=buffer[i]-.38*buffer[i+8]-run.x;
      const y=buffer[i+1]-.38*buffer[i+9];
      const z=buffer[i+2]-.38*buffer[i+10]-run.z;
      const side=core.width*.5-.7*Math.max(0,y-core.height+.2);
      const along=x*dx+z*dz;
      assert.ok(y>0&&y<core.height);
      assert.ok(along>=-1e-5&&along<=end+1e-5);
      assert.ok(Math.abs(dz*x-dx*z)<=side);
    }
  }
});

test('Worn tree bases only reduce growth and leave paths and soil masks untouched',()=>{
  const width=12,height=8,origin={x:-6,y:-3};
  const data=Uint8Array.from({length:width*height*4},(_,i)=>i%4===1?224:i%217);
  const image={data,width,height};
  const trees=[[.5,.5,.49],[-5.9,-2.9,.28],[4,4,.1],[400,400,.46]];
  const radius=t=>t[2];
  const previous=data.slice();
  markTreeBases(image,origin,trees,radius);
  const g=(x,y)=>data[4*(x+y*width)+1];
  assert.equal(g(6,3),0);
  assert.ok(g(7,3)>0&&g(7,3)<224);
  assert.equal(g(8,3),224);
  assert.ok(g(0,0)<224);
  assert.equal(g(11,0),224);
  for(let i=0;i<data.length;i++){
    if(i%4===1)assert.ok(data[i]<=previous[i]);
    else assert.equal(data[i],previous[i]);
  }
  const first=data.slice();
  markTreeBases(image,origin,trees.reverse(),radius);
  assert.deepEqual(data,first);
});

test('The four lake depths agree on both triangles and vanish at their own shoreline',()=>{
  const campus=JSON.parse(readFileSync(new URL('../src/campus/data/campus.json',import.meta.url),'utf8'));
  const {polygon}=campus.water.find(w=>w.id==='way/258375013');
  assert.equal(polygon.length,4);
  const d=polygon.map(p=>bankDistances(p,polygon));
  for(let i=0;i<4;i++){
    assert.ok(Math.abs(d[i][i])<1e-6);
    assert.ok(Math.abs(d[i][(i+3)%4])<1e-6);
    assert.ok(d[i][(i+1)%4]>50);
    const j=(i+2)%4;
    const withSlope=polygon[i].map((x,k)=>.36*x+.64*polygon[j][k]);
    const expected=bankDistances(withSlope,polygon);
    for(let edge=0;edge<4;edge++){
      assert.ok(Math.abs(expected[edge]-(.36*d[i][edge]+.64*d[j][edge]))<1e-5);
    }
  }
});

test('A small repeating texture carries both stones and moving light with consistent coverage',()=>{
  let last;
  for(const small of [true,false]){
    const tile=waterDetail(small);
    const {width,height,data}=tile.image;
    assert.equal(width,height);
    assert.equal(data.byteLength,small?65536:262144);
    assert.equal(tile.wrapS,RepeatWrapping);
    assert.equal(tile.wrapT,RepeatWrapping);
    assert.equal(tile.minFilter,LinearMipmapLinearFilter);
    assert.ok(tile.generateMipmaps);
    const sums=[0,0,0,0];
    for(let i=0;i<data.length;i++)sums[i%4]+=data[i];
    const means=sums.map(n=>n/(width*height));
    assert.ok(means[0]>12&&means[0]<40&&means[1]<means[0]);
    assert.ok(means[2]>90&&means[2]<186);
    if(last)means.forEach((x,i)=>assert.ok(Math.abs(x-last[i])<2));
    last=means;
    if(small)assert.deepEqual(data,waterDetail(small).image.data);
    tile.dispose();
  }
});
