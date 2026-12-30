import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {advect,gustAt} from '../src/lib/gust.js';
import {mulberry} from '../src/lib/noise.js';
import {budAt,release,drift,writePose,leafFall,seasonalBuds,reserveDrops} from '../src/nature/leaf-fall.js';

const approx=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} is outside ${b} ± ${e}`);
const wind=new THREE.Vector4(.8,.6,4,1);
const still=new THREE.Vector4(0,0,0,0);
const noise={width:16,data:new Uint8Array(16*16*4).fill(145)};
const tree=(x,z)=>({
  x,z,distance:x*x+z*z,offset:0,
  m:new THREE.Matrix4().makeTranslation(x,0,z).elements,
  buds:[[.25,4,.31,true],[-.58,3.4,.19,false]]
});

test('Gust fronts travel with the wind, cross texture seams, and ease in from calm',()=>{
  const striped={width:16,data:noise.data.slice()};
  for(let i=0;i<256;i++)striped.data[4*i]=(i%16)*17;
  const flow=new THREE.Vector4(0,0,0,0);
  const g=x=>gustAt(striped,flow,x,-1.1);
  const before=g(30);
  assert.ok(g(14)<before&&g(49)>before);
  approx(g(-.0001),g(61.0001),.001);
  advect(flow,wind,.01,false);
  assert.ok(flow.w>0&&flow.w<.15);
  for(let i=0;i<120;i++)advect(flow,wind,1/60,false);
  approx(flow.w,wind.z,.01);
  approx(flow.x*.6,flow.y*.8);
  approx(g(30+flow.x),before);
  const stop=flow.clone();stop.w=0;
  advect(flow,wind,1,true);
  assert.deepEqual(flow,stop);
});

test('Branch emitters inherit the planted tree rotation, scale, lean and translation',()=>{
  const t=tree(1,-3);
  const m=new THREE.Matrix4().makeRotationY(.47).scale(new THREE.Vector3(1.14,1.27,1.14));
  m.elements[4]=.21;
  m.elements[6]=-.09;
  m.setPosition(89,.33,-79);
  t.offset=16;
  t.m=t.m.concat(m.elements);
  const p=budAt({},t,0);
  const target=new THREE.Vector3(...t.buds[0]).applyMatrix4(m);
  for(const k of ['x','y','z'])approx(p[k],target[k]);
  assert.equal(p.narrow,true);
});

test('Each visit has irregular releases and looking back never drags a falling leaf',()=>{
  function walk(start,turn=false){
    const flow=new THREE.Vector4(2,9,start,3.1);
    const field={uniforms:{uWind:{value:wind},uWet:{value:0},uSnow:{value:0},
      uCanopyFlow:{value:flow},uPushers:{value:[still]},tNoise:{value:{image:noise}}}};
    const cam=new THREE.PerspectiveCamera(65,.55,.1,140);
    cam.position.y=1.6;
    cam.updateMatrixWorld();
    const f=leafFall(field,true,()=>0,()=>false);
    f.setTrees([tree(0,-3),tree(-1,-5),tree(2,4),tree(0,3)]);
    const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(26*12),12);
    const seen=new Set(),drops=[],trajectory=[];
    for(let frame=0;frame<480;frame++){
      if(turn&&frame===2){cam.rotateY(Math.PI);cam.updateMatrixWorld();}
      advect(flow,wind,1/60,false);
      f.update(cam,1/60,false,3,buffer,26);
      const a=buffer.array;
      for(let i=0;i<a.length;i+=12){
        if(a[i+3]<=0)continue;
        const pigment=a[i+7];
        if(!seen.has(pigment)){
          drops.push([frame,pigment]);
          seen.add(pigment);
        }
        // Keep following the original leaf even if its slot changes.
        if(pigment===drops[0][1]&&frame<50)trajectory.push([a[i],a[i+1],a[i+2]]);
      }
    }
    return {drops,trajectory};
  }
  const first=walk(19),turned=walk(19,true),other=walk(71);
  assert.deepEqual(first,walk(19));
  assert.notDeepEqual(first.drops,other.drops);
  assert.ok(first.trajectory.length>25);
  assert.deepEqual(first.trajectory,turned.trajectory);
  const gaps=first.drops.slice(1).map(([frame],i)=>frame-first.drops[i][0]).filter(x=>x>0);
  assert.ok(new Set(gaps).size>3&&Math.max(...gaps)>3*Math.min(...gaps));
});

test('Seasonal cells keep their emitters as the camera moves across zero',()=>{
  const grid=new Map([[-1,[tree(-5,1)]],[0,[tree(3,3)]],[2,[tree(26,4)]]]);
  const buds=seasonalBuds(grid);
  const a=new THREE.InstancedBufferAttribute(new Float32Array(50*4),4,false,6);
  buds({x:-.1,z:3},a,300);
  const first=a.array.slice();
  assert.equal(a.version,1);
  buds({x:-4,z:6},a,300);
  assert.equal(a.version,1);
  buds({x:.1,z:3},a,300);
  assert.equal(a.version,2);
  for(const index of [0,4,25,29]){
    assert.ok(a.getY(index)>3);
    assert.deepEqual(a.array.slice(4*index,4*index+4),first.slice(4*index,4*index+4));
  }
  assert.ok(a.getY(2)>3);
  buds({x:220,z:63},a,300);
  assert.ok(a.array.every(x=>x===0));
});

test('Airborne slots are empty at rest and preserve nearby static detail',()=>{
  const batch=new Float32Array(15*8);
  const offsets=[1,3,12,2,-14,4,6,-12,5,7,13,-4];
  for(const [i,x] of offsets.entries())batch.set([x+50,10,.1,.025,1,0,i/20,i%5],i*8);
  batch.fill(-1,offsets.length*8);
  const slots=reserveDrops(batch,offsets.length,4,50,10,10);
  assert.equal(slots,4);
  assert.ok(batch.slice(0,slots*8).every(n=>n===0));
  assert.ok(batch.slice(offsets.length*8).every(n=>n===-1));
  const keep=[];
  for(let i=slots;i<offsets.length;i++)keep.push(batch[8*i]-50);
  assert.deepEqual(keep.sort((a,b)=>a-b),[-4,1,2,3,4,5,6,7]);
  assert.equal(reserveDrops(batch,0,26,0,0,10),0);
  assert.equal(reserveDrops(batch,5,26,0,0,10),2);
});

test('Slender leaves flutter more often but retain all three flight modes',()=>{
  const histogram=narrow=>{
    const r=mulberry(200),counts=[0,0,0];
    for(let i=0;i<1500;i++)counts[release({},{x:0,y:4,z:0,narrow},r,false,false,.6,wind).mode]++;
    return counts;
  };
  const slim=histogram(true),broad=histogram(false);
  assert.ok(slim[0]>broad[0]&&broad[1]>slim[1]);
  assert.ok([...slim,...broad].every(value=>value>0));
});

test('Gliding, tumbling and spiralling leaves keep their shape and land on a raised path',()=>{
  const random=mulberry(870),modes=new Set();
  const vectors=new Float32Array(12);
  for(let j=0;j<30;j++){
    const p=release({},budAt({},tree(0,-3),j%2),random,false,false,.65,wind);
    modes.add(p.mode);
    const x=p.x,z=p.z;
    for(let frame=0;frame<900&&!p.down;frame++){
      assert.ok(drift(p,1/60,wind,4,.65,0,.196,still,0));
      assert.ok(p.y>=.201-1e-6);
      writePose(vectors,0,p,1);
      assert.ok(vectors.every(Number.isFinite));
      const f=new THREE.Vector3().fromArray(vectors,4);
      const s=new THREE.Vector3().fromArray(vectors,8);
      approx(f.length(),1);
      approx(s.length(),p.length*p.width);
      approx(f.dot(s),0);
    }
    assert.ok(p.down);
    assert.ok((p.x-x)*wind.x+(p.z-z)*wind.y>0);
    approx(p.y,.201);
    approx(p.bank,0);
    approx(p.tilt,0);
  }
  assert.equal(modes.size,3);
});

test('Only loose dry litter rebounds and lifts as the player passes',()=>{
  function landed(wet){
    const p=release({},{x:.19,y:.24,z:0},mulberry(5),false,true,.6,wind);
    p.vy=-1.2;
    for(let j=0;j<180&&!p.down;j++)drift(p,1/60,wind,0,.6,wet,0,still,0);
    assert.ok(p.down);
    return p;
  }
  const dry=landed(0),wet=landed(1);
  assert.equal(dry.bounce,1);
  assert.equal(wet.bounce,0);
  const shoe=new THREE.Vector4();
  for(const p of [dry,wet]){
    shoe.set(p.x+.18,.09,p.z,.2);
    const damp=p===wet?1:0;
    drift(p,1/60,wind,0,.5,damp,0,shoe,0);
    approx(p.y,.005);
    drift(p,1/60,wind,0,.5,damp,0,shoe,2.7);
    if(damp)approx(p.y,.005);
    else assert.ok(!p.down&&p.y>.019);
    let alive=true;
    for(let n=0;n<600&&alive;n++)alive=drift(p,1/60,wind,0,.5,damp,0,shoe,0);
    assert.equal(alive,false);
  }
});

test('An approaching foot or wheel lifts a dry leaf at walking, running and cycling speeds',()=>{
  for(const speed of [2.7,6.5,9])for(const wet of [0,1]){
    const peaks=[];
    for(const hz of [30,60,120]){
      const p=release({},{x:0,y:.3,z:0},mulberry(47),false,true,.7,wind);
      for(let i=0;i<90;i++)drift(p,1/60,wind,0,.5,wet,0,still,0);
      assert.ok(p.down);
      const shoe=new THREE.Vector4(0,.09,p.z+.13,.22);
      const start=p.x-1.6,substeps=Math.ceil(48/hz);
      let peak=0;
      for(let i=0;i<hz*1.4;i++){
        shoe.x=start+speed*i/hz;
        for(let j=0;j<substeps;j++)drift(p,1/(hz*substeps),wind,0,.5,wet,0,shoe,speed);
        peak=Math.max(peak,p.y-.005);
      }
      if(wet)approx(peak,0);
      else assert.ok(peak>.02,`Missed a passing foot at ${speed} m/s and ${hz} Hz`);
      peaks.push(peak);
    }
    assert.ok(Math.max(...peaks)-Math.min(...peaks)<.045,'Contact changes too much with frame rate');
  }
});

test('Close foliage respects the existing instance budget and clears old seasons and reduced motion',()=>{
  for(const small of [true,false]){
    const field={uniforms:{uWind:{value:wind},uWet:{value:0},uSnow:{value:0},
      uCanopyFlow:{value:new THREE.Vector4(0,0,0,3.1)},uPushers:{value:[still]},
      tNoise:{value:{image:noise}}}};
    const cam=new THREE.PerspectiveCamera(50,1,.1,140);
    cam.position.y=1.6;
    cam.updateMatrixWorld();
    const cap=small?26:50;
    const data=new THREE.InstancedInterleavedBuffer(new Float32Array(64*12),12);
    const f=leafFall(field,small,()=>0,()=>false);
    f.setTrees([tree(0,-3),tree(1,-5),tree(-3,-3)]);
    const step=(mode,n=1,max=60,reduce=false)=>{
      for(let i=0;i<n;i++)f.update(cam,1/60,reduce,mode,data,max);
    };
    const kinds=()=>Array.from(data.array).filter((v,i)=>i%12===11&&v);
    for(const [mode,kind] of [[3,6],[4,7],[0,5]]){
      step(mode,8);
      assert.ok(kinds().length&&kinds().every(v=>v===kind));
      step(mode,720);
      assert.ok(kinds().length<=cap);
      assert.ok(data.array.every(Number.isFinite));
    }
    assert.ok(f.rustle>0);
    step(0,1,3);
    assert.ok(kinds().length<=3);
    step(0,1,0);
    assert.ok(data.array.every(x=>x===0));
    step(4,60);
    assert.ok(kinds().length);
    step(4,1,60,true);
    assert.equal(f.rustle,0);
    assert.ok(data.array.every(x=>x===0));
    const pausedVersion=data.version;
    step(4,60,60,true);
    assert.equal(data.version,pausedVersion);
    cam.position.x+=100;
    f.setTrees([]);
    step(3,300);
    assert.equal(kinds().length,0);
  }
});
