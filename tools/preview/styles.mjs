// A contact sheet of the four live styles at one camera pose.
// Use the high-resolution frames saved by tools/render-gallery.mjs.
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ART} from '../../src/experience/art.js';

const dir=process.env.SHOTS||'.cache/gallery';
const data=(file,type)=>'data:'+type+';base64,'+readFileSync(file).toString('base64');
const font=data('node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2','font/woff2');
const samples=ART.map(style=>{
  const path=join(dir,'style-'+style.id+'.jpg');
  return '<figure><img src="'+data(path,'image/jpeg')+'"><figcaption>'+style.name+'</figcaption></figure>';
});
mkdirSync('preview',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-gpu','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1584,height:1050}});
  await page.setContent('<!doctype html><style>'+
    '@font-face{font-family:Newsreader;src:url('+font+') format("woff2");font-weight:200 800}'+
    '*{margin:0;box-sizing:border-box}body{background:#0c1919;color:#faf6e9;display:grid;grid-template-columns:repeat(2,760px);gap:16px;padding:24px}'+
    'figure{overflow:hidden}img{width:760px;height:437px;display:block}figcaption{height:56px;padding:16px 0 0 2px;font:520 31px/1 Newsreader;letter-spacing:-.45px}'+
    '</style>'+samples.join(''));
  await page.evaluate(async()=>{await Promise.all([...document.images].map(el=>el.decode()));await document.fonts.ready;});
  await page.screenshot({fullPage:true,type:'jpeg',quality:94,path:'preview/themes.jpg'});
}finally{await browser.close()}
