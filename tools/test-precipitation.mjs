import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPrecipitation,weatherCount} from '../src/experience/precipitation.js';
import {weatherHeights} from '../src/experience/weather-heights.js';
import {createStorm} from '../src/experience/storm.js';

function setup(lite=false) {
  const domElement=new EventTarget();
  domElement.height=720;
  const active={name:'main'};
  const renderer={
    domElement,current:active,autoClear:false,calls:0,
    setRenderTarget(t){this.current=t;},getRenderTarget(){return this.current;},
    render(s,c){
      assert.notEqual(this.current,active);
      assert.equal(this.autoClear,true);
      this.calls++;this.source=s;this.camera=c;
    }
  };
  const roof=new T.Mesh(new T.PlaneGeometry(8,5));
  roof.position.set(-4,3,9);
  roof.rotation.x=-Math.PI/2;
  const group=new T.Group();
  group.add(roof);
  group.visible=false; // offscreen blockers still catch precipitation
  const camera=new T.Vector3(80.123,1.5,-17.5);
  const wind=new T.Vector4(1,0,4,1);
  const scene=new T.Scene();
  const field={liteMaps:lite,uniforms:{uCamPos:{value:camera},uWind:{value:wind}}};
  return {renderer,active,camera,wind,scene,field,roof,weatherSurfaces:[group]};
}

test('Weather cover follows the incoming trajectory and reuses the actual roof geometry',()=>{
  const {renderer,camera,wind,active,roof,weatherSurfaces}=setup();
  const cover=weatherHeights(renderer,weatherSurfaces,false);
  assert.equal(cover.uniforms.tCover.value,null);
  assert.equal(cover.update(camera,wind,true),true);
  const map=cover.uniforms.tCover.value;
  const slope=cover.uniforms.slope.value;
  assert.equal(map.image.width,512);
  assert.equal(slope.x,.036*wind.z);
  assert.equal(slope.y,0);
  assert.equal(renderer.source.children.length,1);
  assert.equal(renderer.source.children[0].geometry,roof.geometry);
  assert.ok(renderer.source.children[0].matrix.equals(roof.matrixWorld));
  assert.equal(renderer.current,active);
  assert.equal(renderer.autoClear,false);
  const origin=cover.uniforms.coverOrigin.value.clone();
  for(let i=0;i<20;i++) {
    camera.x+=.2;
    assert.equal(cover.update(camera,wind,true),false);
  }
  camera.x+=6;
  assert.equal(cover.update(camera,wind,true),true);
  const delta=cover.uniforms.coverOrigin.value.x-origin.x;
  assert.equal((delta*map.image.width/64)%1,0);
  assert.equal(cover.uniforms.tCover.value,map);
  assert.equal(cover.update(camera,wind,false),true);
  assert.equal(slope.length(),0);
  assert.equal(cover.update(camera,wind,false),false);
  renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(cover.update(camera,wind,false),true);
  assert.equal(renderer.calls,4);
});

test('The cover pass restores renderer state on an interrupted frame and retries',()=>{
  const {renderer,camera,wind,active,weatherSurfaces}=setup();
  const cover=weatherHeights(renderer,weatherSurfaces,true);
  const render=renderer.render;
  renderer.render=()=>{throw new Error('interrupted');};
  assert.throws(()=>cover.update(camera,wind,true),/interrupted/);
  assert.equal(renderer.current,active);
  assert.equal(renderer.autoClear,false);
  renderer.render=render;
  assert.equal(cover.update(camera,wind,true),true);
  assert.equal(cover.uniforms.tCover.value.image.width,320);
});

test('Weather uses a single seeded batch, cheaper on low, with no drawing indoors or during reduced motion',()=>{
  const high=setup(),low=setup(true);
  const effects=createPrecipitation(high),small=createPrecipitation(low);
  const rain={particle:1,rain:.58},storm={particle:1,rain:1};
  const particles=high.scene.children[0],mobile=low.scene.children[0];
  assert.equal(high.scene.children.length,1);
  effects.update(0,{},false);
  effects.update(1,rain,true);
  assert.equal(particles.visible,false);
  assert.equal(high.renderer.calls,0);
  effects.update(2,rain,false);
  small.update(2,rain,false);
  assert.equal(particles.visible,true);
  const count=particles.geometry.instanceCount;
  assert.ok(count>mobile.geometry.instanceCount);
  const seeds=particles.geometry.attributes.aSeed;
  assert.deepEqual(seeds.array.slice(0,32),mobile.geometry.attributes.aSeed.array.slice(0,32));
  effects.update(3,storm,false);
  assert.ok(particles.geometry.instanceCount>count);
  assert.equal(high.renderer.calls,1);
  for(const particle of [2,3,4,5]){
    effects.update(4,{particle},false);
    assert.equal(particles.geometry.instanceCount,weatherCount(particle,0,false));
    assert.ok(particles.geometry.instanceCount<=seeds.count);
    assert.ok(particles.geometry.instanceCount>0);
  }
  effects.update(4.2,{particle:2,snowfall:.3},false);
  assert.equal(particles.geometry.instanceCount,Math.round(.3*weatherCount(2,1,false)));
  effects.update(5,storm,true);
  assert.equal(high.renderer.calls,2);
  assert.equal(particles.visible,false);
  effects.update(6,{},false);
  assert.equal(particles.visible,false);
});

function squall(prepare){
  const camera=new T.PerspectiveCamera(67,1.6,.1,40000);
  const scene=new T.Scene(),events=[];
  const field={uniforms:{
    uFlash:{value:0},uFlashDir:{value:new T.Vector3(0,.23,-.97)},
    uEye:{value:1.19},uNight:{value:.72},
    uSkyColor:{value:new T.Color(.038,.11,.24)},uBounceColor:{value:new T.Color(.2,.3,.39)}
  }};
  const sound={enabled:true,thunder:(...args)=>events.push(args),stopThunder:()=>events.push(null)};
  const storm=createStorm({scene,camera,field,prepare,getSound:()=>sound});
  const u=field.uniforms;
  const ambient=()=>[...u.uSkyColor.value.toArray(),...u.uBounceColor.value.toArray()];
  const before=ambient();
  return {camera,scene,storm,events,u,ambient,before};
}

test('A storm prepares one hidden bolt before the first pulse and reuses it after clearing',()=>{
  const prepared=[];
  const {scene,storm,u}=squall(mesh=>prepared.push(mesh));
  storm.update(.02,false);
  assert.equal(scene.children.length,0);
  storm.update(.02,true);
  assert.equal(prepared.length,1);
  assert.equal(prepared[0].visible,false);
  assert.equal(u.uFlash.value,0);
  for(let k=0;k<80;k++)storm.update(.1,true);
  storm.update(.1,false);
  storm.update(.02,true);
  assert.equal(prepared.length,1);
  assert.equal(prepared[0],scene.children[0]);
});

test('one smooth pulse per distant fork, one delayed peal, exact ambient reset at any cadence',()=>{
  for(const fps of [18,30,60,120]){
    const {camera,scene,storm,events,u,ambient,before}=squall();
    let onset=0,peak=0,fade=false,heard=0,source;
    for(let i=0;i<fps*9;i++){
      storm.update(1/fps,true);
      const light=u.uFlash.value;
      if(light>0){
        onset||=i/fps;
        if(peak>light)fade=true;
        if(fade)assert.ok(light<=peak);
        assert.ok(light<1);
        const actual=ambient()[0]-before[0];
        assert.ok(Math.abs(actual-(light<.001?0:light*.045/u.uEye.value))<1e-8);
        const mesh=scene.children[0];
        assert.equal(mesh.material.depthWrite,false);
        assert.equal(mesh.material.blendDstAlpha,T.OneFactor);
        assert.equal(mesh.material.blendSrcAlpha,T.ZeroFactor);
        if(!source){
          source=mesh.position.clone();
          camera.rotateY(1.5);camera.position.x+=3;
        }else assert.deepEqual(mesh.position,source);
      }
      if(events.length&&!heard)heard=i/fps;
      peak=light;
    }
    assert.ok(onset>2&&onset<4&&fade);
    assert.equal(events.length,1);
    assert.ok(heard-onset>1.8);
    assert.ok(Math.abs(heard-onset-events[0][2])<1/fps);
    assert.equal(u.uFlash.value,0);
    assert.deepEqual(ambient(),before);
    assert.equal(scene.children[0].visible,false);
  }
});

test('leaving the storm or interrupting presentation cancels light and delayed sound together',()=>{
  for(const [dt,enabled] of [[1/60,false],[0,true],[2,true]]){
    const {scene,storm,events,u,ambient,before}=squall();
    for(let i=0;i<240&&u.uFlash.value<.27;i++)storm.update(1/60,true);
    assert.ok(scene.children[0].visible);
    storm.update(dt,enabled);
    assert.equal(scene.children[0].visible,false);
    assert.deepEqual(ambient(),before);
    for(let i=0;i<470;i++)storm.update(1/60,false);
    assert.deepEqual(events,[null]);
    assert.equal(u.uFlash.value,0);
  }
});

test('camera travel affects exposure only, cuts and shelter reset it before re-entry',()=>{
  const rig=setup();
  const particles=createPrecipitation(rig);
  const rain={particle:1,rain:.58};
  const u=rig.scene.children[0].material.uniforms;
  for(let j=0;j<45;j++){
    rig.camera.x+=.1;particles.update(j/60,rain,false);
  }
  assert.ok(Math.abs(u.eyeVelocity.value.x-6)<.001);
  assert.equal(u.eyeVelocity.value.y,0);
  assert.equal(rig.renderer.calls,1);
  rig.camera.x+=22;
  particles.update(45/60,rain,false);
  assert.equal(u.eyeVelocity.value.length(),0);
  rig.camera.z+=.15;
  particles.update(46/60,rain,true);
  particles.update(47/60,rain,false);
  assert.equal(u.eyeVelocity.value.length(),0);
});
