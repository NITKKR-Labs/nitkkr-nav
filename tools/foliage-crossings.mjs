// Exercise the generated campus through ordinary movement input. These
// spots cover a round crown, a straight run, a low border and a concrete
// planter. Each scene must also return its draw range to the idle count.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {start} from './browser.mjs';

const mobile=!!process.env.MOBILE,out=process.env.SHOTS;
const {browser,page,errors}=await start({
  query:'step&skip=1&nopad&dpr=1&quality='+(mobile?'balanced':'ultra'),
  width:mobile?390:1280,height:mobile?844:720,mobile,uncapped:true
});
try{
  await page.evaluate(async()=>{
    const a=window.__tg;
    await Promise.all([a.field.materialsReady,a.nature.ready]);
    a.setThird(true);a.social.setCrowd(false);
  });
  for(const art of ['real','anime']){
    for(const route of ['walk','run','graze','hedge','flower','cycle','pot','court-pot']){
      const row=await page.evaluate(({art,route,shots})=>{
        const a=window.__tg,keys=a.input.keys,u=a.field.uniforms,p=a.player;
        const core=a.scene.children.find(o=>o.userData.hedgeRuns).geometry;
        const fx=a.response.fx.stats;
        const walk=route==='walk',bike=route==='cycle';
        const pot=route==='pot'?[34.433,-6.458]:route==='court-pot'?[-102.29,-284.457]:null;
        const start=route==='hedge'?[253.158,-68.176,279.465]:
          route==='flower'?[70,-69.85,9.17]:
          bike?[254.925,-67.882,279.465]:route==='pot'?[32.57,-6.458,90]:
          route==='court-pot'?[-102.29,-286.318,180]:
          [33.91,route==='graze'?-5.439:-6.119,270];
        keys.clear();
        if(a.cycle.active)a.cycle.dismount();
        a.climate.art(art,1);
        a.climate.portal({hour:15.3,date:'2026-06-10',theme:'native',weather:'clear'});
        a.arriveAt(...start,0,false,-24);
        for(let j=0;j<12;j++)a.tick(1/60);
        if(bike&&!a.cycle.mount())throw Error('Could not mount on the road');
        const before=fx.breaks,base=core.drawRange.count;
        const stats={base,peak:base,power:0,active:0,open:0,tail:0,clearance:Infinity,shot:null};
        let first=-1;
        const hold=walk?98:bike?66:34;
        for(let i=0;i<hold+174;i++){
          if(i<hold){
            keys.add('KeyW');
            if(walk)keys.add('AltLeft');
            if(bike)keys.add('ShiftLeft');
          }else keys.clear();
          a.tick(1/30);
          if(pot)stats.clearance=Math.min(stats.clearance,Math.hypot(p.x-pot[0],p.z-pot[1]));
          const live=u.uBoughCount.value;
          if(live){
            if(first<0)first=i;
            stats.active=Math.max(stats.active,live);
            stats.open=Math.max(stats.open,u.uBoughs.value[3]);
            stats.power=Math.max(stats.power,u.uBoughs.value[6]);
            stats.tail=i-first;
          }
          stats.peak=Math.max(stats.peak,core.drawRange.count);
          if(shots&&i===(first<0?hold:first+(walk?20:bike?6:8)))
            stats.shot=a.canvas.toDataURL('image/jpeg',.955).split(',')[1];
        }
        return {...stats,events:fx.breaks-before,after:core.drawRange.count,x:p.x,
          visible:u.uBoughCount.value,cuts:a.field.brushPatch.cuts,error:a.renderer.getContext().getError()};
      },{art,route,shots:!!out});
      if(out&&row.shot)writeFileSync(join(out,art+'-'+route+'.jpg'),Buffer.from(row.shot,'base64'));
      delete row.shot;
      console.log(art,route,JSON.stringify(row));
      assert.equal(row.error,0);assert.deepEqual(errors,[]);
      assert.equal(row.visible,0);assert.equal(row.cuts,0);assert.equal(row.after,row.base);
      if(route==='pot'||route==='court-pot'){
        assert.equal(row.events,0);
        assert.ok(row.clearance>.469&&row.clearance<.541,'The player should brush the rim and stop or slide around it');
        continue;
      }
      assert.ok(row.active>0&&row.events===1);
      assert.ok(row.tail>=146,'Recovered before five seconds elapsed');
      if(['hedge','flower','cycle'].includes(route))assert.ok(row.peak>row.base);
      else assert.equal(row.peak,row.base);
      if(route==='walk'||route==='graze')assert.equal(row.power,0);
      else assert.ok(row.power>.64);
      if(route==='graze')assert.ok(row.open<.55);
      else assert.ok(row.open>.88);
    }
  }
}finally{await browser.close();}
