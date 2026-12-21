import {start} from './browser.mjs';
import {mkdirSync} from 'node:fs';
const mobile=!!process.env.MOBILE;
const dest=process.env.SHOTS||'/tmp/nit-recon/gui';
mkdirSync(dest,{recursive:true});
const {page,browser,errors}=await start({width:+process.env.WIDTH||(mobile?390:1440),height:+process.env.HEIGHT||(mobile?844:900),mobile,query:process.env.QUERY||'nopad'});
const snap=async (name,ms=260)=>{
  await page.waitForTimeout(ms);
  console.log(name,await page.evaluate(()=>{const a=window.__tg,el=document.getElementById('panel-body');return [a.ui.home,a.ui.panel,a.indoor?.key,a.activities.getState().id,el?el.scrollWidth-el.clientWidth:0,document.querySelector('.sheet')?.getBoundingClientRect().height||0];}));
  await page.screenshot({path:dest+'/'+name+'.jpg',type:'jpeg',quality:91});
};
const button=async act=>page.locator('[data-act="'+act+'"]:visible').first().click({timeout:2700});
const run=fn=>page.evaluate(fn);
const change=(name,data)=>page.evaluate(([key,value])=>{let a=window.__tg; a.ui.open(key,value)},[name,data]);
const shut=()=>page.evaluate(()=>window.__tg.ui.close());
const sections=(process.env.SECTIONS||'home play menu weather map h7 building room social graphics games flights journal photo').split(' ');
try{
  if(sections.includes('home'))await snap('home',1200);
  if(await run(()=>window.__tg.ui.home))await button('start');
  for(const key of sections){
    if(key==='home')continue;
    if(key==='play'){await snap('play',810);continue;}
    if(key==='h7'){
      await run(()=>window.__tg.ui.travel('h7'));await snap('h7',640);
      await run(()=>window.__tg.ui.act());await snap('entry',510);continue;
    }
    if(key==='room'){
      await run(()=>window.__tg.indoor.change({room:9}));await snap('room',460);
      await run(()=>window.__tg.indoor.leave());continue;
    }
    if(key==='flight'){await run(()=>window.__tg.ui.fly(19,78));await snap('flight',800);await run(()=>window.__tg.ui.land());continue;}
    if(key==='bball'){await run(()=>window.__tg.ui.play('basketball'));await snap('bball',700);await run(()=>window.__tg.ui.stopGame());continue;}
    if(key==='table'){await run(()=>window.__tg.ui.play('tabletennis'));await snap('table',440);await run(()=>window.__tg.ui.stopGame());continue;}
    await change(key);await snap(key);
    if(key==='map'){
      await page.locator('#find').fill("h11");await snap('find');
      await page.locator('#find').press('Enter');await snap('pin');
    }
    await shut();
  }
} catch(e){console.log(e);await page.screenshot({path:dest+'/issue.jpg'});process.exitCode=1;}
finally{console.log('issues',errors.length);await browser.close();}
if(errors.length)process.exitCode=1;
