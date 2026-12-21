import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';

// Cameras for football live with the pitch. The heading is measured
// clockwise from the long axis towards the east touchline.
export function pitchView(x,z,y,heading,pitch,fov){
  const field=COURTS.football;
  return {...fieldPoint(field,x,z),y,turn:heading+field.yaw,pitch,fov};
}
