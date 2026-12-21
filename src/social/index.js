import { createSession } from './session.js';
import { createStudents } from './students.js';
import { createAmbient, pavingAt } from './ambient.js';

export { EMOTES, COLORS } from './protocol.js';
export { LOOK_OPTIONS, DEFAULT_LOOK } from './appearance.js';

export function createSocial(options) {
  const session = createSession(options);
  const actors = createStudents({...options,pavingAt});
  const ambient = createAmbient(options);
  function pageHidden() { session.leave(); }
  window.addEventListener('pagehide', pageHidden);
  return {
    ...session,
    group: actors.group,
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
      const people = ambient.update(pose.paused ? 0 : dt, state.crowd && !pose.indoor, t,state);
      actors.update(dt,pose,state,people,t);
    },
    dispose() {
      window.removeEventListener('pagehide',pageHidden);
      actors.dispose();
      session.dispose();
    },
  };
}
