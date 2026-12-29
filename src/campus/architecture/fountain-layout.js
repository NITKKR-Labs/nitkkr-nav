// Local metres in the long axis of the Central Park basin. Share a
// single waterline between the apron, nozzles and planar reflection.
export const parkBasin={
  x:-369.55,z:-46.17,angle:172*Math.PI/180,
  level:.318,lip:.594,rx:8.382,rz:3.104,spacing:5.47
};
export const jetCount=9;
export const plumeCount=5;
export const gravity=9.81;
const turn=2*Math.PI;
export function parkOutline(){
  const {x,z,angle,rx,rz}=parkBasin;
  const c=Math.cos(angle),s=Math.sin(angle);
  return [[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]].map(([u,v])=>[x+c*u+s*v,z+c*v-s*u]);
}

// A parcel leaving a nozzle at a given instant keeps its initial speed.
// Its trajectory is independent of frame time, including on a time seek.
// The taller jets lose coherence near the apex and move further in wind.
export function nozzle(bank,i){
  const plume=i>=jetCount;
  const a=turn*(i%jetCount)/(plume?plumeCount:jetCount)+bank*.25;
  const r=plume?.083:.199;
  const height=plume?(bank?1.48:2.21)*(1+.102*Math.sin(1.72*i)):(bank?.585:.867);
  const lift=Math.sqrt(2*gravity*height);
  const duration=(lift+Math.sqrt(lift*lift+2*gravity*(parkBasin.lip-parkBasin.level)))/gravity;
  const reach=plume?.32+.121*Math.sin(7.61*i):1.592;
  return {bank,i,x:Math.sin(a),z:Math.cos(a),r,lift,duration,reach,plume,phase:1.793*i+bank*2.9};
}

// Analytic trajectory for geometry and continuity tests. The real-time
// shaders apply the equivalent equation per parcel with a steady breeze.
export function streamPoint(n,t,time,windX=0,windZ=0,out={}){
  const born=time-t*n.duration;
  const speed=1+.057*Math.sin(2.07*born+n.bank*.53)+.028*Math.sin(5.27*born+n.phase);
  const vy=n.lift*speed;
  const fly=(vy+Math.sqrt(vy*vy+2*gravity*(parkBasin.lip-parkBasin.level)))/gravity;
  const dt=t*fly;
  const r=n.r+n.reach*speed*dt/n.duration;
  const drag=dt*dt*(n.plume?.057:.044);
  out.x=n.bank*parkBasin.spacing+n.x*r+windX*drag;
  out.y=parkBasin.lip+dt*(vy-.5*gravity*dt);
  out.z=n.z*r+windZ*drag;
  return out;
}
