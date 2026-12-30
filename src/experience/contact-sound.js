// One-shots use the ambience buffer for friction, and a resonant transient
// for the object that hit it. The envelope and bandwidth follow the impact.
export function createContacts(ctx,out,noise,steps,tone,voice) {
  const rand=(a,b)=>a+Math.random()*(b-a);
  const clamp=(t,a,b)=>Math.min(b,Math.max(a,t));
  let lastSample=-1;
  function panOut(gain,pan){
    if(!ctx.createStereoPanner||Math.abs(pan)<.01){gain.connect(out);return;}
    const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);
    gain.connect(p).connect(out);
  }
  function scuff(freq,q,duration,amplitude,delay,pan,attack=.006){
    const at=ctx.currentTime+delay;
    const src=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();
    src.buffer=noise;
    f.type='bandpass';f.Q.value=q;
    f.frequency.setValueAtTime(freq,at);
    f.frequency.exponentialRampToValueAtTime(.58*freq,at+duration);
    g.gain.setValueAtTime(0,at);
    g.gain.linearRampToValueAtTime(amplitude,at+attack);
    g.gain.exponentialRampToValueAtTime(.0001,at+duration);
    src.connect(f).connect(g);
    panOut(g,pan);
    src.start(at,rand(.02,noise.duration-duration-.05));
    src.stop(at+duration+.005);
  }
  function turf(rate,gain,pan,delay){
    if(!steps.length)return scuff(1210,.69,.13,.024*gain,delay,pan);
    const i=(lastSample+1+Math.floor(Math.random()*Math.max(1,steps.length-1)))%steps.length;
    lastSample=i;
    // These recordings peak in their first millisecond. Round that
    // leading click and let the blades carry the softer release.
    const at=ctx.currentTime+delay,src=ctx.createBufferSource(),g=ctx.createGain();
    const f=ctx.createBiquadFilter();
    f.type='lowpass';f.frequency.value=2300*rate;f.Q.value=-2;
    src.buffer=steps[i];src.playbackRate.value=.93*rate;
    g.gain.setValueAtTime(0,at);
    g.gain.linearRampToValueAtTime(.044*gain,at+.006);
    g.gain.exponentialRampToValueAtTime(.0001,at+.17);
    src.connect(f).connect(g);panOut(g,pan);
    src.start(at);src.stop(at+.18);
  }
  // A sole compresses, grips, then rolls off. Short filtered transients
  // follow one plant. No pitched beeps or second impact at toe release.
  function tread(e,k,force,r,pan,delay){
    const {kind,surface}=e;
    const stop=kind==='brake',land=kind==='land';
    const grass=surface==='grass',snow=surface==='snow',dust=surface==='dust';
    const soft=grass||snow||dust,wet=surface==='wet'||surface==='water';
    const gain=k*(e.indoor?.77:1)*(land?1.34:stop?.89:.69+.14*force);
    const toe=delay+rand(.011,.025);
    if(!stop){
      const centre=(land?104:soft?133:176)*r;
      scuff(centre,.74,land?.197:.126,gain*(land?.353:soft?.127:.186),delay,pan,.009);
    }
    if(wet){
      const depth=surface==='water'?1:.49;
      scuff(900*r,.71,land?.219:.146,.074*gain*depth,delay,pan,.012);
      scuff(2470*r,.83,land?.234:.117,.048*gain*depth,toe,pan,.019);
    }else if(grass){
      turf(r*(stop?.86:1),gain,pan,delay);
      scuff(1320*r,.86,.156,.024*gain,toe,pan,.018);
    }else{
      const centre=snow?686:dust?995:surface==='wood'?480:1570;
      scuff(centre*r,stop?.96:.76,stop?.196:soft?.17:.096,
        gain*(stop?.045:soft?.032:.022),stop?delay:toe,pan,stop?.015:.009);
    }
  }
  function contact(e,pan=0,weight=1,delay=0){
    const {kind,surface,contact}=e;
    const force=clamp(e.force||0,0,1);
    if(weight<.015||force===0)return;
    const k=weight*(.18+.82*force**.82),r=rand(.938,1.066);
    if(kind==='branch'){
      // A brief dry catch and a softer fan of leaves. Keep the listener's
      // steady brush sound separate, so standing still cannot retrigger it.
      scuff(2150*r,.68,.091+.079*force,.037*k,delay,pan,.009);
      if(force>.52)scuff(896*r,1.16,.046,.032*k,delay+.013,-.16,.002);
      scuff(3870*r,.61,.131,.022*k,delay+.04,.17,.019);
      return;
    }
    if(kind==='foot'||kind==='land'||kind==='brake')return tread(e,k,force,r,pan,delay);
    const water=()=>{ // A short impact followed by returning drops.
      scuff(3030*r,.69,.148+.142*force,.194*k,delay,pan);
      scuff(1250*r,1,.186,.136*k,delay+.016,pan,.024);
      for(let i=0;i<2+2*force;i++){
        const f=rand(425,1650);
        tone(f,f*1.72,rand(.025,.064),rand(.01,.025)*k,delay+rand(.03,.23),clamp(pan+rand(-.17,.17),-1,1));
      }
    };
    if(kind==='swim'){water();return;}
    if(kind==='wall'){
      scuff(490*r,.53,.254,.136*k,delay,pan);
      tone(128*r,43,.194,.158*k,delay,pan);
    }else if(kind==='net'){
      if(surface==='grass')voice('mesh',k*.7,pan,delay);
      else{
        scuff(2710*r,.9,.38,.205*k,delay,pan,.025);
        scuff(3860*r,1.7,.16,.121*k,delay+.04,-.5*pan);
      }
    }else if(contact==='post'||contact==='save'||kind==='kick'){
      voice(contact==='post'?'post':contact==='save'?'parry':'kick',k*.86,pan,delay);
    }else if(surface==='wood'){ // Table and bat
      const b=kind==='bounce'?1130:1740;
      tone(b*r,b*.64*r,.053,k*.086,delay,pan);
      tone(b*.36*r,b*.345,.101,k*.057,delay,pan);
      scuff(3100*r,1.7,.042,k*.085,delay,pan);
    }else if(contact==='rim'){
      for(const f of [649,1365,1720])tone(f*r,f*.972*r,.206,k*.04,delay,pan);
      voice('trap',k*.46,pan,delay);
    }else if(surface==='rubber'||contact==='release'||contact==='board'){
      const release=contact==='release';
      const low=(contact==='board'?241:206)*r;
      tone(low,low*.53,.153,k*(release?.045:.139),delay,pan);
      tone(431*r,324*r,.11,k*.041,delay,pan);
      scuff(2390*r,.84,release?.145:.082,k*(release?.135:.098),delay,pan);
    }else voice('trap',k*.77,pan,delay);
  }
  // Short diegetic clicks. The music itself is handled by the score bus.
  function reward(gain,action){
    if(action!=='bank'&&gain<.65)return;
    const f=(action==='bank'?1190:920)*rand(.98,1.02);
    tone(f,f*.91,.082,.022*gain,.016,.08);
    tone(f*1.83,f*1.73,.14,.012*gain,.023,-.08);
    if(action==='bank')scuff(1770,1.4,.104,.082,0,0);
  }
  return {contact,reward};
}
