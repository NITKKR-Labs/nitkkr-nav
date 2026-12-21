// Where he really is. The device's own fix (the browser's geolocation: a phone's GPS, a laptop's guess from the
// networks about it) is laid on the campus's metres by the map's own formula (data/campus.json, frame), and while it
// is followed the walker goes where its owner goes: he walks there along the ground as anyone would, and is set down
// there at once when the fix has leapt. A fix beyond the campus's outline moves nobody: it is said, with the way and
// the distance to the main gate. Nothing is sent anywhere; the fix never leaves the page.
import { MAP, aboutCampus } from './map.js';

const { origin, metres_per_degree_lat: PER_LAT, metres_per_degree_lon: PER_LON } = MAP.frame;
/** A latitude and longitude in the campus's metres: x east, z south. */
export const toCampus = (lat, lon) => [(lon - origin.lon) * PER_LON, -(lat - origin.lat) * PER_LAT];

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const LEAP = 45; // metres from him to the fix beyond which he is set down there and does not walk
const WEAK = 80; // a fix no surer than this many metres moves nobody
const MARGIN = 150; // metres beyond the campus's mapped outline that still count as the campus: the outline and the fix both err
const far = (metres) => (metres < 995 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Geolocation is opt-in and isolated from rooms and local visit history.
// The UI owns the controls, only this object owns a location watch.
export function createLocate({ player, follow, arrive, canStand, gate, begin, end, changed }) {
  let status='',invalid=false,token=0,timer=0,last=0;
  let watch = null;
  let fix = null;
  let target = null; // ground he can stand on, at the fix or as near it as there is
  let placed = false; // whether he has been set down at a fix since this began
  let best = Infinity; // the nearest he has come to the target, and for how long he has come no nearer
  let stalled = 0;
  const drive = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' };

  function say(text,warning=false) {
    status=text;
    invalid=warning;
    changed?.({on:watch!==null,status,invalid});
  }
  function stop(reason=''){
    ++token;
    clearTimeout(timer);
    if(watch!==null){
      navigator.geolocation.clearWatch(watch);
      watch=target=fix=null;
      end?.(placed);
    }
    placed=false;
    last=0;
    say(reason,!!reason);
  }

  /** Ground to stand on at a spot, or the nearest there is within twenty metres of it. */
  function standNear(x, z) {
    for (let r = 0; r <= 20; r += 2) {
      for (let k = 0; k < (r ? 12 : 1); k++) {
        const a = (k / 12) * Math.PI * 2;
        if (canStand(x + Math.cos(a) * r, z + Math.sin(a) * r)) return [x + Math.cos(a) * r, z + Math.sin(a) * r];
      }
    }
    return null;
  }

  function got(position) {
    const {latitude:lat,longitude:lon,accuracy:sure}=position.coords;
    if (![lat,lon,sure].every(Number.isFinite)||sure<0)return stop('Location unavailable');
    if(position.timestamp<last||Date.now()-position.timestamp>25000)return;
    const [x,z]=toCampus(lat,lon);
    last=position.timestamp;
    clearTimeout(timer);
    timer=setTimeout(()=>stop('The location reading expired'),45000);
    target=null;
    if(sure>WEAK){fix=null;return say('Waiting for a better location · ±'+Math.round(sure)+' m',true);}
    if(!aboutCampus(x,z,MARGIN)){
      const dx=gate.x-x,dz=gate.z-z;
      const way=WAYS[Math.round(((Math.atan2(dx,-dz)*4)/Math.PI+8)%8)%8];
      return stop('Outside campus · Main Gate is '+far(Math.hypot(dx,dz))+' to the '+way);
    }
    target=standNear(x,z);
    if(!target){fix=null;return say('Move closer to a path to start following',true);}
    fix={x,z,sure,inside:true};
    stalled=0;best=Infinity;
    say('Following · ±'+Math.max(1,Math.round(sure))+' m');
  }
  function toggle() {
    if(watch!==null)return stop();
    if(!navigator.geolocation||!window.isSecureContext){
      return say(window.isSecureContext?'Location unavailable on this device':'Location needs HTTPS or localhost',true);
    }
    const id=++token;
    try{
      watch=navigator.geolocation.watchPosition(
        p=>{if(id===token)got(p);},
        e=>{
          if(id!==token)return;
          // A provider hand-off may produce POSITION_UNAVAILABLE just
          // before a new fix. Stop steering, keep the original expiry.
          if(e.code===2){
            fix=target=null;
            return say('Signal lost · waiting for a new reading',true);
          }
          stop(e.code===1?'Location permission denied':e.code===3?'Location timed out':'No location reading');
        },
        {enableHighAccuracy:true,maximumAge:2000,timeout:20000}
      );
      begin();
      timer=setTimeout(()=>stop('Location timed out'),27000);
      say('Finding you…');
    }catch{stop('Location permission unavailable');}
  }
  window.addEventListener('pagehide',()=>stop());

  function steer(dt, read) {
    if (watch === null || !target) return null;
    const dx = target[0] - player.x;
    const dz = target[1] - player.z;
    const d = Math.hypot(dx, dz);
    // (he has come no nearer for four seconds: something he cannot walk through is in the way)
    if (d < best - 1) {
      best = d;
      stalled = 0;
    } else if (d > 6) stalled += dt;
    if (!placed || d > LEAP || stalled > 4) {
      placed = true;
      stalled = 0;
      best = Infinity;
      arrive(target[0], target[1], d > 0.5 && d < LEAP * 4 ? (Math.atan2(dx, -dz) * 180) / Math.PI : 0);
      return null;
    }
    // the eye is turned to the way he is taken, and he walks from it: forward is then that way
    if (d > 1.5) follow.yaw += wrap(Math.PI - Math.atan2(dx, -dz) - follow.yaw) * Math.min(1, dt * 3);
    drive.move.y = d > 1.5 ? 1 : 0;
    drive.walk = d < 5;
    drive.sprint = d > 16;
    drive.look.x = d > 1.5 ? 0 : read.look.x;
    drive.look.y = read.look.y;
    drive.zoom = read.zoom;
    return drive;
  }

  return {
    toggle,stop,
    get status(){return status;},get invalid(){return invalid;},
    steer,
    get on() {
      return watch !== null;
    },
    get fix() {
      return fix;
    },
  };
}
