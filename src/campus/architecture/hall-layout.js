// Physical A28. x and z in campus metres, y at the feet, face clockwise
// from north. The audience looks toward -z in the auditorium frame.
import { fieldPoint } from './sports-layout.js';

export const JUBILEE_HALL = {
  x:-99.7, z:143.45, yaw:-88, stageY:.581,
  rows:18, firstZ:-2.853, rowPitch:.895, seatPitch:.528,
  banks:[{x:-6.256,seats:7},{x:0,seats:11},{x:6.256,seats:7}],
};
export function hallPose(x,z,y=0,face=0) {
  return {...fieldPoint(JUBILEE_HALL,x,z), y, face:(face+JUBILEE_HALL.yaw+360)%360};
}
// Side +1 is to the right as one enters from the forecourt.
export function hallSpots(side=1) {
  const s=side<0?-1:1;
  return {
    forecourt:hallPose(s*2.021,6.913), doors:hallPose(s*2.021,-1.151),
    rear:hallPose(s*3.66,-1.842), aisle:hallPose(s*3.66,-10.447,0,-s*12),
    front:hallPose(s*3.66,-18.91,0,-s*27), stairs:hallPose(s*5.589,-18.88),
    landing:hallPose(s*5.589,-22.883,JUBILEE_HALL.stageY,180),
    stage:hallPose(0,-22.896,JUBILEE_HALL.stageY,180),
  };
}
