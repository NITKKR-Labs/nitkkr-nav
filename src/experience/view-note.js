// Opt-in on a loopback preview only. A reviewer can paste the camera
// straight into the existing fixed-view renderer. Never copy the page
// URL, the locator, the social session or a selected footage file.
export function viewNotesEnabled(host,params){
  return params.get('survey')==='1'&&['127.0.0.1','localhost','[::1]'].includes(host);
}

// Reproducible inspection angles on public paths. Review links never
// encode somebody's live position.
export function reviewPosition(host,params,place){
  if(!viewNotesEnabled(host,params)||params.has('inside'))return place;
  const key=params.get('angle');
  // Walkable inspection positions on the same paths as the landscape
  // captures. Keep a standing eye here, including beside the low hedge.
  if(place.id==='golden-jubilee'&&key==='hedge')
    return {...place,arrive:{x:70,z:-73.32,face:102,lookUp:-18}};
  if(place.id==='senate-hall'&&key==='brush')
    return {...place,arrive:{x:253.158,z:-68.176,face:279.465,lookUp:-17}};
  if(place.id==='fountain-bridge'&&key==='shrub')
    return {...place,arrive:{x:33.91,z:-6.119,face:270,lookUp:-24}};
  if(place.id==='main-building'&&key==='pots')
    return {...place,arrive:{x:35.743,z:-7.503,face:219,lookUp:-26}};
  if(place.id==='senate-hall'&&key==='grove')
    return {...place,arrive:{x:237,z:-16,face:202,lookUp:-18}};
  if(place.id==='lake'&&key==='shore')
    return {...place,arrive:{x:-335,z:591,face:341,lookUp:-9}};
  if(place.id==='lake'&&key==='sunset')
    return {...place,arrive:{x:-318,z:591,face:291,lookUp:6}};
  if(place.id==='swimming-pool'&&key==='lanes')
    return {...place,arrive:{x:217,z:-269,face:355,lookUp:-9}};
  if(place.id==='h4'&&key==='avenue')
    return {...place,arrive:{x:354,z:-29,face:267,lookUp:5}};
  // These landmarks use the rotated axes of the academic garden.
  let pose;
  if(place.id==='fountain-bridge'){
    if(key==='water')pose=[-12.48,29.28,188.8,-25];
    if(key==='wade')pose=[-2.84,13.16,278.8,-16];
    if(key==='edge')pose=[10.377,7.91,8.8,-17];
    if(key==='bars')pose=[-55.56,29.28,98.8,-9];
    if(key==='bank')pose=[-21.24,18.21,140.8,-2];
    if(key==='tiles')pose=[-18.7,18.2,135.8,-12];
    if(key==='bench')pose=[1.558,28.144,180,-19];
  }
  if(place.id==='main-building'){
    if(key==='palms')pose=[-54.4,-18.04,98.8,-2];
    if(key==='drive')pose=[109, -6,278.8,-2];
  }
  if(!pose)return place;
  const [u,v,face,lookUp]=pose,angle=8.8*Math.PI/180;
  const c=Math.cos(angle),s=Math.sin(angle);
  return {...place,arrive:{x:c*u-s*v,z:s*u+c*v,face,lookUp}};
}

export function canCopyView(r){
  return !r.locate.on&&!r.privateMode()&&!r.activities.getState().id&&!r.cycle.state.slalom;
}

export function viewNote(r){
  if(!canCopyView(r))return null;
  const {position,rotation,fov,aspect}=r.camera;
  const n=x=>+x.toFixed(3);
  // The walk camera uses YXZ order. The map measures clockwise from north.
  const deg=180/Math.PI;
  const view={x:n(position.x),y:n(position.y),z:n(position.z),
    turn:n((360-rotation.y*deg%360)%360)%360,pitch:n(rotation.x*deg),fov:n(fov)};
  const {date,hour,weather,art,strength,theme}=r.climate.state();
  const note={view,aspect:n(aspect),date,hour:n(hour),weather:weather.id,art:art.id,amount:n(strength),theme:theme.id};
  const room=r.indoor.current;
  if(room)note.inside={entry:room.entry?.id,space:room.space,level:room.level,section:room.section?.index,room:room.room?.num};
  return JSON.stringify(note);
}
