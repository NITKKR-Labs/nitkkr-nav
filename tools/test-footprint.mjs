import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createFootprints} from '../src/experience/footprint.js';
import {poolAt,shoeTransfer,wetContact} from '../src/experience/shoe-transfer.js';

const contact={kind:'kick',surface:'grass',x:74,y:.23,z:-265,ground:.032,
  vx:12,vy:2,vz:-.5,force:1,quality:1};

function fixture(settings={}){
  const scene=new T.Scene();
  const field={uniforms:{uWind:{value:new T.Vector4(.8,.6,2,0)}}};
  const fx=createFootprints({scene,field,...settings});
  const [mesh]=scene.children;
  const {attributes}=mesh.geometry;
  function snapshot(){
    return Array.from({length:mesh.geometry.instanceCount},(_,i)=>{
      const read=a=>[a.getX(i),a.getY(i),a.getZ(i),a.getW(i)];
      return [...read(attributes.aAt),...read(attributes.aMotion),...read(attributes.aSpan),...read(attributes.aPaint)];
    });
  }
  return {fx,mesh,scene,snapshot};
}

test('water follows the foot that touched it and fades with dry steps, time and cuts',()=>{
  const soles=shoeTransfer();
  assert.equal(soles.step(true,-1,0),0);
  assert.equal(soles.step(false,1,.2),0);
  const a=soles.step(false,-1,.4);
  const b=soles.step(false,-1,.9);
  assert.ok(a>b&&b>0);
  assert.equal(soles.step(false,-1,30),0);
  soles.step(true,1,31);soles.clear();
  assert.equal(soles.step(false,1,31),0);
  soles.step(true,1,32);
  assert.equal(soles.step(false,1,32.5,true),0);
  assert.equal(soles.step(false,1,33.2),0);
});
test('after rain, dry stone and indoor floors no longer splash at every footfall',()=>{
  const image={width:4,data:new Uint8Array(4*4*4)};
  const field={uniforms:{tNoise:{value:{image}}}};
  const foot={kind:'foot',personal:true,surface:'stone',x:-4.245,z:6.33};
  const after={wet:.96},rain={wet:1,rain:.58};
  assert.equal(poolAt(image,foot.x,foot.z),false);
  assert.equal(wetContact(field,foot,after),'stone');
  assert.equal(wetContact(field,foot,rain),'wet');
  image.data.fill(255);
  assert.equal(wetContact(field,foot,after),'wet');
  assert.equal(wetContact(field,{...foot,indoor:true},rain),'stone');
  assert.equal(wetContact(field,foot,{snow:.6}),'snow');
});
test('a wet sole uses the animated shoe direction, pivots disturb turf, both expire',()=>{
  const {fx,snapshot}=fixture();
  const foot={...contact,y:.032,kind:'foot',surface:'stone',heading:-.41,force:.38,transfer:1};
  fx.emit(foot);
  const initial=snapshot()[0];
  assert.equal(fx.stats.prints,1);
  assert.ok(Math.abs(initial[10]-foot.heading)<1e-5);
  fx.update(.6);
  const next=snapshot()[0];
  assert.equal(initial[0],next[0]);assert.equal(initial[2],next[2]);
  assert.ok(initial[15]>next[15]);
  fx.emit({...contact,kind:'brake'});
  assert.equal(fx.stats.pivots,1);
  for(let i=0;i<140;i++)fx.update(1/30);
  assert.equal(fx.stats.live,0);
  fx.update(.01,true);
  assert.equal(fx.emit(foot),0);
});

test('contacts respond to direction, impact force and shot accuracy',()=>{
  const {fx,mesh,snapshot}=fixture();
  assert.equal(mesh.visible,false);
  assert.equal(fx.emit({...contact,force:0}),0);
  assert.equal(fx.emit({...contact,x:NaN}),0);
  const light=fx.emit({...contact,force:.12});
  fx.clear();
  const ordinary=fx.emit({...contact,quality:0});
  assert.ok(ordinary>light);
  fx.clear();
  assert.ok(fx.emit(contact)>ordinary);
  assert.equal(mesh.material.blendDstAlpha,T.OneFactor);
  assert.equal(mesh.material.blendSrcAlpha,T.ZeroFactor);
  assert.equal(mesh.material.depthWrite,false);
  fx.update(.08);
  const x=snapshot().map(p=>p[0]-contact.x);
  assert.ok(x.reduce((a,b)=>a+b,0)/x.length>.04);
  fx.clear();
  fx.emit({...contact,vx:-12});
  fx.update(.08);
  assert.ok(snapshot().reduce((s,p)=>s+p[0]-contact.x,0)<-.15);
});

test('an aerial strike leaves no dirt on the ground, a quiet indoor step leaves no dust',()=>{
  const {fx,snapshot}=fixture();
  for(const surface of ['stone','wood','rubber'])
    assert.equal(fx.emit({...contact,surface,kind:'foot',force:.21}),0);
  for(const kind of ['hit','net','kick']){
    fx.clear();
    assert.ok(fx.emit({...contact,y:2,kind})>0);
    assert.ok(snapshot().every(p=>p[1]>1.9));
    fx.update(.25);
    assert.equal(fx.stats.live,0);
  }
});

test('pool returns droplets to water level, leaving small rings that fade',()=>{
  const {fx,mesh,snapshot}=fixture();
  fx.emit({...contact,kind:'swim',surface:'water',ground:2.1,y:2});
  const first=snapshot()[0];
  fx.update(1/30);
  assert.ok(snapshot()[0][8]>first[8]);
  let secondRing=false;
  for(let n=0;n<100;n++){
    fx.update(1/100);
    const points=snapshot();
    assert.ok(points.every(p=>p.every(Number.isFinite)&&p[1]>=2.1));
    if(points.filter(p=>p[3]===first[3]).length>1)secondRing=true;
  }
  assert.ok(secondRing);
  assert.ok(fx.stats.impacts>0);
  assert.equal(mesh.visible,false);
  assert.equal(fx.stats.draws,0);
});

test('seeded trajectories agree at 30 and 120 Hz while individual contacts vary',()=>{
  const a=fixture(),b=fixture();
  a.fx.emit(contact);b.fx.emit(contact);
  const initial=a.snapshot();
  assert.deepEqual(initial,b.snapshot());
  a.fx.update(1/30);
  for(let i=0;i<4;i++)b.fx.update(1/120);
  const x=a.snapshot(),y=b.snapshot();
  assert.ok(x.every((row,i)=>row.every((v,j)=>Math.abs(v-y[i][j])<.00001)));
  a.fx.clear();a.fx.emit(contact);
  assert.notDeepEqual(a.snapshot(),initial);
});

test('mixed bursts on phone stay in one bounded batch and clear on reduced motion, teleport and disposal',()=>{
  const {fx,scene,mesh,snapshot}=fixture({phone:true});
  const {capacity}=fx.stats;
  assert.ok(capacity<fixture().fx.stats.capacity);
  const buffer=mesh.geometry.attributes.aAt.data;
  for(let i=0;i<18;i++)
    for(const surface of ['wet','grass','dust','stone','rubber','water','snow','wood']){
      fx.emit({...contact,surface,kind:i%2?'brake':'land'});
      fx.update(1/120);
      assert.equal(fx.stats.draws,1);
      assert.equal(mesh.geometry.instanceCount,fx.stats.live);
      assert.ok(fx.stats.live<=capacity);
    }
  assert.equal(scene.children.length,1);
  assert.equal(mesh.geometry.attributes.aAt.data,buffer);
  assert.equal(fx.stats.peak,capacity);
  assert.ok(snapshot().every(p=>p.every(Number.isFinite)&&p[1]>=contact.ground));
  fx.update(1/60,true);
  assert.equal(fx.stats.live,0);
  assert.equal(fx.emit(contact),0);
  fx.update(0,false);
  assert.ok(fx.emit(contact)>0);
  fx.clear();
  assert.equal(mesh.geometry.instanceCount,0);
  assert.equal(mesh.visible,false);
  fx.emit(contact);
  fx.dispose();fx.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(fx.emit(contact),0);
});

test('secondary ripples and turf bounces retain their position after a long frame',()=>{
  for(const surface of ['water','grass']){
    const a=fixture(),b=fixture();
    const event={...contact,kind:'land',surface};
    a.fx.emit(event);b.fx.emit(event);
    a.fx.update(.367);
    for(let i=0;i<36;i++)b.fx.update(.01);
    b.fx.update(.007);
    const expected=b.snapshot(),actual=a.snapshot();
    assert.ok(a.fx.stats.impacts>0);
    assert.equal(a.fx.stats.impacts,b.fx.stats.impacts);
    assert.equal(actual.length,expected.length);
    assert.ok(actual.length>0);
    assert.ok(actual.every((row,i)=>row.every((v,j)=>Math.abs(v-expected[i][j])<.001)));
  }
});
