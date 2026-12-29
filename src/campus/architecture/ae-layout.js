// Same grid as B1. East is +u, towards Electrical is +v.
// Flight 12 at 88–96 s shows the tiled L, bridge, cross path and benches.
// The older aerial trace A9 follows the *edges of the two basins*. There
// is no building on that footprint. Dimensions below are reconstructed.
export const aeTurn=-8.8*Math.PI/180;
const c=Math.cos(aeTurn),s=Math.sin(aeTurn);
export function aeWorld(u,v){return [u*c+v*s,v*c-u*s];}
export function aeLocal(x,z){return [x*c-z*s,z*c+x*s];}
// The parking roofs are built with the forecourt, outside the building
// footprints. Keep the same bounds for the HUD and the visible bays.
export const parkingRows=[
  {first:69.6,z:.33,half:2.69,nearRoad:false,bays:13,pitch:3},
  {first:71.4,z:-11.2,half:2.51,nearRoad:true,bays:13,pitch:3}
];
export function inForecourtParking(x,z){
  if(x<65||x>115||z< -8||z>22)return false;
  const [u,v]=aeLocal(x,z);
  for(const row of parkingRows){
    if(u>=row.first-.16&&u<=row.first+row.bays*row.pitch+.16&&Math.abs(v-row.z)<=row.half+.16)return true;
  }
  return false;
}
export const gardenPools=[
  {x0:-19.7,x1:-5.25,z0:-7.69,z1:43.12},
  {x0:-4.25,x1:15.57,z0:-7.69,z1:5.19}
];
export const waterLine=.039;
export const gardenCoping=.318;
export const bridge={x0:-20.69,x1:-4.26,z:29.28,width:3.32,base:.063,rise:.674};
export const bridgeHeight=t=>bridge.base+4*bridge.rise*t*(1-t);
export const bridgeSteps=18;
export function onAEBridge(x,z){
  const u=x*c-z*s,v=z*c+x*s;
  return u>=bridge.x0-.055&&u<=bridge.x1+.055&&Math.abs(v-bridge.z)<=bridge.width*.5;
}
export function inGardenWater(x,z){
  if(x< -28||x>18||z< -12||z>46)return false;
  const u=x*c-z*s,v=z*c+x*s;
  if(onAEBridge(x,z))return false;
  for(const pool of gardenPools){
    if(u>pool.x0-.18&&u<pool.x1+.18&&v>pool.z0-.18&&v<pool.z1+.18)return true;
  }
  return false;
}
export function poolOutline(){
  return [[-19.7,-7.69],[15.57,-7.69],[15.57,5.19],[-5.25,43.12],[-19.7,43.12]]
    .map(([u,v])=>aeWorld(u,v));
}
export const aeRoadStart=-54.76;
// Leave a clear centre across the path. The clipped row and the mast trees
// stand either side of the road, not in the middle of the lawn.
export function clearGarden(x,z){
  if(x>35||x<-66||z>77||z< -14)return false;
  const u=x*c-z*s, v=z*c+x*s;
  return (u> -23&&u<16.65&&v> -9.4&&v<45.9) ||
    (u> -45.98&&u< -42.2&&v> -9.3&&v<27.91) ||
    (u> -53&&u<42&&v>26.1&&v<31.93) ||
    (u> -22&&u<40&&v>31.8&&v<68.3);
}
// The younger trees here are regularly clipped into a high, short crown.
export function appendGardenTrees(trees,look){
  let n=0;
  const add=(u,v,kind,scale,paint=1.14)=>{
    const [x,z]=aeWorld(u,v);
    const phase=++n*2.399963;
    trees.push([x,z,look[kind],scale*(1+.047*Math.sin(13.06*n)),phase,paint]);
  };
  for(let i=0;i<11;i++)add(41.58-i*3.94,31.87+.21*Math.sin(i*5.3),'mastTrim',.95+.048*Math.cos(i*7));
  for(const u of [-22.68,-2.04])for(const v of [34.5,40.74])add(u,v,'mastTrim',.917);
  // Viewed across the pools these two rows overlap. The narrow, trimmed
  // crowns sit beside the benches. Only the other bank has tall palms.
  for(const v of [-5.187,.885,6.98,12.99,19.06,25.5])add(-22.68,v,'mastTrim',.872+.073*Math.cos(v));
  for(const v of [10.3,16.25,22.64])add(-2.04,v,'palm',.81+.08*Math.sin(v));
  for(const u of [-19.92,-14.85,-9.95,-4.84])add(u,45.88,'mastTrim',.95);
  for(const u of [3.3,8.11,13.48])add(u,8.42,'palm',.89);
  for(const v of [14.1,20.68,25.8])add(11.78,v,'palm',.79);
  for(const u of [-24.11,-30.08,-36.07,-42.02,-47.97])add(u,32.64,'mastTrim',.862);
}
