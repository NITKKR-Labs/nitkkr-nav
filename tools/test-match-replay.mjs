import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createFours} from '../src/activities/fours.js';
import {matchReplay} from '../src/activities/match-replay.js';
import {replayLens} from '../src/activities/replay-lens.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';

function run(seed=1,duration=90){
  const review=matchReplay();
  const events=[],games=createFours({seed,duration,onEvent:e=>{review.event(e);events.push(e);}});
  const blue={hair:2},amber={hair:7};
  const outfits=Array.from({length:8},(_,i)=>i<4?blue:amber);
  const snapshot=()=>{
    const s=games.state;
    review.record(s,outfits);
    return s;
  };
  snapshot();
  for(let i=0;i<duration*60;i++){
    if(i===duration*30)outfits[3]=amber;
    games.advance(1/60);
    const s=snapshot();
    if(i%60===23){
      const f=review.sample(s.time);
      assert.ok(Math.abs(f.time-s.time)<.022);
    }
  }
  review.finish(1);
  return {review,events,games,blue,amber};
}
const {review,events,games,blue,amber}=run();

test('A real full-time recording is bounded, preserves all goals and never moves the live simulation',()=>{
  assert.equal(review.ready,true);
  assert.equal(review.active,false);
  assert.ok(review.bufferBytes<1.3e6);
  assert.ok(review.frames>2650&&review.frames<2800);
  assert.equal(review.chapters.filter(c=>c.type==='goal').length,events.filter(e=>e.type==='goal').length);
  assert.deepEqual(review.sample(review.last).score,games.state.score);
  const saved=JSON.stringify(games.state);
  review.command('open');
  review.seek(12);
  assert.equal(review.outfits[3],blue);
  review.seek(79);
  assert.equal(review.outfits[3],amber);
  review.seek(23.011);
  const p=review.update(.05);
  assert.equal(review.playing,false);
  review.command('back');review.command('ahead');
  const q=review.update(.01);
  assert.ok(Math.hypot(p.ball.x-q.ball.x,p.ball.z-q.ball.z)<.00001);
  review.command('play');
  review.update(.5);
  assert.ok(Math.abs(review.time-p.time-.25)<.00001);
  review.command('next');
  const moment=review.moment;
  review.command('previous');review.command('next');
  assert.equal(review.moment,moment);
  const cue=[];
  for(let n=0;n<240;n++)review.update(.05,e=>cue.push(e));
  assert.equal(review.playing,false);
  assert.ok(cue.some(e=>Math.abs(e.time-moment.time)<1e-4));
  assert.equal(new Set(cue).size,cue.length);
  review.command('close');
  assert.equal(review.active,false);
  assert.equal(JSON.stringify(games.state),saved);
});

test('A short or stale room stream cannot invent earlier highlights or play unavailable moments',()=>{
  const r=matchReplay(),s=games.state;
  r.event({type:'goal',time:13,team:1});
  r.record({...s,time:82,phase:'play'});
  assert.equal(r.finish(3),false);
  assert.equal(r.command('open'),false);
  r.record({...s,time:11});
  r.record({...s,time:82,phase:'play'});
  assert.equal(r.frames,1);
  r.record({...s,time:90});
  assert.equal(r.finish(3),true);
  assert.equal(r.moment.type,'final');
  r.command('open');r.seek(-5);
  assert.equal(r.time,82);
  r.seek(NaN);assert.equal(r.time,82);
  r.seek(105);assert.equal(r.time,90);
  r.command('play');assert.equal(r.time,82);
});

test('Camera cuts and scrubs frame the ball on a phone, including on the goal line',()=>{
  const point=new Vector3(),pitch=COURTS.football;
  const camera=new PerspectiveCamera(60,1.78,.12,40000);
  const bounds={},issues=[];
  review.command('open');
  for(let n=0;n<3;n++){
    const tactical=review.camera==='Tactics';
    for(const aspect of [16/9,390/844,844/390,320/900]){
      camera.aspect=aspect;
      const key=review.camera+' '+aspect.toFixed(2);
      const extent=bounds[key]=[0,0,0];
      for(let i=0;i<=1800;i++){
        review.seek(i/20);
        const frame=review.update(0);
        replayLens(camera,review,frame);
        for(const obj of tactical?[frame.ball,...frame.players]:[frame.ball]){
          const world=fieldPoint(pitch,obj.x,obj.z);
          const {x,y,z}=point.set(world.x,pitch.surfaceY+(obj.y??1),world.z).project(camera);
          extent[0]=Math.max(extent[0],Math.abs(x));extent[1]=Math.min(extent[1],y);extent[2]=Math.max(extent[2],y);
          if(!(Math.abs(x)<.96&&y>-.76&&y<.9&&z<1&&z>0)&&issues.length<8)issues.push({key,t:review.time,x,y,z});
        }
      }
    }
    review.command('angle');
  }
  if(process.env.REPLAY_PROBE)console.log(JSON.stringify(bounds));
  review.command('close');
  assert.deepEqual(issues,[]);
});
