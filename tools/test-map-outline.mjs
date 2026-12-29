import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

// Keep the surveyed boundary but use a small courtyard for which the
// expected ground at each texel is easy to construct independently.
const {boundaries}=JSON.parse(readFileSync(new URL('../src/campus/data/campus.json',import.meta.url)));
const box=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
const campus={
  boundaries,frame:{bbox_xz:{x_min:-32,z_min:-32,x_max:32,z_max:32}},roads:[],
  green:[{polygon:box(-25,-24,25,24)}],sports:[{polygon:box(-22,-21,21,21)}],
  water:[{polygon:box(-18,-18,18,18)}],
  buildings:[
    {footprint:box(-10,-10,10,10),holes:[box(-6,-6,6,6)]},
    {footprint:box(11,-2,14,4)},
  ],
};
const things={things:[{kind:'paving',ring:box(.5,-2.5,4.5,1.5)}]};
const hooks=registerHooks({load(url,context,next){
  const module=source=>({format:'module',shortCircuit:true,source});
  if(url.endsWith('/road-preparation.js'))return module('export const prepareRoads=()=>({});');
  if(url.endsWith('/campus.json'))return module('export default '+JSON.stringify(campus));
  if(url.endsWith('/things.json'))return module('export default '+JSON.stringify(things));
  if(url.endsWith('/overrides.json'))return module('export default {}');
  return next(url,context);
}});
const {LAND,landAt,inCampus,OUTLINE}=await import('../src/campus/map.js');
hooks.deregister();

test('Indexed campus rays agree with every original edge, including vertices and near ties',()=>{
  function check(x,z){
    let inside=false;
    for(let i=0;i<OUTLINE.length;i++){
      const [ax,az]=OUTLINE[i], [bx,bz]=OUTLINE[(i+1)%OUTLINE.length];
      if((az>z)!==(bz>z) && x<ax+((z-az)*(bx-ax))/(bz-az))inside=!inside;
    }
    assert.equal(inCampus(x,z),inside);
  }
  for(let i=0;i<OUTLINE.length;i++){
    const [x0,z0]=OUTLINE[i], [x1,z1]=OUTLINE[(i+1)%OUTLINE.length];
    for(const t of [0,.05,.25,.5,.8,1]){
      const z=z0+(z1-z0)*t;
      const x=z1===z0?x0+(x1-x0)*t:x0+((z-z0)*(x1-x0))/(z1-z0);
      for(const dx of [-1e-10,0,1e-10])for(const dz of [-1e-10,0,1e-10])check(x+dx,z+dz);
    }
  }
  const base=Math.min(...OUTLINE.map(p=>p[1]));
  for(let z=base-16;z<base+1600;z+=16)for(let x=-930;x<940;x+=23)check(x,z);
});

test('Span painting preserves courtyard holes, paving on texel centres, overlapping aprons and walls',()=>{
  const wall=(x,z)=>x>=-10&&x<10&&z>=-10&&z<10&&!(x>=-6&&x<6&&z>=-6&&z<6) ||
    x>=11&&x<14&&z>=-2&&z<4;
  for(let z=-26;z<=26;z++)for(let x=-26;x<=26;x++){
    let kind=LAND.open;
    if(x>=-25&&x<25&&z>=-24&&z<24)kind=LAND.park;
    if(x>=-22&&x<21&&z>=-21&&z<21)kind=LAND.sports;
    if(x>=-18&&x<18&&z>=-18&&z<18)kind=LAND.water;
    if(x>=0&&x<=4&&z>=-3&&z<1)kind=LAND.apron;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)if(wall(x+i,z+j))kind=LAND.apron;
    if(wall(x,z))kind=LAND.built;
    assert.equal(landAt(x,z),kind,'cell '+x+', '+z);
  }
});
