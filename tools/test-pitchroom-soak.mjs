// One complete wall-clock game with real peer sockets. Run explicitly
// when exercising room load, substitution, reconnection or scheduling.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {attachRooms} from '../server/rooms.mjs';
import {createSession} from '../src/social/session.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';
import {CHANNEL} from '../src/social/protocol.js';
import {readFrame} from '../src/social/pitch-wire.js';

// Optional local Pages emulator. Keep the load test on loopback.
const port=Number(process.env.LOCAL_PAGES_PORT);
const server=port?null:createServer(),rooms=server?attachRooms(server):null;
if(server){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
}
const host='127.0.0.1:'+(port||server.address().port);
const peers=[];
const reference=new Map();
const messages=[];
let bytes=0,pitchBytes=0,kicks=0;
const wait=async(fn,limit=4)=>{
  const t=performance.now()+limit*1000;
  while(!fn()){
    if(performance.now()>=t)throw Error('Timeout '+String(fn));
    await delay(15);
  }
};
function create(i){
  const peer={player:{x:70,y:.032,z:-260,yaw:0},frames:0,sounds:0,last:0,active:false};
  const session=createSession({
    player:peer.player,
    openSocket(){
      const ws=peer.socket=new WebSocket('ws://'+host+CHANNEL,{origin:'http://'+host});
      ws.on('message',data=>{
        const p=JSON.parse(data.toString());
        bytes+=data.length;
        if(p.type!=='pitch')return;
        pitchBytes+=data.length;
        if(!p.f||p.game!==1)return;
        const state=readFrame(p.f);
        assert.ok(state);
        assert.ok(state.time>peer.last);
        peer.frames++;
        peer.last=state.time;
        const raw=data.toString(),f=reference.get(state.time);
        if(f)assert.equal(raw,f);
        else{
          reference.set(state.time,raw);
          if(p.e)messages.push(...p.e);
          if(state.phase==='done')console.log('Final score',state.score);
        }
      });
      return ws;
    },
  });
  peer.session=session;
  peer.id=()=>session.getState().id;
  peer.pitch=session.pitch;
  peer.join=()=>{
    assert.ok(peer.pitch.join());
    peer.active=true;
  };
  peer.leave=()=>{
    peer.active=false;
    peer.pitch.leave();
  };
  peer.update=()=>{
    const sample=peer.pitch.sample();
    if(!sample)return;
    peer.sounds+=sample.events.length;
    const {state:s,me:k}=sample;
    if(k>=0&&s.phase!=='done'){
      const p=s.players[k],team=p.team,sign=team?1:-1;
      const owned=s.owner===k,have=s.owner>=0&&s.players[s.owner].team===team;
      let x=s.ball.x,z=s.ball.z,action=null;
      if(owned){
        x=-4+2*Math.sin(s.time*1.62);
        z=team?41:-3;
        const range=Math.abs(z-p.z);
        if(range<15)action='shoot';
        else if(Math.floor(s.time*3)%7===0&&range>22)action='pass';
      }else if(k%4===0){
        x=-4+.18*(s.ball.x+4);
        z=team?-1:39;
      }else if(have||(k%4!==1&&Math.abs(s.ball.z-p.z)>7)){
        x=-4+[0,3,8,-7][k%4]*sign;
        z=Math.max(2,Math.min(36,s.ball.z+sign*[0,7,4,-6][k%4]));
      }else if(Math.hypot(x-p.x,z-p.z)<1.45)action='tackle';
      if((peer.next??0)>s.time)action=null;
      if(action){peer.next=s.time+.32;kicks+=Number(action!=='tackle');}
      const d=Math.max(1,Math.hypot(x-p.x,z-p.z));
      peer.pitch.input({x:(x-p.x)/d,z:(z-p.z)/d,run:d>4,action});
      Object.assign(peer.player,fieldPoint(COURTS.football,p.x,p.z));
      session.update({speed:p.speed,yaw:p.yaw-COURTS.football.yaw*Math.PI/180});
    }else session.update({speed:0});
  };
  peers.push(peer);
  assert.ok(session.join({name:'Player '+i,room:'FLOODLIGHTS'}));
  return peer;
}
try{
  for(let i=0;i<10;i++)create(i);
  await wait(()=>peers.every(p=>p.session.getState().peers.length===9));
  const first=peers[0],last=peers[9],oldId=first.id();
  const start=performance.now();
  for(const p of peers.slice(0,8)){
    p.join();
    await wait(()=>p.pitch.me>=0);
  }
  await wait(()=>last.pitch.sample()?.slots.every(Boolean));
  const actions=[
    [6,()=>first.socket.terminate()],
    [9,()=>{
      assert.ok(first.id()&&first.id()!==oldId);
      assert.equal(first.pitch.me,-1);
      assert.equal(first.pitch.status,'spectating');
      first.join();
    }],
    [18,()=>{assert.equal(first.pitch.me,1);peers[6].leave();peers[7].leave();}],
    [35,()=>{peers[8].join();peers[9].join();}],
    [46,()=>{assert.ok([0,4].includes(last.pitch.me));peers[2].leave();peers[3].leave();}],
    [64,()=>{peers[4].leave();peers[5].leave();peers[8].leave();peers[9].leave();}],
  ];
  while(last.last<90){
    for(const p of peers)p.update();
    if(actions[0]?.[0]<=last.last){
      const [when,action]=actions.shift();
      action();
      console.log('Lineup at',when+'s',peers.filter(p=>p.pitch.me>=0).map(p=>p.pitch.me));
    }
    assert.ok(performance.now()<start+110000,'Session stalled');
    await delay(30);
  }
  await wait(()=>peers.every(p=>p.last===90));
  const wall=(performance.now()-start)/1000;
  for(const p of peers)p.update();
  assert.ok(reference.size>1250);
  assert.equal(actions.length,0);
  assert.ok(messages.some(e=>e.type==='kick'));
  assert.ok(messages.some(e=>e.type==='done'));
  assert.equal(first.pitch.status,'done');
  assert.equal(peers[1].pitch.status,'done');
  assert.equal(last.frames,reference.size);
  assert.equal(peers[1].frames,reference.size);
  assert.ok(peers.every(p=>p.session.getState().results.length===0&&p.session.getState().status==='online'));
  const frozen=peers[1].pitch.sample().state;
  first.join();
  await wait(()=>first.pitch.sample()?.game===2);
  assert.equal(peers[1].pitch.sample().game,1);
  assert.deepEqual(peers[1].pitch.sample().state.score,frozen.score);
  first.leave();
  await wait(()=>last.pitch.sample()===null);
  const end=pitchBytes;
  await delay(400);
  assert.equal(pitchBytes,end);
  console.log({
    wallSeconds:+wall.toFixed(2),snapshots:reference.size,
    pitchPerClientBytesPerSec:Math.round(end/peers.length/wall),
    allBytesPerClientPerSec:Math.round(bytes/peers.length/wall),
    kicks,cues:messages.length,hostMigrated:peers[1].session.getState().isHost,
  });
}finally{
  for(const p of peers)p.session.dispose();
  rooms?.close();
  if(server)await new Promise(resolve=>server.close(resolve));
}
