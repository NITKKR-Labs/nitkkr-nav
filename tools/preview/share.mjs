// Phone-sized card for the public campus. No code for a private room.
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import qrcode from 'qrcode-generator';

const url=new URL('https://nitkkr-walk.pages.dev/');
const qr=qrcode(0,'Q');
qr.addData(url.href);
qr.make();
const cellSize=11;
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
body{margin:0;color:white;background:#0b1a2c;overflow:hidden}
article{position:relative;height:1350px;width:1080px;isolation:isolate;padding:72px}
.lake,article:after{position:absolute;inset:0;z-index:-1}
.lake{width:100%;height:100%;object-fit:cover;object-position:center 51%}
article:after{content:"";background:linear-gradient(155deg,#09192ad9,transparent 44%),linear-gradient(0deg,#071623fa,#091a27b8 18%,transparent 45%)}
header{display:flex;align-items:center;gap:26px;font:740 29px/1 Label;letter-spacing:.21em}
header img{width:86px;filter:brightness(0) invert(1)}
header:after{content:"";background:#ffffff99;height:2px;width:116px}
h1{margin:56px 0 0 -3px;font:480 154px/1 Display;letter-spacing:-5px;white-space:nowrap}
em{font-weight:380;color:#ffecd6;letter-spacing:-6px;margin-left:20px}
footer{position:absolute;inset:auto 72px 72px;display:flex;justify-content:space-between;align-items:end}
strong{font:730 62px/1.15 Label;letter-spacing:-2px}
p{margin:16px 0 3px 1px;font:560 35px/1.2 Label}
aside{background:white;border-radius:24px;overflow:hidden}
aside svg{display:block;shape-rendering:crispEdges}
</style>
<article>
<img class="lake" alt="" src="${image('public/art/lake-portrait.webp','image/webp')}">
<header><img alt="" src="${image('public/art/crest.png','image/png')}">NIT KURUKSHETRA</header>
<h1>NITKKR <em>Nav</em></h1>
<footer><div><strong>Scan to play</strong><p>${url.host}</p></div>
<aside>${qr.createSvgTag({cellSize,margin:4*cellSize,scalable:false})}</aside></footer>
</article></html>`;
mkdirSync('preview',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--disable-gpu','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1080,height:1350}});
  await page.setContent(html);
  await page.evaluate(async()=>{
    await Promise.all([...document.images].map(img=>img.decode()));
    await document.fonts.ready;
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    if(box('em').right>innerWidth-58||box('aside').left-box('footer div').right<34)
      throw Error('The title or address no longer fits the share card.');
  });
  const path='preview/Campus-QR.jpg';
  await page.screenshot({type:'jpeg',quality:94,path});
  if(process.env.QR_CHECK){
    const check=spawnSync('zbarimg',['--quiet','--nodbus','--raw',path],{encoding:'utf8'});
    if(check.stdout?.trim()!==url.href)throw Error('Could not read the public address from the saved JPEG.');
  }
  console.log(path,url.href);
}finally{await browser.close()}
