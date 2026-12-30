import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FieldState} from '../src/lib/state.js';
import {grassContact} from '../src/nature/grass-contact.js';

function turf(){
  const state=new FieldState({size:16,centre:[0,0],heightAt:()=>0,
    growthAt:()=>1,dryAt:()=>0,wetAt:()=>0,rolling:true,recover:.483});
  state.update(0);
  return state;
}

test('Lawn recovery is continuous, frame independent and eventually goes idle',()=>{
  const histories=[];
  for(const fps of [24,30,60,144]){
    const s=turf();
    s.bend(.0625,.0625,.44,0,1,.96);
    const trace=[];
    for(let t=0;t<6;t++){
      for(let i=0;i<fps/2;i++)s.update(1/fps);
      trace.push(s.stateAt(.0625,.0625).flat);
    }
    assert.ok(trace[0]>.29&&trace[0]<.75);
    assert.ok(trace[1]<.16);
    assert.equal(trace[5],0);
    assert.equal(s.springs.size,0);
    const version=s.tex.version;
    s.update(.06);
    assert.equal(s.tex.version,version);
    histories.push(trace);
  }
  for(const h of histories.slice(1))assert.deepEqual(h,histories[0]);
});

test('Wet grass stays down longer without changing the return of earlier dry footsteps',()=>{
  const s=turf();
  s.bend(-1,.0625,.44,0,1,.96);
  s.recover*=1.37;
  s.bend(1,.0625,.44,0,1,.96);
  s.recover=.483;
  s.update(.52);
  assert.ok(s.stateAt(1,.0625).flat>s.stateAt(-1,.0625).flat);
  for(let n=0;n<30;n++)s.update(.1);
  assert.equal(s.springs.size,0);
});

test('Fan pressure bends blades on opposing sides outwards and survives a rolling origin change',()=>{
  const s=turf();
  s.bend(2,0,.45,1,0,.95,1);
  const at=z=>4*(Math.floor((z-s.minZ)/s.cell)*s.N+Math.floor((2-s.minX)/s.cell));
  assert.ok(s.data[at(.08)+1]>128 && s.data[at(-.08)+1]<128);
  const before=s.stateAt(2,.08).flat;
  s.relocate(4,-4);
  assert.equal(s.stateAt(2,.08).flat,before);
  s.update(.54);
  assert.ok(s.stateAt(2,.08).flat<before);
  s.relocate(-200,250);
  assert.equal(s.springs.size,0);
  s.relocate(0,0);
  assert.equal(s.stateAt(2,.08).flat,0);
});

test('Shoes brush only planted strips, with equal stamp spacing at low and high FPS',()=>{
  for(const fps of [20,30,60,144]){
    const stamps=[];
    const brush=grassContact({growthAt:x=>x<2||x>=4?1:0,bend:(...p)=>stamps.push(p)});
    const p={z:2,y:0,onGround:true};
    for(let i=0;i<=fps;i++){
      p.x=i*6.72/fps;
      brush.advance(p,1/fps);
    }
    assert.deepEqual(stamps.map(s=>Math.round(s[0]*1000)),
      Array.from({length:60},(_,i)=>(i+1)*112).filter(x=>x<2000||x>=4000));
    const n=stamps.length;
    for(const [x,ground,enabled] of [[7,false,true],[9,true,true],[12,true,false],[12.4,true,true],[301,true,true]]){
      p.x=x;p.onGround=ground;brush.advance(p,1/fps,enabled);
    }
    assert.equal(stamps.length,n);
  }
});
