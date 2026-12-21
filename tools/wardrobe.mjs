// Browser-level check of the portrait, body selectors, outfit cards and
// persisted customisation. Supports real clicks and Chromium touch emulation.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
const folder=process.env.SHOTS;
if(folder)mkdirSync(folder,{recursive:true});
const mobile=!!process.env.MOBILE;
const {page,browser,errors}=await start({width:Number(process.env.WIDTH)||(mobile?390:1440),height:Number(process.env.HEIGHT)||(mobile?844:900),
  query:'nopad&skip=1&quality='+(mobile?'low':'high')+'&panel=avatar&dpr=1',mobile});
const act=async id=>{
  const btn=page.locator('[data-act="'+id+'"]:visible').first();
  if(mobile)await btn.tap({timeout:6700});else await btn.click({timeout:6700});
};
const look=()=>page.evaluate(()=>window.__tg.social.getState().look);
const snap=async name=>{
  await page.waitForTimeout(310);
  const status=await page.evaluate(()=>{
    const w=document.getElementById('panel-body');
    return [window.__tg.ui.panel,w?w.scrollWidth-w.clientWidth:0,w?w.scrollHeight-w.clientHeight:0];
  });
  console.log(name,status);
  assert.equal(status[1],0);
  if(folder)await page.screenshot({type:'jpeg',quality:94,path:folder+'/'+name+'.jpg'});
};
const ready=()=>page.locator('#editions[data-ready]').waitFor({timeout:8000});
// Count rendered backpacks in the GPU instance attributes, including
// people at reduced detail in the distance.
async function packs(expected){
  const counts=await page.evaluate(()=>{
    const a=window.__tg,counts={people:0,bags:0};
    a.social.group.traverse(node=>{
      if(node.name!=='Students'||!node.isInstancedMesh||!node.visible)return;
      const traits=node.geometry.getAttribute('aTraits');
      counts.people+=node.count;
      for(let i=0;i<node.count;i++)if(!(traits.getY(i)&8))counts.bags++;
    });
    return counts;
  });
  console.log('On the walk',counts);
  assert(counts.people>0);assert.equal(counts.bags,expected);
}
try{
  await ready();assert.equal((await look()).pack,false);await snap('looks');
  const cardPixels=await page.evaluate(()=>[...document.querySelectorAll('#editions canvas')].map(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let n=0,id=0;
    for(let j=0;j<data.length;j+=4){if(data[j+3]>127)n++;id=(id+data[j]*3+data[j+1]*9+data[j+2])|0;}
    return [n,id];
  }));
  console.log('Card pixels',cardPixels);
  assert.equal(cardPixels.length,9);assert.equal(new Set(cardPixels.map(v=>v[1])).size,9);
  assert(cardPixels.every(v=>v[0]>550));
  await act('dress/body/1');assert.equal((await look()).body,1);
  await act('dress/outfit/0');await ready();await snap('overshirt');
  await act('dress/tab/1');await snap('pieces');
  await act('dress/color/8');
  await act('dress/pants/-1');assert.equal((await look()).pants,0);
  await act('dress/bottom/1');await snap('relaxed');
  await act('dress/tab/2');await act('dress/hair/1');await snap('hair');
  await act('dress/skin/2');await act('dress/glasses');
  assert.equal((await look()).pack,false);
  await act('dress/pack');assert.equal((await look()).pack,true);await snap('custom');
  await act('dress/tab/0');await act('dress/outfit/6');await ready();await snap('midi');
  await act('dress/body/0');await act('dress/outfit/1');await ready();await snap('denim');
  await act('dress/tab/1');await act('dress/pants/1');await act('dress/bottom/2');
  await act('dress/turn/1');await snap('cargo');
  await act('dress/body/1');await act('dress/tab/0');await act('dress/outfit/2');await snap('track');
  const choice=await look();
  await act('dress/done');
  assert.equal(await page.evaluate(()=>window.__tg.ui.panel),'');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('kkr.look'))),choice);
  await page.evaluate(()=>window.__tg.setThird(true));
  await snap('player');
  await packs(1);
  if(process.env.RELOAD){
    await page.reload();
    await page.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:90000});
    await ready();
    assert.deepEqual(await look(),choice);
    await snap('restored');
    assert.equal((await look()).pack,true);
    await act('dress/reset');
    assert.equal((await look()).pack,false);
    await act('dress/done');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('kkr.backpack'))),false);
    await page.evaluate(()=>window.__tg.setThird(true));
    await snap('no-backpack');
    await packs(0);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

