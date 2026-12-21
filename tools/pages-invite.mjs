// Same public flow that two visitors use. Keep invitations inside isolated
// browser contexts, including the clipboard and the optional QR decoder.
import {start} from './browser.mjs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {checkContext} from './arch-context.mjs';

const base=new URL(process.env.URL||'https://nitkkr-walk.pages.dev/');
assert.match(base.href,/^https:\/\/(?:[a-z\d-]+\.)?nitkkr-walk\.pages\.dev\/$/);
const out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const {browser,page:host,errors}=await start({url:base.href,query:'quality=low&nopad&dpr=1',width:1100,height:700});
try{
  const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  guest.on('pageerror',e=>errors.push(e.message));
  guest.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,130));});
  const action=(p,key)=>p.locator('[data-act="'+key+'"]:visible').first();
  const open=async p=>{
    if(!await p.locator('.invitation').isVisible())await p.locator('#friends').click();
    await p.locator('.invitation').waitFor({state:'visible',timeout:8000});
  };
  const join=async(p,alias)=>{
    await p.locator('#alias').fill(alias);
    await p.locator('#join-now').click();
    await p.waitForFunction(()=>window.__tg.social.getState().status==='online',null,{timeout:14000});
  };
  const shot=async(p,name)=>{
    await checkContext(p,name);
    if(out)await p.screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:90});
  };
  await host.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{async writeText(value){window.copiedInvite=value;}}});
  });
  assert.equal(await host.evaluate(()=>window.__tg.social.getState().look.pack),false);
  await action(host,'social').click();
  await join(host,'Guest 1');
  await open(host);
  await action(host,'invite').click();
  await host.waitForFunction(()=>window.copiedInvite);
  const invite=new URL(await host.evaluate(()=>window.copiedInvite));
  assert.equal(invite.origin,base.origin);
  assert.equal(invite.pathname,'/');
  assert.deepEqual([...invite.searchParams.keys()],['join']);
  const code=invite.searchParams.get('join');
  assert.match(code,/^[A-Z2-9]{7}$/);
  await action(host,'qr').click();
  const qr=await host.locator('.qr').screenshot({type:'png'});
  if(process.env.QR_CHECK){
    const result=spawnSync('zbarimg',['-q','--raw','--nodbus','-'],{input:qr,encoding:'utf8'});
    assert.equal(result.status,0,'QR decoding failed');
    assert.ok(result.stdout.trim()===invite.href,'QR and copied invitation differ');
    console.log('QR decodes to the copied invitation');
  }
  await shot(host,'01-invite');
  const req=[],sockets=[];
  guest.on('request',r=>req.push(r.url()));
  guest.on('websocket',s=>sockets.push(s.url()));
  // A previously edited wardrobe kept the old automatic bag. Returning
  // players retain the rest of their outfit when they open the invite.
  await guest.addInitScript(()=>localStorage.setItem('kkr.look',JSON.stringify({
    body:1,pants:1,bottom:3,skin:2,shirt:7,hair:8,glasses:true,pack:true
  })));
  const begin=Date.now();
  await guest.goto(invite.href,{waitUntil:'domcontentloaded'});
  await guest.waitForSelector('#alias:visible',{timeout:100000});
  assert.equal(await guest.locator('#code').inputValue(),code);
  assert.equal(await guest.locator('#join-now').innerText(),'Join room');
  assert.equal(sockets.length,0,'Joining needs an explicit tap');
  const boot=await guest.evaluate(()=>{
    const resources=performance.getEntriesByType('resource');
    const sum=k=>resources.reduce((n,e)=>n+(e[k]||0),0);
    const paints=performance.getEntriesByType('paint').map(p=>[p.name,Math.round(p.startTime)]);
    return {bytes:sum('encodedBodySize'),items:resources.length,paints};
  });
  console.log('Fresh mobile invite in',Date.now()-begin,'ms',boot);
  assert.deepEqual(await guest.evaluate(()=>window.__tg.social.getState().look),{
    body:1,pants:1,bottom:3,skin:2,shirt:7,hair:8,glasses:true,pack:false
  });
  await shot(guest,'02-join');
  await join(guest,'Guest 2');
  await host.waitForFunction(()=>window.__tg.social.getState().peers.length===1);
  await open(guest);
  assert.equal(await host.evaluate(()=>window.__tg.social.getState().peers[0].look.pack),false);
  await shot(guest,'03-roster');
  assert.equal(await guest.locator('.guest').count(),2);
  assert.equal(sockets.length,1);
  assert.equal(sockets[0],'wss://'+base.host+'/rooms');
  assert.ok(req.every(url=>!url.includes(code)||url===invite.href),'Invitation leaked into an asset URL');
  await host.evaluate(()=>{const c=window.__tg.climate;c.theme('monsoon');c.art('anime',.7);c.hour(16.25);});
  await action(host,'shareSky').click();
  await action(guest,'applySky').tap({timeout:8000});
  await guest.waitForFunction(()=>window.__tg.climate.state().art.id==='anime');
  assert.equal(await guest.evaluate(()=>window.__tg.climate.state().theme.id),'monsoon');
  await shot(guest,'04-shared-sky');
  await action(host,'disconnect').click();
  await guest.waitForFunction(()=>window.__tg.social.getState().isHost);
  await open(guest);
  await action(guest,'disconnect').tap();
  await guest.waitForFunction(()=>window.__tg.social.getState().status==='offline');
  assert.deepEqual(errors,[]);
  console.log('Joined by link, matched sky, changed host and left normally');
}finally{await browser.close();}
