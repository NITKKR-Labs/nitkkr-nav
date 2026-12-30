import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import data from '../src/campus/data/places.json' with {type:'json'};
import {PORTALS} from '../src/experience/portals.js';
import {ART} from '../src/experience/art.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url));
const byId=new Map(data.places.map(p=>[p.id,p]));
test('each stop has a unique label and a playable arrival',()=>{
  assert.equal(data.places.length,98);
  assert.equal(byId.size,data.places.length);
  for(const p of data.places){
    assert.ok(p.name&&p.id&&p.arrive);
    for(const k of ['x','z','face'])assert.ok(Number.isFinite(p.arrive[k]),p.id+' '+k);
  }
  for(let i=1;i<=15;i++)assert.ok(byId.has(i<=11?'h'+i:'gh'+(i-11)));
  for(const id of ['lake','fountain-bridge','oat','sharma-food-spot','food-point','football-ground'])assert.ok(byId.has(id));
});
test('the carousel, gallery and notices point to bundled files',()=>{
  for(const {id} of PORTALS)for(const t of ['','-sm']){
    assert.ok(byId.has(id));
    const data=read('public/art/'+id+t+'.webp');
    assert.equal(data.subarray(8,12).toString(),'WEBP');
  }
  for(const {id} of ART)assert.ok(read('public/art/style-'+id+'.webp').length>1000);
  for(const [,path] of read('public/CREDITS.md').toString().matchAll(/\]\(\.\/([^)]+)\)/g))
    assert.ok(read('public/'+path).length>300);
});
