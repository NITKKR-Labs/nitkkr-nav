// Small ephemeral rooms for the campus walk. No accounts, durable identifiers, position logs,
// ambient traffic or third-party relay. A room disappears when the last person disconnects.
import {randomBytes, randomInt} from 'node:crypto';
import {createTagRound} from './tag.mjs';
import {createPitchRound} from './pitch.mjs';
import {PITCH_HZ} from '../src/social/pitch-wire.js';
import {VOICE_HZ,voiceMode,speechOf} from '../src/social/voice-wire.js';
import {decodeLook,defaultOutfit} from '../src/social/appearance.js';
import {CAPACITY, NETWORK_HZ, atmosphereOf, atStation, colorHex, gesture, nameOf, poseOf, resultOf, roomCode, seatsOverlap, shotOf} from '../src/social/protocol.js';

const MAX_CLIENTS = 256;
const MAX_ADDRESS = 32;
const MAX_OUTBOX = 128 * 1024;
const INVITE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const invite = () => Array.from({length: 7}, () => INVITE[randomInt(INVITE.length)]).join('');
const OPEN=1;
function emitTo(client, packet) {
  const ws = client.socket;
  if (ws.readyState !== OPEN || client.closing) return;
  if (ws.bufferedAmount > MAX_OUTBOX) return ws.terminate();
  ws.send(packet);
}

function publish(room, message, exclude) {
  const packet = JSON.stringify(message);
  for (const client of room.clients.values()) if (client !== exclude) emitTo(client, packet);
}

function record(c,r) {
  const room=c.room;
  const entry={id:c.id,name:c.member.name,color:c.member.color,...r};
  room.results=room.results.filter(t=>t.id!==c.id || t.game!==r.game).slice(-63);
  room.results.push(entry);
  publish(room,{type:'result',entry});
}

// New connections can send up to 32 packets in a burst, then 20 per second. Positions are
// coalesced at NETWORK_HZ. Gestures and board changes have independent, tighter bounds.
function takeToken(client, now, rate=20, burst=32) {
  client.tokens = Math.min(burst, client.tokens + (now - client.refill) * rate/1000);
  client.refill = now;
  if (client.tokens < 1) return false;
  client.tokens--;
  return true;
}

// The Node server and the Pages room worker share a single in-memory
// ruleset. The socket adapter provides events, basic send and close,
// and optional transport pings on Node.
export function createRoomHub({onEmpty=()=>{}}={}) {
  const rooms = new Map();
  const clients = new Set();
  const addresses = new Map();
  const games=new Set();
  let pitchTick=null;

  // No football timer, simulation or updates until someone opts in.
  function releasePitch(room){
    games.delete(room);
    room.pitch=null;
    if(!games.size&&pitchTick){clearInterval(pitchTick);pitchTick=null;}
  }
  function leavePitch(c){
    const room=c.room;
    if(room.pitch?.leave(c)&&!room.pitch.size)releasePitch(room);
  }
  function joinPitch(c,t){
    const room=c.room;
    if(!room.pitch){
      room.round=(room.round||0)+1;
      const weather=room.atmosphere?.weather;
      const wet=weather==='storm'?1:weather==='rain'?.8:weather==='after'?.4:0;
      room.pitch=createPitchRound({
        game:room.round,start:t,wet,
        emit:(peer,p)=>emitTo(peer,JSON.stringify(p)),
        publish:p=>publish(room,p),
      });
      games.add(room);
      if(!pitchTick){
        pitchTick=setInterval(()=>{
          const time=performance.now()/1000;
          for(const group of games){
            group.pitch.advance(time);
            if(!group.pitch.size)releasePitch(group);
          }
        },1000/PITCH_HZ);
        pitchTick.unref?.();
      }
    }
    if(room.pitch.join(c,t))room.tag?.leave(c,t);
  }

  function available(address) {
    return clients.size < MAX_CLIENTS && (addresses.get(address) ?? 0) < MAX_ADDRESS;
  }

  function refuse(c, error) {
    if (c.closing) return;
    if (c.socket.readyState === OPEN) emitTo(c, JSON.stringify({type:'error',error}));
    c.closing = true;
    c.socket.close(1008, error);
  }

  // The chair itself is the reservation. Because a room is ordered by one
  // server, simultaneous claims settle before the next 12 Hz broadcast.
  // Standing up or leaving a room releases it without a reservation table.
  function place(c,pose){
    if(!pose.seat)return null;
    for(const peer of c.room.clients.values()){
      if(peer===c || peer.closing || peer.member.indoor!==pose.indoor)continue;
      if(seatsOverlap(peer.member.seat,pose.seat)){
        const taken={type:'seatTaken',seat:pose.seat,indoor:pose.indoor};
        pose.seat=null;
        return taken;
      }
    }
    return null;
  }

  function join(c, packet) {
    const room = roomCode(packet.room);
    const name = nameOf(packet.name);
    const color = colorHex(packet.color);
    const pose = poseOf(packet.pose);
    const outfit=packet.outfit??defaultOutfit,face=packet.face;
    if ((!room && packet.room !== '') || !name || !color || !pose || !decodeLook(outfit,face)) return refuse(c,'Invalid join details');
    let code = room;
    if (!code) do { code = invite(); } while (rooms.has(code));
    let group = rooms.get(code);
    if (!group) {
      group = {code,clients:new Map(),hostId:c.id,atmosphere:null,results:[]};
      rooms.set(code, group);
    }
    if (group.clients.size >= CAPACITY) return refuse(c,'Room is full');
    clearTimeout(c.joinDeadline);
    c.room = group;
    const taken=place(c,pose);
    c.member = {id:c.id,name,color,outfit,face,...pose};
    c.lastPose = performance.now()/1000;
    const peers = Array.from(group.clients.values(), other => other.member);
    const voice=[];
    for(const other of group.clients.values())if(other.voice)voice.push({id:other.id,...other.voice});
    group.clients.set(c.id, c);
    emitTo(c, JSON.stringify({type:'welcome', id:c.id,room:code,capacity:CAPACITY,
      hostId:group.hostId, atmosphere:group.atmosphere,results:group.results,peers,voice}));
    if(taken)emitTo(c,JSON.stringify(taken));
    group.pitch?.welcome(c);
    publish(group, {type:'enter',peer:c.member}, c);
  }

  function handle(c, bytes, binary) {
    if (c.closing) return;
    const now = performance.now();
    if (binary) return refuse(c,'Text only');
    let p;
    try { p = JSON.parse(bytes.toString('utf8')); }
    catch { return refuse(c, 'Invalid message'); }
    if (!p || !Object.hasOwn(p,'type')) return refuse(c, 'Unknown message');
    // Audio is ephemeral. Only a live mic gets this separate budget.
    // Drop late packets instead of letting audio queue behind gameplay.
    if(p.type==='speech' && c.voice?.mode==='talk'){
      if(!takeToken(c.audio,now,VOICE_HZ+1,5))return;
      const frame=speechOf(p);
      if(!frame || (frame.codec==='opus'&&!c.voice.opus))return;
      let packet;
      for(const peer of c.room.clients.values()){
        if(peer===c || !peer.voice || peer.socket.bufferedAmount>8192)continue;
        if(frame.codec==='opus'&&!peer.voice.opus)continue;
        packet??=JSON.stringify({type:'speech',id:c.id,...frame});
        emitTo(peer,packet);
      }
      return;
    }
    // Stick packets have a separate budget only while assigned a slot.
    // Normal poses, joins and gestures keep their original rate limit.
    const command=p.type==='pitch' && p.cmd!==undefined && c.room?.pitch?.has(c);
    if (!(command?takeToken(c.stick,now,PITCH_HZ+5,10):takeToken(c,now)))return refuse(c,'Too many updates');
    if (!c.room) return p.type === 'join' ? join(c,p) : refuse(c,'Join first');
    const room = c.room;
    switch (p.type) {
      case 'voice': {
        const info=voiceMode(p);
        if(!info || (info.mode==='talk'&&!c.voice))return;
        if(info.mode===(c.voice?.mode??'off') && (!c.voice||c.voice.opus===info.opus))return;
        c.voice=info.mode==='off'?null:info;
        publish(room,{type:'voice',id:c.id,...info},c);
        break;
      }
      case 'speech':return; // Not subscribed or already muted.
      case 'pose': {
        const pose = poseOf(p.pose);
        if (!pose) return refuse(c, 'Invalid position');
        const taken=place(c,pose);
        if(taken)emitTo(c,JSON.stringify(taken));
        Object.assign(c.member, pose);
        c.lastPose = now/1000;
        if(pose.bike || pose.seat || pose.workout)room.tag?.leave(c,c.lastPose);
        c.dirty = true;
        break;
      }
      case 'color': {
        const color = colorHex(p.color);
        const outfit=p.outfit??c.member.outfit;
        const face=p.face===undefined?c.member.face:p.face;
        if (!color || !decodeLook(outfit,face)) return refuse(c,'Invalid appearance');
        c.member.color = color;
        c.member.outfit=outfit;
        c.member.face=face;
        c.dirty = true;
        break;
      }
      case 'gesture': {
        const g = gesture(p.id);
        if (!g) return refuse(c,'Unknown gesture');
        if(c.member.workout || c.member.bike && g.id!=='wave')return;
        if(c.member.seat && (g.dance||g.id==='sit'||g.id==='dance'))return;
        if (now < c.nextGesture) return;
        c.nextGesture = now + 350;
        publish(room,{type:'gesture',id:c.id,emote:g.id},c);
        break;
      }
      case 'atmosphere': {
        if (room.hostId !== c.id) return;
        const a = atmosphereOf(p.atmosphere);
        if (!a) return refuse(c,'Invalid atmosphere');
        if (now < c.nextAtmosphere) return;
        c.nextAtmosphere = now + 200;
        room.atmosphere = a;
        publish(room,{type:'atmosphere',atmosphere:a});
        break;
      }
      case 'result': {
        const r = resultOf(p.result,c.member.indoor);
        if (!r) return refuse(c,'Invalid result');
        if (r.game==='tag' || r.game==='room-football' || r.game==='fours' || now < c.nextResult) return;
        c.nextResult = now + 350;
        record(c,r);
        break;
      }
      case 'shot': {
        const shot=shotOf(p.shot);
        if (!shot) return refuse(c,'Invalid shot');
        if (now<c.nextShot || !atStation(c.member,shot) || now/1000-c.lastPose>3) return;
        c.nextShot=now+900;
        publish(room,{type:'shot',id:c.id,shot},c);
        break;
      }
      case 'pitch': {
        if(p.cmd!==undefined){
          if(room.pitch&&!room.pitch.command(c,p.cmd,now/1000))return refuse(c,'Invalid football input');
        }else if(p.join===true)joinPitch(c,now/1000);
        else if(p.join===false)leavePitch(c);
        else return refuse(c,'Invalid football request');
        break;
      }
      case 'tag': {
        if(typeof p.active!=='boolean')return refuse(c,'Invalid tag status');
        if(p.active) {
          if(c.member.bike||c.member.seat||c.member.workout)return;
          leavePitch(c);
          room.tag??=createTagRound({broadcast:tag=>publish(room,{type:'tag',tag}),result:record});
          room.tag.enroll(c,now/1000);
        } else room.tag?.leave(c,now/1000);
        break;
      }
      default: return refuse(c,'Unknown message');
    }
  }

  function accept(socket, address) {
    const c = {
      socket, id:randomBytes(8).toString('hex'), closing:false, alive:true, room:null, member:null, dirty:false,
      stick:{tokens:10,refill:performance.now()},
      voice:null,audio:{tokens:5,refill:performance.now()},
      tokens:32, refill:performance.now(), nextGesture:0, nextAtmosphere:0, nextResult:0, nextShot:0,
    };
    clients.add(c);
    if(clients.size===1)startTimers();
    addresses.set(address, (addresses.get(address) ?? 0) + 1);
    c.joinDeadline = setTimeout(() => refuse(c,'Join timed out'), 8500);
    c.joinDeadline.unref?.();
    c.seen=performance.now();
    socket.on('pong', () => { c.alive = true; });
    socket.on('message', (data, binary) => {
      c.seen=performance.now();
      handle(c, data, binary);
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      clearTimeout(c.joinDeadline);
      if(!clients.delete(c))return;
      if(!clients.size){stopTimers();onEmpty();}
      const left = (addresses.get(address) ?? 1) - 1;
      if (left > 0) addresses.set(address, left);
      else addresses.delete(address);
      const room = c.room;
      if (!room) return;
      room.clients.delete(c.id);
      leavePitch(c);
      if (!room.clients.size) return void rooms.delete(room.code);
      room.tag?.leave(c,performance.now()/1000);
      if (room.hostId === c.id) room.hostId = room.clients.keys().next().value;
      room.results = room.results.filter(t => t.id !== c.id);
      publish(room,{type:'exit', id:c.id, hostId:room.hostId});
    });
  }

  let broadcast=null,heartbeat=null;
  function startTimers() {
    broadcast=setInterval(sendChanges,Math.round(1000/NETWORK_HZ));
    heartbeat=setInterval(checkConnections,20000);
    broadcast.unref?.();heartbeat.unref?.();
  }
  function stopTimers() {
    clearInterval(broadcast);clearInterval(heartbeat);
    broadcast=heartbeat=null;
  }
  function sendChanges() {
    for (const group of rooms.values()) {
      let people;
      for (const c of group.clients.values()) if (c.dirty) {
        (people ??= []).push(c.member);
        c.dirty = false;
      }
      if (people && group.clients.size > 1) publish(group,{type:'poses',people});
      if (group.tag?.size) group.tag.advance(performance.now()/1000);
    }
  }
  function checkConnections() {
    const now=performance.now();
    for (const client of clients) {
      const socket=client.socket;
      if (client.closing||socket.readyState!==OPEN)socket.terminate();
      else if (!socket.ping){
        // Standard WebSockets supply their own protocol pings. A healthy
        // game still sends a position about every two seconds at rest.
        if(now-client.seen>180000)socket.terminate();
      } else if(!client.alive)socket.terminate();
      else {client.alive=false;socket.ping();}
    }
  }
  function close(){
    stopTimers();
    clearInterval(pitchTick);pitchTick=null;
    games.clear();
    for (const {socket} of clients)socket.terminate();
    rooms.clear();
  }
  return {accept,available,close,get size(){return clients.size;},get roomCount(){return rooms.size;}};
}
