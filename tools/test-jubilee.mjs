// Golden Jubilee projection and clearance checks. Use the real construction
// functions with a stub sign atlas so these run without a browser or clips.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Raycaster,Vector3} from 'three';
import variants from '../src/campus/data/overrides.json' with {type:'json'};
import props from '../src/campus/data/things.json' with {type:'json'};
import flights from '../src/experience/tracks.json' with {type:'json'};
import {alignFlight} from '../src/experience/flight-reference.js';
import {HANDBALL,KHO_KHO,fieldPoint} from '../src/campus/architecture/sports-layout.js';

const hooks=registerHooks({load(url,context,next){
  const source=code=>({format:'module',shortCircuit:true,source:code});
  if(url.endsWith('/campus/world.js'))return source("export const glsl=()=>'vec3(1.)',COLOUR={};");
  if(url.endsWith('/things/signs.js'))return source('export const signShape=()=>1,signUv=()=>[0,0,1,1],signSheet=()=>null;');
  if(url.endsWith('.json'))return source('export default '+readFileSync(new URL(url),'utf8'));
  return next(url,context);
}});
const {jubilee}=await import('../src/campus/buildings/jubilee.js');
const {jubileeArm}=await import('../src/campus/buildings/jubilee-truss.js');
const {FINISH:F}=await import('../src/campus/things/paint.js');
const {solidAt}=await import('../src/campus/things/index.js');
const {avenuePoint}=await import('../src/campus/avenue-plan.js');
hooks.deregister();
const entry=variants['relation/5383819'],{frame,trusses}=entry;
const model=jubilee({uniforms:{}},entry);
model.updateMatrixWorld(true);
const {solids}=model.userData;
const radians=Math.PI/180, up=new Vector3(0,1,0);
const [ax,az]=trusses.apex;
const xyz=(p,[x,z])=>new Vector3(...p).applyAxisAngle(up,-frame.turn*radians).add(new Vector3(x,0,z));
const armPoint=p=>xyz(p,trusses.apex);
const arms=trusses.feet.map((_,i)=>jubileeArm(frame,trusses,i));

test('Jubilee crown follows front, overhead and rear survey controls',()=>{
  for(const [id,time,u,v] of [[4,20,1174,210],[4,42,953,411],[4,68,952,422],[4,124,1235,873],[9,220,943,363]]){
    const [,x,y,z,turn,pitch]=flights.find(f=>f.id===id).path.find(p=>p[0]===time);
    const view=alignFlight({x,y,z,turn,pitch},id,time,16/9);
    const camera=new PerspectiveCamera(view.fov,16/9,.1,500);
    camera.position.set(view.x,view.y,view.z);
    camera.rotation.set(view.pitch*radians,-view.turn*radians,0,'YXZ');
    camera.updateMatrixWorld();
    const a=new Vector3(ax,trusses.height,az).project(camera);
    const error=Math.hypot(960*(a.x+1)-u,540*(1-a.y)-v);
    assert.ok(error<24,'Flight '+id+' at '+time+'s, residual '+error.toFixed(1)+' px');
  }
});

test('Four diagonal legs reach the surveyed plinths and pass above the roof and front lights',()=>{
  assert.equal(arms.length,4);
  assert.deepEqual(arms.filter(a=>a.solar).map(a=>a.index),[0,1]);
  const roof=new Set([F.plaster,F.cement,F.tread,F.panes,F.roof,F.aircon,F.strings]);
  for(const {length,point,index} of arms){
    const q=armPoint(point(length)),[x,z]=trusses.feet[index];
    assert.ok(Math.hypot(q.x-x,q.z-z)<1e-6);
    assert.ok(solidAt(solids,x,z,.1));
    const near=armPoint(point(length-2.2));
    assert.ok(solidAt(solids,near.x,near.z,.1));
    for(const across of [-.53,-.454,-.227,0,.227,.454,.53]){
      const a=armPoint(point(0,across,-.535)),b=armPoint(point(length,across,-.535));
      const ray=new Raycaster(a,b.sub(a).normalize(),2.8,length-1.8);
      const hits=ray.intersectObject(model,true).filter(h=>{
        const mark=h.object.geometry.getAttribute('aMark');
        return mark&&roof.has(mark.getX(h.face.a));
      });
      assert.equal(hits.length,0,'A leg intersects the roof near '+hits[0]?.point.toArray());
    }
  }
});

test('Walkers can pass both front feet along the full width of the new avenue path',()=>{
  for(let i=0;i<2;i++){
    const centre=trusses.feet[i][0];
    for(let x=centre-6;x<=centre+6;x+=.1)for(const side of [-.97,0,.97]){
      const [a,b]=avenuePoint(x,side);
      assert.ok(!solidAt(solids,a,b,.45),'Plinth '+i+' reaches the pavement at '+[a,b].join(', '));
    }
  }
});

test('The pitch wall leaves two end passages, the palm row and sports rectangles clear',()=>{
  const blocked=(x,z)=>{
    const p=xyz([x,0,z],frame.at);
    return solidAt(solids,p.x,p.z,.448);
  };
  assert.ok(blocked(-4.27,-34.13));
  for(const x of [-35.81,27.64])for(let z=-39;z<=-30;z+=.2)assert.ok(!blocked(x,z));
  const row=props.things.filter(x=>x.adminRow);
  assert.equal(row.length,18);
  for(const t of row)assert.ok(!solidAt(solids,t.x,t.z,.55));
  for(const [field,w,d] of [[HANDBALL,11,21],[KHO_KHO,9,16]]){
    for(let x=-w;x<=w;x+=.25)for(let z=-d;z<=d;z+=.25){
      const p=fieldPoint(field,x,z);
      assert.ok(!solidAt(solids,p.x,p.z,.46));
    }
  }
});

test('Jubilee metalwork and signs still share the three building batches',()=>{
  let calls=0,triangles=0,high=-Infinity;
  model.traverse(m=>{
    if(!m.isMesh)return;
    const p=m.geometry.getAttribute('position');
    for(const v of p.array)assert.ok(Number.isFinite(v));
    for(let i=0;i<p.count;i++)high=Math.max(high,p.getY(i));
    triangles+=(m.geometry.index?.count??p.count)/3;
    calls++;
  });
  assert.equal(calls,3);
  assert.ok(triangles<47000,triangles+' triangles');
  assert.ok(high>25&&high<27);
});

