// A foot or tyre pushes the same fronts through the shaded road, court
// paint and reflected sky. No extra surface geometry or full-screen pass.
const capacity=9;
export const puddleWaves=/* glsl */ `
uniform int uWaveCount;
uniform vec4 uWaveBox;
uniform vec4 uWaveFront[${capacity}],uWaveShape[${capacity}];

vec2 puddleSlope(vec2 xz){
  if(uWaveCount==0 || any(lessThan(xz,uWaveBox.xy)) ||
     any(greaterThan(xz,uWaveBox.zw)))return vec2(0.);
  vec2 slope=vec2(0.);
  for(int i=0;i<${capacity};i++){
    if(i>=uWaveCount)break;
    vec4 front=uWaveFront[i]; // centre, outward distance, impulse
    vec4 shape=uWaveShape[i]; // forward axis, sideways stretch, wavelength
    vec2 p=xz-front.xy;
    if(dot(p,p)>(front.z+shape.w)*(front.z+shape.w))continue;
    vec2 along=shape.xy*dot(shape.xy,p);
    vec2 radial=along+(p-along)*shape.z;
    float r=length(radial);
    float d=(r-front.z)/shape.w;
    if(d< -2.95 || d>1.)continue;
    // Pressure changes sign across each crest. Its slower second wave
    // recedes into the wake instead of moving as a pair of bright hoops.
    float crest=(1.-smoothstep(.0,.64,abs(d)))-
      .86*(1.-smoothstep(.0,.67,abs(d+.68)));
    float follow=(1.-smoothstep(.0,.49,abs(d+1.51)))-
      .82*(1.-smoothstep(.0,.59,abs(d+2.06)));
    float gain=front.w*smoothstep(.0,.054,r)*(crest+.53*follow);
    slope+=radial*(gain/max(.001,r));
  }
  return clamp(slope,vec2(-.137),vec2(.137));
}
`;

// Advance the water and the thin meniscus quad with the same curve.
export const rippleScale=t=>.19+.81*t*(1.65-.65*t);

export function waveField(field,lite=false){
  if(field.puddleWaves)return field.puddleWaves;
  const max=lite?5:capacity;
  const active=[],pool=Array.from({length:max},()=>({}));
  const count={value:0};
  const box=new Float32Array(4),front=new Float32Array(capacity*4),shape=new Float32Array(capacity*4);
  Object.assign(field.uniforms,{uWaveCount:count,uWaveBox:{value:box},
    uWaveFront:{value:front},uWaveShape:{value:shape}});
  const stats={active:0,total:0,tyres:0,capacity:max};
  function pack(){
    count.value=stats.active=active.length;
    if(!active.length)return;
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(let i=0;i<active.length;i++){
      const w=active[i],j=i*4,t=w.age/w.life;
      const radius=w.radius*rippleScale(t);
      const width=.021+.109*radius;
      front[j]=w.x;front[j+1]=w.z;front[j+2]=radius;
      front[j+3]=w.strength*(1.-t)*(1.-.38*t);
      shape[j]=w.fx;shape[j+1]=w.fz;shape[j+2]=w.aspect;shape[j+3]=width;
      const reach=radius+width;
      x0=Math.min(x0,w.x-reach);z0=Math.min(z0,w.z-reach);
      x1=Math.max(x1,w.x+reach);z1=Math.max(z1,w.z+reach);
    }
    box[0]=x0;box[1]=z0;box[2]=x1;box[3]=z1;
  }
  function clear(){
    while(active.length)pool.push(active.pop());
    count.value=stats.active=0;
  }
  function update(dt,off){
    if(!active.length)return;
    if(off||dt>1||field.uniforms.uWet?.value<.1){clear();return;}
    if(!(dt>0))return;
    for(let i=active.length-1;i>=0;i--){
      const w=active[i];
      w.age+=dt;
      if(w.age>=w.life){pool.push(w);active.splice(i,1);}
    }
    pack();
  }
  function press(e,depth){
    if(!(depth>.075)||!Number.isFinite(e.x+e.z+e.force)||!(e.force>0))return;
    const tyre=e.kind==='roll';
    const force=Math.min(1,e.force);
    const dir=Number.isFinite(e.heading)?e.heading:Math.atan2(e.vz||0,e.vx||0);
    const w=pool.pop()||active.shift();
    w.x=e.x;w.z=e.z;w.age=0;
    w.fx=Math.cos(dir);w.fz=Math.sin(dir);
    w.radius=(tyre?.117+.224*force:.191+.399*force)*(.65+.35*depth);
    w.aspect=tyre?1.68:1.09+.165*force;
    w.strength=(tyre?.061:.094)*(.3+.7*force)*(.43+.57*depth);
    w.life=(tyre?.26+.181*force:.44+.431*force)*(.81+.19*depth);
    active.push(w);stats.total++;if(tyre)stats.tyres++;
    pack();
    return w;
  }
  field.puddleWaves={press,clear,update,stats};
  return field.puddleWaves;
}
