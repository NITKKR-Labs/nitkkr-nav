// Fast deterministic tests of shot physics, game progression, scoring and tag.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene} from 'three';
import {createActivities} from '../src/activities/index.js';
import {STATIONS,PENALTY,createShot,planShot,readyKeeper,targetPower} from '../src/activities/ballistics.js';
import {buildLap} from '../src/activities/track.js';
import {createTagRound} from '../server/tag.mjs';
import {TAG,tagSpot} from '../src/activities/tag-rules.js';
import {createRally} from '../src/activities/rally.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';

function shot(id,spot,x,y,power,dt=1/60){
  const sim=createShot(id,planShot(id,spot,{x,y},power));
  while(!sim.finished){
    sim.advance(dt);
    assert(Number.isFinite(sim.p.x+sim.p.y+sim.p.z));
  }
  return sim;
}

test('five basketball stations share the physical rim and backboard',()=>{
  for(const s of STATIONS)for(const dt of [1/24,1/60,1/120]){
    const target=targetPower('basketball',s);
    for(const error of [-0.045,0,0.045]) {
      const result=shot('basketball',s,0,3.05,target+error,dt);
      assert(result.made);
      assert(!result.board && !result.rim);
      assert(result.bounce>0);
    }
    assert(!shot('basketball',s,0,3.05,target-0.22,dt).made);
    assert(!shot('basketball',s,1.33,3.05,target,dt).made);
  }
  const freeThrow=STATIONS[0],power=targetPower('basketball',freeThrow);
  assert(shot('basketball',freeThrow,0,3.05,power+0.26).board);
  assert(shot('basketball',freeThrow,0,3.05,power+0.084).rim);
});

test('observers at 24, 60 or 120 frames per second see the same rim rebound and save',()=>{
  for(const id of ['basketball','football']){
    const basket=id==='basketball',spot=basket?STATIONS[0]:PENALTY;
    const launch=planShot(id,spot,{x:basket?0:0.6,y:basket?3.05:1.26},targetPower(id,spot)+(basket?0.084:0));
    const replay=hz=>{
      const sim=createShot(id,launch);
      for(let i=0;i<hz*2;i++)sim.advance(1/hz);
      assert(basket?sim.rim:sim.saved);
      return [...sim.p.toArray(),...sim.v.toArray()];
    };
    assert.deepEqual(replay(24),replay(60));
    assert.deepEqual(replay(60),replay(120));
  }
});

test('penalties hit the keeper, frame, net and pass outside the posts',()=>{
  for(const dt of [1/24,1/60,1/120]){
    const kick=(x,y=1.12,power=0.72)=>shot('football',PENALTY,x,y,power,dt);
    assert(kick(0).saved);
    assert(!kick(0).made);
    assert(kick(3.1).made);
    assert(kick(-3.1).made);
    assert(kick(3.66).frame);
    assert(kick(-3.66).frame);
    assert(kick(-4.36).miss);
    assert(kick(3.15,2.87).miss);
    assert(kick(3.15,1.82,1).miss);
  }
});

function campus(room={}){
  const scene=new Scene();
  const camera=new PerspectiveCamera(68,16/9,0.12,1000);
  const field={uniforms:{uEye:{value:1}}};
  let third=true;
  const player={x:0,y:0,z:0,pitch:0,yaw:0};
  const results=[],events=[],keepers=[];
  const social={getState:()=>({status:'offline'}),submitResult:p=>results.push(p),setKeeper:p=>keepers.push(p),...room};
  const arrive=(x,z,face)=>Object.assign(player,{x,z,yaw:-face*Math.PI/180,pitch:0});
  const games=createActivities({scene,camera,field,player,social,arrive,setThird:on=>{third=on;},isThird:()=>third,
    onChange:state=>events.push(state.phase)});
  const step=(n=1)=>{
    for(let k=0;k<n;k++){
      camera.position.set(player.x,1.68,player.z);
      camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
      camera.updateMatrixWorld(true);
      games.update(1/60);
    }
  };
  return {games,scene,player,events,results,step,keepers,get third(){return third;}};
}

test('full five-shot games, retry and exit restore prior camera and leave no meshes',()=>{
  const c=campus(),g=c.games,s=g.getState();
  c.step(60);
  assert.deepEqual(c.events,[]);
  assert.equal(g.start('tag'),false);
  for(const id of ['basketball','football']){
    assert(g.start(id));
    assert(!c.third);
    for(let i=1;i<=5;i++){
      c.step(3);
      const frames=Math.round(s.target*1.21*60);
      if(id==='football'){
        const exposed=readyKeeper(s.time+frames/60,i).x>0?-1:1;
        c.player.yaw-=Math.atan2(exposed*3.25,13.85);
      }
      assert.equal(s.attempt,i);
      assert(g.press());
      c.step(frames);
      assert(g.release());
      assert(!g.press());
      c.step(220);
    }
    assert.equal(s.phase,'result');
    assert.equal(s.score,id==='basketball'?12:5);
    assert.equal(c.results.at(-1).score,s.score);
    assert(g.retry());
    assert.equal(g.getState().score,0);
    assert(g.stop());
    assert.equal(c.third,true);
    assert.equal(c.scene.children.length,0);
  }
  assert.equal(c.results.length,2);
  assert.equal(c.keepers.at(-1),null);
});

test('spectators free the goalkeeper and court on exit, indoor travel and local game start',()=>{
  let watch,nearby=[];
  const c=campus({
    getState:()=>({status:'online',indoor:0}),
    getPeers:()=>nearby,
    watchShots:f=>{watch=f;return ()=>{watch=null;};},
  });
  const layout=COURTS.football;
  const peer={...fieldPoint(layout,0,PENALTY.z-layout.goalZ),id:'player'};
  const cue={game:'football',station:0,x:3.12,y:1.2,power:0.72,keeper:-0.35};
  nearby=[peer];
  c.step();
  watch(peer,cue);
  assert.equal(c.scene.children.length,0);
  Object.assign(c.player,fieldPoint(layout,6,17-layout.goalZ));
  c.step();
  watch(peer,cue);
  c.step(36);
  assert(peer.courtPose.shotAge>0);
  assert(c.keepers.at(-1));
  nearby=[];
  c.step();
  assert.equal(c.keepers.at(-1),null);
  assert.equal(peer.courtPose,undefined);
  assert.equal(c.scene.children.length,0);
  nearby=[peer];watch(peer,cue);
  c.games.update(1/30,{indoor:'B7:1'});
  assert.equal(c.scene.children.length,0);
  assert.equal(c.events.length,0);
  watch(peer,cue);
  c.games.start('track');
  assert.equal(peer.courtPose,undefined);
  watch(peer,cue);
  assert.equal(c.scene.children.length,1);
  assert.equal(c.scene.children[0].name,'Campus activities');
  c.games.dispose();
  assert.equal(watch,null);
  assert.equal(c.scene.children.length,0);
});

test('track sequential gates, timed lap, stop on indoor travel',()=>{
  const c=campus(),g=c.games;
  const {gates,length}=buildLap();
  assert(length>400 && length<406);
  g.start('track');
  assert.equal(g.getState().phase,'ready');
  assert(g.press());
  for(let k=1;k<gates.length;k++){
    const a=gates[k-1],b=gates[k];
    for(let n=1;n<=160;n++){
      c.player.x=a.x+(b.x-a.x)*n/160;
      c.player.z=a.z+(b.z-a.z)*n/160;
      c.step();
    }
    assert.equal(g.getState().score,k);
  }
  assert.equal(c.results[0].game,'track');
  assert(c.results[0].time>63 && c.results[0].time<=64.2);
  assert.equal(g.getState().phase,'result');
  assert(g.retry());
  g.update(1/60,{indoor:'B1:2'});
  assert.equal(g.getState().phase,'idle');
  assert.equal(c.scene.children.length,0);
});

test('tag requires volunteers, enforces immunity and scores safe seconds',()=>{
  const events=[],scores=[];
  const round=createTagRound({broadcast:p=>events.push(p),result:(c,r)=>scores.push([c.id,r.score]),choose:()=>0});
  const [a,b]=[0,1].map(i=>({id:'s'+i,lastPose:0,member:{...tagSpot(i),y:0,indoor:0}}));
  const tick=t=>{a.lastPose=b.lastPose=t;round.advance(t);};
  round.enroll(a,0);
  tick(20);
  assert.equal(events.at(-1).phase,'waiting');
  round.enroll(b,20);
  tick(20+TAG.countdown);
  assert.equal(events.at(-1).it,a.id);
  b.member={...a.member,x:a.member.x+1};
  tick(25);
  assert.equal(events.at(-1).it,a.id);
  tick(26);
  assert.equal(events.at(-1).it,b.id);
  tick(27);
  assert.equal(events.at(-1).it,b.id);
  tick(29);
  assert.equal(events.at(-1).it,a.id);
  Object.assign(b.member,tagSpot(1));
  for(let t=30;t<=84;t++)tick(t);
  assert.equal(events.at(-1).phase,'result');
  assert.deepEqual(scores,[[a.id,3],[b.id,57]]);
  assert.equal(round.size,0);
});

test('table tennis service, controlled returns, missed strokes and time limit',()=>{
  for(const hz of [24,60,120]){
    const sim=createRally(),g=sim.state;
    assert(sim.press());
    for(let i=0;i<61*hz;i++){
      if(g.incoming && g.eta>0 && g.eta<0.165)sim.press();
      sim.advance(1/hz,g.incoming?g.crossX:g.hero.x*0.93);
      assert(Number.isFinite(g.p.x+g.p.y+g.p.z));
    }
    assert.equal(g.phase,'done');
    assert(g.best>38);
    assert(g.score>=g.best);
  }
  const missed=createRally();
  missed.press();
  for(let i=0;i<7*60;i++)missed.advance(1/60,0.68);
  assert.equal(missed.state.score,0);
  assert(missed.state.attempt>=2);
});

test('table mode holds the right floor, pauses, starts again, restores the scene on exit',()=>{
  const c=campus(),g=c.games,indoor='A10-games:0';
  assert(!g.start('tabletennis'));
  assert(g.start('tabletennis',{space:indoor}));
  assert(g.press());
  g.update(1/30,{indoor,paused:true});
  assert.equal(g.getState().time,0);
  for(let i=0;i<1810;i++)g.update(1/30,{indoor});
  assert.equal(g.getState().phase,'result');
  assert.equal(c.results.length,1);
  assert.equal(c.results[0].game,'tabletennis');
  assert(g.retry());
  g.update(1/60,{indoor:'A10-gym:1'});
  assert.equal(g.getState().phase,'idle');
  assert.equal(c.scene.children.length,0);
});
