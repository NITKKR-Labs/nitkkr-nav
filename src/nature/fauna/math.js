import {Vector3} from 'three';

export const TAU=2*Math.PI;
export const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const wrap=(x,period=1)=>x-period*Math.floor(x/period);
export const delta=a=>wrap(a+Math.PI,TAU)-Math.PI;
export function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
export const vector=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export const up=vector(0,1,0),side=vector(0,0,1);
export const point=p=>Array.isArray(p)?vector(...p):p;
export const moved=(p,x=0,y=0,z=0)=>vector(p.x+x,p.y+y,p.z+z);
export function seed(n){
  return ()=>((n=Math.imul(1664525,n)+1013904223>>>0) / 4294967296);
}
