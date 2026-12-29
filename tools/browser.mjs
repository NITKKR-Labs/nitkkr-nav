import {chromium} from 'playwright-core';
export async function start({url=process.env.URL||'http://127.0.0.1:5189/', query='step&nopad&dpr=1&quality=medium',
 width=1280,height=720,mobile=false,pixelRatio=1,uncapped=false,headed=false,calibrate=false}={}) {
 const browser = await chromium.launch({executablePath:process.env.CHROME || '/usr/bin/chromium',headless:!headed,args:[
   ...(headed&&process.platform==='linux'&&process.env.WAYLAND_DISPLAY?['--ozone-platform=wayland']:[]),
   ...(uncapped?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),
   '--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--disable-dev-shm-usage',
   '--enable-webgl','--disable-background-timer-throttling','--mute-audio'
 ]});
 const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:pixelRatio,hasTouch:mobile,isMobile:mobile,acceptDownloads:true});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.log('Page error:',err)});
 page.on('console',msg=>{if(['error','warning'].includes(msg.type())){if(msg.type()==='error') errors.push(msg.text());console.log(msg.type(),msg.text().slice(0,1850))}});
 try {
 // Estimate the browser's own animation cadence before loading the game.
 // Do not create a throwaway GL context or interfere with first-frame timing.
 const blankRate=calibrate?await page.evaluate(async()=>{
   const next=()=>new Promise(requestAnimationFrame);
   for(let i=0;i<5;i++)await next();
   const start=await next();
   let now=start;
   for(let i=0;i<32;i++)now=await next();
   return Math.round(320000/(now-start))/10;
 }):null;
 const t=Date.now();
 await page.goto(url+'?'+query);
 await page.waitForFunction(()=>document.body.classList.contains('ready')||document.body.classList.contains('failed'),null,{timeout:90000});
 if(await page.evaluate(()=>document.body.classList.contains('failed')))throw Error('Application launch failure');
 console.log('Rendering via',await page.evaluate(()=>{
   const gl=window.__tg.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
   return gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
 }));
 console.log('Ready',Date.now()-t,await page.evaluate(()=>window.__tg?.timings));
 return {browser,page,errors,blankRate};
 } catch(e) {console.log((await page.locator("body").innerText().catch(()=>'')).slice(-800));await browser.close();throw e;}
}
