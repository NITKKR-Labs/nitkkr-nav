// Browser integration of the four games, including a second room participant.
// Use MOBILE=1 for the narrow, touch-enabled viewport. Captures stay in /tmp.
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';

const output=process.env.OUT || '/tmp/nit-social';
const mobile=process.env.MOBILE==='1';
await mkdir(output,{recursive:true});
const server=await createServer({
  cacheDir:output+'/games-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5344,strictPort:false,hmr:false},
  plugins:[{name:'second-tag-player',configureServer(s){
    s.middlewares.use((req,res,next)=>{
      if(req.url!=='/tag-guest')return next();
      res.setHeader('Content-Type','text/html');
      res.end('<!doctype html><head><link rel="icon" href="data:,"></head>');
    });
  }}],
});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try {
  const opened=await start({url,query:'step&nopad&dpr=1&quality='+(mobile?'low':'medium')+'&hour=15.5',mobile,
    width:mobile?390:1280,height:mobile?844:720});
  browser=opened.browser;
  const {page,errors}=opened;
  const snap=async id=>page.screenshot({path:output+'/game-'+(mobile?'mobile-':'')+id+'.jpg',type:'jpeg',quality:92});
  console.log('setup',await page.evaluate(async()=>{
    const a=window.__tg;
    document.body.classList.add('playing');
    const {createActivities}=await import('/src/activities/index.js');
    window.game=a.activities??createActivities({
      ...a,arrive:a.arriveAt,isThird:a.isThird??(()=>a.camera.fov<61),
    });
    window.drawGame=(n=1)=>{
      for(let i=0;i<n;i++){
        if(!a.activities)game.update(1/30);
        a.tick(1/30);
      }
      return {...game.getState(),xyz:[a.player.x,a.player.y,a.player.z],camera:[a.camera.fov,a.player.yaw,a.player.pitch]};
    };
    drawGame(3);
    return {integrated:!!a.activities,crowd:a.social.stats().crowd};
  }));
  for(const id of ['basketball','football']){
    console.log(id,await page.evaluate(id=>{game.start(id);return drawGame(3);},id));
    await snap(id);
    const charging=await page.evaluate(id=>{
      if(id==='football')__tg.player.yaw-=Math.atan2(3.09,13.85);
      game.press();
      const frames=Math.round(game.getState().target*1.21*30);
      return drawGame(frames);
    },id);
    console.log('charge',charging.power,charging.target);
    await snap(id+'-aim');
    assert(Math.abs(charging.power-charging.target)<0.03);
    await page.evaluate(id=>{game.release();drawGame(id==='basketball'?24:10);},id);
    await snap(id+'-shot');
    const result=await page.evaluate(id=>drawGame(id==='basketball'?22:9),id);
    console.log('score',result.score,result.detail,result.xyz);
    await snap(id+'-score');
    assert(result.score>0);
    await page.evaluate(()=>{game.stop();drawGame(2);});
  }
  const track=await page.evaluate(()=>{game.start('track');game.press();return drawGame(3);});
  console.log('track',track.phase,track.detail,track.xyz);
  await snap('track');
  assert.equal(track.phase,'playing');
  await page.evaluate(()=>{game.stop();__tg.social.join({name:'Asha',room:'TAG-QA'});});
  await page.waitForFunction(()=>__tg.social.getState().status==='online');
  const guest=await browser.newPage();
  await guest.goto(url+'tag-guest');
  await guest.evaluate(async()=>{
    const {createSession}=await import('/src/social/session.js');
    const {tagSpot}=await import('/src/activities/tag-rules.js');
    const {STATIONS,PENALTY,targetPower}=await import('/src/activities/ballistics.js');
    const {COURTS,fieldPoint}=await import('/src/campus/architecture/sports-layout.js');
    const player={...tagSpot(1),y:0,yaw:0};
    window.session=createSession({player});
    window.send=()=>session.update({speed:0,indoor:0});
    window.takeShot=game=>{
      const basket=game==='basketball',station=basket?STATIONS[0]:PENALTY;
      const layout=COURTS[game],z=station.z-(layout.rimZ??layout.goalZ);
      Object.assign(player,fieldPoint(layout,station.x,z),{yaw:-layout.yaw*Math.PI/180});
      return session.shareShot({game,station:0,x:basket?0:-3.23,y:basket?3.05:1.84,
        power:targetPower(game,station),keeper:0.6});
    };
    session.join({name:'Zara',room:'TAG-QA'});
  });
  await guest.waitForFunction(()=>session.getState().status==='online');
  await page.evaluate(()=>{game.start('tag');drawGame();});
  await page.waitForFunction(()=>__tg.social.getState().tag?.phase==='waiting');
  await guest.evaluate(()=>{session.setTag(true);setInterval(send,280);});
  await page.waitForFunction(()=>__tg.social.getState().tag?.phase==='countdown');
  console.log('tag',await page.evaluate(()=>drawGame(3)));
  await snap('tag');
  await page.waitForFunction(()=>{drawGame();return game.getState().phase==='playing';},null,{polling:280,timeout:10000});
  await snap('tag-playing');
  await guest.evaluate(()=>session.setTag(false));
  await page.evaluate(()=>{game.stop();drawGame();});
  for(const id of ['basketball','football']){
    await page.evaluate(async({id,mobile})=>{
      const {COURTS,fieldPoint}=await import('/src/campus/architecture/sports-layout.js');
      const layout=COURTS[id],basket=id==='basketball';
      const [x,z]=basket?(mobile?[8.5,8.85]:[5.3,5.8]):mobile?[15,26]:[9.5,18];
      const eye=fieldPoint(layout,x,z-(layout.rimZ??layout.goalZ));
      const turn=layout.yaw+Math.atan2(-x,z-(basket?2.6:6))*180/Math.PI;
      __tg.arriveAt(eye.x,eye.z,turn);
      __tg.view={...eye,turn,pitch:basket?6:-2,y:1.74,fov:mobile?68:basket?53:47};
      drawGame(2);
    },{id,mobile});
    assert(await guest.evaluate(id=>takeShot(id),id));
    await page.waitForFunction(()=>!!__tg.scene.getObjectByName('Friends on court'),null,{timeout:3500});
    const spectator=await page.evaluate(id=>{
      drawGame(id==='basketball'?8:16);
      const root=__tg.scene.getObjectByName('Friends on court');
      const ball=root.getObjectByName(id==='basketball'?'Basketball':'Football');
      return {pos:ball.position.toArray(),age:__tg.social.getPeers()[0].courtPose?.shotAge};
    },id);
    console.log('observing',id,spectator);
    assert(spectator.age<0.051);
    await snap('friend-'+id+'-release');
    await page.evaluate(id=>drawGame(id==='basketball'?17:9),id);
    await snap('friend-'+id+'-flight');
    await page.evaluate(id=>drawGame(id==='basketball'?25:8),id);
    const pieces=await page.evaluate(()=>__tg.scene.getObjectByName('Friends on court').getObjectByName('Streamers').count);
    assert(pieces>0);
    await snap('friend-'+id+'-score');
    assert(await page.evaluate(()=>{
      for(let n=0;n<90;n++)game.update(1/30);
      drawGame();
      return !__tg.social.getPeers()[0].courtPose && !__tg.scene.getObjectByName('Friends on court');
    }));
    // Enforce the same inter-shot interval as the live game, even when using fixed ticks.
    if(id==='basketball')await guest.waitForTimeout(920);
  }
  await guest.close();
  await page.waitForFunction(()=>!__tg.social.getPeers().length);
  await page.evaluate(()=>{game.stop();__tg.social.leave();drawGame();});
  assert.equal(errors.length,0);
}finally{
  await browser?.close();await server.close();
}
