// Ground visible between the long goal-side trail and the pool. Heights
// cannot be inferred from an overhead crown mask alone. 0004 at 02:04,
// 0009 at 00:54 and 01:10 show short scrub here and taller growth along
// the rectangular green enclosure south of the pool. Coordinates are
// local metres. The two-metre shoulders feather the transition.
function ramp(v){const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t);}
export function roughMargin(x,z){
  if(x<115||x>249||z< -333||z> -172)return 0;
  const west=119.5-.060*(z+244);
  const east=195-.126*(z+314);
  const end=x<125?-199.3+(x-125)*1.44:-199.3+.177*(x-125);
  // Cut around the pool deck, the smaller green enclosure and the nets.
  const poolSide=Math.min(x-west,east-x,z+333,Math.max(x-137,z+323));
  const cut=Math.min(x-148,249-x,z+226-(x-188)*.145);
  const within=Math.min(Math.max(poolSide,cut),end-z);
  return ramp((within+.75)/3.2);
}

// Compact strip on the other side of the small border trees.
export function poolLawn(x,z){
  if(x<184||x>235||z< -270||z> -217)return 0;
  const u=x-209,v=z+244;
  const a=.9903*u+.1392*v,b=-.1392*u+.9903*v;
  return ramp(Math.min(18.4-Math.abs(a),19.4-Math.abs(b))/2.6);
}

// Stubble with low green bunches at the surviving growth cells.
// The placement is deterministic and shared by the two quality tiers.
// A clump uses one instance record per stem fan in the foliage buffer.
export function fieldScrub(random,eligible,small){
  const out=[];
  for(let i=0;i<1660;i++){
    const x=116+132*random(),z=-331+159*random();
    const turn=random()*Math.PI*2,v=random(),w=random(),tone=random(),seed=random();
    if(roughMargin(x,z)<.78||!eligible(x,z))continue;
    const green=v>.78,high=w**3;
    const h=green?.23+.46*high:.13+.24*high;
    const shade=.76+.37*tone;
    const color=green?[.134*shade,.20*shade,.056*shade]:[.36*shade,.276*shade,.14*shade];
    const r=.82*h+.12;
    // No stems reaching onto the neighbouring trails, paving or pool.
    if(!eligible(x+r,z)||!eligible(x-r,z)||!eligible(x,z+r)||!eligible(x,z-r))continue;
    for(let j=0;j<(small?2:green?5:3);j++){
      const a=turn+j*2.39996,c=Math.cos(a),s=Math.sin(a);
      const u=h*(.73+.51*(.5+.5*Math.cos(j*3.75+turn)))+.15;
      const y=h*(.82+.19*Math.sin(j*2.9+turn));
      out.push(x,y*.4,z,(seed+j*.271)%1,u*c,h*.06,u*s,green?j%2:4,
        -.09*s,y,.09*c,green?.005:.039,...color,-1);
    }
  }
  return out;
}
