import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {viewNotesEnabled,viewNote} from '../src/experience/view-note.js';

function walk(){
  const camera=new PerspectiveCamera(56.75,16/9);
  camera.rotation.order='YXZ';
  camera.position.set(451.23456,1.585,-12.86);
  return {camera,locate:{on:false},privateMode:()=>false,indoor:{},
    activities:{getState:()=>({})},cycle:{state:{}},
    climate:{state:()=>({date:'2026-06-10',hour:17.76,art:{id:'anime'},weather:{id:'after'},
      strength:1,theme:{id:'native'},last:'omitted'})}};
}

test('View notes are opt-in and restricted to the local preview',()=>{
  for(const name of ['localhost','127.0.0.1','[::1]']){
    assert.equal(viewNotesEnabled(name,new URLSearchParams('survey=1')),true);
    assert.equal(viewNotesEnabled(name,new URLSearchParams()),false);
  }
  for(const name of ['localhost.test','preview.local','site.pages.dev']){
    assert.equal(viewNotesEnabled(name,new URLSearchParams('survey=1')),false);
  }
});

test('A pasted note restores the same perspective across north, stairs and close-ups',()=>{
  const r=walk(),c=r.camera,rad=Math.PI/180;
  for(const yaw of [-179,-90,-.0001,0,75,149,180]){
    c.rotation.set(rad*(yaw/3),rad*yaw,0);
    const {view,aspect}=JSON.parse(viewNote(r));
    assert.ok(view.turn>=0&&view.turn<360);
    const copy=new PerspectiveCamera(view.fov,aspect);
    copy.position.set(view.x,view.y,view.z);
    copy.rotation.set(view.pitch*rad,-view.turn*rad,0,'YXZ');
    assert.ok(copy.position.distanceTo(c.position)<.001);
    assert.ok(copy.quaternion.angleTo(c.quaternion)<.00002);
  }
});

test('Neither live nor retained GPS positions, user names or session data go into a note',()=>{
  const r=walk();
  r.indoor.current={entry:{id:'h5',name:'omitted'},space:'wing',level:1,section:{index:2},room:{num:211}};
  const text=viewNote(r);
  assert.doesNotMatch(text,/omitted/);
  assert.deepEqual(JSON.parse(text).inside,{entry:'h5',space:'wing',level:1,section:2,room:211});
  r.locate.on=true;
  assert.equal(viewNote(r),null);
  r.locate.on=false;r.privateMode=()=>true;
  assert.equal(viewNote(r),null);
});
