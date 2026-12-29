import {chromium} from 'playwright-core';
export async function start({url=process.env.URL||'http://127.0.0.1:5189/', query='step&nopad&dpr=1&quality=medium', width=1280,height=720,mobile=false,pixelRatio=1,uncapped=false}={}) {
 const browser = await chromium.launch({executablePath:process.env.CHROME || '/usr/bin/chromium',headless:true, args:[...(uncapped?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),'--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--disable-dev-shm-usage','--enable-webgl','--disable-background-timer-throttling','--mute-audio']});
 const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:pixelRatio,hasTouch:mobile,isMobile:mobile,acceptDownloads:true});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.log('Page error:',err)});
 page.on('console',msg=>{if(['error','warning'].includes(msg.type())){if(msg.type()==='error') errors.push(msg.text());console.log(msg.type(),msg.text().slice(0,1850))}});
 const t=Date.now();
 await page.goto(url+'?'+query);
 console.log('Rendering via', await page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2');return gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
 try {
 await page.waitForFunction(()=>document.body.classList.contains('ready')||document.body.classList.contains('failed'),null,{timeout:90000});
 if(await page.evaluate(()=>document.body.classList.contains('failed')))throw Error('Application launch failure');
 console.log('Ready',Date.now()-t,await page.evaluate(()=>window.__tg?.timings));
 } catch(e) {console.log((await page.locator("body").innerText()).slice(-800));await browser.close();throw e;}
 return {browser,page,errors};
}
