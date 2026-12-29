import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
// The survey guide is a development tool. Check it in a local Vite
// server even when the rest of the suite targets a production bundle.
import {createServer} from 'vite';
const guide=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});
await guide.listen();
const url=guide.resolvedUrls.local[0];
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--disable-gpu','--disable-dev-shm-usage']});
const shots=process.env.SHOTS;
if(shots)mkdirSync(shots,{recursive:true});
try{
  for(const width of [1480,820,390,320]){
    const page=await browser.newPage({viewport:{width,height:width>900?940:810},isMobile:width<600,hasTouch:width<600});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',res=>{if(res.status()>=400)errors.push(res.url())});
    await page.goto(url+'references.html');
    await page.waitForSelector('#filter:visible');
    await page.evaluate(()=>document.fonts.ready);
    const articles=page.locator('article:visible');
    const ids=()=>articles.evaluateAll(items=>items.map(el=>el.id));
    const all=await ids();
    assert.equal(all.length,98);
    assert.ok(all.includes('fountain-bridge'));
    assert.equal(await page.locator('article ul a:not([href^="https://"])').count(),0);
    assert.equal(await page.locator('article .visit').count(),all.length);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    const shot=async tag=>shots&&await page.screenshot({path:shots+'/'+width+'-'+tag+'.jpg',quality:92});
    await shot('top');
    const q=page.locator('#q');
    await q.fill('H1');
    assert.deepEqual((await ids()).filter(id=>/^g?h\d/.test(id)),['h1','h1-mess']);
    await q.fill('GH-4');
    assert.deepEqual((await ids()).filter(id=>/^g?h\d/.test(id)),['gh4']);
    await q.fill('Moxie');
    assert.ok((await ids()).includes('food-point'));
    await page.selectOption('#category','sports');
    assert.equal(await articles.count(),0);
    await page.locator('#clear').click();
    await page.selectOption('#evidence','virtual');
    assert.equal(await articles.count(),3);
    await page.locator('#clear').click();
    await q.fill('football');
    assert.ok((await ids()).includes('football-ground'));
    const link=await page.locator('#football-ground .visit').getAttribute('href');
    assert.equal(new URL(link,url).searchParams.get('place'),'football-ground');
    await shot('pitch');
    await page.goto(url+'references.html#oat');
    await page.waitForFunction(()=>document.querySelector('#oat').getBoundingClientRect().y<100);
    assert.ok(!(await page.locator('#oat').isHidden()));
    await shot('theatre');
    assert.deepEqual(errors,[]);
    console.log(width,'OK',all.length,'stops');
    await page.close();
  }
}finally{await browser.close();await guide.close();}
