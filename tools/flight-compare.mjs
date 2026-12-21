// Exercises the real decoder and native file picker. With no private folder,
// record a synthetic two-colour chart locally instead of using user footage.
import assert from 'node:assert/strict';
import {mkdirSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {start} from './browser.mjs';
const env=process.env,mobile=!!env.MOBILE,dir=env.FLIGHT_DIR,out=env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const {page,browser,errors}=await start({width:mobile?390:1280,height:mobile?844:720,mobile,
  query:'step&hud&skip&nopad&dpr=1&quality='+(mobile?'low':'high')});
const advance=()=>page.evaluate(()=>{for(let i=0;i<3;i++)__tg.tick(1/30)});
const state=()=>page.evaluate(()=>{
  const d=__tg.ui.drone,el=document.getElementById('film'),rect=el.getBoundingClientRect();
  return {id:d.flight?.id,running:d.running,view:d.view,time:d.time,src:el.getAttribute('src')?.slice(0,5),
    count:d.clipCount,comparison:d.comparison,hidden:el.hidden,width:rect.width,height:rect.height,videoTime:el.currentTime,
    split:document.getElementById('film-wipe').valueAsNumber,
    surplus:document.documentElement.scrollWidth-innerWidth};
});
const waitVideo=()=>page.waitForFunction(()=>{
  const v=document.getElementById('film');return !v.hidden&&!v.seeking&&v.readyState>=2;
},null,{timeout:16000});
const snap=async tag=>{
  await advance();
  const s=await state();
  console.log(tag,s.id,s.comparison,s.width,s.height,s.split,s.time,s.videoTime);
  assert.equal(s.surplus,0);
  if(out)await page.screenshot({path:join(out,tag+'.jpg'),type:'jpeg',quality:94});
  return s;
};
const press=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
async function select(){
  if(dir){
    const source=id=>{
      const name=readdirSync(dir).find(f=>f.startsWith('Flight '+String(id).padStart(2,'0')+' - '));
      if(!name)throw Error('Provide the optional reference files for Flight '+id);
      return join(dir,name);
    };
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),press('#modal [data-act=compare]')]);
    await picker.setFiles([source(4),source(6)]);
  }else{
    await page.evaluate(async()=>{
      const c=document.createElement('canvas'),ctx=c.getContext('2d');
      c.width=320;c.height=180;
      const stream=c.captureStream(12),rec=new MediaRecorder(stream,{mimeType:'video/webm'});
      const chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      const done=new Promise(resolve=>rec.onstop=resolve);
      rec.start();
      for(let i=0;i<24;i++){
        ctx.fillStyle='#744633';ctx.fillRect(0,0,320,180);
        ctx.fillStyle='#f7eeb2';ctx.fillRect(i*12,38,32,104);
        await new Promise(resolve=>setTimeout(resolve,82));
      }
      rec.stop();await done;stream.getTracks().forEach(t=>t.stop());
      const input=document.getElementById('film-file'),dt=new DataTransfer();
      for(const tag of ['Flight 04 - Golden Jubilee','example_0006'])
        dt.items.add(new File(chunks,tag+'.webm',{type:'video/webm'}));
      input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    });
  }
  await waitVideo();
}
try{
  await page.evaluate(()=>{__tg.ui.open('flights');});
  await select();
  const time=dir?124:.75;
  await page.evaluate(t=>{const d=__tg.ui.drone;if(d.running)d.toggle();d.seek(t);},time);
  await waitVideo();
  const a=await snap('01-first');
  assert.equal(a.id,4);assert.equal(a.count,2);assert.equal(a.comparison,'wipe');
  assert.equal(a.src,'blob:');assert.equal(a.width,mobile?390:1280);
  assert.ok(Math.abs(a.videoTime-time)<.035);assert.ok(Math.abs(a.view.fov-40.09)<.1);
  await page.keyboard.press('ArrowRight');await waitVideo();
  const n=await state();
  assert.equal(n.time,time+1);
  await page.keyboard.press('ArrowLeft');await waitVideo();
  const wipe=page.locator('#film-wipe');
  const h=await wipe.boundingBox();
  await page.mouse.move(h.x+h.width*.5,h.y+20);await page.mouse.down();
  await page.mouse.move(h.x+h.width*.71,h.y+20,{steps:8});await page.mouse.up();
  const w=await snap('02-slide');
  assert.ok(w.split>67&&w.split<79);
  await press('#compare-mode');
  const inset=await snap('03-inset');
  assert.equal(inset.comparison,'inset');assert.ok(inset.width<a.width*.8);
  assert.equal(inset.view.fov,54);
  await press('#compare-mode');
  await page.setViewportSize(mobile?{width:844,height:390}:{width:1460,height:620});
  await advance();
  const wide=await snap('04-wide');
  assert.ok(wide.view.fov<36);
  await press('[data-act="replay"]');
  await page.waitForFunction(t=>document.getElementById('film').currentTime>t+.15,time,{timeout:6000});
  const synced=await page.evaluate(()=>{
    __tg.tick(1/60);
    const d=__tg.ui.drone;return [d.time,d.video.currentTime];
  });
  assert.ok(Math.abs(synced[0]-synced[1])<.12,JSON.stringify(synced));
  await page.evaluate(()=>__tg.ui.fly(6,.4));
  await waitVideo();
  const other=await snap('05-swap');
  assert.equal(other.id,6);assert.equal(other.count,2);
  await page.evaluate(()=>__tg.ui.fly(21,20));
  const vacant=await snap('06-no-match');
  assert.ok(!vacant.src&&vacant.hidden&&vacant.count===2&&!vacant.comparison);
  await page.evaluate(()=>__tg.ui.fly(4,.2));
  await waitVideo();
  await press('[data-act="clipsOff"]');
  const close=await snap('07-closed');
  assert.ok(close.hidden&&!close.src&&!close.count&&close.id===4);
  await press('#pilot [data-act="land"]');
  await advance();
  assert.ok(!(await state()).id);
  assert.deepEqual(errors,[]);
  console.log('Flight comparison passed',mobile?'touch':'desktop');
}finally{await browser.close();}
