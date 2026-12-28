// Shared wire format. The server only forwards values that pass these checks.
import {COURTS,GYM_STATIONS,H1_GYM_STATIONS,courtPoint,fieldPoint} from '../campus/architecture/sports-layout.js';
import {validDay} from '../experience/ephemeris.js';
import {DEFAULT_LOOK} from './appearance.js';
import {STEPS} from './steps.js';

export const CAPACITY = 16;
export const EMOTES = Object.freeze([
  { id: 'wave', label: 'Wave', seconds: 2.4 },
  { id: 'cheer', label: 'Cheer', seconds: 2.6 },
  { id: 'dance', label: 'Dance', seconds: 6.4 },
  { id: 'point', label: 'Point', seconds: 2.5 },
  { id: 'clap', label: 'Clap', seconds: 3.2 },
  { id: 'sit', label: 'Sit', seconds: 8 },
  { id: 'namaste', label: 'Namaste', seconds: 3.4 },
  { id: 'highfive', label: 'High five', seconds: 3.3 },
  { id: 'beckon', label: 'Come here', seconds: 3.1 },
  { id: 'peace', label: 'Peace', seconds: 3 },
  { id: 'laugh', label: 'Laugh', seconds: 3.6 },
  { id: 'stretch', label: 'Stretch', seconds: 5.6 },
  ...STEPS,
]);
export const COLORS = Object.freeze(['#167b74', '#d42b38', '#396eb4', '#d39733', '#8c5ca9', '#a73861', '#26435b', '#78944f',
  '#eadcc0','#252a32','#7a8962','#8ebaca']);
export const DEFAULT_COLOR=COLORS[5];
export const gesture = (id) => EMOTES.find((g) => g.id === id);
export const colorHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : null;
export const blankState = () => ({status:'offline',id:null,room:'',name:'',color:DEFAULT_COLOR,look:DEFAULT_LOOK,
  student:true,crowd:true,indoor:0,space:0,seat:null,workout:null,error:'',peers:[],capacity:CAPACITY,emote:null,
  hostId:null,isHost:false,atmosphere:null,tag:null,results:[]});

export const CHANNEL = '/rooms';
export const NETWORK_HZ = 12;
export const STAGE_DELAY = 0.115;
const number = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const slug = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(v);
const round = (n) => Math.round(n * 1000) / 1000;
export const angle = (n) => Math.atan2(Math.sin(n), Math.cos(n));
export const roomCode = (v) => {
  if (typeof v !== 'string' || v.length > 32) return null;
  const s = v.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{3,15}$/.test(s) ? s : null;
};
export const nameOf = (v) => {
  if (typeof v !== 'string' || v.length > 72) return null;
  const s = v.normalize('NFKC').trim().replace(/ +/g, ' ');
  return [...s].length <= 18 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.\u0027\u2019-]*$/u.test(s) ? s : null;
};

export function spaceOf(code) {
  if (code===0 || code===undefined || code===null || code==='') return 0;
  return typeof code==='string' && /^[A-Za-z0-9_-]{1,32}:-?[0-9]{1,2}$/.test(code) ? code : null;
}

// An anchor is the centre of the seat top in the walker's current space.
// Its yaw follows the camera convention, 0 = north.
export function seatOf(seat,player){
  if(!plain(seat) || !number(seat.x,-1014,918) || !number(seat.z,-910,1087) ||
    !number(seat.y,-3,140) || !number(seat.yaw,-100,100) ||
    Math.hypot(seat.x-player.x,seat.z-player.z)>3.502 ||
    Math.abs(seat.y-(player.y??0))>2.55)return null;
  return {x:round(seat.x),z:round(seat.z),y:round(seat.y),yaw:round(angle(seat.yaw))};
}
export const sameSeat=(a,b)=>a===b || (!!a&&!!b&&a.x===b.x&&a.z===b.z&&a.y===b.y&&a.yaw===b.yaw);
export const seatsOverlap=(a,b)=>!!a&&!!b&&Math.abs(a.y-b.y)<.48&&
  (a.x-b.x)**2+(a.z-b.z)**2<.16;

// An exercise uses the normal avatar position and yaw. The only extra
// fields shared with the room are a named motion and its cycle phase.
export const swimming=kind=>kind==='freestyle'||kind==='tread';
const outdoorStations=[...GYM_STATIONS,...H1_GYM_STATIONS];
export function workoutOf(value,p,indoor=p.indoor??0){
  if(!plain(value) || !number(value.phase,0,1))return null;
  const {kind}=value;
  if(swimming(kind)){
    const pool=COURTS.swimming;
    if(indoor || !number(p.y,pool.surfaceY-1,pool.surfaceY+1))return null;
    const local=courtPoint(pool,p.x,p.z);
    if(Math.abs(local.x)>pool.width/2+1 || Math.abs(local.z)>pool.length/2+1)return null;
  }else if(kind==='instep'||kind==='trap'||kind==='coach'||kind==='watch'||kind==='applaud'){
    const pitch=COURTS.football;
    if(indoor||!number(p.y,pitch.surfaceY-.35,pitch.surfaceY+.35))return null;
    const point=courtPoint(pitch,p.x,p.z);
    if(Math.abs(point.x)>pitch.width/2+5||Math.abs(point.z)>pitch.length/2+5)return null;
  }else if(kind==='jog'){
    if(indoor!=='A10-gym:0'||Math.abs(p.x)>10.01||Math.abs(p.z)>14.01||!number(p.y,0,3))return null;
  }else if(kind==='bat'){
    const pitch=COURTS.cricket;
    if(indoor||!number(p.y,pitch.surfaceY-.35,pitch.surfaceY+.35)||!number(value.aim??0,-1,1))return null;
    const point=courtPoint(pitch,p.x,p.z);
    if(Math.abs(point.x)>2.6||Math.abs(point.z)>pitch.length/2+2.5)return null;
  }else if(indoor){
    if(indoor!=='A10-gym:0'||Math.abs(p.x)>10.01||Math.abs(p.z)>14.01||
      !GYM_STATIONS.some(s=>s.kind===kind))return null;
  }else if(!outdoorStations.some(s=>s.kind===kind&&Math.hypot(s.x-p.x,s.z-p.z)<=2.5&&Math.abs(p.y-s.height)<=1)){
    return null;
  }
  const clean={kind,phase:round(value.phase)%1};
  if(kind==='lunge'){
    if(value.side!==undefined&&value.side!==1&&value.side!==-1)return null;
    clean.side=value.side??1;
  }
  if(kind==='bat')clean.aim=round(value.aim??0);
  return clean;
}

// Pose is always local game metres, with +z forward at yaw zero. No lat/lon or fix metadata.
export function poseOf(p) {
  if (!plain(p) || !number(p.x, -1014, 918) || !number(p.z, -910, 1087) ||
    !number(p.y, -3, 140) || !number(p.yaw, -100, 100) ||
    !number(p.speed, 0, 60) || typeof p.ground !== 'boolean') return null;
  const indoor=spaceOf(p.indoor);
  if (indoor===null) return null;
  // Only articulation needed to draw a bicycle. Neither the ride odometer,
  // camera controls nor a device location are part of a room packet.
  let bike=null;
  if (p.bike!=null) {
    const b=p.bike;
    if (indoor || !plain(b) || !number(p.speed,0,13) || !number(b.lean,-0.45,0.45) ||
        !number(b.steer,-0.7,0.7) || !number(b.pitch,-0.32,0.32) ||
        !number(b.crank,-3.142,3.142) || !number(b.wheel,-3.142,3.142) ||
        typeof b.braking!=='boolean') return null;
    bike={lean:round(b.lean),steer:round(b.steer),pitch:round(b.pitch),
      crank:round(b.crank),wheel:round(b.wheel),braking:b.braking};
  }
  const seat=p.seat==null?null:seatOf(p.seat,p);
  if(p.seat!=null&&(!seat||bike||!p.ground||p.speed>.05))return null;
  const position={indoor,x:round(p.x),y:round(p.y),z:round(p.z),yaw:round(angle(p.yaw)),speed:round(p.speed),ground:p.ground,bike,seat};
  const workout=p.workout==null?null:workoutOf(p.workout,position);
  if(p.workout!=null&&(!workout||bike||seat||p.speed>.05))return null;
  return {...position,workout};
}

export function atmosphereOf(a) {
  if (!plain(a) || !slug(a.theme) || !slug(a.weather) || !number(a.hour, 0, 24)) return null;
  const atmosphere={theme:a.theme,weather:a.weather,hour:round(a.hour)};
  if(slug(a.art)&&number(a.strength,0,1)){atmosphere.art=a.art;atmosphere.strength=round(a.strength);}
  if(validDay(a.date))atmosphere.date=a.date;
  return atmosphere;
}

export function resultOf(r,indoor=0) {
  if (!plain(r) || !slug(r.game) || !number(r.time ?? 0, 0, 86400) || !number(r.score ?? 0, 0, 1e7)) return null;
  if(r.game==='cricket'&&(indoor||!Number.isInteger(r.score)||!number(r.score,0,36)))return null;
  if(r.game==='treadmill'&&(indoor!=='A10-gym:0'||
    !number(r.time,59.9,60.1)||!number(r.score,0,1200)))return null;
  return {game:r.game, time:round(r.time ?? 0), score:round(r.score ?? 0)};
}

// Launch stations are offsets from the regulation target. The server checks the
// avatar against the same spots clients use, without running a graphics engine.
export const STATIONS=Object.freeze([
  {x:0,z:4.225}, {x:-3.95,z:3.5}, {x:3.85,z:4}, {x:0,z:6.94}, {x:-5.79,z:3.85},
]);
export const PENALTY=Object.freeze({x:0,z:13.85});

export function shotOf(s) {
  if (!plain(s) || (s.game!=='basketball' && s.game!=='football') ||
    !Number.isInteger(s.station) || !number(s.station,0,STATIONS.length-1) ||
    !number(s.x,-7.4,7.4) || !number(s.y,-0.4,5) || !number(s.power,0,1) ||
    !number(s.keeper,-0.85,0.85)) return null;
  return {game:s.game,station:s.station,x:round(s.x),y:round(s.y),power:round(s.power),keeper:round(s.keeper)};
}

export function atStation(pose,shot) {
  if (!pose || pose.indoor || pose.bike || pose.bikePose || pose.seat || pose.workout || Math.abs(pose.y)>2) return false;
  const layout=COURTS[shot.game];
  const spot=shot.game==='basketball'?STATIONS[shot.station]:PENALTY;
  const origin=fieldPoint(layout,spot.x,spot.z-(layout.rimZ??layout.goalZ));
  return Math.hypot(pose.x-origin.x,pose.z-origin.z)<1.6;
}
