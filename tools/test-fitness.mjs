import test from 'node:test';
import assert from 'node:assert/strict';
import {createLaps,createFreeSwim,createCircuit,exercises,createPaceRun} from '../src/activities/fitness-model.js';
import {COURTS,fieldPoint,courtPoint} from '../src/campus/architecture/sports-layout.js';

test('clock starts on the first push, then stops, turns and finishes in the same lane',()=>{
  const times=[];
  for(const rate of [24,30,60,90,120,165]){
    const game=createLaps({lane:-1.25}),s=game.state;
    game.advance(30);assert.equal(s.distance,0);assert.equal(s.elapsed,0);
    game.press();let wasTurning=false;
    for(let frame=0;frame<rate*90&&!s.complete;frame++){
      game.advance(1/rate);
      const p=game.pose(),q=fieldPoint(COURTS.swimming,p.x,p.z);
      const back=courtPoint(COURTS.swimming,q.x,q.z);
      assert(Math.abs(back.x+1.25)<1e-6&&Math.abs(back.z)<24);
      if(s.turn>0){wasTurning=true;assert.equal(s.distance,50);}
    }
    assert(wasTurning);assert.equal(s.lap,2);assert.equal(s.distance,100);
    assert.equal(game.pose().kind,'tread');
    const t=s.elapsed;game.advance(12);assert.equal(s.elapsed,t);times.push(t);
  }
  assert(Math.max(...times)-Math.min(...times)<.75);
});

test('precisely timed strokes outperform automatic cruise and input spam',()=>{
  const times=[.594,.093,.77].map(cadence=>{
    const g=createLaps();
    for(let i=0;i<2500&&!g.state.complete;i++){g.press();g.release();g.advance(cadence);}
    assert(g.state.complete);
    return g.state.elapsed;
  });
  assert(times[0]<times[1]&&times[0]<times[2]&&times[0]<66);
});

test('wall contact adds no distance and free swimmers can turn back',()=>{
  const swim=createFreeSwim(),s=swim.state;
  const go=(a,n)=>{for(let i=0;i<n;i++)swim.advance(1/30,a,{x:0,y:1});};
  go(0,700);const dist=s.distance;
  go(0,120);assert.equal(s.distance,dist);assert.equal(s.kind,'tread');
  go(Math.PI,130);assert(s.z>-22&&s.kind==='freestyle');
  go(Math.PI/2,470);assert(Math.abs(s.x+(COURTS.swimming.width/2-1.051))<1.e-6);
});

test('twelve reps reject taps, count once and award a controlled hold',()=>{
  const g=createCircuit(),s=g.state;
  g.press();g.advance(.02);g.release();g.advance(.5);assert.equal(s.index,0);
  for(let i=0;i<12;i++){
    assert.equal(s.stage,Math.floor(i/4));
    assert(g.press());assert(!g.press());
    g.advance(.91*exercises[s.kind].seconds);g.release();
    assert(!g.release());assert(!g.press());g.advance(.8);g.advance(.7);
  }
  assert(s.complete&&!g.press());
  assert.equal(s.index,12);assert.equal(s.perfect,12);assert.equal(s.score,1485);
});

test('pace score and belt distance agree across frame rates',()=>{
  for(const hz of [24,60,90,120]){
    const run=createPaceRun(),s=run.state;
    run.advance(20);assert.equal(s.time,0);run.press();
    const targets=new Set();
    for(let i=0;i<62*hz;i++){
      if(s.pace<s.target-.4)run.press();
      if(s.pace>s.target+.4)run.release();
      run.advance(1/hz);targets.add(s.target);
    }
    assert(s.complete);assert.equal(s.time,60);assert.equal(s.stage,4);
    assert.equal(targets.size,5);assert(s.points>1000&&s.points<=1200);
    assert(s.distance>147&&s.distance<170);assert(!run.press());
  }
})
