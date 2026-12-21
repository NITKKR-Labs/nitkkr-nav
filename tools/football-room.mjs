// Exercise two real WebGL pages, the opt-in UI and the production room
// protocol. Keep regular lightweight input ticks separate from our few
// deterministic renders so inactive tabs can't freeze the round.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import {createCampusServer} from '../server/index.mjs';

const dir=process.env.SHOTS;
if(dir)mkdirSync(dir,{recursive:true});
const server=process.env.CAMPUS_URL?null:createCampusServer(process.env.ROOT);
if(server)await new Promise(resolve=>server.server.listen(0,'127.0.0.1',resolve));
const url=server?'http://127.0.0.1:'+server.server.address().port+'/':new URL('/',process.env.CAMPUS_URL).href;
const query='step&hud&nopad&dpr=1&quality=low';
let app;
try{
  app=await start({url,query,width:1004,height:584});
  const {page:host,browser,errors}=app;
  const guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  guest.on('pageerror',e=>errors.push(e.message));
  guest.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240));});
  await guest.goto(url+'?'+query);
  await guest.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:120000});
  const both=fn=>Promise.all([host,guest].map((p,i)=>fn(p,i)));
  const click=(p,act)=>p.locator('[data-act="'+act+'"]:visible').first().click({timeout:4500});
  const snap=async (p,name)=>{
    const data=await p.evaluate(()=>{
      const a=window.__tg;
      a.tick(.026);a.tick(.024);
      const s=a.activities.model?.state;
      const stats=a.activities.football.stats(),net=a.social.pitch.sample();
      return {id:a.activities.getState().id,phase:s?.phase,seconds:s?.time,score:s?.score,
        me:stats.me,peers:a.social.getState().peers.length,shared:stats.shared,players:stats.players,
        count:net?.slots.filter(Boolean).length,ball:s?.ball,game:net?.game,slots:net?.slots};
    });
    await checkContext(p,name);
    if(dir)await p.screenshot({type:'jpeg',quality:91,path:dir+'/'+name+'.jpg'});
    console.log(name,data.id,data.phase,data.seconds,data.me,data.count,data.score);
    return data;
  };
  await both(async(p,i)=>{
    await p.evaluate(i=>{
      const a=window.__tg;
      a.ui.travel('football-ground');a.climate.calendar('2026-05-07');a.climate.hour(18.16);
      if(i)a.social.setLook({body:1,hair:8,skin:3,shirt:2,pack:false,pants:2,bottom:2,glasses:false});
      a.setThird(true);a.tick(.033);a.ui.open('social');
    },i);
  });
  const join=async(p,name,code='')=>{
    await p.locator('#alias').fill(name);
    if(code)await p.locator('#code').fill(code);
    await p.locator('#join-now').click();
    await p.waitForFunction(()=>window.__tg.social.getState().status==='online');
    return p.evaluate(()=>window.__tg.social.getState().room);
  };
  const room=await join(host,'Sam');
  assert.equal(await join(guest,'Malini',room),room);
  await host.waitForFunction(()=>window.__tg.social.getState().peers.length===1);
  await snap(host,'01-lobby');
  const drive=async p=>p.evaluate(()=>{
    const a=window.__tg;
    window.pump=setInterval(()=>{
      if(a.activities.getState().id!=='room-football')return;
      a.activities.drive(.033,0,false);
    },33);
  });
  await click(host,'game/room-football');
  await drive(host);
  await host.waitForFunction(()=>window.__tg.social.pitch.me>=0);
  await guest.waitForFunction(()=>window.__tg.social.pitch.status==='spectating');
  await guest.evaluate(()=>{
    const a=window.__tg;if(a.ui.panel!=='social')a.ui.open('social');
    for(let i=0;i<8;i++)a.tick(.05);
  });
  assert.equal(await guest.evaluate(()=>document.getElementById('note').textContent.startsWith('Joined room ')),false);
  // Observe exactly what the label textures draw in this test browser.
  // Capture once per card, even when the renderer caches it for later frames.
  await both(p=>p.evaluate(()=>{
    const draw=CanvasRenderingContext2D.prototype.fillText;
    window.kitTexts=new Map();
    CanvasRenderingContext2D.prototype.fillText=function(value,...args){
      if(this.canvas.height===76)window.kitTexts.set(this.canvas,value);
      return draw.call(this,value,...args);
    };
  }));
  const watch=guest.locator('#pitch-card [data-act="game/touchline"]');
  await watch.scrollIntoViewIfNeeded({timeout:4000});
  await snap(guest,'01-live');
  assert.equal(await guest.locator('#match-capacity').innerText(),'1 / 8 playing');
  assert.match(await guest.locator('#match-clock').innerText(),/^\d:\d{2}$/);
  await watch.tap({timeout:4500});
  assert.equal(await guest.evaluate(()=>window.__tg.ui.panel),'');
  const visitor=await snap(guest,'02-watch');
  assert.equal(visitor.shared,true);assert.equal(visitor.players,8);
  // The guest finishes a separate coaching session while watching the
  // host's match. The result should lead into that very same game.
  await guest.evaluate(()=>{
    const a=window.__tg;
    a.ui.play('first-touch');
    const lesson=a.activities.model.state;
    a.activities.press();
    for(let i=0;i<2400&&lesson.phase!=='done';i++){
      if(lesson.phase==='weight')a.activities.press();
      if(lesson.phase==='charge'&&lesson.power>=lesson.target-.012)a.activities.release();
      a.activities.drive(1/30,0,false);
    }
    if(lesson.phase!=='done')throw Error('Guest did not finish the drill');
  });
  await snap(guest,'02-ready');
  const next=guest.locator('#next-match');
  assert.equal(await next.textContent(),'Join room 4v4');
  assert.equal(await next.getAttribute('data-act'),'game/room-football');
  await next.tap({timeout:4000});await drive(guest);
  await guest.waitForFunction(()=>window.__tg.social.pitch.me>=0);
  await both(async p=>p.waitForFunction(()=>window.__tg.activities.model?.state?.time>=2));
  const [a,b]=await both((p,i)=>snap(p,i?'04-guest':'03-host'));
  assert.equal(a.id,'room-football');assert.equal(b.id,'room-football');
  assert.equal(a.me,1);assert.equal(b.me,5);
  assert.equal(a.game,b.game);assert.equal(a.count,2);assert.equal(b.count,2);
  assert.deepEqual(a.slots,b.slots);
  await both(async(p,i)=>{
    const markers=await p.evaluate(()=>{
      const out=[];
      window.__tg.social.group.traverse(node=>{
        if(node.name!=='Friend label'||!node.visible)return;
        const card=node.material.uniforms.tCard.value.image;
        out.push(window.kitTexts.get(card));
      });
      return out;
    });
    assert.deepEqual(markers,[i?'#9':'#5']);
  });
  // A restart request during a live game must not vacate the assigned slot.
  await both(async p=>{
    assert.equal(await p.locator('#game-restart').isVisible(),false);
    await p.evaluate(()=>{window.currentMatch=window.__tg.activities.model;});
    await p.keyboard.press('r');
    assert.equal(await p.evaluate(()=>{
      const a=window.__tg.activities;
      window.__tg.ui.play('room-football');
      return a.retry()===false&&a.model===window.currentMatch;
    }),true);
  });
  await host.keyboard.down('d');await host.keyboard.press('e');
  await guest.locator('#game-action').tap({timeout:4000});
  await guest.waitForTimeout(530);await host.keyboard.up('d');
  await both(async p=>p.waitForFunction(()=>window.__tg.activities.model.state.time>=6.5));
  const latest=await both((p,i)=>snap(p,i?'06-guest':'05-host'));
  assert(latest.every(d=>d.count===2&&d.seconds>=6.5&&Number.isFinite(d.ball.x+d.ball.z)));
  await guest.evaluate(()=>{clearInterval(window.pump);window.__tg.ui.stopGame();});
  await host.waitForFunction(()=>window.__tg.social.pitch.sample()?.slots.filter(Boolean).length===1);
  assert.equal((await snap(host,'07-substitute')).count,1);
  if(process.env.FULLTIME){
    // Join the same game again, late. At full-time the two clients agree
    // on the result but can rewind independently while a rematch starts.
    await guest.evaluate(()=>window.__tg.ui.play('room-football'));
    await drive(guest);
    await guest.waitForFunction(()=>window.__tg.social.pitch.me>=0);
    const joined=await snap(guest,'08-return-to-pitch');
    assert.equal(joined.game,a.game);
    assert.equal(joined.count,2);
    await both(p=>p.waitForFunction(()=>window.__tg.activities.getState().phase==='result',null,{timeout:125000}));
    const results=await both(async(p,i)=>{
      await p.evaluate(()=>clearInterval(window.pump));
      await snap(p,i?'10-guest-result':'09-host-result');
      const recorded=await p.evaluate(()=>{
        const a=window.__tg,r=a.activities.football.replay;
        return {time:r.last,first:r.first,frames:r.frames,me:a.activities.football.stats().me,
          score:r.sample(r.last).score,live:a.activities.model.state.score,ready:r.ready};
      });
      assert.equal(recorded.ready,true);
      assert.equal(recorded.time,90);
      assert.deepEqual(recorded.score,recorded.live);
      return recorded;
    });
    assert.deepEqual(results[0].score,results[1].score);
    assert.ok(results[0].first<results[1].first);
    assert.ok(results[0].frames>1200&&results[1].frames>900);
    console.log('Full-time recordings',results);
    await guest.locator('#replay-entry').tap();
    await guest.evaluate(()=>{
      const a=window.__tg,r=a.activities.football.replay;
      r.seek(r.moment.time);
    });
    await snap(guest,'11-guest-replay');
    await guest.locator('#film-angle').tap();
    await host.keyboard.press('e');
    await drive(host);
    // A seat assignment arrives immediately. The first ball snapshot can
    // follow it by one server tick, so wait for a playable frame as well.
    await host.waitForFunction(()=>window.__tg.social.pitch.status==='playing'&&window.__tg.activities.model?.state?.time>0);
    const rematch=await snap(host,'12-host-rematch');
    assert.ok(Number.isInteger(rematch.game)&&rematch.game!==a.game);
    assert.equal(rematch.me,1);
    const old=await snap(guest,'13-guest-defending');
    assert.deepEqual(old.score,results[0].score);
    assert.equal(old.game,a.game);
    assert.equal(await guest.evaluate(()=>window.__tg.activities.football.replay.active),true);
    await guest.locator('[data-act="review/close"]').tap();
    await guest.locator('#game-action').tap();
    await drive(guest);
    await guest.waitForFunction(()=>window.__tg.social.pitch.status==='playing'&&window.__tg.activities.model?.state?.time>0);
    const live=await snap(guest,'14-both-rematch');
    assert.equal(live.game,rematch.game);
    assert.equal(live.count,2);
    await guest.evaluate(()=>{clearInterval(window.pump);window.__tg.ui.stopGame();});
  }
  await host.evaluate(()=>{clearInterval(window.pump);window.__tg.ui.stopGame();window.__tg.social.leave();});
  await guest.waitForFunction(()=>window.__tg.social.getState().peers.length===0);
  await guest.evaluate(()=>window.__tg.social.leave());
  assert.equal((await snap(guest,'08-return')).shared,false);
  assert.deepEqual(errors,[]);
}finally{
  await app?.browser?.close();
  server?.server.closeAllConnections();
  server?.close();
}
