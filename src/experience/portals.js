// The title screen is composed from cameras in the game. Reproduce its
// still frames and thumbnail crops with tools/render-portals.mjs.
import {pitchView} from './pitch-camera.js';
export const PORTALS=[
  {id:'main-gate',name:'Main Gate',label:'After the rain',theme:'gold',weather:'after',date:'2026-03-25',hour:17.32,focus:66,
    view:{x:606,z:17.6,y:1.34,turn:267.6,pitch:3.2,fov:47}},
  {id:'football-ground',name:'Football Ground',label:'Dusk',theme:'native',weather:'clear',date:'2026-05-06',hour:19.36,focus:76,
    view:pitchView(1.6378,-25.1756,0.7,149,3,64)},
  {id:'golden-jubilee',name:'Golden Jubilee',label:'Afternoon',theme:'native',weather:'clear',date:'2026-04-21',hour:16.3,focus:68,
    view:{x:87,z:-54,y:20.7,turn:335,pitch:-4.6,fov:48}},
  {id:'lake',name:'The lake',label:'Spring',theme:'garden',weather:'blossom',date:'2026-03-20',hour:7.6,focus:54,
    view:{x:-329,z:597,y:1.33,turn:329,pitch:1.7,fov:56}},
  {id:'h8',name:'Harihar Bhawan',label:'Evening',theme:'gold',weather:'clear',date:'2026-10-15',hour:17.08,focus:67,
    view:{x:226.4,z:697,y:1.74,turn:10,pitch:7,fov:54}},
  {id:'market',name:'Market Complex',label:'Diwali',theme:'diwali',weather:'after',date:'2026-11-08',hour:21.36,focus:64,
    view:{x:151,z:-88,y:1.6,turn:352,pitch:1,fov:50}}
];
export const poster=(i,thumb=false)=>'./art/'+PORTALS[i].id+(thumb?'-sm':'')+'.webp';
// A custom sky in a shared link takes precedence over the starting view.
export const portalSky=params=>!['date','theme','hour','weather'].some(key=>params.has(key));
