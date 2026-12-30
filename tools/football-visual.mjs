import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
const mobile=!!process.env.MOBILE,dir=process.env.SHOTS;
const width=+process.env.WIDTH||(mobile?360:1312),height=+process.env.HEIGHT||(mobile?780:746);
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({width,height,mobile,query:'step&hud&nopad&dpr=1&quality='+(mobile?'low':'high')});
const run=(fn,arg)=>page.evaluate(fn,arg);
const tick=(n=1)=>run(n=>{for(let i=0;i<n;i++)window.__tg.tick(.025);},n);
const hour=h=>run(h=>{window.__tg.climate.hour(h);window.__tg.tick(.033);},h);
async function shot(label,render=true){
  await tick(render?2:0);
  const data=await run(()=>{
    const a=window.__tg,r=a.activities,s=r.getState(),m=r.model?.state;
    const covered=[];
    if(s.id==='first-touch'&&['weight','charge'].includes(m?.phase)){
      const cue=document.getElementById('game-tip').getBoundingClientRect();
      const bar=document.getElementById('power'),green=bar.querySelector('i').getBoundingClientRect();
      const strip=bar.getBoundingClientRect();
      for(const id of ['power','game-action','game-restart']){
        const b=document.getElementById(id).getBoundingClientRect();
        if(b.width&&b.height&&b.left<cue.right&&b.right>cue.left&&b.top<cue.bottom&&b.bottom>cue.top)
          covered.push(['cue',id,Math.round(cue.left),Math.round(cue.top)]);
      }
      const min=strip.left+bar.clientLeft+(m.target-m.tolerance)*bar.clientWidth;
      const max=strip.left+bar.clientLeft+(m.target+m.tolerance)*bar.clientWidth;
      if(Math.abs(green.left-min)>1||Math.abs(green.right-max)>1)covered.push(['band',green.left,min,green.right,max]);
    }
    if(s.id==='first-touch'&&['weight','charge'].includes(m?.phase)&&!a.isThird()){
      // Test the actual displayed sphere, including its off-axis lens
      // correction. Fitting within the screen alone can miss HUD occlusion.
      const T=a.THREE,cam=a.camera,proj=cam.projectionMatrix;
      const root=a.scene.getObjectByName('First touch gates');
      const ball=root.children.find(o=>o.material?.name==='Football');
      const centre=ball.getWorldPosition(new T.Vector3()).applyMatrix4(cam.matrixWorldInverse);
      const across=new T.Vector3(-centre.y,centre.x,0).normalize();
      const f=proj.elements[9]<-.1?Math.min(.52,centre.length()/Math.max(.001,-centre.z)-1)*
        (1-T.MathUtils.smoothstep(centre.length(),2.8,6.6)):0;
      const rect=new T.Box2(),p=new T.Vector3(),pts=ball.geometry.attributes.position;
      for(let k=0;k<pts.count;k++){
        p.fromBufferAttribute(pts,k).applyMatrix4(ball.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
        p.addScaledVector(across,p.dot(across)*f).applyMatrix4(proj);
        rect.expandByPoint(new T.Vector2((p.x+1)*innerWidth*.5,(1-p.y)*innerHeight*.5));
      }
      if(rect.min.x<0||rect.max.x>innerWidth||rect.min.y<0||rect.max.y>innerHeight)covered.push('viewport');
      for(const id of ['game-tip','power','game-action']){
        const el=document.getElementById(id),b=el.getBoundingClientRect();
        if(b.width&&b.height&&b.left<rect.max.x&&b.right>rect.min.x&&b.top<rect.max.y&&b.bottom>rect.min.y)
          covered.push([id,Math.round(rect.min.x),Math.round(rect.max.x),Math.round(rect.max.y),Math.round(b.left),Math.round(b.top)]);
      }
    }
    return {covered,shadows:a.shade.local.stats.equipment,visible:r.football.stats().count,visibleToCamera:a.social.stats().football,prompt:a.ui.actionPrompt()?.id,id:s.id,phase:s.phase,score:s.score,mode:m?.phase,
      time:m?.time?.toFixed(2),owner:m?.owner,team:m?.team,action:s.action,draw:a.frame.stats.calls,
      fits:['game-action','game-tip','challenge'].every(id=>{const b=document.getElementById(id).getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1})};
  });
  await checkContext(page,label);
  console.log(label,JSON.stringify(data));
  if(dir)await page.screenshot({path:dir+'/'+label+'.jpg',type:'jpeg',quality:92});
  assert.deepEqual(data.covered,[],label+' overlapping drill controls or timing scale');
  assert.ok(data.fits,'Overflow at '+label);
  return data;
}
const button=act=>page.locator('[data-act="'+act+'"]:visible').first().click({timeout:4000});
const key=page.locator('#game-action');
const tap=()=>mobile?key.tap({timeout:4000}):page.keyboard.press('e');
let held;
async function press(){
  if(!mobile)return page.keyboard.down('e');
  const p=await key.boundingBox();assert(p,'Missing action');
  held={x:p.x+p.width/2,y:p.y+p.height/2};
  await key.dispatchEvent('pointerdown',{pointerType:'touch',pointerId:17,clientX:held.x,clientY:held.y,bubbles:true});
}
async function release(){
  if(!mobile)return page.keyboard.up('e');
  await key.dispatchEvent('pointerup',{pointerType:'touch',pointerId:17,clientX:held.x,clientY:held.y,bubbles:true});
}
async function step(seconds=0,until=''){
  await run(({seconds,until})=>{
    const a=window.__tg,g=a.activities,m=g.model.state,t=m.time+seconds;
    for(let n=0;n<4400;n++){
      if(until==='green'?m.power>=m.target-.018:until?m.phase===until:m.time>=t)break;
      if(m.phase==='done')break;
      g.drive(.025,0,false);
    }
    if(until&&until!=='green'&&m.phase!==until)throw Error('Wanted '+until+' but reached '+m.phase);
    a.tick(.01);
  },{seconds,until});
}
try{
  await run(()=>{
    const a=window.__tg;
    a.ui.travel('football-ground');a.social.setCrowd(true);a.social.setStudent(true);
    a.setThird(true);a.climate.calendar('2026-05-08');a.climate.weather('clear');a.climate.hour(17.998);
  });
  const before=await shot('01-before');
  assert.equal(before.visible,0);assert.equal(before.shadows,0);
  await hour(18);
  const evening=await shot('02-evening');
  assert.equal(evening.visible,12);
  if(mobile&&width<height){
    const layout=await run(()=>{
      const use=document.getElementById('use'),name=document.getElementById('location');
      const b=use.getBoundingClientRect(),label=use.querySelector('span');
      const clipped=el=>!el?.clientWidth||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1;
      return {location:clipped(name),action:clipped(label),tap:b.height>=44&&b.height<=48};
    });
    assert.deepEqual(layout,{location:false,action:false,tap:true},'Show the location and action inside the portrait controls');
  }
  // The recovery pack now has a small local shadow atlas. Register the
  // same two solid equipment batches on both layouts, never the net or ball.
  assert.equal(evening.shadows,2,'Only the two opaque kit batches can enter the sun pass');
  const localShadow=()=>run(()=>{
    const {shade,field,camera}=window.__tg;
    const {stats}=shade.local;
    const start=stats.count;
    const active=()=>field.uniforms.uCloseLight.value.x>0;
    const position=camera.position.clone();
    position.y=110;
    shade.local.update({position});
    const aerial=active();
    shade.local.update(camera);
    return {size:stats.size,aerial,near:active(),redraws:stats.count-start};
  });
  const reused={size:mobile?768:2048,aerial:false,near:true,redraws:0};
  assert.deepEqual(await localShadow(),reused,'Reuse the shadow map at the same camera and hour');
  await hour(19.998);
  const night=await shot('03-night');
  assert.equal(night.visible,12);assert.equal(night.shadows,2);
  // The Moon is still below the horizon in Kurukshetra at 20:00 on
  // May 8. Also exercise the cached lunar pass on a moonlit evening.
  assert.ok(await run(()=>window.__tg.climate.state().moon.y<0));
  assert.deepEqual(await localShadow(),{...reused,near:false},'No directional shadow between sunset and moonrise');
  await run(()=>window.__tg.climate.calendar('2026-05-29'));
  await tick(3);
  assert.ok(await run(()=>window.__tg.climate.state().moon.y>.3));
  assert.deepEqual(await localShadow(),reused,'Keep the moonlit equipment shadows cached');
  await run(()=>window.__tg.climate.calendar('2026-05-08'));
  await hour(20);
  const closed=await shot('04-closed');
  assert.equal(closed.visible,0);assert.equal(closed.shadows,0);
  await run(()=>{const a=window.__tg;a.climate.weather('storm');a.climate.hour(18.53);});
  const storm=await shot('05-storm');
  assert.equal(storm.visible,0);assert.equal(storm.shadows,0);
  await run(()=>{window.__tg.climate.weather('clear');window.__tg.ui.open('games')});
  await shot('06-panel');
  await button('panel/football');
  await button('game/evening');
  assert.equal((await shot('07-watch')).prompt,'first-touch');
  await tick(8);
  const board=page.locator('#sideline');
  assert.ok(await board.isVisible(),'no sideline switch');
  const swap=async()=>{if(mobile)await board.tap({timeout:3000});else await page.keyboard.press('q');await tick(8);};
  await shot('07-circle');
  await swap();
  const playing=await shot('07-scrimmage');
  assert.equal(playing.prompt,'fours');assert.equal(playing.visible,12);
  assert.match(await board.innerText(),/Blue.*Amber/);
  await swap();assert.equal((await shot('07-return')).prompt,'first-touch');
  await run(()=>window.__tg.ui.act());
  const start=await shot('08-drill');
  assert.equal(start.id,'first-touch');assert.equal(start.phase,'ready');
  await tap();await step(1.65);await shot('09-demonstration');
  await step(0,'weight');await shot('10-your-turn');
  for(let i=0;i<6;i++){
    if(i)await step(0,'weight');
    if(process.env.FIRST){
      await run(()=>window.__tg.setThird(false));
      await step(.62);await shot('first-'+(i+1));
    }
    await press();await step(0,'green');
    if(!i)await shot('11-hold',false);
    await release();await step(.265);
    if(!i)await shot('12-kick',false);
    if(i===1){await run(()=>window.__tg.setThird(false));await step(0,'trap');await shot('13-first');}
    if(i===2){await run(()=>window.__tg.setThird(true));await step(.44);await shot('14-middle');}
  }
  await step(0,'done');assert.equal((await shot('15-drill-result')).score,18);
  const next=page.locator('#next-match');
  assert.ok(await next.isVisible());
  assert.equal(await next.textContent(),'Start 4v4');
  assert.equal(await next.getAttribute('data-act'),'game/fours');
  const target=await next.boundingBox();
  assert.ok(target.x>=0&&target.x+target.width<=width);
  if(mobile){
    await next.tap();assert.equal((await shot('16-kickoff')).id,'fours');
  }else{
    await tap();assert.equal((await shot('16-retry')).phase,'ready');
    assert.ok(!await next.isVisible());
    await run(()=>window.__tg.ui.play('fours'));
  }
  await shot('17-kickoff');
  await step(1.57);await shot('18-player');
  const radar=await run(()=>{const r=window.__tg.activities.football.radar();return [r.s.owner,r.index,r.receiver];});
  assert.ok(radar[0]===radar[1]&&[0,2,3].includes(radar[2]),'Missing pass option '+radar);
  await page.keyboard.down('w');await step(.37);await tap();await step(.45);
  await page.keyboard.up('w');const moving=await shot('19-pass');
  if(moving.owner===-1&&moving.mode==='play')assert.equal(moving.action,moving.team===0?'Call for it':'Challenge');
  await step(5);await shot('20-play');
  await run(()=>window.__tg.setThird(false));await step(1.2);await shot('21-first');
  await run(()=>window.__tg.setThird(true));await hour(19.62);await step(3);await shot('22-lights');
  await step(0,'done');assert.equal((await shot('23-final')).phase,'result');
  await tap();assert.equal((await shot('24-again')).id,'fours');
  await button('endGame');assert.equal((await shot('25-exit')).id,null);
  await run(()=>{window.__tg.ui.travel('h4');});
  const hidden=await shot('26-away');assert.equal(hidden.visible,0);
  assert.equal(hidden.shadows,0,'Leaving the pitch removes the equipment from the local shadow map');
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
