// Each cycle starts with the left foot touching down. Period is seconds for
// two steps, support is the fraction of that period spent on a single shoe.
// Stride (metres per two steps) is also the clock for distant and networked
// students. Keep it by the animation, never by its playback speed or frame rate.
function tempo(speed, period, support, reach, drive, lean) {
  return Object.freeze({ speed, period, support, reach, drive, lean,
    stride: speed * period, cadence: 120 / period });
}
export const GAITS = Object.freeze({
  Walk:   tempo(1.45, 1,     0.577, 0.334, 0,    0.075),
  Jog:    tempo(3.6,  0.706, 0.292, 0.308, 0.62, 0.171),
  Run:    tempo(5.3,  0.636, 0.238, 0.293, 0.83, 0.217),
  Sprint: tempo(7,    0.546, 0.210, 0.275, 1,    0.278),
});

// The same blend controls the joint palette and the length of a complete
// left-to-left step cycle. A speed change must not advance one by the
// distance covered by the other. Keep the walk and jog distinct around
// their comfortable speeds, blending only as the runner changes gait.
export const locomotion=['Walk','Jog','Run','Sprint'];
const lerp=(a,b,t)=>a+(b-a)*t;
function smoothstep(x,lo,hi){
  const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
  return t*t*(3-2*t);
}
export function gaitAt(speed) {
  if(speed<GAITS.Walk.speed)return Math.max(.12,Math.min(1,speed/1.02))-1;
  if(speed<GAITS.Jog.speed)return smoothstep(speed,1.56,2.84);
  if(speed<GAITS.Run.speed)return 1+smoothstep(speed,3.76,5.22);
  return 2+smoothstep(speed,5.41,6.92);
}
export function crowdStride(speed) {
  const g=gaitAt(speed);
  if(g<0)return (g+1)*GAITS.Walk.stride;
  const n=Math.floor(g),a=GAITS[locomotion[n]].stride;
  return n===g?a:lerp(a,GAITS[locomotion[n+1]].stride,g-n);
}

// Student groups follow timed paths even on a seek in the campus clock.
// Integrate speed / stride along a smoothstep, rather than dividing the
// entire trip by the current stride as the walker slows down at a stop.
export function travelPhase(f,metres,seconds){
  if(f<=0 || metres<=0 || seconds<=0)return 0;
  const df=Math.min(1,f)/16;
  let phase=0;
  for(let j=0;j<16;j++){
    const u=df*(j+.5);
    const distance=6*metres*u*(1-u);
    phase+=distance*df/crowdStride(distance/seconds);
  }
  return phase;
}
