// Hand-shaped sections in metres. In bind space all animals face +X.
// The section's first radius is in the sagittal plane. The second runs
// from side to side. Adjacent sections share normals and skin weights.
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {point,seed,side,vector,TAU} from './math.js';

export function skin(coarse=false){
  const position=[],paint=[],rig=[],index=[],detail=[];
  const rng=seed(27813);
  function vertex(p,color,bone,part,u=0,v=0,w=0){
    const id=position.length/3;
    position.push(p.x,p.y,p.z);
    paint.push(...color,part);
    if(Array.isArray(bone))rig.push(bone[0],bone[1],bone[2]);
    else rig.push(bone,bone,0);
    detail.push(u,v,w);
    return id;
  }
  function quad(a,b,c,d){
    index.push(a,b,c,c,d,a);
  }
  const size=(n)=>coarse?Math.max(4,Math.round(n*.53)):n;
  function loft(rows,color,bone,part=0,facets=10,axis=side){
    const n=size(facets),centres=rows.map(r=>vector(r[0],r[1],r[2]));
    const start=position.length/3;
    for(let j=0;j<rows.length;j++){
      const [,,,a,b,tag=bone,tint=color]=rows[j];
      const dir=centres[Math.min(rows.length-1,j+1)].clone().sub(centres[Math.max(0,j-1)]).normalize();
      let across=axis;
      if(Math.abs(axis.dot(dir))>.996)across=vector(1,0,0);
      const vertical=vector().crossVectors(across,dir).normalize();
      const lateral=vector().crossVectors(dir,vertical);
      for(let i=0;i<n;i++){
        const p=centres[j].clone(),theta=TAU*i/n;
        p.addScaledVector(vertical,a*Math.cos(theta));
        p.addScaledVector(lateral,b*Math.sin(theta));
        vertex(p,tint,tag,part,j/(rows.length-1),Math.sin(theta),Math.cos(theta));
        if(j>0){
          const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;
          quad(a,b,b+n,a+n);
        }
      }
    }
    for(let i=1;i<n-1;i++){
      const last=start+(rows.length-1)*n;
      index.push(start,start+i+1,start+i,last,last+i,last+i+1);
    }
  }

  function ellipsoid(p,r,color,bone,part=0,facets=10,angle=0,twist=0){
    const [x,y,z]=p,[a,b,c]=r,rows=[],n=size(Math.max(4,Math.floor(facets*.66)));
    const dx=Math.cos(angle),dy=Math.sin(angle),yaw=Math.cos(twist),s=Math.sin(twist);
    for(let j=0;j<=n;j++){
      const theta=Math.PI*j/n,t=-a*Math.cos(theta),h=Math.max(.008,Math.sin(theta));
      rows.push([x+t*dx*yaw,y+t*dy,z+t*dx*s,b*h,c*h]);
    }
    loft(rows,color,bone,part,facets,vector(-s,0,yaw));
  }
  function strand(points,radii,color,bone,part=0,facets=5){
    const rows=points.map((p,i)=>{
      const q=point(p),r=typeof radii==='number'?radii:radii[i];
      return [q.x,q.y,q.z,r,r];
    });
    loft(rows,color,bone,part,facets);
  }
  function geometry(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(position,3));
    g.setAttribute('aPaint',new Float32BufferAttribute(paint,4));
    g.setAttribute('aSkin',new Float32BufferAttribute(rig,3));
    g.setAttribute('aDetail',new Float32BufferAttribute(detail,3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return {vertex,quad,loft,ellipsoid,strand,geometry,coarse,rng};
}
