// Phone-sized card for the public campus. No code for a private room.
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import qrcode from 'qrcode-generator';

const url=new URL('https://nitkkr-walk.pages.dev/');
const qr=qrcode(0,'Q');
qr.addData(url.href);
qr.make();
const image=(path,type)=>'data:'+type+';base64,'+readFileSync(path).toString('base64');
const font=(family,style='normal')=>image('node_modules/@fontsource-variable/'+family+
  '/files/'+family+'-latin-'+(family==='manrope'?'wght':'standard')+'-'+style+'.woff2','font/woff2');
const html=`<!doctype html>
<html lang="en"><meta charset="utf-8">
<style>
@font-face{font-family:Display;src:url("${font('newsreader')}");font-weight:200 800}
@font-face{font-family:Display;src:url("${font('newsreader','italic')}");font-weight:200 800;font-style:italic}
@font-face{font-family:Label;src:url("${font('manrope')}");font-weight:200 800}
*{box-sizing:border-box}
body{margin:0;color:#fff6da;background:#10201e;overflow:hidden}
article{position:relative;height:1350px;width:1080px;isolation:isolate}
article:before,article:after{position:absolute;content:"";inset:0;z-index:-1}
article:before{background:url("${image('public/art/main-gate.webp','image/webp')}") no-repeat 83% 50%/cover}
article:after{background:linear-gradient(#071b2080 0%,transparent 23%,transparent 44%,#0f23232b 56%,#0d2022bf 72%,#091b1bf7 95%)}
header{position:absolute;left:59px;top:49px;width:126px;height:97px}
header img{width:94px;filter:brightness(0) invert(1) drop-shadow(0 2px 8px #301a0661)}
footer{position:absolute;inset:auto 60px 72px;display:flex;justify-content:space-between;align-items:end}
h1{margin:0;font:430 145px/.86 Display;letter-spacing:-7px;line-height:.86;text-shadow:0 3px 24px #1324214a}
em{font:430 italic 122px/.98 Display;letter-spacing:-5px;display:block}
p{margin:30px 0 0 3px;color:#ffffff;font:620 35px/1.2 Label;letter-spacing:.3px}
aside{background:white;border-radius:20px;margin-bottom:2px;overflow:hidden}
aside svg{display:block;shape-rendering:crispEdges}
</style>
<article>
<header><img alt="" src="${image('public/art/crest.png','image/png')}"></header>
<footer><div><h1>NIT<em>Kurukshetra</em></h1><p>${url.host}</p></div>
<aside>${qr.createSvgTag({cellSize:8,margin:32,scalable:false})}</aside></footer>
</article></html>`;
mkdirSync('preview',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--disable-gpu','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1080,height:1350}});
  await page.setContent(html);
  await page.evaluate(()=>document.fonts.ready);
  const gap=await page.evaluate(()=>document.querySelector('aside').getBoundingClientRect().left-document.querySelector('em').getBoundingClientRect().right);
  if(gap<24)throw Error('Type too close to the QR code, gap '+gap);
  const path='preview/Campus-QR.jpg';
  await page.screenshot({type:'jpeg',quality:94,path});
  if(process.env.QR_CHECK){
    const check=spawnSync('zbarimg',['--quiet','--nodbus','--raw',path],{encoding:'utf8'});
    if(check.stdout?.trim()!==url.href)throw Error('Could not read the public address from the saved JPEG.');
  }
  console.log(path,url.href);
}finally{await browser.close()}
