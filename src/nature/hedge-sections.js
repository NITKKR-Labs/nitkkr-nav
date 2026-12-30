import {BufferAttribute,BufferGeometry,DynamicDrawUsage} from 'three';
import {maxOpenings} from './plant-breaks.js';

// The six sides of a roadside hedge are normally long uninterrupted
// quads. Insert a short run of cross-sections into the existing draw
// around each touch. All new points start on the original planes and
// carry interpolated texture coordinates. The rest of the row stays put.
const pitch=.134,steps=11;
export function flexibleHedges(positions,normals,coords,runs,rig){
  const geometry=new BufferGeometry(),start=positions.length/3;
  const reserve=maxOpenings*(steps*2+1);
  const columns=['position','normal','aAt'].map((name,i)=>{
    const data=new Float32Array((start+12*reserve)*3);
    data.set([positions,normals,coords][i]);
    const attr=new BufferAttribute(data,3).setUsage(DynamicDrawUsage);
    geometry.setAttribute(name,attr);
    return attr;
  });
  const index=new (start+12*reserve>65535?Uint32Array:Uint16Array)(start+36*reserve);
  for(let i=0;i<start;i++)index[i]=i;
  geometry.setIndex(new BufferAttribute(index,1).setUsage(DynamicDrawUsage));
  geometry.setDrawRange(0,start);
  const sources=new Map(runs.map((run,n)=>[run,n*60]));
  const divided=new Map(),previous=[];
  function newPoint(v,a,b,t){
    for(const attr of columns){
      const p=attr.array;
      for(let j=0;j<3;j++){
        const first=p[a*3+j];
        p[v*3+j]=first+t*(p[b*3+j]-first);
      }
    }
    return v;
  }
  function quad(i,a,b,c,d){
    index[i]=a;index[i+1]=b;index[i+2]=c;
    index[i+3]=a;index[i+4]=c;index[i+5]=d;
  }
  function sync(bends){
    divided.clear();
    for(const c of bends){
      const run=c.plant.run;
      if(!sources.has(run))continue;
      const [x,z,u,v]=run,length=Math.hypot(u-x,v-z);
      const middle=Math.round(((c.x-x)*(u-x)+(c.z-z)*(v-z))/(length*pitch));
      if(!divided.has(run))divided.set(run,new Set());
      const marks=divided.get(run);
      for(let i=middle-steps;i<=middle+steps;i++){
        const f=i*pitch/length;
        if(f>.0001&&f<.9999)marks.add(f);
      }
    }
    if(!divided.size&&!previous.length)return;
    const elements=geometry.index;
    for(const base of previous){
      for(let k=base;k<base+36;k++)index[k]=k;
      elements.addUpdateRange(base,36);
    }
    previous.length=0;
    let point=start,tail=start;
    for(const [run,values] of divided){
      const base=sources.get(run),marks=Array.from(values).sort((a,b)=>a-b);
      previous.push(base);
      for(let k=0;k<6;k++){
        const f=base+k*6;
        let a=f,d=f+5;
        // First side runs from end to start, second from start to end.
        for(let j=0;j<marks.length;j++){
          const t=k<3?1-marks[marks.length-j-1]:marks[j];
          const b=newPoint(point++,f,f+1,t),c=newPoint(point++,f+5,f+2,t);
          quad(tail,a,b,c,d);
          tail+=6;a=b;d=c;
        }
        quad(f,a,f+1,f+2,d);
      }
      elements.addUpdateRange(base,36);
    }
    if(tail>start){
      elements.addUpdateRange(start,tail-start);
      for(const attr of columns){
        attr.addUpdateRange(start*3,(point-start)*3);
        attr.needsUpdate=true;
      }
    }
    geometry.setDrawRange(0,tail);
    elements.needsUpdate=true;
  }
  if(rig)rig.onChange=sync;
  return geometry;
}
