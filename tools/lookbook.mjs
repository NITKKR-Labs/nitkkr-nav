import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir=process.env.SHOTS||'/tmp/nit-recon/light';
const quality=process.env.QUALITY||'medium';
mkdirSync(dir,{recursive:true});
const {page,browser,errors}=await start({query:'step&nopad&dpr=1&quality='+quality,width:+process.env.WIDTH||1152,height:+process.env.HEIGHT||648});
await page.evaluate(async()=>{const a=window.__tg;await Promise.all([a.field.materialsReady,a.nature.ready]);document.body.classList.add('playing');});
await page.waitForFunction(()=>{
  const {uSkyReady,uEveningReady}=window.__tg.sky.uniforms;
  return uSkyReady.value===1&&uEveningReady.value===1;
});
try{
const views=process.env.VIEWS?JSON.parse(process.env.VIEWS):[
  ['gate','gold','main-gate'],['h8','gold','h8'],['rain','monsoon', {x:523,y:1.45,z:10,turn:280,pitch:2}],
  ['dusk','diwali',{x:495,y:1.45,z:14,turn:280,pitch:6}],
  ['clock','native',{x:63,y:26,z:-17,turn:8,pitch:-6}],
  ['lake','garden','lake'],['spring','garden','main-building'],['market','night','market'],
  ['autumn','autumn','h3'],['snow','snow','library'],['girls','native','gh4'],['park','native','central-park',null,null,{art:'storybook'}],
  ['gate-wet','gold',{x:610,y:1.25,z:34,turn:279,pitch:3},'after'],['h6','gold','h6'],
];
for(const item of views){
  const [name,theme,place,weather,hour,extra]=item;
  const shot=await page.evaluate(([theme,place,weather,hour,extra])=>{
    const a=window.__tg;
    if(extra?.date)a.climate.calendar(extra.date);
    a.climate.theme(theme);
    if(weather)a.climate.weather(weather);
    if(hour!=null)a.climate.hour(hour);
    a.climate.art(extra?.art??'real',extra?.strength??1);
    if(extra){
      const {art,strength,date,training,...settings}=extra;
      Object.assign(a.frame,settings);
    }
    if(typeof place==='string'){a.view=null;a.places.goTo(place);} else a.view=place;
    if(extra?.training){
      a.tick(1/60);
      for(let t=0;t<extra.training;t+=1/30)a.activities.football.update(1/30,0,false);
    }
    for(let i=0;i<5;i++)a.tick(1/30);
    return [a.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1],a.frame.stats,a.sky.hour];
  },[theme,place,weather,hour,extra]);
  writeFileSync(dir+'/'+name+'.jpg',Buffer.from(shot[0],'base64'));
  console.log(name,shot[1].calls,'draws',shot[1].triangles,'tris',shot[2]);
}
}finally{await browser.close()}
if(errors.length)process.exitCode=1;
