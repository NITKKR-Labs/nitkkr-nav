// URL=http://127.0.0.1:5189/ [MOBILE=1] [SHOTS=/tmp/framing] node tools/framing-check.mjs
// Native wheel, key and multitouch input. Use the fixed-step clock so that
// the reset chip has the same lifetime on fast and slow test machines.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {start} from './browser.mjs';
const mobile=process.env.MOBILE==='1',shots=process.env.SHOTS;
if(shots)await mkdir(shots,{recursive:true});
const {page,browser,errors}=await start({
  width:mobile?375:1280,height:mobile?812:720,mobile,
  query:'skip=1&hud&step&dpr=1&hour=17.6&weather=clear&quality='+(mobile?'low':'medium')
});
const prefix=mobile?'touch':'desktop';
const issues=[];
const check=(yes,what)=>{if(!yes){issues.push(what);console.warn(what);}};
const near=(v,expected,msg,eps=.001)=>check(Math.abs(v-expected)<eps,msg+' expected '+expected+', got '+v);
// Chromium can coalesce two-finger moves until the next animation frame.
const flush=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const ticks=async(n=10)=>page.evaluate(n=>{for(let i=0;i<n;i++)window.__tg.tick(.05);},n);
const key=async(k,n)=>{await page.keyboard.press(k);await ticks(n);};
const shot=async name=>{
  if(shots)await page.screenshot({path:join(shots,prefix+'-'+name+'.jpg'),quality:89});
};
const state=async(name,chip=false)=>{
  const s=await page.evaluate(()=>{
    const a=window.__tg,f=a.framing,p=a.player;
    const visible=el=>el?.getBoundingClientRect().width>0;
    const reset=document.querySelector('#zoom-reset');
    const rect=reset.getBoundingClientRect();
    const hit=visible(reset)&&reset.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    const overlap=[];
    if(visible(reset))for(const el of document.querySelectorAll('#play button,#stick,#radar,#controls-hint,#use')){
      if(el===reset||!visible(el))continue;
      const b=el.getBoundingClientRect();
      if(Math.min(rect.right,b.right)-Math.max(rect.x,b.x)>2&&Math.min(rect.bottom,b.bottom)-Math.max(rect.y,b.y)>2)
        overlap.push(el.id||el.dataset.act);
    }
    return {third:a.isThird(),value:f.value,factor:f.factor,fov:a.camera.fov,dist:a.follow.distance,
      label:reset.textContent,chip:visible(reset),hit,overlap,room:!!a.indoor.streamed,x:p.x,z:p.z,yaw:p.yaw,
      input:[a.input.touch.x,a.input.touch.y],gl:a.renderer.getContext().getError()};
  });
  if(name){
    console.log(name,s.third?'third':'first',s.room?'room':'gate',s.value,s.fov.toFixed(2),s.chip?s.label:'');
    await shot(name);
    check(s.gl===0,name+' GL '+s.gl);
    if(chip)check(s.chip&&s.hit,name+' missing or blocked reset');
    check(!s.overlap.length,name+' reset overlaps '+s.overlap.join(', '));
  }
  return s;
};
const reset=async(home,name)=>{
  const chip=page.locator('#zoom-reset');
  if(await chip.isVisible()){
    if(mobile)await chip.tap({timeout:2200});else await chip.click({timeout:2200});
  }else await page.keyboard.press('Home');
  await ticks();
  near((await state()).value,home,name+' reset');
};
const wheel=async dy=>{
  const {width,height}=page.viewportSize();
  await page.mouse.move(width*.63,height*.39);
  await page.mouse.wheel(0,dy);
  await flush();
  await ticks();
};
const settings=async(name,min,max,home)=>{
  await key('k',2);
  const slider=page.locator('#framing');
  await slider.waitFor({state:'visible',timeout:3000});
  await slider.scrollIntoViewIfNeeded();
  const values=await slider.evaluate(el=>[+el.min,+el.max]);
  near(values[0],min,name+' minimum');near(values[1],max,name+' maximum');
  await slider.press('End');await ticks(2);near((await state()).value,max,name+' End',.051);
  await shot(name+'-settings');
  await slider.press('Home');await ticks(2);near((await state()).value,min,name+' Home');
  const button=page.locator('.lens-default');
  if(mobile)await button.tap({timeout:3000});else await button.click({timeout:3000});
  await ticks(2);near((await state()).value,home,name+' settings reset');
  await key('Escape');
};
async function pinch(name,{stickMode,center=false}={}){
  const {width:w,height:h}=page.viewportSize();
  const stick=await page.locator('#stick').boundingBox();
  const session=await page.context().newCDPSession(page);
  const send=async(type,...touchPoints)=>{
    await session.send('Input.dispatchTouchEvent',{type,touchPoints});
    if(type==='touchMove')await flush();
  };
  const before=await state();
  const widen=before.third&&!before.room&&before.value<=2.8;
  const fingers=[];
  if(stickMode){
    const thumb=stickMode==='floating'?{x:w*.26,y:h*.64,id:6}:
      {x:stick.x+stick.width/2,y:stick.y+stick.height/2,id:6};
    fingers.push(thumb);
    await send('touchStart',...fingers);
    thumb.y-=34;await send('touchMove',...fingers);await ticks(3);
  }
  // A natural pinch near the centre used to move the avatar because the
  // left touch was inside the invisible area that creates a floating stick.
  const y=h*(center ? .51 : .37);
  const lo=center?.4:.54,hi=center?.6:.71,outerL=center?.3:.46,outerR=center?.7:.80;
  const a={x:w*(widen?outerL:lo),y,id:8},b={x:w*(widen?outerR:hi),y,id:9};
  await send('touchStart',...fingers,a);await send('touchStart',...fingers,a,b);
  a.x=w*(widen?lo:outerL);b.x=w*(widen?hi:outerR);
  await send('touchMove',...fingers,a,b);await ticks(8);
  const moved=await state(name,true);
  if(stickMode){
    check(moved.input[1]>.45,name+' pinch cancelled stick');
    check(Math.hypot(moved.x-before.x,moved.z-before.z)>.1,name+' joystick failed to walk');
  }
  if(widen)check(moved.value>before.value+.2,name+' distance failed to widen');
  else if(before.third)check(moved.value<before.value-.2,name+' distance failed to shorten');
  else{
    near(moved.value,Math.min(3,before.value*2),name+' pinch scale',.03);
    check(moved.fov<before.fov-8,name+' FOV did not shrink');
  }
  near(moved.yaw,before.yaw,name+' pinch changed heading',.045);
  await send('touchEnd',a);await ticks(1);
  const handoff=await state();
  near(handoff.yaw,moved.yaw,name+' lift changed heading',.045);
  if(center){
    const drift=Math.max(...[moved,handoff].map(s=>Math.hypot(s.x-before.x,s.z-before.z)));
    console.log(name,'body drift (m)',drift,'heading drift (rad)',Math.abs(moved.yaw-before.yaw));
    check(drift<.005,name+' moved a stationary player');
    check(moved.input.every(x=>x===0),name+' activated the virtual stick');
    near(moved.yaw,before.yaw,name+' turned a stationary player',.001);
  }
  b.x-=26;await send('touchMove',...fingers,b);await ticks(2);
  await send('touchEnd');await ticks(4);await session.detach();
  const after=await state();
  check(Math.abs(after.yaw-handoff.yaw)>.003,name+' last finger could not look');
  check(after.input.every(n=>n===0),name+' stick stuck on release');
}
try{
  await ticks();
  const gate=await state('gate');
  check(gate.third,'missing default third view');near(gate.value,2.8,'gate home');
  if(mobile){
    await pinch('center',{center:true});
    await reset(2.8,'center');
    await pinch('pinch',{stickMode:'visible'});
    await reset(2.8,'moving');
    await pinch('standing');
  }
  else{
    await wheel(240);
    const wide=await state('wheel-out',true);
    check(wide.value>gate.value&&wide.dist>gate.dist,'wheel did not pull back');
    await wheel(-120);
    const close=await state('wheel-in',true);
    check(close.value<wide.value&&close.dist<wide.dist,'wheel did not bring camera closer');
  }
  await reset(2.8,'third');
  await key('-');await key('-');const wide=await state();
  await key('=');const orbit=await state('near',true);
  check(orbit.value<wide.value&&orbit.value>gate.value,'= key failed');
  await key('v');const eye=await state('eye');check(!eye.third,'V did not switch to first');
  if(mobile)await pinch('lens',{center:true});else await wheel(-360);
  const zoomed=await state('zoomed',true);
  check(zoomed.fov<eye.fov&&zoomed.value>1,'first person zoom');
  near(Math.tan(eye.fov*Math.PI/360)/Math.tan(zoomed.fov*Math.PI/360),zoomed.factor,'optical zoom',.025);
  await key('v');near((await state()).value,orbit.value,'third V restore');
  await key('v');near((await state()).value,zoomed.value,'first V restore');
  if(!mobile){
    await page.mouse.click(620,310,{button:'middle'});await ticks();near((await state()).value,1,'middle reset');
    await key('-');check((await state()).value<1,'minus key');
  }
  await key('Home');near((await state()).value,1,'Home reset');
  await settings('eye',.8,3,1);
  await key('v');await settings('orbit',2.8,13,2.8);
  if(mobile){
    await page.setViewportSize({width:667,height:375});await ticks();
    await pinch('landscape-center',{center:true});
    await reset(2.8,'landscape-center');
    await pinch('landscape',{stickMode:'visible'});
    await reset(2.8,'landscape');
    await pinch('floating',{stickMode:'floating'});
  }
  else await wheel(120);
  const outside=(await state()).value;
  await page.evaluate(()=>window.__tg.ui.enter('sports-complex',{space:'gym'}));await ticks(12);
  const room=await state('gym');check(room.room&&room.third,'missing third room');
  if(mobile)await pinch('room-pinch');else await wheel(-120);
  const close=await state('closer',true);check(close.value<room.value,'room camera did not shorten');
  await settings('room',1.56,4.16,2.56);
  await key('v');const inside=await state('gym-eye');
  await key('=');const here=await state('gym-zoom',true);
  check(!inside.third&&here.fov<inside.fov,'indoor first lens');
  await key('x');const left=await state('exit');check(!left.room,'room exit');
  near(left.value,here.value,'leaving room changed lens');
  await key('v');near((await state()).value,outside,'leaving room changed outdoor distance');
  await key('Home',44);check(!(await state()).chip,'lingering reset');
  assert.deepEqual([...issues,...errors],[]);
  console.log(prefix+' framing checks passed');
}finally{await browser.close();}
