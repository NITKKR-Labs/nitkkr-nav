import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferGeometry,Frustum,InstancedBufferAttribute,Matrix4,OrthographicCamera,PerspectiveCamera,Sphere} from 'three';
import {createTreeCuller} from '../src/nature/tree-culling.js';
import {treeStream} from '../src/nature/tree-stream.js';
import {mulberry} from '../src/lib/noise.js';

function grove(points,palm=false) {
  const n=points.length,attr=size=>new InstancedBufferAttribute(new Float32Array(n*size),size);
  const levels=[0,1,2].map(k=>({
    matrices:attr(16),washes:attr(1),ids:new Uint32Array(n),profiles:treeStream(n),
    meshes:Array.from({length:k===2&&!palm?1:3},(_,i)=>({
      geometry:{attributes:{position:{count:palm&&i===1?0:3}}}
    })),
  }));
  return {
    n,levels,round:Float32Array.from(points.flat()),was:new Uint8Array(n).fill(9),
    all:Float32Array.from({length:n*16},(_,i)=>i+.5),
    wash:Float32Array.from({length:n},(_,i)=>i+.25),
    traits:Uint32Array.from({length:2*n},(_,i)=>Math.imul(3727149043,i+1)),
  };
}

// A separate per-sphere oracle deliberately visits every tree in input order.
function visible(set,previous,cam,limit,load,lod) {
  const planes=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const pressure=cam.position.y<14&&cam.projectionMatrix.elements[5]<2.18?load:0;
  const near=(lod.near*(1-.24*pressure))**2,far=(lod.far*(1-.14*pressure))**2;
  const sphere=new Sphere(),out=[[],[],[]];
  for(let i=0;i<set.n;i++) {
    sphere.center.fromArray(set.round,i*4);
    sphere.radius=set.round[i*4+3];
    const d=sphere.center.distanceToSquared(cam.position);
    if(!planes.intersectsSphere(sphere)||d>limit*limit)continue;
    let band=d<near?0:d<far?1:2;
    if(previous[i]===0&&d<=near*1.17)band=0;
    if(previous[i]===1&&d>=near*.85&&d<=far*1.17)band=1;
    if(previous[i]===2&&d>=far*.85)band=2;
    previous[i]=band;
    out[band].push(i+1);
  }
  return out;
}

test('Groves preserve exact visibility, LOD history and draw order across word boundaries, teleports and lenses',()=>{
  const random=mulberry(704);
  const sets=[1,31,32,33,65,256,1025].map((n,k)=>grove(Array.from({length:n},(_,i)=>{
    // Mix distant and local points in each word and include tall crowns.
    const spread=i%3===0?80:960;
    return [(random()-.5)*spread,random()*20,(random()-.5)*spread,random()*14];
  }),k===4));
  const state=sets.map(set=>set.was.slice());
  const lod={near:46,far:124};
  const see=createTreeCuller(sets,lod);
  for(let frame=0;frame<64;frame++) {
    const high=frame%11===0;
    const cam=high?new OrthographicCamera(-700,700,550,-550,.05,2200):
      new PerspectiveCamera(frame%6?68:25,frame%5?1.6:.46,.04,1700);
    cam.position.set(78*Math.sin(frame*.17),high?720:2.2,46*Math.cos(frame*.1));
    cam.rotation.set(high?-Math.PI/2:-.03,frame*.21,0,'YXZ');
    cam.updateMatrixWorld();
    const limit=high?Infinity:frame%3?532:368,load=(frame%4)/3;
    see(cam,limit,load);
    for(const [s,set] of sets.entries()) {
      const expected=visible(set,state[s],cam,limit,load,lod);
      assert.deepEqual(set.was,state[s]);
      for(const [level,ids] of expected.entries()) {
        const layer=set.levels[level];
        assert.equal(layer.count,ids.length);
        assert.deepEqual([...layer.ids.subarray(0,layer.count)],ids);
        for(const [slot,id] of ids.entries()) {
          assert.equal(layer.washes.array[slot],set.wash[id-1]);
          assert.equal(layer.matrices.array[16*slot+12],set.all[16*(id-1)+12]);
          assert.equal(layer.profiles.words[slot*2],set.traits[id*2-2]);
          assert.equal(layer.profiles.words[slot*2+1],set.traits[id*2-1]);
        }
        for(const mesh of layer.meshes) {
          assert.equal(mesh.count,ids.length);
          assert.equal(mesh.visible,ids.length>0&&mesh.geometry.attributes.position.count>0);
        }
      }
    }
  }
});

test('A small crown switches first and a stationary camera can recover detail on zoom',()=>{
  const cam=new PerspectiveCamera(52,1,.1,500);
  cam.updateMatrixWorld();
  const set=grove([[0,0,-36,2],[0,0,-36,9],[0,0,-48,8.3],[0,0,-90,2]]);
  const see=createTreeCuller([set],{near:46,far:124});
  see(cam,400,0,1);
  assert.deepEqual([...set.was],[1,0,1,2]);
  see(cam,400,0,1.06);
  assert.deepEqual([...set.was],[1,0,1,2]);
  see(cam,400,0,2.1);
  assert.deepEqual([...set.was],[0,0,0,1]);
  see(cam,400,0,.84);
  assert.deepEqual([...set.was],[1,0,1,2]);
});

test('Overhanging sprays survive cell and individual frustum tests without enlarging LOD',()=>{
  const cam=new OrthographicCamera(-8,8,8,-8,.05,500);
  cam.updateMatrixWorld();
  const set=grove([[9.18,0,-3,1],[9.25,0,-3,1]]);
  set.padding=1.24;
  const see=createTreeCuller([set],{near:20,far:80});
  see(cam,50);
  assert.equal(set.levels[0].count,1);
  assert.equal(set.levels[0].ids[0],1);
});

test('Tangencies survive culling and a changed limit only uploads the shifted instances',()=>{
  const cam=new OrthographicCamera(-8,8,8,-8,.05,500);
  cam.updateMatrixWorld();
  const set=grove([[9,0,-3,1],[9.01,0,-3,1],[0,0,-10,1],[0,0,-5,1]]);
  const see=createTreeCuller([set],{near:20,far:80,gone:10});
  const layer=set.levels[0];
  const profiles=layer.profiles.bind(new BufferGeometry()).attributes.aGrowth.data;
  see(cam);
  assert.deepEqual([...layer.ids],[1,3,4,0]);
  const version=layer.matrices.version;
  see(cam);
  assert.equal(layer.matrices.version,version);
  assert.equal(profiles.version,version);
  see(cam,9.9);
  assert.deepEqual([...layer.ids.subarray(0,layer.count)],[1,4]);
  assert.deepEqual(layer.matrices.updateRanges,[{start:16,count:16}]);
  assert.deepEqual(layer.washes.updateRanges,[{start:1,count:1}]);
  assert.deepEqual(profiles.updateRanges,[{start:8,count:8}]);
  see(cam,0);
  assert.equal(layer.count,0);
  assert.equal(layer.meshes[0].visible,false);
});
