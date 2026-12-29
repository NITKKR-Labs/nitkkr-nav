// Fixed loops in surveyed clearings. Re-run tools/fauna-check.mjs after
// moving paving, trees, benches or gates. Coordinates are metres east
// and south. The location of the pair at student parking comes from
// drone clip 0001 at 02:20–02:30. Other routes are simulations.
import {TAU,clamp,mix,smooth,wrap,delta,vector} from './math.js';

export const HABITATS=[
  // id, centre, major and minor radii, heading, size, coat, start,
  // rest duration, ground. The paved forecourt is 3 cm above grade.
  ['bench',529.83,-3.169,1.81,.357,.1,.83,0,.46,17,.03],
  ['shelter',534.67,-2.014,1.59,.433,.09,.85,1,.58,22,.03],
  ['h1',389.47,282.63,1.92,1.05,.203,1,2,.91,19,0],
  ['h3',313.74,124.38,2.17,1.12,.214,.95,3,.59,27,0],
  ['h8',222.68,693.41,3.12,1.04,.402,.96,4,.84,14,0],
  ['h11',272.4,423.91,2.91,1.4,.75,.98,5,.69,18,0],
  ['gh1',-230.7,195.47,2.07,1.03,-.83,.92,2,.81,25,0],
  ['peacock',-360.09,-62.5,3.05,1.65,-.8,1,6,.98,14,0],
  ['peahen',-354.04,-62.87,2.35,1.72,.12,.94,7,.512,15,0],
  ['gate-path',569.48,18.144,1.34,.319,.219,.927,4,.27,13,.16],
  ['garden-path',-3.188,29.85,1.901,.42,.154,.932,2,.78,17,.042],
];

function track(x,z,A,B,turn,start){
  const steps=256,distances=new Float32Array(steps+1);
  const c=Math.cos(turn),s=Math.sin(turn);
  let u=A*Math.cos(TAU*start),v=B*Math.sin(TAU*start);
  let last=Math.atan2(B*Math.cos(TAU*start),-A*Math.sin(TAU*start));
  for(let i=1;i<=steps;i++){
    const t=TAU*(i/steps+start),a=A*Math.cos(t),b=B*Math.sin(t);
    // Walking round a narrow bend also costs a lateral step. Including
    // the change of bearing in the stride coordinate slows that turn
    // and prevents the animal spinning around its planted hind paws.
    const heading=Math.atan2(B*Math.cos(t),-A*Math.sin(t));
    distances[i]=distances[i-1]+Math.hypot(a-u,b-v,.625*delta(heading-last));
    last=heading;
    u=a;v=b;
  }
  const length=distances[steps];
  function sample(distance,out){
    const d=wrap(distance,length);
    let lo=0,hi=steps;
    while(lo+1<hi){
      const m=(lo+hi)>>1;
      if(distances[m]<d)lo=m;else hi=m;
    }
    const theta=TAU*(start+(lo+(d-distances[lo])/(distances[hi]-distances[lo]))/steps);
    const q=Math.cos(theta),t=Math.sin(theta);
    out.x=x+c*A*q-s*B*t;
    out.z=z+s*A*q+c*B*t;
    out.yaw=turn+Math.atan2(B*q,-A*t);
    return out;
  }
  return {sample,length};
}

// Four-beat walk. The hind foot on one side lands just before the front
// foot on that side. Each foot remembers a point on the *curved* path at
// the middle of stance and pivots off its toes before the next step.
const phaseOffsets=[.76,.26,0,.5];
const footBind=[[.198,-.073],[.198,.073],[-.228,-.079],[-.228,.079]];
function gait(s,distance,route,stride,pose){
  const {bird,walk,feet,size}=s;
  const stance=bird?.61:.625;
  const phase=distance/stride;
  s.phase=wrap(phase);
  const c=Math.cos(s.yaw),sn=Math.sin(s.yaw);
  for(let i=0;i<feet.length;i++){
    const t=wrap(phase+(bird?.5*i:phaseOffsets[i])),foot=feet[i];
    const step=clamp((t-stance)/(1-stance));
    const back=i>=2;
    const x=bird?.023:footBind[i][0],z=bird?(i?.055:-.055):footBind[i][1];
    const advance=(stance*.5-t+smooth(0,1,step))*stride;
    const landing=route.sample(distance+advance,pose);
    const dx=(landing.x-s.x)/size,dz=(landing.z-s.z)/size;
    // Roll off the inside of very tight turns instead of crossing feet.
    const a=clamp(delta(landing.yaw-s.yaw),-.32,.32),u=Math.cos(a),v=Math.sin(a);
    foot.dx=walk*(dx*c+dz*sn+x*(u-1)-z*v);
    foot.dz=walk*clamp(-dx*sn+dz*c+x*v+z*(u-1),-.072,.072);
    foot.lift=Math.sin(Math.PI*step)**2*walk*(bird?.065:back?.06:.07);
    foot.rock=-(Math.sin(Math.PI*step)**2)*walk*(bird?.95:.66)*Math.sin(Math.PI*step*1.36);
  }
}

function stridePhase(t,length,seconds,ramp){
  // Smooth acceleration and deceleration, constant central speed. Both
  // halves integrate to exactly half a lap regardless of frame rate.
  if(t<=0)return [0,0];
  if(t>=seconds)return [length,0];
  const h=Math.min(t,seconds-t);
  const v=h/ramp;
  const x=(h<ramp?ramp*(v**3-.5*v**4):h-ramp/2)/(seconds-ramp);
  return [(t<=seconds*.5?x:1-x)*length,smooth(0,1,v)];
}
export function animal(spec,i=0){
  const [id,x,z,A,B,angle,size,coat,start,pause,y]=spec;
  const bird=coat>=6;
  const route=track(x,z,A,B,angle,start),arc=route.length*.5;
  const n=Math.round(arc/((bird?.39:.576)*size));
  const stride=arc/n;
  const ramp=bird?.75:.63;
  const speed=(bird?.476:.756)*size;
  const seconds=arc/speed+ramp;
  const stop=bird?4.61:5.77;
  const cycle=seconds*2+stop+pause;
  const s={id,coat,bird,x,y,z,size,heading:0,yaw:0,pitch:0,time:0,clock:id==='shelter'?seconds:bird?cycle-pause+.84:cycle*([0,.036,.767,.52,.067,.109,.79,.011,.095][i]??0),
    energy:Math.sin(i*2763)*.5+.5,walk:0,lie:0,alert:0,sniff:0,pant:0,blink:0,call:0,display:0,curve:0,
    phase:0,feet:Array.from({length:bird?2:4},()=>({dx:0,dz:0,lift:0,rock:0}))};
  const pose={};
  function locate(){
    const t=s.clock;
    const [d,w]=t<seconds+stop?
      stridePhase(t,arc,seconds,ramp):stridePhase(t-seconds-stop,arc,seconds,ramp);
    const dist=t<seconds+stop?d:d+arc;
    s.walk=w;
    route.sample(dist,s);
    gait(s,dist,route,stride,pose);
    s.heading=s.yaw;
    if(bird)s.curve=clamp(delta(s.heading-route.sample(dist-1,pose).yaw)*.78,-.704,.704);
    s.yaw=0;
    return dist;
  }
  // In survey flight 0001 the two dark dogs cross in front of the
  // scooter stand around 02:08. By 02:22 one is investigating the tree.
  // Fit those beats to the clear tile in the reconstruction. Seeking the
  // video, pausing or changing replay speed should seek the poses too.
  function parkingCue(second){
    const near=id==='bench';
    const end=near?141.75:134.25;
    const start=end-seconds/(near?.934:1.12);
    const p=clamp((second-start)/(end-start));
    s.clock=seconds+stop+p*seconds;
    s.time=second;
    locate();
    s.alert=0;s.lie=0;s.pitch=.024;s.pant=.29;
    s.sniff=near?smooth(141.77,143.75,second)*(1-smooth(148,150,second)):0;
    s.yaw=near?-.68*smooth(140,142.33,second):.61*smooth(133.5,136,second);
    s.blink=1-smooth(.008,.082,Math.abs(wrap(second+1.683*i,5.17)-2.21));
    return s;
  }
  let eyeTurn=0,eyeLift=0,pace=1;
  function update(dt,listener,night=0,wet=0,displaySeason=false){
    let dx=listener.x-s.x,dz=listener.z-s.z;
    const range=Math.hypot(dx,dz);
    const close=1-smooth(1.35,bird?5.8:5.25,range);
    const attentive=1-Math.exp(-dt*(close>s.alert?4.2:1.84));
    s.alert=mix(s.alert,close,attentive);
    const ahead=delta(Math.atan2(dz,dx)-s.heading);
    const near=1-smooth(.95,1.66,range);
    const idle=s.clock>2*seconds+stop;
    const blocked=near*Math.max(0,Math.cos(ahead));
    const speed=idle?mix(1-.54*Math.max(wet,night),1.89,close):1-.99*blocked;
    pace=mix(pace,speed,1-Math.exp(-dt*6.1));
    s.clock=wrap(s.clock+dt*pace,cycle);
    locate();
    s.time+=dt;
    const t=s.time+i*2.513;
    const look=delta(Math.atan2(dz,dx)-s.heading);
    eyeTurn=mix(eyeTurn,clamp(look,-.94,.94),1-Math.exp(-dt*5.44));
    eyeLift=mix(eyeLift,clamp(Math.atan2(listener.y+.42-s.y,range),-.05,.45),1-Math.exp(-dt*3.11));
    s.yaw=mix(.144*Math.sin(t*.81)+.19*Math.sin(t*1.21),eyeTurn,s.alert);
    s.pitch=s.alert*eyeLift;
    const rest=s.clock-2*seconds-stop;
    const restFactor=smooth(.7,2.23,rest)*(1-smooth(pause-2.41,pause-.86,rest));
    s.lie=bird?0:restFactor*(1-smooth(.72,1,s.alert));
    const sniff=s.clock-seconds;
    const reach=smooth(.12,1.3,sniff)*(1-smooth(stop-1.51,stop-.22,sniff));
    s.sniff=(bird?Math.pow(.5+.5*Math.sin(t*4.7),2.1):1)*reach*(1-s.alert);
    s.pant=(1-smooth(.23,.98,wet+night))*(.77+.23*Math.sin(t*.441))*(1-s.lie);
    s.blink=1-smooth(.009,.092,Math.abs(wrap(t,4.96)-2.35));
    if(bird){
      const fan=coat===6&&displaySeason&&wet<.71&&night<.14&&range>2.85?
        smooth(.66,3.07,rest)*(1-smooth(pause-3.51,pause-.62,rest)):0;
      s.display+=clamp(fan-s.display,-dt*.69,dt*.56);
      const call=rest-4.01;
      s.call=displaySeason&&coat===6?Math.max(0,Math.sin(Math.PI*clamp(call/.61)))**2:0;
    }
    return s;
  }
  locate();
  update(0,{x:x+15,z,y:1.4});
  return {s,route,id,cycle,update,locate,parkingCue:coat<2?parkingCue:null,centre:vector(x,y,z),radius:A+2.45};
}
