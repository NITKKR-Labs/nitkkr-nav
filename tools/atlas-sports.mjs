import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import evidence from '../src/campus/data/evidence.json' with {type:'json'};
import {start} from './browser.mjs';

const dir=process.env.SHOTS,mobile=!!process.env.MOBILE;
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({width:mobile?390:1320,height:mobile?844:756,mobile,
  query:'step&hud&nopad&dpr=1&quality='+(mobile?'low':'high')});
const shot=async tag=>{
  const snapshot=await page.evaluate(()=>{
    const a=window.__tg,c=a.camera.position;
    for(let i=0;i<4;i++)a.tick(.025);
    const gl=a.renderer.getContext();
    if(gl.getError())throw Error('WebGL rendering error');
    return {space:a.indoor.key,work:a.social.getState().workout?.kind,frame:a.frame.stats.calls,camera:[c.x,c.y,c.z].map(x=>+x.toFixed(3)),mode:a.activities.getState().id};
  });
  console.log(tag,JSON.stringify(snapshot));
  if(dir)await page.screenshot({path:dir+'/'+tag+'.jpg',type:'jpeg',quality:94});
  return snapshot;
};
try {
  const records=await page.evaluate(()=>{
    const a=window.__tg;
    a.ui.open('map','h2');
    const ids=a.places.list.map(p=>p.id);
    return ids.map(id=>{
      a.ui.atlas.choose(a.ui.atlas.lookup.get(id));
      const area=document.querySelector('#place-detail');
      const note=area.querySelector('.map-record');
      return {id,txt:note?.textContent||'',links:note?.querySelectorAll('a[href^="https://"]').length||0,
        guide:note?.querySelector('a[href^="./references.html"]')?.getAttribute('href'),
        width:area.scrollWidth-area.clientWidth};
    });
  });
  assert.equal(records.length,Object.keys(evidence).length);
  for(const row of records){
    const item=evidence[row.id];
    assert(item,row.id);
    assert(row.txt.includes(item.note),row.id);
    assert.equal(row.links,item.links.length);
    assert.equal(row.guide,'./references.html#'+row.id);
    assert(row.width<3,row.id+' map detail overflow '+row.width);
  }
  console.log('Atlas note and link counts',records.length,records.reduce((n,r)=>n+r.links,0));
  await page.evaluate(()=>{const at=window.__tg.ui.atlas;at.choose(at.lookup.get('h2'));});
  await shot('source');
  await page.locator('#place-detail summary').click();
  await page.locator('#place-detail a').last().scrollIntoViewIfNeeded();
  await shot('sources');
  await page.evaluate(()=>{const at=window.__tg.ui.atlas;at.choose(at.lookup.get('kabaddi'));});
  await shot('virtual');
  await page.evaluate(()=>{
    const a=window.__tg;
    a.ui.close();
    a.ui.travel('sports-complex');
    a.social.setStudent(true);
    a.setThird(false);
    if(!a.indoor.enter('sports-complex',{space:'gym'}))throw Error('failed to enter gym');
    a.climate.hour(16.25);
  });
  assert.equal((await shot('gym')).space,'A10-gym:0');
  for(const n of [0,1,2]) {
    await page.evaluate(i=>{
      const a=window.__tg;
      a.ui.stopGame();
      const k=a.indoor.kit,s=k.stations[i];
      a.setThird(true);
      a.player.x=s.x;a.player.z=s.z+.895;a.player.yaw=0;a.player.pitch=-.12;
      if(!a.indoor.interact())throw Error('No indoor exercise prompt');
      a.activities.press();
      a.activities.drive(.29,a.indoor.channel,false);
    },n);
    const pose=await shot('exercise-'+n);
    assert.equal(pose.work,['jacks','squat','pullup'][n]);
    const distance=await page.evaluate(()=>{
      const a=window.__tg,w=a.social.getState().workout,p=a.camera.position;
      return Math.hypot(p.x-w.x,p.z-w.z);
    });
    assert(distance>1.48,'Third person obstructed for '+pose.work+' at '+distance+' m');
    await page.evaluate(()=>window.__tg.setThird(false));
    await shot('eyes-'+n);
  }
  await page.evaluate(()=>{
    const a=window.__tg;
    a.ui.stopGame();
    a.setThird(true);
    a.indoor.leave();
    a.ui.play('treadmill');
  });
  assert.equal((await shot('belt')).mode,'treadmill');
  await page.evaluate(()=>{
    const a=window.__tg,g=a.activities;
    g.press();
    for(let i=0;i<60;i++)g.drive(.03,a.indoor.channel,false);
    g.release();
  });
  assert.equal((await shot('running')).work,'jog');
  await page.evaluate(()=>window.__tg.setThird(false));
  await shot('belt-eyes');
  const score=await page.evaluate(()=>{
    const a=window.__tg,g=a.activities,m=g.model.state;
    for(let i=0;i<3600&&!m.complete;i++){
      if(m.pace<m.target-.62)g.press();
      if(m.pace>m.target+.62)g.release();
      g.drive(.035,a.indoor.channel,false);
    }
    return {state:g.getState(),points:m.points};
  });
  console.log('Pace result',score.points);
  assert(score.points>928&&score.points<=1200);
  assert.equal(score.state.phase,'result');
  assert.equal(score.state.time,60);
  await shot('pace-result');
  await page.evaluate(()=>{window.__tg.ui.travel('h4');});
  assert.equal((await shot('return')).space,0);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
