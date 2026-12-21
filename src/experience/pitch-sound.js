// Small original mono samples. The same generator can run offline and in
// Web Audio. The graph and sample storage stay empty until sound is on.
const TAU=2*Math.PI;
const length={kick:.28,trap:.16,parry:.24,post:.58,mesh:.48,claps:.74,call:.22,whistle:.36};
export const pitchSounds=Object.freeze(Object.keys(length));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Right is the first column of the view camera's world matrix. Fade
// direction near the listener, so a trap at your own toe stays centred.
export function locateSound(camera,p,weight=1){
  const dx=p.x-camera.position.x,dy=p.y-camera.position.y,dz=p.z-camera.position.z;
  const d=Math.hypot(dx,dy,dz);
  if(!Number.isFinite(d)||d>=45)return null;
  const right=camera.matrixWorld.elements;
  const pan=.87*clamp((dx*right[0]+dy*right[1]+dz*right[2])/Math.max(2.85,d),-1,1);
  // Reserve headroom at the foot and retain distant transients on a phone.
  const gain=clamp(weight,0,1.24)*(1-d/45)**1.16/(1+.052*d);
  return {pan,gain,delay:d/343};
}

export function fieldClip(kind,rate=24000){
  if(!Object.hasOwn(length,kind))throw Error('Unknown field sound');
  const pcm=new Float32Array(Math.ceil(length[kind]*rate));
  let seed=3791,lo=0,mid=0,air=0,peak=0;
  const wave=(t,hz)=>Math.sin(TAU*hz*t);
  // Rapid pitch drop under the panel, then the quieter enclosed air.
  const drop=(t,body,bend,k)=>Math.sin(TAU*(body*t+bend*(1-Math.exp(-k*t))/k));
  const steps=[0,.158,.345,.57];
  for(let i=0;i<pcm.length;i++){
    const t=i/rate;
    seed=Math.imul(seed,1664525)+1013904223|0;
    const n=seed/2147483648;
    lo+=(n-lo)*.083;
    mid+=(n-mid)*.34;
    air+=(n-air)*.72;
    const crisp=air-mid,leather=mid-lo;
    let v=0;
    if(kind==='kick'||kind==='trap'){
      const trap=kind==='trap',k=trap?1.85:1;
      v=drop(t,trap?94:110,83,82)*Math.exp(-34*k*t)
       +.33*drop(t,199,121,103)*Math.exp(-47*k*t)
       +.24*wave(t,337)*Math.exp(-72*k*t)
       +(.89*leather+.75*crisp)*Math.exp(-146*k*t)
       +.12*leather*Math.exp(-39*Math.abs(t-.019));
    }else if(kind==='parry'){
      v=(.62*drop(t,102,85,43)+lo)*Math.exp(-38*t)
       +(leather*.79+crisp)*Math.exp(-109*t)
       +.48*leather*Math.exp(-83*Math.abs(t-.017));
    }else if(kind==='post'){
      v=.63*wave(t,321)*Math.exp(-13*t)+.31*wave(t,746)*Math.exp(-11*t)
       +.18*wave(t,1477)*Math.exp(-9.1*t)+.18*wave(t,2330)*Math.exp(-15*t)
       +.46*drop(t,103,92,90)*Math.exp(-40*t)+1.3*leather*Math.exp(-144*t);
    }else if(kind==='mesh'){
      // The frame hums under several progressively looser cord snaps.
      const snap=Math.exp(-83*t)+.67*Math.exp(-61*Math.abs(t-.032))
        +.41*Math.exp(-55*Math.abs(t-.094))+.27*Math.exp(-32*Math.abs(t-.173));
      v=(leather+.82*crisp)*snap+.17*wave(t,308)*Math.exp(-17*t)
       +.29*drop(t,119,54,27)*Math.exp(-29*t)+.49*lo*Math.exp(-12*t);
    }else if(kind==='claps'){
      for(const [j,at] of steps.entries()){
        const dt=t-at;
        if(dt>=0&&dt<.12){
          const pulse=1-.14*(j%2);
          v+=pulse*((leather+.9*crisp)*Math.exp(-67*dt)+.24*wave(dt,632+j*58)*Math.exp(-136*dt)
             +.35*crisp*Math.exp(-190*Math.abs(dt-.0048)));
        }
      }
    }else if(kind==='call'){
      // Two soft notes carry the same signal as the radar pulse.
      for(const at of [0,.078]){
        const dt=t-at;
        if(dt<0)continue;
        const f=at?878:659;
        v+=Math.min(1,dt/.007)*(.85*wave(dt,f)+.16*wave(dt,2*f)+.15*leather)*Math.exp(-24*dt);
      }
    }else{
      const env=Math.min(1,t/.022)*Math.min(1,(length.whistle-t)/.091)*(.83+.17*wave(t,33));
      v=env*(.78*drop(t,2186,-134,63)+.49*wave(t,2271)+.35*crisp);
    }
    v*=Math.min(1,t/.00068,(length[kind]-t)/.014);
    pcm[i]=v;
    peak=Math.max(peak,Math.abs(v));
  }
  const scale=({kick:.62,trap:.42,parry:.58,post:.41,mesh:.53,claps:.51,call:.155,whistle:.115})[kind]/peak;
  for(let i=0;i<pcm.length;i++)pcm[i]*=scale;
  return pcm;
}

export function createPitchBus(ctx,out){
  const bank=new Map(),rate=24000;
  return function play(kind,strength,pan=0,delay=0){
    if(!Object.hasOwn(length,kind))return false;
    if(strength<.002)return true;
    let sample=bank.get(kind);
    if(!sample){
      const pcm=fieldClip(kind,rate);
      sample=ctx.createBuffer(1,pcm.length,rate);
      sample.getChannelData(0).set(pcm);
      bank.set(kind,sample);
    }
    const player=ctx.createBufferSource(),gain=ctx.createGain();
    player.buffer=sample;
    player.playbackRate.value=kind==='post'||kind==='whistle'?1:.951+.098*Math.random();
    gain.gain.value=clamp(strength,0,1.24);
    player.connect(gain);
    if(ctx.createStereoPanner&&Math.abs(pan)>.01){
      const stereo=ctx.createStereoPanner();
      stereo.pan.value=clamp(pan,-1,1);
      gain.connect(stereo).connect(out);
    }else gain.connect(out);
    player.start(ctx.currentTime+clamp(delay,0,.6));
    return true;
  };
}

