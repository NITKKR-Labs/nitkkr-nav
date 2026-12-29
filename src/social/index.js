import { eveningCourt } from './evening-court.js';
import { createClubs } from './clubs.js';
import { createSession } from './session.js';
import { createStudents } from './students.js';
import { createAmbient, pavingAt } from './ambient.js';

import {EMOTES as gestures} from './protocol.js';
import {hasSteps} from './freestyle.js';
export const EMOTES=gestures.filter(g=>!g.dance||hasSteps());
export { COLORS, DEFAULT_COLOR } from './protocol.js';
export { LOOK_OPTIONS, DEFAULT_LOOK } from './appearance.js';

export function createSocial(options) {
  const session = createSession(options);
  const actors = createStudents({...options,pavingAt});
  const ambient = createAmbient(options);
  const clubs = createClubs(options);
  const court = eveningCourt(options);
  const actions = {busy:false,gesture:options.gesture};
  // Re-evaluate visibility from the tripod before taking the photo. The
  // visitor may be looking in the other direction when the timer fires.
  if(options.photo)actions.photo=portrait=>{
    const state=session.getState();
    actors.update(0,{visible:false,hideNames:true,tripod:true},
      {...state,student:false},portrait,performance.now()/1000);
    options.photo();
  };
  function pageHidden() { session.leave(); }
  window.addEventListener('pagehide', pageHidden);
  return {
    ...session,
    group: actors.group,
    bodies:actors.bodies,
    focusEyes:actors.focusEyes,
    clubPrompt:clubs.prompt,
    clubVisits:clubs.visits,
    createPortrait:()=>actors.createPortrait(session.getState),
    workoutEye:()=>actors.workoutEye(session.getState().workout),
    forMirror:actors.forMirror,
    setKeeper:actors.setKeeper,
    setBowler:actors.setBowler,
    setFielders:actors.setFielders,
    setFootball:actors.setFootball,
    stats: () => ({...actors.stats(), crowd:ambient.stats}),
    update(dt, pose = {}) {
      session.update(pose);
      const state = session.getState();
      const t = performance.now()/1000;
      const step=pose.paused?0:dt,enabled=state.crowd&&!pose.indoor;
      const people=ambient.update(step,enabled,t,state);
      actions.busy=!!(pose.paused||options.busy?.());
      for(const p of clubs.update(step,state,enabled,t,actions))people.push(p);
      const gear=court.update(step,enabled,state,people);
      actors.update(dt,pose,state,people,t,gear);
    },
    dispose() {
      window.removeEventListener('pagehide',pageHidden);
      court.dispose();
      clubs.dispose();
      actors.dispose();
      session.dispose();
    },
  };
}
