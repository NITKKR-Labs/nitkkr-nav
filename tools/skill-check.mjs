// URL=http://127.0.0.1:5189/ [MOBILE=1] [SHOTS=/tmp/skills] node tools/skill-check.mjs
// Only player input and the fixed-step clock drive the simulations here.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {start} from './browser.mjs';

const mobile=process.env.MOBILE==='1',shots=process.env.SHOTS;
if(shots)await mkdir(shots,{recursive:true});
const {page,browser,errors}=await start({
  width:mobile?375:1280,height:mobile?812:720,mobile,
  query:'step&hud&skip=1&dpr=1&view=third&date=2026-06-10&hour=17.6&weather=clear&quality='+(mobile?'low':'medium')
});
const capture=async name=>{
  const info=await page.evaluate(()=>{
    const a=window.__tg,s=a.response,game=a.activities.getState();
    const rect=key=>document.querySelector(key).getBoundingClientRect();
    const visible=['.points','#bank','#game-action','#open-map','#burger','#pitch-radar','#view-switch','#stick']
      .filter(key=>rect(key).width);
    const issues=[];
    const title=document.querySelector('#skill').innerText;
    const streamers=a.scene.getObjectByName('Streamers')?.count||0;
    for(const [i,key] of visible.entries()){
      const r=rect(key);
      if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)issues.push(key+' out of view');
      for(const next of visible.slice(i+1)){
        if(document.querySelector(key).contains(document.querySelector(next)))continue;
        const b=rect(next);
        if(Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>2&&Math.min(r.right,b.right)-Math.max(r.left,b.left)>2)
          issues.push(key+' overlaps '+next);
      }
    }
    return {title,streamers,score:game.score,time:game.time,combo:s.chain,pending:s.skill.pending,total:s.skill.total,
      stopped:s.impact.count,shake:s.lens.impulse,particles:s.fx.stats.live,
      shown:!!rect('#skill').width,bank:!!rect('#bank').width,issues,gl:a.renderer.getContext().getError()};
  });
  if(shots)await page.screenshot({path:join(shots,(mobile?'touch-':'desktop-')+name+'.jpg'),quality:92});
  assert.equal(info.gl,0,name);
  assert.deepEqual(info.issues,[],name+' control layout');
  return info;
};
try{
  await page.evaluate(mobile=>{
    const a=window.__tg;
    const tick=(frames=1,dt=.05)=>{for(let i=0;i<frames;i++)a.tick(dt);};
    const game=()=>a.activities.getState(),model=()=>a.activities.model.state;
    const until=predicate=>{
      for(let i=0;i<400;i++){
        if(predicate())return;
        tick();
      }
      throw Error('Timed out in '+game().id+' '+game().phase+' waiting for '+predicate);
    };
    function play(id){a.ui.play(id);tick(3);}
    function charge(){
      const seconds=game().target*1.21;
      const frames=Math.ceil(seconds/.05);
      tick(frames,seconds/frames);
    }
    function shoot(){
      if(!a.activities.press())throw Error('Could not charge');
      charge();
      if(!a.activities.release())throw Error('Could not release');
    }
    window.route={a,tick,game,model,until,play,shoot,charge};
    const sound=a.ui.sound,contact=sound.contact;
    window.route.cues=[];
    sound.contact=(event,...args)=>{
      window.route.cues.push(event.kind);
      return contact(event,...args);
    };
    if(!sound.enabled)sound.toggle();
    a.ui.prefer('reduced',mobile);
    tick(3);
  },mobile);
  assert.equal((await capture('idle')).shown,false);
  await page.evaluate(()=>window.route.play('basketball'));
  // Native hold and release on the first shot, including the touch target.
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const {x,y,width,height}=await page.locator('#game-action').boundingBox();
    const point={x:x+width/2,y:y+height/2};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await page.evaluate(()=>window.route.charge());
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();
  }else{
    await page.keyboard.down('Space');
    await page.evaluate(()=>window.route.charge());
    await page.keyboard.up('Space');
  }
  await page.evaluate(()=>{
    const {until,tick,game}=window.route;
    until(()=>game().score>0);tick(1,1/60);
  });
  const first=await capture('hoop');
  assert.equal(first.combo,1);
  assert.deepEqual(await page.evaluate(()=>window.route.cues.slice(0,2)),['hit','net']);
  assert.ok(first.shown&&first.bank&&first.pending>0);
  if(mobile)assert.equal(first.stopped+first.shake+first.particles,0);
  else assert.ok(first.stopped>0&&first.shake>0&&first.particles>0);
  const paused=await page.evaluate(()=>{
    const {a,tick,game}=window.route;
    a.ui.open('settings');tick(12);
    const time=game().time;
    a.ui.close();tick(2);return time;
  });
  assert.equal(paused,first.time);
  await page.evaluate(()=>{
    const {until,game,shoot,tick}=window.route;
    const score=game().score;
    until(()=>game().attempt===2);tick(2);shoot();
    until(()=>game().score>score);tick();
  });
  const second=await capture('double');
  assert.equal(second.combo,2);
  assert.match(second.title,/×2/);
  assert.ok(second.title.includes('Bank '+second.pending));
  assert.ok(second.pending>first.pending*2&&second.bank);
  if(mobile)await page.locator('#bank').tap();
  else await page.keyboard.press('b');
  await page.evaluate(()=>window.route.tick());
  const banked=await capture('bank');
  assert.equal(banked.pending+banked.combo,0);
  assert.equal(banked.total,second.pending);
  assert.equal(banked.score,second.score);
  assert.equal(banked.bank,false);
  const secured=await page.evaluate(()=>{
    const {a,tick,until,game,shoot}=window.route;
    for(let i=3;i<=5;i++){
      until(()=>game().attempt===i);tick(2);shoot();
    }
    until(()=>a.response.skill.combo===3);
    const total=a.response.skill.total+a.response.skill.pending;
    until(()=>game().phase==='result');tick(4);return total;
  });
  const end=await capture('round');
  assert.equal(end.total,secured);
  assert.equal(end.pending,0);
  assert.equal(end.score,12);
  if(mobile)assert.equal(end.streamers,0);
  assert.equal(await page.evaluate(()=>{
    const {a,tick}=window.route;
    tick(25);
    return a.scene.getObjectByName('Streamers').count;
  }),0,'Final confetti should settle while the result card is visible');
  assert.equal(end.bank,false);
  assert.match(end.title,/New best/);
  if(mobile)await page.locator('#game-action').tap();
  else await page.keyboard.press('r');
  await page.evaluate(()=>window.route.tick(2));
  const retry=await capture('retry');
  assert.equal(retry.total+retry.combo+retry.pending+retry.score,0);
  assert.equal(retry.shown,false);
  await page.evaluate(()=>{
    const {a,play,shoot,tick}=window.route;
    a.ui.prefer('reduced',!a.reduced());
    play('football');a.player.yaw-=Math.atan2(2.24,11);shoot();tick(1,1/60);
  });
  const kick=await capture('penalty');
  if(!mobile)assert.ok(kick.stopped===retry.stopped&&kick.shake===0&&kick.particles===0);
  else assert.ok(kick.stopped>retry.stopped&&kick.particles>0&&kick.shake>0);
  await page.evaluate(()=>window.route.tick(22));
  const goal=await capture('goal');
  assert.equal(goal.combo,1);assert.equal(goal.score,1);
  if(!mobile)assert.equal(goal.streamers,0);
  await page.evaluate(()=>{
    const {a,play,tick,until,game,model}=window.route;
    play('keep-ups');a.activities.press();
    until(()=>model().power>=model().target-.025);a.activities.press();until(()=>game().score===1);tick();
  });
  assert.equal((await capture('touch')).combo,1);
  await page.evaluate(()=>window.route.until(()=>window.route.game().phase==='result'));
  const drop=await capture('drop');
  assert.equal(drop.score,1);assert.equal(drop.pending+drop.total,0);
  await page.evaluate(()=>{
    const {a,play,until,model,tick}=window.route;
    play('first-touch');a.activities.press();
    until(()=>model().phase==='weight');a.activities.press();until(()=>model().power>=model().target-.02);
    a.activities.release();until(()=>model().round===1);tick(2);
  });
  const pass=await capture('pass');
  assert.equal(pass.combo,1);assert.equal(pass.score,3);
  await page.evaluate(()=>{
    const {a,play,tick,until,model}=window.route;
    play('fours');until(()=>model().owner===1&&model().phase==='play');
    a.input.touch.x=-1;tick();a.activities.press();a.activities.release();a.input.touch.x=0;
    until(()=>model().owner<0);until(()=>model().owner>=0);
  });
  const match=await capture('match');
  assert.equal(match.combo,1);assert.ok(match.bank);
  if(mobile){
    for(const [width,height] of [[320,640],[390,844],[568,320],[844,390]]){
      await page.setViewportSize({width,height});await page.evaluate(()=>window.route.tick());
      await capture('match-'+width);
    }
  }
  await page.evaluate(()=>{
    const {a,tick}=window.route;
    a.ui.dispatch('endGame');tick(3);
  });
  assert.equal((await capture('exit')).shown,false);
  await page.evaluate(()=>{
    const {a,tick}=window.route;
    a.ui.enter('sports-complex',{space:'gym'});tick(4);
  });
  await page.keyboard.press('b');
  assert.equal(await page.evaluate(()=>window.__tg.ui.panel),'building');
  await page.waitForFunction(()=>window.__tg.ui.sound.score?.decoded,null,{timeout:10000});
  assert.equal(await page.evaluate(()=>window.__tg.ui.sound.bus?.context.state),'running');
  assert.deepEqual(errors,[]);
  console.log(mobile?'Touch':'Desktop','skill checks passed',{points:second.pending,score:second.score});
}finally{await browser.close();}
