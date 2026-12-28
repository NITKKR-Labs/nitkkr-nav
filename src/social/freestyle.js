// Keep the motion player and its sampled channels out of the opening path.
// A gesture panel, a nearby rehearsal, or a visitor can request it first.
const supported=false;
let create=null,loading=null,retryAt=0;
export const hasSteps=()=>supported||!!create;
export const stepsReady=()=>!!create;
export async function prepareSteps(encoded){
  if(create)return true;
  if((!supported&&!encoded)||performance.now()<retryAt)return false;
  loading??=import('./dance-player.js').then(player=>{
    player.installSteps(encoded);
    create=player.createFreestyle;
    return true;
  }).catch(()=>{
    retryAt=performance.now()+5000;loading=null;
    return false;
  });
  return loading;
}
export function createFreestyle(rig){
  let sample;
  return (person,move,age)=>{
    if(!create){if(!loading)void prepareSteps();return;}
    sample??=create(rig);
    sample(person,move,age);
  };
}
