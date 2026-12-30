// Every cover frame is a capture of the playable scene. Use render-portals to refresh it.
import {pitchView} from './pitch-camera.js';
export const PORTALS=[
  // The lens sits above the stones. Step back onto dry ground, just
  // off axis so the walker doesn't block the ducks or the sun track.
  {id:'lake',name:'NIT Lake',label:'Sunset',theme:'native',weather:'gold',date:'2026-06-10',hour:19.1,focus:54,
    portrait:true,walkIn:true,lift:.57,arrive:{x:-317.35,z:592.25,face:286,lookUp:6},
    view:{x:-318,z:591,y:2.3,turn:291,pitch:6,fov:63}},
  {id:'main-gate',name:'Main Gate',label:'After the rain',theme:'native',weather:'after',date:'2026-06-10',hour:17.76,focus:54,
    portrait:true,walkIn:true,
    view:{x:603,z:14.85,y:1.36,turn:272.5,pitch:5.18,fov:46}},
  {id:'football-ground',name:'Football Ground',label:'Dusk',theme:'native',weather:'clear',date:'2026-05-06',hour:18.68,focus:76,
    view:pitchView(1.6378,-25.1756,0.7,149,3,64)},
  {id:'golden-jubilee',name:'Golden Jubilee',label:'Afternoon',theme:'native',weather:'clear',date:'2026-04-21',hour:16.3,focus:68,
    view:{x:87,z:-54,y:20.7,turn:335,pitch:-4.6,fov:48}},
  {id:'h8',name:'Harihar Bhawan',label:'Evening',theme:'gold',weather:'clear',date:'2026-10-15',hour:17.08,focus:67,
    view:{x:226.4,z:697,y:1.74,turn:10,pitch:7,fov:54}},
  {id:'basketball-court',name:'Basketball Court',label:'Evening',theme:'native',weather:'clear',date:'2026-04-18',hour:18,focus:47,
    view:{x:-105.5681,z:-182.26368,y:.921,turn:40.414,pitch:4.946,fov:45}}
];
export const poster=(i,thumb=false)=>'./art/'+PORTALS[i].id+(thumb?'-sm':'')+'.webp';
export const portraitPoster=i=>PORTALS[i].portrait?'./art/'+PORTALS[i].id+'-portrait.webp':'';
// At the gate keep both masonry pillars in view as the phone turns.
// Match the rendered crop without squeezing the 3D perspective.
export function portalView(portal,aspect,out={}){
  const {view,focus,id}=portal;
  Object.assign(out,view);
  if(id==='main-gate'){
    const narrow=Math.max(0,Math.min(1,(1.43-aspect)/.65));
    const slope=Math.max(Math.tan(view.fov*Math.PI/360),.445/Math.max(.32,aspect));
    out.fov=2*Math.atan(slope)*180/Math.PI;
    out.turn+=narrow*4;
    out.pitch+=narrow*1.9;
  }else if(id==='lake'){
    // Leave room for the near bank and the reflection below the horizon
    // even on a tall screen, with the sun clear of the Explore button.
    const narrow=Math.max(0,Math.min(1,(1.24-aspect)/.76));
    out.turn+=narrow*2.2;
    out.fov+=narrow*9;
    out.pitch-=narrow*2.4;
  }else if(aspect<1){
    const offset=(focus-50)/100;
    out.turn+=Math.atan(Math.tan(view.fov*Math.PI/360)*2*offset*1.6*(1-aspect*.52))*180/Math.PI;
    out.pitch-=id==='h8'||id==='basketball-court'?0:id==='football-ground'?2:5;
  }
  return out;
}
// A custom sky in a shared link takes precedence over the starting view.
export const portalSky=params=>!['date','theme','hour','weather'].some(key=>params.has(key));
