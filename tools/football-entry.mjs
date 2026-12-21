import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
const mobile=!!process.env.MOBILE,out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const {page,browser,errors}=await start({mobile,query:'nopad&dpr=1&quality='+(mobile?'low':'high'),width:mobile?390:1470,height:mobile?844:884});
const shot=async tag=>{
  await page.waitForTimeout(460);
  await checkContext(page,tag);
  const info=await page.evaluate(()=>{
    const a=window.__tg;
    const controls=[...document.querySelectorAll('#welcome button:not([hidden])')];
    const invalid=controls.filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width&&(r.left< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top< -1);
    }).map(el=>el.title||el.innerText);
    return {home:a.ui.home,panel:a.ui.panel,invalid,id:a.activities.getState().id,stats:a.activities.football.stats()};
  });
  if(out)await page.screenshot({path:out+'/'+tag+'.jpg',quality:92,type:'jpeg'});
  console.log(tag,JSON.stringify(info));
  if(info.home)assert.equal(info.invalid.length,0);
  return info;
};
const focused=async selector=>assert.ok(await page.locator(selector).evaluate(el=>el===document.activeElement),'Expected focus on '+selector);
const back=page.locator('.sheet-top [data-act=back]');
const mapButton='#welcome [data-act=map]',activitiesButton='#quick [data-act=games]';
async function mapRoundTrip(){
  const width=page.viewportSize().width;
  await page.locator(mapButton).press('Enter');
  await focused('[data-act=mapClose]');
  assert.equal(await page.locator('#modal').getAttribute('aria-modal'),'true');
  await page.locator('#find').fill('football');
  await page.locator('#find').press('Enter');
  await focused('[data-act=backList]');
  const play='.map-actions [data-act="panel/football"]';
  const state=()=>page.evaluate(()=>{
    const atlas=window.__tg.ui.atlas;
    return {id:atlas.selected?.id,view:atlas.map.view,search:document.getElementById('find').value};
  });
  await page.locator('[data-act=zoomIn]').click();
  const before=await state();
  assert.equal(before.id,'football-ground');
  await shot('02-map-'+width);
  const clipped=await page.evaluate(()=>{
    const rect=selector=>document.querySelector(selector).getBoundingClientRect();
    const chart=rect('#chart'),sheet=rect('.map-menu');
    const within=(r,b)=>r.width&&r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1;
    const failures=[];
    if(innerWidth<innerHeight&&chart.width<innerWidth-1)failures.push('chart width');
    for(const el of document.querySelectorAll('.map-actions button,.cart-tools button')){
      if(!within(el.getBoundingClientRect(),el.closest('.map-actions')?sheet:chart))failures.push(el.dataset.act);
    }
    return failures;
  });
  assert.deepEqual(clipped,[]);
  await page.locator(play).press('Enter');
  assert.equal(await back.getAttribute('aria-label'),'Back to Map');
  await page.keyboard.press('Escape');
  await focused(play);
  assert.deepEqual(await state(),before);
  await page.locator(play).click();
  await back.click();
  await focused(play);
  assert.deepEqual(await state(),before);
  await page.locator('[data-act=mapClose]').click();
  await focused(mapButton);
}
try{
  await shot('00-home');
  await page.locator('#cards [title^="Football"]').click();
  await page.waitForFunction(()=>window.__tg.activities.football.stats().count===12);
  await shot('01-practice');
  for(const [w,h] of mobile?[[320,512],[320,568],[360,798],[568,320],[812,375],[393,852]]:[[980,684],[1160,768],[1440,840]]){
    await page.setViewportSize({width:w,height:h});
    await shot('02-'+w+(h===512?'-short':''));
    if(w===568){
      await page.locator('#scene-nav [data-act=previous]').tap();
      assert.equal(await page.locator('#scene-name strong').innerText(),'Main Gate');
      await page.locator('#scene-nav [data-act=next]').tap();
      assert.equal(await page.locator('#scene-name strong').innerText(),'Football Ground');
    }
    if(h===512||w===568||w===393||w===1440)await mapRoundTrip();
  }
  await page.locator(activitiesButton).press('Enter');
  await focused('#close-panel');
  assert.equal((await shot('03-games')).panel,'games');
  const list=page.locator('#panel-body');
  const football=list.locator('.activity[data-act="panel/football"]');
  assert.equal(await football.count(),1);
  const visibleText=await list.innerText();
  assert.doesNotMatch(visibleText,/6:15|evening|practice|boys|girls|mixed|virtual campus/i);
  assert.equal(await list.locator('.activity').getByText('Football',{exact:true}).count(),1);
  const size=async e=>(await e.boundingBox()).height;
  assert.ok(Math.abs(await size(football)-await size(list.locator('[data-act="game/basketball"]')))<2);
  await football.click();
  assert.equal((await shot('03-options')).panel,'football');
  assert.doesNotMatch(await list.innerText(),/6:15|mixed|boys|girls/i);
  assert.equal(await back.getAttribute('aria-label'),'Back to Activities');
  await list.locator('[data-act="game/room-football"]').click();
  assert.equal(await back.getAttribute('aria-label'),'Back to Football');
  await page.keyboard.press('Escape');
  await focused('[data-act="game/room-football"]');
  await back.click();
  await focused('.activity[data-act="panel/football"]');
  await page.keyboard.press('Escape');
  await focused(activitiesButton);
  await page.locator(activitiesButton).click();
  await football.click();
  await page.locator('#close-panel').click();
  await focused(activitiesButton);
  await page.locator(activitiesButton).click();
  await football.click();
  await page.locator('[data-act="game/first-touch"]').click();
  const match=await shot('04-play');
  assert.equal(match.home,false);assert.equal(match.id,'first-touch');
  const phase=()=>page.evaluate(()=>window.__tg.activities.model.state.phase);
  await page.keyboard.press('Tab');
  await focused('#game-action');
  assert.equal(await phase(),'ready');
  await page.keyboard.press('Enter');
  assert.notEqual(await phase(),'ready');
  await page.waitForFunction(()=>window.__tg.activities.model.state.phase==='weight');
  await page.locator('#game-action').focus();
  await page.keyboard.down('Space');
  assert.equal(await phase(),'charge');
  await page.keyboard.up('Space');
  assert.notEqual(await phase(),'charge');
  await page.locator('#game-restart').click();
  assert.equal(await phase(),'ready');
  await page.locator('#game-action').evaluate(el=>el.click());
  assert.notEqual(await phase(),'ready');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
