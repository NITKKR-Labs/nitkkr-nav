// Test a real-time launch using the public URL rather than stepping the
// test clock or using the developer API to place the player.
import {strict as assert} from 'node:assert';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';

const query='skip=1&place=football-ground&theme=native&date=2026-05-06&hour=18.25&weather=clear';
const folder=process.env.SHOTS;
if(folder)mkdirSync(folder,{recursive:true});
const {browser,page,errors}=await start({width:1408,height:816,query});
const shot=async id=>{
  const status=await page.evaluate(()=>{
    const a=window.__tg;
    return {prompt:a.ui.actionPrompt()?.id,board:document.querySelector('#sideline')?.innerText,activity:a.activities.getState().id,
      hour:a.climate.state().hour,stats:a.activities.football.stats(),eye:a.eyeAmong(),view:a.isThird()};
  });
  console.log(id,status);
  if(folder)await page.screenshot({path:folder+'/'+id+'.jpg',type:'jpeg',quality:94});
  return status;
};
try{
  await page.waitForFunction(()=>window.__tg.activities.football.stats().count===12&&window.__tg.ui.actionPrompt()?.id==='first-touch',null,{timeout:15000});
  await page.waitForTimeout(720);
  const first=await shot('01-first');
  assert.equal(first.hour,18.25);
  assert.equal(first.stats.players,8);assert.equal(first.stats.learners,4);
  assert.ok(!first.eye);
  await page.keyboard.press('q');
  await page.waitForFunction(()=>window.__tg.ui.actionPrompt()?.id==='fours',null,{timeout:6000});
  await page.waitForTimeout(540);
  const touch=await shot('02-touchline');
  assert.ok(!touch.eye);
  await page.keyboard.press('q');
  await page.waitForFunction(()=>window.__tg.ui.actionPrompt()?.id==='first-touch',null,{timeout:6000});
  await page.keyboard.press('e');
  await page.waitForFunction(()=>window.__tg.activities.getState().id==='first-touch',null,{timeout:6000});
  await page.waitForTimeout(330);
  const inside=await shot('03-coaching');
  await page.keyboard.press('v');
  await page.waitForTimeout(320);
  const closer=await shot('04-other-camera');
  assert.notEqual(closer.view,inside.view);
  await page.keyboard.press('x');
  await page.waitForFunction(()=>!window.__tg.activities.getState().id);
  await checkContext(page);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
