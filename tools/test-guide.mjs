import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {fieldNotes} from './field-notes.mjs';
import data from '../src/campus/data/places.json' with {type:'json'};
import evidence from '../src/campus/data/evidence.json' with {type:'json'};
import {PORTALS} from '../src/experience/portals.js';
import {ART} from '../src/experience/art.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url));
test('all stops have reviewed public notes and arrival links',()=>{
  const html=fieldNotes().transformIndexHtml(read('references.html').toString());
  assert.equal(data.places.length,98);
  assert.ok(data.places.some(p=>p.id==='fountain-bridge'));
  const stopIDs=data.places.map(p=>p.id).sort();
  assert.deepEqual(Object.keys(evidence).sort(),stopIDs);
  assert.deepEqual(Array.from(html.matchAll(/<article id="([^"]+)"/g),m=>m[1]).sort(),stopIDs);
  for(const id of stopIDs){
    assert.ok(html.includes('skip=1&amp;place='+id+'"')||html.includes('skip=1&amp;place='+id+'&amp;'));
    const e=evidence[id];
    assert.ok(e.note.length>15&&e.links.length>0);
    for(const l of e.links)assert.equal(new URL(l.url).protocol,'https:');
  }
  assert.doesNotMatch(html,/\/home\/|\/tmp\/|file:\/\/|<!--entries-->|<!--legend-->/);
});
test('hostels, OAT construction and food-point changes reach the public guide',()=>{
  for(let i=1;i<=15;i++)assert.ok(evidence[(i<=11?'h'+i:'gh'+(i-11))]);
  assert.match(evidence.oat.note,/construction/i);
  assert.match(evidence['food-point'].note,/closed|replacement|replaced/i);
  assert.match(evidence['sharma-food-spot'].note,/H1/i);
  assert.match(evidence['football-ground'].note,/6–8 pm/);
});
test('the carousel, gallery and notices point to bundled files',()=>{
  for(const {id} of PORTALS)for(const t of ['','-sm']){
    assert.ok(evidence[id]);
    const data=read('public/art/'+id+t+'.webp');
    assert.equal(data.subarray(8,12).toString(),'WEBP');
  }
  for(const {id} of ART)assert.ok(read('public/art/style-'+id+'.webp').length>1000);
  for(const [,path] of read('public/CREDITS.md').toString().matchAll(/\]\(\.\/([^)]+)\)/g))
    assert.ok(read((path==='references.html'?'':'public/')+path).length>300);
});
