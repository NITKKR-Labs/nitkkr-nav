// Real WebSockets against a fresh loopback listener. No device location or Internet access.
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {createCampusServer} from '../server/index.mjs';
import {attachRooms} from '../server/rooms.mjs';
import {createSession} from '../src/social/session.js';
import {DEFAULT_LOOK,LOOK_OPTIONS,OUTFITS,clothing,decodeLook,encodeLook} from '../src/social/appearance.js';
import {TAG,tagSpot} from '../src/activities/tag-rules.js';
import {COURTS,GYM_STATIONS,H1_GYM_STATIONS,fieldPoint} from '../src/campus/architecture/sports-layout.js';
import {STATIONS} from '../src/activities/ballistics.js';
import {CAPACITY, CHANNEL, COLORS, angle, nameOf, poseOf, resultOf} from '../src/social/protocol.js';

const location = () => ({x:65,y:0,z:-10,speed:0,ground:true,yaw:0});
async function until(predicate,limit=4000) {
  const deadline=Date.now()+limit;
  do {
    if (predicate()) return;
    await delay(12);
  } while (Date.now()<deadline);
  assert.fail('Timed out waiting for '+String(predicate));
}

async function setup(t) {
  const campus = createCampusServer(fileURLToPath(new URL('../public/',import.meta.url)));
  const {server,rooms} = campus;
  assert.equal(attachRooms(server),rooms);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const host = '127.0.0.1:' + server.address().port;
  const origin = 'http://' + host;
  const endpoint = 'ws://' + host + CHANNEL;
  const sockets = [];
  const openSocket = () => {
    const ws = new WebSocket(endpoint,{origin});
    sockets.push(ws);
    return ws;
  };
  const sessions = [];
  function participant(opts={}) {
    const player = location();
    const api = createSession({player,openSocket,...opts});
    sessions.push(api);
    return {player,...api};
  }
  t.after(async()=>{
    for(const s of sessions) s.dispose();
    for(const socket of sockets) socket.terminate();
    await new Promise(resolve=>campus.close(resolve));
  });
  return {rooms,origin,endpoint,openSocket,participant,sockets};
}

test('static server and opt-in sessions are independent', async t=>{
  const {participant,rooms,origin} = await setup(t);
  const api = participant();
  api.update(); api.emote('wave'); api.setColor(COLORS[1]);
  assert.equal(rooms.size,0);
  assert.equal(api.getState().status,'offline');
  assert.equal(api.getState().emote,'wave');
  assert.equal(api.emote('unknown'),false);
  assert.equal(api.join({name:'😇'}),false);
  assert.equal(api.join({name:'Guest',room:'abc'}),false);
  assert.equal(nameOf('   अंकिता   रॉय  '),'अंकिता रॉय');
  assert.equal(nameOf('John\u202Eabc'),null);
  assert.equal(poseOf({...location(),x:Infinity}),null);
  assert.equal(rooms.size,0);
  const resource = await fetch(origin+'/figure/starter-man.glb',{method:'HEAD'});
  assert.equal(resource.status,200);
  assert.equal(resource.headers.get('Content-Type'),'model/gltf-binary');
  assert.equal((await fetch(origin+'/figure/starter-man.glb',{headers:{'If-None-Match':resource.headers.get('ETag')}})).status,304);
  assert.equal((await fetch(origin+'/%2e%2e%2fpackage.json')).status,404);
  assert.equal((await fetch(origin+'/%80')).status,400);
  assert.equal((await fetch(origin+'/figure/starter-man.glb',{method:'POST'})).status,405);
});

test('cycle poses share only bike articulation and clear on dismount', async t=>{
  const {participant}=await setup(t);
  const rider=participant(),other=participant();
  const bike={lean:-.15,steer:.35,pitch:.034,crank:3.12,wheel:-2.9,braking:true};
  for(const invalid of [{lean:NaN},{steer:1.8},{braking:1},{wheel:6.25},{crank:Infinity}]){
    assert.equal(poseOf({...location(),bike:{...bike,...invalid}}),null);
  }
  assert.equal(poseOf({...location(),bike,indoor:'B12:2'}),null);
  assert.equal(poseOf({...location(),bike,speed:28}),null);
  rider.join({name:'Asha',room:'PEDALS'});
  other.join({name:'Arun',room:'PEDALS'});
  await until(()=>rider.getPeers().length===1 && other.getPeers().length===1);
  rider.player.bikePose={...bike,yaw:.84,first:true,latitude:500,distance:412};
  await until(()=>{
    rider.update({speed:8,yaw:-.32});other.update();
    return !!other.getPeers()[0].bike;
  });
  const peer=other.getPeers()[0];
  assert.deepEqual(peer.bike,bike);
  assert.equal(peer.yaw,.84);
  assert(!rider.setTag(true)); assert(!rider.emote('dance')); assert(rider.emote('wave'));
  rider.player.bikePose=null;
  await until(()=>{rider.update({speed:0});other.update();return peer.bike===null;});
});

test('Workout anchors follow the active station or lane, without publishing the camera or unrelated data',async t=>{
  const {participant}=await setup(t);
  const athlete=participant(),viewer=participant();
  const water={x:COURTS.swimming.x,z:COURTS.swimming.z,y:COURTS.swimming.surfaceY};
  const swim={kind:'freestyle',phase:.974,latitude:29.9,first:true,yaw:1.083};
  const clean={kind:swim.kind,phase:swim.phase};
  assert.deepEqual(poseOf({...location(),...water,workout:swim}).workout,clean);
  for(const patch of [{x:4},{indoor:'A10-gym:0'},{speed:5},{workout:null,bike:{}},
    {workout:{...swim,kind:'not-a-stroke'}},{workout:{...swim,phase:1.1}},
    {workout:{...swim,phase:null}},{seat:{...water,yaw:1}}]){
    assert.equal(poseOf({...location(),...water,workout:swim,...patch}),null);
  }
  assert(!athlete.setWorkout({...swim,...location()}));
  assert(athlete.setWorkout({...swim,...water}));
  athlete.join({name:'Tej',room:'PLAY-PARK'});
  viewer.join({name:'Diya',room:'PLAY-PARK'});
  await until(()=>athlete.getPeers().length===1&&viewer.getPeers().length===1);
  const peer=viewer.getPeers()[0];
  assert.deepEqual(peer.workout,clean);
  assert.equal(peer.x,water.x);
  assert.equal(peer.y,water.y);
  assert(Math.abs(angle(peer.yaw-swim.yaw-Math.PI))<.001);
  assert(!athlete.emote('wave'));
  assert(!athlete.setTag(true));
  assert(!athlete.sit({...location(),y:.46}));
  assert(athlete.setWorkout({...swim,...water,phase:.062,z:water.z+1.2}));
  await until(()=>{
    athlete.update();viewer.update();
    assert(peer.workout.phase>.95||peer.workout.phase<.08);
    return peer.workout.phase===.062;
  });
  for(const station of [...GYM_STATIONS,...H1_GYM_STATIONS]){
    assert(athlete.setWorkout({...station,phase:.432,y:station.height}));
    await until(()=>{athlete.update();viewer.update();return peer.workout?.kind===station.kind;});
    assert.equal(peer.y,station.height);
    assert.equal(peer.x,station.x);
  }
  const lunge=H1_GYM_STATIONS.find(s=>s.kind==='lunge');
  assert(!athlete.setWorkout({...lunge,phase:.5,y:0,side:0}));
  assert(!athlete.setWorkout({...lunge,phase:.5,y:0,x:lunge.x+5,side:1}));
  assert(athlete.setWorkout({...lunge,phase:.5,y:0,side:-1}));
  await until(()=>{athlete.update();viewer.update();return peer.workout?.side===-1;});
  assert.equal(peer.workout.kind,'lunge');
  assert(athlete.setWorkout({...lunge,phase:.5,y:0,side:1}));
  await until(()=>{athlete.update();viewer.update();return peer.workout?.side===1;});
  const opts={indoor:'A10-gym:0'};
  athlete.update(opts);
  assert.equal(athlete.getState().workout,null);
  assert(!athlete.setWorkout({...swim,...water}));
  assert(athlete.setWorkout({kind:'squat',phase:.25,x:1,y:0,z:2,yaw:0}));
  await until(()=>{athlete.update(opts);viewer.update(opts);return peer.indoor===opts.indoor&&peer.workout?.kind==='squat';});
  athlete.setWorkout(null);
  await until(()=>{athlete.update(opts);viewer.update(opts);return peer.workout===null;});
  assert.equal(peer.x,athlete.player.x);
});

test('An over shares its run total and aim without accepting indoor or out-of-bounds results',async t=>{
  const {participant}=await setup(t);
  const score={game:'cricket',time:41.3,score:36};
  assert.deepEqual(resultOf(score),score);
  assert.equal(resultOf({...score,score:0}).score,0);
  for(const v of [36.1,1.5,-1,37,null])assert.equal(resultOf({...score,score:v}),null);
  assert.equal(resultOf(score,'A10-gym:0'),null);
  const player=participant(),viewer=participant(),pitch=COURTS.cricket;
  const pose={kind:'bat',phase:.451,aim:-1,x:pitch.x,z:pitch.z,y:pitch.surfaceY,yaw:0,first:true};
  assert(!player.setWorkout({...pose,x:4}));
  assert(!player.setWorkout({...pose,aim:1.1}));
  assert(player.setWorkout(pose));
  player.join({name:'Batter',room:'CRICKET'});
  viewer.join({name:'Viewer',room:'CRICKET'});
  await until(()=>viewer.getPeers().length===1&&player.getPeers().length===1);
  const peer=viewer.getPeers()[0];
  assert.deepEqual(peer.workout,{kind:'bat',phase:.451,aim:-1});
  assert(player.setWorkout({...pose,aim:1}));
  await until(()=>{player.update();viewer.update();return peer.workout?.aim===1;});
  assert(player.submitResult(score));
  await until(()=>viewer.getState().results.length===1);
  assert.equal(viewer.getState().results[0].score,36);
});

test('Treadmill strides and one-minute scores stay in the indoor gym',async t=>{
  const {participant,openSocket}=await setup(t);
  const runner=participant(),viewer=participant();
  const game='treadmill',gym={indoor:'A10-gym:0'};
  const exercise={kind:'jog',phase:.924,x:2.42,y:.218,z:-4.91,yaw:1.57,first:true};
  const score={game,time:60,score:950};
  assert(!runner.setWorkout(exercise));
  assert.equal(resultOf(score),null);
  assert.equal(resultOf(score,'A10-games:0'),null);
  for(const [time,n] of [[59.9,0],[60,751],[60.1,1200]]){
    assert.deepEqual(resultOf({game,time,score:n},gym.indoor),{game,time,score:n});
  }
  for(const change of [{time:59.899},{time:60.101},{time:null},{score:-1},{score:1201},{score:null}]){
    assert.equal(resultOf({...score,...change},gym.indoor),null);
  }
  runner.join({name:'Runner',room:'RUN-WITH'});
  viewer.join({name:'Viewer',room:'RUN-WITH'});
  await until(()=>runner.getPeers().length===1&&viewer.getPeers().length===1);
  assert(!runner.submitResult(score));
  runner.update(gym);
  for(const patch of [{x:10.5},{z:14.1},{y:-.1},{y:3.1}]){
    assert(!runner.setWorkout({...exercise,...patch}));
  }
  assert(runner.setWorkout(exercise));
  const peer=viewer.getPeers()[0];
  await until(()=>{runner.update(gym);viewer.update(gym);return peer.workout?.kind==='jog';});
  assert.deepEqual(peer.workout,{kind:'jog',phase:.924});
  assert.equal(peer.y,exercise.y);
  assert(!runner.submitResult({...score,time:52}));
  assert(runner.submitResult(score));
  await until(()=>viewer.getState().results.length===1);
  assert.equal(viewer.getState().results[0].score,950);
  runner.update({indoor:0});
  assert.equal(runner.getState().workout,null);
  // The room must also reject scores submitted directly from another
  // area, or with impossible totals, independently of client validation.
  for(const [space,result] of [[0,score],[gym.indoor,{...score,score:1201}]]){
    const ws=openSocket();
    await once(ws,'open');
    const pose={...location(),indoor:space};
    ws.send(JSON.stringify({type:'join',room:'RUN-DIRECT',name:'Test',color:COLORS[0],pose}));
    const [welcome]=await once(ws,'message');
    assert.equal(JSON.parse(welcome).type,'welcome');
    ws.send(JSON.stringify({type:'result',result}));
    const [code]=await once(ws,'close');
    assert.equal(code,1008);
  }
});

test('a visitor who sends no outfit joins without a backpack',async t=>{
  const {openSocket,participant}=await setup(t);
  const ws=openSocket();
  await once(ws,'open');
  ws.send(JSON.stringify({type:'join',room:'WALK',name:'Guest',color:COLORS[0],pose:location()}));
  const [welcome]=await once(ws,'message');
  assert.equal(JSON.parse(welcome).type,'welcome');
  const viewer=participant();
  assert(viewer.join({room:'WALK',name:'Viewer'}));
  await until(()=>viewer.getPeers().length===1);
  assert.equal(viewer.getState().look.pack,false);
  assert.equal(viewer.getPeers()[0].look.pack,false);
  assert(viewer.setLook({pack:true}));
  assert.equal(viewer.getState().look.pack,true);
});

test('every locally selectable outfit has a unique, bounded room code and rendering flags',()=>{
  const codes=new Set(),styles=new Set();
  for(let body=0;body<LOOK_OPTIONS.body.length;body++)
  for(let pants=0;pants<LOOK_OPTIONS.pants.length;pants++)
  for(let bottom=0;bottom<LOOK_OPTIONS.bottom.length;bottom++)
  for(let skin=0;skin<LOOK_OPTIONS.skin.length;skin++){
    for(let shirt=0;shirt<LOOK_OPTIONS.shirt.length;shirt++){
      for(let hair=0;hair<LOOK_OPTIONS.hair.length;hair++){
        for(const pack of [false,true])for(const glasses of [false,true]){
          const look={body,pants,bottom,skin,shirt,hair,glasses,pack};
          const code=encodeLook(look);
          assert.deepEqual(decodeLook(code),look);
          assert.equal(decodeLook(code),decodeLook(code));
          codes.add(code);
          const {features,skin:tone}=clothing(look);
          assert.equal((features>>13)&7,shirt);
          assert.equal((features>>9)&15,hair);
          assert.equal((features>>16)&1,body);
          assert.equal((features>>17)&7,pants);
          assert.equal((features>>20)&7,bottom);
          assert.equal(Math.trunc(Math.fround(features+.5)),features);
          assert.equal(features&496,0);
          styles.add(tone+':'+features);
        }
      }
    }
  }
  assert.equal(codes.size,OUTFITS);assert.equal(styles.size,codes.size);
  for(let code=0;code<1008;code++){
    const previous=decodeLook(code);
    assert.equal(previous.hair,Math.floor(code/144));assert.equal(previous.shirt,(code>>2)%6);
    assert.equal(previous.skin,Math.floor(code/24)%6);assert.equal(previous.body,0);
  }
  for(const bad of [-1,NaN,1.5,null,'3',codes.size])assert.equal(decodeLook(bad),null);
  for(const bad of [{skin:-1},{pack:'yes'},{glasses:0},{shirt:8},{hair:10},{body:2},{bottom:8},{pants:5}]){
    assert.equal(encodeLook({...DEFAULT_LOOK,...bad}),null);
  }
});

test('wardrobe edits converge during fast changes, late arrival and reconnect',async t=>{
  const {participant,sockets}=await setup(t);
  const a=participant(),b=participant(),c=participant();
  assert(a.setLook({glasses:true,hair:4,skin:1}));
  assert(!a.setLook({hair:99}));
  assert(a.join({name:'Alice',room:'LOOKS'}));
  assert(b.join({name:'Bob',room:'LOOKS'}));
  await until(()=>a.getPeers().length===1&&b.getPeers().length===1);
  assert.deepEqual(b.getPeers()[0].look,a.getState().look);
  for(let i=0;i<115;i++){
    assert(a.setLook({shirt:i%8,hair:i%10,pack:i%2===1,body:i%2,bottom:i%8,pants:i%5,private:'discard'}));
    assert(a.setColor(COLORS[i%COLORS.length]));
    a.update({speed:0});
  }
  const match=api=>{
    const peer=api.getPeers().find(p=>p.name==='Alice');
    return peer&&peer.color===a.getState().color&&peer.look===a.getState().look;
  };
  await until(()=>match(b));
  assert.equal(Object.hasOwn(b.getPeers()[0].look,'private'),false);
  c.join({name:'Dev',room:'LOOKS'});
  await until(()=>match(c));
  const id=a.getState().id;
  sockets[0].terminate();
  await until(()=>a.getState().status==='reconnecting');
  a.setLook({hair:9,shirt:7,body:1,pants:4,bottom:7});
  await until(()=>a.getState().status==='online' && id!==a.getState().id&&match(b)&&match(c));
});

test('seat replication, disallowed poses, simultaneous claims and floor changes',async t=>{
  const anchor={x:65.31,y:.46,z:-10.12,yaw:0};
  const {participant}=await setup(t);
  const messages=[];
  const peer=name=>{const app=participant({notify:msg=>messages.push([name,msg])});return app;};
  const a=peer('A'),b=peer('B'),c=peer('C');
  const room='FLOOR',indoor='B7-class:1';
  for(const extra of [{x:70},{z:-14},{y:2.63},{yaw:NaN}]){
    assert.equal(poseOf({...location(),seat:{...anchor,...extra}}),null);
    assert.equal(a.sit({...anchor,...extra}),false);
  }
  assert.equal(poseOf({...location(),speed:.4,seat:anchor}),null);
  assert.equal(poseOf({...location(),ground:false,seat:anchor}),null);
  a.update({indoor});b.update({indoor});
  a.join({name:'A',room});b.join({name:'B',room});
  await until(()=>a.getPeers().length===1&&b.getPeers().length===1);
  for(const api of [a,b]){
    assert(api.sit({...anchor,metadata:'discard'}));
    assert.equal(api.emote('dance'),false);assert.equal(api.emote('sit'),false);
    assert.equal(api.setTag(true),false);api.update({indoor});
  }
  await until(()=>messages.some(([,msg])=>msg==='This seat is taken'));
  const [winner,loser]=a.getState().seat?[a,b]:[b,a];
  assert.equal(loser.getState().seat,null);
  await until(()=>!!loser.getPeers()[0].seat);
  assert.deepEqual(loser.getPeers()[0].seat,anchor);
  assert(winner.emote('wave'));
  await until(()=>loser.getPeers()[0].emote==='wave');
  assert(c.sit(anchor));
  c.join({name:'C',room});
  await until(()=>c.getPeers().length===2);
  assert.deepEqual(c.getState().seat,anchor);
  c.update({indoor});
  assert.equal(c.getState().seat,null);
  assert(c.sit(anchor));c.update({indoor});
  await until(()=>!c.getState().seat);
  winner.player.z+=.2;winner.update({indoor});
  assert.equal(winner.getState().seat,null);
  await until(()=>loser.getPeers().every(p=>!p.seat));
  assert(loser.sit(anchor));loser.update({indoor});
  await until(()=>winner.getPeers().some(p=>!!p.seat));
  loser.update({indoor:'B7-class:2'});
  assert.equal(loser.getState().seat,null);
});

test('real peers, private rooms, interpolation, teleports, gestures, results and host succession', async t=>{
  const {rooms,participant} = await setup(t);
  const a=participant(), b=participant(), c=participant(), d=participant();
  assert.equal(a.join({name:'Asha'}),true);
  await until(()=>a.getState().status==='online');
  assert.equal(a.getState().isHost,true);
  const room = a.getState().room;
  assert.match(room,/^[A-Z0-9]{7}$/);
  b.join({name:'Bir',room:room.toLowerCase(),color:'#ff3344'});
  c.join({name:'Deep',room:'OTHER-PARK'});
  // The room exists before the independent socket receives its welcome.
  await until(()=>a.getPeers().length===1 && b.getPeers().length===1 && rooms.roomCount===2 &&
    c.getState().status==='online');
  assert.equal(b.getPeers()[0].name,'Asha');
  assert.equal(a.getPeers()[0].color,'#ff3344');
  assert.equal(c.getPeers().length,0);
  assert.equal(c.getState().isHost,true);
  assert.equal(b.getState().isHost,false);
  assert.equal(b.recommend({theme:'night',hour:7,weather:'drizzle'}),false);
  const weather = {theme:'dawn',hour:6.25,weather:'cloudy'};
  assert(a.recommend(weather));
  assert(b.submitResult({game:'relay',time:3.46,score:80}));
  assert(b.emote('cheer'));
  assert(b.setColor('#FFFFFF'));
  await until(()=>a.getState().results.length===1 && b.getState().atmosphere && a.getPeers()[0].color==='#ffffff');
  assert.deepEqual(b.getState().atmosphere, weather);
  assert.equal(a.getState().results[0].name,'Bir');
  assert.equal(a.getState().results[0].score,80);
  assert.equal(a.getPeers()[0].emote,'cheer');
  assert.deepEqual(c.getState().results,[]);
  assert.equal(c.getState().atmosphere,null);
  b.player.x=68; b.player.z=-7; b.player.y=0.4;
  b.update({speed:4,yaw:-Math.PI+0.08});
  await until(()=>{a.update();return a.getPeers()[0].x===68;});
  assert.equal(a.getPeers()[0].z,-7);
  assert.equal(a.getPeers()[0].y,0.4);
  assert(Math.abs(angle(a.getPeers()[0].yaw+Math.PI-0.08))<0.002);
  await delay(100);
  b.player.x=-544; b.player.z=611; b.player.y=11;
  b.update({speed:0,yaw:0});
  await until(()=>{a.update();return a.getPeers()[0].x===-544;});
  b.update({speed:0,yaw:0,indoor:'B26:1'});
  await until(()=>a.getPeers()[0].indoor==='B26:1');
  assert.equal(a.getPeers()[0].space,'B26:1');
  assert.equal(b.getState().indoor,'B26:1');
  b.update({indoor:0});
  await until(()=>a.getPeers()[0].indoor===0);
  d.join({name:'New Player',room});
  await until(()=>d.getPeers().length===2);
  assert.deepEqual(d.getState().atmosphere,weather);
  assert.equal(d.getState().results[0].time,3.46);
  assert.equal(d.getPeers().find(p=>p.name==='Bir').z,611);
  a.leave();
  await until(()=>b.getState().isHost && d.getPeers().length===1);
  b.leave();
  await until(()=>d.getState().isHost && !d.getState().results.length);
  c.leave();d.leave();
  await until(()=>rooms.roomCount===0 && rooms.size===0);
});

test('only the player at a launch station can cue nearby observers',async t=>{
  const {participant,sockets}=await setup(t);
  const a=participant(),b=participant(),seen=[];
  const cue={game:'basketball',station:2,x:0,y:3.05,power:0.633,keeper:0};
  const station=STATIONS[cue.station],layout=COURTS[cue.game];
  const unwatch=b.watchShots((peer,cue)=>seen.push({id:peer.id,cue}));
  const own=[];
  a.watchShots((...args)=>own.push(args));
  assert(!a.shareShot(cue));
  a.join({name:'Shooter',room:'COURT'});
  b.join({name:'Observer',room:'COURT'});
  await until(()=>a.getPeers().length && b.getPeers().length);
  assert(!a.shareShot(cue));
  sockets[0].send(JSON.stringify({type:'shot',shot:cue}));
  Object.assign(a.player,fieldPoint(layout,station.x,station.z-layout.rimZ));
  for(const invalid of [{power:1.01},{station:1},{station:11},{x:1e9},{y:-0.5},{game:'other'}]){
    assert(!a.shareShot({...cue,...invalid}));
  }
  assert(a.shareShot({...cue,extra:'ignored'}));
  assert(a.shareShot(cue));
  await until(()=>seen.length>0);
  await delay(105);
  assert.deepEqual(seen,[{id:a.getState().id,cue}]);
  assert.deepEqual(own,[]);
  a.update({indoor:'H1-games:0'});
  assert(!a.shareShot(cue));
  unwatch();
});

test('room privacy and connection loss',async t=>{
  const {participant,sockets,rooms}=await setup(t);
  let allow=false;
  const a=participant({canShare:()=>allow});
  assert.equal(a.join({name:'Guest'}),false);
  assert.equal(sockets.length,0);
  allow=true;
  a.join({name:'Guest'});
  await until(()=>a.getState().status==='online');
  const room=a.getState().room;
  sockets[0].terminate();
  await until(()=>a.getState().status==='reconnecting');
  await until(()=>a.getState().status==='online');
  assert.equal(a.getState().room,room);
  allow=false;
  a.update();
  await until(()=>a.getState().status==='offline' && rooms.size===0);
  assert.equal(sockets.length,2);
});

test('opt-in game of tag, separate from other room members',async t=>{
  const {participant}=await setup(t);
  const [a,b,viewer]=Array.from({length:3},()=>participant());
  for(const [n,peer] of [a,b,viewer].entries()){
    Object.assign(peer.player,tagSpot(n));
    peer.join({name:'Player '+n,room:'SPORTS'});
  }
  await until(()=>[a,b,viewer].every(s=>s.getPeers().length===2));
  assert.equal(a.getState().tag,null);
  assert.equal(viewer.submitResult({game:'tag',score:60,time:60}),false);
  assert(a.setTag(true));
  await until(()=>a.getState().tag?.phase==='waiting');
  b.setTag(true);
  await until(()=>b.getState().tag?.phase==='countdown');
  assert.equal(b.getState().tag.players.length,2);
  assert(!b.getState().tag.players.some(p=>p.id===viewer.getState().id));
  if(process.env.FULL_ROUND==='1'){
    const tick=setInterval(()=>{a.update();b.update();},125);
    t.after(()=>clearInterval(tick));
    await until(()=>a.getState().tag?.phase==='playing',6000);
    const first=a.getState().tag.it;
    Object.assign(b.player,{x:a.player.x+1,z:a.player.z});
    await until(()=>a.getState().tag.it!==first);
    Object.assign(b.player,tagSpot(1));
    const second=a.getState().tag.it;
    await until(()=>a.getState().tag.phase==='result',TAG.seconds*1000+5000);
    await until(()=>a.getState().results.length===2 && viewer.getState().results.length===2);
    const scores=a.getState().results;
    assert.equal(scores.find(p=>p.id===first).score>50,true);
    assert.equal(scores.find(p=>p.id===second).score<5,true);
    assert(scores.every(p=>p.game==='tag' && p.time===TAG.seconds));
    assert.deepEqual(viewer.getState().results,scores);
  }else {
    b.leave();
    await until(()=>a.getState().tag.phase==='waiting');
    assert.equal(a.getState().tag.players.length,1);
    a.setTag(false);
    await until(()=>a.getState().tag.players.length===0);
  }
});

test('server enforces same origin, bounded messages, safe records and capacity', async t=>{
  const {endpoint,openSocket,rooms,participant}=await setup(t);
  const wrong = new WebSocket(endpoint,{origin:'http://unrelated.invalid'});
  const [error]=await once(wrong,'error');
  assert.match(error.message,/403/);
  const join={type:'join',room:'NORTH',name:'Student',color:'#ee7733',pose:location()};
  for(const bad of [{...join,name:'<b>name</b>'},{...join,pose:{...location(),x:'12'}},{...join,room:'!!!'},
    {...join,outfit:-1},{...join,outfit:'3'},{...join,outfit:OUTFITS}]) {
    const ws=openSocket();await once(ws,'open');
    ws.send(JSON.stringify(bad));const [code]=await once(ws,'close');assert.equal(code,1008);
  }
  const ws=openSocket();await once(ws,'open');
  ws.send('x'.repeat(2048));
  assert.equal((await once(ws,'close'))[0],1009);
  const api=Array.from({length:CAPACITY},(_,i)=>{
    const s=participant();s.join({name:'Peer '+i,room:'NORTH'});return s;
  });
  await until(()=>api.every(s=>s.getPeers().length===CAPACITY-1));
  const over=participant();
  over.join({name:'Extra',room:'NORTH'});
  await until(()=>over.getState().status==='error');
  assert.equal(over.getState().error,'Room is full');
  for(const s of api)s.leave();
  await until(()=>rooms.size===0 && !rooms.roomCount);
});
