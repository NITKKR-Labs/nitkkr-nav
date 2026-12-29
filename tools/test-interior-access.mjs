import assert from 'node:assert/strict';
import {test} from 'node:test';
import campus from '../src/campus/data/campus.json' with {type:'json'};
import overrides from '../src/campus/data/overrides.json' with {type:'json'};
import points from '../src/campus/data/places.json' with {type:'json'};
import {RESIDENCES,residenceDetail} from '../src/campus/residences.js';
import {createDirectory,focusOf,USES} from '../src/indoors/directory.js';
import {aeWorld,inForecourtParking,parkingRows} from '../src/campus/architecture/ae-layout.js';

const buildings=campus.buildings.map(b=>residenceDetail({...b,...(overrides[b.id]??overrides[b.label])}));
const places={list:points.places};
const directory=createDirectory({buildings,places,canStand:()=>true});

test('No inferred rooms at gates, parking, service buildings, unmarked blocks or staff housing',()=>{
  const {entries,structures,byLabel,find}=directory;
  assert.ok(structures.length>entries.length);
  for(const label of ['A58','A56','A45','B19','B89','A44']){
    const structure=structures.find(s=>s.label===label);
    assert.ok(structure,label);
    assert.deepEqual(structure.spaces,[],label);
  }
  for(const e of structures){
    const b=e.building;
    if(!e.places.length||b.kind==='shed'||b.kind==='roofed'||b.group?.startsWith('staff'))
      assert.equal(e.spaces.length,0,e.label);
    if(e.spaces.length)continue;
    assert.equal(byLabel.has(e.label),false,e.label);
    assert.equal(find(e.label),undefined,e.label);
    assert.equal(entries.includes(e),false,e.label);
  }
  for(const id of ['main-gate','kuk-gate','substation','oat','open-badminton','atm'])assert.equal(find(id),undefined,id);
});

test('Hostel wings and all explicitly assigned rooms are reachable by building or pin',()=>{
  const {entries,find}=directory;
  for(const e of entries){
    assert.ok(e.spaces.length&&e.spaces.every(s=>USES[s]),e.label);
    assert.equal(find(e.label),e);
  }
  for(const id of Object.keys(RESIDENCES)){
    const e=find(id);
    assert.equal(e.profile,RESIDENCES[id],id);
    assert.ok(e.spaces.includes('wing'),id);
  }
  for(const p of places.list){
    const space=focusOf(p);
    if(space)assert.ok(find(p.id)?.spaces.includes(space),p.id);
  }
  for(const [name,space] of [['library','library'],['sports-complex','gym'],['health-centre','clinic'],['guest-house','lodge'],['main-building','lobby']]){
    assert.ok(find(name).spaces.includes(space),name);
  }
});

test('Each parking bay is outside the Main Building and department entry points',()=>{
  for(const row of parkingRows){
    for(let i=0;i<=row.bays;i++)for(const offset of [-row.half,0,row.half])
      assert.ok(inForecourtParking(...aeWorld(row.first+row.pitch*i,row.z+offset)));
  }
  for(const p of places.list)assert.equal(inForecourtParking(p.arrive.x,p.arrive.z),false,p.id);
});
