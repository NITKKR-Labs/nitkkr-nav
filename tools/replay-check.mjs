import {strict as assert} from 'node:assert';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import {COURTS} from '../src/campus/architecture/sports-layout.js';
const mobile=!!process.env.MOBILE,dir=process.env.SHOTS;
const width=mobile?390:1440,height=mobile?844:850;
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({width,height,mobile,query:'step&hud&nopad&dpr=1&quality='+(mobile?'low':'high')});
const run=(fn,arg)=>page.evaluate(fn,arg);
const tick=(n=2)=>run(n=>{for(let i=0;i<n;i++)window.__tg.tick(1/30)},n);
const tap=selector=>{
  const element=page.locator(selector+':visible').first();
  return mobile?element.tap({timeout:5000}):element.click({timeout:5000});
};
const action=k=>tap('[data-act="review/'+k+'"]');
async function shot(tag){
  await tick();
  const result=await run(pitch=>{
    const a=window.__tg,r=a.activities.football.replay;
    const overlap=[],bounds=[];
    const group=r?.active?'#match-replay button,#film-bar':'#challenge button';
    for(const el of document.querySelectorAll(group)){
      const b=el.getBoundingClientRect();
      if(!b.height||!b.width)continue;
      const id=el.dataset.act||el.id;
      if(b.left<-.5||b.right>innerWidth+.5||b.top<0||b.bottom>innerHeight+.5)overlap.push('outside '+id);
      for(const [name,u] of bounds)if(b.left<u.right-2&&b.right>u.left+2&&b.bottom>u.top+2&&b.top<u.bottom-2)overlap.push([id,name]);
      const target=document.elementFromPoint(b.x+b.width*.5,b.y+b.height*.5);
      if(target!==el&&!el.contains(target))overlap.push(id+' hidden behind '+target?.id);
      bounds.push([id,b]);
    }
    const {phase,score,display}=a.activities.getState();
    const t=document.getElementById('tactics');
    let trail=false;
    if(r?.active&&!t.hidden&&t.width*t.height>0){
      const b=a.activities.football.replayState.ball,theta=pitch.yaw*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
      const pt=new a.THREE.Vector3(pitch.x+c*b.x-s*b.z,pitch.surfaceY+b.y,pitch.z+s*b.x+c*b.z).project(a.camera);
      const px=Math.floor((1+pt.x)*t.width/2),py=Math.floor((1-pt.y)*t.height/2);
      const [cr,cg,cb,ca]=t.getContext('2d').getImageData(px,py,1,1).data;
      // Require the opaque centre of the ice-white ball marker (#f6faff),
      // not the pure white trail or the outline of a player behind it.
      trail=cr===246&&cg===250&&cb===255&&ca===255;
      if(!trail)overlap.push(['ball annotation offset',px,py,cr,cg,cb,ca]);
    }
    return {active:r?.active,playing:r?.playing,angle:r?.camera,chapter:r?.chapter,speed:r?.speed,clock:r?.time,trail,score,display,
      overlap,phase,players:a.activities.football.stats().players,match:a.activities.model?.state.time,x:a.player.x,z:a.player.z,buttons:bounds.length};
  },COURTS.football);
  if(dir)await page.screenshot({path:dir+'/'+tag+'.jpg',type:'jpeg',quality:93});
  console.log(tag,result.angle,result.clock,result.buttons,result.overlap);
  assert.deepEqual(result.overlap,[],tag);
  return result;
}
try{
  const match=await run(async()=>{
    const a=window.__tg;
    await a.field.materialsReady;
    a.ui.travel('football-ground');a.social.setCrowd(true);a.social.setStudent(true);
    a.climate.calendar('2026-05-06');a.climate.weather('clear');a.climate.hour(18.45);
    a.setThird(false);a.ui.play('fours');
    for(let i=0;i<2750&&a.activities.getState().phase!=='result';i++)a.activities.drive(1/30,0,false);
    const r=a.activities.football.replay;
    return {frames:r?.frames,best:r?.moment,chapters:r?.chapters.length,active:r?.active};
  });
  console.log(match);
  assert.ok(match.frames>=2650&&match.chapters>2&&!match.active);
  await page.waitForTimeout(380);
  const fin=await shot('01-final');
  assert.equal(fin.phase,'result');
  await action('open');
  const moving=await shot('02-broadcast');
  assert.ok(moving.active&&moving.playing);
  assert.equal(moving.players,8);
  assert.equal(moving.speed,.5);
  if(mobile)await action('play');else await page.keyboard.press('Space');
  const paused=await shot('03-pause');
  assert.equal(paused.playing,false);
  assert.equal(paused.clock,moving.clock);
  await action('next');
  const next=await shot('04-next');
  assert.notEqual(next.chapter,moving.chapter);
  await action('previous');await action('speed');
  const prior=await shot('05-previous');
  assert.equal(prior.chapter,moving.chapter);
  assert.equal(prior.speed,1);
  await run(()=>{
    const r=window.__tg.activities.football.replay;
    r.seek(r.moment.time-.23);
  });
  await shot('06-finish');
  if(mobile)await action('angle');else await page.keyboard.press('v');
  const net=await shot('07-goal');
  assert.equal(net.angle,'Goal line');
  await action('angle');
  const tactical=await shot('08-board');
  assert.equal(tactical.angle,'Tactics');
  assert.equal(tactical.trail,true);
  if(!mobile){
    await page.keyboard.press('ArrowRight');await tick();
    const advanced=await run(()=>window.__tg.activities.football.replay.time);
    assert.ok(Math.abs(advanced-tactical.clock-1/30)<.00001);
    await page.keyboard.press('ArrowLeft');await tick();
  }
  const bar=page.locator('#film-bar');
  const rect=await bar.boundingBox();
  if(mobile)await page.touchscreen.tap(rect.x+.36*rect.width,rect.y+.52*rect.height);
  else await page.mouse.click(rect.x+.36*rect.width,rect.y+.52*rect.height);
  const sought=await shot('09-seek');
  assert.ok(sought.clock>30&&sought.clock<36&&!sought.playing);
  for(const [w,h] of mobile?[[320,568],[568,320],[844,390]]:[[1152,648],[980,684]]){
    await page.setViewportSize({width:w,height:h});
    await shot('10-'+w);
  }
  if(mobile)await action('close');else await page.keyboard.press('Escape');
  const back=await shot('11-back');
  assert.equal(back.active,false);
  for(const k of ['phase','match','x','z','score','display'])assert.equal(back[k],fin[k]);
  if(mobile)await action('open');else await page.keyboard.press('q');
  await tick();
  await action('close');await tick();
  if(mobile)await tap('#game-action');else await page.keyboard.press('e');
  await tick();
  assert.equal(await run(()=>window.__tg.activities.football.replay.ready),false);
  await run(()=>window.__tg.ui.stopGame());
  await tick();
  assert.equal(await run(()=>window.__tg.activities.football.replay),null);
  await checkContext(page);
  if(errors.length)throw Error(errors.join(', '));
  console.log('Replay controls, sticks, framing, timeline and final result passed');
}finally{await browser.close()}
