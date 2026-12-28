import {gesture} from './protocol.js';
import {MathUtils} from 'three';

// Use the same event clock as the skeleton. Keep the existing expression
// channel free for room and match playback without another network field.
const smooth=MathUtils.smoothstep;
export function gestureExpression(person,t,rest){
  if(!person.emote)return rest;
  const g=gesture(person.emote);
  if(!g||!Number.isFinite(person.until))return rest;
  const left=person.until-t,age=g.seconds-left;
  const weight=smooth(age,0,.29)*smooth(left,0,.41);
  if(!weight)return rest;
  let smile;
  switch(g.id){
    case 'namaste':smile=.58+.064*Math.cos(1.95*age);break;
    case 'highfive':smile=.68+.22*smooth(age,.51,.97);break;
    case 'beckon':smile=.62-.093*Math.cos((age-.46)*Math.PI*2/.683);break;
    case 'peace':smile=.85+.048*Math.sin(age*4.3);break;
    case 'laugh':{
      const burst=smooth(age,.43,.79)*(1-smooth(age,1.74,2.24));
      const echo=Math.sin(Math.PI*smooth(age,2.24,2.91));
      smile=.764+burst*(.156+.08*Math.cos(16.7*age))+.171*echo;
      break;
    }
    case 'stretch':smile=.46-.12*Math.sin(age*Math.PI/g.seconds);break;
    case 'sit':case 'point':smile=.51;break;
    case 'wave':smile=.749;break;
    case 'cheer':smile=.968;break;
    default:smile=.807+.052*Math.sin(age*Math.PI*2.5);
  }
  return rest+(smile-rest)*weight;
}

// Each movement owns its clock. Matching the face to the same phase
// keeps a room spectator and a slow-motion replay on the same gesture.
// Stay at the neutral value on both sides of a repeated gesture.
export function footballExpression(workout){
  if(!Number.isFinite(workout?.phase))return .25;
  const phase=workout.phase;
  const beat=Math.sin(Math.PI*phase);
  const lift=beat*beat;
  switch(workout.kind){
    case 'applaud':return .25+.69*lift*(2-lift);
    case 'coach':return .25+lift*(.33+.089*Math.sin(6*Math.PI*phase));
    case 'beckon':return .25+.385*lift;
    case 'listen':return .25+.132*lift;
    case 'parry':return .25-.232*lift;
    case 'trap':case 'instep':return .25-.19*lift;
    default:return .25;
  }
}
