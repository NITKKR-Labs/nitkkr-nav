// Construction helpers for the ink cast. Design coordinates are in mm
// relative to the floor. A section is an array of [x,y,z,weights,brush].
import {BufferGeometry,Float32BufferAttribute,Uint8BufferAttribute,Vector3,CatmullRomCurve3,MathUtils} from 'three';

export const circle=Math.PI*2;
export const {smoothstep:smooth,lerp}=MathUtils;
export const signed=(v,p)=>Math.sign(v)*Math.abs(v)**p;
export const bell=(d,r)=>Math.exp(-(d*d)/(r*r));
export function skin(a,b=0,w=0){return [[a,b,0,0],[1-w,w,0,0]];}
export function surface(cols,rows,point,reverse=false,open=false){
  const v=[],w=[],ids=[],pen=[],ix=[];
  const width=cols+Number(open);
  for(let j=0;j<rows;j++)for(let i=0;i<width;i++){
    const [x,y,z,weight,style]=point(i/cols,j,i);
    v.push(.001*x,.001*y,.001*z);
    pen.push(...(style??[0,0,0]));
    if(weight){ids.push(...weight[0]); w.push(...weight[1]);}
    if(j===0||i===cols)continue;
    const a=(j-1)*width+i,b=(j-1)*width+(i+1)%width;
    if(reverse)ix.push(a,b,a+width,b,b+width,a+width);
    else ix.push(a,a+width,b,b,a+width,b+width);
  }
  const g=new BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position',new Float32BufferAttribute(v,3));
  g.setAttribute('aInk',new Float32BufferAttribute(pen,3));
  if(w.length){
    g.setAttribute('skinIndex',new Uint8BufferAttribute(ids,4));
    g.setAttribute('skinWeight',new Float32BufferAttribute(w,4));
  }
  g.computeVertexNormals();
  return g;
}
// Sweep a drawn profile down a cubic spline. The broad and narrow axes
// track the surface, even when a curl turns back on itself.
export function stroke(path,{joint,weight,n=8,steps=14,depth=.55,axis=[0,0,1],accent=0}={}){
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
  const wide=new CatmullRomCurve3(path.map(p=>new Vector3(p[3],p[4]??p[3]*depth,0)),false,'catmullrom',.36);
  const xr=new Vector3(),yr=new Vector3(),along=new Vector3(),view=new Vector3(...axis).normalize(),last=new Vector3();
  const rows=[];
  for(let j=0;j<=steps;j++){
    const t=j/steps,p=curve.getPoint(t),r=wide.getPoint(t);
    curve.getTangent(t,along);
    xr.crossVectors(along,view);
    if(xr.lengthSq()<.01&&j)xr.copy(last);
    if(j&&last.dot(xr)<0)xr.negate();
    yr.crossVectors(xr,along).normalize();
    xr.crossVectors(along,yr).normalize();
    last.copy(xr);
    rows.push([p,xr.clone().multiplyScalar(Math.max(.22,r.x)),yr.clone().multiplyScalar(Math.max(.18,r.y))]);
  }
  return surface(n,steps+1,(u,j)=>{
    const a=circle*u,c=Math.cos(a),d=Math.sin(a),[p,h,v]=rows[j];
    const x=p.x+c*h.x+d*v.x,y=p.y+c*h.y+d*v.y,z=p.z+c*h.z+d*v.z;
    return [x,y,z,weight?weight(x,y,z,j/steps):skin(joint),[c,j/steps,accent]];
  });
}
