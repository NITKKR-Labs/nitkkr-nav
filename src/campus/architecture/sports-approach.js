// Local survey 0008. The gate and walk aim past the blue return stair.
// The front sign sits 9 m north of that route. The court connects them.
// See research/flight-registration.md for the station and residuals.
export const WEST_FACE={x:-101.304,z:-252.631,turn:-94.895*Math.PI/180,
  width:24.62,project:5.096,signWidth:6.811,signHeight:.856,signBase:2.696,
  front:4.901,rear:1.299,bay:3.383};
export const DRIVE={x:-117.853,z:-244.084,span:5.014,turn:-2.366*Math.PI/180};
export const walkZ=x=>DRIVE.z-.050*(x-DRIVE.x);
export function facePoint(u,out=0){
  const {x,z,turn}=WEST_FACE;
  return [x+u*Math.cos(turn)+out*Math.sin(turn),z-u*Math.sin(turn)+out*Math.cos(turn)];
}
export function drivePier(side){
  const {x,z,span,turn}=DRIVE;
  return [x+side*span/2*Math.sin(turn),z+side*span/2*Math.cos(turn)];
}
// Retain the original tree seed sequence. The tall crowns at the path
// are off centre in the overhead trace. The drive itself has no trunks.
export function driveTree(x,z){
  if(x< -135||x> -104||z< -265||z> -227)return;
  if(x===-122.4&&z===-247.5)return [-121.24,-249.71,9.74,'avenue2'];
  if(x===-119.4&&z===-235.5)return [-119.82,-239.06,10.21,'avenue1'];
  // Shift a metre west along the verge to clear the chase camera.
  if(x===-118.8&&z===-259.5)return [-121.12,-260.4,13.31];
  if(x>=-117.5||Math.abs(z-walkZ(x))<2.44)return null;
}
// The fourth light and grass exit sit in front of the north tree line.
// Faint circular marks in the overhead image disappear in the low pass.
export function northMastClear(x,z){
  return x>39&&x<74&&z> -340.4&&z< -322;
}
