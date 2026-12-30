import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {clearPaving} from '../src/campus/paving.js';
import {createImpressions} from '../src/experience/impressions.js';
import {createFootprints} from '../src/experience/footprint.js';
import {createResponse} from '../src/experience/response.js';
import {waveField,rippleScale} from '../src/experience/puddle-waves.js';
import {wetContact} from '../src/experience/shoe-transfer.js';

const snow={snow:1,wet:0},rain={wet:.86,rain:.74};
const step={kind:'foot',personal:true,surface:'dust',force:.35,pan:-.17,
  x:.1,z:.1,heading:0,ground:0,vx:3,vz:0};

function fixture(settings={}){
  const scene=new T.Scene();
  const uniforms={uCamPos:{value:new T.Vector3()},uSnow:{value:1},uWet:{value:0}};
  const field={uniforms,heightAt:()=>0,growthAt:()=>0};
  const fx=createImpressions({scene,field,...settings});
  const mesh=scene.children[0],{aMark,aStep,aFit}=mesh.geometry.attributes;
  const press=(weather=snow,extra={})=>{
    uniforms.uSnow.value=weather.snow||0;
    uniforms.uWet.value=weather.wet||0;
    const e={...step,...extra};
    return fx.press(e,wetContact(field,e,weather),weather);
  };
  return {scene,field,fx,mesh,aMark,aStep,aFit,press};
}

test('left and right shoes follow their actual headings, depth responds to pressure',()=>{
  const {fx,mesh,aMark,aStep,press}=fixture();
  assert.equal(mesh.visible,false);
  assert.equal(press(),'snow');
  assert.equal(press(snow,{pan:.17,heading:Math.PI/2,force:1}),'snow');
  assert.ok(aStep.getZ(0)<0&&aStep.getZ(1)>Math.abs(aStep.getZ(0)));
  assert.ok(Math.abs(aMark.getX(0)-step.x-.055)<1e-6);
  assert.ok(Math.abs(aMark.getZ(1)-step.z-.055)<1e-6);
  assert.equal(mesh.geometry.instanceCount,2);
  const version=aMark.data.version;
  for(let i=0;i<100;i++)fx.update(1/30);
  assert.equal(aMark.data.version,version);
  assert.equal(mesh.material.blendDstAlpha,T.OneFactor);
  assert.equal(mesh.material.blendSrcAlpha,T.ZeroFactor);
  assert.equal(mesh.material.depthWrite,false);
  assert.equal(fx.stats.live,2);
});

test('Snow and rain fill a footprint sooner than a still, settled snow layer',()=>{
  function lifetime(falling,rain){
    const {fx,field,press}=fixture();
    field.uniforms.uSnowFall={value:falling};
    field.uniforms.uRain={value:rain};
    assert.equal(press(),'snow');
    let time=0;
    while(fx.stats.live&&time<90){fx.update(.1);time+=.1;}
    assert.ok(time<90);
    return time;
  }
  const still=lifetime(0,0),falling=lifetime(1,0),raining=lifetime(0,1);
  assert.ok(still>40&&falling<.5*still&&raining<falling);
});

test('masked or unsupported contacts do not stamp beyond kerbs, indoors or on a pool',()=>{
  const rig=fixture({surfaceAt:(x,z,support)=>{
    if(support)support.water=z>2;
    return x>.27?.08:0;
  }});
  for(const extra of [{},{x:0,z:3},{x:0,ground:.03},{x:0,force:0},
      {x:0,indoor:true},{x:0,enclosed:true},{x:0,heading:NaN},{x:0,kind:'land'},{x:0,personal:false}]){
    assert.equal(rig.press(snow,extra),undefined);
  }
  assert.equal(rig.mesh.visible,false);
  assert.equal(rig.press(snow,{x:0}),'snow');
});

test('a thin snow layer and rain leave a covered portico dry, including on landing',()=>{
  const {field,press}=fixture();
  const data=new Uint8Array(64*64*4);
  data[0]=1;
  for(let j=64*16*4+3;j<data.length;j+=4)data[j]=73;
  field.uniforms.tShelter={value:{image:{data,width:64}}};
  field.uniforms.uExtentMin={value:new T.Vector2()};
  assert.equal(press(snow),undefined);
  assert.equal(press(rain),undefined);
  assert.equal(wetContact(field,{...step,kind:'land',surface:'stone'},rain),'stone');
});

test('dry sand packs, rain thickens it into mud and heavy rain fills it in sooner',()=>{
  const {fx,aFit,press,field}=fixture();
  field.growthAt=()=>.76;
  assert.equal(press({}),undefined);
  field.growthAt=()=>0;
  assert.equal(press({}),'sand');
  const life=aFit.getW(0);
  assert.equal(press(rain),'mud');
  assert.ok(aFit.getW(0)<life);
  assert.equal(fx.stats.live,1);
  field.uniforms.uWet.value=0;
  fx.update(.01);
  assert.equal(fx.stats.live,0);
});

test('the paving index returns the exact slope, sand and water without changing height calls',()=>{
  for(const court of [4,6,17,1]){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([0,.02,0,2,.06,0,0,.04,2],3));
    geometry.setAttribute('court',new T.Float32BufferAttribute([0,0,court,2,0,court,0,2,court],3));
    const mesh=new T.Mesh(geometry);
    const data=new Uint8Array(16*16*4),tMap={value:{image:{width:16,data}}};
    const {surfaceAt}=clearPaving({uniforms:{tMap,uExtentMin:{value:new T.Vector2()}}},[mesh]);
    const support={};
    const y=surfaceAt(.1,.1,support);
    assert.equal(y,surfaceAt(.1,.1));
    assert.ok(Math.abs(y-.023)<1e-6);
    assert.ok(Math.abs(support.dx-.02)<1e-6&&Math.abs(support.dz-.01)<1e-6);
    assert.equal(support.water,court===4);
    assert.equal(support.sand,court===6||court===17);
    const {aFit,press}=fixture({surfaceAt});
    assert.equal(press(snow,{ground:y}),court===4?undefined:'snow');
    if(court!==4)assert.ok(Math.abs(aFit.getX(0)-support.dx)<1e-6);
    assert.equal(surfaceAt(9,9,support),null);
    assert.equal(support.sand||support.water,false);
    assert.equal(support.dx,0);
  }
});

test('a bounded mobile batch goes idle out of view, expires, clears and disposes',()=>{
  const {scene,field,fx,mesh,press,aMark}=fixture({phone:true});
  const {capacity}=fx.stats;
  assert.ok(capacity<fixture().fx.stats.capacity);
  for(let i=0;i<capacity*3;i++)press();
  assert.equal(mesh.geometry.instanceCount,capacity);
  assert.ok(aMark.data.updateRanges.length<=capacity);
  assert.equal(scene.children.length,1);
  field.uniforms.uCamPos.value.z=100;
  fx.update(1/60);assert.equal(mesh.visible,false);
  field.uniforms.uCamPos.value.z=0;
  fx.update(1/60);assert.equal(mesh.visible,true);
  for(let i=0;i<60;i++)fx.update(1);
  assert.equal(fx.stats.live,0);
  assert.equal(mesh.visible,false);
  press();fx.update(1/30,true);
  assert.equal(fx.stats.live,0);
  assert.equal(press(),undefined);
  fx.update(1/30,false);
  assert.equal(press(),'snow');
  fx.dispose();fx.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(press(),undefined);
});

test('powder moves with the breeze, wet mud stays ballistic and emits no water rings',()=>{
  const burst=(track,speed)=>{
    const scene=new T.Scene(),field={uniforms:{uWind:{value:new T.Vector4(1,0,speed,0)}}};
    const fx=createFootprints({scene,field});
    fx.emit({...step,track,surface:track==='mud'?'wet':'snow',force:1});
    fx.update(.08);
    return scene.children[0].geometry.attributes.aAt.getX(0);
  };
  assert.ok(burst('snow',6)>burst('snow',0));
  assert.equal(burst('mud',6),burst('mud',0));
});

test('rear tyre ruts join the actual curved path and stop on a dry surface',()=>{
  const {press,aMark,aStep,aFit}=fixture();
  const roll={kind:'roll',rear:true,surface:'dust',pan:0,heading:0};
  assert.equal(press({},roll),'sand');
  assert.equal(press({},{...roll,rear:false}),undefined);
  assert.equal(press({},{...roll,x:.5,z:.4}),'sand');
  assert.ok(Math.abs(aMark.getX(1)-.3)<1e-6);
  assert.ok(Math.abs(aMark.getZ(1)-.25)<1e-6);
  assert.ok(Math.abs(aStep.getX(1)-.8)<1e-6);
  assert.ok(Math.abs(aStep.getY(1)-.6)<1e-6);
  assert.equal(aFit.getZ(1),-.5);
  assert.equal(press({},{...roll,surface:'stone'}),undefined);
  press({},{...roll,x:.7,z:.4});
  assert.ok(Math.abs(aFit.getZ(2))<.19);
});

test('a jump has one impulse and two contacts exactly when the rendered feet touch',()=>{
  const {field}=fixture();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const player={x:0,y:0,z:0,vx:0,vz:0,onGround:true};
  let sounds=0;
  const response=createResponse({camera,scene,player,field,frame:{},surface:()=>'stone',
    reduced:()=>false,sound:()=>({enabled:true,contact:()=>sounds++}),weather:()=>snow});
  const w={lastFallSpeed:5};
  const shoes={l:{ankle:[0,0,-.12],heading:0,lift:.15},r:{ankle:[0,0,.12],heading:0,lift:.08}};
  const run=landed=>{
    response.begin(1/30);
    response.walkerStep(w,shoes,landed,false);
  };
  run(true);
  assert.equal(response.prints.stats.live,0);
  shoes.r.pinned=true;run(false);
  assert.equal(response.prints.stats.live,1);
  shoes.l.pinned=true;run(false);
  for(let j=0;j<7;j++)run(false);
  assert.equal(response.prints.stats.live,2);
  assert.equal(response.stats.contacts,1);
  assert.equal(response.stats.lands,1);
  assert.equal(response.stats.steps,0);
  assert.equal(sounds,1);
  assert.ok(response.fx.stats.spawned>0);
  response.dispose();
});

test('the reflected wave and spray crest advance together at different frame rates',()=>{
  const evaluate=hz=>{
    const {field}=fixture();
    field.uniforms.uWet.value=1;
    const waves=waveField(field),fx=createFootprints({scene:new T.Scene(),field});
    const event={...step,surface:'wet',heading:Math.PI/2,force:.83,depth:.95};
    event.wave=waves.press(event,event.depth);
    fx.emit(event);
    const {uWaveFront,uWaveShape,uWaveBox}=field.uniforms;
    const start=uWaveFront.value[2];
    for(let k=0;k<hz/5;k++){waves.update(1/hz);fx.update(1/hz);}
    const radius=event.wave.radius*rippleScale(.2/event.wave.life);
    assert.ok(uWaveFront.value[2]>start);
    assert.ok(Math.abs(uWaveFront.value[2]-radius)<1e-6);
    assert.ok(Math.abs(uWaveShape.value[0])<1e-5&&uWaveShape.value[1]===1);
    assert.ok(uWaveBox.value[0]<event.x-radius&&uWaveBox.value[2]>event.x+radius);
    assert.ok(fx.stats.live>0);
    return Array.from(uWaveFront.value);
  };
  assert.deepEqual(evaluate(30),evaluate(120));
});

test('only tagged bridge slabs support high tyre tracks, including half-float markers',()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    0,.56,0, 1,.711,0, 0,.56,2,
    2,.56,0, 3,.711,0, 2,.56,2],3));
  const tags=Array.from({length:6},(_,i)=>[28,i<3?2.309:.507]).flat();
  geometry.setAttribute('aMark',new T.Float16BufferAttribute(tags.map(T.DataUtils.toHalfFloat),2));
  const data=new Uint8Array(16*16*4),tMap={value:{image:{width:16,data}}};
  const {surfaceAt}=clearPaving({uniforms:{tMap,uExtentMin:{value:new T.Vector2()}}},[new T.Mesh(geometry)]);
  const q={};
  assert.ok(Math.abs(surfaceAt(.5,.1,q)-.6355)<1e-6);
  assert.equal(q.deck,true);
  assert.ok(Math.abs(q.dx-.151)<1e-6);
  assert.equal(surfaceAt(2.5,.1,q),null);
  assert.equal(q.deck,false);
  const {aFit,press}=fixture({surfaceAt});
  for(const x of [.225,.665]){
    const roll={kind:'roll',tyre:true,rear:true,x,ground:surfaceAt(x,.1)};
    assert.equal(press(snow,roll),'snow');
  }
  assert.ok(Math.abs(aFit.getZ(1)+.44)<1e-6);
  assert.ok(Math.abs(aFit.getX(1)-.151)<1e-6);
});

test('spray falls back onto a sloping deck and leaves aligned secondary ripples',()=>{
  const {field}=fixture(),scene=new T.Scene();
  const fx=createFootprints({scene,field});
  const e={...step,surface:'wet',force:.97,depth:.97,ground:.562,sx:.153,sz:.014};
  fx.emit(e);
  const {aAt,aMotion}=scene.children[0].geometry.attributes;
  let strikes=0;
  for(let k=0;k<39;k++){
    fx.update(1/60);
    for(let i=0;i<fx.stats.live;i++){
      if(aAt.getW(i)!==3)continue;
      const x=aAt.getX(i)-e.x,z=aAt.getZ(i)-e.z;
      if(Math.abs(x)+Math.abs(z)<.02)continue;
      const y=e.ground+e.sx*x+e.sz*z+.009;
      assert.ok(Math.abs(aAt.getY(i)-y)<1e-6);
      assert.ok(Math.abs(aMotion.getX(i)-e.sx)<1e-6&&Math.abs(aMotion.getZ(i)-e.sz)<1e-6);
      strikes++;
    }
  }
  assert.ok(strikes>0);
  fx.dispose();
});

test('wet tyre contact is bounded, silent, follows its material and clears on a cut',()=>{
  const {field}=fixture();
  field.uniforms.uSnow.value=0;
  field.uniforms.uWet.value=1;
  const camera=new T.PerspectiveCamera(),scene=new T.Scene();
  let muted=false;
  const response=createResponse({camera,scene,phone:true,player:{},field,frame:{},surface:()=>'stone',
    reduced:()=>muted,sound:()=>{throw Error('rolling events must not add footstep audio');},weather:()=>rain});
  const tyre={...step,kind:'roll',rear:true,tyre:true,surface:'stone',heading:0,force:.9};
  const {waves,fx}=response;
  for(let j=0;j<48;j++){
    response.begin(1/60);
    response.event({...tyre,x:.36*j});
    assert.ok(waves.stats.active<=waves.stats.capacity);
  }
  assert.equal(waves.stats.tyres,48);
  assert.equal(waves.stats.active,waves.stats.capacity);
  assert.equal(fx.stats.draws,1);
  assert.equal(response.stats.steps,0);
  response.cut();
  assert.equal(waves.stats.active,0);
  assert.equal(field.uniforms.uWaveCount.value,0);
  for(const surface of ['grass','wood','dust'])response.event({...tyre,surface});
  assert.equal(waves.stats.active,0);
  response.event(tyre);
  assert.equal(waves.stats.active,1);
  muted=true;response.begin(.1);response.event(tyre);
  assert.equal(waves.stats.active,0);
  assert.equal(fx.stats.live,0);
  assert.equal(response.prints.stats.live,0);
  response.dispose();
  assert.equal(scene.children.length,0);
});
