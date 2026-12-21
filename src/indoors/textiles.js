// All cloth is built at unit scale. Rooms reuse these shapes across a
// corridor via instancing. The actual hems and pleats also cast shadows.
import {BoxGeometry,PlaneGeometry} from 'three';
function shape(g,f){
  const a=g.getAttribute('position');
  for(let i=0;i<a.count;i++)a.setXYZ(i,...f(a.getX(i),a.getY(i),a.getZ(i)));
  g.computeVertexNormals();
  return g;
}
const {cos,sin,abs,sqrt,pow,PI}=Math;
const limit=(v,r)=>Math.max(-r,Math.min(v,r));
function cushion(){
  return shape(new BoxGeometry(1,1,1,9,4,8),(x,y,z)=>{
    const d=pow(abs(x)*2,3)+pow(abs(z)*2,3);
    const thick=.106+.946*sqrt(Math.max(.008,(1-pow(2*x,4))*(1-pow(2*z,4))));
    // A slightly compressed centre and unevenly gathered corners.
    const folds=.031*sin(x*39+sin(7*z))*sin(12*z)*d;
    return [x*(1-.088*d)+.021*cos(z*8),y*thick+.044*d+folds,z*(1-.052*d)+.017*sin(x*11)];
  });
}
function mattress(){
  return shape(new BoxGeometry(1,1,1,8,3,7),(x,y,z)=>{
    const a=x-limit(x,.462),b=y-limit(y,.203),c=z-limit(z,.427);
    const m=1/Math.max(1,Math.hypot(a/.038,b/.297,c/.073));
    return [x+a*(m-1),y+b*(m-1)+.026*sin(x*16+cos(z*6))+.014*cos(z*23),z+c*(m-1)];
  });
}
function quilt(){
  return shape(new BoxGeometry(1,1,1,8,2,13),(x,y,z)=>{
    const side=Math.sign(z);
    const end=Math.max(0,abs(z)-.356),angle=Math.min(PI*.53,end*13.1);
    const folds=.17*sin(14*x+z*3.4)+.102*cos(43*x-5*z)+.086*sin(x*27-14*z);
    const yy=y+folds+sin(5.9*z+x)*.08;
    return [x+.038*cos(9*z+x),yy*cos(angle)-Math.max(0,end*.91-.014)*28.2,
            limit(z,.356)+side*(.034+yy*.059+.011*sin(21*x))*sin(angle)];
  });
}
function pleat(){
  return shape(new PlaneGeometry(1,1,24,7),(x,y)=>{
    const v=x+.5,h=.5-y;
    const fold=cos(v*12*PI+.13*sin(11*h+v*4));
    const w=.38*fold+.072*sin(x*14+h);
    return [x*(.938+h*.078),y-(.009*fold+.007*cos(x*11))*h,w*(1.09-.23*h)+h*h*.37];
  });
}
// The lip follows the seat into the backrest, curved across the shoulders.
// A thin bent box leaves both faces lit correctly without a second material.
function scoop(){
  return shape(new BoxGeometry(1,1,1,5,11,1),(x,y,z)=>{
    const t=y+.5,edge=x*x;
    const seat=Math.min(t,.412),back=Math.max(0,t-.57);
    const a=limit((t-.412)*PI/.316-PI*.25,PI*.25)+PI*.25;
    const width=.99-.142*back-.114*Math.pow(2*y,6);
    const rise=.122*(1-Math.cos(a))+.094*edge+.024*Math.cos(seat*12);
    return [x*width,back*2.03+rise-.063*z*Math.cos(a),
      -.461+seat*1.72+.121*Math.sin(a)+back*.229+
      .061*z*Math.sin(a)-.438*edge*Math.sin(a)];
  });
}
export const textiles={cushion,mattress,quilt,pleat,scoop};

