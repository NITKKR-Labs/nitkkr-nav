// Built campus, real Chromium touch contacts and deterministic game steps.
// npm run build && node tools/football-touch.mjs
// Supply ROOT for a different build directory and SHOTS for optional stills.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createCampusServer} from '../server/index.mjs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import {FOURS} from '../src/activities/fours.js';

const dir=process.env.SHOTS;
if(dir)mkdirSync(dir,{recursive:true});
const server=createCampusServer(process.env.ROOT);
await new Promise(resolve=>server.server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.server.address().port+'/';
let app;
try{
  app=await start({url,mobile:true,width:360,height:780,query:'step&hud&nopad&dpr=1&quality=low'});
  const {page,errors}=app;
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const centre=async(selector,id)=>{
    const b=await page.locator(selector).boundingBox();
    assert.ok(b?.width>0&&b.height>0,selector+' must be visible');
    return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2),radiusX:6,radiusY:6,force:1,id};
  };
  const shot=async tag=>{
    await checkContext(page,tag);
    if(dir)await page.screenshot({path:dir+'/'+tag+'.jpg',type:'jpeg',quality:92});
  };
  // Observe trusted browser events without calling the controls or writing
  // directly to the touch state. The stick may target its inner knob.
  await page.evaluate(()=>{
    const a=window.__tg;
    a.climate.calendar('2026-05-08');
    a.climate.weather('clear');
    a.climate.hour(18.25);
    window.touchLog=[];
    window.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'&&e.isTrusted&&e.target.id==='game-action')
        window.lastActionMove={id:e.pointerId,x:e.clientX,y:e.clientY};
    },true);
    for(const type of ['pointerdown','pointerup','pointercancel']){
      window.addEventListener(type,e=>{
        if(e.pointerType==='touch')window.touchLog.push({
          type,id:e.pointerId,trusted:e.isTrusted,
          target:e.target.closest('#stick,#game-action')?.id||e.target.id,
        });
      },true);
    }
  });
  const run=async seconds=>page.evaluate(seconds=>{
    const a=window.__tg,g=a.activities;
    const frames=Math.max(1,Math.round(seconds*120));
    for(let i=0;i<frames-1;i++)g.drive(1/120,0,false);
    a.tick(1/120);
    const s=g.getState(),m=g.model.state,p=m.players[1];
    return {x:p.x,z:p.z,speed:p.speed,owner:m.owner,time:m.time,charge:s.charge,action:s.action,
      team:m.team,touch:{...a.input.touch},stick:document.getElementById('stick').classList.contains('engaged'),
      events:window.touchLog,fill:getComputedStyle(document.getElementById('game-action')).backgroundImage};
  },seconds);
  for(const [width,height] of [[360,780],[780,360],[320,568],[568,320]]){
    await page.setViewportSize({width,height});
    for(const third of [true,false])for(const shoot of [false,true]){
      const label=(third?'third-':'first-')+width+'x'+height+'-'+(shoot?'shot':'pass');
      await page.evaluate(third=>{
        window.touchLog=[];
        window.lastActionMove=null;
        const a=window.__tg;
        a.setThird(third);
        a.ui.play('fours');
        a.tick(.025);
      },third);
      const initial=await run(1.55);
      assert.equal(initial.owner,1);
      const pad=await centre('#stick',1);
      await touch('touchStart',pad);
      await touch('touchMove',{...pad,y:pad.y-19});
      const forward={...pad,y:pad.y-51};
      await touch('touchMove',forward);
      // Chromium coalesces pointer motion until the next animation frame.
      await page.waitForFunction(()=>window.__tg.input.touch.y>.95,null,{timeout:3000});
      const moving=await run(.35);
      assert.ok(moving.stick&&moving.touch.y>.95&&moving.z<initial.z-.25,label+' drag '+JSON.stringify(moving));
      assert.equal(moving.owner,1);
      const use=await centre('#game-action',2);
      await touch('touchStart',forward,use);
      const held=await run(shoot?.37:.075);
      assert.equal(held.events.length,2,label+' expected two fingers');
      assert.deepEqual(held.events.map(e=>e.target),['stick','game-action']);
      assert.notEqual(held.events[0].id,held.events[1].id);
      assert.ok(held.events.every(e=>e.type==='pointerdown'&&e.trusted));
      assert.ok(held.stick&&held.touch.y>.95&&held.z<moving.z);
      assert.ok(shoot?held.charge===1:held.charge>0&&held.charge<1,label+' wrong charge '+held.charge);
      assert.notEqual(held.fill,initial.fill,label+' visible charge meter did not change');
      await shot(label+'-down');
      // Measure the two actual arrow strokes. The runner can be behind
      // the camera, where a goal arrow would give the opposite instruction.
      const cue=await page.evaluate(field=>{
        const a=window.__tg,{s,index,receiver,shot,facing}=a.activities.football.radar();
        const lane=a.scene.getObjectByName('Portable goals and touchline markers').getObjectByName('Passing lane');
        if(!lane?.visible||lane.count!==2)return null;
        const target=shot===null?s.players[receiver]:{
          x:field.x,z:s.players[index].team?field.maxZ:field.minZ,
        };
        if(!target)return null;
        const m=lane.instanceMatrix.array,c=new a.THREE.Color();
        const x=(m[12]+m[28])/2-s.ball.x,z=(m[14]+m[30])/2-s.ball.z;
        const dx=target.x-s.ball.x,dz=target.z-s.ball.z;
        lane.getColorAt(0,c);
        return {colour:c.getHex(),heading:Number.isFinite(facing),
          alignment:(dx*x+dz*z)/(Math.hypot(x,z)*Math.hypot(dx,dz))};
      },FOURS);
      assert.ok(cue&&cue.alignment>.999,label+' arrow points off target '+JSON.stringify(cue));
      assert.equal(cue.colour,shoot?0x34f4d0:0xffc356,label+' incorrect possession cue');
      assert.equal(cue.heading,!third,label+' facing tick belongs in first person');
      // For shots, a thumb that slides off the button must retain capture.
      // Chromium's explicit contact ID ends only that finger. An empty
      // touchEnd below releases the last finger and centres the stick.
      const lift=shoot?{...use,y:use.y-76}:use;
      if(shoot){
        await touch('touchMove',forward,lift);
        await page.waitForFunction(({id,y})=>window.lastActionMove?.id===id&&
          Math.abs(window.lastActionMove.y-y)<2,{id:held.events[1].id,y:lift.y},{timeout:3000});
      }
      await touch('touchEnd',lift);
      const released=await run(.025);
      assert.equal(released.events[2]?.type,'pointerup',label+' release '+JSON.stringify(released.events));
      assert.equal(released.events[2].id,held.events[1].id);
      assert.ok(released.events[2].trusted&&released.stick&&released.touch.y>.95);
      assert.equal(released.charge,0);
      assert.equal(released.fill,initial.fill,label+' meter stayed charged');
      const ball=await page.evaluate(()=>{
        const a=window.__tg,g=a.activities,m=g.model.state;
        for(let i=0;i<90&&m.owner===1;i++)g.drive(1/120,0,false);
        a.tick(1/120);
        return {owner:m.owner,team:m.team,speed:Math.hypot(m.ball.vx,m.ball.vz),
          vy:m.ball.vy,action:g.getState().action,stick:a.input.touch.y};
      });
      assert.equal(ball.owner,-1,label+' ball must leave the foot');
      assert.equal(ball.team,0);
      assert.ok(ball.stick>.95);
      assert.notEqual(ball.action,'Challenge');
      assert.ok(shoot?ball.speed>16.5&&ball.vy>0:ball.speed>5&&ball.speed<16.5,label+' wrong kick '+JSON.stringify(ball));
      await shot(label+'-flight');
      await touch('touchEnd');
      const done=await run(.05);
      assert.deepEqual(done.events.map(e=>e.type),['pointerdown','pointerdown','pointerup','pointerup']);
      assert.equal(done.events[3].id,held.events[0].id);
      assert.ok(done.events[3].trusted&&!done.stick);
      assert.equal(Math.hypot(done.touch.x,done.touch.y),0);
      assert.equal(done.charge,0);
      console.log(label,JSON.stringify({distance:initial.z-held.z,charge:held.charge,ball}));
    }
  }
  assert.deepEqual(errors,[]);
}finally{
  await app?.browser.close();
  await new Promise(resolve=>server.close(resolve));
}
