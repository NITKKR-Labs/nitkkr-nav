// Enter the streamed H8 games room, join a real peer, use the Play interaction,
// and return a ball in both viewport orientations. Only loopback traffic.
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';

const output=process.env.OUT || '/tmp/nit-social';
await mkdir(output,{recursive:true});
const server=await createServer({cacheDir:output+'/indoor-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5349,strictPort:false,hmr:false}});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
  const opened=await start({url,query:'step&nopad&dpr=1&quality=medium&hour=15.5'});
  browser=opened.browser;
  const {page,errors}=opened;
  const snap=id=>page.screenshot({path:output+'/table-'+id+'.jpg',type:'jpeg',quality:93});
  const original=await page.evaluate(async()=>{
    const a=window.__tg;
    const {createSession}=await import('/src/social/session.js');
    const {roomTextures}=await import('/src/indoors/kit.js');
    document.body.classList.add('playing');
    window.actor=a.social;
    window.hall=a.indoor;
    window.game=a.activities;
    window.tableStep=(n=1)=>{
      for(let k=0;k<n;k++)a.tick(1/60);
      return {...game.getState(),error:a.renderer.getContext().getError()};
    };
    window.palette=()=>{
      const layer=actor.group.children.find(o=>o.name==='Students');
      return layer.material.uniforms.tPeople.value.image.data.slice(0,16*60);
    };
    actor.join({name:'Asha',room:'H8-TEST'});
    window.friend=createSession({player:{x:1.63,y:0,z:-1.47,yaw:Math.PI}});
    friend.join({name:'Dev',room:'H8-TEST'});
    if(!hall.enter('h8',{space:'games'}))throw Error('Could not enter H8 games room');
    await roomTextures(a.field).ready.value;
    tableStep(3);
    return {space:hall.key,spawn:a.player.z,actions:hall.kit.interactions.map(i=>i.title)};
  });
  console.log('room',original);
  assert.match(original.space,/-games:/);
  await page.waitForFunction(()=>actor.getPeers().length===1 && friend.getPeers().length===1);
  const outside=await page.evaluate(()=>{tableStep(2);return actor.stats();});
  assert.equal(outside.ambient,0);
  await snap('hall');
  await page.evaluate(()=>friend.update({indoor:hall.key}));
  await page.waitForFunction(()=>actor.getPeers()[0]?.space===hall.key);
  const together=await page.evaluate(()=>{tableStep(3);return actor.stats();});
  console.log('floor membership',outside.visible,together.visible);
  assert.equal(together.visible,outside.visible+1);
  await snap('friends');
  await page.evaluate(()=>{friend.leave();window.beforeWalk=palette();});
  await page.waitForFunction(()=>actor.getPeers().length===0);
  await page.keyboard.down('w');
  const arrival=await page.evaluate(()=>{
    tableStep(23);
    const after=palette();
    return {movement:after.reduce((sum,n,k)=>sum+Math.abs(n-beforeWalk[k]),0),z:__tg.player.z,prompt:hall.prompt()?.title};
  });
  await page.keyboard.up('w');
  console.log('walk',arrival);
  assert(arrival.z<original.spawn-0.45);
  assert(arrival.movement>0.18);
  assert.match(arrival.prompt,/table tennis/i);
  for(const [width,height] of [[1280,720],[390,844]]){
    await page.setViewportSize({width,height});
    const ready=await page.evaluate(()=>{hall.interact();return tableStep();});
    assert.equal(ready.phase,'ready');
    assert.equal(ready.error,0);
    await snap('ready-'+width);
    const play=await page.evaluate(()=>{
      game.press();
      let next=tableStep(96);
      for(let i=0;i<60 && next.power<0.81;i++)next=tableStep();
      return next;
    });
    console.log('return cue',width,play.power,play.hint);
    await snap('cue-'+width);
    await page.keyboard.press('Space');
    const returned=await page.evaluate(()=>tableStep(48));
    await snap('return-'+width);
    console.log('points',returned.score,returned.detail);
    assert(returned.score>=1);
    await page.evaluate(()=>{game.stop();tableStep(1);});
  }
  const cleanup=await page.evaluate(()=>{
    actor.leave();
    hall.leave();
    tableStep(1);
    return {id:game.getState().id,space:actor.getState().space,hall:hall.key};
  });
  assert.deepEqual(cleanup,{id:null,space:0,hall:0});
  assert.equal(errors.length,0);
}finally{await browser?.close();await server.close();}
