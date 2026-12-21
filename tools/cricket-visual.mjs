import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {facing} from '../src/activities/cricket-model.js';
import {checkContext} from './arch-context.mjs';

const mobile=!!process.env.MOBILE,dir=process.env.SHOTS;
const width=mobile?360:1320,height=mobile?780:752;
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({width,height,mobile,query:'step&hud&nopad&dpr=1&quality='+(mobile?'low':'high')});
const run=fn=>page.evaluate(fn);
async function shot(id){
  const result=await run(()=>{
    const a=window.__tg,g=a.activities.getState(),m=a.activities.model?.state,p=a.camera.position;
    const node=document.querySelector('#game-action'),bounds=node.getBoundingClientRect();
    const hud=document.querySelector('#game-tip').getBoundingClientRect();
    return {id:g.id,phase:g.phase,detail:g.detail,score:g.score,action:g.action,
      bat:a.social.getState().workout?.kind,mode:m?.mode,clock:+m?.clock?.toFixed(3),
      p:p.toArray().map(x=>+x.toFixed(2)),
      fits:(!g.action||bounds.x>=0&&bounds.right<=innerWidth+1&&bounds.bottom<=innerHeight+1)&&hud.left>=-1&&hud.right<=innerWidth+1};
  });
  await checkContext(page,id);
  console.log(id,JSON.stringify(result));
  if(dir)await page.screenshot({path:dir+'/'+id+'.jpg',type:'jpeg',quality:93});
  assert(result.fits,'HUD overflow in '+id);
  if(result.id)assert.equal(result.bat,'bat');
  return result;
}
async function tick(dt=0){
  await page.evaluate(dt=>window.__tg.tick(dt),dt);
}
async function advance(to){
  await page.evaluate(to=>{
    const a=window.__tg,g=a.activities,s=g.model.state;
    const goal=to<0?s.delivery.contactTime+to:to;
    if(goal<s.clock-1e-6)throw Error('clock reversal');
    for(let n=0;s.clock<goal-.026&&n<900;n++)g.drive(.025,0,false);
    a.tick(Math.max(0,goal-s.clock));
  },to);
}
const key=page.locator('#game-action');
let held;
async function press(){
  if(!mobile)return page.keyboard.down('e');
  const p=await key.boundingBox();assert(p,'Missing action');
  held={x:p.x+p.width/2,y:p.y+p.height/2};
  await key.dispatchEvent('pointerdown',{pointerType:'touch',pointerId:18,clientX:held.x,clientY:held.y,bubbles:true});
}
async function release(){
  if(!mobile)return page.keyboard.up('e');
  await key.dispatchEvent('pointerup',{pointerType:'touch',pointerId:18,clientX:held.x,clientY:held.y,bubbles:true});
  held=null;
}
async function tap(){
  if(mobile)return key.tap();
  await page.keyboard.press('e');
}
try{
  const act=await page.evaluate(({x,z})=>{
    const a=window.__tg;
    a.social.setStudent(true);a.social.setLook({body:1,shirt:3,hair:8,pants:2,bottom:2});
    a.climate.calendar('2026-10-05');a.climate.weather('clear');a.climate.hour(16.36);
    a.ui.travel('sports-ground');
    a.arriveAt(x,z,11.3,.035);
    for(let i=0;i<5;i++)a.tick(.03);
    const id=a.ui.actionPrompt()?.id;
    a.setThird(true);a.ui.act();
    return id;
  },facing());
  assert.equal(act,'cricket');
  await tick(.02);await tick(.02);
  assert.equal((await shot('01-ready')).phase,'ready');
  await tap();
  await advance(1.051);await shot('02-approach');
  await press();
  await advance(1.33);await shot('03-release');
  const target=await run(()=>window.__tg.activities.model.state.delivery.contactTime);
  await advance(-.379);await shot('04-pitch');
  await advance(-.179);await shot('05-green');
  await release();
  await advance(target);
  assert.equal((await shot('06-contact')).score,6);
  await advance(target+.212);await shot('07-drive');
  await advance(target+1.42);await shot('08-chase');
  await advance(target+3.54);await shot('09-boundary');
  await run(()=>{
    const a=window.__tg,g=a.activities;
    for(let j=0;j<700&&g.model.state.mode==='outfield';j++)g.drive(.03,0,false);
    a.tick(.03);
    a.setThird(false);a.tick(.03);a.tick(.03);
  });
  await shot('10-eyes');
  await tap();await advance(.921);await press();await advance(1.493);
  await shot('11-eyes-delivery');
  const next=await run(()=>window.__tg.activities.model.state.delivery.contactTime);
  await advance(-.179);await shot('12-eyes-aim');
  await release();await advance(next);
  assert.equal((await shot('13-eyes-hit')).score,12);
  await advance(next+.182);await shot('14-eyes-lift');
  await run(()=>{
    const a=window.__tg,g=a.activities;
    for(let j=0;j<700&&g.model.state.mode==='outfield';j++)g.drive(.03,0,false);
    a.setThird(true);a.tick(.03);a.tick(.03);
  });
  await tap();
  const left=await run(()=>window.__tg.activities.model.state.delivery.contactTime);
  await advance(left+.331);
  const q=await shot('15-bowled');
  assert.match(q.detail,/Bowled/);
  const over=await run(()=>{
    const a=window.__tg,g=a.activities,m=g.model,s=m.state;
    const before=a.scene.getObjectByName('Cricket bail 1').position.clone();
    for(let i=0;i<5000&&!s.completed;i++){
      if(s.mode==='review')g.press();
      if(s.mode==='bowling'&&!s.held)g.press();
      if(s.mode==='delivery'&&s.power>=s.target)g.release();
      g.drive(.032,0,false);
    }
    a.tick(.02);a.tick(.02);
    const after=a.scene.getObjectByName('Cricket bail 1').position;
    return {shift:before.distanceTo(after),score:s.score,n:s.results.length};
  });
  console.log('Score and bails',over);
  assert(over.shift>.18&&over.n===6&&over.score<=30&&over.score>=24);
  assert.equal((await shot('16-score')).phase,'result');
  await tap();await tick(.03);
  assert.equal((await shot('17-rematch')).score,0);
  for(const [hold,kind] of [[.12,'catch'],[.08,'pickup']]){
    const defended=await page.evaluate(({hold,kind})=>{
      const a=window.__tg,g=a.activities;
      if(kind==='pickup')g.retry();
      const m=g.model,s=m.state;
      m.advance(.01,0,-.6/1.274);
      g.press();g.drive(s.delivery.contactTime-m.downswing-hold,0,false);
      g.press();g.drive(hold,0,false);g.release();g.drive(m.downswing,0,false);
      const event=s.shot.fielded;
      if(!event)return {reason:'No fielding contact',aim:s.aim,wet:a.field.uniforms.uWet.value};
      for(let j=0;j<40;j++)g.drive(event.time/40,0,false);
      a.tick(.00001);a.tick(.00001);
      return {kind:event.kind,runs:s.score,phase:m.pose().fielders[event.i].phase};
    },{hold,kind});
    console.log('Field test',defended);
    assert.equal(defended.kind,kind);
    assert.equal(defended.runs,0);
    assert(Math.abs(defended.phase-.5)<.003);
    await shot('17-'+kind);
  }
  const end=await run(()=>{
    const a=window.__tg;
    a.ui.stopGame();a.tick(.04);a.tick(.04);
    return {pose:a.social.getState().workout?.kind,remaining:a.scene.getObjectByName('Delivery trace')?.name,
      prompt:a.ui.actionPrompt()?.id};
  });
  assert.deepEqual(end,{pose:undefined,remaining:undefined,prompt:'cricket'});
  await shot('18-return');
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

