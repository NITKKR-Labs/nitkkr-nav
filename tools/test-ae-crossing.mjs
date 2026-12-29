import test from 'node:test';
import assert from 'node:assert/strict';
import { aeLocal,aeWorld,bridge,bridgeHeight,gardenPools,gardenCoping,
  waterLine,onAEBridge,inGardenWater,appendGardenTrees,aeRoadStart } from '../src/campus/architecture/ae-layout.js';
import { spindle,gateCentre,createSpindle } from '../src/campus/architecture/turnstile.js';

const near=(n,m,epsilon=1e-6)=>assert.ok(Math.abs(n-m)<epsilon,`${n} should be near ${m}`);
const position=(u,v,y=0)=>{
  const [x,z]=aeWorld(u,v);
  return {x,z,y};
};
test('two water gardens leave a single open walking axis through the arch',()=>{
  assert.equal(gardenPools.length,2);
  assert.ok(gardenCoping-waterLine>.23);
  const mid=bridgeHeight(.5);
  near(mid,bridge.base+bridge.rise);
  for(let i=0;i<=100;i++){
    const t=i/100;
    const u=bridge.x0+t*(bridge.x1-bridge.x0);
    near(bridgeHeight(t),bridgeHeight(1-t));
    for(const offset of [-1.41,0,1.41]){
      const p=aeWorld(u,bridge.z+offset);
      assert.ok(onAEBridge(...p));
      assert.ok(!inGardenWater(...p));
    }
  }
  for(const p of gardenPools){
    assert.ok(inGardenWater(...aeWorld((p.x0+p.x1)/2,p.z0+2.7)));
  }
  const trees=[];
  appendGardenTrees(trees,{palm:1,mastTrim:2});
  for(const [x,z] of trees){
    const [u,v]=aeLocal(x,z);
    assert.ok(u>aeRoadStart&&v> -9.3);
    assert.ok(!inGardenWater(x,z));
    assert.ok(Math.abs(v-bridge.z)>bridge.width/2+.39);
  }
});

test('the library post leaves room on both sides, including the bridge centreline',()=>{
  const [u,v]=aeLocal(...gateCentre);
  near(u,spindle.u);
  near(v,spindle.v);
  assert.ok(u>aeRoadStart&&u<bridge.x0);
  assert.ok(spindle.height>.84&&spindle.height<1.08);
  assert.ok(Math.abs(v-bridge.z)>.5&&Math.abs(v-bridge.z)<spindle.r-.29);
});

test('both passages turn by contact at walk, run and cycle speeds, independent of cadence',()=>{
  for(const speed of [1.54,4.86,8.68])for(const dz of [-.653,.653])for(const sign of [-1,1]){
    let reference;
    for(const hz of [120,60,30,18,12]){
      const {state,update}=createSpindle(),start=state.angle;
      const count=Math.ceil(4*hz/speed);
      for(let f=-count;f<=count+hz*2;f++){
        update(1/hz,position(spindle.u+sign*f*speed/hz,spindle.v+dz));
      }
      const rotation=sign*Math.sign(-dz)*(state.angle-start);
      assert.ok(rotation>1.2&&rotation<Math.PI*1.32);
      assert.ok(state.contacts>0);
      assert.equal(state.rate,0);
      near(state.travel,rotation,.094);
      reference??=rotation;
      near(rotation,reference,.14);
    }
  }
});

test('a pause, a jump above the bars or a map arrival cannot pull the gate',()=>{
  const {state,update}=createSpindle();
  const initial={...state};
  for(const u of [-4,-2,2,4])update(.025,position(spindle.u+u,bridge.z));
  for(let i=-30;i<=30;i++){
    update(0,position(spindle.u+i*.1,bridge.z));
    update(.02,position(spindle.u+i*.1,bridge.z,1.27));
    update(.02,position(spindle.u+i*.1,spindle.v+1.61));
  }
  assert.deepEqual(state,initial);
});
