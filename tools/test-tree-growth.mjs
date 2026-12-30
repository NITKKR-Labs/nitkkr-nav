import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BufferGeometry,Float32BufferAttribute,InstancedBufferAttribute,Matrix4,Vector4} from 'three';
import {growPoint,planGrowth} from '../src/nature/tree-growth.js';
import {treeCalendar} from '../src/nature/tree-calendar.js';
import {treeStream,treeView} from '../src/nature/tree-stream.js';
import {budAt,seasonalBuds,sheds} from '../src/nature/leaf-fall.js';
import {createField} from '../src/lib/index.js';

const type=(name,options={})=>({o:{name,trunk:4,crown:6,rise:6,clump:2,...options}});
const shade=type('shade'),palm=type('palm',{trunk:10.5,frond:4});
const row=(x,z,k=0,s=.8,yaw=0)=>[x,z,k,s,yaw];
const record=(plan,i)=>plan.subarray(i*8,i*8+8);
const point=(p,x,y,z)=>growPoint({},x,y,z,p);

test('Stable eight-byte tree records follow the same plants through survey reordering',()=>{
  const rows=Array.from({length:800},(_,i)=>row(i%40*4-80,Math.floor(i/40)*5-50,i%2));
  const saved=structuredClone(rows),kinds=[shade,palm,type('ashoka')];
  const plan=planGrowth(rows,kinds),backwards=planGrowth([...rows].reverse(),kinds);
  assert.deepEqual(rows,saved);
  assert.equal(plan[2].length,0);
  const marks=new Set();
  for(let k=0;k<2;k++){
    assert.equal(plan[k].byteLength,400*8);
    for(let i=0;i<400;i++){
      const a=record(plan[k],i);
      assert.deepEqual(a,record(backwards[k],399-i));
      marks.add(a.join(','));
    }
  }
  assert.equal(marks.size,rows.length);
});

test('Upper branches prefer the light gap in world space, even on a rotated tree',()=>{
  const hedge=type('small',{rise:.5,trunk:.35,clump:.12,crown:.6});
  const kinds=[shade,hedge];
  const tree=row(17.5,-.25);
  const neighbours=[row(15,-.25),row(15,-3),row(15,2.5)];
  const a=planGrowth([tree,...neighbours],kinds)[0];
  const b=planGrowth([row(17.5,-.25,0,.8,Math.PI/2),...neighbours],kinds)[0];
  assert.ok(a[0]>214);
  assert.ok(Math.abs(a[0]-b[1])<=1&&Math.abs(255-a[1]-b[0])<=1);
  assert.deepEqual(record(a,0).slice(2),record(b,0).slice(2));
  const toward=point(a,3,7,0),away=point(a,-3,7,0);
  assert.ok(Math.hypot(toward.x,toward.z)>1.22*Math.hypot(away.x,away.z));
  const small=planGrowth([tree,row(17.65,-.49,1)],kinds);
  assert.deepEqual(small[0],planGrowth([tree],kinds)[0]);
});

test('A young tree has a narrower base and the old tree has broader, lower shoulders',()=>{
  const younger=planGrowth([row(1,2,0,.35)],[shade])[0];
  const older=planGrowth([row(1,2,0,1.4)],[shade])[0];
  assert.ok(older[2]>younger[2]+100);
  const fixedAxis=new Uint8Array([128,128,0,64]);
  const crown=age=>{fixedAxis[2]=age;return point(fixedAxis,2,10,0);};
  const young=crown(24),old=crown(239);
  assert.ok(old.x>young.x&&old.y<young.y);
  for(const a of [younger,older]){
    assert.deepEqual(point(a,0,0,0),{x:0,y:0,z:0});
    for(let i=0;i<18;i++){
      const p=point(a,Math.sin(i)*3,i,Math.cos(i)*4);
      assert.ok(Number.isFinite(p.x+p.y+p.z)&&p.y>=0&&p.y<=i);
    }
  }
  assert.ok(point(younger,.27,0,0).x<point(older,.27,0,0).x);
});

test('Different trees turn at different times and evergreens keep their pigments',()=>{
  const kinds=[shade,palm,type('avenue3'),type('eucalyptus'),type('ashoka')];
  const rows=kinds.flatMap((_,k)=>Array.from({length:80},(_,i)=>row(10*i,16*k,k)));
  const plans=planGrowth(rows,kinds);
  const channel=(k,c)=>Array.from({length:80},(_,i)=>plans[k][8*i+c]);
  const autumn=channel(0,5),spring=channel(0,6);
  assert.ok(Math.max(...autumn)-Math.min(...autumn)>130);
  assert.ok(spring.some(b=>b>178)&&spring.some(b=>b<=178));
  assert.ok(Math.max(...channel(2,6))<55);
  for(const k of [1,2,3,4]){
    assert.ok(Math.max(...channel(k,5))<=56);
    assert.ok(Math.max(...channel(k,6))<=178);
  }
});

test('Tree colour starts neutral until the climate selects a day',()=>{
  const field=createField({extent:16,extentRes:8,size:16,density:0,flowers:false,reach:10});
  assert.deepEqual(field.uniforms.uTreeCycle.value.toArray(),[0,0,0,0]);
});

test('The calendar separates young leaves, flowering, dry weather and art presets',()=>{
  const at=(date,season,snow)=>treeCalendar(new Vector4(),date,season,snow).toArray();
  assert.deepEqual(at('2026-01-01'),[0,0,0,.33]);
  assert.deepEqual(at('2026-03-31'),[1,0,0,0]);
  const [,red,gold]=at('2026-05-22');
  assert.equal(red,1);assert.equal(gold,1);
  const june=at('2026-06-20');
  assert.ok(june[1]>june[2]&&june[2]>0);
  assert.deepEqual(at('2026-09-27'),[0,0,0,0]);
  assert.deepEqual(at('2026-02-01',1),[0,0,0,1]);
  assert.deepEqual(at('2026-12-30',-1),[1,.83,.94,-1]);
  assert.deepEqual(at('2026-05-22',-1,1),[0,0,0,0]);
  for(let i=0;i<366;i++){
    const date=new Date(Date.UTC(2028,0,1+i)).toISOString().slice(0,10);
    const a=at(date);
    assert.ok(a.every(t=>Number.isFinite(t)&&t>=0&&t<=1));
    if(i){
      const prev=at(new Date(Date.UTC(2028,0,i)).toISOString().slice(0,10));
      assert.ok(a.every((v,c)=>Math.abs(v-prev[c])<.07));
    }
  }
});

test('Spring and autumn emissions use eligible moved branches even at the same particle count',()=>{
  function tree(x,autumn,bud){
    return {m:new Matrix4().makeTranslation(x,0,2).elements,offset:0,buds:[[0,4,0,false,.81,.75]],
      traits:new Uint8Array([244,117,94,64,112,autumn,bud,173])};
  }
  const bloom=tree(2,5,221),amber=tree(4,226,121),evergreen=tree(7,4,102);
  assert.ok(sheds(bloom,4)&&sheds(amber,3)&&!sheds(evergreen,3)&&!sheds(evergreen,4));
  const fill=seasonalBuds(new Map([[0,[evergreen,bloom,amber]]]));
  const a=new InstancedBufferAttribute(new Float32Array(4*25),4);
  const eye={x:0,z:0};
  for(const [mode,t] of [[4,bloom],[3,amber]]){
    fill(eye,a,25,mode);
    const v=a.version,target=budAt({},t,0);
    assert.equal(a.getX(0),Math.fround(target.x));
    assert.notEqual(target.x,t.m[12]);
    fill(eye,a,25,mode);
    assert.equal(a.version,v);
  }
  assert.equal(a.version,2);
});

test('A mirror can compact profiles without modifying the view or duplicating vertices',()=>{
  const geometry=new BufferGeometry().setIndex([0,1,2]);
  geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,1,1,0],3));
  const view=treeStream(2),mirror=treeStream(1);
  view.bind(geometry);
  const copy=mirror.bind(treeView(geometry));
  view.words.set([9,8,7,6]);
  mirror.words.set([7,6]);
  assert.notEqual(copy.attributes.aGrowth.data,geometry.attributes.aGrowth.data);
  assert.equal(copy.attributes.aFlush.data,copy.attributes.aGrowth.data);
  assert.equal(copy.attributes.position,geometry.attributes.position);
  assert.equal(copy.index,geometry.index);
  assert.deepEqual([...view.words],[9,8,7,6]);
});
