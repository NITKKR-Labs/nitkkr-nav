// Room tests run in memory. The browser check exercises the real codecs and sockets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createRoomHub} from '../server/room-hub.mjs';
import {packIMA,unpackIMA} from '../src/social/voice-ima.js';
import {IMA_BYTES,VOICE_RATE,VOICE_SAMPLES,speechOf,voiceMode} from '../src/social/voice-wire.js';

const pose={x:0,y:0,z:0,speed:0,ground:true,yaw:0};
const frame={type:'speech',codec:'opus',data:'AAAA',n:1};
const fallback={type:'speech',codec:'ima',n:65535,data:Buffer.alloc(IMA_BYTES).toString('base64')};
class Socket extends EventEmitter{
  readyState=1;
  bufferedAmount=0;
  packets=[];
  send(text){this.packets.push(JSON.parse(text));}
  close(){this.readyState=3;this.emit('close');}
  terminate(){this.close();}
  request(p){this.emit('message',JSON.stringify(p),false);}
  voice(mode,opus=true){this.request({type:'voice',mode,opus});}
  get audio(){return this.packets.filter(p=>p.type==='speech');}
  get welcome(){return this.packets.find(p=>p.type==='welcome');}
}
function setup(t){
  const hub=createRoomHub();
  t.after(()=>hub.close());
  function join(room='WALK',address='local'){
    assert.ok(hub.available(address));
    const ws=new Socket();
    hub.accept(ws,address);
    ws.request({type:'join',room,name:'Player',color:'#347692',pose});
    assert.equal(ws.welcome.room,room);
    return ws;
  }
  return {hub,join};
}

test('voice needs consent on both sides and cannot cross a room boundary',t=>{
  const {join}=setup(t);
  const a=join(),b=join(),observer=join(),other=join('PARK');
  assert.deepEqual(b.welcome.voice,[]);
  b.voice('listen');other.voice('listen');
  a.voice('talk');a.request(frame);
  a.voice('listen');a.request(frame);
  assert.deepEqual(b.audio,[]);
  a.voice('talk');a.request({...frame,id:'ignored',room:'PARK',extra:true});
  const id=a.welcome.id;
  assert.deepEqual(b.audio,[{...frame,id}]);
  const late=join();
  assert.deepEqual(late.welcome.voice,[{id,mode:'talk',opus:true},{id:b.welcome.id,mode:'listen',opus:true}]);
  assert.deepEqual(late.audio,[]);
  b.voice('off');a.request(frame);
  b.voice('listen');a.voice('listen');a.request(frame);
  assert.equal(b.audio.length,1);
  for(const ws of [a,other,observer,late])assert.deepEqual(ws.audio,[]);
  a.close();
  assert.deepEqual(join().welcome.voice,[{id:b.welcome.id,mode:'listen',opus:true}]);
});

test('voice respects listener codec support, queue pressure and independent motion updates',t=>{
  const {join}=setup(t);
  const a=join(),b=join(),portable=join();
  a.voice('listen');a.voice('talk');b.voice('listen');portable.voice('listen',false);
  a.request(frame);
  assert.equal(b.audio.length,1);
  assert.equal(portable.audio.length,0);
  b.bufferedAmount=9000;
  a.request(fallback);
  assert.equal(b.audio.length,1);
  assert.deepEqual(portable.audio,[{...fallback,id:a.welcome.id}]);
  b.bufferedAmount=0;
  for(let i=0;i<40;i++)a.request(frame);
  assert.ok(b.audio.length>1&&b.audio.length<40);
  a.request({type:'pose',pose});
  a.request({type:'gesture',id:'wave'});
  assert.equal(a.readyState,1);
  assert.ok(b.packets.some(p=>p.type==='gesture'&&p.emote==='wave'));
  a.voice('off');
  assert.deepEqual(b.packets.at(-1),{type:'voice',mode:'off',id:a.welcome.id,opus:true});
});

test('a full lobby supports 64 independent groups of four and releases empty rooms',t=>{
  const {hub,join}=setup(t);
  const peers=Array.from({length:256},(_,i)=>{
    const address='local'+Math.floor(i/32);
    const peer=join('ROOM'+Math.floor(i/4),address);
    peer.voice('listen');
    if(i%32===31)assert.equal(hub.available(address),false);
    return peer;
  });
  assert.equal(hub.roomCount,64);
  assert.equal(hub.available('extra'),false);
  for(let i=0;i<peers.length;i+=4){
    peers[i].voice('talk');
    peers[i].request(frame);
  }
  for(const [i,p] of peers.entries()){
    assert.deepEqual(p.audio,i%4?[{...frame,id:peers[i-i%4].welcome.id}]:[]);
    p.close();
  }
  assert.equal(hub.size,0);assert.equal(hub.roomCount,0);
  assert.deepEqual(join('ROOM0','local0').welcome.voice,[]);
});

test('portable audio reconstructs individual frames inside the 1 KiB limit',()=>{
  const pcm=Float32Array.from({length:VOICE_SAMPLES},(_,i)=>.45*Math.sin(2*Math.PI*440*i/VOICE_RATE));
  const encoded=packIMA(pcm),decoded=unpackIMA(encoded);
  const signal=pcm.reduce((s,v)=>s+v*v,0);
  const noise=pcm.reduce((s,v,i)=>s+(decoded[i]-v)**2,0);
  assert.ok(10*Math.log10(signal/noise)>30);
  assert.equal(encoded.length,IMA_BYTES);
  assert.equal(decoded.length,VOICE_SAMPLES);
  const packet={...fallback,data:Buffer.from(encoded).toString('base64')};
  assert.ok(speechOf(packet));
  assert.ok(Buffer.byteLength(JSON.stringify(packet))<=1024);
  assert.equal(unpackIMA(encoded.subarray(1)),null);
  encoded[2]=89;
  assert.equal(unpackIMA(encoded),null);
});

test('invalid audio and control fields are ignored',()=>{
  for(const p of [{mode:'talk',opus:1},{mode:'share',opus:true},null])assert.equal(voiceMode(p),null);
  for(const p of [{...frame,n:-1},{...frame,n:65536},{...frame,n:.5},{...frame,data:'=A=='},
    {...frame,data:'xxx'},{...frame,data:'A'.repeat(964)},{...frame,codec:'ima'},
    {...frame,codec:'other'},{...fallback,data:fallback.data.slice(1)},null])assert.equal(speechOf(p),null);
});
