// Probe the player's actual skinned joints and the shared room vocabulary.
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WebSocket} from 'ws';
import {rig,anchor,joints as bind} from './student-fixture.mjs';
import {createCampusServer} from '../server/index.mjs';
import {CHANNEL,EMOTES,gesture} from '../src/social/protocol.js';
import {DEFAULT_LOOK,LOOK_OPTIONS,clothing,decodeLook,defaultOutfit,encodeLook} from '../src/social/appearance.js';
import {gestureExpression} from '../src/social/face.js';
import {createSession} from '../src/social/session.js';

const additions=['namaste','highfive','beckon','peace','laugh','stretch'];
const player={x:65,y:0,z:-10,ground:true,yaw:0,speed:0};
const data=new Float32Array(rig.rowSize);
function sample(emote,t,opts={}){
  rig.write({...player,phase:.43,emote,until:gesture(emote)?.seconds??0,...opts},t,data,0);
}
const at=name=>anchor(data,name);

async function room(t){
  const campus=createCampusServer(),sessions=[],sockets=[];
  campus.server.listen(0,'127.0.0.1');
  await once(campus.server,'listening');
  const host='127.0.0.1:'+campus.server.address().port;
  const openSocket=()=>{
    const ws=new WebSocket('ws://'+host+CHANNEL,{origin:'http://'+host});
    sockets.push(ws);
    return ws;
  };
  const participant=()=>{
    const s=createSession({player,openSocket});
    sessions.push(s);
    return s;
  };
  t.after(async()=>{
    for(const s of sessions)s.dispose();
    for(const ws of sockets)ws.terminate();
    await new Promise(resolve=>campus.close(resolve));
  });
  return {openSocket,participant};
}
async function until(fn){
  const deadline=Date.now()+4000;
  while(!fn()&&Date.now()<deadline)await delay(10);
  assert.ok(fn(),String(fn));
}

test('The new gestures travel between real peers and preserve the original room vocabulary',async t=>{
  assert.equal(new Set(EMOTES.map(g=>g.id)).size,EMOTES.length);
  for(const id of ['wave','cheer','dance','point','clap','sit',...additions])assert.ok(gesture(id));
  assert.equal(gesture('unlisted'),undefined);
  const {participant}=await room(t);
  const moves=[...additions,'slide','footwork','flair'];
  const sessions=['Reader',...moves].map(name=>{
    const session=participant();
    assert.ok(session.join({name,room:'GREETINGS'}));
    return session;
  });
  const [reader,...actors]=sessions;
  await until(()=>sessions.every(s=>s.getPeers().length===actors.length));
  actors.forEach((s,i)=>assert.ok(s.emote(moves[i])));
  await until(()=>reader.getPeers().every(p=>p.emote===p.name));
  for(const peer of reader.getPeers()){
    const source=actors.find(a=>a.getState().id===peer.id).getState();
    assert.ok(Math.abs(peer.until-source.until)<.5);
  }
});

test('Numbered faces share the outfit code and flags, without changing old saves',()=>{
  const profiles=new Set();
  assert.deepEqual(decodeLook(defaultOutfit,0),DEFAULT_LOOK);
  assert.equal(decodeLook(defaultOutfit),decodeLook(defaultOutfit,0));
  for(const body of [0,1])for(let face=0;face<LOOK_OPTIONS.face.length;face++){
    const base={...DEFAULT_LOOK,body},look={...base,face};
    const code=encodeLook(look),decoded=decodeLook(code,face);
    assert.equal(code,encodeLook(base));
    assert.deepEqual(decoded,face?look:base);
    assert.equal(decodeLook(code,face),decoded);
    const style=clothing(look);
    assert.equal(style,clothing(decoded));
    assert.equal(style.features,clothing(base).features);
    if(face){
      assert(style.profile.length===4&&style.profile.every(v=>v>=-1&&v<=1));
      assert.ok(Object.isFrozen(style.profile));
      profiles.add(style.profile.join(','));
    }else assert.equal(style.profile,undefined);
  }
  assert.equal(profiles.size,LOOK_OPTIONS.face.length-1);
  for(const face of [-1,2.7,'1',null,true,[],{},NaN,LOOK_OPTIONS.face.length]){
    assert.equal(encodeLook({...DEFAULT_LOOK,face}),null);
    assert.equal(decodeLook(defaultOutfit,face),null);
  }
});

test('Older room packets and the optional face index coexist on join, edit and reset',async t=>{
  const {participant,openSocket}=await room(t);
  const actor=participant(),reader=participant();
  assert.ok(actor.setLook({face:4}));
  assert.ok(!actor.setLook({face:9}));
  assert.ok(actor.join({name:'Actor',room:'STUDIO'}));
  await until(()=>actor.getState().status==='online');
  const legacy=openSocket();
  await once(legacy,'open');
  const join={type:'join',name:'Visitor',room:'STUDIO',color:'#ee7733',pose:player,outfit:defaultOutfit};
  legacy.send(JSON.stringify(join));
  const [welcome]=await once(legacy,'message');
  const {peers}=JSON.parse(welcome);
  assert.equal(peers[0].face,4);
  assert.deepEqual(decodeLook(peers[0].outfit),DEFAULT_LOOK);
  assert.ok(reader.join({name:'Reader',room:'STUDIO'}));
  await until(()=>reader.getPeers().length===2);
  const current=reader.getPeers().find(p=>p.name==='Actor');
  const previous=reader.getPeers().find(p=>p.name==='Visitor');
  assert.equal(current.look,actor.getState().look);
  assert.deepEqual(previous.look,DEFAULT_LOOK);
  legacy.send(JSON.stringify({type:'color',color:'#ff7711',outfit:encodeLook({...DEFAULT_LOOK,hair:4})}));
  for(const face of [2,5,1])assert.ok(actor.setLook({face}));
  await until(()=>previous.look.hair===4&&current.look.face===1);
  assert.equal(previous.look.face,undefined);
  assert.ok(actor.setLook({face:0}));
  await until(()=>current.look.face===undefined);
  assert.equal(current.look,decodeLook(defaultOutfit));
  for(const bad of [{...join,face:LOOK_OPTIONS.face.length},{type:'color',color:join.color,face:'2'}]){
    const ws=openSocket();await once(ws,'open');
    if(bad.type==='color'){
      ws.send(JSON.stringify(join));
      await once(ws,'message');
    }
    ws.send(JSON.stringify(bad));
    assert.equal((await once(ws,'close'))[0],1008);
  }
});

test('Face movements follow the gesture clock, ease back to rest and accent the laugh',()=>{
  const rest=.413;
  const mood=(emote,t,offset=0)=>gestureExpression({emote,until:offset+gesture(emote).seconds},offset+t,rest);
  for(const {id,seconds} of EMOTES){
    let last=rest;
    for(let frame=0;frame<=Math.ceil(seconds*90);frame++){
      const t=frame/90,value=mood(id,t);
      assert(value>=0&&value<=1);
      assert(Math.abs(value-last)<.05);
      assert(Math.abs(value-mood(id,t,610))<1e-10);
      last=value;
    }
    assert.equal(mood(id,-.1),rest);
    assert.equal(mood(id,seconds),rest);
  }
  assert(mood('laugh',1.13)>mood('laugh',1.315)+.14);
  assert(mood('cheer',1)>mood('namaste',1)+.3);
  assert(mood('stretch',2.6)<rest);
  assert.equal(gestureExpression({emote:'wave'},0,rest),rest);
  assert.equal(gestureExpression({emote:'unknown',until:1},0,rest),rest);
});

test('Respect bikes, seats, workouts, the goalkeeper and match poses',()=>{
  for(const id of additions){
    const riding=createSession({player:{...player,bikePose:{}}});
    assert.equal(riding.emote(id),false);
    assert.ok(riding.emote('wave'));
    const seated=createSession({player});
    assert.ok(seated.sit({...player,y:.46}));
    assert.equal(seated.emote('dance'),false);
    assert.equal(seated.emote('sit'),false);
    assert.ok(seated.emote(id));
    for(const opts of [{bike:{crank:.21}},{workout:{kind:'trap',phase:.34}},{team:true},
      {keeper:true,side:1,dive:.71,high:1},{sport:'basketball',shotAge:.02}]){
      sample(null,1,opts);
      const base=data.slice();
      sample(id,1,opts);
      assert.deepEqual(data,base);
    }
    seated.dispose();riding.dispose();
  }
});

test('Walking, running, sprinting and jumping keep the original stride under the upper body',()=>{
  const joints=['pelvis',...['thigh','calf','foot','ball'].flatMap(name=>[name+'_l',name+'_r'])];
  for(const id of additions)for(const speed of [1.2,4,7])for(const ground of [true,false]){
    for(let n=0;n<18;n++){
      const t=(n+.5)/18*gesture(id).seconds,opts={speed,ground,phase:(.32+t*speed*.33)%1};
      sample('rest',t,opts);
      const base=joints.map(at);
      sample(id,t,opts);
      assert.ok(data.every(Number.isFinite));
      joints.forEach((name,i)=>assert.ok(at(name).distanceTo(base[i])<1e-6,id+' '+name));
    }
  }
});

test('Hands ease in and out, with the same feet and seat anchors through the gesture',()=>{
  const points=['Head','hand_l','hand_r','lowerarm_l','lowerarm_r','middle_04_leaf_l','middle_04_leaf_r','calf_l','calf_r'];
  for(const id of additions)for(const seat of [null,{}]){
    const duration=gesture(id).seconds,steps=Math.ceil(duration*90);
    let previous;
    for(let n=0;n<=steps;n++){
      // Sample the exact endpoint, including 3.4 s (multiplying before
      // dividing lands a fraction of a tick inside the final gesture).
      const t=duration*(n/steps),opts={seat,phase:(.61+t*.33)%1};
      // An unknown id bypasses the ambient gaze sampler for the baseline.
      sample('rest',t,opts);
      const left=at('foot_l'),right=at('foot_r');
      const rest=n===0||n===steps?data.slice():null;
      sample(id,t,opts);
      if(rest)assert.deepEqual(data,rest);
      assert.ok(data.every(Number.isFinite));
      assert.ok(at('foot_l').distanceTo(left)<.001&&at('foot_r').distanceTo(right)<.001,id);
      if(seat)assert.ok(Math.abs(at('pelvis').y-.58)<.001);
      const frame=points.map(at);
      if(previous)frame.forEach((p,i)=>assert.ok(p.distanceTo(previous[i])<.065,id+' '+points[i]+' at '+t));
      previous=frame;
    }
  }
});

test('Palms meet for a bow or a shared high five, and the peace sign curls the last two fingers',()=>{
  sample('namaste',.53);
  const up=at('Head');
  sample('namaste',1.6);
  assert.ok(at('Head').z>up.z+.1&&at('Head').y<up.y-.04);
  assert.ok(at('middle_04_leaf_l').distanceTo(at('middle_04_leaf_r'))<.023);
  sample('highfive',1.4);
  const palm=at('middle_01_r');
  assert.ok(palm.y>1.8&&Math.abs(palm.x)<.015&&Math.abs(palm.z-.5)<.023);
  assert.ok(at('index_01_r').x>at('pinky_01_r').x);
  sample('peace',1);
  assert.ok(at('middle_04_leaf_r').distanceTo(at('index_04_leaf_r'))>.066);
  for(const name of ['index','middle','ring','pinky']){
    const reach=at(name+'_01_r').distanceTo(at(name+'_04_leaf_r'));
    const length=bind[rig.index[name+'_01_r']].distanceTo(bind[rig.index[name+'_04_leaf_r']]);
    assert.ok(name==='index'||name==='middle'?reach>.96*length:reach<.65*length);
  }
});

test('Beckoning draws the hand back three times, a laugh rocks the shoulders, and a stretch changes sides',()=>{
  for(let i=0;i<3;i++){
    sample('beckon',.46+i*.683);
    const forward=at('middle_04_leaf_r');
    sample('beckon',.79+i*.683);
    assert.ok(forward.z-at('middle_04_leaf_r').z>.35);
  }
  sample('laugh',1.13);
  const down=at('Head');
  assert.ok(at('middle_04_leaf_r').distanceTo(down)<.18);
  assert.ok(at('hand_l').y<1.2);
  sample('laugh',1.315);
  assert.ok(at('Head').y>down.y+.035);
  sample('stretch',1.8);
  const left=at('hand_l'),right=at('hand_r');
  sample('stretch',3.84);
  assert.ok(left.y>1.97&&right.y>1.97);
  assert.ok(at('hand_l').x>left.x+.26&&at('hand_r').x>right.x+.26);
});
