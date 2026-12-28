import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFraming,ZOOM_STEP} from '../src/experience/framing.js';

function view(query=''){
  const env={first:true,reduced:false,roof:false,seat:null,room:{streamed:false,orbit:2.56},follow:{},saved:{}};
  const camera=createFraming({firstPerson:()=>env.first,follow:env.follow,interior:()=>env.room,underRoof:()=>env.roof,
    chair:()=>env.seat,reduced:()=>env.reduced,params:new URLSearchParams(query),
    load:(key,initial)=>env.saved[key]??initial,store:(key,value)=>env.saved[key]=value});
  return {env,camera};
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' expected '+b);
const input=zoom=>({zoom,look:{x:1,y:-2}});
test('A pinch doubles image size, and halves drag angle on both portrait and wide screens',()=>{
  for(const a of [68,73,80]){
    const {camera}=view(),s=input(-Math.log(2)/ZOOM_STEP);
    camera.read(s);assert.equal(s.zoom,0);camera.update(1/60);
    assert.ok(camera.fov(a)<a&&camera.factor>1&&camera.factor<2);
    camera.update(2);
    close(Math.tan(Math.PI*a/360)/Math.tan(Math.PI*camera.fov(a)/360),2);
    close(camera.read(input(0)).look.y,-1);
    assert.equal(camera.message,'');
  }
});
test('Changing POV preserves independent settings and respects the room and seat collision distances',()=>{
  const {camera,env}=view('zoom=1.6&distance=4.3');
  assert.equal(camera.label(),'1.6×');
  env.first=false;
  close(camera.fov(52),52);close(camera.value,4.3);
  camera.change(2,true);close(env.follow.want,2.8);
  env.room.streamed=true;camera.change(-10,true);close(env.room.orbit,1.56);
  camera.reset();close(camera.value,2.56);
  env.room.streamed=false;env.seat={orbit:3.07,home:2.5};
  camera.change(99,true);close(camera.value,5.42);
  camera.reset();close(camera.value,2.5);
  env.seat=null;close(camera.value,2.8);
  env.roof=true;camera.reset();close(camera.value,2.8);
  env.roof=false;camera.change(7.5,true);camera.reset();close(env.saved.distance,2.8);
  env.first=true;close(camera.value,1.6);
  camera.change(1.9,true);camera.read(input(-2));close(env.saved.zoom,1.9);
});
test('The outdoor camera starts at 2.8 m, allows a wider view and returns to the close follow shot',()=>{
  const {camera,env}=view();
  env.first=false;
  close(env.follow.distance,2.8);
  assert.equal(camera.label(),'2.8 m');
  camera.read(input(2));assert.ok(camera.value>2.8);
  camera.reset();close(camera.value,2.8);
});
test('Invalid links, resets, reduced motion and inactive inputs cannot leave a broken lens',()=>{
  const {camera,env}=view('zoom=bogus&distance=-12');
  close(camera.value,1);close(env.follow.distance,2.8);
  env.reduced=true;
  camera.read(input(-30));camera.update(1/144);close(camera.factor,3);
  const look=camera.read(input(3),false);
  close(look.look.x,1);close(look.zoom,3);
  camera.read(input(200));camera.update(1/240);close(camera.factor,.8);
  camera.reset();camera.update(1/60);
  close(camera.factor,1);assert.equal(camera.message,'1×');
  camera.change(Infinity);close(camera.value,1);
});
