// Street lamps are drawn as small, additive point sprites. They do not
// write depth, so a screen ray alone misses most of them. Reflect each
// visible fixture about the road plane, then send the camera just the
// strongest candidates. Projection and selection use no per-frame arrays.
import {smoothstep} from 'three/src/math/MathUtils.js';

export function wetLamps(lite=false) {
  const limit=lite?5:14;
  const rays=new Float32Array(4*limit);
  const heads=new Float32Array(4*limit);
  const tones=new Float32Array(4*limit);
  const priority=new Float32Array(limit+1);
  const chosen=Array.from({length:limit+1},()=>({}));
  const count={value:0};
  const uniforms={uRoadRay:{value:rays},uRoadHead:{value:heads},uRoadTint:{value:tones},uRoadCount:count};
  function update(camera,sources,enabled) {
    count.value=0;
    if(!enabled||!sources?.length)return;
    const view=camera.matrixWorldInverse.elements,proj=camera.projectionMatrix.elements;
    const eye=camera.matrixWorld.elements;
    if(eye[13]<.063||eye[13]>27)return;
    // Two extra angular margins retain the glow at the edges of a
    // shifted or vertical lens. A lamp itself can be above the screen.
    const fx=proj[0]*.5,fy=proj[5]*.5,cx=.5-proj[8]*.5,cy=.5-proj[9]*.5;
    let total=0;
    for(let i=0;i<sources.length;i++){
      const source=sources[i];
      const dx=source.at[0]-eye[12],dz=source.at[2]-eye[14];
      const d2=dx*dx+dz*dz;
      if(d2>78*78||d2<.002)continue;
      const y=source.at[1]-.1;
      const dy=-y-eye[13];
      const z=-(dx*view[2]+dy*view[6]+dz*view[10]);
      if(z<.2)continue;
      const x=dx*view[0]+dy*view[4]+dz*view[8];
      const h=dx*view[1]+dy*view[5]+dz*view[9];
      const u=cx+fx*x/z,v=cy+fy*h/z;
      const edge=Math.min(u,1-u,v,1-v);
      if(edge<-.23)continue;
      const length=Math.sqrt(d2+dy*dy);
      const head=source.head??2.6;
      const light=smoothstep(edge,-.23,-.03)*(1-smoothstep(length,43,78));
      const score=light*head/(length+4);
      if(score<=0||total>limit&&score<=priority[limit])continue;
      let next=Math.min(total,limit);
      const slot=chosen[next];
      while(next>0&&priority[next-1]<score){
        priority[next]=priority[next-1];
        chosen[next]=chosen[next-1];
        next--;
      }
      priority[next]=score;
      chosen[next]=slot;
      total=Math.min(limit+1,total+1);
      slot.x=dx/length;slot.y=dy/length;slot.z=dz/length;
      slot.width=.007+.063*head/(length+2);
      slot.colour=source.colour;
      slot.amplitude=light*(.32+.34*Math.min(2.6,head))/(1+.00084*d2);
      // The physical lamp head, before reflection. Its measured depth
      // lets the shader reject a source hidden behind a building.
      slot.depth=z-2*y*view[6];
      slot.u=cx+fx*(x+2*y*view[4])/Math.max(.01,slot.depth);
      slot.v=cy+fy*(h+2*y*view[5])/Math.max(.01,slot.depth);
    }
    count.value=Math.min(limit,total);
    const cut=total>limit?priority[limit]:0;
    for(let i=0;i<count.value;i++){
      const a=chosen[i],j=4*i;
      rays[j]=a.x;rays[j+1]=a.y;rays[j+2]=a.z;rays[j+3]=1/a.width;
      heads[j]=a.u;heads[j+1]=a.v;heads[j+2]=a.depth;
      tones[j]=a.colour[0];tones[j+1]=a.colour[1];tones[j+2]=a.colour[2];
      tones[j+3]=a.amplitude*(cut>0?smoothstep(priority[i],.947*cut,1.24*cut):1);
    }
  }
  return {limit,uniforms,update};
}
