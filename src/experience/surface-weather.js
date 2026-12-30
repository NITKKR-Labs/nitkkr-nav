// A compressed weather clock for a walk, in millimetres of liquid water
// equivalent. Precipitation is a flux. Snow, the damp film and ponding
// persist across changes to the sky, time and camera. Material shaders
// distribute the supply over their own hollows, shelter and relief.
const snowCapacity=4.8,liquidCapacity=1.5;
const clamp=t=>Math.max(0,Math.min(1,t));
const rate=30;

export function surfaceWeather(){
  const surface={wet:0,pond:0,snow:0,snowfall:0,rain:0,particle:0,liquid:0,pack:0};
  let carry=0,id;
  function read(){
    const pool=clamp((surface.liquid-.14)/(liquidCapacity-.14));
    const film=clamp(surface.liquid/.54);
    surface.snow=surface.pack/snowCapacity;
    surface.wet=film*(2-film);
    surface.pond=pool*(1.35-.35*pool);
  }
  function select(w,staged=false){
    const rain=w.rain||0,snow=w.snow||0;
    // Live reports may represent very light showers. Keep their reported
    // values unchanged, varying just the rate reaching the ground.
    const scale=Number.isFinite(w.mm)&&w.mm>0?Math.max(.18,Math.min(1.24,Math.sqrt(w.mm/(rain>.85?5:1.25)))):1;
    surface.rain=clamp(rain*scale);
    surface.snowfall=clamp(snow*scale);
    surface.particle=w.particle||0;
    // A cover is a composed moment in time. During ordinary play only
    // “After rain” can request a shower that has already passed.
    if(staged){
      surface.pack=snow*snowCapacity;
      surface.liquid=(w.wet||0)*liquidCapacity;
      carry=0;
    }else if(w.id==='after'&&id!=='after'&&surface.liquid<.025&&surface.pack===0){
      surface.liquid=.96*liquidCapacity;
    }
    id=w.id;
    read();
  }
  function advance(dt,w,altitude){
    if(!(dt>0&&Number.isFinite(dt)))return;
    const {rain,snowfall}=surface;
    if(!rain&&!snowfall&&!surface.liquid&&!surface.pack)return;
    carry+=dt*rate;
    const steps=Math.floor(carry+1e-9);
    if(!steps)return;
    carry-=steps;
    const daylight=clamp(altitude)*(1-.86*(w.cloud||0));
    const warmth=clamp((w.temp??(rain?14:w.id==='mist'?4:11+9*daylight))/22);
    const dry=1-clamp((w.humidity??(rain?96:w.id==='mist'?95:57))/100);
    const breeze=clamp((w.wind||0)*.17);
    // Powder settles into a finite layer. Rain and sun transfer mass to
    // the liquid reservoir. More water runs off as depressions fill up.
    const deposit=.119*snowfall/rate;
    // A light sub-zero snowfall can still settle, even on a sunny day.
    const melt=snowfall>0?0:(.035+.119*warmth+.063*daylight+.078*rain)/rate;
    const inflow=rain*(.066+.061*rain)/rate;
    const evaporation=(.004+dry*(.015+.025*warmth+.038*daylight+.014*breeze))*(rain?.25:1)/rate;
    for(let i=0;i<steps;i++){
      const thaw=Math.min(surface.pack,melt);
      surface.pack=Math.min(snowCapacity,surface.pack+deposit-thaw);
      const drainage=.018*surface.liquid/liquidCapacity/rate;
      const level=surface.liquid+thaw+inflow-evaporation-drainage;
      surface.liquid=Math.min(liquidCapacity,Math.max(0,level));
    }
    read();
  }
  return {surface,select,advance};
}
