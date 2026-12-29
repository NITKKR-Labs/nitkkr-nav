// Space contacts by distance rather than frame count. A short run
// produces the same swath at 30 Hz as at 144 Hz, with no long tracks
// across a jump, a camera cut or a teleport.
export function grassContact(field) {
  let x,z,carry=0;
  const stride=.112;
  function clear(){x=z=undefined;carry=0;}
  function advance(p,dt,enabled=true){
    if(!enabled||!p.onGround||p.y>.21||p.y<-.18||!dt){clear();return;}
    const ax=x,az=z;
    x=p.x;z=p.z;
    if(ax===undefined)return;
    const dx=x-ax,dz=z-az;
    const d=Math.hypot(dx,dz);
    if(d>Math.min(1.3,.055+dt*12)){carry=0;return;}
    if(d<1e-5)return;
    const speed=Math.min(1,d/dt/6.4);
    for(let length=stride-carry;length<=d+1e-8;length+=stride){
      const u=ax+dx*length/d,v=az+dz*length/d;
      if(field.growthAt(u,v)>.07)field.bend(u,v,.294+.146*speed,dx,dz,.329+.265*speed,.94);
    }
    carry=(carry+d)%stride;
    if(stride-carry<1e-8)carry=0;
  }
  return {advance,clear};
}
