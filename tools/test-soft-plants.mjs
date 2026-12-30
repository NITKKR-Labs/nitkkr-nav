import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {softPlants,createBrushPatch,springBack,releaseSeconds} from '../src/nature/soft-plants.js';
import {createFootprints} from '../src/experience/footprint.js';
import {Scene,Vector4} from 'three';

const at=(x,z=0,vx=0,vz=0)=>({x,z,y:0,vx,vz});
function patch(){
  const u={},b=createBrushPatch(u),texture=u.tBrushPatch.value;
  const {data,width}=texture.image;
  const force=(x,z)=>data[2+4*((Math.floor(x/.14)&(width-1))+width*(Math.floor(z/.14)&(width-1)))];
  return {b,texture,force,area:u.uBrushArea.value};
}

test('Hedges give way, flowers offer less drag, and a jumping player clears the leaves',()=>{
  const drag=softPlants([[-17,-1,15,-1],[4,-1,4,1]],[[3,3,3,8]]);
  assert.ok(drag(0,-1)>drag(3,4)&&drag(3,4)>0);
  assert.ok(drag(0,-1)<.65);
  assert.equal(drag(4,-1),drag(0,-1),'overlaps do not stack');
  assert.ok(drag(0,-.5)<drag(0,-1));
  assert.ok(drag(0,-1,.66)>0&&drag(0,-1,.66)<drag(0,-1));
  assert.equal(drag(0,-1,.9),0);
  assert.equal(drag(3,5,.6),0);
  assert.equal(drag(3,8.74),0);
  for(let i=-17;i<=15;i++)assert.equal(drag(i,-1),drag(0,-1));
  assert.equal(drag(4,4),0);
  assert.equal(softPlants()(-3,-3),0);
});

test('The plant index respects parent rotations and leaves a clear path under raised pots',()=>{
  const parent=new Group(),bed=new Group();
  parent.position.set(7,0,-12);
  parent.rotation.y=Math.PI*.5;
  bed.position.x=3;
  bed.userData.plantRoots=[[0,.1,0,1,0,7,.8,.76],[0,2.45,6,1,0,1,1,1]];
  parent.add(bed);
  const drag=softPlants([],[],[parent]);
  assert.ok(drag(7,-17.91)>0&&drag(7,-12.25)>0);
  assert.equal(drag(7.8,-15),0);
  assert.equal(drag(13,-15),0);
  assert.ok(drag(13,-15,1.25)>0);
});

test('Contact is held without re-uploading the patch. Five seconds of recovery agree across frame rates',()=>{
  assert.equal(releaseSeconds,5);
  const histories=[];
  for(const fps of [24,30,60,144]){
    const {b,texture,force,area}=patch(),p=at(.07,.07);
    b.step(1/fps,p,.3);
    const version=texture.version;
    assert.equal(force(p.x,p.z),255);
    for(let n=0;n<fps*8;n++)b.step(1/fps,p,.3);
    assert.equal(b.touch,0);
    assert.equal(texture.version,version);
    const history=[];
    for(let n=1;n<=fps*5;n++){
      // Keep walking, far beyond the old camera-centred cull radius.
      b.step(1/fps,at(p.x+3.32*n/fps,p.z,3.32),0);
      if(n%fps===0)history.push(force(p.x,p.z));
      if(n/fps===3)assert.equal(area.x,p.x);
    }
    for(let i=1;i<history.length;i++)assert.ok(history[i-1]>history[i]);
    assert.equal(history.at(-1),0);
    assert.equal(area.w,0);
    assert.equal(b.count,0);
    const idle=texture.version;
    b.step(.2,at(17,.07),0);
    assert.equal(texture.version,idle);
    histories.push(history);
    texture.dispose();
  }
  for(const history of histories)assert.deepEqual(history,histories[0]);
  assert.equal(springBack(0),1);
  assert.equal(springBack(5),0);
  assert.equal(springBack(7),0);
});

test('A crossing bends both sides, tracks at low frame rates and disappears on a teleport',()=>{
  const {b,texture,force,area}=patch();
  b.step(.1,at(-.91,-.07,6),.42,true);
  b.step(.2,at(.63,-.07,7.7),.49,true);
  assert.equal(b.touch,1);
  for(let i=-6;i<4;i++)assert.equal(force(i*.14+.07,-.07),255);
  const {data,width}=texture.image;
  // Green encodes the signed z displacement, premultiplied by pressure.
  const deflection=j=>{
    const k=4*width*(j&(width-1));
    return 2*data[k+1]-data[k+2];
  };
  assert.ok(deflection(1)>0&&deflection(-3)<0);
  b.step(.2,at(30,21),0);
  assert.equal(b.count,0);
  assert.ok(data.every(v=>v===0));
  b.step(.1,at(30,22),.27,false,true);
  assert.ok(b.count>0);
  b.step(.01,at(30,22),0,false,true);
  assert.equal(b.count,0);
  assert.equal(area.w,0);
  b.step(.1,at(3,3),.4);
  b.step(.1,null,0);
  assert.equal(b.count,0);
  texture.dispose();
});

test('Continuous cycling keeps a bounded active set and never paints a false mark ahead of the bike',()=>{
  const {b,texture,force}=patch();
  for(let i=0;i<700;i++){
    const x=-123.13+i*.42;
    b.step(.05,at(x,5,8.4),.28,true);
    assert.equal(force(x,5),255);
    assert.equal(force(x+1.25,5),0);
    assert.ok(b.count<1600);
  }
  texture.dispose();
});

function garden(kind='shrub'){
  const group=new Group(),u={uBranchGaps:{value:new Float32Array(24)}};
  group.userData.plantRoots=[[0,0,0,1,0,1.34,1.34,1.07,kind]];
  const brush=createBrushPatch(u),contact={};
  const resistance=softPlants([[6,-19,6,18]],[[10,-6,10,8]],[group]);
  const advance=(p,dt=1/60,ride=false,reduce=false)=>{
    const near=resistance(p.x,p.z,p.y,ride?.74:.59,contact);
    return brush.step(dt,p,near,ride,reduce,contact);
  };
  return {brush,u,advance,resistance};
}

test('Crossing the broken crown is easier, holding it open never emits twice and the original drag returns',()=>{
  for(const fps of [24,30,60,144]){
    const {brush,u,advance,resistance}=garden(),dt=1/fps;
    const before=resistance(0,0);
    const hit=advance(at(-.72,0,5.3),dt);
    assert.ok(hit.force>.8&&hit.crush>.84);
    for(let n=0;n<7*fps;n++)assert.equal(advance(at(0),dt),undefined);
    assert.equal(brush.cuts,1);
    assert.ok(resistance(0,0)<.12*before);
    assert.ok(u.uBranchGaps.value[7]>.92);
    for(let n=0;n<fps*2;n++)advance(at(1.43),dt);
    const returning=resistance(0,0);
    assert.ok(returning>.12*before&&returning<.52*before);
    for(let n=0;n<fps*3;n++)advance(at(1.43),dt);
    assert.equal(brush.cuts,0);
    assert.equal(resistance(0,0),before);
    assert.equal(brush.count,0);
    assert.ok(u.uBranchGaps.value.every(x=>x===0));
  }
});

test('Impact depends on speed and angle. Pots, a jump and reduced motion never emit broken branches',()=>{
  const walk=garden().advance(at(-.68,0,1.45));
  const sprint=garden().advance(at(-.68,0,7));
  const graze=garden().advance(at(-.31,.61,7));
  const ride=garden().advance(at(-.89,0,6.8),.033,true);
  assert.equal(walk.crush,0);
  assert.ok(sprint.force>walk.force&&sprint.crush>.9);
  assert.ok(graze.force<.5*sprint.force&&graze.crush<.01);
  assert.ok(ride.crush>.9);
  assert.equal(garden('pot').advance(at(-.68,0,6)),undefined);
  assert.equal(garden().advance({...at(0,0,6),y:1.21}),undefined);
  assert.equal(garden().advance(at(0)),undefined);
  const g=garden();
  g.advance(at(0,0,6));g.advance(at(0));
  assert.equal(g.advance(at(0,0,6),.033,false,true),undefined);
  assert.equal(g.brush.cuts,0);
  g.advance(at(0,0,6));g.advance(at(0));
  g.advance(at(120));
  assert.equal(g.brush.cuts,0);
  assert.ok(g.resistance(0,0)>.45);
});

test('A gap belongs to one part of the hedge, including across spatial cell boundaries',()=>{
  const {advance,brush,resistance}=garden();
  const normal=resistance(6,5);
  const hit=advance(at(5.64,5.98,6));
  assert.equal(hit.plant.kind,'hedge');
  assert.ok(hit.crush>.9,'A fast crossing should lower the local hedge section');
  for(let n=1;n<=12;n++)advance(at(6,6.01));
  assert.ok(resistance(6,6.05)<.14*normal);
  assert.equal(resistance(6,8),normal);
  assert.equal(brush.cuts,1);
  brush.clear();
  assert.equal(resistance(6,6.05),normal);
  const flower=advance(at(9.6,0,6));
  assert.equal(flower.plant.kind,'flower');
  assert.ok(flower.crush>.8,'Low flowers should fold along the same path');
  assert.equal(garden().advance(at(5.64,5.98,1.45)).crush,0);
  assert.equal(garden().advance(at(9.6,0,1.45)).crush,0);
  assert.equal(garden().advance(at(5.64,5.98,0,6)).crush,0);
});

test('Broken sprays settle on the raised lawn, stay in the contact draw and release the whole particle pool',()=>{
  for(const phone of [true,false]){
    const scene=new Scene(),field={uniforms:{uWind:{value:new Vector4(.65,.35,2.8,0)}}};
    const fx=createFootprints({scene,field,phone,surfaceAt:x=>.068+.019*x});
    const {advance}=garden();
    const hit=advance(at(-.72,0,6));
    const n=fx.branches(hit,{wet:1});
    assert.ok(n>10&&n<=fx.stats.capacity&&fx.stats.live>n);
    assert.equal(fx.stats.draws,1);
    assert.equal(scene.children.length,1);
    for(let i=0;i<120;i++)fx.update(1/60);
    const {aAt,aSpan}=scene.children[0].geometry.attributes;
    assert.ok(fx.stats.live>0);
    for(let i=0;i<fx.stats.live;i++){
      const above=aAt.getY(i)-(.068+.019*aAt.getX(i));
      assert.ok(above>=.005&&above<.035);
      assert.ok(Number.isFinite(aSpan.getZ(i)));
    }
    for(let i=0;i<210;i++)fx.update(1/60);
    assert.equal(fx.stats.live,0);
    assert.equal(fx.stats.draws,0);
    assert.ok(fx.branches(hit,{snow:1})>0);
    fx.update(.01,true);
    assert.equal(fx.branches(hit),0);
    assert.equal(fx.stats.live,0);
    fx.dispose();
    assert.equal(scene.children.length,0);
  }
});
