import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {rig,man,anchor,surfaceProbe} from './student-fixture.mjs';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {createStudents} from '../src/social/students.js';
import {shoeContact} from '../src/social/soles.js';
import {DEFAULT_LOOK} from '../src/social/appearance.js';
import {createFours,FOURS} from '../src/activities/fours.js';
import {packFrame,readFrame} from '../src/social/pitch-wire.js';
import {betweenFrames,createRoomPitch} from '../src/social/pitch.js';

const near=(a,b,tol)=>assert(Math.abs(a-b)<=tol,a+' vs '+b);
const delta=1/120;
const normal=p=>Math.atan2(Math.sin(p),Math.cos(p));
const snapshot=s=>readFrame(JSON.parse(JSON.stringify(packFrame(s))));
const palette=new Float32Array(rig.rowSize);
// Use exactly the student batch's hand and trainer surfaces, including
// overlay panels, laces and the tread on the underside of the sole.
const body=studentGeometry(man,rig.index,true);
const settle=shoeContact(man,rig,body);
const boots=surfaceProbe(body,part=>[PART.SHOE,PART.OVERLAY,PART.TRIM,PART.LACE].includes(part));
const hands=surfaceProbe(body,(part,x)=>part===PART.SKIN&&Math.abs(x)>.723);
assert.ok(boots.triangles.length>2000&&hands.triangles.length>200);
function contactGap(workout){
  rig.write({workout},0,palette,0);
  settle(palette,0,1,0,true);
  rig.fitDigits(palette,0);
  const ball=new T.Vector3(workout.lateral,workout.height,workout.depth),point=new T.Vector3();
  let gap=Infinity,ground=Infinity;
  for(const surface of [boots,hands]){
    surface.pose(palette);
    for(const triangle of surface.triangles){
      triangle.closestPointToPoint(ball,point);
      gap=Math.min(gap,point.distanceTo(ball)-FOURS.radius);
    }
  }
  for(const i of boots.vertices)ground=Math.min(ground,boots.points[i].y);
  return {gap,ground};
}

test('High, middle and low stops reach either side on planted boots',t=>{
  t.after(()=>body.dispose());
  // Sample the transition from a low boot block to a two-handed scoop
  // more densely. This is where neither contact can be taken for granted.
  const lines=[-.46,-.368,-.276,-.21,-.092,0,.092,.21,.276,.368,.46];
  const heights=[.11,.26,.297,.34,.351,.399,.415,.435,.59,.75,.912,1.13,1.31,1.54,1.72];
  let worst=0,lowest=1,highest=-1;
  for(const lateral of lines){
    const depth=Math.sqrt(.56**2-lateral*lateral);
    for(const height of heights){
      const {gap,ground}=contactGap({kind:'parry',phase:.44,height,lateral,depth,turn:0});
      worst=Math.max(worst,Math.abs(gap));
      lowest=Math.min(lowest,ground);
      highest=Math.max(highest,ground);
      assert(Math.abs(gap)<.025,[lateral,height,depth,gap].join(' '));
      assert(ground>-.005&&ground<.005,ground);
      assert(Math.abs(anchor(palette,'pelvis').x-lateral*.452)<.001);
    }
  }
  t.diagnostic(lines.length*heights.length+' contacts, largest absolute surface gap '+Math.round(worst*1000)+
    ' mm, supporting tread '+Math.round(lowest*1000)+' to '+Math.round(highest*1000)+' mm');
});

test('Reach, recoil and recovery preserve limb lengths and limit wrist extension',()=>{
  for(const lateral of [-.45,.45])for(const height of [.11,.58,1.07,1.69]){
    const depth=Math.sqrt(.56**2-lateral*lateral);
    let previous;
    for(let i=0;i<=100;i++){
      const workout={kind:'parry',phase:i/100,height,lateral,depth,turn:0};
      rig.write({workout},0,palette,0);
      assert(palette.every(Number.isFinite));
      const at=name=>anchor(palette,name);
      const pose=['pelvis','hand_l','hand_r','lowerarm_l','lowerarm_r','foot_l','foot_r','Head'].map(at);
      if(previous)for(let j=0;j<pose.length;j++)assert(pose[j].distanceTo(previous[j])<.101);
      previous=pose;
      for(const side of ['l','r']){
        const A=at('upperarm_'+side),B=at('lowerarm_'+side),C=at('hand_'+side);
        const hand=at('middle_01_'+side);
        near(A.distanceTo(B),.264,.001);
        near(B.distanceTo(C),.269,.001);
        assert(hand.sub(C).angleTo(C.clone().sub(B))<1.265);
        near(at('thigh_'+side).distanceTo(at('calf_'+side)),.454,.002);
      }
      const support=at(lateral>0?'foot_r':'foot_l');
      near(support.y,.096,.003);
      near(support.z,-.041,.003);
      if(i===44){
        const nearHand=at(lateral>0?'hand_l':'hand_r');
        assert(Math.sign(nearHand.x)===Math.sign(lateral));
      }
      if(i===0||i===100)near(at('pelvis').x,0,.001);
    }
  }
});

test('Keeper pose shares one legacy frame slot and interpolates across the angle seam',()=>{
  const s=createFours().state;
  const p=s.players[0];
  p.yaw=-3.09;
  p.workout={kind:'parry',phase:.4191,lateral:-.357,height:1.657,depth:.418,turn:3.123};
  const encoded=packFrame(s);
  assert.equal(encoded.length,71);
  assert(Number.isSafeInteger(encoded[21]));
  const first=snapshot(s);
  const before=first.players[0];
  near(before.yaw,p.yaw,.00051);
  assert.equal(before.workout.kind,'parry');
  for(const key of ['height','lateral','depth'])near(before.workout[key],p.workout[key],.0051);
  for(const key of ['turn','phase'])near(before.workout[key],p.workout[key],.00051);
  p.workout={kind:'parry',phase:.48,lateral:-.31,height:1.61,depth:.43,turn:-3.115};
  s.time=.05;
  const second=snapshot(s);
  const m=betweenFrames(first,second,.025).players[0];
  assert(Math.abs(normal(m.workout.turn-Math.PI))<.025);
  near(m.workout.height,1.635,.0001);
  near(m.workout.phase,.4495,.0001);
  assert.equal(before.workout.turn,3.123);
  p.workout=null;
  assert.equal(snapshot(s).players[0].workout,null);
});

test('Seeded matches keep the earlier score, event counts and save frames on both ends',()=>{
  // Recorded before adding the reaction, at 120 Hz with no control input.
  for(const [seed,score,events,stops] of [
    [1,[0,0],177,[[0,1934]]],
    [2,[0,1],166,[[4,4047],[4,4691],[4,5282],[4,5791],[4,6448],[4,7012]]],
    [6,[2,1],161,[[4,3144]]],
    [9,[2,1],167,[[0,4411],[4,10084]]],
  ]){
    const saves=[];
    let count=0;
    const game=createFours({seed,wet:seed%5*.25,onEvent:e=>{
      count++;
      if(e.type!=='save')return;
      const p=game.state.players[e.player],r=p.workout;
      saves.push([e.player,Math.round(e.time*120)]);
      assert.equal(r.kind,'parry');
      assert.equal(r.phase,.44);
      const yaw=p.yaw+r.turn,s=Math.sin(yaw),c=Math.cos(yaw);
      near(p.x+r.lateral*c+r.depth*s,e.x,1e-6);
      near(p.z-r.lateral*s+r.depth*c,e.z,1e-6);
      near(r.height,e.y,1e-6);
      assert(Math.abs(contactGap(r).gap)<.04);
    }});
    game.advance(90);
    assert.deepEqual(saves,stops);
    assert.deepEqual(game.state.score,score);
    assert.equal(count,events);
  }
});

test('Interpolating a save between two network ticks reaches the measured point of impact',t=>{
  let count=0,error=0,unmodified=0;
  for(const seed of [1,2,3,4]){
    let event;
    const game=createFours({seed,wet:seed%5*.25,onEvent:e=>{if(e.type==='save')event=e;}});
    let a=snapshot(game.state);
    for(let frame=0;frame<1800;frame++){
      const b=snapshot(game.advance(.05));
      if(event){
        const {ball,players}=betweenFrames(a,b,event.time);
        const p=players[event.player],r=p.workout;
        const c=Math.cos(p.yaw+r.turn),s=Math.sin(p.yaw+r.turn);
        const at=(event.time-a.time)/.05;
        unmodified=Math.max(unmodified,Math.hypot(...['x','y','z'].map(k=>
          T.MathUtils.lerp(a.ball[k],b.ball[k],at)-event[k])));
        near(r.phase,.44,.001);
        near(p.x+c*r.lateral+s*r.depth,ball.x,.003);
        near(p.z-s*r.lateral+c*r.depth,ball.z,.003);
        near(r.height,ball.y,.003);
        error=Math.max(error,Math.hypot(ball.x-event.x,ball.y-event.y,ball.z-event.z));
        event=null;count++;
      }
      a=b;
    }
  }
  t.diagnostic(count+' saves, maximum ball error '+Math.round(error*1000)+
    ' mm, direct chord '+Math.round(unmodified*1000)+' mm');
  assert(count>=10&&error<.02);
});

test('An active keeper and spectator receive the same save over the room stream',()=>{
  const game=createFours({seed:6,wet:.25}),impact=3144;
  game.advance((impact-60)/120);
  const samples=[];
  for(let frame=impact-60;frame<=impact+60;frame+=6){
    samples.push([game.state.time,packFrame(game.state)]);
    game.advance(.05);
  }
  for(const playing of [true,false]){
    let now=0;
    const room=createRoomPitch({send:()=>true,now:()=>now,canShare:()=>true,
      state:{id:playing?'keeper':'visitor',status:'online'}});
    if(playing)assert(room.public.join());
    room.receive({game:1,slots:[null,null,null,null,'keeper',null,null,null]},0);
    const phases=[];
    for(const [time,f] of samples){
      now=time;
      room.receive({game:1,f},now);
      const sample=room.public.sample();
      assert.equal(sample.me,playing?4:-1);
      const p=sample.state.players[4];
      if(p.workout?.kind!=='parry'||!p.workout.phase)continue;
      const r=p.workout;
      assert(Number.isFinite(r.height+r.lateral+r.depth+r.turn));
      assert(r.lateral<0);
      phases.push(r.phase);
    }
    assert(phases.some(x=>x>.2&&x<.4));
    assert(phases.some(x=>Math.abs(x-.44)<.022));
    assert(phases.some(x=>x>.86));
    assert(phases.every((x,i)=>!i||x>=phases[i-1]));
  }
});

test('A running keeper plants the leading boot through a save without moving the simulation',t=>{
  const field={uniforms:{uNight:{value:0},uSunDir:{value:new T.Vector3(0,.5,.5)},tShade:{value:null}}};
  const camera=new T.PerspectiveCamera(65,1.74,.02,100);
  camera.position.set(-3.22,1.25,2.55);
  camera.lookAt(-3.22,.86,-1.43);
  const player={x:0,y:0,z:2,yaw:0};
  const actors=createStudents({scene:new T.Scene(),camera,field,player,wanderer:{man},phone:true});
  const pose={visible:false,hideNames:true},state={student:true,peers:[],crowd:true,look:DEFAULT_LOOK};
  const group=actors.group.children,mesh=group[0],instance=new T.Matrix4();
  const palette=mesh.material.uniforms.tPeople.value.image.data;
  const game=createFours({seed:6,wet:.25}),impact=3144;
  game.advance((impact-54)/120);
  let plant,body,worst=0,travel=0,tracking=0;
  for(let dt=-53;dt<=58;dt++){
    const keeper=game.advance(delta).players[4];
    const untouched=structuredClone(keeper);
    actors.setFootball([{...keeper,y:0,look:DEFAULT_LOOK,ground:true,number:1}]);
    actors.update(delta,pose,state,[],game.state.time);
    assert.equal(actors.stats().football,1);
    assert.deepEqual(keeper,untouched);
    mesh.getMatrixAt(0,instance);
    const foot=anchor(palette,'foot_r').applyMatrix4(instance);
    if(dt<0&&keeper.workout?.kind==='parry'&&keeper.workout.phase===0){
      const ball=game.state.ball;
      const aim=Math.atan2(ball.x-keeper.x,ball.z-keeper.z);
      near(normal(aim-keeper.yaw-keeper.workout.turn),0,.001);
      const q=snapshot(game.state).players[4];
      near(normal(aim-q.yaw-q.workout.turn),0,.002);
      tracking++;
    }
    if(dt===0){
      plant=foot;
      body=new T.Vector3().setFromMatrixPosition(instance);
      assert(keeper.speed>2.3);
      const yaw=Math.atan2(instance.elements[8],instance.elements[10]);
      near(normal(yaw-keeper.yaw-keeper.workout.turn),0,.001);
    }
    if(dt>0&&dt<=16){
      travel=body.distanceTo(new T.Vector3().setFromMatrixPosition(instance));
      worst=Math.max(worst,plant.distanceTo(foot));
    }
  }
  t.diagnostic('Through the first 133 ms after impact the marker travelled '+
    Math.round(travel*1000)+' mm and the planted ankle moved '+Math.round(worst*1000)+' mm');
  assert(travel>.16);
  assert(worst<.025);
  assert(tracking>10);
  actors.dispose();
});
