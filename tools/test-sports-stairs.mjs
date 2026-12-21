// Check the constructed collision surfaces without opening a GPU context.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

const hooks=registerHooks({load(url,context,next){
  const source=code=>({format:'module',shortCircuit:true,source:code});
  if(url.endsWith('/campus/world.js'))return source("export const glsl=()=>'vec3(1.)',COLOUR={};");
  if(url.endsWith('/things/signs.js'))return source('export const signShape=()=>1,signUv=()=>[0,0,1,1],signSheet=()=>null;');
  if(url.endsWith('.json'))return source('export default '+readFileSync(new URL(url),'utf8'));
  return next(url,context);
}});
const {sportsComplex}=await import('../src/campus/buildings/sports-complex.js');
hooks.deregister();
const {solids}=sportsComplex({uniforms:{}}).userData;
function floor(x,z){
  let height=0;
  for(const s of solids){
    const dx=x-s.x,dz=z-s.z;
    const c=Math.cos(s.turn),r=Math.sin(s.turn);
    if(s.radius?Math.hypot(dx,dz)<=s.radius:
       Math.abs(dx*c-dz*r)<=s.wide/2&&Math.abs(dx*r+dz*c)<=s.deep/2)height=Math.max(height,s.high);
  }
  return height;
}

test('The blue stair climbs 17 risers and the top landing connects across the full turn',()=>{
  const top=2.834;
  for(let step=0;step<17;step++){
    const x=-102.034+(step+.5)*.394;
    for(const side of [-.5,0,.5]){
      const y=floor(x,-239.339+side);
      assert.ok(Math.abs(y-top*(step+1)/17)<.002,'riser '+(step+1));
    }
  }
  const level=(x,z)=>assert.ok(Math.abs(floor(x,z)-top)<.002,
    'missing deck or obstruction at '+x.toFixed(3)+', '+z.toFixed(3));
  // Sample a one metre wide walking strip on both sides of the bend.
  for(let n=-10;n<=10;n++){
    for(let i=0;i<=285;i++)level(-95.315+i*.0395,-239.339+n*.05);
    for(let i=0;i<=121;i++)level(-84.55+n*.05,-238.839-i*.04);
  }
});
