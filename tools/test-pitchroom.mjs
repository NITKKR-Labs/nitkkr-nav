// Shared and real loopback-room coverage. No GPU, browser, public relay
// or physical location is required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {setTimeout as wait} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {attachRooms} from '../server/rooms.mjs';
import {createPitchRound} from '../server/pitch.mjs';
import {createFours} from '../src/activities/fours.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';
import {createSession} from '../src/social/session.js';
import {betweenFrames,createRoomPitch} from '../src/social/pitch.js';
import {PITCH_HZ,packInput,readInput,packFrame,readFrame} from '../src/social/pitch-wire.js';
import {CHANNEL} from '../src/social/protocol.js';

const until=async(predicate,seconds=4)=>{
  const end=performance.now()+seconds*1000;
  do{
    if(predicate())return;
    await wait(9);
  }while(performance.now()<end);
  assert.fail('Timed out waiting for '+String(predicate));
};
const approx=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol, a+' differs from '+b);
const wire=p=>JSON.parse(JSON.stringify(p));
const idle=packInput({});
const slots=[1,5,2,6,3,7,0,4];

test('the control packet carries only bounded motion and actions',()=>{
  const valid=[null,'pass','shoot','tackle','call'];
  for(const action of valid)for(const run of [true,false]){
    const c=readInput(packInput({x:1,z:-1,action,run,latitude:20,longitude:30,slot:6,score:123}));
    assert.deepEqual(Object.keys(c),['x','z','run','action']);
    approx(Math.hypot(c.x,c.z),1,.01);
    assert.equal(c.action,action);
    assert.equal(c.run,run);
    approx(c.x,-c.z);
  }
  for(const value of [[0,0,10],[0,0,'0'],[null,0,0],[-128,0,2],[0,128,0],{},[Infinity,0,0],
    [0,0,0,1],[0,1.25,2],false,[0,0],null,[1,0,-1]])assert.equal(readInput(value),null);
  for(const value of [{x:'0'},{z:NaN},{run:1},{action:'goal'}])assert.equal(packInput(value),null);
});

test('state precision, across the yaw and stride seams, preserves airborne motion',()=>{
  const s=createFours({seed:541}).state;
  for(const [i,p] of s.players.entries()){
    p.stamina=.665;
    p.workout={kind:['instep','trap','watch','coach','applaud'][i%5],phase:i/7};
  }
  const f=wire(packFrame(s));
  const a=readFrame(f),b=readFrame(f);
  for(const [i,p] of s.players.entries()){
    const q=a.players[i];
    approx(q.x,p.x,.0051);approx(q.z,p.z,.0051);
    approx(q.yaw,p.yaw,.00051);approx(q.phase,p.phase,.00051);
    approx(q.stamina,p.stamina,.0051);approx(q.workout.phase,p.workout.phase,.00051);
    assert.equal(q.workout.kind,p.workout.kind);
  }
  assert.equal(readFrame(f.slice(1)),null);
  f[21]=null;
  assert.equal(readFrame(f),null);
  b.time=.05;
  Object.assign(a.players[0],{yaw:3.11,phase:.97});
  Object.assign(b.players[0],{yaw:-3.11,phase:.03});
  Object.assign(a.ball,{y:.2,vy:.24525});
  Object.assign(b.ball,{y:.2,vy:-.24525});
  const mid=betweenFrames(a,b,.025);
  approx(mid.players[0].yaw,Math.PI);
  approx(mid.players[0].phase,0);
  approx(mid.ball.y,.2+.5*9.81*.025**2);
  mid.score[0]=7;mid.players[0].workout.phase=.33;
  assert.equal(b.score[0],0);
  assert.equal(b.players[0].workout.phase,0);
  b.phase='restart';b.players[0].x=-22;b.ball.x=14;
  assert.equal(betweenFrames(a,b,.016).ball.x,a.ball.x);
  assert.equal(betweenFrames(a,b,.036).players[0].x,-22);
});

test('a complete game survives jitter, sends each cue once and keeps the result over a rematch',t=>{
  let now=100,game=1;
  const state={id:'twelve',status:'online'};
  const queue=[],raw=[],seen=[];
  let bytes=0,frames=0,slow=0,round;
  function publish(packet){
    const p=wire(packet);
    if(p.f){
      frames++;
      assert.ok(readFrame(p.f));
      raw.push(...(p.e??[]));
      bytes+=JSON.stringify(p).length;
    }
    // A socket delivers in order even when several ticks arrive together.
    const lag=.017+.012*Math.sin(frames*.498)+.052*Number(frames%116===13);
    queue.push({packet:p,t:Math.max(now+lag,queue.at(-1)?.t??0)});
  }
  const api=createRoomPitch({state,canShare:()=>true,now:()=>now,send:p=>{
    if(p.join)return round.join(state,now);
    if(p.cmd)return round.command(state,p.cmd,now);
    return round.leave(state);
  }});
  const pitch=api.public;
  const start=()=>createPitchRound({game,start:now,emit:(_,p)=>publish(p),publish,seed:791});
  const deliver=()=>{while(queue.length&&queue[0].t<=now)api.receive(queue.shift().packet,now);};
  round=start();
  assert.ok(pitch.join());
  let previous=0,maxLag=0;
  const fps=80;
  for(let k=1;k<=90*fps+20;k++){
    now=100+k/fps;
    deliver();
    const sample=pitch.sample();
    if(sample){
      const s=sample.state;
      assert.equal(sample.me,1);
      assert.equal(sample.slots[1],state.id);
      assert.ok(s.time>=previous);
      assert.ok(s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)));
      if(k>=fps&&k<89*fps&&s.time===previous)slow++;
      previous=s.time;
      maxLag=Math.max(maxLag,Math.min(90,now-100)-s.time);
      seen.push(...sample.events);
    }
    pitch.input({x:Math.cos(k*.01),z:-.92,run:k%40<12,action:k%83===1?'pass':null});
    if(k%(fps/PITCH_HZ)===0)round.advance(now);
  }
  assert.equal(round.size,0);
  assert.equal(pitch.status,'done');
  assert.equal(pitch.sample().state.phase,'done');
  assert.equal(pitch.sample().state.time,90);
  assert.equal(frames,90*PITCH_HZ);
  assert.ok(raw.some(e=>e.type==='kick'));
  assert.deepEqual(seen,raw);
  assert.ok(maxLag<.22);
  assert.ok(slow<.015*90*fps);
  assert.ok(bytes/frames<500);
  t.diagnostic(frames+' pitch frames, '+Math.round(bytes/90)+' B/s, '+raw.length+
    ' events, max lag '+Math.round(maxLag*1000)+' ms, '+slow+' stalled frames at 80 fps');
  // One player has already kicked off again while the results are open.
  game++;
  round=start();
  round.join({id:'teammate'},now);
  now+=.2;round.advance(now);deliver();
  now+=.2;deliver();
  assert.equal(pitch.sample().game,1);
  assert.equal(pitch.status,'done');
  assert.ok(pitch.join());
  now+=.2;deliver();
  assert.equal(pitch.sample().game,2);
  assert.equal(pitch.status,'playing');
  assert.equal(pitch.me,5);
});

test('an action waiting behind a full socket is dropped on exit',()=>{
  let now=2,busy=false;
  const sent=[];
  const c=createRoomPitch({state:{status:'online',id:'local'},canShare:()=>true,now:()=>now,send:p=>{
    if(busy)return false;
    sent.push(p);
    return true;
  }});
  const slots=Array(8).fill(null);
  slots[1]='local';
  c.public.join();
  c.receive({type:'pitch',slots,game:1},now);
  busy=true;
  c.public.input({x:1,action:'pass'});
  now+=.12;
  c.flush(now);
  busy=false;
  c.public.leave();
  c.public.join();
  c.receive({type:'pitch',slots,game:2},now);
  now+=.11;
  c.flush(now);
  c.public.input({});
  assert.deepEqual(sent.filter(p=>p.cmd).map(p=>p.cmd),[idle]);
});

test('a frozen tab returns its runner to CPU and eventually frees the place',()=>{
  const a={id:'a'},b={id:'b'};
  let roster,frame;
  const round=createPitchRound({game:11,start:0,emit:()=>{},publish:p=>{
    if(p.f)frame=readFrame(p.f);
    else roster=p.slots;
  }});
  round.join(a,0);round.join(b,0);
  for(let i=1;i<=190;i++){
    const t=i/PITCH_HZ;
    round.command(b,idle,t);
    round.advance(t);
  }
  assert.equal(round.size,1);
  assert.equal(roster[1],null);
  assert.equal(roster[5],'b');
  assert.ok(frame.time>9);
  round.join({id:'c'},9.5);
  assert.equal(roster[1],'c');
  round.advance(9.55);
  assert.ok(frame.time>9.5);
  round.leave(b);
  round.leave({id:'c'});
  assert.equal(round.size,0);
  assert.equal(roster,null);
});

async function loopback(t){
  const server=createServer();
  const rooms=attachRooms(server);
  const sessions=[],sockets=[];
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const host='127.0.0.1:'+server.address().port;
  const openSocket=()=>new WebSocket('ws://'+host+CHANNEL,{origin:'http://'+host});
  async function join(name,room='GROUND',opts={}){
    const player={x:COURTS.football.x,y:COURTS.football.surfaceY,z:COURTS.football.z,yaw:0,onGround:true};
    const messages=[],sent=[];
    let changes=0;
    const session=createSession({player,onChange:()=>changes++,openSocket:()=>{
      const ws=openSocket();
      sockets.push(ws);
      ws.on('message',msg=>messages.push(JSON.parse(msg.toString())));
      const send=ws.send.bind(ws);
      ws.send=msg=>{sent.push(JSON.parse(msg));return send(msg);};
      return ws;
    },...opts});
    sessions.push(session);
    assert.ok(session.join({name,room}));
    const socket=sockets.at(-1);
    await until(()=>session.getState().status==='online');
    return {player,messages,sent,session,api:session.pitch,socket,id:session.getState().id,
      changes:()=>changes,online:()=>session.getState().status==='online'};
  }
  t.after(async()=>{
    for(const session of sessions)session.dispose();
    for(const socket of sockets)socket.terminate();
    rooms.close();
    await new Promise(done=>server.close(done));
  });
  return {join,rooms};
}

test('real sockets assign balanced slots, spectate, backfill and go quiet after the last exit',async t=>{
  const {join,rooms}=await loopback(t);
  const users=[];
  for(let i=0;i<9;i++)users.push(await join('Player '+i));
  const visitor=await join('Elsewhere','COURT');
  for(const [i,client] of users.slice(0,8).entries()){
    assert.ok(client.api.join());
    await until(()=>client.api.me===slots[i]);
    client.api.input({});
  }
  const reserve=users[8];
  await until(()=>reserve.api.sample()?.slots.every(Boolean));
  assert.equal(reserve.api.status,'spectating');
  assert.equal(reserve.api.me,-1);
  assert.deepEqual(users.slice(0,8).map(p=>reserve.api.shirt(p.id)),['#9','#5','#6','#11','#4','#3','#1','#12']);
  assert.equal(reserve.api.shirt(reserve.id),'');
  assert.equal(visitor.api.shirt(users[0].id),'');
  assert.equal(reserve.api.input({x:1}),false);
  const before=reserve.api.sample().state.time;
  assert.ok(reserve.api.join());
  await until(()=>reserve.api.status==='error');
  assert.match(reserve.api.error,/eight/);
  assert.equal(reserve.api.sample().me,-1);
  assert.ok(reserve.online());
  const late=await join('Late');
  await until(()=>late.api.sample());
  assert.equal(late.api.status,'spectating');
  assert.equal(late.api.sample().slots[0],users[6].id);
  assert.equal(late.api.sample().slots[4],users[7].id);
  assert.equal(visitor.api.sample(),null);
  assert.equal(rooms.roomCount,2);
  assert.equal(visitor.messages.some(p=>p.type==='pitch'),false);
  const changes=late.changes();
  await wait(180);
  assert.equal(late.changes(),changes);
  users[2].api.leave();
  await until(()=>!reserve.api.sample()?.slots[2]);
  assert.ok(reserve.api.join());
  await until(()=>reserve.api.me===2);
  assert.ok(reserve.api.sample().state.time>before);
  users[0].session.leave();
  await until(()=>late.api.sample()?.slots[1]===null);
  assert.ok(late.online());
  assert.equal(late.session.getState().hostId,users[1].id);
  assert.ok(late.api.join());
  await until(()=>late.api.me===1);
  assert.deepEqual(late.api.sample().slots,users[3].api.sample().slots);
  for(const p of [...users,late])p.api.leave();
  await until(()=>late.api.sample()===null);
  const count=late.messages.length;
  await wait(210);
  assert.equal(late.messages.length,count);
  assert.equal(late.api.status,'idle');
  assert.equal(late.api.shirt(users[1].id),'');
  assert.ok(late.online());
});

test('GPS disables control immediately and the socket leaves before a new virtual pose',async t=>{
  const {join}=await loopback(t);
  let share=true;
  const a=await join('Jogger','GROUND',{canShare:()=>share}),b=await join('Watcher');
  a.api.join();
  await until(()=>b.api.sample());
  share=false;
  const count=a.sent.length;
  assert.equal(a.api.input({x:.35,z:.1}),false);
  assert.equal(a.api.sample(),null);
  a.player.x=-305;
  a.session.update();
  assert.equal(a.session.getState().status,'offline');
  assert.equal(a.api.status,'idle');
  await until(()=>b.api.sample()===null);
  assert.equal(a.sent.length,count);
  assert.equal(b.session.getPeers().length,0);
  assert.equal(a.api.join(),false);
});

test('invalid movement cannot affect the match or nominate another runner',async t=>{
  const {join}=await loopback(t);
  const player=await join('Player'),spectator=await join('Observer');
  player.api.join();
  await until(()=>spectator.api.sample());
  assert.equal(player.session.submitResult({game:'room-football',score:42,time:90}),false);
  spectator.socket.send(JSON.stringify({type:'result',result:{game:'room-football',score:42,time:90}}));
  spectator.socket.send(JSON.stringify({type:'pitch',cmd:[127,0,0],slot:1,score:[9,0]}));
  await wait(90);
  assert.equal(spectator.api.sample().me,-1);
  assert.deepEqual(player.api.sample().state.score,[0,0]);
  assert.equal(player.session.getState().results.length,0);
  const close=once(spectator.socket,'close');
  spectator.socket.send(JSON.stringify({type:'pitch',cmd:[-128,87,0]}));
  const [code]=await close;
  assert.equal(code,1008);
  assert.equal(player.api.me,1);
  assert.ok(player.online());
});

test('continuous controls carry an edge-triggered pass and keep the map aligned without redundant poses',async t=>{
  const {join}=await loopback(t);
  const athlete=await join('Aman'),viewer=await join('Naina');
  athlete.api.join();
  await until(()=>viewer.api.sample());
  const start=performance.now(),events=[];
  let pass=false,i=0;
  while(performance.now()-start<2800){
    const sample=athlete.api.sample();
    const act=!pass&&sample.state.time>1.72;
    if(act)pass=true;
    athlete.player.x+=.012;
    athlete.api.input({x:Math.sin(++i*.03)*.33,z:-.83,run:true,action:act?'pass':null});
    athlete.session.update({speed:4});
    events.push(...viewer.api.sample().events);
    await wait(8);
  }
  assert.ok(athlete.online());
  assert.ok(viewer.online());
  const frames=viewer.messages.filter(p=>p.type==='pitch'&&p.f);
  const controls=athlete.sent.filter(p=>p.cmd);
  assert.equal(controls.filter(p=>readInput(p.cmd).action==='pass').length,1);
  const poseCount=athlete.sent.filter(p=>p.type==='pose').length;
  assert.ok(poseCount>=2&&poseCount<=6);
  viewer.session.update();
  const map=viewer.session.getPeers()[0];
  const f=viewer.api.sample().state.players[1];
  const {x,z}=fieldPoint(COURTS.football,f.x,f.z);
  assert.ok(Math.hypot(x-map.x,z-map.z)<1.14);
  athlete.api.leave();
  await until(()=>!viewer.api.sample());
  athlete.player.x=-41;
  athlete.session.update();
  await until(()=>{viewer.session.update();return viewer.session.getPeers()[0].x===-41;});
  assert.ok(controls.length<65);
  assert.ok(frames.length>=25);
  assert.ok(events.some(e=>e.type==='kick'&&e.kind==='pass'&&e.player===1));
  assert.ok(readFrame(frames.at(-1).f).time>2.35);
  t.diagnostic(frames.length+' snapshots, '+controls.length+' controls and '+events.length+' sound cues');
});

test('a fast release of the stick keeps its pass angle through both queues',()=>{
  const state={id:'left',status:'online'},wire=[],played=[];
  let now=0;
  const channel=createRoomPitch({state,canShare:()=>true,now:()=>now,send:p=>{
    if(p.cmd)wire.push(readInput(p.cmd));
    return true;
  }});
  channel.public.join();
  const slots=Array(8).fill(null);slots[1]=state.id;
  channel.receive({type:'pitch',game:3,slots},now);
  channel.public.input({x:0});
  now=.016;channel.public.input({x:-1,action:'pass'});
  now=.031;channel.public.input({});
  now=.051;channel.flush(now);
  assert.equal(wire.at(-1).action,'pass');
  assert.equal(wire.at(-1).x,-1);
  const game=createPitchRound({game:3,start:0,seed:3,emit:()=>{},publish:p=>played.push(p)});
  game.join(state,0);
  for(let i=1;i<=36;i++){
    game.command(state,packInput({x:i===36?-1:0}),i*.05);
    game.advance(i*.05);
  }
  assert.equal(played.at(-1).to,3);
  channel.receive(played.at(-1),now);
  assert.equal(channel.public.sample().state.receiver,3);
  game.command(state,packInput(wire.at(-1)),1.81);
  game.command(state,idle,1.82);
  for(let i=37;i<=47;i++)game.advance(i*.05);
  const kick=played.flatMap(p=>p.e||[]).find(e=>e.type==='kick');
  assert.equal(kick.target,3);
});

