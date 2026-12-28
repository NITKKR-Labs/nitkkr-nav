import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene} from 'three';
import {keepUpsModel} from '../src/activities/keep-ups.js';
import {createActivities} from '../src/activities/index.js';
import {COURTS,courtPoint} from '../src/campus/architecture/sports-layout.js';
import {FOURS} from '../src/activities/fours.js';
import {LESSON} from '../src/activities/passing.js';

test('the free flick only scores on the next boot contact, even across a long frame',()=>{
  const contacts=[];
  const game=keepUpsModel(event=>contacts.push(event)),s=game.state;
  game.advance(12);assert.equal(s.time,0);
  const origin={...s.ball};
  assert(game.press());
  assert(!game.press());
  const t=s.duration;
  game.advance(.5*t);
  assert(Math.abs(s.ball.y-origin.y-9.81*t*t/8)<1e-9);
  game.advance((s.target-.5)*t);
  assert(game.press());assert(!game.press());
  assert.equal(s.score,0);
  game.advance(t-s.age);
  assert.equal(s.score,1);assert.equal(s.grade,'Clean touch');
  assert.deepEqual(s.ball,origin);
  assert.equal(s.foot,0);
  game.advance(s.target*s.duration);
  assert(game.press());
  game.advance(7);
  assert.equal(s.phase,'down');assert.equal(s.score,2);
  assert.deepEqual(contacts,['kick','kick','kick','ground']);
  assert.equal(s.ball.y,FOURS.radius);
  assert(s.ball.z>origin.z);
  const elapsed=s.time;
  game.advance(1);
  assert.equal(s.time,elapsed);
  assert(!game.press());
});

test('five levels tighten the window and vary pace without depending on frame rate',()=>{
  const elapsed=[];
  for(const hz of [24,30,60,120]){
    const game=keepUpsModel(),s=game.state;
    game.press();
    let width=s.tolerance,level=s.level;
    for(let goal=1;goal<=27;goal++){
      const target=s.target*s.duration;
      while(s.age+1/hz<target)game.advance(1/hz);
      game.advance(target-s.age);
      assert(game.press());
      while(s.queued)game.advance(1/hz);
      assert.equal(s.score,goal);
      assert.equal(s.level,Math.min(5,1+Math.floor(goal/5)));
      if(s.level>level){
        assert(s.tolerance<width);
        assert.equal(s.grade,'Level '+s.level);
        level=s.level;width=s.tolerance;
      }
      assert(s.duration*s.tolerance>.09);
    }
    while(s.phase==='air')game.advance(1/hz);
    elapsed.push(s.time);
  }
  assert(Math.max(...elapsed)-Math.min(...elapsed)<1e-8);
});

test('a glancing kick has less air time and a mistimed kick cannot be retried mid-flight',()=>{
  function play(offset){
    const game=keepUpsModel(),s=game.state;
    game.press();
    game.advance((s.target+offset*s.tolerance/2)*s.duration);
    game.press();
    assert(!game.press());
    game.advance(.5);
    return s;
  }
  const edge=play(.92);
  assert.equal(edge.grade,'Just saved');
  assert(edge.duration<play(0).duration);
  for(const offset of [-1.14,1.14]){
    const s=play(offset);
    assert.equal(s.phase,'down');assert.equal(s.score,0);
    assert.equal(s.miss,offset<0?'Too early':'Too late');
    assert(s.ball.y>=FOURS.radius);
  }
});

test('the local sideline challenge pauses, saves, retries and restores walking in either view',t=>{
  const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),records=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>records.get(key),setItem:(key,value)=>records.set(key,value),
  }});
  t.after(()=>{
    if(storage)Object.defineProperty(globalThis,'localStorage',storage);
    else delete globalThis.localStorage;
  });
  const scene=new Scene(),camera=new PerspectiveCamera(68,16/9,.1,1e3),player={onGround:true};
  const field={uniforms:{uWalker:{value:{}},uEye:{value:1}}};
  const results=[],cues=[];
  let third=true,pose=null;
  const game=createActivities({
    scene,camera,field,player,isThird:()=>third,phone:true,
    input:{read:()=>({look:{x:0,y:0}}),release(){}},
    sound:cue=>cues.push(cue),
    arrive:(x,z,heading,y)=>Object.assign(player,{x,y,z}),
    social:{sit(){},setWorkout:value=>{pose=value},getState:()=>({crowd:false}),
      workoutEye:()=>({...player,y:1.68}),submitResult:result=>results.push(result)},
  });
  t.after(()=>game.dispose());
  const drive=(dt,paused=false)=>{game.drive(dt,0,paused);game.update(dt,{paused});};
  const status=game.getState();
  assert(game.start('keep-ups'));drive(.016);
  assert(game.controlsBody);
  assert.match(status.hint,/tap/i);
  assert.equal(pose.kind,'juggle');assert.equal(pose.first,false);
  const point=courtPoint(COURTS.football,player.x,player.z);
  assert(point.x>FOURS.maxX+5&&point.x<COURTS.football.width/2-1);
  for(const p of [...LESSON.points,{x:19.06,z:14.76},{x:-23.86,z:-5.1}]){
    assert(Math.hypot(p.x-point.x,p.z-point.z)>6);
  }
  assert(game.press());
  const s=game.model.state;
  drive(.26);third=false;drive(9,true);
  assert.equal(s.time,.26);assert.equal(pose.first,true);
  drive(s.duration*s.target-s.age);
  assert.equal(status.hint,'Kick now');
  assert(game.press());assert(!game.press());
  drive(.2);
  assert.equal(status.score,1);
  drive(2);
  assert.equal(status.phase,'result');assert.match(status.detail,/s aloft · Best 1/);
  assert.deepEqual(cues,['kick','kick','trap']);
  assert(game.press());
  assert.equal(status.phase,'ready');assert.match(status.detail,/Best 1/);
  assert.equal(status.score,0);
  assert(game.press());drive(2);
  assert.match(status.detail,/Best 1/);
  assert.deepEqual(results,[]);
  assert(game.stop());
  assert.equal(game.controlsBody,false);assert.equal(pose,null);assert.equal(camera.fov,68);
  assert(!scene.getObjectByName('Campus activities'));
  assert.equal(game.offer(player).id,'keep-ups');
  assert(!game.offer({...player,onGround:false}));
});
