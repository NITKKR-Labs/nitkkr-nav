// Work in solar elevation, so December and June do not share a fixed clock
// window. The x component of the sun points east in the morning.
function fade(lo,hi,value){
  const t=Math.min(1,Math.max(0,(value-lo)/(hi-lo)));
  return t*t*(3-2*t);
}

// x = clear, y = retreating storm, z = afterglow. The unused fraction
// belongs to the ordinary sky. Gold keeps the lake cover until sunset.
export function eveningLight(out,sun,weather,rainWater=0){
  const {x,y}=sun;
  if(x>-.32||y>.29||y<-.153)return out.set(0,0,0);
  const {id}=weather;
  if(id!=='clear'&&id!=='leaves'&&id!=='blossom'&&id!=='after'&&id!=='gold')
    return out.set(0,0,0);
  const amount=fade(.32,.74,-x)*fade(-.153,-.068,y)*(1-fade(.117,.29,y));
  const rose=1-fade(-.041,.014,y);
  const breakUp=id==='after'?1:fade(.065,.98,rainWater);
  const low=id==='gold'?0:amount*(1-rose);
  return out.set(low*(1-breakUp),low*breakUp,amount*rose);
}
