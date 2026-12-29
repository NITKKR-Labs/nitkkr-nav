import {smoothstep} from 'three/src/math/MathUtils.js';
import {courtLights} from './court-light.js';

// A bicycle under a street lamp casts away from its head. Blend the
// strongest nearby sources so passing a pair never flips the silhouette.
// Read the existing street-light list, and build the bins only on a night ride.
export function rideLight(field){
  const cells=new Map();
  const court=[{},{}];
  const cell=(x,z)=>x+z*2048;
  let current;
  function index(lights){
    current=lights;
    cells.clear();
    for(const source of lights){
      const [x,h,z]=source.at;
      if(h<2.5||source.beam)continue;
      const r=Math.min(26,source.reach??22);
      for(let j=Math.floor((z-r)/20);j<=Math.floor((z+r)/20);j++){
        for(let i=Math.floor((x-r)/20);i<=Math.floor((x+r)/20);i++){
          const key=cell(i,j);
          if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(source);
        }
      }
    }
  }
  return (x,y,z,night,out)=>{
    if(night<.12||!field.roadLamps?.length)return 0;
    const fade=smoothstep(night,.12,.72);
    if(courtLights(x,z,court)){
      const a=court[0],b=court[1],left=a.strength*a.strength,right=b.strength*b.strength;
      out.x=(left*a.x+right*b.x)/(left+right);
      out.z=(left*a.z+right*b.z)/(left+right);
      return fade*Math.min(.54,1.7*(a.strength+b.strength));
    }
    if(field.roadLamps!==current)index(field.roadLamps);
    const lights=cells.get(cell(Math.floor(x/20),Math.floor(z/20)));
    if(!lights)return 0;
    let sx=0,sz=0,total=0;
    for(const source of lights){
      const dx=x-source.at[0],dz=z-source.at[2],h=source.at[1]-y;
      const r=Math.min(26,source.reach??22),r2=dx*dx+dz*dz;
      if(h<2.45||r2>=r*r)continue;
      const w=(source.power??1)*(1-smoothstep(r2,.43*r*r,r*r))/(1+r2/(h*h))**1.5;
      total+=w*w;
      sx+=dx*w*w/(h-.68);sz+=dz*w*w/(h-.68);
    }
    if(total<.001)return 0;
    out.x=sx/total;out.z=sz/total;
    return .54*fade*smoothstep(Math.sqrt(total),.027,.395);
  };
}
