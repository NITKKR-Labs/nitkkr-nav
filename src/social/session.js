import {
  CHANNEL, NETWORK_HZ, STAGE_DELAY, angle, atmosphereOf, atStation, blankState, colorHex, gesture, nameOf, poseOf, resultOf, roomCode, sameSeat, seatOf, seatsOverlap, shotOf, spaceOf,swimming,workoutOf,
} from './protocol.js';
import {createRoomPitch} from './pitch.js';
import {createVoice} from './voice.js';
import {decodeLook,defaultOutfit,encodeLook} from './appearance.js';

const now = () => performance.now() * 0.001;
const privateSpot = 'Stop GPS follow and travel to a campus place before joining a room.';
const lerp = (a,b,t) => a + (b - a) * t;
const defaultSocket = () => {
  const url = new URL(CHANNEL, location.origin);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return new WebSocket(url);
};

// Positions are delivered in bursts. Keep a little more than one server tick of history
// to interpolate between two real samples instead of guessing where someone is headed.
function snapshot(track, pose, t) {
  const history = track.history;
  track.peer.space = pose.indoor;
  const previous = history.at(-1);
  if (previous) {
    const p = previous.pose;
    const dist = Math.hypot(p.x - pose.x, p.y - pose.y, p.z - pose.z);
    if (p.indoor !== pose.indoor || !!p.bike !== !!pose.bike || p.workout?.kind!==pose.workout?.kind ||
        !sameSeat(p.seat,pose.seat) || dist > 8 || t - previous.t > 2.6) {
      history.length = 0; // Fast travel / GPS disabled / returning from a suspended tab
      Object.assign(track.peer,pose);
      if (pose.seat || pose.workout || (pose.bike && track.peer.emote!=='wave')) track.peer.emote=null;
    } else if (t - previous.t > 0.25) {
      // Catch a start from rest immediately. The previous idle update can be two seconds old.
      history.push({t:t - 1 / NETWORK_HZ,pose:{...p,speed:0}});
    }
  }
  history.push({t,pose});
  while (history.length > 8) history.shift();
}

function smooth(track, t) {
  const {peer,history} = track;
  t -= STAGE_DELAY;
  while (history.length > 1 && history[1].t <= t) history.shift();
  const [a,b] = history;
  if (!a) return;
  if (b) {
    const k = Math.min(1,Math.max(0,(t - a.t) / Math.max(1e-4,b.t - a.t)));
    for (const key of ['x','y','z','speed']) peer[key] = lerp(a.pose[key],b.pose[key],k);
    peer.yaw = a.pose.yaw + k * angle(b.pose.yaw - a.pose.yaw);
    const close=(k < 0.5 ? a : b).pose;
    peer.ground = close.ground;
    if(a.pose.workout && b.pose.workout){
      const from=a.pose.workout,to=b.pose.workout;
      const workout=track.workout??={};
      workout.kind=from.kind;
      workout.side=close.workout.side;
      workout.aim=from.kind==='bat'?lerp(from.aim,to.aim,k):undefined;
      // A rep or stroke wraps continuously across the 1 → 0 boundary.
      const d=to.phase-from.phase;
      workout.phase=(1+from.phase+k*(d-Math.round(d)))%1;
      peer.workout=workout;
    }
    if (a.pose.bike && b.pose.bike) {
      // A previously displayed pose may be the oldest sample itself.
      // Never mutate the histories while deriving in-between frames.
      const ride=track.ride??={};
      const from=a.pose.bike, to=b.pose.bike;
      for (const key of ['lean','pitch','steer']) ride[key]=lerp(from[key],to[key],k);
      for (const key of ['crank','wheel']) {
        let change=angle(to[key]-from[key]);
        if(change< -0.003)change+=Math.PI*2; // a missed tick at full speed
        ride[key]=from[key]+k*change;
      }
      ride.braking=close.bike.braking;
      peer.bike=ride;
    }
  } else {
    Object.assign(peer,a.pose);
    if (t - a.t > 0.33) peer.speed = 0;
  }
  if (peer.emote && (t >= peer.until || (gesture(peer.emote)?.dance&&(!peer.ground||peer.speed>=1.45)))) peer.emote = null;
}

// Offline by default. The WebSocket is first created on an explicit join. The options
// permit socket injection for loopback tests without depending on a browser session.
export function createSession({player, notify = () => {}, onChange = () => {}, openSocket = defaultSocket, canShare = () => true}) {
  const state = blankState();
  const tracks = new Map();
  const pitch=createRoomPitch({send,state,canShare,now,locatePeer:(id,pose,t)=>{
    const track=tracks.get(id);
    if(track)snapshot(track,pose,t);
  }});
  let onPitch=false;
  const viewers = new Set();
  let active = null, reconnect = null, timeout = null, retries = 0;
  let tickAfter = 0, nextEmote = 0, nextWeather = 0, nextResult = 0, lastPacket = null;
  let latestYaw, seatedAt=null;
  let wardrobeTimer=null,lastAppearance='',nextAppearance=0;
  const change = () => onChange(state);
  const voice=createVoice({state,send,canShare,change});
  const updatePeers = () => { state.peers = Array.from(tracks.values(), t => t.peer); };
  const newPose = ({yaw, speed, paused} = {}) => state.workout ? poseOf({
    x:state.workout.x,y:state.workout.y,z:state.workout.z,indoor:state.indoor,
    yaw:angle(state.workout.yaw+Math.PI),speed:0,workout:state.workout.kind==='juggle'?null:state.workout,ground:!swimming(state.workout.kind),
  }) : poseOf({
    x:player.x, y:player.y ?? 0, z:player.z, indoor:state.indoor,
    yaw:angle(state.seat ? state.seat.yaw+Math.PI : player.bikePose?.yaw ?? yaw ?? (player.yaw || 0) + Math.PI),
    bike:state.indoor ? null : player.bikePose,seat:state.seat,
    // During an authored start or stop the walker's requested speed can be
    // zero while the animation still propels the body several metres.
    speed:paused||state.seat ? 0 : Math.min(60,Math.max(0,speed ?? 0,state.indoor?0:Math.hypot(player.vx || 0,player.vz || 0))),
    ground:!!state.seat||player.onGround !== false,
  });

  function send(packet,control=false) {
    // A mute/leave must still reach the room when disposable updates skip a turn.
    if (active?.readyState !== 1 || (!control && active.bufferedAmount > 4096)) return false;
    active.send(JSON.stringify(packet));
    return true;
  }
  // Coalesce quick outfit previews independently of the motion update.
  // Retry the most recent selection if the connection had a full queue.
  function publishLook(){
    if(state.status!=='online' || wardrobeTimer!==null)return;
    const outfit=encodeLook(state.look),face=state.look.face??0;
    const key=state.color+':'+outfit+':'+face;
    if(key===lastAppearance)return;
    const t=now();
    if(t>=nextAppearance && send({type:'color',color:state.color,outfit,face})){
      lastAppearance=key;
      nextAppearance=t+.221;
      return;
    }
    wardrobeTimer=setTimeout(()=>{wardrobeTimer=null;publishLook();},Math.max(66,1001*(nextAppearance-t)));
  }
  function clearRemote() {
    voice.reset();
    pitch.clear();
    onPitch=false;
    tracks.clear();
    Object.assign(state,{id:null,hostId:null,isHost:false,atmosphere:null,tag:null,results:[],peers:[]});
    tickAfter = nextWeather = nextResult = 0;
    clearTimeout(wardrobeTimer);
    wardrobeTimer=null;lastAppearance='';nextAppearance=0;
    lastPacket = null;
  }
  function stop(error = '') {
    const socket = active;
    active = null;
    clearTimeout(reconnect);
    clearTimeout(timeout);
    retries = 0;
    if (socket && socket.readyState < 2) socket.close(1000);
    clearRemote();
    Object.assign(state,{status:error ? 'error' : 'offline', error, room:''});
  }
  function problem(error) {
    stop(error);
    change();
    notify(error);
    return false;
  }
  function leave() {
    stop();
    change();
    return true;
  }
  function addPeer(p,t) {
    const color = colorHex(p.color), name = nameOf(p.name), pose = poseOf(p);
    if (!color || !name || !pose || p.id === state.id || tracks.has(p.id)) return;
    const look=decodeLook(p.outfit??defaultOutfit,p.face);
    if(!look)return;
    const peer = {...pose,space:pose.indoor,id:p.id,name,color,look,emote:null,until:0};
    const track = {peer, history:[]};
    tracks.set(p.id,track);
    snapshot(track,pose,t);
    updatePeers();
  }
  function receive(data) {
    const t = now();
    let p;
    try { p = JSON.parse(data); }
    catch { return problem('This server does not support campus rooms.'); }
    if (p?.type === 'error') return problem(p.error || 'Could not join the room.');
    if (p?.type === 'welcome') {
      clearTimeout(timeout);
      retries = 0;
      clearRemote();
      Object.assign(state,{
        id:p.id,room:p.room,status:'online',hostId:p.hostId,isHost:p.hostId === p.id,capacity:p.capacity,
        atmosphere:p.atmosphere,results:p.results,
      });
      for (const peer of p.peers) addPeer(peer,t);
      voice.reset(p.voice);
      publishLook();
      change();
      return;
    }
    if (state.status !== 'online') return;
    switch (p?.type) {
      case 'speech':
        voice.receive(p);
        return; // Audio never rebuilds a panel or touches the scene.
      case 'voice':
        voice.presence(p);
        break;
      case 'seatTaken':
        if(p.indoor===state.indoor&&seatsOverlap(state.seat,p.seat)){
          // The server kept our standing pose. A second attempt at the
          // same anchor must not look like an unchanged wire snapshot.
          lastPacket=null;
          sit(null);
          notify('This seat is taken');
        }
        return;
      case 'enter':
        addPeer(p.peer,t);
        if (tracks.has(p.peer.id)&&!onPitch) notify(tracks.get(p.peer.id).peer.name + ' joined');
        break;
      case 'exit': {
        const member = tracks.get(p.id);
        if (!member) return;
        if(!onPitch&&!pitch.public.shirt(p.id))notify(member.peer.name + ' left');
        voice.leavePeer(p.id);
        tracks.delete(p.id);
        updatePeers();
        state.hostId = p.hostId; state.isHost = p.hostId === state.id;
        state.results = state.results.filter(r => r.id !== p.id);
        break;
      }
      case 'poses': {
        let changed = false;
        for (const person of p.people) {
          const track = tracks.get(person.id);
          if (!track) continue;
          const pose = poseOf(person);
          if (pose&&!pitch.covers(person.id,t)) {
            if (pose.indoor !== track.peer.indoor || !!pose.bike !== !!track.peer.bike ||
              pose.workout?.kind!==track.peer.workout?.kind || !sameSeat(pose.seat,track.peer.seat)) changed = true;
            snapshot(track, pose,t);
          }
          if (track.peer.color !== person.color && colorHex(person.color)) {
            track.peer.color = person.color;
            changed = true;
          }
          const look=decodeLook(person.outfit,person.face);
          if(look && look!==track.peer.look){track.peer.look=look;changed=true;}
        }
        if (!changed) return;
        break;
      }
      case 'gesture': {
        const peer = tracks.get(p.id)?.peer;
        const g = gesture(p.emote);
        if (!peer || !g) return;
        peer.emote = g.id;
        peer.until = t + g.seconds;
        break;
      }
      case 'atmosphere':
        state.atmosphere = atmosphereOf(p.atmosphere);
        break;
      case 'result':
        state.results = state.results.filter(r => r.id !== p.entry.id || r.game !== p.entry.game).slice(-63);
        state.results.push(p.entry);
        break;
      case 'shot': {
        const peer=tracks.get(p.id)?.peer, shot=shotOf(p.shot);
        if (peer && shot && !state.indoor) for (const watch of viewers) watch(peer,shot);
        return; // Cosmetic playback never invalidates a room panel.
      }
      case 'pitch':
        pitch.receive(p,t);
        return; // Frames do not invalidate the room panel.
      case 'tag': {
        const previous=state.tag;
        state.tag={...p.tag,received:t};
        if(previous?.phase===p.tag.phase && previous.it===p.tag.it &&
          previous.players.length===p.tag.players.length)return;
        break;
      }
      default: return;
    }
    change();
  }

  function connect() {
    if (!canShare()) return problem(privateSpot);
    let socket;
    try { socket = active = openSocket(); }
    catch { return problem('Open the campus from its room server to play together.'); }
    timeout = setTimeout(() => {
      if (socket === active && state.status !== 'online') problem('Room server did not respond. Try joining again.');
    }, 11000);
    socket.onopen = () => {
      if (active !== socket) return;
      if (!canShare()) return leave();
      const pose = newPose({yaw:latestYaw});
      if (!pose) return problem('Return to the campus before joining.');
      send({type:'join',name:state.name,room:state.room,color:state.color,outfit:encodeLook(state.look),face:state.look.face,pose});
    };
    socket.onmessage = event => { if (active === socket) receive(event.data); };
    socket.onerror = () => {}; // onclose, also reported on failed handshakes, handles retries
    socket.onclose = () => {
      if (active !== socket) return;
      active = null;
      clearTimeout(timeout);
      const online = state.status === 'online' || state.status === 'reconnecting';
      clearRemote();
      if (!online || retries >= 5) return problem('Room server unavailable. Use the multiplayer server and try again.');
      state.status = 'reconnecting';
      reconnect = setTimeout(connect, Math.min(8000,600 * 2 ** retries++) + Math.random() * 180);
      change();
    };
    return true;
  }

  function join({name = '', room = '', color} = {}) {
    const displayName = nameOf(name);
    if (!displayName) return problem('Choose a name of 1–18 letters or numbers.');
    const code = room?.trim?.() ? roomCode(room) : '';
    if (code === null) return problem('Use a room code of 4–16 letters, numbers or hyphens.');
    if (!canShare()) return problem(privateSpot);
    stop();
    Object.assign(state,{status:'connecting',name:displayName,room:code,color:colorHex(color) || state.color});
    change();
    return connect();
  }

  function update(opts = {}) {
    const t = now();
    latestYaw=opts.yaw;
    const space = spaceOf(opts.indoor);
    if (space !== null && state.indoor !== space) {
      state.indoor = state.space = space;
      state.workout=state.seat=seatedAt=null;
      tickAfter = 0;
      change();
    }
    if(seatedAt && (Math.hypot(player.x-seatedAt.x,player.z-seatedAt.z)>.095 ||
      Math.abs((player.y??0)-seatedAt.y)>.12 || player.bikePose))sit(null);
    if(state.workout&&player.bikePose)setWorkout(null);
    const exitDance=state.emote&&gesture(state.emote)?.dance&&
      (player.onGround===false||Math.hypot(player.vx??0,player.vz??0)>=1.45);
    if (state.emote && (exitDance||t >= state.until || (player.bikePose && state.emote!=='wave'))) {
      state.emote = null;
      change();
    }
    for (const track of tracks.values()) smooth(track,t);
    if (state.status !== 'online') return;
    if (!canShare()) return leave();
    pitch.flush(t);
    const playing=pitch.covers(state.id,t)&&pitch.public.me>=0;
    if(playing!==onPitch){
      // Always publish the entry / exit promptly, including after a timeout.
      onPitch=playing;
      tickAfter=0;
      lastPacket=null;
    }
    if (space === null || t < tickAfter) return;
    tickAfter = t + (onPitch?.74:1 / NETWORK_HZ);
    const p = newPose(opts);
    if (!p) return;
    const old = lastPacket;
    if (old && old.indoor === p.indoor && sameSeat(old.seat,p.seat) && t - old.t < 1.8 &&
      old.workout?.kind===p.workout?.kind && old.workout?.phase===p.workout?.phase &&
      old.workout?.side===p.workout?.side && old.workout?.aim===p.workout?.aim &&
      !!old.bike===!!p.bike && (!p.bike || (old.bike.braking===p.bike.braking &&
        Math.abs(old.bike.steer-p.bike.steer)+Math.abs(old.bike.lean-p.bike.lean)<0.004)) &&
      Math.abs(old.x - p.x) + Math.abs(old.y - p.y) + Math.abs(old.z - p.z) < 0.004 &&
      Math.abs(old.yaw - p.yaw) < 0.008 && Math.abs(p.speed - old.speed) < 0.02 && old.ground === p.ground) return;
    if (send({type:'pose',pose:p})) lastPacket = {...p,t};
  }

  function emote(id) {
    const g = gesture(id), t = now();
    if(state.workout)return false;
    if (player.bikePose && id!=='wave') {notify('Dismount first, or wave as you ride.');return false;}
    if (state.seat && (g?.dance||id==='dance'||id==='sit')){notify('Stand up first.');return false;}
    if (!g || t < nextEmote) return false;
    nextEmote = t + 0.4;
    state.emote = id;
    state.until = t + g.seconds;
    if (state.status === 'online') send({type:'gesture',id});
    change();
    return true;
  }
  function setColor(code) {
    const color = colorHex(code);
    if (!color) return false;
    state.color = color;
    publishLook();
    change();
    return true;
  }
  function setLook(patch){
    if(!patch||typeof patch!=='object'||Array.isArray(patch))return false;
    const next={...state.look,...patch};
    const look=decodeLook(encodeLook(next),next.face);
    if(!look)return false;
    if(look===state.look)return true;
    state.look=look;
    publishLook();
    change();
    return true;
  }
  function sit(value){
    const seat=value===null ? null : seatOf(value,player);
    if(value!==null && (!seat || player.bikePose || state.workout))return false;
    if(sameSeat(state.seat,seat))return true;
    state.seat=seat;
    seatedAt=seat ? {x:player.x,y:player.y??0,z:player.z} : null;
    state.emote=null;
    tickAfter=0;
    change();
    return true;
  }
  function setWorkout(value){
    const old=state.workout;
    if(value===null){
      if(!old)return true;
      state.workout=null;
    }else{
      if(!value||state.seat||player.bikePose||!Number.isFinite(value.x)||!Number.isFinite(value.z)||
         !Number.isFinite(value.y)||!Number.isFinite(value.yaw)||!Number.isFinite(value.phase))return false;
      const {kind,x,y,z,yaw,phase}=value;
      const next={kind,x,y,z,yaw:angle(yaw),phase:phase-Math.floor(phase),first:!!value.first};
      if(kind==='lunge')next.side=value.side??1;
      if(kind==='bat')next.aim=value.aim??0;
      // The individual sideline challenge has no room ball. Publish only
      // the player's stationary location. All room workouts stay validated.
      if(kind==='juggle'?!!state.indoor:!workoutOf(next,next,state.indoor))return false;
      state.workout=next;
      if(old?.kind===kind)return true;
    }
    state.emote=null;
    change();
    return true;
  }
  function recommend(value) {
    const atmosphere = atmosphereOf(value), t = now();
    if (state.status !== 'online' || !state.isHost || !atmosphere || t < nextWeather) return false;
    nextWeather = t + 0.24;
    return send({type:'atmosphere',atmosphere});
  }
  function submitResult(value) {
    const result = resultOf(value,state.indoor), t = now();
    if (state.status !== 'online' || !result || result.game==='tag' || result.game==='room-football' || result.game==='fours' || t < nextResult) return false;
    nextResult = t + 0.4;
    return send({type:'result',result});
  }
  function setTag(active) {
    return state.status==='online' && typeof active==='boolean' && (!active || (!player.bikePose&&!state.seat&&!state.workout)) && send({type:'tag',active});
  }
  function shareShot(value) {
    if (state.status!=='online' || state.indoor || state.seat || state.workout || !canShare()) return false;
    const shot=shotOf(value);
    if (!shot || !atStation(player,shot)) return false;
    // A shot immediately after fast travel can beat the next routine pose tick.
    if (!atStation(lastPacket,shot)) {
      const pose=newPose({yaw:latestYaw});
      if (!pose || !send({type:'pose',pose})) return false;
      lastPacket={...pose,t:now()};
    }
    return send({type:'shot',shot});
  }
  function watchShots(viewer) {
    viewers.add(viewer);
    return ()=>viewers.delete(viewer);
  }

  function setCrowd(on) {state.crowd = !!on; change();}
  function setStudent(on) {state.student = !!on; change();}
  return {pitch:pitch.public,voice,getState:() => state, getPeers:() => state.peers, update, join, leave, emote, recommend,
    submitResult, setColor, setLook, sit, setWorkout, setCrowd, setStudent, setTag, shareShot, watchShots,
    dispose:()=>{viewers.clear();stop();}};
}
