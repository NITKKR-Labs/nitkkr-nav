import assert from 'node:assert/strict';
import {start} from './browser.mjs';
import {mkdirSync} from 'node:fs';
import {COURTS,courtPoint,H1_GYM_STATIONS} from '../src/campus/architecture/sports-layout.js';
const dir=process.env.SHOTS,mobile=!!process.env.MOBILE;
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({query:'step&hud&nopad&dpr=1&quality='+(mobile?'low':'high'),mobile,
  width:mobile?390:1296,height:mobile?844:764});
async function shot(tag,frames=2){
  const report=await page.evaluate(frames=>{
    const a=window.__tg;
    for(let i=0;i<frames;i++)a.tick(1/30);
    const p=a.camera.position,s=a.social.getState().workout;
    return {view:[p.x,p.y,p.z],step:s,game:a.activities.getState().id,hint:a.activities.getState().detail};
  },frames);
  console.log(tag,report);
  assert(report.step);
  assert(report.view.every(Number.isFinite));
  if(dir)await page.screenshot({path:dir+'/'+tag+'.jpg',type:'jpeg',quality:94});
  return report;
}
try{
  await page.evaluate(()=>{
    const a=window.__tg;
    a.setThird(true);a.social.setStudent(true);a.social.setLook({body:1,shirt:3,hair:8,pants:2,bottom:2});
    a.ui.travel('swimming-pool');a.tick(.03);a.tick(.03);
    a.ui.play('swimming');
  });
  await shot('start');
  await page.evaluate(()=>window.__tg.activities.press());
  const swim=await shot('swim',23);
  assert.equal(swim.step.kind,'freestyle');
  assert.equal(await page.evaluate(()=>window.__tg.field.uniforms.uPoolBody.value),1);
  await page.evaluate(()=>window.__tg.setThird(false));
  const eyes=await shot('swim-eyes',5);
  assert(eyes.view[1]>COURTS.swimming.surfaceY);
  const race=await page.evaluate(()=>{
    const a=window.__tg,g=a.activities;
    a.setThird(true);
    for(let i=0;i<4500&&!g.model.state.complete;i++)g.drive(.03,0,false);
    const s=g.getState();return {phase:s.phase,score:s.score,time:s.time};
  });
  console.log(race);
  assert.equal(race.phase,'result');assert.equal(race.score,COURTS.swimming.length*2);
  await shot('finished');
  await page.evaluate(()=>{
    const a=window.__tg;
    a.ui.stopGame();a.tick(.04);a.tick(.04);
    if(a.social.getState().workout)throw Error('still swimming');
    if(a.ui.actionPrompt()?.id!=='pool')throw Error('missing pool prompt');
    a.ui.act();a.input.touch.y=.8;
  });
  const free=await shot('free',29);
  const local=courtPoint(COURTS.swimming,free.step.x,free.step.z);
  assert(Math.abs(local.x)<12.5&&Math.abs(local.z)<COURTS.swimming.length/2);
  for(const location of ['gym','h1']){
  await page.evaluate(({location,spot})=>{
    const a=window.__tg;a.input.release();
    if(location==='h1'){
      a.ui.stopGame();a.ui.travel('h1');a.arriveAt(spot.x+.46,spot.z,90);
      a.tick(.03);a.tick(.03);
      const action=a.ui.actionPrompt();
      if(action?.id!=='circuit')throw Error('Unexpected H1 action '+JSON.stringify(action));
      a.ui.act();
    }else a.ui.play('circuit');
  },{location,spot:H1_GYM_STATIONS[2]});
  for(let n=0;n<3;n++){
    await page.evaluate(()=>{
      const a=window.__tg,g=a.activities;
      g.press();const m=g.model.state;
      for(let i=0;i<100&&m.amount<.906;i++)g.drive(.01,0,false);
    });
    const current=await shot(location+'-'+n);
    if(n===0&&location==='h1')assert.equal(current.step.kind,'lunge');
    await page.evaluate(()=>window.__tg.setThird(false));
    const eye=await shot(location+'-eye-'+n,1);
    assert.equal(current.step.kind,eye.step.kind);
    await page.evaluate(()=>{
      const a=window.__tg,g=a.activities;
      a.setThird(true);const step=()=>g.drive(.013,0,false);
      function waitFor(predicate){for(let n=0;n<150;n++){if(predicate())return;step();}throw Error('circuit stuck');}
      const m=g.model.state;
      g.release();waitFor(()=>!m.recovery);
      for(let i=0;i<3;i++){
        g.press();waitFor(()=>m.amount>.9);g.release();waitFor(()=>!m.recovery);
      }
      waitFor(()=>!m.transition);
    });
  }
  const result=await page.evaluate(()=>{
    const a=window.__tg,b=a.activities.getState(),ret={result:b.phase,score:b.score};
    a.ui.travel('h3');a.tick(.04);
    return {...ret,left:!a.social.getState().workout&&!a.activities.getState().id};
  });
  assert(result.left&&result.score>=12*55&&result.result==='result');
  console.log('COMPLETE',location,result);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

