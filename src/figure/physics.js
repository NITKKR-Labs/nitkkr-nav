// Start the solver while the terrain and graphics resources are loading.
import RAPIER from './rapier/rapier.mjs';
export {RAPIER};
export const physicsComing=RAPIER.init();
// The boot screen reports failures at the point where the engine awaits it.
physicsComing.catch(()=>{});

