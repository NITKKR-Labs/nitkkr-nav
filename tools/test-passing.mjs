import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLesson,LESSON,eveningSession,bootOf} from '../src/activities/passing.js';

test('training follows campus time and waits out thunderstorms',()=>{
  for(const [hour,runs] of [[17.9999,false],[18,true],[19.9999,true],[20,false],[0,false],[27,false]]){
    assert.equal(eveningSession(hour,{id:'clear'}),runs);
    assert.equal(eveningSession(hour,{id:'storm'}),false);
    assert.equal(eveningSession(hour,{id:'snow'}),false);
  }
});

const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function simulate(fps,interactive,weight=0,wet=0){
  const events=[];
  const game=createLesson({interactive,wet,onEvent:e=>events.push(e)});
  const s=game.state;
  if(interactive){
    assert.equal(s.phase,'ready');
    assert.equal(game.release(),false);
    assert.equal(game.press(),true);
    assert.equal(game.release(),false);
  }
  let clean=0,max=0;
  while(s.time<(interactive?120:72)){
    if(s.phase==='weight')assert.ok(game.press());
    if(s.phase==='charge'&&s.power+.5/fps/1.31>=s.target+weight)assert.ok(game.release());
    const prior={...s.ball};
    const previous=s.players.map(p=>({...p}));
    game.advance(1/fps);
    assert.ok(Number.isFinite(s.ball.x+s.ball.y+s.ball.z));
    assert.ok(d(prior,s.ball)<12*Math.ceil(120/fps)/120);
    for(const p of s.players){
      assert.ok(Math.abs(p.x)<15&&p.z< -9&&p.z> -31);
      for(const q of s.players)if(q!==p)assert.ok(d(p,q)>1.75);
      if(p.workout)assert.ok(p.workout.phase>=0&&p.workout.phase<=1);
      max=Math.max(max,d(previous[p.id],p)*fps);
    }
    if(s.phase==='roll'&&s.ball.vx===0&&s.ball.vz===0){
      const p=s.players[s.owner];assert.equal(p.workout.kind,'instep');
      assert.ok(d(bootOf(p),s.ball)<.002);clean++;
    }
    if(s.phase==='trap'){
      const p=s.players[s.owner];assert.equal(p.workout.kind,'trap');
      assert.ok(d(bootOf(p),s.ball)<.002);clean++;
    }
    if(s.phase==='done')break;
  }
  if(interactive){
    assert.equal(s.phase,'done');
    assert.equal(s.round,LESSON.rounds);
    assert.equal(events.filter(e=>e.type==='feedback').length,LESSON.rounds);
    assert.ok(events.filter(e=>e.type==='kick').length>=LESSON.rounds*2);
  }
  assert.ok(clean>12);
  return {s,events,max};
}
test('captains demonstrate with the right foot and the ball stays on the grass',()=>{
  const {s,max,events}=simulate(120,false);
  assert.equal(new Set(events.filter(e=>e.type==='kick').map(e=>e.player)).size,4);
  assert.ok(s.shot>=18);assert.ok(max<7,'peak speed '+max);
});
test('players can complete all six passes on wet or dry turf at 12–165 Hz',()=>{
  for(const fps of [12,24,30,60,91,165])for(const wet of [0,1]){
    const {s}=simulate(fps,true,0,wet);
    assert.equal(s.score,18);
  }
});
test('short and overhit balls change the reception and award fewer points',()=>{
  for(const weight of [-.49,.49]){
    const {s}=simulate(30,true,weight);
    assert.ok(s.score<4);
  }
});

test('one captain coaches, one receiver calls and the learner never coaches',()=>{
  const lesson=createLesson({interactive:true});
  const s=lesson.state;
  assert.equal(s.players[0].workout.kind,'listen');
  lesson.press();
  const teachers=new Set();
  for(let i=0;i<s.total;i++){
    for(let n=0;n<1500&&s.phase!=='weight';n++){
      lesson.advance(1/60);
      assert.notEqual(s.players[0].workout?.kind,'coach');
    }
    assert.equal(s.phase,'weight');
    assert.equal(s.players[s.coach].workout.kind,'coach');
    assert.equal(s.players[s.caller].workout.kind,'beckon');
    assert.equal(s.players.filter(p=>p.workout?.kind==='coach').length,1);
    teachers.add(s.coach);
    lesson.press();
    lesson.advance(s.target*1.31);
    lesson.release();
  }
  assert.equal(teachers.size,2);
});

test('both ends of the displayed interval count, misses get feedback on the correct side',()=>{
  for(const sign of [-1,1])for(const delta of [-.001,.001]){
    const game=createLesson({interactive:true});
    game.press();
    const s=game.state;
    while(s.phase!=='weight'&&s.time<16)game.advance(1/120);
    assert.equal(s.phase,'weight');game.press();
    s.power=s.target+sign*(s.tolerance+delta);
    game.release();
    while(!s.round&&s.time<20)game.advance(1/120);
    assert.equal(s.round,1);assert.equal(s.clean,Number(delta<0));
    assert.equal(s.score,delta<0?2:1);
    if(delta>0)assert.match(s.feedback,sign>0?/firm/:/short/);
  }
});

